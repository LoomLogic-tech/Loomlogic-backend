export interface ITokenPayload {
  userId: string;
  role: 'user' | 'admin';
  username?: string;
  iat?: number;
  exp?: number;
}

export interface IMessageData {
  targetRoomId?: string; // Admin ต้องส่งอันนี้เพื่อระบุห้อง
  content: string;
}

export interface IMessage {
  _id?: string;
  roomId: string;
  senderId: string;
  senderRole: 'user' | 'admin';
  content: string;
  timestamp: Date | string;
  synced?: boolean;
}

export interface IAuthResponse {
  success: boolean;
  isNewUser?: boolean;
  userId?: string;
  token?: string;
  role?: 'user' | 'admin';
  error?: string;
}

export interface IActiveRoom {
  _id: string;
  lastMessage: string;
  timestamp: Date | string;
}

export interface ISocketError {
  message: string;
  code?: string;
}