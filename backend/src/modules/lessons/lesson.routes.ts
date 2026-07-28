import { Router } from 'express';
import { LessonController } from './lesson.controller';
import { authMiddleware } from '../../middlewares/auth.middleware';
import { createPermissionMiddleware } from '../../middlewares/permission.middleware';
import { AuthorizationEngine } from '../../core/authorization/authorization.engine';

export function createLessonRoutes(controller: LessonController, engine: AuthorizationEngine): Router {
  const router = Router();
  const guard = createPermissionMiddleware(engine);
  router.use(authMiddleware);
  router.get('/', guard('lessons', 'VIEW'), controller.list);
  router.get('/:uuid', guard('lessons', 'VIEW'), controller.getOne);
  router.post('/', guard('lessons', 'CREATE'), controller.create);
  router.put('/:uuid', guard('lessons', 'UPDATE'), controller.update);
  router.delete('/:uuid', guard('lessons', 'DELETE'), controller.delete);
  return router;
}
