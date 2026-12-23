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
 *
 * Less traffic (owner, 2026-12-02): the auto runner uses `saveOnlineIfChanged`. The backup file's
 * checksum is the same for the same khata, so opening the app without new entries uploads nothing.
 * Auto uploads also keep at least AUTO_GAP_MS apart (except when the app is being closed).
 *
 * FE-1 step ka (owner, 2026-12-04, docs/plans/FE1_ONLINE_COPY_DECISIONS.md):
 * - a real second phone (the online copy moved on since this phone last matched it) → stop and ask
 *   "কোন খাতা রাখবেন?"; never force (the 03/12 overwrite + warn rule is gone);
 * - the base/sig belong to ONE account (`jk_cloud_account`). Signed in to another account → this
 *   phone counts as "not matched yet", and its khata never overwrites that account's online copy
 *   without asking.
 */
import { ApiError, apiFetch } from './api';
import { khataStats } from './khataStats';
import { buildBackupFile, parseBackup } from './backup';
import { mergeKhata } from './khataMerge';
import { khataWriteCount } from '@/db/writeCounter';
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
  /** efficient sync (step 2): the full copy's epoch, the last change piece it holds, the last piece online */
  epoch?: number;
  upto?: number;
  seq?: number;
}

/** Another phone saved a newer copy since this phone last saw one. Nothing was overwritten. */
export class CloudConflictError extends Error {
  constructor(
    public cloud: CloudMeta,
    message: string,
    /** The server's reason: `cloud_newer` (whole-copy save), `epoch` / `stale_snapshot` (efficient sync). */
    public code: string = 'cloud_newer',
    public body: Record<string, unknown> = {},
  ) {
    super(message);
    this.name = 'CloudConflictError';
  }
}

const AUTO_KEY = 'jk_cloud_auto';
const LAST_KEY = 'jk_cloud_last';
const BASE_KEY = 'jk_cloud_base';
const ERR_KEY = 'jk_cloud_error';
/** `<revision>:<checksum>` of the khata this phone last put online. */
const SIG_KEY = 'jk_cloud_sig';
/**
 * Account (AuthUser.accountId) that BASE/SIG belong to: whose online copy this phone's khata last
 * matched. LEGACY_ACCOUNT = synced before this key existed and the owner is not known for sure.
 */
const ACCOUNT_KEY = 'jk_cloud_account';
const LEGACY_ACCOUNT = '?';
/**
 * Account that was signed in when the owner RESET this khata on purpose ("খাতা খালি করুন", a file
 * restore, a new shop). Its next online save replaces that account's online khata instead of joining
 * it (joining would bring the cleared entries back). Signed out at the reset → '' → a normal join.
 */
const RESET_KEY = 'jk_cloud_reset';
/** This phone's clock when the last upload finished (for the gap between auto uploads). */
const LOCAL_AT_KEY = 'jk_cloud_local_at';
/**
 * This phone's clock when its khata was last KNOWN to equal the online copy: after an upload, after
 * an auto check found nothing new, after a pull / restore from online (owner, 2026-12-03: the
 * "এখনো অনলাইনে রাখা হয়নি" bar stayed after syncing, because only uploads were remembered).
 * Phone clock, like the entries' times, so a phone clock ahead of the server can't keep the bar up.
 */
const IN_SYNC_AT_KEY = 'jk_cloud_in_sync_at';
function markInSyncNow() {
  store.set(IN_SYNC_AT_KEY, new Date().toISOString());
}

/** Auto uploads at least this far apart. */
/**
 * Auto uploads at least this far apart (EFFICIENT_SYNC_PLAN step 1, 04/12: 5 → 20 min). Closing the
 * app or tapping "অনলাইনে রাখুন" / "এখন রাখুন" still sends at once.
 */
export const AUTO_GAP_MS = 20 * 60_000;
/** Show "not online yet" when new entries have waited this long. */
export const CLOUD_REMINDER_MS = 24 * 60 * 60_000;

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

/** The signed-in account (null = signed out). Set by the app context on sign-in / sign-out. */
let account: string | null = null;
/** The signed-in account's id, as the online copy knows it (null = signed out). */
export function cloudAccount(): string | null {
  return account;
}

