import React, { createContext, useContext, useState, useEffect, useCallback, ReactNode } from 'react';
import { authService } from '../services/auth.service';
import { api, setAccessToken } from '../services/api';
import { AuthUser, MenuItem, ApiResponse } from '../types';

interface AuthContextValue {
  user: AuthUser | null;
  permissions: Set<string>;
  menu: MenuItem[];
  isLoading: boolean;
  isAuthenticated: boolean;
  login: (email: string, password: string, tenantSlug?: string) => Promise<void>;
  logout: () => Promise<void>;
  refreshUser: () => Promise<void>;
  can: (resource: string, action: string) => boolean;
  enterTenant: (uuid: string) => Promise<void>;
  exitTenant: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [permissions, setPermissions] = useState<Set<string>>(new Set());
  const [menu, setMenu] = useState<MenuItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  const loadPermissions = useCallback(async () => {
    try {
      const { permissions: perms, menu: menuItems } = await authService.getPermissions();
      setPermissions(new Set(perms));
      setMenu(menuItems);
    } catch {
      setPermissions(new Set());
      setMenu([]);
    }
  }, []);

  const initSession = useCallback(async () => {
    const refreshToken = localStorage.getItem('refreshToken');
    if (!refreshToken) { setIsLoading(false); return; }

    try {
      const res = await fetch('/api/v1/auth/refresh', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ refreshToken }),
      });
      if (!res.ok) throw new Error('Refresh failed');
      const data = await res.json();
      const { accessToken, refreshToken: newRefresh } = data.data;
      setAccessToken(accessToken);
      localStorage.setItem('refreshToken', newRefresh);

      const me = await authService.getMe();
      setUser(me);
      await loadPermissions();
    } catch {
      setAccessToken(null);
      localStorage.removeItem('refreshToken');
    } finally {
      setIsLoading(false);
    }
  }, [loadPermissions]);

  useEffect(() => {
    initSession();

    const handleLogout = () => {
      setUser(null);
      setPermissions(new Set());
      setMenu([]);
      setAccessToken(null);
      localStorage.removeItem('refreshToken');
    };

    window.addEventListener('auth:logout', handleLogout);
    return () => window.removeEventListener('auth:logout', handleLogout);
  }, [initSession]);

  const login = useCallback(async (email: string, password: string, tenantSlug?: string) => {
    const result = await authService.login({ email, password, tenantSlug });
    setUser(result.user);
    await loadPermissions();
  }, [loadPermissions]);

  const logout = useCallback(async () => {
    await authService.logout();
    setUser(null);
    setPermissions(new Set());
    setMenu([]);
  }, []);

  const refreshUser = useCallback(async () => {
    const me = await authService.getMe();
    setUser(me);
    await loadPermissions();
  }, [loadPermissions]);

  const can = useCallback((resource: string, action: string): boolean => {
    if (user?.isSuperAdmin) return true;
    return permissions.has(`${resource}:${action}`);
  }, [user, permissions]);

  const enterTenant = useCallback(async (uuid: string) => {
    const res = await api.post<ApiResponse<{ accessToken: string; refreshToken: string }>>(
      `/system/tenants/${uuid}/enter`
    );
    const { accessToken, refreshToken } = res.data.data!;
    setAccessToken(accessToken);
    localStorage.setItem('refreshToken', refreshToken);

    const me = await authService.getMe();
    setUser(me);
    await loadPermissions();
  }, [loadPermissions]);

  const exitTenant = useCallback(async () => {
    const res = await api.post<ApiResponse<{ accessToken: string; refreshToken: string }>>(
      '/system/exit-tenant'
    );
    const { accessToken, refreshToken } = res.data.data!;
    setAccessToken(accessToken);
    localStorage.setItem('refreshToken', refreshToken);

    const me = await authService.getMe();
    setUser(me);
    await loadPermissions();
  }, [loadPermissions]);

  return (
    <AuthContext.Provider value={{
      user,
      permissions,
      menu,
      isLoading,
      isAuthenticated: !!user,
      login,
      logout,
      refreshUser,
      can,
      enterTenant,
      exitTenant,
    }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
