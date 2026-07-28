import { ClassRepository } from './class.repository';
import { AuditService } from '../../core/audit/audit.service';
import { parsePagination } from '../../utils/pagination';
import { Request } from 'express';

export class ClassService {
  constructor(private repo: ClassRepository, private audit: AuditService) {}

  list(req: Request, tenantId: number) {
    const { page, limit } = parsePagination(req);
    const courseId = req.query.courseId ? Number(req.query.courseId) : undefined;
    return this.repo.findAll(tenantId, { courseId, status: req.query.status as string, search: req.query.search as string, page, limit });
  }

  getByUuid(uuid: string, tenantId: number) {
    const cls = this.repo.findByUuid(uuid, tenantId);
    if (!cls) throw Object.assign(new Error('Turma não encontrada'), { status: 404 });
    const staff = this.repo.getStaff(cls.id);
    return { ...cls, staff };
  }

  async create(tenantId: number, data: { courseId: number; name: string; period: string }, by: number, byName?: string) {
    const cls = this.repo.create(tenantId, data, by);
    await this.audit.log({ action: 'CREATE', tenantId, userId: by, userName: byName, entityType: 'classes', entityId: cls.id, newData: data });
    return cls;
  }

  async update(uuid: string, tenantId: number, data: { name?: string; period?: string; status?: string }, by: number, byName?: string) {
    const existing = this.getByUuid(uuid, tenantId);
    this.repo.update(existing.id, data, by);
    await this.audit.log({ action: 'UPDATE', tenantId, userId: by, userName: byName, entityType: 'classes', entityId: existing.id, oldData: existing, newData: data });
    return this.repo.findByUuid(uuid, tenantId);
  }

  async addStaff(uuid: string, tenantId: number, staffId: number, role: string, by: number) {
    const cls = this.repo.findByUuid(uuid, tenantId);
    if (!cls) throw Object.assign(new Error('Turma não encontrada'), { status: 404 });
    this.repo.addStaff(cls.id, staffId, tenantId, role, by);
    return this.repo.getStaff(cls.id);
  }

  async removeStaff(uuid: string, tenantId: number, staffId: number, by: number) {
    const cls = this.repo.findByUuid(uuid, tenantId);
    if (!cls) throw Object.assign(new Error('Turma não encontrada'), { status: 404 });
    this.repo.removeStaff(cls.id, staffId);
  }

  async delete(uuid: string, tenantId: number, by: number, byName?: string) {
    const existing = this.getByUuid(uuid, tenantId);
    this.repo.softDelete(existing.id);
    await this.audit.log({ action: 'DELETE', tenantId, userId: by, userName: byName, entityType: 'classes', entityId: existing.id });
  }
}
