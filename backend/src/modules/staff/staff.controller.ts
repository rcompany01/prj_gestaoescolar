import { Response } from 'express';
import { z } from 'zod';
import { StaffService } from './staff.service';
import { AuthenticatedRequest } from '../../types';
import * as R from '../../utils/response';

const schema = z.object({
  name: z.string().min(2).max(150),
  whatsapp: z.string().max(20).optional(),
  photo: z.string().max(500).optional(),
  birthDate: z.string().optional(),
});

export class StaffController {
  constructor(private svc: StaffService) {}

  list = (req: AuthenticatedRequest, res: Response): Response =>
    R.paginated(res, this.svc.list(req, req.tenantId!));

  getOne = (req: AuthenticatedRequest, res: Response): Response => {
    try { return R.ok(res, this.svc.getByUuid(req.params.uuid, req.tenantId!)); }
    catch (err: any) { return R.notFound(res, err.message); }
  };

  create = async (req: AuthenticatedRequest, res: Response): Promise<Response> => {
    const p = schema.safeParse(req.body);
    if (!p.success) return R.badRequest(res, 'Dados inválidos', p.error.flatten().fieldErrors as Record<string, string[]>);
    try { return R.created(res, await this.svc.create(req.tenantId!, p.data, req.user!.id, req.user!.name), 'Equipe cadastrada'); }
    catch (err: any) { return R.serverError(res, err.message); }
  };

  update = async (req: AuthenticatedRequest, res: Response): Promise<Response> => {
    const p = schema.extend({ status: z.enum(['active', 'inactive']).optional() }).partial().safeParse(req.body);
    if (!p.success) return R.badRequest(res, 'Dados inválidos', p.error.flatten().fieldErrors as Record<string, string[]>);
    try { return R.ok(res, await this.svc.update(req.params.uuid, req.tenantId!, p.data, req.user!.id, req.user!.name)); }
    catch (err: any) { return err.status === 404 ? R.notFound(res, err.message) : R.serverError(res, err.message); }
  };

  delete = async (req: AuthenticatedRequest, res: Response): Promise<Response> => {
    try { await this.svc.delete(req.params.uuid, req.tenantId!, req.user!.id, req.user!.name); return R.noContent(res); }
    catch (err: any) { return err.status === 404 ? R.notFound(res, err.message) : R.serverError(res, err.message); }
  };
}
