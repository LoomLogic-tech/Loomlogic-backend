import { Request, Response, NextFunction } from 'express';
import { ValidationError } from '../utils/validation';

export interface AppError extends Error {
    statusCode?: number;
    isOperational?: boolean;
}

export const errorHandler = (
    err: AppError | Error,
    req: Request,
    res: Response,
    next: NextFunction
) => {
    let statusCode = 500;
    let message = 'Internal Server Error';

    if (err instanceof ValidationError) {
        statusCode = 400;
        message = err.message;
    } else if (err.name === 'JsonWebTokenError') {
        statusCode = 401;
        message = 'Invalid token';
    } else if (err.name === 'TokenExpiredError') {
        statusCode = 401;
        message = 'Token expired';
    } else if ('statusCode' in err && err.statusCode) {
        statusCode = err.statusCode;
        message = err.message || message;
    } else if (err.message) {
        message = err.message;
    }

    // Log error for debugging (in production, use proper logging service)
    console.error(`[${statusCode}] ${req.method} ${req.path}:`, err);

    res.status(statusCode).json({
        success: false,
        error: message,
        ...(process.env.NODE_ENV === 'development' && { stack: err.stack })
    });
};

export const asyncHandler = (fn: Function) => {
    return (req: Request, res: Response, next: NextFunction) => {
        Promise.resolve(fn(req, res, next)).catch(next);
    };
};
