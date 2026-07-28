import { PermissionRepository, PermissionEntry } from './permission.repository';
import { AuthorizationEngine } from './authorization.engine';
import { AuditService } from '../audit/audit.service';

export class PermissionService {
  constructor(
    private permissionRepository: PermissionRepository,
    private authorizationEngine: AuthorizationEngine,
    private auditService: AuditService
  ) {}

  getModulesWithResources() {
    return this.permissionRepository.getAllModulesWithResources();
  }

  getAllResources() {
    return this.permissionRepository.getAllResources();
  }

  getAllActions() {
    return this.permissionRepository.getAllActions();
  }

  getDependencies() {
    return this.permissionRepository.getResourceDependencies();
  }

  getRolePermissions(roleId: number, tenantId: number | null) {
    return this.authorizationEngine.getPermissionsForRole(roleId, tenantId);
  }

  async setRolePermissions(
    roleId: number,
    tenantId: number | null,
    permissions: PermissionEntry[],
    updatedBy: number,
    updatedByName?: string
  ): Promise<void> {
    const oldPerms = this.authorizationEngine.getPermissionsForRole(roleId, tenantId);

    this.permissionRepository.setRolePermissions(roleId, tenantId, permissions, updatedBy);

    this.authorizationEngine.invalidateCache(updatedBy, tenantId);

    await this.auditService.log({
      action: 'PERMISSION_CHANGE',
      tenantId: tenantId ?? undefined,
      userId: updatedBy,
      userName: updatedByName,
      entityType: 'permissions',
      entityId: String(roleId),
      oldData: oldPerms,
      newData: permissions,
    });
  }

  validatePermissionDependencies(permissions: PermissionEntry[]): Record<string, string[]> {
    const granted = new Set(permissions.filter((p) => p.isGranted).map((p) => `${p.resourceCode}:${p.actionCode}`));
    const errors: Record<string, string[]> = {};

    for (const perm of permissions.filter((p) => p.isGranted)) {
      const missing = this.authorizationEngine.validateDependencies(perm.resourceCode, perm.actionCode, granted);
      if (missing.length > 0) {
        errors[`${perm.resourceCode}:${perm.actionCode}`] = missing;
      }
    }

    return errors;
  }

  getUserMenuItems(userId: number, tenantId: number | null) {
    return this.authorizationEngine.getMenuItems(userId, tenantId);
  }

  getUserPermissions(userId: number, tenantId: number | null) {
    return this.authorizationEngine.getUserPermissions(userId, tenantId);
  }
}
