import { AuditRepository } from './audit.repository';
import { AuditAction } from '../../types';

interface LogParams {
  action: AuditAction;
  tenantId?: number;
  userId?: number;
  userName?: string;
  userEmail?: string;
  entityType: string;
  entityId?: string | number;
  oldData?: unknown;
  newData?: unknown;
  ipAddress?: string;
  userAgent?: string;
  metadata?: unknown;
}

export class AuditService {
  constructor(private auditRepository: AuditRepository) {}

  async log(params: LogParams): Promise<void> {
    this.auditRepository.insert({
      ...params,
      entityId: params.entityId !== undefined ? String(params.entityId) : undefined,
      oldData: params.oldData ? JSON.stringify(params.oldData) : undefined,
      newData: params.newData ? JSON.stringify(params.newData) : undefined,
      metadata: params.metadata ? JSON.stringify(params.metadata) : undefined,
    });
  }

  list(filters: {
    tenantId?: number;
    userId?: number;
    action?: string;
    entityType?: string;
    from?: string;
    to?: string;
    page?: number;
    limit?: number;
  }) {
    return this.auditRepository.findAll(filters);
  }
}
