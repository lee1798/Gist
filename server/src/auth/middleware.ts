import { RequestHandler } from 'express';
import { HttpError } from '../errors';
import jwt from 'jsonwebtoken';
import { UserRecord } from '../repo/types';
import { verifyToken } from './tokens';

declare module 'express-serve-static-core' {
  interface Request {
    userId?: string;
    tokenIssuedAt?: number; // seconds
  }
}

/** Reads "Authorization: Bearer <token>". With required=false a missing token is fine (guest), a bad one is still rejected. */
export function authenticate(secret: string, required: boolean): RequestHandler {
  return (req, _res, next) => {
    const header = req.header('authorization');
    if (!header) {
      if (required) return next(new HttpError(401, 'unauthorized', 'Please sign in.'));
      return next();
    }
    const m = /^Bearer\s+(.+)$/i.exec(header);
    const userId = m ? verifyToken(secret, m[1]) : null;
    if (!userId) return next(new HttpError(401, 'unauthorized', 'Your session is not valid. Please sign in again.'));
    req.userId = userId;
    req.tokenIssuedAt = (jwt.decode(m![1]) as { iat?: number } | null)?.iat;
    next();
  };
}

/** A password change signs out every token issued before it. */
export function tokenRevoked(user: UserRecord, issuedAt?: number): boolean {
  return !!user.passwordChangedAt && (issuedAt ?? 0) < Math.floor(user.passwordChangedAt / 1000);
}
