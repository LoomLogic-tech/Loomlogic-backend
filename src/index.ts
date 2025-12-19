import express from 'express';
import http from 'http';
import cors from 'cors';
import dotenv from 'dotenv';
import mongoose from 'mongoose';
import { Server } from 'socket.io';
import { setupSocket } from './sockets/socketHandler';
import { chatStore } from './services/ChatStore';
import authRoutes from './routes/authRoutes';
import { errorHandler } from './middleware/errorHandler';
import { CONFIG } from './config/constants';

dotenv.config();

const app = express();

// Middleware
app.use(cors({
    origin: CONFIG.CLIENT_URL,
    methods: ['GET', 'POST'],
    allowedHeaders: ["Content-Type", "Authorization"],
    credentials: true
}));
app.use(express.json({ limit: '10mb' })); // Limit request body size

// Routes
app.use('/api', authRoutes);

// Health Check
app.get('/', (req, res) => {
    res.json({
        success: true,
        message: 'Chat Server API is running...',
        timestamp: new Date().toISOString()
    });
});

// Error Handler (must be last)
app.use(errorHandler);

// Server Setup
const server = http.createServer(app);
const io = new Server(server, {
    cors: {
        origin: CONFIG.CLIENT_URL,
        methods: ["GET", "POST"],
        credentials: true
    }
});

// Init Socket
setupSocket(io);

// MongoDB Connection
const connectMongoDB = async () => {
    try {
        await mongoose.connect(CONFIG.MONGO_URI);
        console.log('✅ Initial MongoDB Connection Established');
    } catch (err) {
        console.warn('⚠️ Initial MongoDB Failed (Running in Memory Mode):', err instanceof Error ? err.message : 'Unknown error');
    }
};

// Monitor DB Connection
mongoose.connection.on('connected', () => {
    console.log('🟢 MongoDB Connected: Syncing data...');
    chatStore.setDbStatus(true);
});

mongoose.connection.on('disconnected', () => {
    console.warn('🔴 MongoDB Disconnected: Switching to Memory Mode');
    chatStore.setDbStatus(false);
});

mongoose.connection.on('error', (err) => {
    console.error('❌ MongoDB Error:', err.message);
    chatStore.setDbStatus(false);
});

// Start Server
server.listen(CONFIG.PORT, () => {
    console.log(`🚀 SERVER RUNNING ON PORT ${CONFIG.PORT} (Offline Mode Ready)`);
    connectMongoDB();
});

// Graceful Shutdown
const gracefulShutdown = async (signal: string) => {
    console.log(`\n${signal} received. Starting graceful shutdown...`);

    server.close(() => {
        console.log('HTTP server closed');
    });

    try {
        await mongoose.connection.close();
        console.log('MongoDB connection closed');
    } catch (err) {
        console.error('Error closing MongoDB:', err);
    }

    process.exit(0);
};

process.on('SIGINT', () => gracefulShutdown('SIGINT'));
process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));