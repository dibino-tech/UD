import { errorResponseSchema, loginResponseSchema } from '@repo/contracts';
import type { UserDto } from '@repo/contracts';
import type { z } from 'zod';
import { useAuthStore } from './auth-store';
import { fa, toPersianError } from './i18n/fa';

export class ApiError extends Error {
  constructor(readonly status: number, readonly code: string, message: string) { super(message); this.name = 'ApiError'; }
}
let refreshInFlight: Promise<boolean> | null = null;

async function refreshSession(): Promise<boolean> {
  if (refreshInFlight) return await refreshInFlight;
  refreshInFlight = (async () => {
    try {
      const response = await fetch('/api/v1/auth/refresh', { method: 'POST', credentials: 'include', cache: 'no-store' });
      if (!response.ok) { useAuthStore.getState().clearSession(); return false; }
      const payload: unknown = await response.json();
      const session = loginResponseSchema.parse(payload);
      useAuthStore.getState().setSession(session.accessToken, session.user);
      return true;
    } catch { useAuthStore.getState().clearSession(); return false; }
    finally { refreshInFlight = null; }
  })();
  return await refreshInFlight;
}

export async function bootstrapSession(): Promise<UserDto | null> {
  const ok = await refreshSession();
  return ok ? useAuthStore.getState().user : null;
}

export async function login(email: string, password: string): Promise<UserDto> {
  const response = await fetch('/api/v1/auth/login', { method: 'POST', credentials: 'include', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ email, password }), cache: 'no-store' });
  const payload: unknown = await response.json();
  if (!response.ok) throw toApiError(response.status, payload);
  const session = loginResponseSchema.parse(payload);
  useAuthStore.getState().setSession(session.accessToken, session.user);
  return session.user;
}

export async function logout(): Promise<void> {
  try { await fetch('/api/v1/auth/logout', { method: 'POST', credentials: 'include', cache: 'no-store' }); }
  finally { useAuthStore.getState().clearSession(); }
}

function toApiError(status: number, payload: unknown): ApiError {
  const parsed = errorResponseSchema.safeParse(payload);
  return parsed.success ? new ApiError(status, parsed.data.code, toPersianError(parsed.data.code, parsed.data.message)) : new ApiError(status, 'UNKNOWN', `${fa.errors.unknown} ${fa.common.retry}`);
}

export async function apiRequest<T>(path: string, schema: z.ZodType<T>, init: RequestInit = {}, retried = false): Promise<T> {
  const headers = new Headers(init.headers);
  headers.set('accept', 'application/json');
  if (init.body && !headers.has('content-type')) headers.set('content-type', 'application/json');
  const token = useAuthStore.getState().accessToken;
  if (token) headers.set('authorization', `Bearer ${token}`);
  const response = await fetch(`/api/v1/${path.replace(/^\/+/, '')}`, { ...init, headers, credentials: 'include', cache: 'no-store' });
  if (response.status === 401 && !retried && path !== 'auth/login' && path !== 'auth/refresh') {
    if (await refreshSession()) return await apiRequest(path, schema, init, true);
  }
  const payload: unknown = response.status === 204 ? undefined : await response.json().catch(() => undefined);
  if (!response.ok) throw toApiError(response.status, payload);
  return schema.parse(payload);
}
