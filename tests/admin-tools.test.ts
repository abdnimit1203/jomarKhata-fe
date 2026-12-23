/**
 * Admin panel tools (owner, 01/12/2026): downloads, dropdown filters, subscriber views, and the
 * app-wide fixes (hand cursor on buttons, filter chips not cut at the top).
 */
import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { csvCell, csvDate, fileDate, toCsv } from '@/components/admin/download';

const read = (f: string) => fs.readFileSync(path.join(process.cwd(), f), 'utf8');

describe('downloads', () => {
  it('CSV keeps commas, quotes, line breaks and Bangla intact', () => {
    expect(csvCell('রহিম স্টোর')).toBe('রহিম স্টোর');
    expect(csvCell('a, b')).toBe('"a, b"');
    expect(csvCell('say "hi"')).toBe('"say ""hi"""');
    expect(csvCell('line1\nline2')).toBe('"line1\nline2"');
    expect(csvCell(null)).toBe('');
    const csv = toCsv([{ n: 'ক, খ', t: 199 }], [['Name', (r) => r.n], ['৳', (r) => r.t]]);
    expect(csv).toBe('Name,৳\r\n"ক, খ",199');
  });

  it('dates: dd/MM/yyyy in the file, dd-mm-yyyy in the file name', () => {
    expect(csvDate(new Date(2026, 11, 1))).toBe('01/12/2026');
    expect(csvDate(null)).toBe('');
    expect(fileDate(new Date(2026, 11, 1))).toBe('01-12-2026');
  });

  it('Excel gets a BOM; reports go out as JSON; users and payments as CSV', () => {
    expect(read('components/admin/download.ts')).toMatch(/String\.fromCharCode\(0xfeff\) \+ toCsv/);
    expect(read('components/admin/AdminReports.tsx')).toMatch(/downloadJson\(/);
    expect(read('components/admin/AdminUsers.tsx')).toMatch(/downloadCsv\(/);
    expect(read('components/admin/AdminPayments.tsx')).toMatch(/downloadCsv\(/);
  });
});

describe('admin lists', () => {
  it('payments and reports filter by dropdown, users by chips with counts; users can be narrowed to subscriptions ending in 7 / 30 days', () => {
    for (const f of ['AdminPayments', 'AdminReports']) {
      const src = read(`components/admin/${f}.tsx`);
      expect(src).toMatch(/<SimpleSelect/);
      expect(src).not.toMatch(/<SegmentedControl/);
    }
    const users = read('components/admin/AdminUsers.tsx');
    expect(users).toMatch(/value: 'ending7'/);
    expect(users).toMatch(/value: 'ending30'/);
  });

  it('dashboard: month income, ending-soon with WhatsApp, recent payments', () => {
    const d = read('components/admin/AdminDashboard.tsx');
    expect(d).toMatch(/এই মাসের আয়/);
    expect(d).toMatch(/<EndingSoon /);
    expect(d).toMatch(/wa\.me/);
    expect(d).toMatch(/<RecentPayments \/>/);
  });
});

describe('admin on a phone (owner, 2026-12-23)', () => {
  const user = read('components/admin/AdminUserDetail.tsx');
  it('one user: parts behind tabs on phones, everything on wide screens, no wide table for the history', () => {
    expect(user).toMatch(/tab === t \? '' : 'hidden xl:block'/);
    expect(user).toMatch(/role="tablist"/);
  });
  it('blocking an account asks first, like every subscription change', () => {
    expect(user).toMatch(/title: tr\('অ্যাকাউন্ট বন্ধ করবেন\?'\)/);
    expect(user).not.toMatch(/onClick=\{\(\) => (void )?send\('status'/);
  });
  it('parts an older server does not know are hidden, not broken', () => {
    expect(user).toMatch(/u\.adminNote !== undefined && <AdminNote/);
    expect(read('components/admin/AdminUsers.tsx')).toMatch(/filter\(\(f\) => !f\.since \|\| newServer\)/);
  });
  it('deleting a user: two steps, the ID typed by hand, "lock" offered instead; never for a super admin', () => {
    const del = read('components/admin/DeleteUser.tsx');
    expect(del).toMatch(/disabled=\{busy \|\| latin\(typed\) !== code\}/);
    expect(del).toMatch(/না, শুধু লক করুন/);
    expect(user).toMatch(/u\.role !== 'super_admin' && \(\s*<section[^>]*border-danger/);
  });
  it('the menu is at the bottom of the phone', () => {
    expect(read('components/admin/AdminShell.tsx')).toMatch(/fixed inset-x-3 bottom-[^"]*lg:hidden/);
  });
});

describe('app-wide fixes', () => {
  it('buttons show the hand cursor', () => {
    expect(read('app/globals.css')).toMatch(/button:not\(:disabled\),[\s\S]*?cursor: pointer;/);
  });

  it('filter chips have room above them (not cut at the top)', () => {
    expect(read('components/ui/segmented.tsx')).toMatch(/overflow-x-auto px-0\.5 pt-1 pb-1\.5/);
  });
});

describe('settings deletes ask first (owner, 2026-12-03)', () => {
  it('plan, video and QR "মুছুন" open a হ্যাঁ / না dialog instead of deleting at once', () => {
    const src = read('components/admin/AdminSettings.tsx');
    expect(src).toMatch(/<ConfirmDialog/);
    expect(src.match(/setPendingDelete\(\{ kind: '(plan|video|qr)'/g)?.length).toBe(3);
    // nothing filters a list or clears a QR straight from a button click
    expect(src).not.toMatch(/onClick=\{\(\) => setS\(\{ \.\.\.s, (plans|tutorialVideos): s\.\w+\.filter/);
    expect(src).not.toMatch(/onClick=\{\(\) => void setQr\(m, null\)\}/);
  });
});
