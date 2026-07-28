import { Response } from 'express';
import { TenantService } from './tenant.service';
import { AuthenticatedRequest } from '../../types';
import { createTenantSchema, updateTenantSchema } from './tenant.validator';
import * as R from '../../utils/response';

export class TenantController {
  constructor(private tenantService: TenantService) {}

  list = async (req: AuthenticatedRequest, res: Response): Promise<Response> => {
    const result = this.tenantService.list(req);
    return R.paginated(res, result);
  };

  getOne = async (req: AuthenticatedRequest, res: Response): Promise<Response> => {
    try {
      const tenant = this.tenantService.getByUuid(req.params.uuid);
      return R.ok(res, tenant);
    } catch (err: any) {
      return R.notFound(res, err.message);
    }
  };

  create = async (req: AuthenticatedRequest, res: Response): Promise<Response> => {
    const parsed = createTenantSchema.safeParse(req.body);
    if (!parsed.success) return R.badRequest(res, 'Dados inválidos', parsed.error.flatten().fieldErrors as Record<string, string[]>);

    try {
      const tenant = await this.tenantService.create(parsed.data, req.user!.id, req.user!.name);
      return R.created(res, tenant, 'Escola criada com sucesso');
    } catch (err: any) {
      return R.serverError(res, err.message);
    }
  };

  update = async (req: AuthenticatedRequest, res: Response): Promise<Response> => {
    const parsed = updateTenantSchema.safeParse(req.body);
    if (!parsed.success) return R.badRequest(res, 'Dados inválidos', parsed.error.flatten().fieldErrors as Record<string, string[]>);

    try {
      const tenant = await this.tenantService.update(req.params.uuid, parsed.data, req.user!.id, req.user!.name);
      return R.ok(res, tenant, 'Escola atualizada');
    } catch (err: any) {
      return err.status === 404 ? R.notFound(res, err.message) : R.serverError(res, err.message);
    }
  };

  delete = async (req: AuthenticatedRequest, res: Response): Promise<Response> => {
    try {
      await this.tenantService.delete(req.params.uuid, req.user!.id, req.user!.name);
      return R.noContent(res);
    } catch (err: any) {
      return err.status === 404 ? R.notFound(res, err.message) : R.serverError(res, err.message);
    }
  };
}
