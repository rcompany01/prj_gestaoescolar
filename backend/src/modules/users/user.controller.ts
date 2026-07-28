import { Response } from 'express';
import { UserService } from './user.service';
import { AuthenticatedRequest } from '../../types';
import { createUserSchema, updateUserSchema, changePasswordSchema, setRolesSchema } from './user.validator';
import * as R from '../../utils/response';

export class UserController {
  constructor(private userService: UserService) {}

  list = (req: AuthenticatedRequest, res: Response): Response => {
    const tenantId = req.user!.isSuperAdmin ? (req.query.tenantId ? Number(req.query.tenantId) : null) : req.tenantId ?? null;
    const result = this.userService.list(req, tenantId);
    return R.paginated(res, result);
  };

  getOne = (req: AuthenticatedRequest, res: Response): Response => {
    try {
      const tenantId = req.user!.isSuperAdmin ? null : req.tenantId ?? null;
      const user = this.userService.getByUuid(req.params.uuid, tenantId);
      return R.ok(res, user);
    } catch (err: any) {
      return R.notFound(res, err.message);
    }
  };

  create = async (req: AuthenticatedRequest, res: Response): Promise<Response> => {
    const parsed = createUserSchema.safeParse(req.body);
    if (!parsed.success) return R.badRequest(res, 'Dados inválidos', parsed.error.flatten().fieldErrors as Record<string, string[]>);

    try {
      const tenantId = req.tenantId ?? null;
      const user = await this.userService.create(tenantId, parsed.data, req.user!.id, req.user!.name);
      return R.created(res, user, 'Usuário criado com sucesso');
    } catch (err: any) {
      return err.status === 409 ? R.conflict(res, err.message) : R.serverError(res, err.message);
    }
  };

  update = async (req: AuthenticatedRequest, res: Response): Promise<Response> => {
    const parsed = updateUserSchema.safeParse(req.body);
    if (!parsed.success) return R.badRequest(res, 'Dados inválidos', parsed.error.flatten().fieldErrors as Record<string, string[]>);

    try {
      const tenantId = req.user!.isSuperAdmin ? null : req.tenantId ?? null;
      const user = await this.userService.update(req.params.uuid, tenantId, parsed.data, req.user!.id, req.user!.name);
      return R.ok(res, user, 'Usuário atualizado');
    } catch (err: any) {
      if (err.status === 404) return R.notFound(res, err.message);
      if (err.status === 409) return R.conflict(res, err.message);
      return R.serverError(res, err.message);
    }
  };

  changePassword = async (req: AuthenticatedRequest, res: Response): Promise<Response> => {
    const parsed = changePasswordSchema.safeParse(req.body);
    if (!parsed.success) return R.badRequest(res, 'Dados inválidos', parsed.error.flatten().fieldErrors as Record<string, string[]>);

    try {
      const tenantId = req.user!.isSuperAdmin ? null : req.tenantId ?? null;
      await this.userService.changePassword(req.params.uuid, tenantId, parsed.data.newPassword, req.user!.id);
      return R.ok(res, null, 'Senha alterada com sucesso');
    } catch (err: any) {
      return err.status === 404 ? R.notFound(res, err.message) : R.serverError(res, err.message);
    }
  };

  setRoles = async (req: AuthenticatedRequest, res: Response): Promise<Response> => {
    const parsed = setRolesSchema.safeParse(req.body);
    if (!parsed.success) return R.badRequest(res, 'Dados inválidos', parsed.error.flatten().fieldErrors as Record<string, string[]>);

    try {
      const tenantId = req.user!.isSuperAdmin ? null : req.tenantId ?? null;
      await this.userService.setRoles(req.params.uuid, tenantId, parsed.data.roleIds, req.user!.id, req.user!.name);
      return R.ok(res, null, 'Perfis atualizados');
    } catch (err: any) {
      return err.status === 404 ? R.notFound(res, err.message) : R.serverError(res, err.message);
    }
  };

  delete = async (req: AuthenticatedRequest, res: Response): Promise<Response> => {
    try {
      const tenantId = req.user!.isSuperAdmin ? null : req.tenantId ?? null;
      await this.userService.delete(req.params.uuid, tenantId, req.user!.id, req.user!.name);
      return R.noContent(res);
    } catch (err: any) {
      if (err.status === 404) return R.notFound(res, err.message);
      if (err.status === 400) return R.badRequest(res, err.message);
      return R.serverError(res, err.message);
    }
  };
}
