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
/** `<revision>:<checksum>` of the khata this phone last put online. */
const SIG_KEY = 'jk_cloud_sig';
/**
 * Account (AuthUser.accountId) that BASE/SIG belong to: whose online copy this phone's khata last
 * matched. LEGACY_ACCOUNT = synced before this key existed and the owner is not known for sure.
 */
const ACCOUNT_KEY = 'jk_cloud_account';
const LEGACY_ACCOUNT = '?';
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
export const AUTO_GAP_MS = 5 * 60_000;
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

/** This phone's khata last matched ANOTHER account's online copy (or an unknown one). */
export function khataFromOtherAccount(): boolean {
  const owner = store.get(ACCOUNT_KEY);
  return !!account && owner !== null && owner !== account;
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
 * FE-1 step ka (owner, 2026-12-04):
 * - `overwrite`: only when this phone lost its online mark (base null: storage wiped, file restore,
 *   new khata) AND has at least as many entries as the online copy. That is the same owner's own
 *   older copy, so this phone's khata goes online quietly (Q2).
 * - `ask` (save stops, the owner chooses "কোন খাতা রাখবেন?"):
 *   - `other_phone`: this phone had matched the online copy and it moved on → a real second phone (Q1);
 *   - `other_account`: this phone's khata belongs to another account (Q5);
 *   - `online_bigger`: base null but the online khata has MORE entries → never wiped (Q2).
 */
export type ConflictReason = 'other_phone' | 'other_account' | 'online_bigger';
export type ConflictAction = { kind: 'overwrite' } | { kind: 'ask'; reason: ConflictReason };

export function resolveAutoConflict(
  cloud: CloudMeta,
  base: number | null,
  phoneEntries: number,
  otherAccount = false,
): ConflictAction {
  if (otherAccount) return { kind: 'ask', reason: 'other_account' };
  if (base !== null) return { kind: 'ask', reason: 'other_phone' };
  if (typeof cloud.entries === 'number' && cloud.entries > phoneEntries) return { kind: 'ask', reason: 'online_bigger' };
  return { kind: 'overwrite' };
}

/** resolveAutoConflict with this phone's own state (base + account). Used by runner, logout and settings. */
export function conflictAction(cloud: CloudMeta, phoneEntries: number): ConflictAction {
  return resolveAutoConflict(cloud, cloudBase(), phoneEntries, khataFromOtherAccount());
}

/**
 * Save this phone's khata; when refused, follow the rule above: overwrite quietly (Q2) or return
 * the question for the owner. Nothing is ever forced over a real second phone or another account.
 */
export async function saveOnlineSafely(
  buildJson: () => Promise<string>,
  data: AppDataSnapshot,
  opts: { onlyIfChanged?: boolean } = {},
): Promise<{ result: 'saved' | 'same' } | { result: 'ask'; cloud: CloudMeta; reason: ConflictReason }> {
  try {
    const saved = opts.onlyIfChanged ? await saveOnlineIfChanged(buildJson, data) : await saveOnline(buildJson, data);
    return { result: saved === null ? 'same' : 'saved' };
  } catch (err) {
    if (!(err instanceof CloudConflictError)) throw err;
    const action = conflictAction(err.cloud, khataStats(data).entries);
    if (action.kind === 'ask') return { result: 'ask', cloud: err.cloud, reason: action.reason };
    await saveOnline(buildJson, data, { force: true });
    return { result: 'saved' };
  }
}

export type PullDecision = 'pull' | 'none' | 'both_changed';

/**
 * Multi-device step 1 (owner, 2026-12-03): "check for newer edits before using the phone".
 * - pull: the online copy is newer and this phone has NOTHING new since it last matched an online
 *   copy → replacing the phone's khata loses nothing.
 * - both_changed: newer online copy AND new entries here → leave it to the save guard (409 → the
 *   owner chooses) until the merge (step 2) exists. Never replace here.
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

async function upload(json: string, data: AppDataSnapshot, opts: { force?: boolean }): Promise<string> {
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
    };
    const res = await apiFetch<{ savedAt: string; revision: number }>('/me/backup', { token: await token(), method: 'PUT', body });
    store.set(LAST_KEY, res.savedAt);
    store.set(LOCAL_AT_KEY, String(Date.now()));
    markInSyncNow();
    store.set(ERR_KEY, null);
    const sum = backupChecksum(json);
    store.set(SIG_KEY, sum ? `${res.revision}:${sum}` : null);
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
/** For the reminder bar: when this phone was last known in sync with the online copy (phone clock). */
export function lastInSyncAt(): string | null {
  const a = store.get(IN_SYNC_AT_KEY);
  const b = store.get(LAST_KEY); // phones updated before this key existed
  if (!a || !b) return a ?? b ?? null;
  return Date.parse(a) >= Date.parse(b) ? a : b;
}
