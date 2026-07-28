import { Request, Response, NextFunction } from 'express';
import { ZodError } from 'zod';
import logger from '../utils/logger';

export function errorMiddleware(
  err: Error,
  req: Request,
  res: Response,
  _next: NextFunction
): void {
  if (err instanceof ZodError) {
    res.status(400).json({
      success: false,
      message: 'Dados inválidos',
      errors: err.flatten().fieldErrors,
    });
    return;
  }

  logger.error({ err, path: req.path, method: req.method }, 'Unhandled error');

  const status = (err as any).status ?? 500;
  res.status(status).json({
    success: false,
    message: status === 500 ? 'Erro interno do servidor' : err.message,
  });
}

export function notFoundMiddleware(req: Request, res: Response): void {
  res.status(404).json({
    success: false,
    message: `Rota não encontrada: ${req.method} ${req.path}`,
  });
}
