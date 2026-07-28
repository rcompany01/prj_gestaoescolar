import { Response, NextFunction } from 'express';
import jwtService from '../core/authentication/jwt.service';
import { AuthenticatedRequest } from '../types';
import { unauthorized } from '../utils/response';

export function authMiddleware(req: AuthenticatedRequest, res: Response, next: NextFunction): void {
  const header = req.headers.authorization;
  if (!header?.startsWith('Bearer ')) {
    unauthorized(res);
    return;
  }

  const token = header.replace('Bearer ', '');

  try {
    const payload = jwtService.verifyAccessToken(token);
    req.user = {
      id: payload.userId,
      uuid: payload.sub,
      name: '',
      email: '',
      tenantId: payload.tenantId,
      tenantUuid: null,
      tenantSlug: payload.tenantSlug,
      isSuperAdmin: payload.isSuperAdmin,
      roles: [],
    };
    req.tenantId = payload.tenantId ?? undefined;
    req.ipAddress = (req.headers['x-forwarded-for'] as string)?.split(',')[0] ?? req.socket.remoteAddress ?? '';
    next();
  } catch {
    unauthorized(res, 'Token inválido ou expirado');
  }
}

export function superAdminMiddleware(req: AuthenticatedRequest, res: Response, next: NextFunction): void {
  if (!req.user?.isSuperAdmin) {
    unauthorized(res, 'Acesso restrito ao administrador do sistema');
    return;
  }
  next();
}
