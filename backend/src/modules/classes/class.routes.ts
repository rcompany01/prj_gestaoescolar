import { Router } from 'express';
import { ClassController } from './class.controller';
import { authMiddleware } from '../../middlewares/auth.middleware';
import { createPermissionMiddleware } from '../../middlewares/permission.middleware';
import { AuthorizationEngine } from '../../core/authorization/authorization.engine';

export function createClassRoutes(controller: ClassController, engine: AuthorizationEngine): Router {
  const router = Router();
  const guard = createPermissionMiddleware(engine);
  router.use(authMiddleware);
  router.get('/', guard('classes', 'VIEW'), controller.list);
  router.get('/:uuid', guard('classes', 'VIEW'), controller.getOne);
  router.post('/', guard('classes', 'CREATE'), controller.create);
  router.put('/:uuid', guard('classes', 'UPDATE'), controller.update);
  router.post('/:uuid/staff', guard('classes', 'UPDATE'), controller.addStaff);
  router.delete('/:uuid/staff/:staffId', guard('classes', 'UPDATE'), controller.removeStaff);
  router.delete('/:uuid', guard('classes', 'DELETE'), controller.delete);
  return router;
}
