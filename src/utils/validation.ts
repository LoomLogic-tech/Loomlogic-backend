import { IMessageData } from '../types';
import { CONFIG } from '../config/constants';

export class ValidationError extends Error {
    constructor(message: string) {
        super(message);
        this.name = 'ValidationError';
    }
}

export const validateMessage = (data: IMessageData): void => {
    if (!data || typeof data !== 'object') {
        throw new ValidationError('Invalid message data');
    }

    if (!data.content || typeof data.content !== 'string') {
        throw new ValidationError('Message content is required');
    }

    if (data.content.trim().length === 0) {
        throw new ValidationError('Message content cannot be empty');
    }

    if (data.content.length > CONFIG.MAX_MESSAGE_LENGTH) {
        throw new ValidationError(`Message exceeds maximum length of ${CONFIG.MAX_MESSAGE_LENGTH} characters`);
    }
};

export const validateRoomId = (roomId: string): void => {
    if (!roomId || typeof roomId !== 'string') {
        throw new ValidationError('Room ID is required');
    }

    if (roomId.trim().length === 0) {
        throw new ValidationError('Room ID cannot be empty');
    }
};

export const validateAdminCredentials = (username: string, password: string): void => {
    if (!username || typeof username !== 'string' || username.trim().length === 0) {
        throw new ValidationError('Username is required');
    }

    if (!password || typeof password !== 'string' || password.trim().length === 0) {
        throw new ValidationError('Password is required');
    }
};
