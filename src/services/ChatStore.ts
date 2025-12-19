import { Message } from '../models/Message';
import { CONFIG } from '../config/constants';
import { IMessage } from '../types';

// รูปแบบข้อมูลใน RAM
interface ICachedMessage {
    roomId: string;
    senderId: string;
    senderRole: string;
    content: string;
    timestamp: Date;
    synced: boolean; // บอกว่าลง DB หรือยัง
}

class ChatStore {
    private memory: ICachedMessage[] = []; // เก็บแชทในแรม (Cache)
    private pendingQueue: ICachedMessage[] = []; // เก็บแชทที่รอลง DB
    private isDbConnected: boolean = false;

    constructor() {
        // Cleanup old messages periodically to prevent memory leak
        setInterval(() => {
            this.cleanupOldMessages();
        }, 60000); // Every minute
    }

    // ลบข้อความเก่าที่ sync แล้วออกจาก memory เพื่อป้องกัน memory leak
    private cleanupOldMessages(): void {
        const maxMessages = CONFIG.MAX_MEMORY_MESSAGES;

        if (this.memory.length > maxMessages) {
            // เรียงตาม timestamp และเก็บเฉพาะที่ยังไม่ sync หรือเป็นข้อความล่าสุด
            const syncedMessages = this.memory.filter(m => m.synced);
            const unsyncedMessages = this.memory.filter(m => !m.synced);

            // ลบข้อความที่ sync แล้วที่เก่าที่สุด
            const toRemove = syncedMessages.length - (maxMessages - unsyncedMessages.length);
            if (toRemove > 0) {
                syncedMessages.sort((a, b) => a.timestamp.getTime() - b.timestamp.getTime());
                const toKeep = syncedMessages.slice(-Math.max(0, syncedMessages.length - toRemove));
                this.memory = [...unsyncedMessages, ...toKeep];
                console.log(`🧹 Cleaned up ${toRemove} old synced messages from memory`);
            }
        }
    }

    // อัปเดตสถานะ DB
    setDbStatus(status: boolean) {
        this.isDbConnected = status;
        if (status) {
            this.flushQueue(); // ถ้าต่อติด ให้เทข้อมูลลง DB ทันที
        }
    }

    // 1. เพิ่มข้อความ (Save)
    async addMessage(data: Omit<ICachedMessage, 'timestamp' | 'synced'>) {
        const newMessage: ICachedMessage = {
            ...data,
            timestamp: new Date(),
            synced: false
        };

        // 1. เก็บลง RAM เพื่อให้ User เห็นทันที
        this.memory.push(newMessage);

        // 2. ถ้า DB ต่ออยู่ ให้บันทึกเลย
        if (this.isDbConnected) {
            try {
                await Message.create({
                    roomId: newMessage.roomId,
                    senderId: newMessage.senderId,
                    senderRole: newMessage.senderRole,
                    content: newMessage.content,
                    timestamp: newMessage.timestamp
                });
                newMessage.synced = true; // Mark as synced
            } catch (err) {
                console.error("⚠️ Save to DB failed, adding to queue.");
                this.pendingQueue.push(newMessage);
            }
        } else {
            // 3. ถ้า DB หลุด ให้เก็บใส่ Queue รอไว้
            console.log("⚠️ DB Offline, saving to memory only.");
            this.pendingQueue.push(newMessage);
        }

        return newMessage;
    }

    // 2. ดึงประวัติ (Load History)
    async getHistory(roomId: string): Promise<IMessage[]> {
        if (!roomId || typeof roomId !== 'string') {
            throw new Error('Invalid room ID');
        }

        // 2.1 ดึงจาก RAM ก่อน
        const localHistory = this.memory.filter(m => m.roomId === roomId);

        // 2.2 ถ้า DB ต่ออยู่ ให้ดึงจาก DB ด้วย
        if (this.isDbConnected) {
            try {
                const dbHistory = await Message.find({ roomId })
                    .sort({ timestamp: 1 })
                    .limit(CONFIG.HISTORY_LIMIT)
                    .lean(); // Use lean() for better performance

                // รวมข้อความที่ยังไม่ sync จาก pendingQueue
                const unsyncedMsgs = this.pendingQueue.filter(m => m.roomId === roomId);

                // รวมข้อความจาก memory ที่ยังไม่ sync (กรณีที่ sync แล้วแต่ยังอยู่ใน memory)
                const unsyncedMemory = localHistory.filter(m => !m.synced);

                // รวมทั้งหมดและแปลงเป็น IMessage format
                const allMessages: IMessage[] = [
                    ...dbHistory.map(msg => ({
                        _id: msg._id?.toString(),
                        roomId: msg.roomId,
                        senderId: msg.senderId,
                        senderRole: msg.senderRole as 'user' | 'admin',
                        content: msg.content,
                        timestamp: msg.timestamp
                    })),
                    ...unsyncedMsgs.map(msg => ({
                        roomId: msg.roomId,
                        senderId: msg.senderId,
                        senderRole: msg.senderRole as 'user' | 'admin',
                        content: msg.content,
                        timestamp: msg.timestamp,
                        synced: false
                    })),
                    ...unsyncedMemory.map(msg => ({
                        roomId: msg.roomId,
                        senderId: msg.senderId,
                        senderRole: msg.senderRole as 'user' | 'admin',
                        content: msg.content,
                        timestamp: msg.timestamp,
                        synced: false
                    }))
                ];

                // ลบข้อความซ้ำโดยใช้ timestamp + roomId + senderId เป็น key
                const messageMap = new Map<string, IMessage>();
                allMessages.forEach(msg => {
                    const key = `${msg.roomId}-${msg.timestamp}-${msg.senderId}`;
                    if (!messageMap.has(key)) {
                        messageMap.set(key, msg);
                    }
                });

                // เรียงตาม timestamp และจำกัดจำนวน
                return Array.from(messageMap.values())
                    .sort((a, b) => {
                        const timeA = a.timestamp instanceof Date ? a.timestamp.getTime() : new Date(a.timestamp).getTime();
                        const timeB = b.timestamp instanceof Date ? b.timestamp.getTime() : new Date(b.timestamp).getTime();
                        return timeA - timeB;
                    })
                    .slice(-CONFIG.HISTORY_LIMIT);
            } catch (err) {
                console.error("⚠️ Fetch DB failed, returning local memory:", err instanceof Error ? err.message : 'Unknown error');
            }
        }

        // ถ้า DB ดับ ส่งข้อมูลจาก RAM กลับไป
        return localHistory
            .sort((a, b) => a.timestamp.getTime() - b.timestamp.getTime())
            .slice(-CONFIG.HISTORY_LIMIT)
            .map(msg => ({
                roomId: msg.roomId,
                senderId: msg.senderId,
                senderRole: msg.senderRole as 'user' | 'admin',
                content: msg.content,
                timestamp: msg.timestamp,
                synced: msg.synced
            }));
    }

