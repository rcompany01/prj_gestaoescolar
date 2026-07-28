import { z } from 'zod';

export const createTenantSchema = z.object({
  name: z.string().min(2, 'Nome deve ter ao menos 2 caracteres').max(100),
  plan: z.enum(['basic', 'standard', 'premium']).optional(),
  maxUsers: z.number().int().min(1).max(9999).optional(),
  maxStudents: z.number().int().min(1).max(99999).optional(),
});

export const updateTenantSchema = z.object({
  name: z.string().min(2).max(100).optional(),
  plan: z.enum(['basic', 'standard', 'premium']).optional(),
  status: z.enum(['active', 'inactive', 'suspended']).optional(),
  maxUsers: z.number().int().min(1).max(9999).optional(),
  maxStudents: z.number().int().min(1).max(99999).optional(),
});
