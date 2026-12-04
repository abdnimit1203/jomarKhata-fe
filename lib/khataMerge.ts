/**
 * Join two copies of the same khata record by record (ADR 0001, owner 2026-12-04: "one khata
 * everywhere, nothing lost, never ask"). Pure: no database, no network. Input/output = backup data
 * (`BackupData`, the `data` of a backup file).
 *
 * Rules
 * 1. Union by id. Records are never hard-deleted (voids/deletes are a status or a date), so a row
 *    missing on one side is simply new on the other.
 * 2. Same id on both sides and different → one version wins: void beats active (safer for money),
 *    then the higher `revision`, then the later `updatedAt`, then the online copy.
 * 3. A linked row (money movement / due / stock movement whose `sourceId` is a sale, purchase,
 *    expense or due that exists on BOTH sides) follows that source's winner: the winner's linked rows
 *    are taken as a set and the loser's are dropped, so an edit never leaves half of each side.
 * 4. Derived numbers are recomputed: due running balances, party balance and last transaction,
 *    product stock (= sum of its stock movements).
 * 5. Two different sales (purchases) with the same invoice (bill) number: the later-created one
 *    gets the next free number.
 * The business profile: later `updatedAt` wins. Audit log: union. Outbox (`syncQueue`): this
 * device's own (it is never sent anywhere; plan 2ক).
 */
import type { BackupData } from './backup';
import { computePartyRunningTimeline } from '@/services/financeCalculator';
import type { DueTransaction } from '@/types/domain';

type Row = Record<string, unknown> & { id: string };
type Side = 'local' | 'online';

/** Tables whose rows can own linked rows (via `sourceId`). */
const SOURCE_TABLES = ['sales', 'purchases', 'expenses', 'dueTransactions'] as const;
/** Tables whose rows may be linked to a source row. */
const LINKED_TABLES = new Set(['moneyMovements', 'dueTransactions', 'stockMovements']);
const MERGED_TABLES = ['parties', 'products', 'sales', 'purchases', 'moneyMovements', 'dueTransactions', 'expenses', 'stockMovements', 'auditLogs'] as const;

export interface MergeResult {
  data: BackupData;
  /** This device had something the online copy lacked (so the result must be put online). */
  localAdded: boolean;
  /** The online copy had something this device lacked. */
  onlineAdded: boolean;
}

const rows = (d: BackupData, t: string): Row[] => (Array.isArray(d[t]) ? (d[t] as Row[]) : []);
const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);
const num = (v: unknown) => (typeof v === 'number' ? v : 0);
const time = (v: unknown) => (typeof v === 'string' ? Date.parse(v) || 0 : 0);
const isVoid = (r: Row) => r.status === 'voided';

/** Rule 2: which version of one record wins (they differ). */
export function pickWinner(local: Row, online: Row): Side {
  if (isVoid(local) !== isVoid(online)) return isVoid(local) ? 'local' : 'online';
  if (num(local.revision) !== num(online.revision)) return num(local.revision) > num(online.revision) ? 'local' : 'online';
  if (time(local.updatedAt) !== time(online.updatedAt)) return time(local.updatedAt) > time(online.updatedAt) ? 'local' : 'online';
  return 'online';
}

