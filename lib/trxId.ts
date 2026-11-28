/**
 * TrxID format check (owner 29/11: any text was accepted). Format only — the owner still checks the
 * money arrived in the bKash/Nagad app before approving. Same rule in the backend (routes/payments.ts).
 *   bKash: exactly 10 · Nagad: 8–10 · bank: 6–30 — English letters and digits only.
 */
export type TrxMethod = 'bkash' | 'nagad' | 'bank';
const LEN: Record<TrxMethod, [number, number]> = { bkash: [10, 10], nagad: [8, 10], bank: [6, 30] };
const NAME: Record<TrxMethod, string> = { bkash: 'বিকাশ', nagad: 'নগদ', bank: 'ব্যাংক' };
const BN = '০১২৩৪৫৬৭৮৯';

/** Spaces/dashes dropped, Bengali digits → English, upper case. */
export function cleanTrxId(raw: string): string {
  return raw.replace(/[০-৯]/g, (d) => String(BN.indexOf(d))).replace(/[\s-]/g, '').toUpperCase();
}

/** null when fine; otherwise a Bangla message. */
export function trxIdError(method: TrxMethod, raw: string): string | null {
  const t = cleanTrxId(raw);
  if (!/^[A-Z0-9]*$/.test(t)) return 'TrxID-তে শুধু ইংরেজি অক্ষর আর সংখ্যা থাকে।';
  const [min, max] = LEN[method];
  if (t.length >= min && t.length <= max) return null;
  const want = min === max ? `${min.toLocaleString('bn-BD')}` : `${min.toLocaleString('bn-BD')}–${max.toLocaleString('bn-BD')}`;
  return `${NAME[method]}ের TrxID ${want} অক্ষরের হয়, এখন ${t.length.toLocaleString('bn-BD')}টা দিয়েছেন।`;
}
