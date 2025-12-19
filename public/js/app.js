// State
let currentUser = {
    token: null,
    role: null,
    id: null,
    currentRoomId: null // สำหรับ Admin (User จะเป็น id ตัวเองเสมอ)
};

// --- INIT ---
document.addEventListener('DOMContentLoaded', () => {

    // 1. ปุ่ม Guest Login
    document.getElementById('btn-guest').addEventListener('click', async () => {
        const data = await api.getGuestToken();
        if (data) {
            initApp(data);
        }
    });

    // 2. ปุ่ม Admin Login
    document.getElementById('form-admin').addEventListener('submit', async (e) => {
        e.preventDefault();
        const user = document.getElementById('admin-user').value;
        const pass = document.getElementById('admin-pass').value;

        const data = await api.adminLogin(user, pass);
        if (data) {
            initApp(data);
        }
    });

    // 3. User Send Message
    document.getElementById('user-form').addEventListener('submit', (e) => {
        e.preventDefault();
        const input = document.getElementById('user-input');
        if (!input.value.trim()) return;

        socketHandler.sendMessage({ content: input.value }); // User ไม่ต้องระบุห้อง
        input.value = '';
    });

    // 4. Admin Send Message
    document.getElementById('admin-form').addEventListener('submit', (e) => {
        e.preventDefault();
        const input = document.getElementById('admin-input');
        if (!input.value.trim() || !currentUser.currentRoomId) return;

        socketHandler.sendMessage({
            content: input.value,
            targetRoomId: currentUser.currentRoomId // Admin ต้องระบุห้อง
        });
        input.value = '';
    });

    // 5. Admin Refresh Button
    document.getElementById('btn-refresh-rooms').addEventListener('click', () => {
        socketHandler.getAdminRooms();
    });
});

// --- Start App Logic ---
function initApp(userData) {
    currentUser = { ...currentUser, ...userData };

    // Switch UI
    if (currentUser.role === 'user') {
        ui.showScreen('user');
        document.getElementById('user-id-display').innerText = `ID: ${currentUser.userId}`;
    } else {
        ui.showScreen('admin');
    }

    // Connect Socket
    socketHandler.connect(currentUser.token, currentUser.role, {

        // เมื่อได้รับประวัติแชท (Load History)
        onHistory: (messages) => {
            const containerId = currentUser.role === 'user' ? 'user-chat-box' : 'admin-chat-box';
            document.getElementById(containerId).innerHTML = ''; // Clear first
            messages.forEach(msg => {
                const isMe = msg.senderRole === currentUser.role; // เช็คจาก role แทน id
                ui.appendMessage(containerId, msg, isMe);
            });
        },

        // เมื่อมีข้อความใหม่ (Realtime)
        onMessage: (msg) => {
            // Logic การแสดงผล
            if (currentUser.role === 'user') {
                // User: แสดงเลย เพราะห้องตัวเอง
                const isMe = msg.senderRole === 'user';
                ui.appendMessage('user-chat-box', msg, isMe);
            }
            else if (currentUser.role === 'admin') {
                // Admin: แสดงเฉพาะถ้าเปิดห้องนั้นอยู่
                if (currentUser.currentRoomId === msg.roomId) {
                    const isMe = msg.senderRole === 'admin';
                    ui.appendMessage('admin-chat-box', msg, isMe);
                }
            }
        },

        // [Admin Only] เมื่อรายชื่อห้องอัปเดต
        onRoomList: (rooms) => {
            ui.renderRoomList(rooms, (roomId) => {
                currentUser.currentRoomId = roomId; // จำไว้ว่าคุยกับใคร
                ui.openAdminChat(roomId);
                socketHandler.joinRoom(roomId); // Join ห้องนั้น
            });
        }
    });
}

function logout() {
    socketHandler.disconnect();
    localStorage.removeItem('chat_token');
    location.reload();
}