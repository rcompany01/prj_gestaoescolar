import Database from 'better-sqlite3';
import { AuthenticatedUser } from '../../types';

export interface PermissionRow {
  resource_code: string;
  action_code: string;
  is_granted: number;
}

export interface MenuItem {
  moduleId: number;
  moduleName: string;
  moduleIcon: string;
  moduleOrder: number;
  resourceId: number;
  resourceCode: string;
  resourceName: string;
}

export class AuthorizationEngine {
  private cache = new Map<string, Set<string>>();
  private cacheExpiry = new Map<string, number>();
  private readonly TTL_MS = 60_000;

  constructor(private db: Database.Database) {}

  private getCacheKey(userId: number, tenantId: number | null): string {
    return `${userId}:${tenantId ?? 'global'}`;
  }

  private loadPermissions(userId: number, tenantId: number | null): Set<string> {
    const key = this.getCacheKey(userId, tenantId);
    const now = Date.now();

    if (this.cache.has(key) && (this.cacheExpiry.get(key) ?? 0) > now) {
      return this.cache.get(key)!;
    }

    const rows = this.db.prepare(`
      SELECT r.code AS resource_code, a.code AS action_code, p.is_granted
      FROM user_roles ur
      JOIN permissions p ON p.role_id = ur.role_id AND (p.tenant_id = ur.tenant_id OR p.tenant_id IS NULL)
      JOIN resources r ON r.id = p.resource_id
      JOIN actions a ON a.id = p.action_id
      WHERE ur.user_id = ? AND (ur.tenant_id = ? OR ur.tenant_id IS NULL)
      AND p.is_granted = 1
    `).all(userId, tenantId) as PermissionRow[];

    const perms = new Set(rows.filter((r) => r.is_granted).map((r) => `${r.resource_code}:${r.action_code}`));

    this.cache.set(key, perms);
    this.cacheExpiry.set(key, now + this.TTL_MS);

    return perms;
  }

  can(user: AuthenticatedUser, resourceCode: string, actionCode: string): boolean {
    if (user.isSuperAdmin) return true;

    const perms = this.loadPermissions(user.id, user.tenantId);
    return perms.has(`${resourceCode}:${actionCode}`);
  }

  canAny(user: AuthenticatedUser, checks: Array<[string, string]>): boolean {
    if (user.isSuperAdmin) return true;
    return checks.some(([res, act]) => this.can(user, res, act));
  }

  invalidateCache(userId: number, tenantId: number | null): void {
    const key = this.getCacheKey(userId, tenantId);
    this.cache.delete(key);
    this.cacheExpiry.delete(key);
  }

  getUserPermissions(userId: number, tenantId: number | null): string[] {
    return Array.from(this.loadPermissions(userId, tenantId));
  }

  getMenuItems(userId: number, tenantId: number | null): MenuItem[] {
    const perms = this.loadPermissions(userId, tenantId);

    const items = this.db.prepare(`
      SELECT DISTINCT
        m.id AS moduleId, m.name AS moduleName, m.icon AS moduleIcon, m.display_order AS moduleOrder,
        r.id AS resourceId, r.code AS resourceCode, r.name AS resourceName
      FROM modules m
      JOIN resources r ON r.module_id = m.id
      JOIN resource_actions ra ON ra.resource_id = r.id
      JOIN actions a ON a.id = ra.action_id AND a.code = 'VIEW'
      ORDER BY m.display_order, r.name
    `).all() as MenuItem[];

    return items.filter((item) => perms.has(`${item.resourceCode}:VIEW`));
  }

  getPermissionsForRole(roleId: number, tenantId: number | null): PermissionRow[] {
    return this.db.prepare(`
      SELECT r.code AS resource_code, a.code AS action_code, p.is_granted
      FROM permissions p
      JOIN resources r ON r.id = p.resource_id
      JOIN actions a ON a.id = p.action_id
      WHERE p.role_id = ? AND (p.tenant_id = ? OR p.tenant_id IS NULL)
    `).all(roleId, tenantId) as PermissionRow[];
  }

  validateDependencies(resourceCode: string, actionCode: string, grantedPermissions: Set<string>): string[] {
    const rows = this.db.prepare(`
      SELECT dr.code AS dep_resource, da.code AS dep_action
      FROM resource_dependencies rd
      JOIN resources r ON r.id = rd.resource_id AND r.code = ?
      JOIN actions a ON a.id = rd.action_id AND a.code = ?
      JOIN resources dr ON dr.id = rd.depends_on_resource_id
      JOIN actions da ON da.id = rd.depends_on_action_id
    `).all(resourceCode, actionCode) as { dep_resource: string; dep_action: string }[];

    return rows
      .filter((r) => !grantedPermissions.has(`${r.dep_resource}:${r.dep_action}`))
      .map((r) => `${r.dep_resource}:${r.dep_action}`);
  }
}
