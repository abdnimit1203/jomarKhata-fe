/**
 * Bangladesh mobile numbers, one rule everywhere (demo feedback: wrong / short numbers got saved).
 * Stored as the 11-digit local form 01XXXXXXXXX; "+880 / 880 / 88" in front and Bengali digits are
 * accepted and cleaned. WhatsApp links add the 88 themselves (lib/dues.ts toWhatsAppNumber).
 */
const BN = '০১২৩৪৫৬৭৮৯';

/** Digits only (Bengali → ASCII), country code removed: "+৮৮০১৭১২-৩৪৫৬৭৮" → "01712345678". */
export function normalizeBdMobile(raw: string): string {
  const digits = raw.replace(/[০-৯]/g, (d) => String(BN.indexOf(d))).replace(/\D/g, '');
  return digits.startsWith('880') ? digits.slice(2) : digits.startsWith('88') && digits.length > 11 ? digits.slice(2) : digits;
}

export function isValidBdMobile(raw: string): boolean {
  const n = normalizeBdMobile(raw);
  return n === '' || /^01[3-9]\d{8}$/.test(n);
}

/** null when fine (or empty); otherwise a Bangla message that says what is wrong. */
export function bdMobileError(raw: string): string | null {
  const n = normalizeBdMobile(raw);
  if (n === '' || /^01[3-9]\d{8}$/.test(n)) return null;
  if (!n.startsWith('01')) return 'মোবাইল নম্বর ০১ দিয়ে শুরু হবে (যেমন ০১৭১২৩৪৫৬৭৮)।';
  const count = n.length.toLocaleString('bn-BD');
  if (n.length < 11) return `নম্বর ১১ সংখ্যার হবে — এখন ${count} সংখ্যা দিয়েছেন।`;
  if (n.length > 11) return `নম্বর ১১ সংখ্যার হবে — এখন ${count} সংখ্যা দিয়েছেন।`;
  return 'সঠিক মোবাইল নম্বর দিন (০১৩–০১৯ দিয়ে শুরু)।';
}