    // 3. สำหรับ Admin: ดึงรายการห้อง
    async getActiveRooms() {
        if (this.isDbConnected) {
            try {
                // ใช้ Aggregate ของจริง
                return await Message.aggregate([
                    { $sort: { timestamp: -1 } },
                    {
                        $group: {
                            _id: "$roomId",
                            lastMessage: { $first: "$content" },
                            timestamp: { $first: "$timestamp" }
                        }
                    },
                    { $sort: { timestamp: -1 } }
                ]);
            } catch (e) { }
        }

        // ถ้า DB ดับ ให้ Group ข้อมูลจาก RAM (จำลอง Aggregate)
        const roomMap = new Map();
        this.memory.forEach(msg => {
            // เอาข้อความล่าสุดใส่ Map
            roomMap.set(msg.roomId, {
                _id: msg.roomId,
                lastMessage: msg.content,
                timestamp: msg.timestamp
            });
        });

        // แปลง Map เป็น Array แล้ว sort
        return Array.from(roomMap.values()).sort((a, b) => b.timestamp - a.timestamp);
    }

    // 4. ระบบ Sync (เทข้อมูลลงถัง)
    private async flushQueue(): Promise<void> {
        if (this.pendingQueue.length === 0 || !this.isDbConnected) return;

        console.log(`🔄 Syncing ${this.pendingQueue.length} messages to MongoDB...`);

        const batch = [...this.pendingQueue]; // Copy ออกมา
        this.pendingQueue = []; // Clear Queue รอรับของใหม่

        try {
            // แปลง format ให้ตรงกับ Mongoose Model และกรองข้อมูลที่ไม่ถูกต้อง
            const docs = batch
                .filter(m => m.roomId && m.senderId && m.content)
                .map(m => ({
                    roomId: m.roomId,
                    senderId: m.senderId,
                    senderRole: m.senderRole,
                    content: m.content,
                    timestamp: m.timestamp
                }));

            if (docs.length === 0) {
                console.log("⚠️ No valid messages to sync");
                return;
            }

            // ใช้ insertMany แบบ ordered: false เพื่อไม่ให้หยุดเมื่อมี error บางตัว
            await Message.insertMany(docs, { ordered: false });

            // Update status ใน memory หลัก
            const syncedIds = new Set(docs.map(d => `${d.roomId}-${d.timestamp.getTime()}`));
            this.memory.forEach(msg => {
                const msgId = `${msg.roomId}-${msg.timestamp.getTime()}`;
                if (syncedIds.has(msgId)) {
                    msg.synced = true;
                }
            });

            console.log(`✅ Sync Complete! Synced ${docs.length} messages`);

        } catch (err: any) {
            console.error("❌ Sync Failed:", err instanceof Error ? err.message : 'Unknown error');

            // ถ้าพัง ให้เอาของเก่ากลับเข้า Queue (เฉพาะที่ยังไม่ sync)
            const failedMessages = batch.filter(m => !m.synced);
            this.pendingQueue.unshift(...failedMessages);

            // จำกัดขนาด queue เพื่อป้องกัน memory leak
            if (this.pendingQueue.length > CONFIG.MAX_MEMORY_MESSAGES) {
                console.warn(`⚠️ Queue too large, removing oldest ${this.pendingQueue.length - CONFIG.MAX_MEMORY_MESSAGES} messages`);
                this.pendingQueue = this.pendingQueue.slice(-CONFIG.MAX_MEMORY_MESSAGES);
            }
        }
    }
}

export const chatStore = new ChatStore();