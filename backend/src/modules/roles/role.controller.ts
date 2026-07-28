import { Response } from 'express';
import { z } from 'zod';
import { RoleService } from './role.service';
import { AuthenticatedRequest } from '../../types';
import * as R from '../../utils/response';

const createRoleSchema = z.object({
  name: z.string().min(2).max(80),
  description: z.string().max(255).optional(),
});

const permissionsSchema = z.object({
  permissions: z.array(z.object({
    resourceCode: z.string(),
    actionCode: z.string(),
    isGranted: z.boolean(),
  })),
});

export class RoleController {
  constructor(private roleService: RoleService) {}

  list = (req: AuthenticatedRequest, res: Response): Response => {
    const tenantId = req.user!.isSuperAdmin ? null : req.tenantId ?? null;
    return R.ok(res, this.roleService.list(tenantId));
  };

  getOne = (req: AuthenticatedRequest, res: Response): Response => {
    try {
      const tenantId = req.user!.isSuperAdmin ? null : req.tenantId ?? null;
      return R.ok(res, this.roleService.getByUuid(req.params.uuid, tenantId));
    } catch (err: any) { return R.notFound(res, err.message); }
  };

  create = async (req: AuthenticatedRequest, res: Response): Promise<Response> => {
    const parsed = createRoleSchema.safeParse(req.body);
    if (!parsed.success) return R.badRequest(res, 'Dados inválidos', parsed.error.flatten().fieldErrors as Record<string, string[]>);
    try {
      const tenantId = req.tenantId ?? null;
      const role = await this.roleService.create(tenantId, parsed.data.name, parsed.data.description ?? null, req.user!.id, req.user!.name);
      return R.created(res, role, 'Perfil criado com sucesso');
    } catch (err: any) { return R.serverError(res, err.message); }
  };

  update = async (req: AuthenticatedRequest, res: Response): Promise<Response> => {
    const parsed = createRoleSchema.partial().safeParse(req.body);
    if (!parsed.success) return R.badRequest(res, 'Dados inválidos', parsed.error.flatten().fieldErrors as Record<string, string[]>);
    try {
      const tenantId = req.user!.isSuperAdmin ? null : req.tenantId ?? null;
      const role = await this.roleService.update(req.params.uuid, tenantId, parsed.data, req.user!.id, req.user!.name);
      return R.ok(res, role, 'Perfil atualizado');
    } catch (err: any) {
      if (err.status === 404) return R.notFound(res, err.message);
      if (err.status === 403) return R.forbidden(res, err.message);
      return R.serverError(res, err.message);
    }
  };

  clone = async (req: AuthenticatedRequest, res: Response): Promise<Response> => {
    const { name } = req.body as { name?: string };
    if (!name) return R.badRequest(res, 'Nome para o novo perfil é obrigatório');
    try {
      const tenantId = req.user!.isSuperAdmin ? null : req.tenantId ?? null;
      const role = await this.roleService.clone(req.params.uuid, tenantId, name, req.user!.id, req.user!.name);
      return R.created(res, role, 'Perfil clonado com sucesso');
    } catch (err: any) {
      return err.status === 404 ? R.notFound(res, err.message) : R.serverError(res, err.message);
    }
  };

  setPermissions = async (req: AuthenticatedRequest, res: Response): Promise<Response> => {
    const parsed = permissionsSchema.safeParse(req.body);
    if (!parsed.success) return R.badRequest(res, 'Dados inválidos', parsed.error.flatten().fieldErrors as Record<string, string[]>);
    try {
      const tenantId = req.user!.isSuperAdmin ? null : req.tenantId ?? null;
      await this.roleService.setPermissions(req.params.uuid, tenantId, parsed.data.permissions, req.user!.id, req.user!.name);
      return R.ok(res, null, 'Permissões atualizadas');
    } catch (err: any) {
      if (err.status === 400) return R.badRequest(res, err.message, err.details);
      return err.status === 404 ? R.notFound(res, err.message) : R.serverError(res, err.message);
    }
  };

  delete = async (req: AuthenticatedRequest, res: Response): Promise<Response> => {
    try {
      const tenantId = req.user!.isSuperAdmin ? null : req.tenantId ?? null;
      await this.roleService.delete(req.params.uuid, tenantId, req.user!.id, req.user!.name);
      return R.noContent(res);
    } catch (err: any) {
      if (err.status === 403) return R.forbidden(res, err.message);
      return err.status === 404 ? R.notFound(res, err.message) : R.serverError(res, err.message);
    }
  };
}
