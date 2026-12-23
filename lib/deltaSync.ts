'use client';

/**
 * Efficient sync, step 2গ (docs/plans/EFFICIENT_SYNC_PLAN.md, owner 04/12): send only the rows
 * that changed, as numbered "pieces", instead of the whole khata every time.
 *
 * Interface: `deltaSync(deps)`, one call = one round: pull → push → (once a Dhaka day) full copy.
 * The app gives `deps` (read the khata, pending rows, write rows); everything else is here.
 *
 * - Pending rows (`pendingRows`, Dexie v4) are written by ledgerTransaction only: the owner's own
 *   entries. A piece = those rows + every row linked to them (`sourceId` both ways, their party,
 *   their product), so a join never sees half of a sale (khataMerge rule 3).
 * - push: POST /me/changes. On success the rows sent are forgotten unless written again meanwhile.
 * - pull: GET /me/changes?after=seq → each piece is joined with `mergeKhata` (a piece = a partial
 *   khata); only rows that changed are written, in one transaction, refused if the owner wrote
 *   meanwhile (`unchangedSince`). Balances / stock are recounted by the join.
 * - full copy: once a Dhaka day, when nothing is pending and this device has every piece, the whole
 *   khata goes online with `upto` = last piece; the server then drops the pieces it holds.
 * - epoch 409: `reset` (another device cleared / restored a file) → take the new full copy and put
 *   only this device's pending rows on top (cleared entries do not come back). `legacy` (an old app
 *   replaced the copy) or anything else → a full join + new full copy.
 * - first run on a device (no sync state for this account) = a full join, then pieces from there.
 * - reset on THIS device (`resetPending`) → full copy with `reset: true` (new epoch, no join).
 * - a piece or full copy from a newer app (`khataFormat`) → NewerKhataError before anything is taken
 *   or sent: this app would drop the rows it doesn't know. Entries stay pending until it is updated.
 * - another account's khata on this device → 'ask' (Q5): never joined, nothing sent.
 */
import { ApiError, apiFetch } from './api';
import { BACKUP_TABLES, assertKnownFormat, buildBackupFile, parseBackup, type BackupData } from './backup';
import { mergeKhata } from './khataMerge';
import {
  CloudConflictError,
  cloudAccount,
  downloadCloudBackup,
  gunzipBase64,
  gzipBase64,
  isPhoneChanged,
  khataFromOtherAccount,
  noteSyncRound,
  resetPending,
  token,
  uploadFullCopy,
  type FullCopySaved,
} from './cloudBackup';
import { JOMARKHATA_DB_VERSION } from '@/db/jomarkhataDb';
import type { PendingRow } from '@/types/domain';
import type { AppDataSnapshot } from '@/services/jomarkhataService';

type Row = Record<string, unknown> & { id: string };

/** Tables a piece carries: the khata without the outbox (never sent anywhere, plan 2ক). */
export const PIECE_TABLES = BACKUP_TABLES.filter((t) => t !== 'syncQueue');
const SOURCE_TABLES = new Set(['sales', 'purchases', 'expenses', 'dueTransactions']);
const LINKED_TABLES = ['moneyMovements', 'dueTransactions', 'stockMovements'];
/** Pending rows per piece (a piece stays far below the server's 900 KB limit). */
export const PIECE_ROWS = 200;
/** Pieces per GET (the server's page). */
const PAGE = 200;

/** Rows a join changed on this device: put these, delete those. */
export interface RowChange {
  businessProfile?: Record<string, unknown>;
  put: Record<string, Row[]>;
  del: Record<string, string[]>;
}

/** A piece = a partial khata (only some rows; the profile only when it changed). */
export type Piece = { businessProfile?: Record<string, unknown> } & Record<string, unknown>;

/** What the app gives this module. */
export interface DeltaDeps {
  /** The whole khata on this device (backup data), or null when there is none yet. */
  readLocal(): Promise<BackupData | null>;
  readPending(): Promise<PendingRow[]>;
  /** Forget sent rows (unless written again since: their `at` moved on). */
  clearPending(sent: PendingRow[]): Promise<void>;
  /** Write changed rows in one transaction; PhoneChangedError if written after `unchangedSince`. */
  applyRows(change: RowChange, unchangedSince: number): Promise<void>;
  /** Replace the whole khata with a backup text; PhoneChangedError like applyRows. */
  applyFull(text: string, unchangedSince: number): Promise<void>;
  writeCount(): number;
  now?(): number;
}

