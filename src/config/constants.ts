export const CONFIG = {
    // Server
    PORT: parseInt(process.env.PORT || '3000', 10),
    CLIENT_URL: process.env.CLIENT_URL || 'http://127.0.0.1:5500',

    // Database
    MONGO_URI: process.env.MONGO_URI || 'mongodb://localhost:27017/logic_chat_app',

    // JWT
    JWT_SECRET: process.env.JWT_SECRET || (() => {
        console.warn('⚠️ WARNING: JWT_SECRET not set, using default (INSECURE for production!)');
        return 'your_super_secret';
    })(),

    // Admin Credentials (should be in DB in production)
    ADMIN_USERNAME: process.env.ADMIN_USERNAME || 'admin',
    ADMIN_PASSWORD: process.env.ADMIN_PASSWORD || '1234',

    // Chat Limits
    MAX_MESSAGE_LENGTH: 5000,
    MAX_MEMORY_MESSAGES: 10000, // Limit memory cache size
    HISTORY_LIMIT: 50,

    // Token Expiry
    USER_TOKEN_EXPIRY: '365d',
    ADMIN_TOKEN_EXPIRY: '1d',
} as const;
