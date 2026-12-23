/**
 * Efficient sync step 2গ (docs/plans/EFFICIENT_SYNC_PLAN.md): only changed rows go online as numbered
 * pieces; devices bring in the pieces they lack; one full copy a day; epochs after a reset / old app.
 *
 * Devices keep their khata in memory (real backup data: sales with their money movements) with their
 * own storage and their own copy of the modules. The fake server follows the backend's rules
 * (jomarKhata-be src/routes/backup.ts, step 2খ).
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { BackupData } from '@/lib/backup';
import type { PendingRow } from '@/types/domain';

const auth = vi.hoisted(() => ({ token: 'JK-1' }));
vi.mock('@/lib/auth-firebase', () => ({ currentIdToken: async () => auth.token }));

type Cb = typeof import('@/lib/cloudBackup');
type Ds = typeof import('@/lib/deltaSync');
type Row = Record<string, unknown> & { id: string };

// ---------------------------------------------------------------- khata helpers
const T0 = Date.UTC(2026, 11, 4, 4);
let invoice = 1000;
const iso = (min: number) => new Date(T0 + min * 60_000).toISOString();
function emptyKhata(shopName = 'রহিম স্টোর'): BackupData {
  return {
    businessProfile: { id: 'default', shopName, updatedAt: iso(0) },
    parties: [], products: [], sales: [], purchases: [], moneyMovements: [], dueTransactions: [], expenses: [], stockMovements: [], auditLogs: [], syncQueue: [],
  };
}
const saleRow = (id: string, total: number, min: number): Row => ({
  id, invoiceNo: `INV-${++invoice}`, status: 'active', revision: 1, items: [], total, paidAmount: total, dueAmount: 0,
  moneyMovementId: `mm-${id}`, createdAt: iso(min), updatedAt: iso(min),
});
const mmRow = (saleId: string, amount: number, min: number): Row => ({
  id: `mm-${saleId}`, direction: 'in', amount, channel: 'cash', sourceType: 'sale_payment', sourceId: saleId, status: 'active', date: iso(min), createdAt: iso(min), updatedAt: iso(min),
});
const ids = (k: BackupData, t = 'sales') => (k[t] as Row[]).map((r) => r.id).sort();
const rowOf = (k: BackupData, t: string, id: string) => (k[t] as Row[]).find((r) => r.id === id);

// ---------------------------------------------------------------- fake server (BE step 2খ rules)
type Copy = { file: string; revision: number; upto: number; savedAt: string };
type Acc = { current: Copy | null; seq: number; epoch: number; reason: string | null; pieces: { seq: number; epoch: number; encoding: string; payload: string }[] };
const server = new Map<string, Acc>();
const traffic = { puts: 0, posts: 0, putBytes: 0, postBytes: 0 };
let clock = 0;
function startServer() {
  server.clear();
  Object.assign(traffic, { puts: 0, posts: 0, putBytes: 0, postBytes: 0 });
  vi.stubEnv('NEXT_PUBLIC_API_URL', 'https://api.test');
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string, init?: RequestInit) => {
      const acc = server.get(auth.token) ?? { current: null, seq: 0, epoch: 0, reason: null, pieces: [] };
      server.set(auth.token, acc);
      const json = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });
      const meta = () => ({ exists: true, revision: acc.current!.revision, savedAt: acc.current!.savedAt, upto: acc.current!.upto, epoch: acc.epoch, seq: acc.seq });
      const epochConflict = () => json(409, { error: 'epoch', message: 'খাতা নতুন করে মেলাতে হবে।', epoch: acc.epoch, reason: acc.reason });
      const u = new URL(String(url));
      const method = init?.method ?? 'GET';
      if (u.pathname === '/me/backup/meta') return json(200, acc.current ? meta() : { exists: false });
      if (u.pathname === '/me/backup' && method === 'GET') {
        if (!acc.current) return json(404, { error: 'no_backup', message: 'নেই' });
        return json(200, { encoding: 'plain', payload: acc.current.file, ...meta() });
      }
      if (u.pathname === '/me/changes' && method === 'GET') {
        const after = Number(u.searchParams.get('after'));
        if (!acc.current) return json(200, { exists: false });
        if (Number(u.searchParams.get('epoch')) !== acc.epoch) return epochConflict();
        if (after < acc.current.upto) return json(200, { snapshot: true, upto: acc.current.upto, seq: acc.seq });
        const changes = acc.pieces.filter((p) => p.epoch === acc.epoch && p.seq > after).sort((a, b) => a.seq - b.seq).slice(0, 200);
        return json(200, { seq: acc.seq, changes: changes.map(({ seq, encoding, payload }) => ({ seq, encoding, payload })) });
      }
      const raw = String(init!.body);
      const body = JSON.parse(raw) as Record<string, unknown>;
      if (u.pathname === '/me/changes' && method === 'POST') {
        traffic.posts++;
        traffic.postBytes += raw.length;
        if (!acc.current) return json(409, { error: 'no_copy', message: 'আগে পুরো খাতা' });
        if (body.epoch !== acc.epoch) return epochConflict();
        acc.seq++;
        acc.pieces.push({ seq: acc.seq, epoch: acc.epoch, encoding: String(body.encoding), payload: String(body.payload) });
        return json(200, { seq: acc.seq });
      }
      // PUT /me/backup
      traffic.puts++;
      traffic.putBytes += raw.length;
      const file = body.encoding === 'gzip-base64' ? await gunzip(String(body.payload)) : String(body.payload);
      let nextEpoch = acc.epoch;
      let upto: number;
      if (body.upto !== undefined) {
        if (body.reset) {
          if (acc.current) {
            nextEpoch++;
            acc.reason = 'reset';
          }
          upto = acc.seq;
        } else {
          if (acc.current && body.epoch !== acc.epoch) return epochConflict();
          if (Number(body.upto) > acc.seq) return json(400, { error: 'invalid', message: 'upto ahead' });
          if ((acc.current?.upto ?? 0) > Number(body.upto)) return json(409, { error: 'stale_snapshot', message: 'stale' });
          upto = Number(body.upto);
        }
      } else {
        if (acc.current && !body.force && body.baseRevision !== acc.current.revision) return json(409, { error: 'cloud_newer', message: 'নতুন', cloud: meta() });
        if (acc.current) {
          nextEpoch++;
          acc.reason = 'legacy';
        }
        upto = acc.seq;
      }
      const revision = (acc.current?.revision ?? 0) + 1;
      const savedAt = new Date(T0 + ++clock * 1000).toISOString();
      acc.current = { file, revision, upto, savedAt };
      acc.pieces = nextEpoch !== acc.epoch ? [] : acc.pieces.filter((p) => p.seq > upto);
      acc.epoch = nextEpoch;
      return json(200, { ok: true, savedAt, revision, epoch: nextEpoch, upto });
    }),
  );
}
async function gunzip(b64: string) {
  const bytes = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
  return new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).text();
}
const onlineCopy = async (acc = 'JK-1') => (JSON.parse(server.get(acc)!.current!.file) as { data: BackupData }).data;

// ---------------------------------------------------------------- a device
interface Device {
  khata: BackupData | null;
  pending: Map<string, PendingRow>;
  writes: number;
  /** runs inside the next write of pulled rows, e.g. to write an entry at that moment */
  duringApply?: () => void;
  do<T>(fn: (cb: Cb, ds: Ds) => Promise<T> | T): Promise<T>;
  /** a sale + its money movement, as ledgerTransaction writes them (both pending) */
  sell(id: string, total?: number): void;
  voidSale(id: string): void;
  sync(now?: number): Promise<string>;
}
let atN = 0;
async function device(account: string, khata: BackupData | null = emptyKhata()): Promise<Device> {
  const mem = new Map<string, string>();
  const storage = { getItem: (k: string) => mem.get(k) ?? null, setItem: (k: string, v: string) => void mem.set(k, v), removeItem: (k: string) => void mem.delete(k) };
  const win = { localStorage: storage, dispatchEvent: () => true };
  vi.resetModules();
  const cb = await import('@/lib/cloudBackup');
  const ds = await import('@/lib/deltaSync');
  const mark = (table: string, id: string) => d.pending.set(`${table}/${id}`, { key: `${table}/${id}`, table, id, at: String(++atN) });
  const changed = () => {
    if (d.duringApply) {
      const f = d.duringApply;
      d.duringApply = undefined;
      f();
    }
  };
  const deps = (now?: number): import('@/lib/deltaSync').DeltaDeps => ({
    readLocal: async () => (d.khata ? structuredClone(d.khata) : null),
    readPending: async () => [...d.pending.values()].map((p) => ({ ...p })),
    clearPending: async (sent) => {
      for (const p of sent) if (d.pending.get(p.key)?.at === p.at) d.pending.delete(p.key);
    },
    applyRows: async (change, since) => {
      changed();
      if (d.writes !== since) throw Object.assign(new Error('changed'), { name: 'PhoneChangedError' });
      const k = d.khata!;
      if (change.businessProfile) k.businessProfile = change.businessProfile;
      for (const [t, rows] of Object.entries(change.put)) {
        const byId = new Map((k[t] as Row[]).map((r) => [r.id, r]));
        for (const r of rows) byId.set(r.id, r);
        k[t] = [...byId.values()];
      }
      for (const [t, gone] of Object.entries(change.del)) k[t] = (k[t] as Row[]).filter((r) => !gone.includes(r.id));
      d.writes++;
    },
    applyFull: async (text, since) => {
      changed();
      if (d.writes !== since) throw Object.assign(new Error('changed'), { name: 'PhoneChangedError' });
      d.khata = (JSON.parse(text) as { data: BackupData }).data;
      d.writes++;
    },
    writeCount: () => d.writes,
    now: now === undefined ? undefined : () => now,
  });
  const d: Device = {
    khata,
    pending: new Map(),
    writes: 0,
    async do(fn) {
      (globalThis as unknown as { window: unknown }).window = win;
      auth.token = account;
      return fn(cb, ds);
    },
    sell(id, total = 100) {
      const min = ++atN;
      (d.khata!.sales as Row[]).push(saleRow(id, total, min));
      (d.khata!.moneyMovements as Row[]).push(mmRow(id, total, min));
      mark('sales', id);
      mark('moneyMovements', `mm-${id}`);
      d.writes++;
    },
    voidSale(id) {
      const min = ++atN;
      const k = d.khata!;
      k.sales = (k.sales as Row[]).map((r) => (r.id === id ? { ...r, status: 'voided', revision: 2, updatedAt: iso(min) } : r));
      k.moneyMovements = (k.moneyMovements as Row[]).map((r) => (r.sourceId === id ? { ...r, status: 'voided', updatedAt: iso(min) } : r));
      mark('sales', id);
      mark('moneyMovements', `mm-${id}`);
      d.writes++;
    },
    sync: (now) => d.do(async (_c, s) => (await s.deltaSync(deps(now))).result),
  };
  await d.do((c) => c.setCloudAccount(account, 'restored'));
  return d;
}
const DAY1 = Date.UTC(2026, 11, 4, 6);
const DAY2 = Date.UTC(2026, 11, 5, 6);

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  auth.token = 'JK-1';
});

