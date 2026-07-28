import { Router } from 'express';
import { RoleController } from './role.controller';
import { authMiddleware } from '../../middlewares/auth.middleware';
import { createPermissionMiddleware } from '../../middlewares/permission.middleware';
import { AuthorizationEngine } from '../../core/authorization/authorization.engine';

export function createRoleRoutes(controller: RoleController, engine: AuthorizationEngine): Router {
  const router = Router();
  const guard = createPermissionMiddleware(engine);

  router.use(authMiddleware);

  router.get('/', guard('roles', 'VIEW'), controller.list);
  router.get('/:uuid', guard('roles', 'VIEW'), controller.getOne);
  router.post('/', guard('roles', 'CREATE'), controller.create);
  router.put('/:uuid', guard('roles', 'UPDATE'), controller.update);
  router.post('/:uuid/clone', guard('roles', 'CREATE'), controller.clone);
  router.put('/:uuid/permissions', guard('roles', 'UPDATE'), controller.setPermissions);
  router.delete('/:uuid', guard('roles', 'DELETE'), controller.delete);

  return router;
}
