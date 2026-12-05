/**
 * EFFICIENT_SYNC_PLAN step 4: once a week, "keep a copy of the khata in WhatsApp / Drive". Extra
 * safety, not the main way (the online copy is). Share sheet when the phone has one, else a download.
 * ✕ hides it for 7 days.
 */
import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import { BACKUP_REMINDER_DAYS, COPY_REMINDER_SNOOZE_MS, showCopyReminder } from '@/lib/backup-reminder';
import { shareOrDownload } from '@/lib/shareFile';

const day = 24 * 60 * 60 * 1000;
const now = Date.parse('2026-12-05T10:00:00Z');
const old = new Date(now - 8 * day).toISOString();
const read = (p: string) => fs.readFileSync(path.join(process.cwd(), p), 'utf8');

describe('when the reminder shows', () => {
  it('weekly, only with entries, never while hidden with ✕', () => {
    expect(BACKUP_REMINDER_DAYS).toBe(7);
    expect(showCopyReminder(old, 0, 0, now)).toBe(false); // nothing to keep yet
    expect(showCopyReminder(null, 3, 0, now)).toBe(true);
    expect(showCopyReminder(new Date(now - 2 * day).toISOString(), 3, 0, now)).toBe(false);
    expect(showCopyReminder(old, 3, 0, now)).toBe(true);
    // ✕ → hidden for 7 days, then back
    expect(COPY_REMINDER_SNOOZE_MS).toBe(7 * day);
    expect(showCopyReminder(old, 3, now + COPY_REMINDER_SNOOZE_MS, now)).toBe(false);
    expect(showCopyReminder(old, 3, now + COPY_REMINDER_SNOOZE_MS, now + COPY_REMINDER_SNOOZE_MS)).toBe(true);
  });
});

describe('share or download', () => {
  it('a phone with a share sheet: the khata file goes there (WhatsApp, Drive …)', async () => {
    const share = vi.fn(async () => undefined);
    const download = vi.fn();
    const r = await shareOrDownload('khata.json', '{"a":1}', 'application/json', { nav: { canShare: () => true, share }, download });
    expect(r).toBe('shared');
    expect(download).not.toHaveBeenCalled();
    const arg = (share.mock.calls[0] as unknown as [{ files: File[] }])[0];
    expect(arg.files[0].name).toBe('khata.json');
    expect(await arg.files[0].text()).toBe('{"a":1}');
  });

  it('closing the share sheet is not a failure and downloads nothing', async () => {
    const share = vi.fn(async () => {
      throw Object.assign(new Error('cancel'), { name: 'AbortError' });
    });
    const download = vi.fn();
    expect(await shareOrDownload('k.json', '{}', 'application/json', { nav: { canShare: () => true, share }, download })).toBe('cancelled');
    expect(download).not.toHaveBeenCalled();
  });

  it('no share sheet (PC) or sharing refused → the file is downloaded', async () => {
    const download = vi.fn();
    expect(await shareOrDownload('k.json', '{}', 'application/json', { nav: {}, download })).toBe('downloaded');
    const refuse = vi.fn(async () => {
      throw Object.assign(new Error('no'), { name: 'NotAllowedError' });
    });
    expect(await shareOrDownload('k.json', '{}', 'application/json', { nav: { canShare: () => true, share: refuse }, download })).toBe('downloaded');
    expect(download).toHaveBeenCalledTimes(2);
  });
});

describe('the bar on the home screen', () => {
  it('plain words, a share button and ✕; the old download-only bar is gone', () => {
    const src = read('components/support/CopyReminder.tsx');
    expect(src).toContain('খাতার কপি WhatsApp বা Drive-এ রাখুন');
    expect(src).toMatch(/shareOrDownload\(/);
    expect(src).toMatch(/aria-label="এখন না"/);
    expect(src).toMatch(/snoozeCopyReminder\(\)/);
    const dash = read('components/views/DashboardView.tsx');
    expect(dash).toMatch(/<CopyReminder \/>/);
    expect(dash).not.toContain('এখনই ব্যাকআপ নিন');
  });
});

describe('home: send new entries now (owner 05/12)', () => {
  it('a bar with the unsent count and "অনলাইনে রাখুন"; the runner does the round (one at a time)', () => {
    const bar = read('components/support/SyncNowBar.tsx');
    expect(bar).toContain('নতুন হিসাব অনলাইনে যায়নি');
    expect(bar).toContain('অনলাইনে রাখুন');
    expect(bar).toMatch(/pendingSyncCount/);
    expect(bar).toMatch(/dispatchEvent\(new Event\(SYNC_NOW_EVENT\)\)/);
    const runner = read('components/support/CloudBackupRunner.tsx');
    expect(runner).toMatch(/addEventListener\(SYNC_NOW_EVENT/);
    expect(runner).toMatch(/runRef\.current\(true\)/);
    expect(read('components/views/DashboardView.tsx')).toMatch(/<SyncNowBar \/>/);
  });
});
