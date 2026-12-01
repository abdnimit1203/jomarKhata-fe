/**
 * ইনস্ট্যান্ট বাকি (owner, 2026-12-01): tiny dues (৳১০, ৳২০, ৳৫০) from many people, written without
 * a name. They all live on ONE built-in customer with a fixed id, so:
 *  - every existing rule (balance, cash, reports, offline, backup merge) works unchanged;
 *  - two phones / a restore never create it twice (same id merges, see lib/snapshot-merge.ts).
 * "বাকি দিলাম" is saved as a quick sale with nothing paid, so it counts in বিক্রি and
 * "নতুন বাকি দেওয়া"; "টাকা পেলাম" is a normal customer collection (বাকি আদায়).
 * The party is hidden from party lists and pickers, and cannot be edited or deleted.
 */
import type { Party } from '@/types/domain';

export const INSTANT_PARTY_ID = 'jk-instant-due';
export const INSTANT_PARTY_NAME = 'ইনস্ট্যান্ট বাকি';

export function isInstantParty(p: Pick<Party, 'id'> | string | null | undefined): boolean {
  if (!p) return false;
  return (typeof p === 'string' ? p : p.id) === INSTANT_PARTY_ID;
}

/** Parties a person should see in lists and pickers. */
export function listableParties<T extends Pick<Party, 'id'> & { deletedAt?: string | null }>(parties: T[]): T[] {
  return parties.filter((p) => !p.deletedAt && !isInstantParty(p));
}
