import jwt from 'jsonwebtoken';

export function signToken(secret: string, userId: string, expiresInSeconds = 60 * 60 * 24 * 30): string {
  return jwt.sign({ sub: userId }, secret, { expiresIn: expiresInSeconds, algorithm: 'HS256' });
}

export function verifyToken(secret: string, token: string): string | null {
  try {
    const p = jwt.verify(token, secret, { algorithms: ['HS256'] });
    return typeof p === 'object' && typeof p.sub === 'string' ? p.sub : null;
  } catch {
    return null;
  }
}
