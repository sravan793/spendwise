import axios, { AxiosError, type AxiosRequestConfig, type InternalAxiosRequestConfig } from 'axios';
import type { TokenResponse } from '@/types';

/**
 * Token strategy:
 * - The short-lived access token lives only in memory (this module), never in localStorage,
 *   so injected scripts cannot read it from storage.
 * - The long-lived refresh token is an httpOnly cookie set by the API on /api/auth, which
 *   JavaScript cannot read at all. On a 401 we call /auth/refresh once and retry.
 */
let accessToken: string | null = null;
let onSessionExpired: (() => void) | null = null;
let refreshPromise: Promise<TokenResponse> | null = null;

export const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || '/api',
  withCredentials: true,
  timeout: 20000,
});

export function setAccessToken(token: string | null): void {
  accessToken = token;
}

export function setSessionExpiredHandler(fn: (() => void) | null): void {
  onSessionExpired = fn;
}

/** Single-flight refresh: concurrent 401s share one /auth/refresh call. */
export function refreshSession(): Promise<TokenResponse> {
  if (!refreshPromise) {
    refreshPromise = api
      .post<TokenResponse>('/auth/refresh', null, { _skipAuthRetry: true } as AxiosRequestConfig)
      .then((r) => {
        setAccessToken(r.data.access_token);
        return r.data;
      })
      .finally(() => {
        refreshPromise = null;
      });
  }
  return refreshPromise;
}

api.interceptors.request.use((config: InternalAxiosRequestConfig) => {
  if (accessToken) config.headers.set('Authorization', `Bearer ${accessToken}`);
  return config;
});

type RetryConfig = InternalAxiosRequestConfig & { _retried?: boolean; _skipAuthRetry?: boolean };

api.interceptors.response.use(
  (r) => r,
  async (error: AxiosError) => {
    const config = error.config as RetryConfig | undefined;
    const isAuthCall = config?.url?.startsWith('/auth/');
    if (error.response?.status === 401 && config && !config._retried && !config._skipAuthRetry && !isAuthCall) {
      config._retried = true;
      try {
        await refreshSession();
        return api(config);
      } catch {
        setAccessToken(null);
        onSessionExpired?.();
      }
    }
    return Promise.reject(error);
  },
);

/** Turn any API error into a short human-readable message. */
export function errorMessage(err: unknown, fallback = 'Something went wrong'): string {
  if (axios.isAxiosError(err)) {
    if (!err.response) return 'Cannot reach the server. Check your connection.';
    const detail = (err.response.data as { detail?: unknown } | undefined)?.detail;
    if (typeof detail === 'string') return detail;
    if (Array.isArray(detail) && detail.length) {
      const first = detail[0] as { msg?: string; loc?: (string | number)[] };
      const field = first.loc?.filter((p) => p !== 'body' && p !== 'query').join('.');
      const msg = (first.msg ?? 'Invalid input').replace(/^Value error, /, '');
      return field ? `${field}: ${msg}` : msg;
    }
  }
  return fallback;
}
