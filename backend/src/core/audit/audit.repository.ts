import Database from 'better-sqlite3';
import { v4 as uuidv4 } from 'uuid';

interface InsertParams {
  action: string;
  tenantId?: number;
  userId?: number;
  userName?: string;
  userEmail?: string;
  entityType: string;
  entityId?: string;
  oldData?: string;
  newData?: string;
  ipAddress?: string;
  userAgent?: string;
  metadata?: string;
}

export class AuditRepository {
  constructor(private db: Database.Database) {}

  insert(params: InsertParams): void {
    this.db.prepare(`
      INSERT INTO audit_logs
        (uuid, tenant_id, user_id, user_name, user_email, action, entity_type, entity_id,
         old_data, new_data, ip_address, user_agent, metadata, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      uuidv4(),
      params.tenantId ?? null,
      params.userId ?? null,
      params.userName ?? null,
      params.userEmail ?? null,
      params.action,
      params.entityType,
      params.entityId ?? null,
      params.oldData ?? null,
      params.newData ?? null,
      params.ipAddress ?? null,
      params.userAgent ?? null,
      params.metadata ?? null,
      new Date().toISOString()
    );
  }

  findAll(filters: {
    tenantId?: number;
    userId?: number;
    action?: string;
    entityType?: string;
    from?: string;
    to?: string;
    page?: number;
    limit?: number;
  }) {
    const page = filters.page ?? 1;
    const limit = Math.min(filters.limit ?? 50, 200);
    const offset = (page - 1) * limit;

    const conditions: string[] = [];
    const params: unknown[] = [];

    if (filters.tenantId !== undefined) {
      conditions.push('tenant_id = ?');
      params.push(filters.tenantId);
    }
    if (filters.userId !== undefined) {
      conditions.push('user_id = ?');
      params.push(filters.userId);
    }
    if (filters.action) {
      conditions.push('action = ?');
      params.push(filters.action);
    }
    if (filters.entityType) {
      conditions.push('entity_type = ?');
      params.push(filters.entityType);
    }
    if (filters.from) {
      conditions.push('created_at >= ?');
      params.push(filters.from);
    }
    if (filters.to) {
      conditions.push('created_at <= ?');
      params.push(filters.to);
    }

    const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
    const total = (this.db.prepare(`SELECT COUNT(*) as c FROM audit_logs ${where}`).get(...params) as { c: number }).c;
    const data = this.db.prepare(`SELECT * FROM audit_logs ${where} ORDER BY created_at DESC LIMIT ? OFFSET ?`).all(...params, limit, offset);

    return { data, total, page, limit, totalPages: Math.ceil(total / limit) };
  }
}
