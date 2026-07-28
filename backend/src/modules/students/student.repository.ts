import Database from 'better-sqlite3';
import { v4 as uuidv4 } from 'uuid';

export class StudentRepository {
  constructor(private db: Database.Database) {}

  findAll(tenantId: number, filters: { classId?: number; status?: string; search?: string; page: number; limit: number }) {
    const offset = (filters.page - 1) * filters.limit;

    if (filters.classId) {
      const conds = ['se.class_id = ?', 'se.tenant_id = ?', 's.deleted_at IS NULL'];
      const params: unknown[] = [filters.classId, tenantId];
      if (filters.status) { conds.push('se.status = ?'); params.push(filters.status); }
      if (filters.search) { conds.push('s.name LIKE ?'); params.push(`%${filters.search}%`); }
      const where = `WHERE ${conds.join(' AND ')}`;
      const total = (this.db.prepare(`SELECT COUNT(*) as c FROM student_enrollments se JOIN students s ON s.id = se.student_id ${where}`).get(...params) as { c: number }).c;
      const data = this.db.prepare(`SELECT s.*, se.status AS enrollment_status, se.uuid AS enrollment_uuid, se.enrolled_at, se.dropout_at FROM student_enrollments se JOIN students s ON s.id = se.student_id ${where} ORDER BY s.name LIMIT ? OFFSET ?`).all(...params, filters.limit, offset);
      return { data, total, page: filters.page, limit: filters.limit, totalPages: Math.ceil(total / filters.limit) };
    }

    const conds = ['tenant_id = ?', 'deleted_at IS NULL'];
    const params: unknown[] = [tenantId];
    if (filters.status) { conds.push('status = ?'); params.push(filters.status); }
    if (filters.search) { conds.push('name LIKE ?'); params.push(`%${filters.search}%`); }
    const where = `WHERE ${conds.join(' AND ')}`;
    const total = (this.db.prepare(`SELECT COUNT(*) as c FROM students ${where}`).get(...params) as { c: number }).c;
    const data = this.db.prepare(`SELECT * FROM students ${where} ORDER BY name LIMIT ? OFFSET ?`).all(...params, filters.limit, offset);
    return { data, total, page: filters.page, limit: filters.limit, totalPages: Math.ceil(total / filters.limit) };
  }

  findByUuid(uuid: string, tenantId: number) {
    return this.db.prepare('SELECT * FROM students WHERE uuid = ? AND tenant_id = ? AND deleted_at IS NULL').get(uuid, tenantId) as any ?? null;
  }

  findById(id: number, tenantId: number) {
    return this.db.prepare('SELECT * FROM students WHERE id = ? AND tenant_id = ? AND deleted_at IS NULL').get(id, tenantId) as any ?? null;
  }

  create(tenantId: number, data: { name: string; whatsapp?: string; photo?: string; birthDate?: string }, by: number) {
    const uuid = uuidv4(); const now = new Date().toISOString();
    this.db.prepare(`INSERT INTO students (uuid, tenant_id, name, whatsapp, photo, birth_date, status, created_at, updated_at, created_by, updated_by) VALUES (?, ?, ?, ?, ?, ?, 'active', ?, ?, ?, ?)`).run(uuid, tenantId, data.name, data.whatsapp ?? null, data.photo ?? null, data.birthDate ?? null, now, now, by, by);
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
    this.db.prepare(`UPDATE students SET ${fields.join(', ')} WHERE id = ?`).run(...params);
  }

  softDelete(id: number) {
    const now = new Date().toISOString();
    this.db.prepare('UPDATE students SET deleted_at = ?, updated_at = ? WHERE id = ?').run(now, now, id);
  }

  enroll(tenantId: number, studentId: number, classId: number, by: number) {
    const existing = this.db.prepare('SELECT * FROM student_enrollments WHERE student_id = ? AND class_id = ? AND status = ?').get(studentId, classId, 'active') as any;
    if (existing) throw Object.assign(new Error('Aluno já está matriculado nesta turma'), { status: 409 });

    const uuid = uuidv4(); const now = new Date().toISOString();
    this.db.prepare(`INSERT INTO student_enrollments (uuid, tenant_id, student_id, class_id, status, enrolled_at, created_at, updated_at, created_by, updated_by) VALUES (?, ?, ?, ?, 'active', ?, ?, ?, ?, ?)`).run(uuid, tenantId, studentId, classId, now, now, now, by, by);
  }

  dropout(studentId: number, classId: number, notes: string | undefined, by: number) {
    const now = new Date().toISOString();
    this.db.prepare(`UPDATE student_enrollments SET status = 'dropout', dropout_at = ?, notes = ?, updated_at = ?, updated_by = ? WHERE student_id = ? AND class_id = ? AND status = 'active'`).run(now, notes ?? null, now, by, studentId, classId);
  }

  reactivate(studentId: number, classId: number, by: number) {
    const now = new Date().toISOString();
    this.db.prepare(`UPDATE student_enrollments SET status = 'active', reactivated_at = ?, dropout_at = NULL, updated_at = ?, updated_by = ? WHERE student_id = ? AND class_id = ? AND status = 'dropout'`).run(now, now, by, studentId, classId);
  }

  getEnrollments(studentId: number, tenantId: number) {
    return this.db.prepare(`
      SELECT se.*, cl.name AS class_name, c.name AS course_name FROM student_enrollments se
      JOIN classes cl ON cl.id = se.class_id JOIN courses c ON c.id = cl.course_id
      WHERE se.student_id = ? AND se.tenant_id = ? ORDER BY se.enrolled_at DESC
    `).all(studentId, tenantId);
  }
}
