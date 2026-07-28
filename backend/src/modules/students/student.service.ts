import { StudentRepository } from './student.repository';
import { AuditService } from '../../core/audit/audit.service';
import { parsePagination } from '../../utils/pagination';
import { Request } from 'express';

export class StudentService {
  constructor(private repo: StudentRepository, private audit: AuditService) {}

  list(req: Request, tenantId: number) {
    const { page, limit } = parsePagination(req);
    const classId = req.query.classId ? Number(req.query.classId) : undefined;
    return this.repo.findAll(tenantId, { classId, status: req.query.status as string, search: req.query.search as string, page, limit });
  }

  getByUuid(uuid: string, tenantId: number) {
    const student = this.repo.findByUuid(uuid, tenantId);
    if (!student) throw Object.assign(new Error('Aluno não encontrado'), { status: 404 });
    const enrollments = this.repo.getEnrollments(student.id, tenantId);
    return { ...student, enrollments };
  }

  async create(tenantId: number, data: Parameters<StudentRepository['create']>[1], by: number, byName?: string) {
    const student = this.repo.create(tenantId, data, by);
    await this.audit.log({ action: 'CREATE', tenantId, userId: by, userName: byName, entityType: 'students', entityId: student.id, newData: { name: student.name } });
    return student;
  }

  async update(uuid: string, tenantId: number, data: Parameters<StudentRepository['update']>[1], by: number, byName?: string) {
    const existing = this.repo.findByUuid(uuid, tenantId);
    if (!existing) throw Object.assign(new Error('Aluno não encontrado'), { status: 404 });
    this.repo.update(existing.id, data, by);
    await this.audit.log({ action: 'UPDATE', tenantId, userId: by, userName: byName, entityType: 'students', entityId: existing.id, oldData: existing, newData: data });
    return this.repo.findByUuid(uuid, tenantId);
  }

  async enroll(uuid: string, tenantId: number, classId: number, by: number, byName?: string) {
    const student = this.repo.findByUuid(uuid, tenantId);
    if (!student) throw Object.assign(new Error('Aluno não encontrado'), { status: 404 });
    this.repo.enroll(tenantId, student.id, classId, by);
    await this.audit.log({ action: 'STATUS_CHANGE', tenantId, userId: by, userName: byName, entityType: 'student_enrollments', entityId: student.id, newData: { classId, status: 'active' } });
    return this.repo.getEnrollments(student.id, tenantId);
  }

  async dropout(uuid: string, tenantId: number, classId: number, notes: string | undefined, by: number, byName?: string) {
    const student = this.repo.findByUuid(uuid, tenantId);
    if (!student) throw Object.assign(new Error('Aluno não encontrado'), { status: 404 });
    this.repo.dropout(student.id, classId, notes, by);
    await this.audit.log({ action: 'STATUS_CHANGE', tenantId, userId: by, userName: byName, entityType: 'student_enrollments', entityId: student.id, newData: { classId, status: 'dropout' } });
  }

  async reactivate(uuid: string, tenantId: number, classId: number, by: number, byName?: string) {
    const student = this.repo.findByUuid(uuid, tenantId);
    if (!student) throw Object.assign(new Error('Aluno não encontrado'), { status: 404 });
    this.repo.reactivate(student.id, classId, by);
    await this.audit.log({ action: 'STATUS_CHANGE', tenantId, userId: by, userName: byName, entityType: 'student_enrollments', entityId: student.id, newData: { classId, status: 'active' } });
  }

  async delete(uuid: string, tenantId: number, by: number, byName?: string) {
    const existing = this.repo.findByUuid(uuid, tenantId);
    if (!existing) throw Object.assign(new Error('Aluno não encontrado'), { status: 404 });
    this.repo.softDelete(existing.id);
    await this.audit.log({ action: 'DELETE', tenantId, userId: by, userName: byName, entityType: 'students', entityId: existing.id });
  }
}
