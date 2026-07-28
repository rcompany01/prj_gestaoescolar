import Database from 'better-sqlite3';
import { v4 as uuidv4 } from 'uuid';

export interface AttendanceEntry {
  participantId: number;
  status: 'present' | 'absent' | 'justified';
  justification?: string;
}

export class AttendanceRepository {
  constructor(private db: Database.Database) {}

  getLessonStudentAttendance(lessonId: number, tenantId: number) {
    const lesson = this.db.prepare('SELECT * FROM lessons WHERE id = ? AND tenant_id = ?').get(lessonId, tenantId) as any;
    if (!lesson) return null;

    const existingAttendance = this.db.prepare(`
      SELECT sa.*, s.name AS student_name, s.photo FROM student_attendance sa
      JOIN students s ON s.id = sa.student_id
      WHERE sa.lesson_id = ? AND sa.tenant_id = ?
      ORDER BY s.name
    `).all(lessonId, tenantId) as any[];

    const dropoutDate = new Date(lesson.date);
    const enrolledStudents = this.db.prepare(`
      SELECT s.*, se.uuid AS enrollment_uuid FROM student_enrollments se
      JOIN students s ON s.id = se.student_id
      WHERE se.class_id = ? AND se.tenant_id = ? AND se.status = 'active'
      AND (se.dropout_at IS NULL OR se.dropout_at > ?)
      AND s.deleted_at IS NULL ORDER BY s.name
    `).all(lesson.class_id, tenantId, dropoutDate.toISOString()) as any[];

    const attendanceMap = new Map(existingAttendance.map((a) => [a.student_id, a]));

    return {
      lesson,
      attendance: enrolledStudents.map((student) => ({
        student,
        attendance: attendanceMap.get(student.id) ?? { status: 'present', justification: null },
        isRecorded: attendanceMap.has(student.id),
      })),
    };
  }

  getLessonStaffAttendance(lessonId: number, tenantId: number) {
    return this.db.prepare(`
      SELECT sa.*, s.name AS staff_name, s.photo FROM staff_attendance sa
      JOIN staff s ON s.id = sa.staff_id
      WHERE sa.lesson_id = ? AND sa.tenant_id = ? ORDER BY s.name
    `).all(lessonId, tenantId);
  }

  saveStudentAttendance(lessonId: number, tenantId: number, entries: AttendanceEntry[], by: number): void {
    const now = new Date().toISOString();
    const upsert = this.db.prepare(`
      INSERT INTO student_attendance (uuid, tenant_id, lesson_id, student_id, status, justification, created_at, updated_at, created_by, updated_by)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(lesson_id, student_id) DO UPDATE SET status = excluded.status, justification = excluded.justification, updated_at = excluded.updated_at, updated_by = excluded.updated_by
    `);

    const tx = this.db.transaction(() => {
      for (const entry of entries) {
        upsert.run(uuidv4(), tenantId, lessonId, entry.participantId, entry.status, entry.justification ?? null, now, now, by, by);
      }

      this.db.prepare('UPDATE lessons SET status = ?, updated_at = ?, updated_by = ? WHERE id = ?').run('completed', now, by, lessonId);
    });

    tx();
  }

  saveStaffAttendance(lessonId: number, tenantId: number, entries: AttendanceEntry[], by: number): void {
    const now = new Date().toISOString();
    const upsert = this.db.prepare(`
      INSERT INTO staff_attendance (uuid, tenant_id, lesson_id, staff_id, status, justification, created_at, updated_at, created_by, updated_by)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(lesson_id, staff_id) DO UPDATE SET status = excluded.status, justification = excluded.justification, updated_at = excluded.updated_at, updated_by = excluded.updated_by
    `);

    const tx = this.db.transaction(() => {
      for (const entry of entries) {
        upsert.run(uuidv4(), tenantId, lessonId, entry.participantId, entry.status, entry.justification ?? null, now, now, by, by);
      }
    });

    tx();
  }

  getStudentAttendanceSummary(studentId: number, classId: number, tenantId: number) {
    return this.db.prepare(`
      SELECT
        COUNT(*) AS total_lessons,
        SUM(CASE WHEN sa.status = 'present' THEN 1 ELSE 0 END) AS present_count,
        SUM(CASE WHEN sa.status = 'absent' THEN 1 ELSE 0 END) AS absent_count,
        SUM(CASE WHEN sa.status = 'justified' THEN 1 ELSE 0 END) AS justified_count
      FROM lessons l
      LEFT JOIN student_attendance sa ON sa.lesson_id = l.id AND sa.student_id = ?
      WHERE l.class_id = ? AND l.tenant_id = ? AND l.status = 'completed' AND l.deleted_at IS NULL
    `).get(studentId, classId, tenantId);
  }

  getClassAttendanceReport(classId: number, tenantId: number) {
    return this.db.prepare(`
      SELECT s.id, s.name, s.photo,
        COUNT(DISTINCT l.id) AS total_lessons,
        SUM(CASE WHEN sa.status = 'present' THEN 1 ELSE 0 END) AS present_count,
        SUM(CASE WHEN sa.status = 'absent' THEN 1 ELSE 0 END) AS absent_count,
        SUM(CASE WHEN sa.status = 'justified' THEN 1 ELSE 0 END) AS justified_count
      FROM student_enrollments se
      JOIN students s ON s.id = se.student_id AND s.deleted_at IS NULL
      LEFT JOIN lessons l ON l.class_id = ? AND l.status = 'completed' AND l.deleted_at IS NULL
      LEFT JOIN student_attendance sa ON sa.lesson_id = l.id AND sa.student_id = s.id
      WHERE se.class_id = ? AND se.tenant_id = ? AND se.status = 'active'
      GROUP BY s.id, s.name ORDER BY s.name
    `).all(classId, classId, tenantId);
  }
}
