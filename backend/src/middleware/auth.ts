import { Request, Response, NextFunction } from 'express';

// Extend Express Request type to include userId
declare global {
  namespace Express {
    interface Request {
      userId: string;
    }
  }
}

/**
 * Middleware to set current user ID
 * For v1, returns a fixed user ID
 * In future, this will extract from JWT or session
 */
export function getCurrentUser(req: Request, res: Response, next: NextFunction) {
  req.userId = 'default-user';
  next();
}
