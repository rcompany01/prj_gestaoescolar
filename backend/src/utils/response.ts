import { Response } from 'express';
import { ApiResponse, PaginatedResult } from '../types';

export function ok<T>(res: Response, data: T, message?: string): Response {
  const payload: ApiResponse<T> = { success: true, data, message };
  return res.status(200).json(payload);
}

export function created<T>(res: Response, data: T, message?: string): Response {
  const payload: ApiResponse<T> = { success: true, data, message };
  return res.status(201).json(payload);
}

export function paginated<T>(res: Response, result: PaginatedResult<T>): Response {
  const payload: ApiResponse<T[]> = {
    success: true,
    data: result.data,
    meta: {
      total: result.total,
      page: result.page,
      limit: result.limit,
      totalPages: result.totalPages,
    },
  };
  return res.status(200).json(payload);
}

export function noContent(res: Response): Response {
  return res.status(204).send();
}

export function badRequest(res: Response, message: string, errors?: Record<string, string[]>): Response {
  const payload: ApiResponse = { success: false, message, errors };
  return res.status(400).json(payload);
}

export function unauthorized(res: Response, message = 'Não autorizado'): Response {
  return res.status(401).json({ success: false, message });
}

export function forbidden(res: Response, message = 'Acesso negado'): Response {
  return res.status(403).json({ success: false, message });
}

export function notFound(res: Response, message = 'Recurso não encontrado'): Response {
  return res.status(404).json({ success: false, message });
}

export function conflict(res: Response, message: string): Response {
  return res.status(409).json({ success: false, message });
}

export function serverError(res: Response, message = 'Erro interno do servidor'): Response {
  return res.status(500).json({ success: false, message });
}
