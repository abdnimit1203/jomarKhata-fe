/**
 * Online copy with two devices: behaviour tests (FE-1 step ka + ADR 0001, owner 2026-12-04).
 * Devices (each with its own storage and its own copy of the module) and a fake server that follows
 * the backend's save rule (src/routes/backup.ts): 409 unless baseRevision equals the online revision
 * or force; one online copy per account. Khatas are real backup files (sales only).
 *
 * - Same account, both devices wrote: joined by themselves, never asked, nothing lost (ADR 0001).
 * - Another account's khata on this device: never joined or overwritten without asking (Q5).
 */
import fs from 'node:fs';
import path from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { AppDataSnapshot } from '@/services/jomarkhataService';
import { buildBackupFile } from '@/lib/backup';

const auth = vi.hoisted(() => ({ token: 'JK-1' }));
vi.mock('@/lib/auth-firebase', () => ({ currentIdToken: async () => auth.token }));

type Cb = typeof import('@/lib/cloudBackup');

// ---------- a khata = its sales' ids; stored as a real backup file ----------
type Khata = string[];
const T0 = Date.UTC(2026, 11, 1, 9);
const dataOf = (k: Khata) => ({
  businessProfile: { id: 'default', shopName: 'রহিম স্টোর', updatedAt: '2026-12-01T00:00:00.000Z' },
  sales: k.map((id) => ({
    id, invoiceNo: `INV-${id}`, status: 'active', revision: 1, items: [], total: 0, paidAmount: 0, dueAmount: 0,
    createdAt: new Date(T0).toISOString(), updatedAt: new Date(T0).toISOString(),
  })),
  parties: [], products: [], purchases: [], moneyMovements: [], dueTransactions: [], expenses: [], stockMovements: [], auditLogs: [], syncQueue: [],
});
const snap = (k: Khata) => dataOf(k) as unknown as AppDataSnapshot;
const fileOf = (k: Khata) => buildBackupFile(dataOf(k), 3);
const salesIn = (file: string): Khata => ((JSON.parse(file) as { data: { sales: { id: string }[] } }).data.sales.map((s) => s.id)).sort();

// ---------- fake server: one online copy per account (the token) ----------
type Copy = { file: string; revision: number; entries: number; savedAt: string };
const server = new Map<string, { current: Copy; previous: Copy | null }>();
function startServer() {
  server.clear();
  vi.stubEnv('NEXT_PUBLIC_API_URL', 'https://api.test');
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string, init?: RequestInit) => {
      const acc = auth.token;
      const doc = server.get(acc);
      const json = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });
      const meta = (c: Copy) => ({ exists: true, revision: c.revision, entries: c.entries, savedAt: c.savedAt, dataAt: c.savedAt });
      const u = String(url);
      const method = init?.method ?? 'GET';
      if (u.endsWith('/me/backup/meta')) return json(200, doc ? meta(doc.current) : { exists: false });
      if (u.endsWith('/me/backup') && method === 'GET') return json(200, { encoding: 'plain', payload: doc!.current.file, ...meta(doc!.current) });
      const body = JSON.parse(String(init!.body)) as { payload: string; encoding: string; baseRevision: number | null; force: boolean; entries: number };
      const file = body.encoding === 'gzip-base64' ? await gunzip(body.payload) : body.payload;
      const rev = doc?.current.revision ?? 0;
      if (doc && !body.force && body.baseRevision !== rev) return json(409, { error: 'cloud_newer', message: 'নতুন খাতা আছে', cloud: meta(doc.current) });
      const savedAt = new Date(Date.UTC(2026, 11, 4, 10, rev + 1)).toISOString();
      server.set(acc, { current: { file, revision: rev + 1, entries: body.entries, savedAt }, previous: doc?.current ?? null });
      return json(200, { ok: true, savedAt, revision: rev + 1 });
    }),
  );
}
async function gunzip(b64: string) {
  const bytes = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
  return new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).text();
}
const online = (acc = auth.token) => salesIn(server.get(acc)!.current.file);

