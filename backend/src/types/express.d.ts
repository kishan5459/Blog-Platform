import type { IUser } from '@/models/user';

declare global {
  namespace Express {
    interface Request {
      userId?: string;
      userRole?: IUser['role'];
    }
  }
}
