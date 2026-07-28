import { RoleRepository } from './role.repository';
import { PermissionService } from '../../core/authorization/permission.service';
import { AuditService } from '../../core/audit/audit.service';

export class RoleService {
  constructor(
    private roleRepository: RoleRepository,
    private permissionService: PermissionService,
    private auditService: AuditService
  ) {}

  list(tenantId: number | null) {
    return this.roleRepository.findAll(tenantId);
  }

  getByUuid(uuid: string, tenantId: number | null) {
    const role = this.roleRepository.findByUuid(uuid, tenantId);
    if (!role) throw Object.assign(new Error('Perfil não encontrado'), { status: 404 });
    const permissions = this.permissionService.getRolePermissions(role.id, tenantId);
    return { ...role, permissions };
  }

  async create(tenantId: number | null, name: string, description: string | null, createdBy: number, createdByName?: string) {
    const role = this.roleRepository.create(tenantId, name, description, false, createdBy);
    await this.auditService.log({ action: 'CREATE', tenantId: tenantId ?? undefined, userId: createdBy, userName: createdByName, entityType: 'roles', entityId: role.id, newData: { name } });
    return role;
  }

  async update(uuid: string, tenantId: number | null, data: { name?: string; description?: string }, updatedBy: number, updatedByName?: string) {
    const role = this.roleRepository.findByUuid(uuid, tenantId);
    if (!role) throw Object.assign(new Error('Perfil não encontrado'), { status: 404 });
    if (role.is_system) throw Object.assign(new Error('Perfis do sistema não podem ser editados'), { status: 403 });
    this.roleRepository.update(role.id, data, updatedBy);
    await this.auditService.log({ action: 'UPDATE', tenantId: tenantId ?? undefined, userId: updatedBy, userName: updatedByName, entityType: 'roles', entityId: role.id, oldData: role, newData: data });
    return this.roleRepository.findByUuid(uuid, tenantId);
  }

  async clone(uuid: string, tenantId: number | null, newName: string, createdBy: number, createdByName?: string) {
    const source = this.roleRepository.findByUuid(uuid, tenantId);
    if (!source) throw Object.assign(new Error('Perfil não encontrado'), { status: 404 });
    const clone = this.roleRepository.clone(source.id, tenantId, newName, createdBy);
    await this.auditService.log({ action: 'CREATE', tenantId: tenantId ?? undefined, userId: createdBy, userName: createdByName, entityType: 'roles', entityId: clone.id, metadata: { clonedFrom: source.id } });
    return clone;
  }

  async delete(uuid: string, tenantId: number | null, deletedBy: number, deletedByName?: string) {
    const role = this.roleRepository.findByUuid(uuid, tenantId);
    if (!role) throw Object.assign(new Error('Perfil não encontrado'), { status: 404 });
    if (role.is_system) throw Object.assign(new Error('Perfis do sistema não podem ser excluídos'), { status: 403 });
    this.roleRepository.softDelete(role.id);
    await this.auditService.log({ action: 'DELETE', tenantId: tenantId ?? undefined, userId: deletedBy, userName: deletedByName, entityType: 'roles', entityId: role.id });
  }

  async setPermissions(uuid: string, tenantId: number | null, permissions: Array<{ resourceCode: string; actionCode: string; isGranted: boolean }>, updatedBy: number, updatedByName?: string) {
    const role = this.roleRepository.findByUuid(uuid, tenantId);
    if (!role) throw Object.assign(new Error('Perfil não encontrado'), { status: 404 });

    const errors = this.permissionService.validatePermissionDependencies(permissions);
    if (Object.keys(errors).length > 0) {
      throw Object.assign(new Error('Dependências de permissão não satisfeitas'), { status: 400, details: errors });
    }

    await this.permissionService.setRolePermissions(role.id, tenantId, permissions, updatedBy, updatedByName);
  }
}