/**
 * Tell the online copy which account is signed in. `how`:
 * - 'restored': the app opened with a saved session (same owner as before the update). Phones that
 *   synced before `jk_cloud_account` existed adopt their base for this account.
 * - 'signin': a fresh sign-in. An old base of unknown owner is NOT adopted (it could be another
 *   account's khata): the first online save asks instead of overwriting.
 */
export function setCloudAccount(id: string | null, how: 'restored' | 'signin' = 'restored') {
  account = id || null;
  if (account && store.get(BASE_KEY) !== null && store.get(ACCOUNT_KEY) === null) {
    store.set(ACCOUNT_KEY, how === 'restored' ? account : LEGACY_ACCOUNT);
  }
}

/**
 * This phone's khata last matched ANOTHER account's online copy (or an unknown one), or was started
 * under another account and never went online: joining it would mix two shops.
 */
export function khataFromOtherAccount(): boolean {
  const owner = store.get(ACCOUNT_KEY) ?? (store.get(RESET_KEY) || null);
  return !!account && owner !== null && owner !== account;
}

/** Synced by an old app version that didn't write down whose khata it is: probably this same person's. */
export function khataOwnerUnknown(): boolean {
  return store.get(ACCOUNT_KEY) === LEGACY_ACCOUNT;
}

/**
 * Cloud revision this phone's khata is based on, for the signed-in account (null = never saved /
 * restored from this account's online copy).
 */
export function cloudBase(): number | null {
  if (!account || store.get(ACCOUNT_KEY) !== account) return null;
  const v = store.get(BASE_KEY);
  return v === null || v === '' ? null : Number(v);
}
/** After restoring a cloud copy: its revision. After a file restore / clearing the khata: null. */
export function setCloudBase(revision: number | null) {
  if (revision === null || !account) {
    store.set(BASE_KEY, null);
    store.set(SIG_KEY, null);
    store.set(ACCOUNT_KEY, null);
  } else {
    store.set(BASE_KEY, String(revision));
    store.set(ACCOUNT_KEY, account);
  }
  if (typeof window !== 'undefined' && typeof window.dispatchEvent === 'function') window.dispatchEvent(new Event(CLOUD_BASE_EVENT));
}
/**
 * The owner reset this khata on purpose (clear / file restore / new shop): it no longer matches any
 * online copy, and its next online save REPLACES the signed-in account's online khata (no join).
 */
export function khataWasReset() {
  store.set(RESET_KEY, account ?? ''); // first: listeners of the event below read it
  setCloudBase(null);
}

/** This khata was reset while signed in to the current account and is not online yet. */
export function resetPending(): boolean {
  return !!account && store.get(RESET_KEY) === account;
}

/** Fired whenever this phone's cloud base changes (restore, save, forced save). */
export const CLOUD_BASE_EVENT = 'jk-cloud-base';

/**
 * Efficient sync (2ঘ): after a sync round. `sent` = something went online (counts for the gap
 * between auto sends and "শেষ: …"); `inSync` = nothing left to send (the "not online yet" bar goes).
 */
export function noteSyncRound(sent: boolean, inSync: boolean) {
  if (sent) {
    store.set(LAST_KEY, new Date().toISOString());
    store.set(LOCAL_AT_KEY, String(Date.now()));
  }
  if (inSync) markInSyncNow();
  store.set(ERR_KEY, null);
}

/** A failed sync round, shown in settings (like a failed upload). */
export function noteCloudError(err: unknown) {
  const message = err instanceof Error ? err.message : 'অনলাইনে রাখা যায়নি।';
  store.set(ERR_KEY, JSON.stringify({ at: new Date().toISOString(), message }));
}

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

/**
 * The app still knows the account, but Google / Firebase has ended the sign-in on this phone (password
 * changed, browser data partly cleared). The khata here is safe and writable; only sync waits.
 */
export class SignInAgainError extends Error {
  constructor() {
    super('অনলাইনে রাখতে আবার লগইন করুন।');
    this.name = 'SignInAgainError';
  }
}

export async function token(): Promise<string> {
  const t = await currentIdToken();
  if (!t) throw new SignInAgainError();
  return t;
}

export async function gzipBase64(text: string): Promise<string | null> {
  if (typeof CompressionStream === 'undefined') return null;
  const stream = new Blob([text]).stream().pipeThrough(new CompressionStream('gzip'));
  const bytes = new Uint8Array(await new Response(stream).arrayBuffer());
  let bin = '';
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(bin);
}