// ---------------------------------------------------------------- pure parts
describe('pieces (pure)', () => {
  it('a piece carries the pending rows and every row linked to them', async () => {
    const { buildPiece } = await import('@/lib/deltaSync');
    const k = emptyKhata();
    k.parties = [{ id: 'p1', name: 'করিম', role: 'customer', balance: 0 }];
    k.products = [{ id: 'pr1', name: 'তেল', stockQty: 9 }];
    k.sales = [{ ...saleRow('s1', 500, 1), partyId: 'p1' }, saleRow('s2', 50, 2)];
    k.moneyMovements = [mmRow('s1', 200, 1), mmRow('s2', 50, 2)];
    k.dueTransactions = [{ id: 'd1', partyId: 'p1', direction: 'given', amount: 300, sourceId: 's1', date: iso(1) }];
    k.stockMovements = [{ id: 'st1', productId: 'pr1', deltaQty: -1, sourceId: 's1', date: iso(1) }];
    // only the money movement is pending: its sale and the sale's other linked rows come along
    const { piece, rows } = buildPiece(k, [{ key: 'moneyMovements/mm-s1', table: 'moneyMovements', id: 'mm-s1', at: '1' }]);
    expect(ids(piece as BackupData)).toEqual(['s1']);
    expect(ids(piece as BackupData, 'moneyMovements')).toEqual(['mm-s1']);
    expect(ids(piece as BackupData, 'dueTransactions')).toEqual(['d1']);
    expect(ids(piece as BackupData, 'stockMovements')).toEqual(['st1']);
    expect(ids(piece as BackupData, 'parties')).toEqual(['p1']);
    expect(ids(piece as BackupData, 'products')).toEqual(['pr1']);
    expect(piece.businessProfile).toBeUndefined();
    expect(rows).toBe(6);
  });

  it('joining a piece the khata already holds changes nothing', async () => {
    const { buildPiece, joinPiece, diffKhata } = await import('@/lib/deltaSync');
    const k = emptyKhata();
    k.sales = [saleRow('s1', 100, 1)];
    k.moneyMovements = [mmRow('s1', 100, 1)];
    const { piece } = buildPiece(k, [{ key: 'sales/s1', table: 'sales', id: 's1', at: '1' }]);
    expect(diffKhata(k, joinPiece(k, piece))).toBeNull();
  });
});

