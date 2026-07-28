import { AuthRepository } from './auth.repository';
import { JwtService } from './jwt.service';
import { comparePassword } from '../../utils/crypto';
import { generateSecureToken } from '../../utils/crypto';
import { AuditService } from '../audit/audit.service';

interface LoginParams {
  email: string;
  password: string;
  tenantSlug?: string;
  ipAddress?: string;
  userAgent?: string;
}

interface AuthTokens {
  accessToken: string;
  refreshToken: string;
  user: {
    id: number;
    uuid: string;
    name: string;
    email: string;
    isSuperAdmin: boolean;
    tenantId: number | null;
    tenantSlug: string | null;
    roles: string[];
  };
}

export class AuthService {
  constructor(
    private authRepository: AuthRepository,
    private jwtService: JwtService,
    private auditService: AuditService
  ) {}

  async login(params: LoginParams): Promise<AuthTokens> {
    const user = this.authRepository.findUserForLogin(params.email, params.tenantSlug);

    if (!user) {
      await this.auditService.log({
        action: 'LOGIN_FAILED',
        entityType: 'auth',
        metadata: { email: params.email, reason: 'user_not_found' },
        ipAddress: params.ipAddress,
      });
      throw new Error('Credenciais inválidas');
    }

    if (user.status !== 'active') {
      throw new Error('Usuário inativo ou suspenso');
    }

    if (user.tenant_status && user.tenant_status !== 'active') {
      throw new Error('Escola inativa ou suspensa');
    }

    const valid = await comparePassword(params.password, user.password_hash);
    if (!valid) {
      await this.auditService.log({
        action: 'LOGIN_FAILED',
        tenantId: user.tenant_id ?? undefined,
        userId: user.id,
        entityType: 'auth',
        metadata: { reason: 'wrong_password' },
        ipAddress: params.ipAddress,
      });
      throw new Error('Credenciais inválidas');
    }

    const roles = this.authRepository.getUserRoles(user.id, user.tenant_id);
    const refreshToken = generateSecureToken(48);

    const sessionId = this.authRepository.createSession(
      user.id,
      user.tenant_id,
      refreshToken,
      params.ipAddress,
      params.userAgent
    );

    this.authRepository.updateLastLogin(user.id);

    const accessToken = this.jwtService.signAccessToken({
      sub: user.uuid,
      userId: user.id,
      tenantId: user.tenant_id,
      tenantSlug: user.tenant_slug,
      isSuperAdmin: user.is_super_admin === 1,
    });

    const refreshTokenSigned = this.jwtService.signRefreshToken({
      sub: user.uuid,
      sessionId,
    });

    await this.auditService.log({
      action: 'LOGIN',
      tenantId: user.tenant_id ?? undefined,
      userId: user.id,
      userName: user.name,
      userEmail: user.email,
      entityType: 'auth',
      ipAddress: params.ipAddress,
    });

    return {
      accessToken,
      refreshToken: refreshTokenSigned,
      user: {
        id: user.id,
        uuid: user.uuid,
        name: user.name,
        email: user.email,
        isSuperAdmin: user.is_super_admin === 1,
        tenantId: user.tenant_id,
        tenantSlug: user.tenant_slug,
        roles,
      },
    };
  }

  async refresh(refreshTokenSigned: string, ipAddress?: string): Promise<{ accessToken: string; refreshToken: string }> {
    let payload;
    try {
      payload = this.jwtService.verifyRefreshToken(refreshTokenSigned);
    } catch {
      throw new Error('Token de renovação inválido ou expirado');
    }

    const session = this.authRepository.findSession(payload.sessionId, refreshTokenSigned);
    if (!session) {
      throw new Error('Sessão inválida ou expirada');
    }

    const user = this.authRepository.findUserById(session.user_id);
    if (!user || user.status !== 'active') {
      throw new Error('Usuário não encontrado ou inativo');
    }

    this.authRepository.revokeSession(session.id);

    const newRefreshToken = generateSecureToken(48);
    const sessionId = this.authRepository.createSession(
      user.id,
      session.tenant_id,
      newRefreshToken,
      ipAddress
    );

    const accessToken = this.jwtService.signAccessToken({
      sub: user.uuid,
      userId: user.id,
      tenantId: user.tenant_id,
      tenantSlug: (user as any).tenant_slug,
      isSuperAdmin: user.is_super_admin === 1,
    });

    const newRefreshTokenSigned = this.jwtService.signRefreshToken({
      sub: user.uuid,
      sessionId,
    });

    return { accessToken, refreshToken: newRefreshTokenSigned };
  }

  async logout(sessionId: number, userId: number, tenantId?: number, ipAddress?: string): Promise<void> {
    this.authRepository.revokeSession(sessionId);
    await this.auditService.log({
      action: 'LOGOUT',
      tenantId,
      userId,
      entityType: 'auth',
      ipAddress,
    });
  }

  getMe(userId: number): object {
    const user = this.authRepository.findUserById(userId);
    if (!user) throw new Error('Usuário não encontrado');
    const roles = this.authRepository.getUserRoles(user.id, user.tenant_id);
    return {
      id: user.id,
      uuid: user.uuid,
      name: user.name,
      email: user.email,
      avatar: user.avatar,
      isSuperAdmin: user.is_super_admin === 1,
      tenantId: user.tenant_id,
      tenantSlug: (user as any).tenant_slug,
      roles,
      lastLogin: user.last_login,
    };
  }
}