export async function gunzipBase64(b64: string): Promise<string> {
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
  return upload(await buildJson(), data, opts);
}

/** Checksum of a backup file's data (same khata → same checksum), or null if missing. */
export function backupChecksum(json: string): string | null {
  return /"checksum"\s*:\s*"([0-9a-f]{64})"/.exec(json)?.[1] ?? null;
}

/**
 * Auto runner: upload only if the khata differs from the copy this phone last put online.
 * Returns null when nothing changed (no network used).
 */
export async function saveOnlineIfChanged(buildJson: () => Promise<string>, data: AppDataSnapshot): Promise<string | null> {
  const json = await buildJson();
  const sum = backupChecksum(json);
  const base = cloudBase();
  if (sum && base !== null && store.get(SIG_KEY) === `${base}:${sum}`) {
    markInSyncNow(); // already online: nothing to send
    return null;
  }
  return upload(json, data, {});
}

/**
 * After this phone's khata was replaced by an online copy (auto pull or "অনলাইন থেকে আনুন"):
 * remember that it now equals that revision, so the next auto run neither re-uploads it nor
 * mistakes it for a local change.
 */
export function markInSync(revision: number, json: string) {
  setCloudBase(revision);
  markInSyncNow();
  const sum = backupChecksum(json);
  store.set(SIG_KEY, sum ? `${revision}:${sum}` : null);
}

/**
 * An online save was refused (409: the online copy isn't the one this phone last matched).
 * ADR 0001 (owner, 2026-12-04, "one khata, nothing lost, never ask"), replacing FE-1 Q1/Q2/Q7:
 * - `join`: the same account's khata changed elsewhere too (PC, another phone, a lost online mark):
 *   join both record by record (`joinWithOnline`), quietly. Nothing is overwritten.
 * - `ask` `other_account`: this phone's khata belongs to ANOTHER account (Q5). Never joined: two
 *   different shops must not mix. The owner chooses "কোন খাতা রাখবেন?" (CloudChoice).
 */
export type ConflictReason = 'other_account';
export type ConflictAction = { kind: 'join' } | { kind: 'ask'; reason: ConflictReason };

export function resolveAutoConflict(otherAccount: boolean): ConflictAction {
  return otherAccount ? { kind: 'ask', reason: 'other_account' } : { kind: 'join' };
}

/** resolveAutoConflict with this phone's own state. Used by runner, logout and settings. */
export function conflictAction(): ConflictAction {
  return resolveAutoConflict(khataFromOtherAccount());
}

/** What the join needs from the app: put a khata text on this phone, refusing if written meanwhile. */
export interface JoinDeps {
  apply: (text: string, unchangedSince: number) => Promise<void>;
  writeCount: () => number;
}

export type JoinResult = 'joined' | 'pulled' | 'changed_meanwhile';

/**
 * JoinDeps from the app context: put the text on this phone quietly (restore keeps a safety copy)
 * and refuse when the khata was written to meanwhile. `busy()` = a form is open right now: don't
 * change the khata under the owner's hands (counts as "changed meanwhile", tried again later).
 */
export function joinDepsFrom(
  applyNewerCloudCopy: (text: string, opts: { unchangedSince?: number; quiet?: boolean }) => Promise<void>,
  busy: () => boolean = () => false,
): JoinDeps {
  return {
    writeCount: khataWriteCount,
    apply: (text, unchangedSince) =>
      busy()
        ? Promise.reject(Object.assign(new Error('form open'), { name: 'PhoneChangedError' }))
        : applyNewerCloudCopy(text, { unchangedSince, quiet: true }),
  };
}

/**
 * ADR 0001: download the online copy, join it with this phone's khata (`mergeKhata`), put the joined
 * khata on this phone (one transaction, safety copy kept, refused if the shopkeeper wrote meanwhile)
 * and online. Another device saving at the same moment → join again (up to 3 times).
 * - pulled: this phone had nothing new → it simply takes the online copy.
 * - changed_meanwhile: a new entry during the download → nothing changed; the next save tries again.
 */
