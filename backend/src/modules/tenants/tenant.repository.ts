import Database from 'better-sqlite3';
import { v4 as uuidv4 } from 'uuid';
import { slugify } from '../../utils/crypto';

export interface TenantRow {
  id: number;
  uuid: string;
  name: string;
  slug: string;
  plan: string;
  status: string;
  max_users: number;
  max_students: number;
  settings: string;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
}

export interface CreateTenantDto {
  name: string;
  plan?: string;
  maxUsers?: number;
  maxStudents?: number;
}

export class TenantRepository {
  constructor(private db: Database.Database) {}

  findAll(filters: { status?: string; page: number; limit: number }) {
    const offset = (filters.page - 1) * filters.limit;
    const conditions = ['deleted_at IS NULL'];
    const params: unknown[] = [];

    if (filters.status) {
      conditions.push('status = ?');
      params.push(filters.status);
    }

    const where = `WHERE ${conditions.join(' AND ')}`;
    const total = (this.db.prepare(`SELECT COUNT(*) as c FROM tenants ${where}`).get(...params) as { c: number }).c;
    const data = this.db.prepare(`SELECT * FROM tenants ${where} ORDER BY name LIMIT ? OFFSET ?`).all(...params, filters.limit, offset) as TenantRow[];

    return { data, total, page: filters.page, limit: filters.limit, totalPages: Math.ceil(total / filters.limit) };
  }

  findById(id: number): TenantRow | null {
    return (this.db.prepare('SELECT * FROM tenants WHERE id = ? AND deleted_at IS NULL').get(id) as TenantRow) ?? null;
  }

  findByUuid(uuid: string): TenantRow | null {
    return (this.db.prepare('SELECT * FROM tenants WHERE uuid = ? AND deleted_at IS NULL').get(uuid) as TenantRow) ?? null;
  }

  findBySlug(slug: string): TenantRow | null {
    return (this.db.prepare('SELECT * FROM tenants WHERE slug = ? AND deleted_at IS NULL').get(slug) as TenantRow) ?? null;
  }

  create(dto: CreateTenantDto): TenantRow {
    const slug = this.generateUniqueSlug(dto.name);
    const now = new Date().toISOString();
    const uuid = uuidv4();

    this.db.prepare(`
      INSERT INTO tenants (uuid, name, slug, plan, status, max_users, max_students, settings, created_at, updated_at)
      VALUES (?, ?, ?, ?, 'active', ?, ?, '{}', ?, ?)
    `).run(uuid, dto.name, slug, dto.plan ?? 'basic', dto.maxUsers ?? 50, dto.maxStudents ?? 500, now, now);

    return this.findByUuid(uuid)!;
  }

  update(id: number, data: Partial<{ name: string; plan: string; status: string; maxUsers: number; maxStudents: number; settings: string }>): TenantRow | null {
    const fields: string[] = [];
    const params: unknown[] = [];

    if (data.name !== undefined) { fields.push('name = ?'); params.push(data.name); }
    if (data.plan !== undefined) { fields.push('plan = ?'); params.push(data.plan); }
    if (data.status !== undefined) { fields.push('status = ?'); params.push(data.status); }
    if (data.maxUsers !== undefined) { fields.push('max_users = ?'); params.push(data.maxUsers); }
    if (data.maxStudents !== undefined) { fields.push('max_students = ?'); params.push(data.maxStudents); }
    if (data.settings !== undefined) { fields.push('settings = ?'); params.push(data.settings); }

    if (fields.length === 0) return this.findById(id);

    fields.push('updated_at = ?');
    params.push(new Date().toISOString());
    params.push(id);

    this.db.prepare(`UPDATE tenants SET ${fields.join(', ')} WHERE id = ? AND deleted_at IS NULL`).run(...params);
    return this.findById(id);
  }

  softDelete(id: number): void {
    this.db.prepare('UPDATE tenants SET deleted_at = ?, updated_at = ? WHERE id = ?').run(
      new Date().toISOString(), new Date().toISOString(), id
    );
  }

  private generateUniqueSlug(name: string): string {
    let slug = slugify(name);
    let candidate = slug;
    let i = 1;
    while (this.db.prepare('SELECT 1 FROM tenants WHERE slug = ?').get(candidate)) {
      candidate = `${slug}-${i++}`;
    }
    return candidate;
  }
}