// ---------------------------------------------------------------- device state (per account)
/** `{account, epoch, seq, upto, fullDay}`: whose online khata, which epoch, last piece this device has. */
const STATE_KEY = 'jk_sync';
export interface SyncState {
  account: string;
  epoch: number;
  /** last piece this device holds (its khata includes every piece up to here) */
  seq: number;
  /** last piece inside the full copy this device knows of */
  upto: number;
  /** Dhaka day of this device's last full copy (YYYY-MM-DD) */
  fullDay: string | null;
}

function readStore(): string | null {
  try {
    return window.localStorage.getItem(STATE_KEY);
  } catch {
    return null;
  }
}
function writeStore(v: string | null) {
  try {
    if (v === null) window.localStorage.removeItem(STATE_KEY);
    else window.localStorage.setItem(STATE_KEY, v);
  } catch {
    /* ignore */
  }
}

/** This device's sync state for the signed-in account (null = not on efficient sync yet). */
export function syncState(): SyncState | null {
  const acc = cloudAccount();
  const raw = readStore();
  if (!acc || !raw) return null;
  try {
    const s = JSON.parse(raw) as SyncState;
    return s.account === acc && Number.isInteger(s.epoch) && Number.isInteger(s.seq) ? s : null;
  } catch {
    return null;
  }
}
function saveState(s: Omit<SyncState, 'account'>) {
  const acc = cloudAccount();
  if (acc) writeStore(JSON.stringify({ account: acc, ...s }));
}
function clearState() {
  writeStore(null);
}
/**
 * The whole khata on this device was replaced from outside a sync round (a copy chosen in
 * Settings, "অনলাইনের খাতা আনুন"): the next round joins in full again instead of trusting `seq`.
 */
export function forgetSyncState() {
  clearState();
}

/** Dhaka (UTC+6) calendar day, like the server's daily rotation. */
export function dhakaDay(ms: number): string {
  return new Date(ms + 6 * 3_600_000).toISOString().slice(0, 10);
}

// ---------------------------------------------------------------- pure parts
const rowsOf = (d: Record<string, unknown>, t: string): Row[] => (Array.isArray(d[t]) ? (d[t] as Row[]) : []);

/**
 * The piece for these pending rows: the rows themselves + everything linked (a sale with its money
 * movement, due and stock movements; a linked row with its source; their party and product).
 */
export function buildPiece(local: BackupData, pending: PendingRow[]): { piece: Piece; rows: number } {
  const byId: Record<string, Map<string, Row>> = {};
  for (const t of PIECE_TABLES) byId[t] = new Map(rowsOf(local, t).map((r) => [r.id, r]));
  const bySource = new Map<string, [string, string][]>();
  for (const t of LINKED_TABLES) {
    for (const r of rowsOf(local, t)) {
      if (typeof r.sourceId !== 'string' || r.sourceId === r.id) continue;
      bySource.set(r.sourceId, [...(bySource.get(r.sourceId) ?? []), [t, r.id]]);
    }
  }
  const take: Record<string, Set<string>> = Object.fromEntries(PIECE_TABLES.map((t) => [t, new Set<string>()]));
  const piece: Piece = {};
  const work: [string, string][] = [];
  const add = (t: string, id: unknown) => {
    if (typeof id !== 'string' || !byId[t]?.has(id) || take[t].has(id)) return;
    take[t].add(id);
    work.push([t, id]);
  };
  for (const p of pending) {
    if (p.table === 'businessProfile') piece.businessProfile = local.businessProfile;
    else add(p.table, p.id);
  }
  while (work.length) {
    const [t, id] = work.pop()!;
    const r = byId[t].get(id)!;
    if (SOURCE_TABLES.has(t)) for (const [lt, lid] of bySource.get(id) ?? []) add(lt, lid);
    if (LINKED_TABLES.includes(t) && typeof r.sourceId === 'string') {
      for (const st of SOURCE_TABLES) add(st, r.sourceId);
    }
    add('parties', r.partyId);
    add('products', r.productId);
  }
  let rows = piece.businessProfile ? 1 : 0;
  for (const t of PIECE_TABLES) {
    if (!take[t].size) continue;
    piece[t] = [...take[t]].map((id) => byId[t].get(id)!);
    rows += take[t].size;
  }
  return { piece, rows };
}

/** A piece as a whole khata for `mergeKhata`: missing tables empty, missing profile = `profile`. */
export function pieceAsKhata(piece: Piece, profile: Record<string, unknown>): BackupData {
  const d: BackupData = { businessProfile: piece.businessProfile ?? profile };
  for (const t of BACKUP_TABLES) d[t] = t === 'syncQueue' ? [] : rowsOf(piece, t);
  return d;
}