export async function joinWithOnline(buildJson: () => Promise<string>, deps: JoinDeps): Promise<JoinResult> {
  for (let attempt = 0; ; attempt++) {
    const mark = deps.writeCount();
    const localJson = await buildJson();
    const { text: onlineText, meta } = await downloadCloudBackup();
    const [local, online] = await Promise.all([parseBackup(localJson), parseBackup(onlineText)]);
    const joined = mergeKhata(local.data, online.data);
    const revision = meta.revision ?? 0;
    try {
      if (!joined.localAdded) {
        await deps.apply(onlineText, mark);
        markInSync(revision, await buildJson());
        return 'pulled';
      }
      if (joined.onlineAdded) {
        const dbVersion = (JSON.parse(localJson) as { dbVersion?: number }).dbVersion ?? 1;
        await deps.apply(await buildBackupFile(joined.data, dbVersion), mark);
      }
    } catch (err) {
      if (isPhoneChanged(err)) return 'changed_meanwhile';
      throw err;
    }
    setCloudBase(revision); // this phone now holds everything of that online revision
    try {
      await saveOnline(buildJson, joined.data as unknown as AppDataSnapshot);
      return 'joined';
    } catch (err) {
      if (!(err instanceof CloudConflictError) || attempt >= 2) throw err;
    }
  }
}

/**
 * Save this phone's khata. When refused: join with the online copy (same account), or return the
 * question for the owner (another account's khata). Nothing is ever forced over anything.
 */
export async function saveOnlineSafely(
  buildJson: () => Promise<string>,
  data: AppDataSnapshot,
  opts: { onlyIfChanged?: boolean; join?: JoinDeps } = {},
): Promise<{ result: 'saved' | 'same' | JoinResult } | { result: 'ask'; cloud: CloudMeta; reason: ConflictReason }> {
  try {
    // reset on purpose while signed in to this account: replace its online khata, never join
    if (resetPending()) {
      await saveOnline(buildJson, data, { force: true });
      return { result: 'saved' };
    }
    const saved = opts.onlyIfChanged ? await saveOnlineIfChanged(buildJson, data) : await saveOnline(buildJson, data);
    return { result: saved === null ? 'same' : 'saved' };
  } catch (err) {
    if (!(err instanceof CloudConflictError)) throw err;
    const action = conflictAction();
    if (action.kind === 'ask' || !opts.join) return { result: 'ask', cloud: err.cloud, reason: 'other_account' };
    return { result: await joinWithOnline(buildJson, opts.join) };
  }
}

export type PullDecision = 'pull' | 'none' | 'both_changed';

/**
 * Multi-device step 1 (owner, 2026-12-03): "check for newer edits before using the phone".
 * - pull: the online copy is newer and this phone has NOTHING new since it last matched an online
 *   copy → replacing the phone's khata loses nothing.
 * - both_changed: newer online copy AND new entries here → never replaced here; the runner then
 *   saves, the server refuses (409) and the two are joined (`joinWithOnline`, ADR 0001).
 * - none: nothing newer online, never synced (base null), or no online copy.
 */
export function decidePull(cloud: CloudMeta, base: number | null, phoneUnchanged: boolean): PullDecision {
  if (!cloud.exists || typeof cloud.revision !== 'number' || base === null) return 'none';
  if (cloud.revision <= base) return 'none';
  return phoneUnchanged ? 'pull' : 'both_changed';
}

/** True when this phone's khata is exactly the one it last uploaded or pulled (same revision + checksum). */
export function phoneUnchangedSinceSync(json: string): boolean {
  const sum = backupChecksum(json);
  const base = cloudBase();
  return !!sum && base !== null && store.get(SIG_KEY) === `${base}:${sum}`;
}

/** Thrown by `apply` when the khata got a new entry while the copy was downloading (plan 1ঘ). */
export function isPhoneChanged(err: unknown): boolean {
  return err instanceof Error && err.name === 'PhoneChangedError';
}

/**
 * Check the online copy and, when it's safely newer, replace this phone's khata with it.
 * `apply(text, unchangedSince)` writes the downloaded backup text (restore keeps its automatic
 * safety copy) and must refuse (PhoneChangedError) if the khata was written to after
 * `writeCount()` was read: on a slow net the shopkeeper may write an entry during the download
 * (plan 1ঘ). Then nothing is replaced and the answer is `both_changed`.
 */
