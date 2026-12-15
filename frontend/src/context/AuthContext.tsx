import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import * as authService from '@/services/auth';
import { setSessionExpiredHandler } from '@/services/api';
import type { User } from '@/types';

type Status = 'loading' | 'authenticated' | 'anonymous';

interface AuthState {
  status: Status;
  user: User | null;
  login: (email: string, password: string) => Promise<void>;
  register: (name: string, email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  setUser: (u: User) => void;
}

const AuthContext = createContext<AuthState | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUserState] = useState<User | null>(null);
  const [status, setStatus] = useState<Status>('loading');

  const setUser = useCallback((u: User) => {
    setUserState(u);
    setStatus('authenticated');
  }, []);

  useEffect(() => {
    setSessionExpiredHandler(() => {
      setUserState(null);
      setStatus('anonymous');
    });
    // Restore the session from the httpOnly refresh cookie, if any.
    let cancelled = false;
    authService
      .restoreSession()
      .then((u) => !cancelled && setUser(u))
      .catch(() => !cancelled && setStatus('anonymous'));
    return () => {
      cancelled = true;
      setSessionExpiredHandler(null);
    };
  }, [setUser]);

  const login = useCallback(async (email: string, password: string) => {
    setUser(await authService.login(email, password));
  }, [setUser]);

  const register = useCallback(async (name: string, email: string, password: string) => {
    setUser(await authService.register(name, email, password));
  }, [setUser]);

  const logout = useCallback(async () => {
    try {
      await authService.logout();
    } finally {
      setUserState(null);
      setStatus('anonymous');
    }
  }, []);

  const value = useMemo(() => ({ status, user, login, register, logout, setUser }), [status, user, login, register, logout, setUser]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthState {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
