import { Router, Request, Response } from 'express';
import { Container } from '../container';
import { createAuthRoutes } from '../core/authentication/auth.routes';
import { createTenantRoutes } from '../modules/tenants/tenant.routes';
import { createUserRoutes } from '../modules/users/user.routes';
import { createRoleRoutes } from '../modules/roles/role.routes';
import { createCourseRoutes } from '../modules/courses/course.routes';
import { createClassRoutes } from '../modules/classes/class.routes';
import { createStudentRoutes } from '../modules/students/student.routes';
import { createStaffRoutes } from '../modules/staff/staff.routes';
import { createLessonRoutes } from '../modules/lessons/lesson.routes';
import { createAttendanceRoutes } from '../modules/attendance/attendance.routes';
import { authMiddleware, superAdminMiddleware } from '../middlewares/auth.middleware';
import { createPermissionMiddleware } from '../middlewares/permission.middleware';
import { AuthenticatedRequest } from '../types';
import * as R from '../utils/response';

export function createRouter(c: Container): Router {
  const router = Router();
  const guard = createPermissionMiddleware(c.authorizationEngine);

  router.get('/health', (_req, res) => res.json(c.healthService.check()));

  router.use('/auth', createAuthRoutes(c.authController));

  router.use('/system/tenants', createTenantRoutes(c.tenantController));
  router.get('/system/audit', authMiddleware, superAdminMiddleware, (req: AuthenticatedRequest, res: Response) => {
    const result = c.auditService.list({
      tenantId: req.query.tenantId ? Number(req.query.tenantId) : undefined,
      action: req.query.action as string,
      entityType: req.query.entityType as string,
      from: req.query.from as string,
      to: req.query.to as string,
      page: Number(req.query.page ?? 1),
      limit: Number(req.query.limit ?? 50),
    });
    return R.paginated(res, result);
  });

  router.post('/system/backup', authMiddleware, superAdminMiddleware, async (req: AuthenticatedRequest, res: Response) => {
    try {
      const filename = await c.backupService.createBackup(undefined, req.user!.id, req.user!.name);
      return R.ok(res, { filename }, 'Backup criado com sucesso');
    } catch (err: any) { return R.serverError(res, err.message); }
  });

  router.get('/system/backup', authMiddleware, superAdminMiddleware, (_req, res) => {
    return R.ok(res, c.backupService.listBackups());
  });

  router.get('/system/backup/:filename/download', authMiddleware, superAdminMiddleware, (req: Request, res: Response) => {
    try {
      const filePath = c.backupService.getBackupFilePath(req.params.filename);
      res.download(filePath);
    } catch (err: any) { R.notFound(res, err.message); }
  });

  router.use('/users', createUserRoutes(c.userController, c.authorizationEngine));
  router.use('/roles', createRoleRoutes(c.roleController, c.authorizationEngine));

  router.get('/permissions/modules', authMiddleware, guard('roles', 'VIEW'), (_req, res) => {
    return R.ok(res, c.permissionService.getModulesWithResources());
  });

  router.get('/permissions/resources', authMiddleware, guard('roles', 'VIEW'), (_req, res) => {
    return R.ok(res, c.permissionService.getAllResources());
  });

  router.get('/permissions/actions', authMiddleware, (_req, res) => {
    return R.ok(res, c.permissionService.getAllActions());
  });

  router.get('/me/permissions', authMiddleware, (req: AuthenticatedRequest, res: Response) => {
    const perms = c.permissionService.getUserPermissions(req.user!.id, req.user!.tenantId);
    const menu = c.permissionService.getUserMenuItems(req.user!.id, req.user!.tenantId);
    return R.ok(res, { permissions: perms, menu });
  });

  router.get('/me/notifications', authMiddleware, (req: AuthenticatedRequest, res: Response) => {
    const { page, limit } = { page: Number(req.query.page ?? 1), limit: Number(req.query.limit ?? 20) };
    return R.paginated(res, c.notificationService.getAll(req.user!.id, req.user!.tenantId, page, limit));
  });

  router.patch('/me/notifications/:id/read', authMiddleware, (req: AuthenticatedRequest, res: Response) => {
    c.notificationService.markRead(Number(req.params.id), req.user!.id);
    return R.ok(res, null, 'Notificação marcada como lida');
  });

  router.patch('/me/notifications/read-all', authMiddleware, (req: AuthenticatedRequest, res: Response) => {
    c.notificationService.markAllRead(req.user!.id, req.user!.tenantId);
    return R.ok(res, null, 'Todas notificações marcadas como lidas');
  });

  router.use('/courses', createCourseRoutes(c.courseController, c.authorizationEngine));
  router.use('/classes', createClassRoutes(c.classController, c.authorizationEngine));
  router.use('/students', createStudentRoutes(c.studentController, c.authorizationEngine));
  router.use('/staff', createStaffRoutes(c.staffController, c.authorizationEngine));
  router.use('/lessons', createLessonRoutes(c.lessonController, c.authorizationEngine));
  router.use('/attendance', createAttendanceRoutes(c.attendanceController, c.authorizationEngine));

  router.get('/audit', authMiddleware, guard('audit', 'VIEW'), (req: AuthenticatedRequest, res: Response) => {
    const result = c.auditService.list({
      tenantId: req.user!.tenantId ?? undefined,
      action: req.query.action as string,
      entityType: req.query.entityType as string,
      from: req.query.from as string,
      to: req.query.to as string,
      page: Number(req.query.page ?? 1),
      limit: Number(req.query.limit ?? 50),
    });
    return R.paginated(res, result);
  });

  router.post('/backup', authMiddleware, guard('backup', 'EXECUTE'), async (req: AuthenticatedRequest, res: Response) => {
    try {
      const filename = await c.backupService.createBackup(req.user!.tenantId ?? undefined, req.user!.id, req.user!.name);
      return R.ok(res, { filename }, 'Backup criado');
    } catch (err: any) { return R.serverError(res, err.message); }
  });

  router.get('/backup', authMiddleware, guard('backup', 'VIEW'), (_req, res) => {
    return R.ok(res, c.backupService.listBackups());
  });

  return router;
}
