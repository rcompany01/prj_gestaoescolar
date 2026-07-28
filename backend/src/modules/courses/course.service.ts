import { CourseRepository } from './course.repository';
import { AuditService } from '../../core/audit/audit.service';
import { parsePagination } from '../../utils/pagination';
import { Request } from 'express';

export class CourseService {
  constructor(private repo: CourseRepository, private audit: AuditService) {}

  list(req: Request, tenantId: number) {
    const { page, limit } = parsePagination(req);
    return this.repo.findAll(tenantId, { status: req.query.status as string, search: req.query.search as string, page, limit });
  }

  getByUuid(uuid: string, tenantId: number) {
    const course = this.repo.findByUuid(uuid, tenantId);
    if (!course) throw Object.assign(new Error('Curso não encontrado'), { status: 404 });
    return course;
  }

  async create(tenantId: number, data: { name: string; description?: string }, by: number, byName?: string) {
    const course = this.repo.create(tenantId, data, by);
    await this.audit.log({ action: 'CREATE', tenantId, userId: by, userName: byName, entityType: 'courses', entityId: course.id, newData: data });
    return course;
  }

  async update(uuid: string, tenantId: number, data: { name?: string; description?: string; status?: string }, by: number, byName?: string) {
    const existing = this.getByUuid(uuid, tenantId);
    this.repo.update(existing.id, data, by);
    await this.audit.log({ action: 'UPDATE', tenantId, userId: by, userName: byName, entityType: 'courses', entityId: existing.id, oldData: existing, newData: data });
    return this.repo.findByUuid(uuid, tenantId);
  }

  async delete(uuid: string, tenantId: number, by: number, byName?: string) {
    const existing = this.getByUuid(uuid, tenantId);
    this.repo.softDelete(existing.id);
    await this.audit.log({ action: 'DELETE', tenantId, userId: by, userName: byName, entityType: 'courses', entityId: existing.id });
  }
}
