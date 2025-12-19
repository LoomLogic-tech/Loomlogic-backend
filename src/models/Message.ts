import mongoose from 'mongoose';

const MessageSchema = new mongoose.Schema({
    roomId: {
        type: String,
        required: true,
        index: true // Index for faster room queries
    },
    senderId: {
        type: String,
        required: true
    },
    senderRole: {
        type: String,
        enum: ['user', 'admin'],
        default: 'user',
        index: true // Index for filtering by role
    },
    content: {
        type: String,
        required: true,
        maxlength: 5000 // Limit content length
    },
    timestamp: {
        type: Date,
        default: Date.now,
        index: true // Index for sorting by time
    }
}, {
    timestamps: false // We use custom timestamp field
});

// Compound index for common queries (roomId + timestamp)
MessageSchema.index({ roomId: 1, timestamp: 1 });

// Compound index for admin queries (senderRole + timestamp)
MessageSchema.index({ senderRole: 1, timestamp: -1 });

export const Message = mongoose.model('Message', MessageSchema);