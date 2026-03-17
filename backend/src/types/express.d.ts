// 扩展 Express Request 类型
import 'express';

declare global {
  namespace Express {
    interface Request {
      userId?: number;
      username?: string;
      role?: string;
    }
  }
}

export {};
