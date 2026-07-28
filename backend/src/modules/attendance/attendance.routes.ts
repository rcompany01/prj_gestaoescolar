import { Router } from 'express';
import { AttendanceController } from './attendance.controller';
import { authMiddleware } from '../../middlewares/auth.middleware';
import { createPermissionMiddleware } from '../../middlewares/permission.middleware';
import { AuthorizationEngine } from '../../core/authorization/authorization.engine';

export function createAttendanceRoutes(controller: AttendanceController, engine: AuthorizationEngine): Router {
  const router = Router();
  const guard = createPermissionMiddleware(engine);
  router.use(authMiddleware);
  router.get('/lesson/:lessonId', guard('attendance', 'VIEW'), controller.getLessonAttendance);
  router.post('/lesson/:lessonId/students', guard('attendance', 'UPDATE'), controller.saveStudentAttendance);
  router.post('/lesson/:lessonId/staff', guard('attendance', 'UPDATE'), controller.saveStaffAttendance);
  router.get('/student/:studentId/class/:classId', guard('attendance', 'VIEW'), controller.getStudentSummary);
  router.get('/class/:classId/report', guard('attendance', 'VIEW'), controller.getClassReport);
  return router;
}
