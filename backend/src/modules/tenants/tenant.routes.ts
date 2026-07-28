import { Router } from 'express';
import { TenantController } from './tenant.controller';
import { authMiddleware, superAdminMiddleware } from '../../middlewares/auth.middleware';

export function createTenantRoutes(controller: TenantController): Router {
  const router = Router();

  router.use(authMiddleware, superAdminMiddleware);

  router.get('/', controller.list);
  router.get('/:uuid', controller.getOne);
  router.post('/', controller.create);
  router.put('/:uuid', controller.update);
  router.delete('/:uuid', controller.delete);

  return router;
}
