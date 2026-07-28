import { Response, NextFunction } from 'express';
import { AuthenticatedRequest } from '../types';
import { AuthorizationEngine } from '../core/authorization/authorization.engine';
import { forbidden } from '../utils/response';

export function requirePermission(resourceCode: string, actionCode: string) {
  return (engine: AuthorizationEngine) =>
    (req: AuthenticatedRequest, res: Response, next: NextFunction): void => {
      if (!req.user) {
        forbidden(res);
        return;
      }

      if (!engine.can(req.user, resourceCode, actionCode)) {
        forbidden(res, `Permissão negada: ${resourceCode}:${actionCode}`);
        return;
      }

      next();
    };
}

export function createPermissionMiddleware(engine: AuthorizationEngine) {
  return function guard(resourceCode: string, actionCode: string) {
    return (req: AuthenticatedRequest, res: Response, next: NextFunction): void => {
      if (!req.user) {
        forbidden(res);
        return;
      }
      if (!engine.can(req.user, resourceCode, actionCode)) {
        forbidden(res, `Permissão negada: ${resourceCode}:${actionCode}`);
        return;
      }
      next();
    };
  };
}
