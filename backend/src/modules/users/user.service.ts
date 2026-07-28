import { UserRepository, CreateUserDto } from './user.repository';
import { AuditService } from '../../core/audit/audit.service';
import { parsePagination } from '../../utils/pagination';
import { Request } from 'express';

export class UserService {
  constructor(
    private userRepository: UserRepository,
    private auditService: AuditService
  ) {}

  list(req: Request, tenantId: number | null) {
    const { page, limit } = parsePagination(req);
    const status = req.query.status as string | undefined;
    const search = req.query.search as string | undefined;
    return this.userRepository.findAll(tenantId, { status, search, page, limit });
  }

  getByUuid(uuid: string, tenantId: number | null) {
    const user = this.userRepository.findByUuid(uuid, tenantId);
    if (!user) throw Object.assign(new Error('Usuário não encontrado'), { status: 404 });
    const roles = this.userRepository.getUserRoles(user.id, tenantId);
    return { ...user, roles };
  }

  async create(tenantId: number | null, dto: CreateUserDto, createdBy: number, createdByName?: string) {
    const existing = this.userRepository.findByEmail(dto.email, tenantId);
    if (existing) throw Object.assign(new Error('E-mail já cadastrado nesta escola'), { status: 409 });

    const user = await this.userRepository.create(tenantId, dto, createdBy);
    await this.auditService.log({
      action: 'CREATE',
      tenantId: tenantId ?? undefined,
      userId: createdBy,
      userName: createdByName,
      entityType: 'users',
      entityId: user.id,
      newData: { name: user.name, email: user.email },
    });
    return user;
  }

  async update(uuid: string, tenantId: number | null, data: Parameters<UserRepository['update']>[1], updatedBy: number, updatedByName?: string) {
    const existing = this.userRepository.findByUuid(uuid, tenantId);
    if (!existing) throw Object.assign(new Error('Usuário não encontrado'), { status: 404 });

    if (data.email && data.email !== existing.email) {
      const dup = this.userRepository.findByEmail(data.email, tenantId);
      if (dup) throw Object.assign(new Error('E-mail já em uso'), { status: 409 });
    }

    const updated = this.userRepository.update(existing.id, data, updatedBy);
    await this.auditService.log({
      action: 'UPDATE',
      tenantId: tenantId ?? undefined,
      userId: updatedBy,
      userName: updatedByName,
      entityType: 'users',
      entityId: existing.id,
      oldData: { name: existing.name, email: existing.email, status: existing.status },
      newData: data,
    });
    return updated;
  }

  async changePassword(uuid: string, tenantId: number | null, newPassword: string, updatedBy: number) {
    const user = this.userRepository.findByUuid(uuid, tenantId);
    if (!user) throw Object.assign(new Error('Usuário não encontrado'), { status: 404 });
    await this.userRepository.updatePassword(user.id, newPassword, updatedBy);
    await this.auditService.log({
      action: 'PASSWORD_CHANGE',
      tenantId: tenantId ?? undefined,
      userId: updatedBy,
      entityType: 'users',
      entityId: user.id,
    });
  }

  async setRoles(uuid: string, tenantId: number | null, roleIds: number[], updatedBy: number, updatedByName?: string) {
    const user = this.userRepository.findByUuid(uuid, tenantId);
    if (!user) throw Object.assign(new Error('Usuário não encontrado'), { status: 404 });

    const oldRoles = this.userRepository.getUserRoles(user.id, tenantId);
    this.userRepository.setRoles(user.id, roleIds, tenantId, updatedBy);

    await this.auditService.log({
      action: 'PERMISSION_CHANGE',
      tenantId: tenantId ?? undefined,
      userId: updatedBy,
      userName: updatedByName,
      entityType: 'users',
      entityId: user.id,
      oldData: oldRoles,
      newData: { roleIds },
    });
  }

  async delete(uuid: string, tenantId: number | null, deletedBy: number, deletedByName?: string) {
    const user = this.userRepository.findByUuid(uuid, tenantId);
    if (!user) throw Object.assign(new Error('Usuário não encontrado'), { status: 404 });
    if (user.id === deletedBy) throw Object.assign(new Error('Não é possível excluir o próprio usuário'), { status: 400 });

    this.userRepository.softDelete(user.id);
    await this.auditService.log({
      action: 'DELETE',
      tenantId: tenantId ?? undefined,
      userId: deletedBy,
      userName: deletedByName,
      entityType: 'users',
      entityId: user.id,
      oldData: { name: user.name, email: user.email },
    });
  }
}
