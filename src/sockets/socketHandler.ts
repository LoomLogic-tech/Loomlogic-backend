import { Server, Socket } from 'socket.io';
import { chatStore } from '../services/ChatStore';
import { ITokenPayload, IMessageData } from '../types';
import { CONFIG } from '../config/constants';
import { validateMessage, validateRoomId, ValidationError } from '../utils/validation';
import jwt from 'jsonwebtoken';

export const setupSocket = (io: Server) => {

    io.use((socket, next) => {
        const token = socket.handshake.auth.token;
        if (!token) {
            return next(new Error("Authentication required"));
        }

        try {
            const decoded = jwt.verify(token, CONFIG.JWT_SECRET) as ITokenPayload;

            // Validate token payload
            if (!decoded.userId || !decoded.role) {
                return next(new Error("Invalid token payload"));
            }

            socket.data.userId = decoded.userId;
            socket.data.role = decoded.role;
            socket.data.username = decoded.username || 'Guest';
            next();
        } catch (err) {
            if (err instanceof jwt.TokenExpiredError) {
                return next(new Error("Token expired"));
            }
            if (err instanceof jwt.JsonWebTokenError) {
                return next(new Error("Invalid token"));
            }
            return next(new Error("Authentication failed"));
        }
    });

    io.on('connection', async (socket: Socket) => {
        const { userId, role } = socket.data;
        console.log(`[${role}] Connected: ${userId}`);

        // -----------------------------
        // USER LOGIC
        // -----------------------------
        if (role === 'user') {
            const myRoomId = userId;
            socket.join(myRoomId);

            // เปลี่ยนมาดึงจาก Store
            const history = await chatStore.getHistory(myRoomId);
            socket.emit('room_history', history);

            io.to('admin_room').emit('user_active', { userId, status: 'Online' });
        }

        // -----------------------------
        // ADMIN LOGIC
        // -----------------------------
        if (role === 'admin') {
            socket.join('admin_room');

            socket.on('admin_get_rooms', async () => {
                // เปลี่ยนมาดึงจาก Store
                const rooms = await chatStore.getActiveRooms();
                socket.emit('admin_rooms_list', rooms);
            });

            socket.on('admin_join_room', async (targetRoomId) => {
                try {
                    if (!targetRoomId || typeof targetRoomId !== 'string') {
                        return socket.emit('error', { message: 'Invalid room ID' });
                    }

                    validateRoomId(targetRoomId);
                    socket.join(targetRoomId);

                    // ดึงประวัติจาก Store
                    const history = await chatStore.getHistory(targetRoomId);
                    socket.emit('room_history', history);
                } catch (err) {
                    const errorMessage = err instanceof ValidationError
                        ? err.message
                        : 'Failed to join room';
                    socket.emit('error', { message: errorMessage });
                    console.error(`[Admin] Error joining room:`, err);
                }
            });
        }

        // -----------------------------
        // SHARED SEND LOGIC
        // -----------------------------
        socket.on('send_message', async (data: IMessageData) => {
            try {
                // Validate message data
                validateMessage(data);

                let targetRoomId = role === 'user' ? userId : data.targetRoomId;

                if (!targetRoomId) {
                    return socket.emit('error', { message: 'Target room ID is required' });
                }

                // Validate room ID
                validateRoomId(targetRoomId);

                // 1. บันทึกผ่าน Store (จะลง RAM ก่อน แล้วถ้า DB ว่างค่อยลง DB)
                const newMessage = await chatStore.addMessage({
                    roomId: targetRoomId,
                    senderId: userId,
                    senderRole: role,
                    content: data.content.trim()
                });

                // 2. ส่งให้คนในห้องเห็นทันที (Realtime)
                io.to(targetRoomId).emit('receive_message', newMessage);

                // 3. แจ้ง Admin
                io.to('admin_room').emit('update_dashboard', {
                    roomId: targetRoomId,
                    lastMessage: data.content.trim(),
                    timestamp: newMessage.timestamp
                });
            } catch (err) {
                const errorMessage = err instanceof ValidationError
                    ? err.message
                    : 'Failed to send message';
                socket.emit('error', { message: errorMessage });
                console.error(`[${role}] Error sending message:`, err);
            }
        });

        socket.on('disconnect', () => {
            console.log(`[${role}] Disconnected: ${userId}`);
        });
    });
};