export async function pullIfNewer(
  buildJson: () => Promise<string>,
  apply: (text: string, unchangedSince: number) => Promise<void>,
  writeCount: () => number = () => 0,
): Promise<PullDecision> {
  const cloud = await getCloudMeta();
  const mark = writeCount(); // before reading the khata: a write after this cancels the pull
  const decision = decidePull(cloud, cloudBase(), phoneUnchangedSinceSync(await buildJson()));
  if (decision !== 'pull') return decision;
  const { text, meta } = await downloadCloudBackup();
  try {
    await apply(text, mark);
  } catch (err) {
    if (isPhoneChanged(err)) return 'both_changed';
    throw err;
  }
  markInSync(meta.revision ?? cloud.revision ?? 0, await buildJson());
  return 'pull';
}

/** How long the auto runner must still wait before its next upload (0 = now). */
export function autoUploadWaitMs(now: number = Date.now()): number {
  const last = Number(store.get(LOCAL_AT_KEY) ?? 0);
  if (!last || last > now) return 0;
  return Math.max(0, last + AUTO_GAP_MS - now);
}

/**
 * True when this phone has entries newer than its last online copy and they have waited more
 * than CLOUD_REMINDER_MS (e.g. no internet for a day). Shown as a small "রাখুন" bar.
 */
export function cloudReminderDue(
  stats: { entries: number; dataAt: string | null },
  lastSavedAt: string | null,
  now: number = Date.now()
): boolean {
  if (!stats.entries || !stats.dataAt) return false;
  const changed = Date.parse(stats.dataAt);
  if (!lastSavedAt) return now - changed > CLOUD_REMINDER_MS;
  const saved = Date.parse(lastSavedAt);
  return changed > saved && now - saved > CLOUD_REMINDER_MS;
}

/** Efficient sync (step 2): what a full copy holds and which epoch it extends. */
export interface FullCopySync {
  upto: number;
  epoch: number;
  reset?: boolean;
}
export interface FullCopySaved {
  savedAt: string;
  revision: number;
  epoch: number;
  upto: number;
}

/** Efficient sync: put the whole khata online as the new full copy (`upto` = last piece it holds). */
export async function uploadFullCopy(json: string, data: AppDataSnapshot, sync: FullCopySync): Promise<FullCopySaved> {
  return uploadRaw(json, data, { sync });
}

async function upload(json: string, data: AppDataSnapshot, opts: { force?: boolean }): Promise<string> {
  return (await uploadRaw(json, data, opts)).savedAt;
}

async function uploadRaw(json: string, data: AppDataSnapshot, opts: { force?: boolean; sync?: FullCopySync }): Promise<FullCopySaved> {
  try {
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
      ...(opts.sync ? { upto: opts.sync.upto, epoch: opts.sync.epoch, reset: !!opts.sync.reset } : {}),
    };
    const res = await apiFetch<{ savedAt: string; revision: number; epoch?: number; upto?: number }>('/me/backup', { token: await token(), method: 'PUT', body });
    store.set(LAST_KEY, res.savedAt);
    store.set(LOCAL_AT_KEY, String(Date.now()));
    markInSyncNow();
    store.set(ERR_KEY, null);
    store.set(RESET_KEY, null); // the online khata now is this one
    const sum = backupChecksum(json);
    store.set(SIG_KEY, sum ? `${res.revision}:${sum}` : null);
    setCloudBase(res.revision);
    return { savedAt: res.savedAt, revision: res.revision, epoch: res.epoch ?? 0, upto: res.upto ?? 0 };
  } catch (err) {
    if (err instanceof ApiError && err.status === 409) {
      const cloud = (err.body?.cloud as CloudMeta | undefined) ?? (await getCloudMeta().catch((): CloudMeta => ({ exists: true })));
      throw new CloudConflictError(cloud, err.message, err.code, err.body ?? {});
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
  return {
    text,
    meta: {
      exists: true, savedAt: r.savedAt, revision: r.revision ?? 0, entries: r.entries, dataAt: r.dataAt ?? null, shopName: r.shopName,
      epoch: r.epoch ?? 0, upto: r.upto ?? 0, seq: r.seq ?? 0,
    },
  };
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
/** For the reminder bar: when this phone was last known in sync with the online copy (phone clock). */
export function lastInSyncAt(): string | null {
  const a = store.get(IN_SYNC_AT_KEY);
  const b = store.get(LAST_KEY); // phones updated before this key existed
  if (!a || !b) return a ?? b ?? null;
  return Date.parse(a) >= Date.parse(b) ? a : b;
}
