/**
 * S2 guard: bottom bar (D2), every screen reachable, back integration and unsaved-form guard.
 * Real back-button behaviour is verified end-to-end in a browser (see CHANGELOG).
 */
import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { MORE_ITEMS, MORE_ROUTES, ROUTE_TITLES } from '@/components/layout/navigation';

const ROOT = path.resolve(__dirname, '..');
const read = (p: string) => fs.readFileSync(path.join(ROOT, p), 'utf8');
const shell = read('components/layout/AppShell.tsx');
const ctx = read('context/JomarkhataContext.tsx');

describe('bottom bar: হোম · পাওনা-দেনা · [+] · লেনদেন · আরও (D2, own wording)', () => {
  it('has exactly these tabs in this order', () => {
    const nav = shell.slice(shell.indexOf('aria-label="মোবাইল নেভিগেশন"'));
    const labels = [...nav.matchAll(/label: '([^']+)'/g)].map((m) => m[1]).slice(0, 5);
    expect(labels).toEqual(['হোম', 'বাকি', 'নতুন', 'লেনদেন', 'আরও']);
  });

  it('every screen is reachable in ≤ 2 taps: tabs + the আরও menu cover all routes', () => {
    const tabs = ['dashboard', 'dues', 'ledger'];
    const covered = new Set([...tabs, ...MORE_ROUTES]);
    expect([...covered].sort()).toEqual(Object.keys(ROUTE_TITLES).sort());
    expect(MORE_ITEMS.every((i) => ROUTE_TITLES[i.route])).toBe(true);
  });

  it('"+" opens the quick-add sheet with the 5 everyday entries', () => {
    expect(shell).toMatch(/openSheet\(\{ type: 'quick_add' \}\)/);
    const sheets = read('components/layout/NavSheets.tsx');
    for (const l of ['বিক্রি', 'কেনা', 'বাকি আদায়', 'খরচ']) expect(sheets).toContain(`label: '${l}'`);
    expect(sheets).toContain('label: T.payOff'); // "টাকা ফেরত" (owner, 2026-12-02)
  });
});

describe('top bar', () => {
  it('non-home screens show a back button and the screen title', () => {
    expect(shell).toMatch(/aria-label="পিছনে যান"/);
    expect(shell).toMatch(/ROUTE_TITLES\[activeRoute\]/);
  });

  it('online/offline pill reflects connectivity and never claims cloud backup', () => {
    expect(read('hooks/use-online.ts')).toMatch(/navigator\.onLine/);
    // Since S9 the pill opens the সিঙ্ক অবস্থা sheet, which carries the honest wording.
    const sheet = read('components/layout/SyncStatusSheet.tsx');
    // online only when signed in (efficient sync, 04/12); otherwise it says so plainly
    expect(sheet).toContain('অনলাইনে রাখা বন্ধ');
    expect(shell).not.toMatch(/অনলাইনে সংরক্ষিত/);
  });
});

describe('Android back integration (history API)', () => {
  it('screens, party detail and sheets push history entries; popstate restores them', () => {
    expect(ctx).toMatch(/pushEntry\(entry\)/);
    expect(ctx).toMatch(/route: screenRef\.current\.route, partyId, sheet: false/);
    expect(ctx).toMatch(/\.\.\.screenRef\.current, sheet: true/);
    expect(ctx).toMatch(/addEventListener\('popstate'/);
  });

  it("keeps Next.js's __NA history marker on every entry (otherwise Next reloads the page on back)", () => {
    expect(ctx).toMatch(/\['__NA', '__PRIVATE_NEXTJS_INTERNALS_TREE'\]/);
    const writes = ctx.match(/window\.history\.(push|replace)State\(/g) ?? [];
    expect(writes.length).toBe(2); // only inside pushEntry / replaceEntry
  });

  it('unsaved input asks before discarding (back, X, backdrop); saving clears the guard', () => {
    expect(read('components/ui/ModalSheet.tsx')).toMatch(/addEventListener\('input', markDirty, true\)/);
    expect(ctx).toMatch(/if \(sheetDirtyRef\.current\) (return )?setDiscardPrompt\(true\)/);
    expect(ctx).toMatch(/loadChanges\(\)\)?;[\s\S]{0,200}sheetDirtyRef\.current = false/);
    expect(shell).toMatch(/<ConfirmDialog[\s\S]*open=\{discardPrompt\}/);
  });
});
