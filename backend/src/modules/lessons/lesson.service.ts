import { LessonRepository } from './lesson.repository';
import { AuditService } from '../../core/audit/audit.service';
import { parsePagination } from '../../utils/pagination';
import { Request } from 'express';

export class LessonService {
  constructor(private repo: LessonRepository, private audit: AuditService) {}

  list(req: Request, tenantId: number) {
    const { page, limit } = parsePagination(req);
    const classId = req.query.classId ? Number(req.query.classId) : undefined;
    return this.repo.findAll(tenantId, { classId, date: req.query.date as string, status: req.query.status as string, page, limit });
  }

  getByUuid(uuid: string, tenantId: number) {
    const lesson = this.repo.findByUuid(uuid, tenantId);
    if (!lesson) throw Object.assign(new Error('Aula não encontrada'), { status: 404 });
    return lesson;
  }

  async create(tenantId: number, data: Parameters<LessonRepository['create']>[1], by: number, byName?: string) {
    const lesson = this.repo.create(tenantId, data, by);
    await this.audit.log({ action: 'CREATE', tenantId, userId: by, userName: byName, entityType: 'lessons', entityId: lesson.id, newData: data });
    return lesson;
  }

  async update(uuid: string, tenantId: number, data: Parameters<LessonRepository['update']>[1], by: number, byName?: string) {
    const existing = this.repo.findByUuid(uuid, tenantId);
    if (!existing) throw Object.assign(new Error('Aula não encontrada'), { status: 404 });
    this.repo.update(existing.id, data, by);
    await this.audit.log({ action: 'UPDATE', tenantId, userId: by, userName: byName, entityType: 'lessons', entityId: existing.id, oldData: existing, newData: data });
    return this.repo.findByUuid(uuid, tenantId);
  }

  async delete(uuid: string, tenantId: number, by: number, byName?: string) {
    const existing = this.repo.findByUuid(uuid, tenantId);
    if (!existing) throw Object.assign(new Error('Aula não encontrada'), { status: 404 });
    this.repo.softDelete(existing.id);
    await this.audit.log({ action: 'DELETE', tenantId, userId: by, userName: byName, entityType: 'lessons', entityId: existing.id });
  }
}
