import { StaffRepository } from './staff.repository';
import { AuditService } from '../../core/audit/audit.service';
import { parsePagination } from '../../utils/pagination';
import { Request } from 'express';

export class StaffService {
  constructor(private repo: StaffRepository, private audit: AuditService) {}

  list(req: Request, tenantId: number) {
    const { page, limit } = parsePagination(req);
    return this.repo.findAll(tenantId, { status: req.query.status as string, search: req.query.search as string, page, limit });
  }

  getByUuid(uuid: string, tenantId: number) {
    const staff = this.repo.findByUuid(uuid, tenantId);
    if (!staff) throw Object.assign(new Error('Membro da equipe não encontrado'), { status: 404 });
    const classes = this.repo.getClasses(staff.id, tenantId);
    return { ...staff, classes };
  }

  async create(tenantId: number, data: Parameters<StaffRepository['create']>[1], by: number, byName?: string) {
    const staff = this.repo.create(tenantId, data, by);
    await this.audit.log({ action: 'CREATE', tenantId, userId: by, userName: byName, entityType: 'staff', entityId: staff.id, newData: { name: staff.name } });
    return staff;
  }

  async update(uuid: string, tenantId: number, data: Parameters<StaffRepository['update']>[1], by: number, byName?: string) {
    const existing = this.repo.findByUuid(uuid, tenantId);
    if (!existing) throw Object.assign(new Error('Membro da equipe não encontrado'), { status: 404 });
    this.repo.update(existing.id, data, by);
    await this.audit.log({ action: 'UPDATE', tenantId, userId: by, userName: byName, entityType: 'staff', entityId: existing.id, oldData: existing, newData: data });
    return this.repo.findByUuid(uuid, tenantId);
  }

  async delete(uuid: string, tenantId: number, by: number, byName?: string) {
    const existing = this.repo.findByUuid(uuid, tenantId);
    if (!existing) throw Object.assign(new Error('Membro da equipe não encontrado'), { status: 404 });
    this.repo.softDelete(existing.id);
    await this.audit.log({ action: 'DELETE', tenantId, userId: by, userName: byName, entityType: 'staff', entityId: existing.id });
  }
}