// ---------------------------------------------------------------- devices
describe('only changed rows go online', () => {
  it('first device: its khata becomes the online copy once; after that only pieces', async () => {
    startServer();
    const pc = await device('JK-1');
    pc.sell('s1');
    expect(await pc.sync(DAY1)).toBe('synced');
    expect(traffic.puts).toBe(1);
    expect(ids(await onlineCopy())).toEqual(['s1']);
    expect(pc.pending.size).toBe(0);

    pc.sell('s2');
    expect(await pc.sync(DAY1)).toBe('synced');
    expect(traffic).toMatchObject({ puts: 1, posts: 1 });
    expect(pc.pending.size).toBe(0);
    expect(await pc.sync(DAY1)).toBe('synced'); // nothing new: nothing sent
    expect(traffic).toMatchObject({ puts: 1, posts: 1 });
  });

  it('PC and phone write without internet: both end with every entry, nothing asked', async () => {
    startServer();
    const pc = await device('JK-1');
    pc.sell('s1');
    await pc.sync(DAY1);
    const ph = await device('JK-1', emptyKhata());
    expect(await ph.sync(DAY1)).toBe('synced'); // first run: full join → takes s1
    expect(ids(ph.khata!)).toEqual(['s1']);

    pc.sell('pc2');
    ph.sell('ph2');
    ph.sell('ph3');
    expect(await pc.sync(DAY1)).toBe('synced');
    expect(await ph.sync(DAY1)).toBe('synced');
    expect(await pc.sync(DAY1)).toBe('synced');
    expect(ids(pc.khata!)).toEqual(['pc2', 'ph2', 'ph3', 's1']);
    expect(ids(ph.khata!)).toEqual(['pc2', 'ph2', 'ph3', 's1']);
    expect(ids(pc.khata!, 'moneyMovements')).toEqual(['mm-pc2', 'mm-ph2', 'mm-ph3', 'mm-s1']);
  });

  it('a void on the phone reaches the PC with its money movement', async () => {
    startServer();
    const pc = await device('JK-1');
    pc.sell('s1');
    await pc.sync(DAY1);
    const ph = await device('JK-1', emptyKhata());
    await ph.sync(DAY1);
    ph.voidSale('s1');
    await ph.sync(DAY1);
    await pc.sync(DAY1);
    expect(rowOf(pc.khata!, 'sales', 's1')?.status).toBe('voided');
    expect(rowOf(pc.khata!, 'moneyMovements', 'mm-s1')?.status).toBe('voided');
    expect(pc.pending.size).toBe(0); // pulled rows never become pending
  });

  it('a piece is much smaller than the whole khata', async () => {
    startServer();
    const pc = await device('JK-1');
    for (let i = 0; i < 300; i++) pc.sell(`old${i}`);
    await pc.sync(DAY1);
    pc.sell('new1');
    await pc.sync(DAY1);
    expect(traffic.postBytes * 20).toBeLessThan(traffic.putBytes);
  });
});