/** Join one piece into a khata (ADR 0001 rules). The khata's outbox is kept. */
export function joinPiece(khata: BackupData, piece: Piece): BackupData {
  const joined = mergeKhata(khata, pieceAsKhata(piece, khata.businessProfile)).data;
  joined.syncQueue = rowsOf(khata, 'syncQueue');
  return joined;
}

/** The rows that differ between two versions of the khata (null = none). */
export function diffKhata(before: BackupData, after: BackupData): RowChange | null {
  const change: RowChange = { put: {}, del: {} };
  let any = false;
  if (JSON.stringify(before.businessProfile) !== JSON.stringify(after.businessProfile)) {
    change.businessProfile = after.businessProfile;
    any = true;
  }
  for (const t of PIECE_TABLES) {
    const old = new Map(rowsOf(before, t).map((r) => [r.id, JSON.stringify(r)]));
    const put = rowsOf(after, t).filter((r) => old.get(r.id) !== JSON.stringify(r));
    const keep = new Set(rowsOf(after, t).map((r) => r.id));
    const del = [...old.keys()].filter((id) => !keep.has(id));
    if (put.length) change.put[t] = put;
    if (del.length) change.del[t] = del;
    any ||= put.length > 0 || del.length > 0;
  }
  return any ? change : null;
}

export function parsePiece(text: string): Piece {
  const p = JSON.parse(text) as unknown;
  if (!p || typeof p !== 'object' || Array.isArray(p)) throw new Error('piece is not an object');
  assertKnownFormat(p as Record<string, unknown>);
  for (const t of PIECE_TABLES) {
    const rows = (p as Record<string, unknown>)[t];
    if (rows === undefined) continue;
    if (!Array.isArray(rows) || rows.some((r) => !r || typeof (r as Row).id !== 'string')) throw new Error(`piece table ${t} is broken`);
  }
  return p as Piece;
}

// ---------------------------------------------------------------- network
/** The online khata started again (409 `epoch`): `reason` = reset | legacy | null. */
export class EpochChangedError extends Error {
  constructor(public reason: string | null) {
    super('epoch changed');
    this.name = 'EpochChangedError';
  }
}
class NoCopyError extends Error {}

function rethrow(err: unknown): never {
  if (err instanceof ApiError && err.status === 409 && err.code === 'epoch') throw new EpochChangedError((err.body?.reason as string | null) ?? null);
  if (err instanceof ApiError && err.status === 409 && err.code === 'no_copy') throw new NoCopyError();
  if (err instanceof CloudConflictError && err.code === 'epoch') throw new EpochChangedError((err.body.reason as string | null) ?? null);
  throw err;
}

async function postPiece(epoch: number, piece: Piece, rows: number): Promise<number> {
  const json = JSON.stringify(piece);
  const gz = await gzipBase64(json);
  try {
    const r = await apiFetch<{ seq: number }>('/me/changes', {
      token: await token(),
      method: 'POST',
      body: { epoch, encoding: gz ? 'gzip-base64' : 'plain', payload: gz ?? json, rows },
    });
    return r.seq;
  } catch (err) {
    rethrow(err);
  }
}

type PiecesReply = { exists: false } | { snapshot: true; upto: number; seq: number } | { seq: number; changes: { seq: number; encoding: string; payload: string }[] };

async function getPieces(after: number, epoch: number): Promise<PiecesReply> {
  try {
    return await apiFetch<PiecesReply>(`/me/changes?after=${after}&epoch=${epoch}`, { token: await token() });
  } catch (err) {
    rethrow(err);
  }
}

async function putFull(data: BackupData, sync: { upto: number; epoch: number; reset?: boolean }): Promise<FullCopySaved> {
  const json = await buildBackupFile({ ...data, syncQueue: [] }, JOMARKHATA_DB_VERSION);
  return uploadFullCopy(json, data as unknown as AppDataSnapshot, sync);
}

async function downloadFull(): Promise<{ data: BackupData; epoch: number; upto: number } | null> {
  try {
    const { text, meta } = await downloadCloudBackup();
    return { data: (await parseBackup(text)).data, epoch: meta.epoch ?? 0, upto: meta.upto ?? 0 };
  } catch (err) {
    if (err instanceof ApiError && err.status === 404) return null;
    throw err;
  }
}

