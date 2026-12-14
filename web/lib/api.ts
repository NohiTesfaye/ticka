export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

const isServer = typeof window === 'undefined';
// Server components hit the API directly; the browser goes through the Next.js /api proxy.
const BASE = isServer ? `${process.env.API_INTERNAL_URL ?? 'http://localhost:3001'}/api` : '/api';

export async function api<T = any>(path: string, init: RequestInit & { next?: any } = {}): Promise<T> {
  const res = await fetch(BASE + path, {
    credentials: 'include',
    cache: isServer ? undefined : 'no-store',
    ...init,
    headers: { 'Content-Type': 'application/json', ...(init.headers ?? {}) },
  });
  const data = await res.json().catch(() => null);
  if (!res.ok) {
    const msg = Array.isArray(data?.message) ? data.message.join(', ') : data?.message ?? res.statusText;
    throw new ApiError(msg, res.status);
  }
  return data as T;
}

export const post = <T = any>(path: string, body?: unknown) =>
  api<T>(path, { method: 'POST', body: body === undefined ? undefined : JSON.stringify(body) });
export const patch = <T = any>(path: string, body: unknown) =>
  api<T>(path, { method: 'PATCH', body: JSON.stringify(body) });
export const del = <T = any>(path: string) => api<T>(path, { method: 'DELETE' });

export const money = (n: number) => `${Number(n).toLocaleString('en-US')} ETB`;
export const fmtDate = (d: string) =>
  new Date(d).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Africa/Addis_Ababa' });
export const errMsg = (e: unknown) => (e instanceof Error ? e.message : 'Something went wrong');
