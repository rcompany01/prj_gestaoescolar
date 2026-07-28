import { Response } from 'express';
import { z } from 'zod';
import { ClassService } from './class.service';
import { AuthenticatedRequest } from '../../types';
import * as R from '../../utils/response';

const createSchema = z.object({
  courseId: z.number().int().positive(),
  name: z.string().min(2).max(100),
  period: z.string().min(2).max(50),
});

const updateSchema = z.object({
  name: z.string().min(2).max(100).optional(),
  period: z.string().min(2).max(50).optional(),
  status: z.enum(['active', 'inactive', 'closed']).optional(),
});

export class ClassController {
  constructor(private svc: ClassService) {}

  list = (req: AuthenticatedRequest, res: Response): Response =>
    R.paginated(res, this.svc.list(req, req.tenantId!));

  getOne = (req: AuthenticatedRequest, res: Response): Response => {
    try { return R.ok(res, this.svc.getByUuid(req.params.uuid, req.tenantId!)); }
    catch (err: any) { return R.notFound(res, err.message); }
  };

  create = async (req: AuthenticatedRequest, res: Response): Promise<Response> => {
    const p = createSchema.safeParse(req.body);
    if (!p.success) return R.badRequest(res, 'Dados inválidos', p.error.flatten().fieldErrors as Record<string, string[]>);
    try { return R.created(res, await this.svc.create(req.tenantId!, p.data, req.user!.id, req.user!.name)); }
    catch (err: any) { return R.serverError(res, err.message); }
  };

  update = async (req: AuthenticatedRequest, res: Response): Promise<Response> => {
    const p = updateSchema.safeParse(req.body);
    if (!p.success) return R.badRequest(res, 'Dados inválidos', p.error.flatten().fieldErrors as Record<string, string[]>);
    try { return R.ok(res, await this.svc.update(req.params.uuid, req.tenantId!, p.data, req.user!.id, req.user!.name)); }
    catch (err: any) { return err.status === 404 ? R.notFound(res, err.message) : R.serverError(res, err.message); }
  };

  addStaff = async (req: AuthenticatedRequest, res: Response): Promise<Response> => {
    const { staffId, role = 'teacher' } = req.body as { staffId?: number; role?: string };
    if (!staffId) return R.badRequest(res, 'staffId obrigatório');
    try { return R.ok(res, await this.svc.addStaff(req.params.uuid, req.tenantId!, staffId, role, req.user!.id)); }
    catch (err: any) { return err.status === 404 ? R.notFound(res, err.message) : R.serverError(res, err.message); }
  };

  removeStaff = async (req: AuthenticatedRequest, res: Response): Promise<Response> => {
    try { await this.svc.removeStaff(req.params.uuid, req.tenantId!, Number(req.params.staffId), req.user!.id); return R.noContent(res); }
    catch (err: any) { return err.status === 404 ? R.notFound(res, err.message) : R.serverError(res, err.message); }
  };

  delete = async (req: AuthenticatedRequest, res: Response): Promise<Response> => {
    try { await this.svc.delete(req.params.uuid, req.tenantId!, req.user!.id, req.user!.name); return R.noContent(res); }
    catch (err: any) { return err.status === 404 ? R.notFound(res, err.message) : R.serverError(res, err.message); }
  };
}
