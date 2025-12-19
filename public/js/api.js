const API_URL = 'http://localhost:3000'; // แก้เป็น URL ของ Backend คุณ

const api = {
    // 1. ขอ Token สำหรับ User ทั่วไป (Guest)
    async getGuestToken() {
        // ดึง token เก่าจาก localStorage ถ้ามี
        const oldToken = localStorage.getItem('chat_token');

        try {
            const res = await fetch(`${API_URL}/api/guest-token`, {
                method: 'GET',
                headers: {
                    'Authorization': oldToken ? `Bearer ${oldToken}` : ''
                }
            });
            const data = await res.json();

            if (data.success) {
                localStorage.setItem('chat_token', data.token);
                return { token: data.token, userId: data.userId, role: 'user' };
            }
        } catch (error) {
            console.error("API Error:", error);
        }
        return null;
    },

    // 2. Login สำหรับ Admin
    async adminLogin(username, password) {
        try {
            const res = await fetch(`${API_URL}/api/admin-login`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ username, password })
            });
            const data = await res.json();

            if (data.success) {
                // Admin ไม่เซฟลง LocalStorage ถาวร (หรือจะเซฟก็ได้แล้วแต่ Security Requirement)
                return { token: data.token, role: 'admin' };
            } else {
                alert("Login Failed: " + data.error);
                return null;
            }
        } catch (error) {
            console.error("Login Error:", error);
            return null;
        }
    }
};