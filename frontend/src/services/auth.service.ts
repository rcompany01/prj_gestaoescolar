import { api, setAccessToken } from './api';
import { ApiResponse, AuthUser } from '../types';

interface LoginDto {
  email: string;
  password: string;
  tenantSlug?: string;
}

interface LoginResponse {
  accessToken: string;
  refreshToken: string;
  user: AuthUser;
}

export const authService = {
  async login(dto: LoginDto): Promise<LoginResponse> {
    const res = await api.post<ApiResponse<LoginResponse>>('/auth/login', dto);
    const data = res.data.data!;
    setAccessToken(data.accessToken);
    localStorage.setItem('refreshToken', data.refreshToken);
    return data;
  },

  async logout(): Promise<void> {
    const refreshToken = localStorage.getItem('refreshToken');
    try {
      await api.post('/auth/logout', { refreshToken });
    } finally {
      setAccessToken(null);
      localStorage.removeItem('refreshToken');
    }
  },

  async getMe(): Promise<AuthUser> {
    const res = await api.get<ApiResponse<AuthUser>>('/auth/me');
    return res.data.data!;
  },

  async getPermissions(): Promise<{ permissions: string[]; menu: any[] }> {
    const res = await api.get<ApiResponse<{ permissions: string[]; menu: any[] }>>('/me/permissions');
    return res.data.data!;
  },
};
