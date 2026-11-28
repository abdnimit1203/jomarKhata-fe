'use client';

/** Admin calls: always with the signed-in Firebase token; the server checks super_admin. */
import { apiFetch } from '@/lib/api';
import { currentIdToken } from '@/lib/auth-firebase';

/**
 * Stale-while-revalidate for the admin panel (owner: every click felt slow). GET answers are kept in
 * memory for this tab; a page starts from adminPeek(path) — the last answer — and adminFetch then
 * refreshes it. Any change (POST/PUT/…) clears the cache so nothing stale survives an action.
 */
const cache = new Map<string, unknown>();

export function adminPeek<T>(path: string): T | null {
  return (cache.get(path) as T | undefined) ?? null;
}

export async function adminFetch<T>(path: string, opts: { method?: string; body?: unknown } = {}): Promise<T> {
  const token = await currentIdToken();
  if (!token) throw Object.assign(new Error('লগইন করুন।'), { status: 401 });
  const isGet = !opts.method && opts.body === undefined;
  const data = await apiFetch<T>(path, { ...opts, token });
  if (isGet) cache.set(path, data);
  else cache.clear();
  return data;
}

/** 'ok' = super admin; 'login' = not signed in; 'forbidden' = signed in but not super admin. */
export async function checkAdmin(): Promise<'ok' | 'login' | 'forbidden'> {
  try {
    await adminFetch('/admin/me');
    return 'ok';
  } catch (err) {
    const status = (err as { status?: number }).status;
    if (status === 401 || status === 404) return 'login';
    if (status === 403) return 'forbidden';
    throw err;
  }
}
