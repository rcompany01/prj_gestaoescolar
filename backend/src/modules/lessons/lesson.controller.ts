import { Response } from 'express';
import { z } from 'zod';
import { LessonService } from './lesson.service';
import { AuthenticatedRequest } from '../../types';
import * as R from '../../utils/response';

const createSchema = z.object({
  classId: z.number().int().positive(),
  staffId: z.number().int().positive().optional(),
  name: z.string().min(2).max(150),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Data deve estar no formato YYYY-MM-DD'),
  type: z.enum(['presencial', 'online']).default('presencial'),
});

export class LessonController {
  constructor(private svc: LessonService) {}

  list = (req: AuthenticatedRequest, res: Response): Response =>
    R.paginated(res, this.svc.list(req, req.tenantId!));

  getOne = (req: AuthenticatedRequest, res: Response): Response => {
    try { return R.ok(res, this.svc.getByUuid(req.params.uuid, req.tenantId!)); }
    catch (err: any) { return R.notFound(res, err.message); }
  };

  create = async (req: AuthenticatedRequest, res: Response): Promise<Response> => {
    const p = createSchema.safeParse(req.body);
    if (!p.success) return R.badRequest(res, 'Dados inválidos', p.error.flatten().fieldErrors as Record<string, string[]>);
    try { return R.created(res, await this.svc.create(req.tenantId!, p.data, req.user!.id, req.user!.name), 'Aula criada'); }
    catch (err: any) { return R.serverError(res, err.message); }
  };

  update = async (req: AuthenticatedRequest, res: Response): Promise<Response> => {
    const p = createSchema.extend({ status: z.enum(['scheduled', 'completed', 'cancelled']).optional() }).partial().safeParse(req.body);
    if (!p.success) return R.badRequest(res, 'Dados inválidos', p.error.flatten().fieldErrors as Record<string, string[]>);
    try { return R.ok(res, await this.svc.update(req.params.uuid, req.tenantId!, p.data as any, req.user!.id, req.user!.name)); }
    catch (err: any) { return err.status === 404 ? R.notFound(res, err.message) : R.serverError(res, err.message); }
  };

  delete = async (req: AuthenticatedRequest, res: Response): Promise<Response> => {
    try { await this.svc.delete(req.params.uuid, req.tenantId!, req.user!.id, req.user!.name); return R.noContent(res); }
    catch (err: any) { return err.status === 404 ? R.notFound(res, err.message) : R.serverError(res, err.message); }
  };
}
