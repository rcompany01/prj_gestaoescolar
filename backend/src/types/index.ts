import { Request } from 'express';

export interface AuthenticatedUser {
  id: number;
  uuid: string;
  name: string;
  email: string;
  tenantId: number | null;
  tenantUuid: string | null;
  tenantSlug: string | null;
  isSuperAdmin: boolean;
  roles: string[];
}

export interface AuthenticatedRequest extends Request {
  user?: AuthenticatedUser;
  tenantId?: number;
  ipAddress?: string;
}

export interface PaginationParams {
  page: number;
  limit: number;
  offset: number;
}

export interface PaginatedResult<T> {
  data: T[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export interface ApiResponse<T = unknown> {
  success: boolean;
  data?: T;
  message?: string;
  errors?: Record<string, string[]>;
  meta?: {
    total?: number;
    page?: number;
    limit?: number;
    totalPages?: number;
  };
}

export interface BaseEntity {
  id: number;
  uuid: string;
  createdAt: string;
  updatedAt: string;
  deletedAt: string | null;
  createdBy: number | null;
  updatedBy: number | null;
}

export interface TenantScoped extends BaseEntity {
  tenantId: number;
}

export type EntityStatus = 'active' | 'inactive' | 'suspended';

export interface JwtPayload {
  sub: string;
  userId: number;
  tenantId: number | null;
  tenantSlug: string | null;
  isSuperAdmin: boolean;
  iat?: number;
  exp?: number;
}

export interface JwtRefreshPayload {
  sub: string;
  sessionId: number;
  iat?: number;
  exp?: number;
}

export type AuditAction =
  | 'LOGIN'
  | 'LOGOUT'
  | 'LOGIN_FAILED'
  | 'CREATE'
  | 'UPDATE'
  | 'DELETE'
  | 'RESTORE'
  | 'PERMISSION_CHANGE'
  | 'BACKUP_CREATE'
  | 'BACKUP_RESTORE'
  | 'EXPORT'
  | 'IMPORT'
  | 'PASSWORD_CHANGE'
  | 'STATUS_CHANGE';

export type AttendanceStatus = 'present' | 'absent' | 'justified';
export type LessonType = 'presencial' | 'online';
export type LessonStatus = 'scheduled' | 'completed' | 'cancelled';
export type EnrollmentStatus = 'active' | 'dropout' | 'transferred' | 'completed';
