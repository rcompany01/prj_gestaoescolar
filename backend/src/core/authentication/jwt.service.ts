import jwt from 'jsonwebtoken';
import { JwtPayload, JwtRefreshPayload } from '../../types';

export class JwtService {
  private readonly secret: string;
  private readonly accessExpiresIn: string;
  private readonly refreshExpiresIn: string;

  constructor() {
    this.secret = process.env.JWT_SECRET ?? 'change-me-in-production';
    this.accessExpiresIn = process.env.JWT_ACCESS_EXPIRES_IN ?? '8h';
    this.refreshExpiresIn = process.env.JWT_REFRESH_EXPIRES_IN ?? '30d';
  }

  signAccessToken(payload: Omit<JwtPayload, 'iat' | 'exp'>): string {
    return jwt.sign(payload, this.secret, {
      expiresIn: this.accessExpiresIn,
    } as jwt.SignOptions);
  }

  signRefreshToken(payload: Omit<JwtRefreshPayload, 'iat' | 'exp'>): string {
    return jwt.sign(payload, this.secret, {
      expiresIn: this.refreshExpiresIn,
    } as jwt.SignOptions);
  }

  verifyAccessToken(token: string): JwtPayload {
    return jwt.verify(token, this.secret) as JwtPayload;
  }

  verifyRefreshToken(token: string): JwtRefreshPayload {
    return jwt.verify(token, this.secret) as JwtRefreshPayload;
  }

  decodeToken(token: string): JwtPayload | null {
    try {
      return jwt.decode(token) as JwtPayload;
    } catch {
      return null;
    }
  }
}

export default new JwtService();
