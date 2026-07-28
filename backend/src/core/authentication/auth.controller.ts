import { Request, Response } from 'express';
import { z } from 'zod';
import { AuthService } from './auth.service';
import { AuthenticatedRequest } from '../../types';
import * as R from '../../utils/response';

const loginSchema = z.object({
  email: z.string().email('E-mail inválido'),
  password: z.string().min(1, 'Senha obrigatória'),
  tenantSlug: z.string().optional(),
});

export class AuthController {
  constructor(private authService: AuthService) {}

  login = async (req: Request, res: Response): Promise<Response> => {
    const parsed = loginSchema.safeParse(req.body);
    if (!parsed.success) {
      return R.badRequest(res, 'Dados inválidos', parsed.error.flatten().fieldErrors as Record<string, string[]>);
    }

    const ip = (req.headers['x-forwarded-for'] as string)?.split(',')[0] ?? req.socket.remoteAddress ?? '';
    const ua = req.headers['user-agent'] ?? '';

    try {
      const result = await this.authService.login({
        ...parsed.data,
        ipAddress: ip,
        userAgent: ua,
      });
      return R.ok(res, result, 'Login realizado com sucesso');
    } catch (err: any) {
      return R.unauthorized(res, err.message);
    }
  };

  refresh = async (req: Request, res: Response): Promise<Response> => {
    const { refreshToken } = req.body as { refreshToken?: string };
    if (!refreshToken) return R.badRequest(res, 'Refresh token obrigatório');

    const ip = (req.headers['x-forwarded-for'] as string)?.split(',')[0] ?? req.socket.remoteAddress ?? '';

    try {
      const tokens = await this.authService.refresh(refreshToken, ip);
      return R.ok(res, tokens);
    } catch (err: any) {
      return R.unauthorized(res, err.message);
    }
  };

  logout = async (req: AuthenticatedRequest, res: Response): Promise<Response> => {
    if (!req.user) return R.unauthorized(res);

    const token = req.headers.authorization?.replace('Bearer ', '') ?? '';
    let sessionId: number | undefined;

    try {
      const { refreshToken } = req.body as { refreshToken?: string };
      if (refreshToken) {
        const payload = (await import('./jwt.service')).default.verifyRefreshToken(refreshToken);
        sessionId = payload.sessionId;
      }
    } catch { /* token already expired — that's fine */ }

    if (sessionId) {
      const ip = (req.headers['x-forwarded-for'] as string)?.split(',')[0] ?? req.socket.remoteAddress ?? '';
      await this.authService.logout(sessionId, req.user.id, req.user.tenantId ?? undefined, ip);
    }

    return R.ok(res, null, 'Logout realizado com sucesso');
  };

  me = (req: AuthenticatedRequest, res: Response): Response => {
    if (!req.user) return R.unauthorized(res);
    try {
      const user = this.authService.getMe(req.user.id);
      return R.ok(res, user);
    } catch (err: any) {
      return R.notFound(res, err.message);
    }
  };
}
