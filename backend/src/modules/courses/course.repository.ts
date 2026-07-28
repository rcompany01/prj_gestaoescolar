import Database from 'better-sqlite3';
import { v4 as uuidv4 } from 'uuid';

export class CourseRepository {
  constructor(private db: Database.Database) {}

  findAll(tenantId: number, filters: { status?: string; search?: string; page: number; limit: number }) {
    const offset = (filters.page - 1) * filters.limit;
    const conds = ['tenant_id = ?', 'deleted_at IS NULL'];
    const params: unknown[] = [tenantId];

    if (filters.status) { conds.push('status = ?'); params.push(filters.status); }
    if (filters.search) { conds.push('name LIKE ?'); params.push(`%${filters.search}%`); }

    const where = `WHERE ${conds.join(' AND ')}`;
    const total = (this.db.prepare(`SELECT COUNT(*) as c FROM courses ${where}`).get(...params) as { c: number }).c;
    const data = this.db.prepare(`SELECT * FROM courses ${where} ORDER BY name LIMIT ? OFFSET ?`).all(...params, filters.limit, offset);

    return { data, total, page: filters.page, limit: filters.limit, totalPages: Math.ceil(total / filters.limit) };
  }

  findByUuid(uuid: string, tenantId: number) {
    return this.db.prepare('SELECT * FROM courses WHERE uuid = ? AND tenant_id = ? AND deleted_at IS NULL').get(uuid, tenantId) as any ?? null;
  }

  findById(id: number, tenantId: number) {
    return this.db.prepare('SELECT * FROM courses WHERE id = ? AND tenant_id = ? AND deleted_at IS NULL').get(id, tenantId) as any ?? null;
  }

  create(tenantId: number, data: { name: string; description?: string }, createdBy: number) {
    const uuid = uuidv4(); const now = new Date().toISOString();
    this.db.prepare(`INSERT INTO courses (uuid, tenant_id, name, description, status, created_at, updated_at, created_by, updated_by) VALUES (?, ?, ?, ?, 'active', ?, ?, ?, ?)`).run(uuid, tenantId, data.name, data.description ?? null, now, now, createdBy, createdBy);
    return this.findByUuid(uuid, tenantId)!;
  }

  update(id: number, data: { name?: string; description?: string; status?: string }, updatedBy: number) {
    const fields: string[] = []; const params: unknown[] = [];
    if (data.name !== undefined) { fields.push('name = ?'); params.push(data.name); }
    if (data.description !== undefined) { fields.push('description = ?'); params.push(data.description); }
    if (data.status !== undefined) { fields.push('status = ?'); params.push(data.status); }
    if (!fields.length) return;
    fields.push('updated_at = ?', 'updated_by = ?'); params.push(new Date().toISOString(), updatedBy, id);
    this.db.prepare(`UPDATE courses SET ${fields.join(', ')} WHERE id = ?`).run(...params);
  }

  softDelete(id: number) {
    const now = new Date().toISOString();
    this.db.prepare('UPDATE courses SET deleted_at = ?, updated_at = ? WHERE id = ?').run(now, now, id);
  }
}