// ---------------------------------------------------------------- the steps
type StepResult = 'ok' | 'no_khata' | 'changed_meanwhile';

/**
 * Full join (first run on this device, or after an old app replaced the online copy): join the
 * whole online copy with this khata; if this device added anything, put the joined khata online as
 * the new full copy. Then this device holds everything up to the copy's `upto`.
 */
async function joinFull(deps: DeltaDeps, today: string): Promise<StepResult> {
  for (let attempt = 0; ; attempt++) {
    const mark = deps.writeCount();
    const pending = await deps.readPending();
    const local = await deps.readLocal();
    if (!local) return 'no_khata';
    const online = await downloadFull();
    if (!online) {
      // nothing online yet: this khata becomes the online copy
      const saved = await putFull(local, { upto: 0, epoch: 0 });
      saveState({ epoch: saved.epoch, seq: saved.upto, upto: saved.upto, fullDay: today });
      await deps.clearPending(pending);
      return 'ok';
    }
    const joined = mergeKhata(local, online.data);
    joined.data.syncQueue = rowsOf(local, 'syncQueue');
    const change = diffKhata(local, joined.data);
    if (change) {
      try {
        await deps.applyRows(change, mark);
      } catch (err) {
        if (isPhoneChanged(err)) return 'changed_meanwhile';
        throw err;
      }
    }
    if (joined.localAdded) {
      try {
        const saved = await putFull(joined.data, { upto: online.upto, epoch: online.epoch });
        saveState({ epoch: saved.epoch, seq: saved.upto, upto: saved.upto, fullDay: today });
      } catch (err) {
        // the online copy moved on during the join (another device): join again
        if (err instanceof CloudConflictError && attempt < 2) continue;
        throw err;
      }
    } else {
      saveState({ epoch: online.epoch, seq: online.upto, upto: online.upto, fullDay: null });
    }
    await deps.clearPending(pending);
    return 'ok';
  }
}

/**
 * Another device reset the khata (409 epoch, reason `reset`): take its new full copy and put only
 * this device's pending rows on top. Entries it cleared do not come back. The pending rows stay
 * pending and go online as a piece right after.
 */
async function takeReset(deps: DeltaDeps): Promise<StepResult> {
  const mark = deps.writeCount();
  const pending = await deps.readPending();
  const local = await deps.readLocal();
  if (!local) return 'no_khata';
  const online = await downloadFull();
  if (!online) throw new NoCopyError();
  const { piece } = buildPiece(local, pending);
  const next = mergeKhata(pieceAsKhata(piece, online.data.businessProfile), online.data).data;
  next.syncQueue = rowsOf(local, 'syncQueue');
  try {
    await deps.applyFull(await buildBackupFile(next, JOMARKHATA_DB_VERSION), mark);
  } catch (err) {
    if (isPhoneChanged(err)) return 'changed_meanwhile';
    throw err;
  }
  saveState({ epoch: online.epoch, seq: online.upto, upto: online.upto, fullDay: null });
  return 'ok';
}

/** Bring in every piece after this device's `seq`. Returns the last piece online (head). */
async function pullPieces(deps: DeltaDeps, today: string): Promise<{ result: StepResult; head: number; pulled: number }> {
  let pulled = 0;
  for (;;) {
    const st = syncState()!;
    const reply = await getPieces(st.seq, st.epoch);
    if ('exists' in reply) throw new NoCopyError();
    if ('snapshot' in reply) {
      // this device is older than the full copy (its pieces are gone): join the full copy
      const r = await joinFull(deps, today);
      if (r !== 'ok') return { result: r, head: 0, pulled };
      continue;
    }
    if (!reply.changes.length) return { result: 'ok', head: reply.seq, pulled };
    const mark = deps.writeCount();
    const local = await deps.readLocal();
    if (!local) return { result: 'no_khata', head: reply.seq, pulled };
    let khata = local;
    for (const c of reply.changes) {
      const text = c.encoding === 'gzip-base64' ? await gunzipBase64(c.payload) : c.payload;
      khata = joinPiece(khata, parsePiece(text));
    }
    const change = diffKhata(local, khata);
    if (change) {
      try {
        await deps.applyRows(change, mark);
      } catch (err) {
        if (isPhoneChanged(err)) return { result: 'changed_meanwhile', head: reply.seq, pulled };
        throw err;
      }
    }
    const last = reply.changes[reply.changes.length - 1].seq;
    saveState({ ...st, seq: last });
    pulled += reply.changes.length;
    if (reply.changes.length < PAGE) return { result: 'ok', head: Math.max(reply.seq, last), pulled };
  }
}

