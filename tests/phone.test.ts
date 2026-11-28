import { describe, expect, it } from 'vitest';
import { bdMobileError, isValidBdMobile, normalizeBdMobile } from '@/lib/phone';

describe('Bangladesh mobile numbers (one rule everywhere)', () => {
  it('cleans +880 / 880, spaces, dashes and Bengali digits to 01XXXXXXXXX', () => {
    expect(normalizeBdMobile('+880 1712-345678')).toBe('01712345678');
    expect(normalizeBdMobile('8801712345678')).toBe('01712345678');
    expect(normalizeBdMobile('০১৭১২৩৪৫৬৭৮')).toBe('01712345678');
  });
  it('11 digits starting 013–019 are valid; empty is allowed (optional field)', () => {
    expect(isValidBdMobile('01712345678')).toBe(true);
    expect(isValidBdMobile('')).toBe(true);
    expect(isValidBdMobile('0171234567')).toBe(false); // 10 digits
    expect(isValidBdMobile('012345678901')).toBe(false);
    expect(isValidBdMobile('01212345678')).toBe(false); // 012 is not a mobile prefix
  });
  it('says what is wrong, in Bangla', () => {
    expect(bdMobileError('01234567')).toMatch(/১১ সংখ্যার/);
    expect(bdMobileError('12345678901')).toMatch(/০১ দিয়ে শুরু/);
    expect(bdMobileError('01712345678')).toBeNull();
  });
});
