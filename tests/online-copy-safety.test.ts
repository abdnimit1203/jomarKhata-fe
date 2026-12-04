/**
 * FE-1 step ka (owner, 2026-12-04, docs/plans/FE1_ONLINE_COPY_DECISIONS.md): behaviour tests.
 * Two phones (each with its own storage) and a fake server that follows the backend's save rule
 * (src/routes/backup.ts): 409 unless baseRevision equals the online revision or force; the
 * replaced copy is kept as `previous`; one online copy per account.
 *
 * - Q1 a real second phone → stop and ask, never force; no entry lost on either side.
 * - Q2 base null → this phone overwrites only with at least as many entries; otherwise ask.
 * - Q5 base/sig belong to one account; another account's khata never overwrites without asking.
 */
import fs from 'node:fs';
import path from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { AppDataSnapshot } from '@/services/jomarkhataService';

const auth = vi.hoisted(() => ({ token: 'JK-1' }));
vi.mock('@/lib/auth-firebase', () => ({ currentIdToken: async () => auth.token }));

type Cb = typeof import('@/lib/cloudBackup');

// ---------- a khata = a list of entry ids; its backup file carries a checksum of them ----------
type Khata = string[];
const snap = (k: Khata) =>
  ({
    businessProfile: { shopName: 'রহিম স্টোর' },
    sales: k.map((id, i) => ({ id, createdAt: new Date(Date.UTC(2026, 11, 1, 9, i)).toISOString() })),
    purchases: [],
    dueTransactions: [],
    expenses: [],
    parties: [],
    products: [],
  }) as unknown as AppDataSnapshot;
const hex = (s: string) => {
  let h = 0;
  for (const c of s) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return h.toString(16).padStart(8, '0').repeat(8);
};
const fileOf = (k: Khata) => JSON.stringify({ format: 'jomarkhata-backup', checksum: hex(k.join(',')), data: { entries: k } });
const entriesIn = (file: string): Khata => (JSON.parse(file) as { data: { entries: Khata } }).data.entries;

// ---------- fake server: one online copy per account (the token) ----------
type Copy = { file: string; revision: number; entries: number; savedAt: string };
const server = new Map<string, { current: Copy; previous: Copy | null }>();
function startServer() {
  server.clear();
  vi.stubEnv('NEXT_PUBLIC_API_URL', 'https://api.test');
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string, init?: RequestInit) => {
      const acc = String((init?.headers as Record<string, string> | undefined)?.Authorization ?? (init?.headers as Headers | undefined)?.get?.('Authorization') ?? '').replace('Bearer ', '') || auth.token;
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
const online = (acc = auth.token) => entriesIn(server.get(acc)!.current.file);

// ---------- a phone: its own storage + its own copy of the module ----------
interface Phone {
  khata: Khata;
  do<T>(fn: (cb: Cb) => Promise<T> | T): Promise<T>;
  save(): Promise<string>;
  pull(): Promise<string>;
  /** Log out, then sign in to `id` (a fresh sign-in, as on the login screen). */
  switchTo(id: string): Promise<void>;
}
async function phone(account: string | null, khata: Khata = []): Promise<Phone> {
  const mem = new Map<string, string>();
  const storage = { getItem: (k: string) => mem.get(k) ?? null, setItem: (k: string, v: string) => void mem.set(k, v), removeItem: (k: string) => void mem.delete(k) };
  const win = { localStorage: storage, dispatchEvent: () => true };
  vi.resetModules();
  const cb = await import('@/lib/cloudBackup');
  const p: Phone = {
    khata,
    async do(fn) {
      (globalThis as unknown as { window: unknown }).window = win;
      (globalThis as unknown as { localStorage: unknown }).localStorage = storage;
      if (account !== null) auth.token = account;
      return fn(cb);
    },
    save: () => p.do(async (c) => {
      const r = await c.saveOnlineSafely(async () => fileOf(p.khata), snap(p.khata), { onlyIfChanged: true });
      return r.result === 'ask' ? `ask:${r.reason}` : r.result;
    }),
    pull: () => p.do((c) => c.pullIfNewer(async () => fileOf(p.khata), async (text) => void (p.khata = entriesIn(text)))),
    switchTo: async (id) => {
      await p.do((c) => c.setCloudAccount(null));
      account = id;
      await p.do((c) => c.setCloudAccount(id, 'signin'));
    },
  };
  await p.do((c) => c.setCloudAccount(account, 'restored'));
  return p;
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  auth.token = 'JK-1';
});

