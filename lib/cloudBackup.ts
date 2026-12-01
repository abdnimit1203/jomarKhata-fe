'use client';

/**
 * Cloud backup (owner, 2026-11-25): the whole khata, as the app's own checksummed backup file,
 * saved to the server (MongoDB) for the signed-in account. gzip-compressed when the phone supports
 * it. A snapshot, not record-by-record sync: restoring replaces this phone's khata (with the usual
 * preview + confirmation in RestoreFlow).
 *
 * Automatic: CloudBackupRunner uploads a fresh copy a little after the khata changes, when online.
 *
 * Multi-phone guard (owner, 2026-12-01): this phone remembers the cloud revision it last saved or
 * restored (`cloudBase`). The server refuses a save from a phone that has not seen the latest copy
 * (CloudConflictError) instead of letting an old phone overwrite newer data. Every upload goes
 * through `saveOnline`.
 */
import { ApiError, apiFetch } from './api';
import { khataStats } from './khataStats';
import type { AppDataSnapshot } from '@/services/jomarkhataService';
import { currentIdToken } from './auth-firebase';
import { APP_VERSION } from './version';

export interface CloudMeta {
  exists: boolean;
  savedAt?: string;
  size?: number;
  shopName?: string;
  appVersion?: string;
  revision?: number;
  entries?: number;
  dataAt?: string | null;
}

/** Another phone saved a newer copy since this phone last saw one. Nothing was overwritten. */
export class CloudConflictError extends Error {
  constructor(public cloud: CloudMeta, message: string) {
    super(message);
    this.name = 'CloudConflictError';
  }
}

const AUTO_KEY = 'jk_cloud_auto';
const LAST_KEY = 'jk_cloud_last';
const BASE_KEY = 'jk_cloud_base';
const ERR_KEY = 'jk_cloud_error';

const store = {
  get(k: string): string | null {
    try {
      return window.localStorage.getItem(k);
    } catch {
      return null;
    }
  },
  set(k: string, v: string | null) {
    try {
      if (v === null) window.localStorage.removeItem(k);
      else window.localStorage.setItem(k, v);
    } catch {
      /* ignore */
    }
  },
};

/** Cloud revision this phone's khata is based on (null = never saved / restored from the cloud). */
export function cloudBase(): number | null {
  const v = store.get(BASE_KEY);
  return v === null || v === '' ? null : Number(v);
}
/** After restoring a cloud copy: its revision. After a file restore / clearing the khata: null. */
export function setCloudBase(revision: number | null) {
  store.set(BASE_KEY, revision === null ? null : String(revision));
  if (typeof window !== 'undefined' && typeof window.dispatchEvent === 'function') window.dispatchEvent(new Event(CLOUD_BASE_EVENT));
}
/** Fired whenever this phone's cloud base changes (restore, save, forced save). */
export const CLOUD_BASE_EVENT = 'jk-cloud-base';

/** Last failed upload (shown in settings instead of failing silently). */
export function lastCloudError(): { at: string; message: string } | null {
  const v = store.get(ERR_KEY);
  if (!v) return null;
  try {
    return JSON.parse(v) as { at: string; message: string };
  } catch {
    return null;
  }
}

async function token(): Promise<string> {
  const t = await currentIdToken();
  if (!t) throw new Error('অনলাইন কপিের জন্য লগইন করুন।');
  return t;
}

async function gzipBase64(text: string): Promise<string | null> {
  if (typeof CompressionStream === 'undefined') return null;
  const stream = new Blob([text]).stream().pipeThrough(new CompressionStream('gzip'));
  const bytes = new Uint8Array(await new Response(stream).arrayBuffer());
  let bin = '';
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(bin);
}

async function gunzipBase64(b64: string): Promise<string> {
  const bytes = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
  const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'));
  return new Response(stream).text();
}

/**
 * The ONE way to put this phone's khata online (auto runner, "অনলাইনে রাখুন", logout).
 * `force` = the owner confirmed replacing a newer online copy with this phone's khata.
 * Throws CloudConflictError when another phone saved a newer copy; other failures are remembered
 * for the settings screen and rethrown.
 */
export async function saveOnline(
  buildJson: () => Promise<string>,
  data: AppDataSnapshot,
  opts: { force?: boolean } = {}
): Promise<string> {
  try {
    const json = await buildJson();
    const gz = await gzipBase64(json);
    const stats = khataStats(data);
    const body = {
      encoding: gz ? 'gzip-base64' : 'plain',
      payload: gz ?? json,
      size: json.length,
      shopName: data.businessProfile.shopName,
      appVersion: APP_VERSION,
      baseRevision: cloudBase(),
      entries: stats.entries,
      dataAt: stats.dataAt,
      force: !!opts.force,
    };
    const res = await apiFetch<{ savedAt: string; revision: number }>('/me/backup', { token: await token(), method: 'PUT', body });
    store.set(LAST_KEY, res.savedAt);
    store.set(ERR_KEY, null);
    setCloudBase(res.revision);
    return res.savedAt;
  } catch (err) {
    if (err instanceof ApiError && err.status === 409) {
      const cloud = (err.body?.cloud as CloudMeta | undefined) ?? (await getCloudMeta().catch((): CloudMeta => ({ exists: true })));
      throw new CloudConflictError(cloud, err.message);
    }
    const message = err instanceof Error ? err.message : 'অনলাইনে রাখা যায়নি।';
    store.set(ERR_KEY, JSON.stringify({ at: new Date().toISOString(), message }));
    throw err;
  }
}

export async function getCloudMeta(): Promise<CloudMeta> {
  return apiFetch<CloudMeta>('/me/backup/meta', { token: await token() });
}

/** The latest cloud copy as backup-file text (ready for inspectBackup / restoreBackup) + its meta. */
export async function downloadCloudBackup(): Promise<{ text: string; meta: CloudMeta }> {
  const r = await apiFetch<{ encoding: 'gzip-base64' | 'plain'; payload: string } & CloudMeta>('/me/backup', { token: await token() });
  const text = r.encoding === 'gzip-base64' ? await gunzipBase64(r.payload) : r.payload;
  return { text, meta: { exists: true, savedAt: r.savedAt, revision: r.revision ?? 0, entries: r.entries, dataAt: r.dataAt ?? null, shopName: r.shopName } };
}

/** Per-phone switch (on by default). */
export function cloudAutoEnabled(): boolean {
  try {
    return window.localStorage.getItem(AUTO_KEY) !== '0';
  } catch {
    return true;
  }
}
export function setCloudAuto(on: boolean) {
  try {
    window.localStorage.setItem(AUTO_KEY, on ? '1' : '0');
  } catch {
    /* ignore */
  }
}
export function lastCloudBackupAt(): string | null {
  try {
    return window.localStorage.getItem(LAST_KEY);
  } catch {
    return null;
  }
}
