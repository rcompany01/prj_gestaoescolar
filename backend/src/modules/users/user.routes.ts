import { Router } from 'express';
import { UserController } from './user.controller';
import { authMiddleware } from '../../middlewares/auth.middleware';
import { createPermissionMiddleware } from '../../middlewares/permission.middleware';
import { AuthorizationEngine } from '../../core/authorization/authorization.engine';

export function createUserRoutes(controller: UserController, engine: AuthorizationEngine): Router {
  const router = Router();
  const guard = createPermissionMiddleware(engine);

  router.use(authMiddleware);

  router.get('/', guard('users', 'VIEW'), controller.list);
  router.get('/:uuid', guard('users', 'VIEW'), controller.getOne);
  router.post('/', guard('users', 'CREATE'), controller.create);
  router.put('/:uuid', guard('users', 'UPDATE'), controller.update);
  router.patch('/:uuid/password', guard('users', 'UPDATE'), controller.changePassword);
  router.put('/:uuid/roles', guard('users', 'UPDATE'), controller.setRoles);
  router.delete('/:uuid', guard('users', 'DELETE'), controller.delete);

  return router;
}
