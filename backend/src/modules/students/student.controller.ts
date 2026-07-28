import { Response } from 'express';
import { z } from 'zod';
import { StudentService } from './student.service';
import { AuthenticatedRequest } from '../../types';
import * as R from '../../utils/response';

const createSchema = z.object({
  name: z.string().min(2).max(150),
  whatsapp: z.string().max(20).optional(),
  photo: z.string().max(500).optional(),
  birthDate: z.string().optional(),
});

const enrollSchema = z.object({ classId: z.number().int().positive() });
const dropoutSchema = z.object({ classId: z.number().int().positive(), notes: z.string().max(500).optional() });

export class StudentController {
  constructor(private svc: StudentService) {}

  list = (req: AuthenticatedRequest, res: Response): Response =>
    R.paginated(res, this.svc.list(req, req.tenantId!));

  getOne = (req: AuthenticatedRequest, res: Response): Response => {
    try { return R.ok(res, this.svc.getByUuid(req.params.uuid, req.tenantId!)); }
    catch (err: any) { return R.notFound(res, err.message); }
  };

  create = async (req: AuthenticatedRequest, res: Response): Promise<Response> => {
    const p = createSchema.safeParse(req.body);
    if (!p.success) return R.badRequest(res, 'Dados inválidos', p.error.flatten().fieldErrors as Record<string, string[]>);
    try { return R.created(res, await this.svc.create(req.tenantId!, p.data, req.user!.id, req.user!.name), 'Aluno cadastrado'); }
    catch (err: any) { return R.serverError(res, err.message); }
  };

  update = async (req: AuthenticatedRequest, res: Response): Promise<Response> => {
    const p = createSchema.partial().safeParse(req.body);
    if (!p.success) return R.badRequest(res, 'Dados inválidos', p.error.flatten().fieldErrors as Record<string, string[]>);
    try { return R.ok(res, await this.svc.update(req.params.uuid, req.tenantId!, p.data, req.user!.id, req.user!.name)); }
    catch (err: any) { return err.status === 404 ? R.notFound(res, err.message) : R.serverError(res, err.message); }
  };

  enroll = async (req: AuthenticatedRequest, res: Response): Promise<Response> => {
    const p = enrollSchema.safeParse(req.body);
    if (!p.success) return R.badRequest(res, 'classId obrigatório');
    try { return R.created(res, await this.svc.enroll(req.params.uuid, req.tenantId!, p.data.classId, req.user!.id, req.user!.name), 'Matrícula realizada'); }
    catch (err: any) {
      if (err.status === 409) return R.conflict(res, err.message);
      return err.status === 404 ? R.notFound(res, err.message) : R.serverError(res, err.message);
    }
  };

  dropout = async (req: AuthenticatedRequest, res: Response): Promise<Response> => {
    const p = dropoutSchema.safeParse(req.body);
    if (!p.success) return R.badRequest(res, 'classId obrigatório');
    try { await this.svc.dropout(req.params.uuid, req.tenantId!, p.data.classId, p.data.notes, req.user!.id, req.user!.name); return R.ok(res, null, 'Desistência registrada'); }
    catch (err: any) { return err.status === 404 ? R.notFound(res, err.message) : R.serverError(res, err.message); }
  };

  reactivate = async (req: AuthenticatedRequest, res: Response): Promise<Response> => {
    const { classId } = req.body as { classId?: number };
    if (!classId) return R.badRequest(res, 'classId obrigatório');
    try { await this.svc.reactivate(req.params.uuid, req.tenantId!, classId, req.user!.id, req.user!.name); return R.ok(res, null, 'Aluno reativado'); }
    catch (err: any) { return err.status === 404 ? R.notFound(res, err.message) : R.serverError(res, err.message); }
  };

  delete = async (req: AuthenticatedRequest, res: Response): Promise<Response> => {
    try { await this.svc.delete(req.params.uuid, req.tenantId!, req.user!.id, req.user!.name); return R.noContent(res); }
    catch (err: any) { return err.status === 404 ? R.notFound(res, err.message) : R.serverError(res, err.message); }
  };
}
