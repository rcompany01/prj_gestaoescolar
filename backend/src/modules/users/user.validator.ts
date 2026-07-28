import { z } from 'zod';

export const createUserSchema = z.object({
  name: z.string().min(2, 'Nome deve ter ao menos 2 caracteres').max(100),
  email: z.string().email('E-mail inválido').max(150),
  password: z.string().min(8, 'Senha deve ter ao menos 8 caracteres').max(100),
  roleIds: z.array(z.number().int().positive()).optional(),
});

export const updateUserSchema = z.object({
  name: z.string().min(2).max(100).optional(),
  email: z.string().email().max(150).optional(),
  status: z.enum(['active', 'inactive', 'suspended']).optional(),
});

export const changePasswordSchema = z.object({
  newPassword: z.string().min(8, 'Senha deve ter ao menos 8 caracteres').max(100),
});

export const setRolesSchema = z.object({
  roleIds: z.array(z.number().int().positive()),
});
