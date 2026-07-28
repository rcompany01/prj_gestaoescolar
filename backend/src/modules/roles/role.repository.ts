import Database from 'better-sqlite3';
import { v4 as uuidv4 } from 'uuid';

export interface RoleRow {
  id: number;
  uuid: string;
  tenant_id: number | null;
  name: string;
  description: string | null;
  is_system: number;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
}

export class RoleRepository {
  constructor(private db: Database.Database) {}

  findAll(tenantId: number | null, includeSystem = true) {
    const conditions = ['deleted_at IS NULL'];
    const params: unknown[] = [];

    if (tenantId !== null) {
      conditions.push('(tenant_id = ? OR tenant_id IS NULL)');
      params.push(tenantId);
    }
    if (!includeSystem) {
      conditions.push('is_system = 0');
    }

    return this.db.prepare(`SELECT * FROM roles WHERE ${conditions.join(' AND ')} ORDER BY is_system DESC, name`).all(...params) as RoleRow[];
  }

  findById(id: number, tenantId: number | null): RoleRow | null {
    return (this.db.prepare('SELECT * FROM roles WHERE id = ? AND (tenant_id = ? OR tenant_id IS NULL) AND deleted_at IS NULL').get(id, tenantId) as RoleRow) ?? null;
  }

  findByUuid(uuid: string, tenantId: number | null): RoleRow | null {
    return (this.db.prepare('SELECT * FROM roles WHERE uuid = ? AND (tenant_id IS NULL OR tenant_id = ?) AND deleted_at IS NULL').get(uuid, tenantId) as RoleRow) ?? null;
  }

  create(tenantId: number | null, name: string, description: string | null, isSystem: boolean, createdBy: number): RoleRow {
    const uuid = uuidv4();
    const now = new Date().toISOString();
    this.db.prepare(`
      INSERT INTO roles (uuid, tenant_id, name, description, is_system, created_at, updated_at, created_by, updated_by)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(uuid, tenantId, name, description, isSystem ? 1 : 0, now, now, createdBy, createdBy);
    return this.findByUuid(uuid, tenantId)!;
  }

  update(id: number, data: { name?: string; description?: string }, updatedBy: number): void {
    const fields: string[] = [];
    const params: unknown[] = [];
    if (data.name !== undefined) { fields.push('name = ?'); params.push(data.name); }
    if (data.description !== undefined) { fields.push('description = ?'); params.push(data.description); }
    if (!fields.length) return;
    fields.push('updated_at = ?', 'updated_by = ?');
    params.push(new Date().toISOString(), updatedBy, id);
    this.db.prepare(`UPDATE roles SET ${fields.join(', ')} WHERE id = ?`).run(...params);
  }

  softDelete(id: number): void {
    const now = new Date().toISOString();
    this.db.prepare('UPDATE roles SET deleted_at = ?, updated_at = ? WHERE id = ?').run(now, now, id);
  }

  clone(sourceId: number, tenantId: number | null, newName: string, createdBy: number): RoleRow {
    const source = this.db.prepare('SELECT * FROM roles WHERE id = ?').get(sourceId) as RoleRow;
    const clone = this.create(tenantId, newName, source.description, false, createdBy);

    const perms = this.db.prepare('SELECT * FROM permissions WHERE role_id = ?').all(sourceId) as any[];
    const insertPerm = this.db.prepare(`
      INSERT OR IGNORE INTO permissions (uuid, tenant_id, role_id, resource_id, action_id, is_granted, created_at, updated_at, created_by, updated_by)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    const now = new Date().toISOString();
    for (const p of perms) {
      insertPerm.run(uuidv4(), tenantId, clone.id, p.resource_id, p.action_id, p.is_granted, now, now, createdBy, createdBy);
    }

    return clone;
  }
}
