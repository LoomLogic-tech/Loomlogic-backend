let socket = null;

const socketHandler = {
    connect(token, role, callbacks) {
        // เชื่อมต่อพร้อมส่ง Token ไปใน Auth
        socket = io('http://localhost:3000', {
            auth: { token: token }
        });

        socket.on('connect', () => {
            console.log('Socket Connected:', socket.id);
        });

        socket.on('disconnect', () => {
            console.log('Socket Disconnected');
        });

        // 1. รับประวัติแชท (ใช้ร่วมกันทั้ง User/Admin)
        socket.on('room_history', (messages) => {
            callbacks.onHistory(messages);
        });

        // 2. รับข้อความใหม่
        socket.on('receive_message', (msg) => {
            callbacks.onMessage(msg);
        });

        // --- ADMIN EVENTS ---
        if (role === 'admin') {
            // รับรายชื่อห้อง
            socket.on('admin_rooms_list', (rooms) => {
                callbacks.onRoomList(rooms);
            });

            // รับแจ้งเตือนเมื่อ User ทักมา (เพื่ออัปเดตลิสต์)
            socket.on('update_dashboard', () => {
                this.getAdminRooms(); // เรียกขอข้อมูลใหม่
            });

            // ดึงรายชื่อห้องทันทีที่ต่อติด
            socket.emit('admin_get_rooms');
        }
    },

    sendMessage(data) {
        if (socket) socket.emit('send_message', data);
    },

    // [Admin] ขอรายชื่อห้อง
    getAdminRooms() {
        if (socket) socket.emit('admin_get_rooms');
    },

    // [Admin] เข้าห้อง
    joinRoom(roomId) {
        if (socket) socket.emit('admin_join_room', roomId);
    },

    disconnect() {
        if (socket) socket.disconnect();
    }
};