describe('resolveAutoConflict (the rule)', () => {
  it('base null (online mark lost): overwrite only with at least as many entries (Q2)', async () => {
    const { resolveAutoConflict } = await import('@/lib/cloudBackup');
    expect(resolveAutoConflict({ exists: true, revision: 4, entries: 10 }, null, 12)).toEqual({ kind: 'overwrite' });
    expect(resolveAutoConflict({ exists: true, revision: 4, entries: 10 }, null, 10)).toEqual({ kind: 'overwrite' });
    expect(resolveAutoConflict({ exists: true, revision: 4, entries: 300 }, null, 2)).toEqual({ kind: 'ask', reason: 'online_bigger' });
    expect(resolveAutoConflict({ exists: true, revision: 1 }, null, 0)).toEqual({ kind: 'overwrite' }); // very old copy without a count
  });
  it('base set and the online copy moved on: always ask, even with more entries here (Q1)', async () => {
    const { resolveAutoConflict } = await import('@/lib/cloudBackup');
    expect(resolveAutoConflict({ exists: true, revision: 5, entries: 12 }, 4, 500)).toEqual({ kind: 'ask', reason: 'other_phone' });
  });
  it("this phone's khata belongs to another account: always ask (Q5)", async () => {
    const { resolveAutoConflict } = await import('@/lib/cloudBackup');
    expect(resolveAutoConflict({ exists: true, revision: 1, entries: 0 }, null, 50, true)).toEqual({ kind: 'ask', reason: 'other_account' });
  });
});

describe('A/B: two phones write without internet (Q1)', () => {
  it('no entry is lost: the second phone stops and asks; the online copy stays the first phone’s', async () => {
    startServer();
    const a = await phone('JK-1', ['s1', 's2']);
    expect(await a.save()).toBe('saved');
    const b = await phone('JK-1', []);
    expect(await b.pull()).toBe('none'); // B never matched this account (base null) → never replaced
    b.khata = ['s1', 's2']; // B restored the online copy
    await b.do((c) => c.markInSync(1, fileOf(b.khata)));

    // both offline: A sells a3, B sells b3
    a.khata = [...a.khata, 'a3'];
    b.khata = [...b.khata, 'b3'];
    expect(await a.save()).toBe('saved');
    expect(await b.save()).toBe('ask:other_phone');
    expect(online()).toEqual(['s1', 's2', 'a3']); // A's sale is online
    expect(b.khata).toEqual(['s1', 's2', 'b3']); // B's sale is still on B
    expect(await b.pull()).toBe('both_changed'); // and B is never replaced automatically
    expect(b.khata).toEqual(['s1', 's2', 'b3']);
    // asked again on the next try (until the owner chooses); still nothing forced
    expect(await b.save()).toBe('ask:other_phone');
    expect(server.get('JK-1')!.current.revision).toBe(2);
  });

  it('owner picks "এই ফোনের খাতা রাখুন" on B: B goes online, A’s copy stays on the server as the previous one', async () => {
    startServer();
    const a = await phone('JK-1', ['s1']);
    await a.save();
    const b = await phone('JK-1', ['s1']);
    await b.do((c) => c.markInSync(1, fileOf(b.khata)));
    a.khata = ['s1', 'a2'];
    b.khata = ['s1', 'b2'];
    await a.save();
    expect(await b.save()).toBe('ask:other_phone');
    await b.do((c) => c.saveOnline(async () => fileOf(b.khata), snap(b.khata), { force: true }));
    expect(online()).toEqual(['s1', 'b2']);
    expect(entriesIn(server.get('JK-1')!.previous!.file)).toEqual(['s1', 'a2']);
    expect(await b.save()).toBe('same'); // B now matches: auto saving goes on normally
  });

  it('A’s phone, unchanged, brings in the newer copy by itself (Q3 still works)', async () => {
    startServer();
    const a = await phone('JK-1', ['s1']);
    await a.save();
    const b = await phone('JK-1', ['s1']);
    await b.do((c) => c.markInSync(1, fileOf(b.khata)));
    b.khata = ['s1', 'b2'];
    expect(await b.save()).toBe('saved');
    expect(await a.pull()).toBe('pull');
    expect(a.khata).toEqual(['s1', 'b2']);
    expect(await a.save()).toBe('same');
  });
});

