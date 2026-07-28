import Database from 'better-sqlite3';
import { v4 as uuidv4 } from 'uuid';

export class LessonRepository {
  constructor(private db: Database.Database) {}

  findAll(tenantId: number, filters: { classId?: number; date?: string; status?: string; page: number; limit: number }) {
    const offset = (filters.page - 1) * filters.limit;
    const conds = ['l.tenant_id = ?', 'l.deleted_at IS NULL'];
    const params: unknown[] = [tenantId];
    if (filters.classId) { conds.push('l.class_id = ?'); params.push(filters.classId); }
    if (filters.date) { conds.push('l.date = ?'); params.push(filters.date); }
    if (filters.status) { conds.push('l.status = ?'); params.push(filters.status); }
    const where = `WHERE ${conds.join(' AND ')}`;
    const total = (this.db.prepare(`SELECT COUNT(*) as c FROM lessons l ${where}`).get(...params) as { c: number }).c;
    const data = this.db.prepare(`
      SELECT l.*, cl.name AS class_name, s.name AS staff_name
      FROM lessons l JOIN classes cl ON cl.id = l.class_id LEFT JOIN staff s ON s.id = l.staff_id
      ${where} ORDER BY l.date DESC, l.id DESC LIMIT ? OFFSET ?
    `).all(...params, filters.limit, offset);
    return { data, total, page: filters.page, limit: filters.limit, totalPages: Math.ceil(total / filters.limit) };
  }

  findByUuid(uuid: string, tenantId: number) {
    return this.db.prepare(`
      SELECT l.*, cl.name AS class_name, s.name AS staff_name FROM lessons l
      JOIN classes cl ON cl.id = l.class_id LEFT JOIN staff s ON s.id = l.staff_id
      WHERE l.uuid = ? AND l.tenant_id = ? AND l.deleted_at IS NULL
    `).get(uuid, tenantId) as any ?? null;
  }

  findById(id: number, tenantId: number) {
    return this.db.prepare('SELECT * FROM lessons WHERE id = ? AND tenant_id = ? AND deleted_at IS NULL').get(id, tenantId) as any ?? null;
  }

  create(tenantId: number, data: { classId: number; staffId?: number; name: string; date: string; type: string }, by: number) {
    const uuid = uuidv4(); const now = new Date().toISOString();
    this.db.prepare(`INSERT INTO lessons (uuid, tenant_id, class_id, staff_id, name, date, type, status, created_at, updated_at, created_by, updated_by) VALUES (?, ?, ?, ?, ?, ?, ?, 'scheduled', ?, ?, ?, ?)`).run(uuid, tenantId, data.classId, data.staffId ?? null, data.name, data.date, data.type, now, now, by, by);
    return this.findByUuid(uuid, tenantId)!;
  }

  update(id: number, data: { name?: string; date?: string; staffId?: number; type?: string; status?: string }, by: number) {
    const fields: string[] = []; const params: unknown[] = [];
    if (data.name !== undefined) { fields.push('name = ?'); params.push(data.name); }
    if (data.date !== undefined) { fields.push('date = ?'); params.push(data.date); }
    if (data.staffId !== undefined) { fields.push('staff_id = ?'); params.push(data.staffId); }
    if (data.type !== undefined) { fields.push('type = ?'); params.push(data.type); }
    if (data.status !== undefined) { fields.push('status = ?'); params.push(data.status); }
    if (!fields.length) return;
    fields.push('updated_at = ?', 'updated_by = ?'); params.push(new Date().toISOString(), by, id);
    this.db.prepare(`UPDATE lessons SET ${fields.join(', ')} WHERE id = ?`).run(...params);
  }

  softDelete(id: number) {
    const now = new Date().toISOString();
    this.db.prepare('UPDATE lessons SET deleted_at = ?, updated_at = ? WHERE id = ?').run(now, now, id);
  }
}
