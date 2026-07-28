import { api } from './api';
import { ApiResponse, PaginatedResponse } from '../types';
import { AxiosRequestConfig } from 'axios';

export function createCrudService<T, CreateDto = Partial<T>, UpdateDto = Partial<T>>(basePath: string) {
  return {
    async list(params?: Record<string, unknown>): Promise<PaginatedResponse<T>> {
      const res = await api.get<ApiResponse<T[]>>(basePath, { params });
      return { data: res.data.data ?? [], meta: res.data.meta! };
    },

    async getOne(uuid: string): Promise<T> {
      const res = await api.get<ApiResponse<T>>(`${basePath}/${uuid}`);
      return res.data.data!;
    },

    async create(dto: CreateDto): Promise<T> {
      const res = await api.post<ApiResponse<T>>(basePath, dto);
      return res.data.data!;
    },

    async update(uuid: string, dto: UpdateDto): Promise<T> {
      const res = await api.put<ApiResponse<T>>(`${basePath}/${uuid}`, dto);
      return res.data.data!;
    },

    async delete(uuid: string): Promise<void> {
      await api.delete(`${basePath}/${uuid}`);
    },

    async custom<R>(method: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE', path: string, data?: unknown, config?: AxiosRequestConfig): Promise<R> {
      const res = await api.request<ApiResponse<R>>({ method, url: `${basePath}${path}`, data, ...config });
      return res.data.data as R;
    },
  };
}

export const tenantService = createCrudService('/system/tenants');
export const userService = createCrudService('/users');
export const roleService = createCrudService('/roles');
export const courseService = createCrudService('/courses');
export const classService = createCrudService('/classes');
export const studentService = createCrudService('/students');
export const staffService = createCrudService('/staff');
export const lessonService = createCrudService('/lessons');
