import Database from 'better-sqlite3';
import { v4 as uuidv4 } from 'uuid';

export interface PermissionEntry {
  resourceCode: string;
  actionCode: string;
  isGranted: boolean;
}

export class PermissionRepository {
  constructor(private db: Database.Database) {}

  findResourceByCode(code: string) {
    return this.db.prepare('SELECT * FROM resources WHERE code = ?').get(code) as any;
  }

  findActionByCode(code: string) {
    return this.db.prepare('SELECT * FROM actions WHERE code = ?').get(code) as any;
  }

  setRolePermissions(roleId: number, tenantId: number | null, permissions: PermissionEntry[], updatedBy: number): void {
    const deleteStmt = this.db.prepare('DELETE FROM permissions WHERE role_id = ? AND (tenant_id = ? OR tenant_id IS NULL)');
    const insertStmt = this.db.prepare(`
      INSERT INTO permissions (uuid, tenant_id, role_id, resource_id, action_id, is_granted, created_at, updated_at, created_by, updated_by)
      SELECT ?, ?, ?, r.id, a.id, ?, ?, ?, ?, ?
      FROM resources r, actions a
      WHERE r.code = ? AND a.code = ?
    `);

    const now = new Date().toISOString();

    const tx = this.db.transaction(() => {
      deleteStmt.run(roleId, tenantId);
      for (const perm of permissions) {
        insertStmt.run(
          uuidv4(), tenantId, roleId, perm.isGranted ? 1 : 0, now, now, updatedBy, updatedBy,
          perm.resourceCode, perm.actionCode
        );
      }
    });

    tx();
  }

  getAllModulesWithResources() {
    const modules = this.db.prepare(`
      SELECT m.*,
        json_group_array(json_object(
          'id', r.id, 'uuid', r.uuid, 'code', r.code, 'name', r.name,
          'actions', (
            SELECT json_group_array(json_object('code', a.code, 'name', a.name))
            FROM resource_actions ra JOIN actions a ON a.id = ra.action_id
            WHERE ra.resource_id = r.id
          )
        )) AS resources
      FROM modules m
      LEFT JOIN resources r ON r.module_id = m.id
      GROUP BY m.id
      ORDER BY m.display_order
    `).all() as any[];

    return modules.map((m) => ({
      ...m,
      resources: JSON.parse(m.resources ?? '[]'),
    }));
  }

  getAllResources() {
    return this.db.prepare(`
      SELECT r.*, m.name AS module_name FROM resources r JOIN modules m ON m.id = r.module_id ORDER BY m.display_order, r.name
    `).all();
  }

  getAllActions() {
    return this.db.prepare('SELECT * FROM actions ORDER BY code').all();
  }

  getResourceDependencies() {
    return this.db.prepare(`
      SELECT r.code AS resource_code, a.code AS action_code,
             dr.code AS depends_on_resource, da.code AS depends_on_action
      FROM resource_dependencies rd
      JOIN resources r ON r.id = rd.resource_id
      JOIN actions a ON a.id = rd.action_id
      JOIN resources dr ON dr.id = rd.depends_on_resource_id
      JOIN actions da ON da.id = rd.depends_on_action_id
    `).all();
  }
}