describe('nothing written on this device is lost', () => {
  it('an entry written while pieces come in: nothing replaced now, both kept next round', async () => {
    startServer();
    const pc = await device('JK-1');
    pc.sell('s1');
    await pc.sync(DAY1);
    const ph = await device('JK-1', emptyKhata());
    await ph.sync(DAY1);
    pc.sell('pc2');
    await pc.sync(DAY1);
    ph.duringApply = () => ph.sell('ph2'); // the shopkeeper writes during the download
    expect(await ph.sync(DAY1)).toBe('changed_meanwhile');
    expect(ids(ph.khata!)).toEqual(['ph2', 's1']);
    expect(await ph.sync(DAY1)).toBe('synced');
    expect(ids(ph.khata!)).toEqual(['pc2', 'ph2', 's1']);
    await pc.sync(DAY1);
    expect(ids(pc.khata!)).toEqual(['pc2', 'ph2', 's1']);
  });

  it('a row written again while it was being sent stays pending', async () => {
    const { buildPiece } = await import('@/lib/deltaSync');
    startServer();
    const pc = await device('JK-1');
    await pc.sync(DAY1);
    pc.sell('s1');
    const sent = [...pc.pending.values()];
    pc.voidSale('s1'); // written again: new `at`
    // what clearPending does after a send
    for (const p of sent) if (pc.pending.get(p.key)?.at === p.at) pc.pending.delete(p.key);
    expect(pc.pending.size).toBe(2);
    expect(buildPiece(pc.khata!, [...pc.pending.values()]).rows).toBe(2);
  });
});