// ---------- a device: its own storage + its own copy of the module ----------
interface Device {
  khata: Khata;
  /** writes to this device's khata (the write counter the join checks) */
  writes: number;
  /** called during a join's download, e.g. to write an entry at that moment */
  duringJoin?: () => void;
  do<T>(fn: (cb: Cb) => Promise<T> | T): Promise<T>;
  write(id: string): void;
  save(): Promise<string>;
  pull(): Promise<string>;
  /** Log out, then sign in to `id` (a fresh sign-in, as on the login screen). */
  switchTo(id: string): Promise<void>;
}
async function device(account: string | null, khata: Khata = []): Promise<Device> {
  const mem = new Map<string, string>();
  const storage = { getItem: (k: string) => mem.get(k) ?? null, setItem: (k: string, v: string) => void mem.set(k, v), removeItem: (k: string) => void mem.delete(k) };
  const win = { localStorage: storage, dispatchEvent: () => true };
  vi.resetModules();
  const cb = await import('@/lib/cloudBackup');
  const join = {
    writeCount: () => d.writes,
    apply: async (text: string, since: number) => {
      d.duringJoin?.();
      d.duringJoin = undefined;
      if (d.writes !== since) throw Object.assign(new Error('changed'), { name: 'PhoneChangedError' });
      d.khata = salesIn(text);
      d.writes++;
    },
  };
  const d: Device = {
    khata: [...khata].sort(),
    writes: 0,
    async do(fn) {
      (globalThis as unknown as { window: unknown }).window = win;
      (globalThis as unknown as { localStorage: unknown }).localStorage = storage;
      if (account !== null) auth.token = account;
      return fn(cb);
    },
    write(id) {
      d.khata = [...d.khata, id].sort();
      d.writes++;
    },
    save: () => d.do(async (c) => {
      const r = await c.saveOnlineSafely(() => fileOf(d.khata), snap(d.khata), { onlyIfChanged: true, join });
      return r.result === 'ask' ? `ask:${r.reason}` : r.result;
    }),
    pull: () => d.do((c) => c.pullIfNewer(() => fileOf(d.khata), join.apply, join.writeCount)),
    switchTo: async (id) => {
      await d.do((c) => c.setCloudAccount(null));
      account = id;
      await d.do((c) => c.setCloudAccount(id, 'signin'));
    },
  };
  await d.do((c) => c.setCloudAccount(account, 'restored'));
  return d;
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  auth.token = 'JK-1';
});

describe('the rule', () => {
  it('same account: join; another account: ask', async () => {
    const { resolveAutoConflict } = await import('@/lib/cloudBackup');
    expect(resolveAutoConflict(false)).toEqual({ kind: 'join' });
    expect(resolveAutoConflict(true)).toEqual({ kind: 'ask', reason: 'other_account' });
  });
});

describe('PC + phone write without internet (ADR 0001)', () => {
  it('nothing is lost and nobody is asked: both end with every entry', async () => {
    startServer();
    const pc = await device('JK-1', ['s1', 's2']);
    expect(await pc.save()).toBe('saved');
    const ph = await device('JK-1');
    expect(await ph.pull()).toBe('none'); // never matched this account yet → not replaced
    ph.khata = ['s1', 's2'];
    await ph.do(async (c) => c.markInSync(1, await fileOf(ph.khata)));

    pc.write('pc3'); // both offline
    ph.write('ph3');
    ph.write('ph4');
    expect(await pc.save()).toBe('saved');
    expect(await ph.save()).toBe('joined');
    expect(online()).toEqual(['pc3', 'ph3', 'ph4', 's1', 's2']);
    expect(ph.khata).toEqual(['pc3', 'ph3', 'ph4', 's1', 's2']);
    expect(await pc.pull()).toBe('pull'); // the PC had nothing new since → it simply takes it
    expect(pc.khata).toEqual(online());
    expect(await pc.save()).toBe('same');
    expect(await ph.save()).toBe('same');
  });

  it('an entry written during the join is not lost: the join waits, the next save joins it too', async () => {
    startServer();
    const pc = await device('JK-1', ['s1']);
    await pc.save();
    const ph = await device('JK-1', ['s1']);
    await ph.do(async (c) => c.markInSync(1, await fileOf(ph.khata)));
    pc.write('pc2');
    await pc.save();
    ph.write('ph2');
    ph.duringJoin = () => ph.write('ph3'); // the shopkeeper sells while it downloads
    expect(await ph.save()).toBe('changed_meanwhile');
    expect(ph.khata).toEqual(['ph2', 'ph3', 's1']);
    expect(online()).toEqual(['pc2', 's1']);
    expect(await ph.save()).toBe('joined');
    expect(online()).toEqual(['pc2', 'ph2', 'ph3', 's1']);
  });

  it('a device that lost its mark (storage wiped / new phone) joins instead of overwriting', async () => {
    startServer();
    const old = await device('JK-1', ['s1', 's2', 's3']);
    await old.save();
    const fresh = await device('JK-1', ['n1']);
    expect(await fresh.save()).toBe('joined');
    expect(online()).toEqual(['n1', 's1', 's2', 's3']);
  });
});

