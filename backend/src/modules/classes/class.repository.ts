import Database from 'better-sqlite3';
import { v4 as uuidv4 } from 'uuid';

export class ClassRepository {
  constructor(private db: Database.Database) {}

  findAll(tenantId: number, filters: { courseId?: number; status?: string; search?: string; page: number; limit: number }) {
    const offset = (filters.page - 1) * filters.limit;
    const conds = ['cl.tenant_id = ?', 'cl.deleted_at IS NULL'];
    const params: unknown[] = [tenantId];

    if (filters.courseId) { conds.push('cl.course_id = ?'); params.push(filters.courseId); }
    if (filters.status) { conds.push('cl.status = ?'); params.push(filters.status); }
    if (filters.search) { conds.push('cl.name LIKE ?'); params.push(`%${filters.search}%`); }

    const where = `WHERE ${conds.join(' AND ')}`;
    const total = (this.db.prepare(`SELECT COUNT(*) as c FROM classes cl ${where}`).get(...params) as { c: number }).c;
    const data = this.db.prepare(`
      SELECT cl.*, c.name AS course_name,
        (SELECT COUNT(*) FROM student_enrollments se WHERE se.class_id = cl.id AND se.status = 'active') AS student_count
      FROM classes cl
      JOIN courses c ON c.id = cl.course_id
      ${where} ORDER BY cl.name LIMIT ? OFFSET ?
    `).all(...params, filters.limit, offset);

    return { data, total, page: filters.page, limit: filters.limit, totalPages: Math.ceil(total / filters.limit) };
  }

  findByUuid(uuid: string, tenantId: number) {
    return this.db.prepare(`
      SELECT cl.*, c.name AS course_name FROM classes cl JOIN courses c ON c.id = cl.course_id
      WHERE cl.uuid = ? AND cl.tenant_id = ? AND cl.deleted_at IS NULL
    `).get(uuid, tenantId) as any ?? null;
  }

  findById(id: number, tenantId: number) {
    return this.db.prepare('SELECT * FROM classes WHERE id = ? AND tenant_id = ? AND deleted_at IS NULL').get(id, tenantId) as any ?? null;
  }

  create(tenantId: number, data: { courseId: number; name: string; period: string }, createdBy: number) {
    const uuid = uuidv4(); const now = new Date().toISOString();
    this.db.prepare(`INSERT INTO classes (uuid, tenant_id, course_id, name, period, status, created_at, updated_at, created_by, updated_by) VALUES (?, ?, ?, ?, ?, 'active', ?, ?, ?, ?)`).run(uuid, tenantId, data.courseId, data.name, data.period, now, now, createdBy, createdBy);
    return this.findByUuid(uuid, tenantId)!;
  }

  update(id: number, data: { name?: string; period?: string; status?: string }, updatedBy: number) {
    const fields: string[] = []; const params: unknown[] = [];
    if (data.name !== undefined) { fields.push('name = ?'); params.push(data.name); }
    if (data.period !== undefined) { fields.push('period = ?'); params.push(data.period); }
    if (data.status !== undefined) { fields.push('status = ?'); params.push(data.status); }
    if (!fields.length) return;
    fields.push('updated_at = ?', 'updated_by = ?'); params.push(new Date().toISOString(), updatedBy, id);
    this.db.prepare(`UPDATE classes SET ${fields.join(', ')} WHERE id = ?`).run(...params);
  }

  softDelete(id: number) {
    const now = new Date().toISOString();
    this.db.prepare('UPDATE classes SET deleted_at = ?, updated_at = ? WHERE id = ?').run(now, now, id);
  }

  getStaff(classId: number) {
    return this.db.prepare(`
      SELECT s.*, cs.role FROM class_staff cs JOIN staff s ON s.id = cs.staff_id WHERE cs.class_id = ? AND s.deleted_at IS NULL
    `).all(classId);
  }

  addStaff(classId: number, staffId: number, tenantId: number, role: string, createdBy: number) {
    const now = new Date().toISOString();
    this.db.prepare('INSERT OR IGNORE INTO class_staff (tenant_id, class_id, staff_id, role, created_at, created_by) VALUES (?, ?, ?, ?, ?, ?)').run(tenantId, classId, staffId, role, now, createdBy);
  }

  removeStaff(classId: number, staffId: number) {
    this.db.prepare('DELETE FROM class_staff WHERE class_id = ? AND staff_id = ?').run(classId, staffId);
  }
}
