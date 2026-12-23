'use client';

import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { Profile, Company } from '@/types/database';
import { hostFetch } from '@/lib/hostApi';

interface AuthContextType {
  user: Profile | null;
  company: Company | null;
  role: 'ADMIN' | 'GERENTE' | 'VENDEDOR';
  permissions: string[];
  isLoading: boolean;
  hostConnected: boolean;
  hostDatabase: string;
  refreshHost: () => Promise<void>;
  switchLocalUser: (u: { id: string; name: string; username: string; profile: string; permissions: string[] }) => void;
  login: (email: string, pass: string) => Promise<{ success: boolean; message?: string; needsEmailConfirmation?: boolean }>;
  signUp: (email: string, pass: string, companyName: string, fullName: string, cnpj?: string) => Promise<{ success: boolean; message?: string; requiresEmailConfirmation?: boolean }>;
  resetPassword: (email: string) => Promise<{ success: boolean; message?: string }>;
  updateUserPassword: (newPass: string) => Promise<{ success: boolean; message?: string }>;
  resendConfirmation: (email: string) => Promise<{ success: boolean; message?: string }>;
  logout: () => Promise<void>;
  updateCompany: (updated: Partial<Company>) => Promise<{ success: boolean; message?: string }>;
  updateProfile: (updated: Partial<Profile>) => Promise<{ success: boolean; message?: string }>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

const DEFAULT_LOCAL_USER: Profile = {
  id: 'host-admin-1',
  company_id: 'host-1',
  name: 'Administrador Host',
  email: 'admin@host.local',
  role: 'ADMIN',
  active: true,
};

const DEFAULT_LOCAL_COMPANY: Company = {
  id: 'host-1',
  name: 'Host Firebird Local',
  trade_name: 'Host Firebird Local',
  status: 'ATIVO',
};

const ALL_DEFAULT_PERMS = [
  'dashboard', 'vendas', 'clientes', 'produtos', 'encartes', 'conferencia',
  'caixa', 'entregas', 'etiquetas', 'financeiro', 'xmls', 'relatorios',
  'host-config', 'preferencias', 'usuarios',
];

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<Profile | null>(null);
  const [company, setCompany] = useState<Company | null>(DEFAULT_LOCAL_COMPANY);
  const [permissions, setPermissions] = useState<string[]>(ALL_DEFAULT_PERMS);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [hostConnected, setHostConnected] = useState<boolean>(false);
  const [hostDatabase, setHostDatabase] = useState<string>('');

  const refreshHost = useCallback(async () => {
    try {
      const res = await hostFetch('/api/host/config', { cache: 'no-store' });
      const data = await res.json();
      setHostConnected(Boolean(data.connected));
      setHostDatabase(data.config?.database || '');

      if (data.connected && data.emitente) {
        const em = data.emitente;
        const comp: Company = {
          id: `host-${em.id || 1}`,
          name: em.razSocial || em.fantasia || 'Empresa Host',
          trade_name: em.fantasia || em.razSocial || 'Empresa Host',
          cnpj: em.cnpj || '',
          phone: em.telefone || '',
          email: em.email || '',
          city: em.municipio || '',
          state: em.uf || '',
          zip_code: em.cep || '',
          status: 'ATIVO',
        };
        setCompany(comp);
        if (typeof window !== 'undefined') {
          localStorage.setItem('negociapro_company', JSON.stringify(comp));
        }
      }
    } catch (err) {
      console.error('Erro ao carregar status do HOST.FDB:', err);
      setHostConnected(false);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    if (typeof window !== 'undefined') {
      const savedUser = localStorage.getItem('negociapro_user');
      const savedPerms = localStorage.getItem('hostpro_permissions');
      if (savedPerms) {
        try {
          const parsedP = JSON.parse(savedPerms);
          if (Array.isArray(parsedP)) setPermissions(parsedP);
        } catch {}
      }
      if (savedUser) {
        try {
          setUser(JSON.parse(savedUser));
        } catch {
          localStorage.removeItem('negociapro_user');
          setUser(null);
        }
      } else {
        setUser(null);
      }
    }
    refreshHost();
  }, [refreshHost]);

  const switchLocalUser = (u: { id: string; name: string; username: string; profile: string; permissions: string[] }) => {
    const mappedRole: 'ADMIN' | 'GERENTE' | 'VENDEDOR' =
      u.profile === 'ADMIN' ? 'ADMIN' : u.profile === 'GERENTE' ? 'GERENTE' : 'VENDEDOR';
    const nextUser: Profile = {
      id: u.id,
      company_id: 'host-1',
      name: u.name,
      email: u.username,
      role: mappedRole,
      active: true,
    };
    const nextPerms = Array.isArray(u.permissions) ? u.permissions : ALL_DEFAULT_PERMS;
    setUser(nextUser);
    setPermissions(nextPerms);
    if (typeof window !== 'undefined') {
      localStorage.setItem('negociapro_user', JSON.stringify(nextUser));
      localStorage.setItem('hostpro_permissions', JSON.stringify(nextPerms));
    }
  };

  const login = async (email: string, pass: string) => {
    const cleanUser = email.trim();
    try {
      const res = await hostFetch('/api/host/users', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'login', username: cleanUser, password: pass }),
      });
      const data = await res.json();
      if (!res.ok) {
        return { success: false, message: data.error || 'Usuário ou senha inválidos.' };
      }
      if (data.user) {
        switchLocalUser(data.user);
        await refreshHost();
        return { success: true };
      }
      return { success: false, message: 'Usuário ou senha inválidos.' };
    } catch {
      // Fallback caso o Agente Local ainda não esteja conectado na primeira vez
      if (cleanUser.toLowerCase() === 'admin' && pass === '123') {
        switchLocalUser({
          id: 'admin-1',
          name: 'Administrador Host',
          username: 'admin',
          profile: 'ADMIN',
          permissions: ALL_DEFAULT_PERMS,
        });
        await refreshHost();
        return { success: true };
      }
      return {
        success: false,
        message: 'Não foi possível validar no servidor/agente. Use admin / 123 ou verifique a conexão.',
      };
    }
  };

  const signUp = async () => ({ success: true });
  const resetPassword = async () => ({ success: true });
  const updateUserPassword = async () => ({ success: true });
  const resendConfirmation = async () => ({ success: true });

  const logout = async () => {
    if (typeof window !== 'undefined') {
      localStorage.removeItem('negociapro_user');
      localStorage.removeItem('hostpro_permissions');
    }
    setUser(null);
  };

  const updateCompany = async (updated: Partial<Company>) => {
    setCompany((prev) => (prev ? { ...prev, ...updated } : prev));
    return { success: true };
  };

  const updateProfile = async (updated: Partial<Profile>) => {
    setUser((prev) => {
      const next = prev ? { ...prev, ...updated } : prev;
      if (next && typeof window !== 'undefined') {
        localStorage.setItem('negociapro_user', JSON.stringify(next));
      }
      return next;
    });
    return { success: true };
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        company,
        role: user?.role || 'ADMIN',
        permissions,
        isLoading,
        hostConnected,
        hostDatabase,
        refreshHost,
        switchLocalUser,
        login,
        signUp,
        resetPassword,
        updateUserPassword,
        resendConfirmation,
        logout,
        updateCompany,
        updateProfile,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth deve ser usado dentro de AuthProvider');
  return ctx;
}
