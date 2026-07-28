import Database from 'better-sqlite3';
import { v4 as uuidv4 } from 'uuid';

export class StaffRepository {
  constructor(private db: Database.Database) {}

  findAll(tenantId: number, filters: { status?: string; search?: string; page: number; limit: number }) {
    const offset = (filters.page - 1) * filters.limit;
    const conds = ['tenant_id = ?', 'deleted_at IS NULL'];
    const params: unknown[] = [tenantId];
    if (filters.status) { conds.push('status = ?'); params.push(filters.status); }
    if (filters.search) { conds.push('name LIKE ?'); params.push(`%${filters.search}%`); }
    const where = `WHERE ${conds.join(' AND ')}`;
    const total = (this.db.prepare(`SELECT COUNT(*) as c FROM staff ${where}`).get(...params) as { c: number }).c;
    const data = this.db.prepare(`SELECT * FROM staff ${where} ORDER BY name LIMIT ? OFFSET ?`).all(...params, filters.limit, offset);
    return { data, total, page: filters.page, limit: filters.limit, totalPages: Math.ceil(total / filters.limit) };
  }

  findByUuid(uuid: string, tenantId: number) {
    return this.db.prepare('SELECT * FROM staff WHERE uuid = ? AND tenant_id = ? AND deleted_at IS NULL').get(uuid, tenantId) as any ?? null;
  }

  findById(id: number, tenantId: number) {
    return this.db.prepare('SELECT * FROM staff WHERE id = ? AND tenant_id = ? AND deleted_at IS NULL').get(id, tenantId) as any ?? null;
  }

  create(tenantId: number, data: { name: string; whatsapp?: string; photo?: string; birthDate?: string }, by: number) {
    const uuid = uuidv4(); const now = new Date().toISOString();
    this.db.prepare(`INSERT INTO staff (uuid, tenant_id, name, whatsapp, photo, birth_date, status, created_at, updated_at, created_by, updated_by) VALUES (?, ?, ?, ?, ?, ?, 'active', ?, ?, ?, ?)`).run(uuid, tenantId, data.name, data.whatsapp ?? null, data.photo ?? null, data.birthDate ?? null, now, now, by, by);
    return this.findByUuid(uuid, tenantId)!;
  }

  update(id: number, data: { name?: string; whatsapp?: string; photo?: string; birthDate?: string; status?: string }, by: number) {
    const fields: string[] = []; const params: unknown[] = [];
    if (data.name !== undefined) { fields.push('name = ?'); params.push(data.name); }
    if (data.whatsapp !== undefined) { fields.push('whatsapp = ?'); params.push(data.whatsapp); }
    if (data.photo !== undefined) { fields.push('photo = ?'); params.push(data.photo); }
    if (data.birthDate !== undefined) { fields.push('birth_date = ?'); params.push(data.birthDate); }
    if (data.status !== undefined) { fields.push('status = ?'); params.push(data.status); }
    if (!fields.length) return;
    fields.push('updated_at = ?', 'updated_by = ?'); params.push(new Date().toISOString(), by, id);
    this.db.prepare(`UPDATE staff SET ${fields.join(', ')} WHERE id = ?`).run(...params);
  }

  softDelete(id: number) {
    const now = new Date().toISOString();
    this.db.prepare('UPDATE staff SET deleted_at = ?, updated_at = ? WHERE id = ?').run(now, now, id);
  }

  getClasses(staffId: number, tenantId: number) {
    return this.db.prepare(`
      SELECT cl.*, c.name AS course_name, cs.role FROM class_staff cs
      JOIN classes cl ON cl.id = cs.class_id JOIN courses c ON c.id = cl.course_id
      WHERE cs.staff_id = ? AND cs.tenant_id = ? AND cl.deleted_at IS NULL
    `).all(staffId, tenantId);
  }
}