/** Send this device's pending rows as pieces. Returns rows sent and the highest piece number. */
async function pushPending(deps: DeltaDeps): Promise<{ pushed: number; head: number }> {
  const pending = await deps.readPending();
  let head = 0;
  if (!pending.length) return { pushed: 0, head };
  const local = await deps.readLocal();
  if (!local) return { pushed: 0, head };
  let pushed = 0;
  for (let i = 0; i < pending.length; i += PIECE_ROWS) {
    const chunk = pending.slice(i, i + PIECE_ROWS);
    const { piece, rows } = buildPiece(local, chunk);
    if (rows > 0) {
      const st = syncState()!;
      const seq = await postPiece(st.epoch, piece, rows);
      head = Math.max(head, seq);
      // this device already holds its own piece: skip it on the next pull when nothing came between
      if (seq === st.seq + 1) saveState({ ...st, seq });
      pushed += rows;
    }
    await deps.clearPending(chunk);
  }
  return { pushed, head };
}

export type DeltaResult = 'synced' | 'ask' | 'no_khata' | 'signed_out' | 'changed_meanwhile';

export interface DeltaSummary {
  result: DeltaResult;
  /** pieces brought in */
  pulled: number;
  /** rows sent */
  pushed: number;
  /** a full copy went online in this round */
  full: boolean;
}

/**
 * One sync round (see the top of this file). Throws on network / server errors (offline: try
 * again later). `changed_meanwhile` = the owner wrote while pulling; nothing lost, try again later.
 */
export async function deltaSync(deps: DeltaDeps): Promise<DeltaSummary> {
  const sum: DeltaSummary = { result: 'synced', pulled: 0, pushed: 0, full: false };
  const done = (result: DeltaResult) => ({ ...sum, result });
  if (!cloudAccount()) return done('signed_out');
  if (khataFromOtherAccount()) return done('ask');
  const today = dhakaDay((deps.now ?? Date.now)());

  if (resetPending()) {
    // the owner reset this khata on purpose: it replaces the online khata (new epoch), never joined
    const pending = await deps.readPending();
    const local = await deps.readLocal();
    if (!local) return done('no_khata');
    const st = syncState();
    const saved = await putFull(local, { upto: st?.seq ?? 0, epoch: st?.epoch ?? 0, reset: true });
    saveState({ epoch: saved.epoch, seq: saved.upto, upto: saved.upto, fullDay: today });
    await deps.clearPending(pending);
    sum.full = true;
  }

  for (let attempt = 0; ; attempt++) {
    try {
      if (!syncState()) {
        const r = await joinFull(deps, today);
        if (r !== 'ok') return done(r);
        sum.full = syncState()?.fullDay === today;
      }
      const pull = await pullPieces(deps, today);
      sum.pulled += pull.pulled;
      if (pull.result !== 'ok') return done(pull.result);
      const push = await pushPending(deps);
      sum.pushed += push.pushed;
      await dailyFullCopy(deps, Math.max(pull.head, push.head), today, sum);
      noteSyncRound(sum.pushed > 0 || sum.full, (await deps.readPending()).length === 0);
      return done('synced');
    } catch (err) {
      if (attempt >= 2) throw err;
      if (err instanceof EpochChangedError && err.reason === 'reset') {
        const r = await takeReset(deps);
        if (r !== 'ok') return done(r);
        continue;
      }
      if (err instanceof EpochChangedError || err instanceof NoCopyError) {
        clearState(); // an old app replaced the copy, or it is gone: join in full again
        continue;
      }
      throw err;
    }
  }
}

/**
 * Once a Dhaka day: when this device has every piece and nothing pending, put the whole khata
 * online with `upto` = its last piece (the server then drops those pieces). Refused (another device
 * did it first, or the epoch moved) → fine, the next round sorts it out.
 */
async function dailyFullCopy(deps: DeltaDeps, head: number, today: string, sum: DeltaSummary) {
  const st = syncState();
  if (!st || st.fullDay === today || st.seq <= st.upto || st.seq < head) return;
  if ((await deps.readPending()).length) return;
  const local = await deps.readLocal();
  if (!local) return;
  try {
    const saved = await putFull(local, { upto: st.seq, epoch: st.epoch });
    saveState({ epoch: saved.epoch, seq: Math.max(st.seq, saved.upto), upto: saved.upto, fullDay: today });
    sum.full = true;
  } catch (err) {
    if (!(err instanceof CloudConflictError)) throw err;
  }
}
