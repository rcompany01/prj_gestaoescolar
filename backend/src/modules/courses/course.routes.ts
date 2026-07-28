import { Router } from 'express';
import { CourseController } from './course.controller';
import { authMiddleware } from '../../middlewares/auth.middleware';
import { createPermissionMiddleware } from '../../middlewares/permission.middleware';
import { AuthorizationEngine } from '../../core/authorization/authorization.engine';

export function createCourseRoutes(controller: CourseController, engine: AuthorizationEngine): Router {
  const router = Router();
  const guard = createPermissionMiddleware(engine);
  router.use(authMiddleware);
  router.get('/', guard('courses', 'VIEW'), controller.list);
  router.get('/:uuid', guard('courses', 'VIEW'), controller.getOne);
  router.post('/', guard('courses', 'CREATE'), controller.create);
  router.put('/:uuid', guard('courses', 'UPDATE'), controller.update);
  router.delete('/:uuid', guard('courses', 'DELETE'), controller.delete);
  return router;
}
