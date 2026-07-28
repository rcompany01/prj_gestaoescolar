import Database from 'better-sqlite3';
import { v4 as uuidv4 } from 'uuid';
import { hashPassword } from '../../utils/crypto';

export interface UserRow {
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
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
  created_by: number | null;
  updated_by: number | null;
}

export interface CreateUserDto {
  name: string;
  email: string;
  password: string;
  roleIds?: number[];
}

export class UserRepository {
  constructor(private db: Database.Database) {}

  findAll(tenantId: number | null, filters: { status?: string; search?: string; page: number; limit: number }) {
    const offset = (filters.page - 1) * filters.limit;
    const conditions = ['u.deleted_at IS NULL', 'u.is_super_admin = 0'];
    const params: unknown[] = [];

    if (tenantId !== null) {
      conditions.push('u.tenant_id = ?');
      params.push(tenantId);
    }
    if (filters.status) {
      conditions.push('u.status = ?');
      params.push(filters.status);
    }
    if (filters.search) {
      conditions.push('(u.name LIKE ? OR u.email LIKE ?)');
      params.push(`%${filters.search}%`, `%${filters.search}%`);
    }

    const where = `WHERE ${conditions.join(' AND ')}`;
    const total = (this.db.prepare(`SELECT COUNT(*) as c FROM users u ${where}`).get(...params) as { c: number }).c;
    const data = this.db.prepare(`
      SELECT u.*, GROUP_CONCAT(r.name) AS role_names
      FROM users u
      LEFT JOIN user_roles ur ON ur.user_id = u.id
      LEFT JOIN roles r ON r.id = ur.role_id AND r.deleted_at IS NULL
      ${where}
      GROUP BY u.id
      ORDER BY u.name
      LIMIT ? OFFSET ?
    `).all(...params, filters.limit, offset);

    return { data, total, page: filters.page, limit: filters.limit, totalPages: Math.ceil(total / filters.limit) };
  }

  findById(id: number, tenantId?: number | null): UserRow | null {
    const conditions = ['u.id = ?', 'u.deleted_at IS NULL'];
    const params: unknown[] = [id];
    if (tenantId !== undefined) { conditions.push('u.tenant_id = ?'); params.push(tenantId); }
    return (this.db.prepare(`SELECT u.* FROM users u WHERE ${conditions.join(' AND ')}`).get(...params) as UserRow) ?? null;
  }

  findByUuid(uuid: string, tenantId?: number | null): UserRow | null {
    const conditions = ['u.uuid = ?', 'u.deleted_at IS NULL'];
    const params: unknown[] = [uuid];
    if (tenantId !== undefined) { conditions.push('u.tenant_id = ?'); params.push(tenantId); }
    return (this.db.prepare(`SELECT u.* FROM users u WHERE ${conditions.join(' AND ')}`).get(...params) as UserRow) ?? null;
  }

  findByEmail(email: string, tenantId: number | null): UserRow | null {
    return (this.db.prepare('SELECT * FROM users WHERE email = ? AND tenant_id IS ? AND deleted_at IS NULL').get(email, tenantId) as UserRow) ?? null;
  }

  async create(tenantId: number | null, dto: CreateUserDto, createdBy: number): Promise<UserRow> {
    const hash = await hashPassword(dto.password);
    const uuid = uuidv4();
    const now = new Date().toISOString();

    const tx = this.db.transaction(() => {
      this.db.prepare(`
        INSERT INTO users (uuid, tenant_id, name, email, password_hash, status, created_at, updated_at, created_by, updated_by)
        VALUES (?, ?, ?, ?, ?, 'active', ?, ?, ?, ?)
      `).run(uuid, tenantId, dto.name, dto.email, hash, now, now, createdBy, createdBy);

      const user = this.findByUuid(uuid)!;

      if (dto.roleIds?.length) {
        const insertRole = this.db.prepare('INSERT OR IGNORE INTO user_roles (user_id, role_id, tenant_id, created_at, created_by) VALUES (?, ?, ?, ?, ?)');
        for (const roleId of dto.roleIds) {
          insertRole.run(user.id, roleId, tenantId, now, createdBy);
        }
      }

      return user;
    });

    return tx();
  }

  update(id: number, data: Partial<{ name: string; email: string; status: string; avatar: string }>, updatedBy: number): UserRow | null {
    const fields: string[] = [];
    const params: unknown[] = [];

    if (data.name !== undefined) { fields.push('name = ?'); params.push(data.name); }
    if (data.email !== undefined) { fields.push('email = ?'); params.push(data.email); }
    if (data.status !== undefined) { fields.push('status = ?'); params.push(data.status); }
    if (data.avatar !== undefined) { fields.push('avatar = ?'); params.push(data.avatar); }

    if (fields.length === 0) return this.findById(id);

    fields.push('updated_at = ?', 'updated_by = ?');
    params.push(new Date().toISOString(), updatedBy, id);

    this.db.prepare(`UPDATE users SET ${fields.join(', ')} WHERE id = ?`).run(...params);
    return this.findById(id);
  }

  async updatePassword(id: number, newPassword: string, updatedBy: number): Promise<void> {
    const hash = await hashPassword(newPassword);
    this.db.prepare('UPDATE users SET password_hash = ?, updated_at = ?, updated_by = ? WHERE id = ?').run(
      hash, new Date().toISOString(), updatedBy, id
    );
  }

  softDelete(id: number): void {
    const now = new Date().toISOString();
    this.db.prepare('UPDATE users SET deleted_at = ?, updated_at = ? WHERE id = ?').run(now, now, id);
  }

  setRoles(userId: number, roleIds: number[], tenantId: number | null, createdBy: number): void {
    const now = new Date().toISOString();
    const tx = this.db.transaction(() => {
      this.db.prepare('DELETE FROM user_roles WHERE user_id = ? AND (tenant_id = ? OR tenant_id IS NULL)').run(userId, tenantId);
      const stmt = this.db.prepare('INSERT OR IGNORE INTO user_roles (user_id, role_id, tenant_id, created_at, created_by) VALUES (?, ?, ?, ?, ?)');
      for (const roleId of roleIds) {
        stmt.run(userId, roleId, tenantId, now, createdBy);
      }
    });
    tx();
  }

  getUserRoles(userId: number, tenantId: number | null) {
    return this.db.prepare(`
      SELECT r.* FROM user_roles ur JOIN roles r ON r.id = ur.role_id
      WHERE ur.user_id = ? AND (ur.tenant_id = ? OR ur.tenant_id IS NULL) AND r.deleted_at IS NULL
    `).all(userId, tenantId);
  }
}