describe('khata reset on purpose (clear / file restore / new shop)', () => {
  it('signed in: the next save REPLACES the online khata; cleared entries never come back', async () => {
    startServer();
    const ph = await device('JK-1', ['s1', 's2', 's3']);
    await ph.save();
    const pc = await device('JK-1');
    pc.khata = ['s1', 's2', 's3'];
    await pc.do(async (c) => c.markInSync(1, await fileOf(pc.khata)));
    ph.khata = [];
    await ph.do((c) => c.khataWasReset()); // "খাতা খালি করুন"
    ph.write('new1');
    expect(await ph.save()).toBe('saved');
    expect(online()).toEqual(['new1']);
    expect(await ph.save()).toBe('same'); // and then back to normal
    expect(await pc.pull()).toBe('pull'); // an unchanged PC simply takes the new khata
    expect(pc.khata).toEqual(['new1']);
  });

  it('reset while signed out (e.g. a new shop before login): no replace, the usual join', async () => {
    startServer();
    const old = await device('JK-1', ['s1']);
    await old.save();
    const p = await device(null, ['n1']);
    await p.do((c) => c.khataWasReset());
    await p.switchTo('JK-1');
    expect(await p.save()).toBe('joined');
    expect(online()).toEqual(['n1', 's1']);
  });
});

describe('another account on the same device (Q5)', () => {
  it("account X's khata never mixes with account Y's, even with the same revision number", async () => {
    startServer();
    const y = await device('JK-Y', ['y1']);
    await y.save();
    const p = await device('JK-X', ['x1', 'x2', 'x3']);
    expect(await p.save()).toBe('saved');
    await p.switchTo('JK-Y');
    await p.do((c) => {
      expect(c.cloudBase()).toBeNull(); // "not matched yet" for Y
      expect(c.khataFromOtherAccount()).toBe(true);
    });
    expect(await p.save()).toBe('ask:other_account');
    expect(online('JK-Y')).toEqual(['y1']);
    expect(await p.pull()).toBe('none');
    expect(p.khata).toEqual(['x1', 'x2', 'x3']);
  });

  it('the other account has no khata yet: nothing to overwrite, this one goes there', async () => {
    startServer();
    const p = await device('JK-X', ['x1']);
    await p.save();
    await p.switchTo('JK-Z');
    expect(await p.save()).toBe('saved');
    expect(online('JK-Z')).toEqual(['x1']);
    expect(online('JK-X')).toEqual(['x1']);
  });

  it('signing back in to the same account keeps its mark', async () => {
    startServer();
    const p = await device('JK-X', ['x1']);
    await p.save();
    await p.switchTo('JK-X');
    expect(await p.do((c) => c.cloudBase())).toBe(1);
    expect(await p.save()).toBe('same');
  });

  it('devices synced before this update: an opened session keeps its mark, a fresh sign-in asks', async () => {
    const mem = new Map<string, string>([['jk_cloud_base', '7']]);
    (globalThis as unknown as { window: unknown }).window = {
      localStorage: { getItem: (k: string) => mem.get(k) ?? null, setItem: (k: string, v: string) => void mem.set(k, v), removeItem: (k: string) => void mem.delete(k) },
      dispatchEvent: () => true,
    };
    vi.resetModules();
    let cb = await import('@/lib/cloudBackup');
    cb.setCloudAccount('JK-1', 'restored');
    expect(cb.cloudBase()).toBe(7);
    mem.delete('jk_cloud_account');
    vi.resetModules();
    cb = await import('@/lib/cloudBackup');
    cb.setCloudAccount('JK-2', 'signin');
    expect(cb.cloudBase()).toBeNull();
    expect(cb.khataFromOtherAccount()).toBe(true);
  });
});

