import { Router } from 'express';
import { StaffController } from './staff.controller';
import { authMiddleware } from '../../middlewares/auth.middleware';
import { createPermissionMiddleware } from '../../middlewares/permission.middleware';
import { AuthorizationEngine } from '../../core/authorization/authorization.engine';

export function createStaffRoutes(controller: StaffController, engine: AuthorizationEngine): Router {
  const router = Router();
  const guard = createPermissionMiddleware(engine);
  router.use(authMiddleware);
  router.get('/', guard('staff', 'VIEW'), controller.list);
  router.get('/:uuid', guard('staff', 'VIEW'), controller.getOne);
  router.post('/', guard('staff', 'CREATE'), controller.create);
  router.put('/:uuid', guard('staff', 'UPDATE'), controller.update);
  router.delete('/:uuid', guard('staff', 'DELETE'), controller.delete);
  return router;
}
