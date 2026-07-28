import { AttendanceRepository, AttendanceEntry } from './attendance.repository';
import { LessonRepository } from '../lessons/lesson.repository';
import { AuditService } from '../../core/audit/audit.service';

export class AttendanceService {
  constructor(
    private repo: AttendanceRepository,
    private lessonRepo: LessonRepository,
    private audit: AuditService
  ) {}

  getLessonAttendance(lessonId: number, tenantId: number) {
    const result = this.repo.getLessonStudentAttendance(lessonId, tenantId);
    if (!result) throw Object.assign(new Error('Aula não encontrada'), { status: 404 });
    const staffAttendance = this.repo.getLessonStaffAttendance(lessonId, tenantId);
    return { ...result, staffAttendance };
  }

  async saveStudentAttendance(lessonId: number, tenantId: number, entries: AttendanceEntry[], by: number, byName?: string) {
    const lesson = this.lessonRepo.findById(lessonId, tenantId);
    if (!lesson) throw Object.assign(new Error('Aula não encontrada'), { status: 404 });

    this.repo.saveStudentAttendance(lessonId, tenantId, entries, by);

    await this.audit.log({
      action: 'UPDATE',
      tenantId,
      userId: by,
      userName: byName,
      entityType: 'attendance',
      entityId: lessonId,
      newData: { lessonId, count: entries.length },
    });
  }

  async saveStaffAttendance(lessonId: number, tenantId: number, entries: AttendanceEntry[], by: number, byName?: string) {
    const lesson = this.lessonRepo.findById(lessonId, tenantId);
    if (!lesson) throw Object.assign(new Error('Aula não encontrada'), { status: 404 });

    this.repo.saveStaffAttendance(lessonId, tenantId, entries, by);

    await this.audit.log({
      action: 'UPDATE',
      tenantId,
      userId: by,
      userName: byName,
      entityType: 'staff_attendance',
      entityId: lessonId,
      newData: { lessonId, count: entries.length },
    });
  }

  getStudentSummary(studentId: number, classId: number, tenantId: number) {
    return this.repo.getStudentAttendanceSummary(studentId, classId, tenantId);
  }

  getClassReport(classId: number, tenantId: number) {
    return this.repo.getClassAttendanceReport(classId, tenantId);
  }
}