describe('a new start online (epoch)', () => {
  it('reset on the PC: the phone keeps only its unsent entries on top; cleared entries never return', async () => {
    startServer();
    const pc = await device('JK-1');
    pc.sell('old1');
    pc.sell('old2');
    await pc.sync(DAY1);
    const ph = await device('JK-1', emptyKhata());
    await ph.sync(DAY1);
    ph.sell('ph-new'); // not online yet

    // the owner clears the khata on the PC ("খাতা খালি করুন") and writes one entry
    pc.khata = emptyKhata();
    pc.pending.clear();
    await pc.do((c) => c.khataWasReset());
    pc.sell('after-reset');
    expect(await pc.sync(DAY1)).toBe('synced');
    expect(ids(await onlineCopy())).toEqual(['after-reset']);

    expect(await ph.sync(DAY1)).toBe('synced');
    expect(ids(ph.khata!)).toEqual(['after-reset', 'ph-new']);
    await pc.sync(DAY1);
    expect(ids(pc.khata!)).toEqual(['after-reset', 'ph-new']);
  });

  it('an old app replaced the online copy: the device joins in full, nothing lost', async () => {
    startServer();
    const pc = await device('JK-1');
    pc.sell('s1');
    await pc.sync(DAY1);
    pc.sell('pc2'); // pending
    // an old (whole-copy) app on another phone forces its own khata online
    const old = emptyKhata();
    (old.sales as Row[]).push(saleRow('legacy1', 70, 50));
    (old.moneyMovements as Row[]).push(mmRow('legacy1', 70, 50));
    const ph = await device('JK-1', null);
    await ph.do(async (c) => c.saveOnline(async () => (await import('@/lib/backup')).buildBackupFile(old, 3), old as never, { force: true }));
    expect(server.get('JK-1')!.reason).toBe('legacy');

    expect(await pc.sync(DAY1)).toBe('synced');
    expect(ids(pc.khata!)).toEqual(['legacy1', 'pc2', 's1']);
    expect(ids(await onlineCopy())).toEqual(['legacy1', 'pc2', 's1']);
    expect(pc.pending.size).toBe(0);
  });

  it('another account’s khata on this device: asked, nothing sent or joined', async () => {
    startServer();
    const pc = await device('JK-1');
    pc.sell('s1');
    await pc.sync(DAY1);
    await pc.do(async (c) => {
      c.setCloudBase(1); // this khata matched JK-1's online copy
      c.setCloudAccount(null);
      c.setCloudAccount('JK-2', 'signin');
    });
    const before = { ...traffic };
    auth.token = 'JK-2';
    expect(await pc.do((_c, s) => s.deltaSync({} as never).then((r) => r.result))).toBe('ask');
    expect(traffic).toEqual(before);
  });
});

