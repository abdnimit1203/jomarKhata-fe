/**
 * Multi-phone guard (owner, 2026-12-01): a phone that has not seen the latest online copy must not
 * overwrite it, and a failed online save is remembered instead of failing silently.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { khataStats, previewEntries } from '@/lib/khataStats';
import { isPhoneNewer } from '@/components/settings/KhataCompare';
import type { AppDataSnapshot } from '@/services/jomarkhataService';

vi.mock('@/lib/auth-firebase', () => ({ currentIdToken: async () => 'tok' }));

const mem = new Map<string, string>();
const data = {
  businessProfile: { shopName: 'রহিম স্টোর' },
  sales: [{ createdAt: '2026-12-01T09:00:00.000Z', updatedAt: '2026-12-01T10:00:00.000Z' }],
  purchases: [],
  dueTransactions: [{ createdAt: '2026-12-01T11:00:00.000Z' }],
  expenses: [],
  parties: [{ updatedAt: '2026-11-30T10:00:00.000Z' }],
  products: [],
} as unknown as AppDataSnapshot;

async function load() {
  vi.resetModules();
  vi.stubEnv('NEXT_PUBLIC_API_URL', 'https://api.test');
  const cb = await import('@/lib/cloudBackup');
  cb.setCloudAccount('JK-1'); // signed in (the base belongs to an account, FE-1 Q5)
  return cb;
}

beforeEach(() => {
  mem.clear();
  (globalThis as unknown as { localStorage: unknown }).localStorage = {
    getItem: (k: string) => mem.get(k) ?? null,
    setItem: (k: string, v: string) => void mem.set(k, v),
    removeItem: (k: string) => void mem.delete(k),
  };
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

const reply = (status: number, body: unknown) =>
  vi.fn(async () => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } }));

describe('saveOnline', () => {
  it('sends the revision this phone last saw, then remembers the new one', async () => {
    const cb = await load();
    cb.setCloudBase(4);
    const fetchMock = reply(200, { ok: true, savedAt: '2026-12-01T12:00:00.000Z', revision: 5 });
    vi.stubGlobal('fetch', fetchMock);
    await cb.saveOnline(async () => '{"x":1}', data);
    const sent = JSON.parse((fetchMock.mock.calls[0] as unknown as [string, RequestInit])[1].body as string);
    expect(sent).toMatchObject({ baseRevision: 4, entries: 2, dataAt: '2026-12-01T11:00:00.000Z', force: false, shopName: 'রহিম স্টোর' });
    expect(cb.cloudBase()).toBe(5);
    expect(cb.lastCloudError()).toBeNull();
  });

  it('another phone saved newer: CloudConflictError with the online meta, base unchanged', async () => {
    const cb = await load();
    cb.setCloudBase(1);
    vi.stubGlobal('fetch', reply(409, { error: 'cloud_newer', message: 'নতুন খাতা আছে', cloud: { revision: 3, entries: 9 } }));
    const err = await cb.saveOnline(async () => '{}', data).catch((e) => e);
    expect(err).toBeInstanceOf(cb.CloudConflictError);
    expect(err.cloud).toMatchObject({ revision: 3, entries: 9 });
    expect(cb.cloudBase()).toBe(1);
  });

  it('no internet: the failure is remembered for the settings screen', async () => {
    const cb = await load();
    vi.stubGlobal('fetch', vi.fn(async () => Promise.reject(new TypeError('offline'))));
    await expect(cb.saveOnline(async () => '{}', data)).rejects.toThrow();
    expect(cb.lastCloudError()?.message).toMatch(/ইন্টারনেট/);
  });
});

describe('less traffic (2026-12-02)', () => {
  const file = (sum: string) => `{"format":"jomarkhata-backup","checksum":"${sum}","data":{}}`;
  const A = 'a'.repeat(64);
  const B = 'b'.repeat(64);

  it('same khata as the last online copy → nothing is uploaded', async () => {
    const cb = await load();
    cb.setCloudBase(2);
    const fetchMock = reply(200, { ok: true, savedAt: '2026-12-02T10:00:00.000Z', revision: 3 });
    vi.stubGlobal('fetch', fetchMock);
    expect(await cb.saveOnlineIfChanged(async () => file(A), data)).toBe('2026-12-02T10:00:00.000Z');
    expect(await cb.saveOnlineIfChanged(async () => file(A), data)).toBeNull(); // app reopened, no new entry
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(await cb.saveOnlineIfChanged(async () => file(B), data)).not.toBeNull(); // new entry
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('after a restore / clear (new base) the same khata is uploaded again', async () => {
    const cb = await load();
    cb.setCloudBase(2);
    const fetchMock = reply(200, { ok: true, savedAt: '2026-12-02T10:00:00.000Z', revision: 3 });
    vi.stubGlobal('fetch', fetchMock);
    await cb.saveOnlineIfChanged(async () => file(A), data);
    cb.setCloudBase(null);
    await cb.saveOnlineIfChanged(async () => file(A), data);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('auto uploads wait AUTO_GAP_MS after the last one', async () => {
    const cb = await load();
    expect(cb.autoUploadWaitMs()).toBe(0); // never uploaded
    vi.stubGlobal('fetch', reply(200, { ok: true, savedAt: '2026-12-02T10:00:00.000Z', revision: 1 }));
    await cb.saveOnline(async () => file(A), data);
    const now = Date.now();
    expect(cb.autoUploadWaitMs(now)).toBeGreaterThan(cb.AUTO_GAP_MS - 5_000);
    expect(cb.autoUploadWaitMs(now + cb.AUTO_GAP_MS)).toBe(0);
  });

  it('reminder only when new entries have waited more than a day', async () => {
    const cb = await load();
    const now = Date.parse('2026-12-03T12:00:00.000Z');
    const stats = { entries: 3, dataAt: '2026-12-02T09:00:00.000Z' };
    expect(cb.cloudReminderDue(stats, '2026-12-01T08:00:00.000Z', now)).toBe(true); // saved 2+ days ago, entry after
    expect(cb.cloudReminderDue(stats, '2026-12-02T10:00:00.000Z', now)).toBe(false); // entry already online
    expect(cb.cloudReminderDue(stats, '2026-12-03T08:00:00.000Z', now)).toBe(false);
    expect(cb.cloudReminderDue({ entries: 0, dataAt: null }, null, now)).toBe(false);
    expect(cb.cloudReminderDue(stats, null, now)).toBe(true); // never saved from this phone
  });
});

describe('phone vs other copy', () => {
  it('khataStats counts entries and finds the latest change', () => {
    expect(khataStats(data)).toEqual({ entries: 2, dataAt: '2026-12-01T11:00:00.000Z' });
    expect(previewEntries({ sales: 3, purchases: 1, dueTransactions: 4, expenses: 2, parties: 9 })).toBe(10);
  });

  it('warns only when this phone has later entries', () => {
    const phone = { entries: 5, dataAt: '2026-12-01T11:00:00.000Z' };
    expect(isPhoneNewer(phone, { dataAt: '2026-11-29T10:00:00.000Z' })).toBe(true);
    expect(isPhoneNewer(phone, { dataAt: '2026-12-01T11:00:00.000Z' })).toBe(false);
    expect(isPhoneNewer({ entries: 0, dataAt: null }, { dataAt: '2026-11-29T10:00:00.000Z' })).toBe(false);
  });
});
