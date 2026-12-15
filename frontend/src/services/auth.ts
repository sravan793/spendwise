import { api, refreshSession, setAccessToken } from './api';
import type { TokenResponse, User } from '@/types';

export async function login(email: string, password: string): Promise<User> {
  const { data } = await api.post<TokenResponse>('/auth/login', { email, password });
  setAccessToken(data.access_token);
  return data.user;
}

export async function register(name: string, email: string, password: string): Promise<User> {
  const { data } = await api.post<TokenResponse>('/auth/register', { name, email, password });
  setAccessToken(data.access_token);
  return data.user;
}

export async function restoreSession(): Promise<User> {
  const data = await refreshSession();
  return data.user;
}

export async function logout(): Promise<void> {
  try {
    await api.post('/auth/logout');
  } finally {
    setAccessToken(null);
  }
}
