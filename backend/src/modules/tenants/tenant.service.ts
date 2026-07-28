import { TenantRepository, CreateTenantDto } from './tenant.repository';
import { AuditService } from '../../core/audit/audit.service';
import { parsePagination, buildPaginatedResult } from '../../utils/pagination';
import { Request } from 'express';

export class TenantService {
  constructor(
    private tenantRepository: TenantRepository,
    private auditService: AuditService
  ) {}

  list(req: Request) {
    const { page, limit } = parsePagination(req);
    const status = req.query.status as string | undefined;
    return this.tenantRepository.findAll({ status, page, limit });
  }

  getById(id: number) {
    const tenant = this.tenantRepository.findById(id);
    if (!tenant) throw Object.assign(new Error('Escola não encontrada'), { status: 404 });
    return tenant;
  }

  getByUuid(uuid: string) {
    const tenant = this.tenantRepository.findByUuid(uuid);
    if (!tenant) throw Object.assign(new Error('Escola não encontrada'), { status: 404 });
    return tenant;
  }

  async create(dto: CreateTenantDto, createdBy: number, createdByName?: string) {
    const tenant = this.tenantRepository.create(dto);
    await this.auditService.log({
      action: 'CREATE',
      userId: createdBy,
      userName: createdByName,
      entityType: 'tenants',
      entityId: tenant.id,
      newData: tenant,
    });
    return tenant;
  }

  async update(uuid: string, data: Parameters<TenantRepository['update']>[1], updatedBy: number, updatedByName?: string) {
    const existing = this.getByUuid(uuid);
    const updated = this.tenantRepository.update(existing.id, data);
    await this.auditService.log({
      action: 'UPDATE',
      userId: updatedBy,
      userName: updatedByName,
      entityType: 'tenants',
      entityId: existing.id,
      oldData: existing,
      newData: updated,
    });
    return updated;
  }

  async delete(uuid: string, deletedBy: number, deletedByName?: string) {
    const existing = this.getByUuid(uuid);
    this.tenantRepository.softDelete(existing.id);
    await this.auditService.log({
      action: 'DELETE',
      userId: deletedBy,
      userName: deletedByName,
      entityType: 'tenants',
      entityId: existing.id,
      oldData: existing,
    });
  }
}