export function mergeKhata(local: BackupData, online: BackupData): MergeResult {
  let localAdded = false;
  let onlineAdded = false;
  const byId = (d: BackupData, t: string) => new Map(rows(d, t).map((r) => [r.id, r]));
  const L: Record<string, Map<string, Row>> = {};
  const O: Record<string, Map<string, Row>> = {};
  for (const t of MERGED_TABLES) {
    L[t] = byId(local, t);
    O[t] = byId(online, t);
  }

  // Winner of every source record present on both sides (rule 2), for rule 3.
  const sourceWinner = new Map<string, Side>();
  for (const t of SOURCE_TABLES) {
    for (const [id, l] of L[t]) {
      const o = O[t].get(id);
      if (o) sourceWinner.set(id, same(l, o) ? 'online' : pickWinner(l, o));
    }
  }
  // A due linked to a sale/purchase follows that sale/purchase, even as a source of its own rows.
  const followSource = (r: Row): Side | undefined => {
    const src = typeof r.sourceId === 'string' ? r.sourceId : null;
    if (!src || src === r.id) return undefined;
    return sourceWinner.get(src);
  };
  for (const [id, l] of L.dueTransactions) {
    const w = followSource(l);
    if (w && sourceWinner.has(id)) sourceWinner.set(id, w);
  }

  const out: BackupData = { ...online, businessProfile: online.businessProfile };
  for (const t of MERGED_TABLES) {
    const merged: Row[] = [];
    const ids = new Set([...O[t].keys(), ...L[t].keys()]);
    for (const id of ids) {
      const l = L[t].get(id);
      const o = O[t].get(id);
      const linkedTo = LINKED_TABLES.has(t) ? followSource((l ?? o)!) : undefined;
      if (linkedTo) {
        // rule 3: only the winner's linked rows, in the winner's version
        const r = linkedTo === 'local' ? l : o;
        if (r) merged.push(r);
        if (r && !o) localAdded = true;
        if (r && !l) onlineAdded = true;
        continue;
      }
      if (l && o) {
        if (same(l, o)) merged.push(o);
        else {
          const w = sourceWinner.get(id) ?? pickWinner(l, o);
          merged.push(w === 'local' ? l : o);
          if (w === 'local') localAdded = true;
          else onlineAdded = true;
        }
      } else if (l) {
        merged.push(l);
        localAdded = true;
      } else if (o) {
        merged.push(o);
        onlineAdded = true;
      }
    }
    out[t] = merged;
  }

  const lp = local.businessProfile as Row;
  const op = online.businessProfile as Row;
  if (!same(lp, op)) {
    const w = time(lp.updatedAt) > time(op.updatedAt) ? 'local' : 'online';
    out.businessProfile = w === 'local' ? lp : op;
    if (w === 'local') localAdded = true;
    else onlineAdded = true;
  }
  out.syncQueue = rows(local, 'syncQueue');

  renumber(out, 'sales', 'invoiceNo', 'INV');
  renumber(out, 'purchases', 'billNo', 'BILL');
  recompute(out);
  return { data: out, localAdded, onlineAdded };
}

/** Rule 5: the later-created of two records with the same number gets the next free number. */
function renumber(d: BackupData, table: string, field: string, prefix: string) {
  const list = [...rows(d, table)].sort((a, b) => time(a.createdAt) - time(b.createdAt) || String(a.id).localeCompare(String(b.id)));
  const numberOf = (v: unknown) => Number(/-(\d+)$/.exec(String(v ?? ''))?.[1] ?? 0);
  let max = list.reduce((m, r) => Math.max(m, numberOf(r[field])), 1000);
  const seen = new Set<string>();
  const renamed = new Map<string, Row>();
  for (const r of list) {
    const no = String(r[field] ?? '');
    if (!seen.has(no)) {
      seen.add(no);
      continue;
    }
    const fresh = `${prefix}-${++max}`;
    seen.add(fresh);
    // updatedAt is NOT bumped: every device renumbers the same way (sorted by createdAt, id), and a
    // fresh time would wrongly beat a real edit made elsewhere a moment earlier.
    renamed.set(r.id, { ...r, [field]: fresh });
  }
  if (renamed.size) d[table] = rows(d, table).map((r) => renamed.get(r.id) ?? r);
}

/** Rule 4. Rows whose numbers did not change are left untouched (so a merge is stable). */
function recompute(d: BackupData) {
  const dues = rows(d, 'dueTransactions') as unknown as DueTransaction[];
  const byParty = new Map<string, DueTransaction[]>();
  for (const t of dues) byParty.set(t.partyId, [...(byParty.get(t.partyId) ?? []), t]);
  const running = new Map<string, number>();
  const partyTotals = new Map<string, { balance: number; last: string | null }>();
  for (const [partyId, list] of byParty) {
    const { updatedTxns, finalBalance, lastTransactionAt } = computePartyRunningTimeline(list);
    for (const t of updatedTxns) running.set(t.id, t.runningBalance);
    partyTotals.set(partyId, { balance: finalBalance, last: lastTransactionAt });
  }
  d.dueTransactions = rows(d, 'dueTransactions').map((t) =>
    running.has(t.id) && running.get(t.id) !== t.runningBalance ? { ...t, runningBalance: running.get(t.id) } : t,
  );
  d.parties = rows(d, 'parties').map((p) => {
    const tot = partyTotals.get(p.id) ?? { balance: 0, last: null };
    if (p.balance === tot.balance && (p.lastTransactionAt ?? null) === tot.last) return p;
    return { ...p, balance: tot.balance, lastTransactionAt: tot.last };
  });
  const stock = new Map<string, number>();
  for (const m of rows(d, 'stockMovements')) stock.set(String(m.productId), (stock.get(String(m.productId)) ?? 0) + num(m.deltaQty));
  d.products = rows(d, 'products').map((p) => {
    const qty = stock.get(p.id) ?? 0;
    return p.stockQty === qty ? p : { ...p, stockQty: qty };
  });
}
