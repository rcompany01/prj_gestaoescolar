import { Response } from 'express';
import { z } from 'zod';
import { AttendanceService } from './attendance.service';
import { AuthenticatedRequest } from '../../types';
import * as R from '../../utils/response';

const attendanceEntrySchema = z.object({
  participantId: z.number().int().positive(),
  status: z.enum(['present', 'absent', 'justified']),
  justification: z.string().max(500).optional(),
});

const saveAttendanceSchema = z.object({
  entries: z.array(attendanceEntrySchema).min(1),
});

export class AttendanceController {
  constructor(private svc: AttendanceService) {}

  getLessonAttendance = (req: AuthenticatedRequest, res: Response): Response => {
    try {
      return R.ok(res, this.svc.getLessonAttendance(Number(req.params.lessonId), req.tenantId!));
    } catch (err: any) { return R.notFound(res, err.message); }
  };

  saveStudentAttendance = async (req: AuthenticatedRequest, res: Response): Promise<Response> => {
    const p = saveAttendanceSchema.safeParse(req.body);
    if (!p.success) return R.badRequest(res, 'Dados inválidos', p.error.flatten().fieldErrors as Record<string, string[]>);
    try {
      await this.svc.saveStudentAttendance(Number(req.params.lessonId), req.tenantId!, p.data.entries, req.user!.id, req.user!.name);
      return R.ok(res, null, 'Chamada salva com sucesso');
    } catch (err: any) { return err.status === 404 ? R.notFound(res, err.message) : R.serverError(res, err.message); }
  };

  saveStaffAttendance = async (req: AuthenticatedRequest, res: Response): Promise<Response> => {
    const p = saveAttendanceSchema.safeParse(req.body);
    if (!p.success) return R.badRequest(res, 'Dados inválidos', p.error.flatten().fieldErrors as Record<string, string[]>);
    try {
      await this.svc.saveStaffAttendance(Number(req.params.lessonId), req.tenantId!, p.data.entries, req.user!.id, req.user!.name);
      return R.ok(res, null, 'Chamada da equipe salva');
    } catch (err: any) { return err.status === 404 ? R.notFound(res, err.message) : R.serverError(res, err.message); }
  };

  getStudentSummary = (req: AuthenticatedRequest, res: Response): Response => {
    const { studentId, classId } = req.params;
    return R.ok(res, this.svc.getStudentSummary(Number(studentId), Number(classId), req.tenantId!));
  };

  getClassReport = (req: AuthenticatedRequest, res: Response): Response => {
    return R.ok(res, this.svc.getClassReport(Number(req.params.classId), req.tenantId!));
  };
}
