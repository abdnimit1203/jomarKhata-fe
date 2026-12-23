import fs from 'node:fs';
import path from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { khataPeriod } from '@/components/onboarding/KhataArrived';
import { starterProgress } from '@/components/support/StarterSteps';

/** After signing in: the account's khata comes by itself; only a new shop sees the setup questions. */
const read = (p: string) => fs.readFileSync(path.join(process.cwd(), p), 'utf8').replaceAll('\r\n', '\n');
const row = (date: string) => ({ date }) as never;
const empty = { sales: [], purchases: [], expenses: [], dueTransactions: [] };

describe("another email's khata on this device", () => {
  const shell = read('components/layout/AppShell.tsx');
  const find = read('components/onboarding/FindKhata.tsx');
  const ctx = read('context/JomarkhataContext.tsx');

  it("opens the signed-in email's khata screen, not the other shop", () => {
    expect(shell).toMatch(/phase === 'ready' && mode === 'real' && data && otherKhata && !askLater/);
    expect(shell.indexOf('otherKhata && !askLater')).toBeLessThan(shell.indexOf('const renderActiveView'));
  });
  it('an empty khata is never offered as a choice; one with entries is, last and not chosen', () => {
    expect(find).toMatch(/if \(found\.length && here && here\.entries > 0\) found\.push\(\{ id: HERE/);
    expect(find).toMatch(/if \(picked === HERE\) return keepHere\(\)/);
  });
  it('phone synced by an old app version, with later entries: nothing is chosen, and it says so', async () => {
    expect(find).toMatch(/setPicked\(phoneIsNewer\([^)]*\) && khataOwnerUnknown\(\) \? ''/);
    expect(find).toMatch(/disabled=\{!picked && !newer\}/);
    expect(find).toMatch(/এই ফোনের খাতায় পরের এন্ট্রি আছে/);
  });
  it("never sends the other shop's name to this account", () => {
    expect(ctx).toMatch(/mode !== 'real' \|\| otherKhata\) return;/);
  });
});

describe('after signing in', () => {
  const shell = read('components/layout/AppShell.tsx');
  const find = read('components/onboarding/FindKhata.tsx');

  it('looks for the khata before any setup question', () => {
    expect(shell).toMatch(/newShopFor === auth\.user\.accountId \? \(\s*<ShopSetupScreen/);
    expect(shell).toMatch(/<FindKhata\s+ask=\{askOld\}\s+onNone=\{\(\) => setNewShopFor\(auth\.user\.accountId\)\}/);
  });

  it('old user: sees the copies, newest chosen, and brings one; nothing is brought unasked', () => {
    expect(find).toMatch(/আপনার আগের হিসাব পাওয়া গেছে/);
    expect(find).toMatch(/khataOwnerUnknown\(\) \? '' : found\[0\]\.id\)/);
    expect(find.slice(find.indexOf('const look'), find.indexOf('const bring'))).not.toMatch(/applyNewerCloudCopy/);
  });

  it('only a brand-new account goes straight to the setup; a failed look never counts as "no khata"', () => {
    expect(find.match(/onNone\(\)/g)).toHaveLength(1);
    expect(find).toMatch(/if \(found\.length\) \{[\s\S]*\} else if \(user\?\.isNewAccount && !ask\) onNone\(\);\s*else setStage\('none'\);/);
    expect(find).toMatch(/setStage\('failed'\)/);
  });

  it('says which khata came, and a returning owner gets no beginner screens', () => {
    expect(shell).toMatch(/onBrought=\{\(\) => \{[\s\S]*markRulesSeen\(\);[\s\S]*markGuideDone\(\);[\s\S]*setArrived\(true\)/);
    expect(shell).toMatch(/<KhataArrived/);
  });
});

describe('khataPeriod', () => {
  it('first and last entry over all books', () => {
    expect(khataPeriod({ ...empty, sales: [row('2026-05-02T10:00:00.000Z')], expenses: [row('2026-01-09T10:00:00.000Z')], dueTransactions: [row('2026-08-30T10:00:00.000Z')] })).toEqual({
      from: '2026-01-09T10:00:00.000Z',
      to: '2026-08-30T10:00:00.000Z',
    });
  });
  it('an empty khata has no period', () => expect(khataPeriod(empty)).toBeNull());
});

describe('starterProgress', () => {
  it('ticks what is done, and goes away when all is done or the khata is in use', () => {
    expect(starterProgress(empty)).toEqual({ sale: false, due: false, expense: false });
    expect(starterProgress({ ...empty, sales: [row('x')] })).toEqual({ sale: true, due: false, expense: false });
    expect(starterProgress({ ...empty, sales: [row('x')], expenses: [row('x')], dueTransactions: [row('x')] })).toBeNull();
    expect(starterProgress({ ...empty, sales: Array.from({ length: 11 }, () => row('x')) })).toBeNull();
  });
});

describe('server unreachable', () => {
  afterEach(() => vi.unstubAllGlobals());
  it.each([
    [true, 'unreachable', /সার্ভারের সাথে যোগাযোগ/],
    [false, 'offline', /ইন্টারনেট সংযোগ নেই/],
  ])('phone online = %s → %s', async (onLine, code, message) => {
    vi.resetModules();
    vi.stubEnv('NEXT_PUBLIC_API_URL', 'http://api.test');
    vi.stubGlobal('navigator', { onLine });
    vi.stubGlobal('fetch', vi.fn(async () => Promise.reject(new TypeError('failed'))));
    const { apiFetch } = await import('@/lib/api');
    await expect(apiFetch('/x')).rejects.toMatchObject({ code, message: expect.stringMatching(message) });
    vi.unstubAllEnvs();
  });
});

describe('session lost or wrong login: nothing disappears', () => {
  it('the last login is remembered masked, never in full', async () => {
    const { maskEmail } = await import('@/lib/lastLogin');
    expect(maskEmail('rahim.store@gmail.com')).toBe('rah***ore@gmail.com');
    expect(maskEmail('ab@x.com')).toBe('a***@x.com');
    expect(maskEmail('broken')).toBe('');
  });
  it('Google ended the sign-in → a clear "sign in again" bar, not "check your internet"', () => {
    const runner = read('components/support/CloudBackupRunner.tsx');
    expect(runner).toMatch(/err instanceof SignInAgainError\) setSignInAgain\(true\)/);
    expect(runner).toMatch(/সব হিসাব এই ফোনে নিরাপদ আছে/);
  });
  it('empty account → says which email it is and offers the other one', () => {
    expect(read('components/onboarding/FindKhata.tsx')).toMatch(/\{user\?\.email\}<\/b> এই ইমেইলে কোনো হিসাব জমা নেই/);
    expect(read('components/onboarding/ShopSetupScreen.tsx')).toMatch(/আগে হিসাব রাখতেন\? খুঁজে আনুন/);
  });
  it('the server answers with another account id → this phone\'s khata is not sent there unasked', () => {
    expect(read('context/JomarkhataContext.tsx')).toMatch(/setCloudAccount\(fresh\.user\.accountId, 'signin'\);\s*setAuth\(fresh\)/);
  });
  it('a khata started under account A and never online is not joined into account B', async () => {
    const m = new Map<string, string>();
    vi.stubGlobal('window', {
      localStorage: { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k) },
      dispatchEvent: () => true,
    });
    const c = await import('@/lib/cloudBackup');
    c.setCloudAccount('A', 'signin');
    c.khataWasReset();
    expect(c.khataFromOtherAccount()).toBe(false);
    c.setCloudAccount('B', 'signin');
    expect(c.khataFromOtherAccount()).toBe(true);
    c.khataWasReset(); // the owner chose this phone's khata for B
    expect(c.khataFromOtherAccount()).toBe(false);
    vi.unstubAllGlobals();
  });
});
