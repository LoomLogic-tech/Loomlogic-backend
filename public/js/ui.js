const ui = {
    screens: {
        login: document.getElementById('screen-login'),
        user: document.getElementById('screen-user'),
        admin: document.getElementById('screen-admin')
    },

    // สลับหน้าจอ
    showScreen(screenName) {
        Object.values(this.screens).forEach(el => el.classList.add('hidden'));
        this.screens[screenName].classList.remove('hidden');
    },

    // แสดงข้อความในแชท
    appendMessage(containerId, { senderRole, content, timestamp }, isMe) {
        const container = document.getElementById(containerId);
        const div = document.createElement('div');

        // กำหนดตำแหน่ง ซ้าย/ขวา
        div.className = `flex flex-col ${isMe ? 'items-end' : 'items-start'}`;

        // กำหนดสี
        // ถ้าเป็นเรา (isMe) -> สีฟ้า/ดำเข้ม
        // ถ้าเป็นคู่สนทนา -> สีขาว/เทา
        let bubbleColor = isMe
            ? (senderRole === 'admin' ? 'bg-gray-800 text-white' : 'bg-blue-500 text-white')
            : 'bg-white border text-gray-800';

        const time = new Date(timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

        div.innerHTML = `
            <div class="message-bubble px-4 py-2 rounded-lg shadow-sm text-sm ${bubbleColor}">
                ${content}
            </div>
            <span class="text-[10px] text-gray-400 mt-1">${time}</span>
        `;

        container.appendChild(div);
        container.scrollTop = container.scrollHeight; // Auto scroll
    },

    // [Admin] แสดงรายชื่อห้อง
    renderRoomList(rooms, onRoomClick) {
        const list = document.getElementById('room-list');
        list.innerHTML = '';

        if (rooms.length === 0) {
            list.innerHTML = '<p class="text-gray-500 text-sm text-center mt-4">No active rooms</p>';
            return;
        }

        rooms.forEach(room => {
            const item = document.createElement('div');
            item.className = "p-3 border-b border-gray-700 hover:bg-gray-700 cursor-pointer transition";

            // Format เวลา
            const lastTime = new Date(room.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

            item.innerHTML = `
                <div class="flex justify-between items-center mb-1">
                    <span class="font-bold text-sm text-blue-400 truncate w-24">User: ${room._id.substring(0, 6)}...</span>
                    <span class="text-[10px] text-gray-500">${lastTime}</span>
                </div>
                <div class="text-xs text-gray-300 truncate">${room.lastMessage || 'No messages'}</div>
            `;

            item.onclick = () => onRoomClick(room._id);
            list.appendChild(item);
        });
    },

    // [Admin] เปิดหน้าแชทเมื่อเลือกห้อง
    openAdminChat(roomId) {
        document.getElementById('admin-chat-placeholder').classList.add('hidden');
        document.getElementById('admin-chat-container').classList.remove('hidden');
        document.getElementById('current-room-id').innerText = `Chatting with: ${roomId}`;
        document.getElementById('admin-chat-box').innerHTML = ''; // Clear old chat
    }
};