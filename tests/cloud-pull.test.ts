/**
 * Multi-device step 1 (owner, 2026-12-03): "check for newer edits before using the phone".
 * The owner's example: shop name A → B on the PC; the phone (still A) opens later and must show B,
 * and must never push A back. Replacing the phone's khata is only allowed when it has nothing new.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import type { AppDataSnapshot } from '@/services/jomarkhataService';

vi.mock('@/lib/auth-firebase', () => ({ currentIdToken: async () => 'tok' }));

const mem = new Map<string, string>();
const data = {
  businessProfile: { shopName: 'A' },
  sales: [],
  purchases: [],
  dueTransactions: [],
  expenses: [],
  parties: [],
  products: [],
} as unknown as AppDataSnapshot;
const file = (sum: string) => `{"format":"jomarkhata-backup","checksum":"${sum}","data":{}}`;
const A = 'a'.repeat(64); // khata as last synced (shop name A)
const PHONE_EDIT = 'c'.repeat(64); // phone wrote entries offline
const B = 'b'.repeat(64); // khata after pulling the PC's copy (shop name B)

async function load() {
  vi.resetModules();
  vi.stubEnv('NEXT_PUBLIC_API_URL', 'https://api.test');
  const cb = await import('@/lib/cloudBackup');
  cb.setCloudAccount('JK-1'); // signed in (the base belongs to an account, FE-1 Q5)
  return cb;
}

/** Fake backend: meta says revision `rev`; the full copy is the PC's khata. */
function server(rev: number) {
  const calls: string[] = [];
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string, init?: RequestInit) => {
      const u = String(url);
      calls.push(`${init?.method ?? 'GET'} ${u.replace('https://api.test', '')}`);
      const body = u.endsWith('/me/backup/meta')
        ? { exists: true, revision: rev, entries: 5, savedAt: '2026-12-03T09:00:00.000Z' }
        : u.endsWith('/me/backup') && (init?.method ?? 'GET') === 'GET'
          ? { encoding: 'plain', payload: 'PC-KHATA-B', revision: rev, savedAt: '2026-12-03T09:00:00.000Z' }
          : { ok: true, savedAt: '2026-12-03T10:00:00.000Z', revision: rev + 1 };
      return new Response(JSON.stringify(body), { status: 200, headers: { 'content-type': 'application/json' } });
    }),
  );
  return calls;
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

describe('decidePull', () => {
  it('pulls only when online is newer AND the phone has nothing new', async () => {
    const { decidePull } = await load();
    const cloud = { exists: true, revision: 6 };
    expect(decidePull(cloud, 5, true)).toBe('pull');
    expect(decidePull(cloud, 5, false)).toBe('both_changed');
    expect(decidePull(cloud, 6, true)).toBe('none'); // already up to date
    expect(decidePull(cloud, null, true)).toBe('none'); // never synced / file restore: ask, never replace
    expect(decidePull({ exists: false }, 5, true)).toBe('none');
  });
});

describe("owner's example: shop name A → B on the PC, phone still A", () => {
  it('phone unchanged: opening it brings in B, and A is never uploaded', async () => {
    const cb = await load();
    server(5);
    await cb.saveOnline(async () => file(A), data); // phone puts A online; the fake server answers revision 6
    expect(cb.cloudBase()).toBe(6);

    const calls = server(7); // the PC saved B → revision 7
    let khata = file(A);
    const applied: string[] = [];
    const result = await cb.pullIfNewer(
      async () => khata,
      async (text) => {
        applied.push(text);
        khata = file(B);
      },
    );
    expect(result).toBe('pull');
    expect(applied).toEqual(['PC-KHATA-B']);
    expect(cb.cloudBase()).toBe(7);
    expect(calls.some((c) => c.startsWith('PUT'))).toBe(false); // A was never pushed back

    // Next auto save sees the pulled khata as already online → no upload.
    const after = server(7);
    expect(await cb.saveOnlineIfChanged(async () => khata, data)).toBeNull();
    expect(after).toHaveLength(0);
  });

  it('phone wrote entries offline: nothing is replaced (left to the save guard until the merge step)', async () => {
    const cb = await load();
    server(5);
    await cb.saveOnline(async () => file(A), data);
    server(7);
    const apply = vi.fn();
    expect(await cb.pullIfNewer(async () => file(PHONE_EDIT), apply)).toBe('both_changed');
    expect(apply).not.toHaveBeenCalled();
    expect(cb.cloudBase()).toBe(6);
  });

  it('a new entry during the download (plan 1ঘ): the replace is refused → both_changed, base unchanged', async () => {
    const cb = await load();
    server(5);
    await cb.saveOnline(async () => file(A), data);
    server(7);
    let writes = 0;
    const result = await cb.pullIfNewer(
      async () => file(A),
      async (_text, since) => {
        expect(since).toBe(0);
        writes++; // the shopkeeper saved a sale meanwhile
        if (writes !== since) throw Object.assign(new Error('changed'), { name: 'PhoneChangedError' });
      },
      () => writes,
    );
    expect(result).toBe('both_changed');
    expect(cb.cloudBase()).toBe(6);
  });

  it('already up to date: no download', async () => {
    const cb = await load();
    server(5);
    await cb.saveOnline(async () => file(A), data);
    const calls = server(6);
    expect(await cb.pullIfNewer(async () => file(A), vi.fn())).toBe('none');
    expect(calls).toEqual(['GET /me/backup/meta']);
  });

  it('after "অনলাইন থেকে আনুন" (manual restore) the phone counts as in sync', async () => {
    const cb = await load();
    cb.markInSync(4, file(B));
    expect(cb.phoneUnchangedSinceSync(file(B))).toBe(true);
    expect(cb.phoneUnchangedSinceSync(file(PHONE_EDIT))).toBe(false);
  });
});

describe('wiring', () => {
  const read = (p: string) => fs.readFileSync(path.join(__dirname, '..', p), 'utf8');
  it('runner checks on open and when the app comes back, never while a sheet is open', () => {
    const runner = read('components/support/CloudBackupRunner.tsx');
    // efficient sync 2ঘ: a sync round (pull + push) on open; never writes while a form is open
    expect(runner).toMatch(/syncOnline\(\{ busy: \(\) => sheetOpenRef\.current \}\)/);
    expect(runner).toMatch(/if \(!sheetOpenRef\.current\) void round\(\)/);
    expect(runner).toMatch(/visibilityState === 'visible'/);
  });
  it('the pull keeps the screen and the restore safety copy (service restoreBackup)', () => {
    const ctx = read('context/JomarkhataContext.tsx');
    expect(ctx).toMatch(/applyNewerCloudCopy: async \(text: string, opts[^)]*\) => \{\s*const snap = await svc\.restoreBackup\(text, undefined, \{ unchangedSince: opts\.unchangedSince \}\);/);
    const block = /applyNewerCloudCopy: async[\s\S]*?\n {6}\},/.exec(ctx)![0];
    expect(block).not.toMatch(/setActiveRoute/);
  });
});
