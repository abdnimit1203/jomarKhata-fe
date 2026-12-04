'use client';

/**
 * "আগের হিসাব" (FE-1 Q15, EFFICIENT_SYNC_PLAN step 3, 04/12/2026): earlier copies of this account's
 * khata, kept by the server (BE routes/copies.ts): the last copy of each earlier day, and the khata
 * just before every reset (with the pieces after its full copy). Newest 7.
 *
 * Bringing one back = it becomes the khata on this device AND everywhere: `khataWasReset()` makes the
 * next sync round a reset (the khata replaced is kept by the server as an earlier copy too, so a
 * wrong choice can be undone from the same list).
 */
import { apiFetch } from './api';
import { buildBackupFile, parseBackup, type BackupData } from './backup';
import { gunzipBase64, token } from './cloudBackup';
import { joinPiece, parsePiece } from './deltaSync';
import { JOMARKHATA_DB_VERSION } from '@/db/jomarkhataDb';

export type CopyReason = 'day' | 'reset' | 'admin';

export interface EarlierCopy {
  id: string;
  reason: CopyReason;
  /** when this copy was the online khata */
  savedAt: string;
  /** entries in its full copy (the pieces after it are not counted here) */
  entries: number;
  dataAt: string | null;
  shopName: string;
  pieces: number;
}

/** What the shopkeeper reads next to each copy (no "ব্যাকআপ" / "অনলাইন"). */
export const COPY_REASON_LABEL: Record<CopyReason, string> = {
  day: 'দিনের হিসাব',
  reset: 'খাতা নতুন করে শুরুর আগে',
  admin: 'আগের হিসাব ফেরত আনার আগে',
};

export async function listEarlierCopies(): Promise<EarlierCopy[]> {
  return (await apiFetch<{ copies: EarlierCopy[] }>('/me/copies', { token: await token() })).copies;
}

type Raw = { encoding: string; payload: string };
const text = (r: Raw) => (r.encoding === 'gzip-base64' ? gunzipBase64(r.payload) : Promise.resolve(r.payload));

/**
 * One earlier copy as the khata it was: its full copy + its pieces joined (ADR 0001 rules), as a
 * backup file text ready for restore, and its data (for the side-by-side compare).
 */
export async function downloadEarlierCopy(id: string): Promise<{ text: string; data: BackupData }> {
  const r = await apiFetch<Raw & { pieces: Raw[] }>(`/me/copies/${encodeURIComponent(id)}`, { token: await token() });
  const full = await text(r);
  if (!r.pieces?.length) return { text: full, data: (await parseBackup(full)).data };
  let data = (await parseBackup(full)).data;
  for (const p of r.pieces) data = joinPiece(data, parsePiece(await text(p)));
  data.syncQueue = [];
  return { text: await buildBackupFile(data, JOMARKHATA_DB_VERSION), data };
}