describe('one full copy a day', () => {
  it('next day: the full copy holds the pieces; a new device needs only the copy + later pieces', async () => {
    startServer();
    const pc = await device('JK-1');
    pc.sell('s1');
    await pc.sync(DAY1);
    pc.sell('s2');
    pc.sell('s3');
    await pc.sync(DAY1);
    expect(server.get('JK-1')!.pieces.length).toBe(1);
    expect(await pc.sync(DAY2)).toBe('synced'); // nothing pending, has every piece → full copy
    const acc = server.get('JK-1')!;
    expect(acc.current!.upto).toBe(1);
    expect(acc.pieces.length).toBe(0);
    expect(ids(await onlineCopy())).toEqual(['s1', 's2', 's3']);
    const puts = traffic.puts;
    expect(await pc.sync(DAY2)).toBe('synced'); // once a day only
    expect(traffic.puts).toBe(puts);

    pc.sell('s4');
    await pc.sync(DAY2);
    const ph = await device('JK-1', emptyKhata());
    expect(await ph.sync(DAY2)).toBe('synced');
    expect(ids(ph.khata!)).toEqual(['s1', 's2', 's3', 's4']);
  });
});

describe('a newer app on another device (khataFormat, before the order khata)', () => {
  /** Another device's newer app sends something this app doesn't know. */
  const newer = { khataFormat: 99, orders: [{ id: 'o1' }] };

  it('a newer piece: nothing taken, nothing sent, no full copy; this device keeps its entries', async () => {
    startServer();
    const ph = await device('JK-1');
    ph.sell('s1');
    await ph.sync(DAY1);
    const acc = server.get('JK-1')!;
    acc.pieces.push({ seq: ++acc.seq, epoch: acc.epoch, encoding: 'plain', payload: JSON.stringify(newer) });
    ph.sell('s2');
    const before = { ...traffic };
    const copy = acc.current!.file;
    // also on the next day, when the daily full copy would replace the pieces
    for (const day of [DAY1, DAY2]) await expect(ph.sync(day)).rejects.toMatchObject({ name: 'NewerKhataError' });
    expect(traffic).toEqual(before);
    expect(acc.current!.file).toBe(copy);
    expect(acc.pieces.some((p) => p.payload.includes('"o1"'))).toBe(true);
    expect(ids(ph.khata!)).toEqual(['s1', 's2']);
    expect(ph.pending.size).toBe(2);
  });

  it('a newer full copy: a device joining it stops too', async () => {
    startServer();
    const pc = await device('JK-1');
    pc.sell('s1');
    await pc.sync(DAY1);
    const cur = server.get('JK-1')!.current!;
    cur.file = JSON.stringify({ ...JSON.parse(cur.file), khataFormat: 99 });
    const ph = await device('JK-1', emptyKhata());
    ph.sell('s2');
    const puts = traffic.puts;
    await expect(ph.sync(DAY1)).rejects.toMatchObject({ name: 'NewerKhataError' });
    expect(traffic.puts).toBe(puts);
    expect(ids(ph.khata!)).toEqual(['s2']);
  });

  it('today’s own format is accepted', async () => {
    const { assertKnownFormat, KHATA_FORMAT } = await import('@/lib/backup');
    expect(() => assertKnownFormat({ khataFormat: KHATA_FORMAT })).not.toThrow();
    expect(() => assertKnownFormat({})).not.toThrow();
  });
});
