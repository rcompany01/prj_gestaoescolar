import { api } from './api';
import { ApiResponse, Module } from '../types';

interface RolePermission {
  resourceId: number;
  actionId: number;
}

export const permissionService = {
  async getModules(): Promise<Module[]> {
    const res = await api.get<ApiResponse<Module[]>>('/permissions/modules');
    return res.data.data ?? [];
  },

  async getRolePermissions(roleUuid: string): Promise<RolePermission[]> {
    const res = await api.get<ApiResponse<any>>(`/roles/${roleUuid}`);
    const raw = res.data.data;
    const perms = raw?.permissions ?? [];
    return perms.map((p: any) => ({
      resourceId: p.resource_id ?? p.resourceId,
      actionId: p.action_id ?? p.actionId,
    }));
  },

  async setRolePermissions(roleUuid: string, permissions: RolePermission[]): Promise<void> {
    await api.put(`/roles/${roleUuid}/permissions`, { permissions });
  },

  async cloneRole(roleUuid: string, name: string): Promise<void> {
    await api.post(`/roles/${roleUuid}/clone`, { name });
  },
};
