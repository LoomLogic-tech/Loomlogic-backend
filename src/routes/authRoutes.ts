import { Router, Request, Response } from 'express';
import { v4 as uuidv4 } from 'uuid';
import jwt from 'jsonwebtoken';
import { CONFIG } from '../config/constants';
import { validateAdminCredentials } from '../utils/validation';
import { asyncHandler } from '../middleware/errorHandler';

const router = Router();

// 1. Route สำหรับ User (Guest) -> ขอ Token หรือต่ออายุ
router.get('/guest-token', asyncHandler(async (req: Request, res: Response) => {
    const authHeader = req.headers.authorization;
    let token = authHeader && authHeader.split(' ')[1];

    let userId: string;
    let isNewUser = false;

    try {
        if (!token) throw new Error("No token");
        // ถ้ามี Token เดิม ลองแกะดูว่ายังใช้ได้ไหม
        const decoded = jwt.verify(token, CONFIG.JWT_SECRET) as { userId: string; role?: string };

        // ตรวจสอบว่าเป็น user token (ไม่ใช่ admin)
        if (decoded.role && decoded.role !== 'user') {
            throw new Error("Invalid token type");
        }

        userId = decoded.userId;
    } catch (err) {
        // ถ้าไม่มี หรือ หมดอายุ -> สร้าง User ใหม่
        userId = uuidv4();
        isNewUser = true;
    }

    // สร้าง Token ใหม่ (อายุ 1 ปี)
    const newToken = jwt.sign(
        { userId, role: 'user' },
        CONFIG.JWT_SECRET,
        { expiresIn: CONFIG.USER_TOKEN_EXPIRY }
    );

    res.json({ success: true, isNewUser, userId, token: newToken });
}));

// 2. Route สำหรับ Admin Login
router.post('/admin-login', asyncHandler(async (req: Request, res: Response) => {
    const { username, password } = req.body;

    // Validate input
    validateAdminCredentials(username, password);

    // Check credentials (ใน production ควรเช็คจาก DB และใช้ bcrypt)
    if (username === CONFIG.ADMIN_USERNAME && password === CONFIG.ADMIN_PASSWORD) {
        const token = jwt.sign(
            { userId: 'admin_01', username: 'SuperAdmin', role: 'admin' },
            CONFIG.JWT_SECRET,
            { expiresIn: CONFIG.ADMIN_TOKEN_EXPIRY }
        );
        return res.json({ success: true, token, role: 'admin' });
    }

    res.status(401).json({ success: false, error: "Invalid credentials" });
}));

export default router;