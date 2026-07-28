import Database from 'better-sqlite3';
import { v4 as uuidv4 } from 'uuid';
import { hashToken } from '../../utils/crypto';

interface UserRow {
  id: number;
  uuid: string;
  tenant_id: number | null;
  name: string;
  email: string;
  password_hash: string;
  status: string;
  avatar: string | null;
  is_super_admin: number;
  last_login: string | null;
  tenant_slug: string | null;
  tenant_status: string | null;
  tenant_uuid: string | null;
}

interface SessionRow {
  id: number;
  uuid: string;
  user_id: number;
  tenant_id: number | null;
  refresh_token_hash: string;
  expires_at: string;
  revoked_at: string | null;
}

export class AuthRepository {
  constructor(private db: Database.Database) {}

  findUserForLogin(email: string, tenantSlug?: string): UserRow | null {
    if (tenantSlug) {
      const stmt = this.db.prepare(`
        SELECT u.*, t.slug AS tenant_slug, t.status AS tenant_status, t.uuid AS tenant_uuid
        FROM users u
        JOIN tenants t ON t.id = u.tenant_id
        WHERE u.email = ? AND t.slug = ? AND u.deleted_at IS NULL
        LIMIT 1
      `);
      return (stmt.get(email, tenantSlug) as UserRow) ?? null;
    }

    const stmt = this.db.prepare(`
      SELECT u.*, NULL AS tenant_slug, NULL AS tenant_status, NULL AS tenant_uuid
      FROM users u
      WHERE u.email = ? AND u.tenant_id IS NULL AND u.is_super_admin = 1 AND u.deleted_at IS NULL
      LIMIT 1
    `);
    return (stmt.get(email) as UserRow) ?? null;
  }

  findUserById(id: number): UserRow | null {
    const stmt = this.db.prepare(`
      SELECT u.*, t.slug AS tenant_slug, t.status AS tenant_status, t.uuid AS tenant_uuid
      FROM users u
      LEFT JOIN tenants t ON t.id = u.tenant_id
      WHERE u.id = ? AND u.deleted_at IS NULL
    `);
    return (stmt.get(id) as UserRow) ?? null;
  }

  createSession(
    userId: number,
    tenantId: number | null,
    refreshToken: string,
    ipAddress?: string,
    userAgent?: string,
    expiresAt?: Date
  ): number {
    const expiry = expiresAt ?? new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);
    const stmt = this.db.prepare(`
      INSERT INTO sessions (uuid, user_id, tenant_id, refresh_token_hash, ip_address, user_agent, expires_at, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `);
    const result = stmt.run(
      uuidv4(),
      userId,
      tenantId,
      hashToken(refreshToken),
      ipAddress ?? null,
      userAgent ?? null,
      expiry.toISOString(),
      new Date().toISOString()
    );
    return result.lastInsertRowid as number;
  }

  findSession(sessionId: number, refreshToken: string): SessionRow | null {
    const stmt = this.db.prepare(`
      SELECT * FROM sessions
      WHERE id = ? AND refresh_token_hash = ? AND revoked_at IS NULL AND expires_at > ?
    `);
    return (stmt.get(sessionId, hashToken(refreshToken), new Date().toISOString()) as SessionRow) ?? null;
  }

  revokeSession(sessionId: number): void {
    this.db.prepare('UPDATE sessions SET revoked_at = ? WHERE id = ?').run(
      new Date().toISOString(),
      sessionId
    );
  }

  revokeAllUserSessions(userId: number): void {
    this.db.prepare('UPDATE sessions SET revoked_at = ? WHERE user_id = ? AND revoked_at IS NULL').run(
      new Date().toISOString(),
      userId
    );
  }

  updateLastLogin(userId: number): void {
    this.db.prepare('UPDATE users SET last_login = ? WHERE id = ?').run(
      new Date().toISOString(),
      userId
    );
  }

  getUserRoles(userId: number, tenantId: number | null): string[] {
    const stmt = this.db.prepare(`
      SELECT r.name FROM user_roles ur
      JOIN roles r ON r.id = ur.role_id
      WHERE ur.user_id = ? AND (ur.tenant_id = ? OR ur.tenant_id IS NULL) AND r.deleted_at IS NULL
    `);
    const rows = stmt.all(userId, tenantId) as { name: string }[];
    return rows.map((r) => r.name);
  }
}
