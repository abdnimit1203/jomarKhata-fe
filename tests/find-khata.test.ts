import fs from 'node:fs';
import path from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { khataPeriod } from '@/components/onboarding/KhataArrived';
import { starterProgress } from '@/components/support/StarterSteps';

/** After signing in: the account's khata comes by itself; only a new shop sees the setup questions. */
const read = (p: string) => fs.readFileSync(path.join(process.cwd(), p), 'utf8').replaceAll('\r\n', '\n');
const row = (date: string) => ({ date }) as never;
const empty = { sales: [], purchases: [], expenses: [], dueTransactions: [] };

describe('after signing in', () => {
  const shell = read('components/layout/AppShell.tsx');
  const find = read('components/onboarding/FindKhata.tsx');

  it('looks for the khata before any setup question', () => {
    expect(shell).toMatch(/newShopFor === auth\.user\.accountId \? \(\s*<ShopSetupScreen/);
    expect(shell).toMatch(/<FindKhata\s+onNone=\{\(\) => setNewShopFor\(auth\.user\.accountId\)\}/);
  });

  it('a failed look never counts as "no khata": onNone is called only for exists = false', () => {
    expect(find.match(/onNone\(\)/g)).toHaveLength(1);
    expect(find).toMatch(/if \(!meta\.exists\) return onNone\(\);/);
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