describe('"এখনো অনলাইনে রাখা হয়নি" bar after syncing (owner, 2026-12-03)', () => {
  it('a check that finds nothing new, and a pull, both count as "in sync"', async () => {
    startServer();
    const p = await device('JK-1', ['s1']);
    await p.do(async (cb) => {
      expect(cb.lastInSyncAt()).toBeNull();
      cb.markInSync(3, await fileOf(p.khata));
      expect(cb.lastInSyncAt()).not.toBeNull();
    });
    expect(await p.save()).toBe('same');
    await p.do((cb) => {
      const stats = { entries: 5, dataAt: new Date(Date.parse(cb.lastInSyncAt()!) - 60_000).toISOString() };
      expect(cb.cloudReminderDue(stats, cb.lastInSyncAt(), Date.now() + 3 * 86_400_000)).toBe(false);
    });
  });
});

describe('wiring: runner, settings and logout follow the same rule', () => {
  const read = (f: string) => fs.readFileSync(path.join(process.cwd(), f), 'utf8');
  it('every save is a sync round (joins, efficient sync 2ঘ); nothing forces by itself', () => {
    for (const f of ['components/support/CloudBackupRunner.tsx', 'components/settings/CloudBackupBox.tsx', 'components/views/SettingsView.tsx']) {
      const src = read(f);
      expect(src, f).toMatch(/\.syncOnline\(/);
      expect(src, f).not.toMatch(/saveOnline(Safely|IfChanged)?\(/);
      expect(src, f).not.toContain('force: true');
    }
    // "এই ফোনের খাতা রাখুন" (another account) = a reset on purpose, not a forced whole-copy save
    const choice = read('components/settings/CloudChoice.tsx');
    expect(choice).toMatch(/khataWasReset\(\);\s*const r = await actions\.syncOnline\(\)/);
    expect(choice).not.toContain('force: true');
  });
  it('the choice is only for another account; two buttons, each with yes/no; ✕ for this session', () => {
    const choice = read('components/settings/CloudChoice.tsx');
    expect(choice).toContain('অন্য একটা অ্যাকাউন্টের খাতা');
    expect(choice).not.toMatch(/অন্য একটা ফোনেও/);
    expect(choice.match(/<ConfirmDialog/g)).toHaveLength(2);
    const runner = read('components/support/CloudBackupRunner.tsx');
    expect(runner).toMatch(/onClick=\{\(\) => setHidden\(true\)\}/);
    expect(runner).not.toMatch(/localStorage|sessionStorage/);
  });
  it('a join is quiet (no message); logout without a choice is allowed with the Q9 note', () => {
    expect(read('context/JomarkhataContext.tsx')).toMatch(/if \(!opts\.quiet\) showToast/);
    expect(read('components/views/SettingsView.tsx')).toContain('এই ফোনের নতুন হিসাব অনলাইনে রাখা হয়নি, খাতা ফোনেই থাকবে।');
  });
  it('the context tells the online copy who is signed in', () => {
    const ctx = read('context/JomarkhataContext.tsx');
    expect(ctx).toMatch(/setCloudAccount\(cached\.accountId \|\| cached\.email, 'restored'\)/);
    expect(ctx).toMatch(/setCloudAccount\(state\.user\.accountId \|\| state\.user\.email, 'signin'\)/);
  });
});
