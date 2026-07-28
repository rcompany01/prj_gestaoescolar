import { Router } from 'express';
import { StudentController } from './student.controller';
import { authMiddleware } from '../../middlewares/auth.middleware';
import { createPermissionMiddleware } from '../../middlewares/permission.middleware';
import { AuthorizationEngine } from '../../core/authorization/authorization.engine';

export function createStudentRoutes(controller: StudentController, engine: AuthorizationEngine): Router {
  const router = Router();
  const guard = createPermissionMiddleware(engine);
  router.use(authMiddleware);
  router.get('/', guard('students', 'VIEW'), controller.list);
  router.get('/:uuid', guard('students', 'VIEW'), controller.getOne);
  router.post('/', guard('students', 'CREATE'), controller.create);
  router.put('/:uuid', guard('students', 'UPDATE'), controller.update);
  router.post('/:uuid/enroll', guard('students', 'UPDATE'), controller.enroll);
  router.post('/:uuid/dropout', guard('students', 'UPDATE'), controller.dropout);
  router.post('/:uuid/reactivate', guard('students', 'UPDATE'), controller.reactivate);
  router.delete('/:uuid', guard('students', 'DELETE'), controller.delete);
  return router;
}