describe('base null (Q2)', () => {
  it('this phone has as many entries or more: it goes online quietly', async () => {
    startServer();
    const old = await phone('JK-1', ['s1', 's2']);
    await old.save();
    const wiped = await phone('JK-1', ['s1', 's2', 's3']); // storage wiped, khata kept (e.g. file restore)
    expect(await wiped.save()).toBe('saved');
    expect(online()).toEqual(['s1', 's2', 's3']);
  });
  it('the online khata has more entries: never wiped, the phone asks', async () => {
    startServer();
    const old = await phone('JK-1', ['s1', 's2', 's3']);
    await old.save();
    const fresh = await phone('JK-1', ['n1']);
    expect(await fresh.save()).toBe('ask:online_bigger');
    expect(online()).toEqual(['s1', 's2', 's3']);
  });
});

describe('another account on the same phone (Q5)', () => {
  it("account X's khata never overwrites account Y's online copy, even with more entries and the same revision number", async () => {
    startServer();
    const y = await phone('JK-Y', ['y1']);
    await y.save(); // Y's online copy: revision 1
    const p = await phone('JK-X', ['x1', 'x2', 'x3']);
    expect(await p.save()).toBe('saved'); // X's online copy: revision 1 too
    await p.switchTo('JK-Y');
    await p.do((c) => {
      expect(c.cloudBase()).toBeNull(); // "not matched yet" for Y
      expect(c.khataFromOtherAccount()).toBe(true);
    });
    expect(await p.save()).toBe('ask:other_account');
    expect(online('JK-Y')).toEqual(['y1']);
    expect(await p.pull()).toBe('none'); // and Y's copy is not pulled over X's khata either
    expect(p.khata).toEqual(['x1', 'x2', 'x3']);
  });

  it('the other account has no online copy yet: nothing to overwrite, the khata goes online', async () => {
    startServer();
    const p = await phone('JK-X', ['x1']);
    await p.save();
    await p.switchTo('JK-Z');
    expect(await p.save()).toBe('saved');
    expect(online('JK-Z')).toEqual(['x1']);
    expect(online('JK-X')).toEqual(['x1']);
  });

  it('signing back in to the same account keeps its mark', async () => {
    startServer();
    const p = await phone('JK-X', ['x1']);
    await p.save();
    await p.switchTo('JK-X');
    expect(await p.do((c) => c.cloudBase())).toBe(1);
    expect(await p.save()).toBe('same');
  });

  it('phones synced before this update: an opened session keeps its mark, a fresh sign-in asks', async () => {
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
    const p = await phone('JK-1', ['s1']);
    await p.do((cb) => {
      expect(cb.lastInSyncAt()).toBeNull();
      cb.markInSync(3, fileOf(p.khata));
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
  it('no screen forces over another phone by itself; only the owner’s "এই ফোনের খাতা রাখুন" does', () => {
    for (const f of ['components/support/CloudBackupRunner.tsx', 'components/settings/CloudBackupBox.tsx', 'components/views/SettingsView.tsx']) {
      const src = read(f);
      expect(src, f).toContain('saveOnlineSafely(');
      expect(src, f).not.toContain('force: true');
      expect(src, f).not.toMatch(/একসাথে দুই ফোনে খাতা চালাবেন না/);
    }
    expect(read('components/settings/CloudChoice.tsx')).toMatch(/onConfirm=\{keepPhone\}/);
  });
  it('the bar: two buttons, each with yes/no; ✕ hides it for this session only (Q7, Q8)', () => {
    const choice = read('components/settings/CloudChoice.tsx');
    expect(choice).toContain('এই ফোনের খাতা রাখুন');
    expect(choice).toContain('অনলাইনের খাতা আনুন');
    expect(choice).toContain('অন্য একটা ফোনেও এই খাতায় লেখা হয়েছে।');
    expect(choice.match(/<ConfirmDialog/g)).toHaveLength(2);
    const runner = read('components/support/CloudBackupRunner.tsx');
    expect(runner).toMatch(/onClick=\{\(\) => setHidden\(true\)\}/);
    expect(runner).not.toMatch(/localStorage|sessionStorage/);
  });
  it('logout without a choice is allowed with the Q9 note', () => {
    expect(read('components/views/SettingsView.tsx')).toContain('এই ফোনের নতুন হিসাব অনলাইনে রাখা হয়নি, খাতা ফোনেই থাকবে।');
  });
  it('the context tells the online copy who is signed in', () => {
    const ctx = read('context/JomarkhataContext.tsx');
    expect(ctx).toMatch(/setCloudAccount\(cached\.accountId \|\| cached\.email, 'restored'\)/);
    expect(ctx).toMatch(/setCloudAccount\(state\.user\.accountId \|\| state\.user\.email, 'signin'\)/);
  });
});
