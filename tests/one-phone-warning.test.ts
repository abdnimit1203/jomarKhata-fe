/**
 * Owner, 2026-12-03: "one phone at a time" — the auto save no longer stops with "দেখুন ও ঠিক করুন"
 * when the online copy moved on. This phone's khata goes online (server keeps the old one as
 * `previous`) with a short warning; only a BIGGER online khata is never wiped automatically.
 */
import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it, vi } from 'vitest';

vi.mock('@/lib/auth-firebase', () => ({ currentIdToken: async () => 'tok' }));
const { resolveAutoConflict } = await import('@/lib/cloudBackup');
const read = (f: string) => fs.readFileSync(path.join(process.cwd(), f), 'utf8');

describe('resolveAutoConflict', () => {
  it('phone never synced here (fresh login / storage wiped): save, no "another phone" warning', () => {
    expect(resolveAutoConflict({ exists: true, revision: 4, entries: 10 }, null, 12)).toEqual({ kind: 'overwrite', warn: false });
  });
  it('phone had synced, online moved on (another phone/browser): save + warn', () => {
    expect(resolveAutoConflict({ exists: true, revision: 5, entries: 12 }, 4, 12)).toEqual({ kind: 'overwrite', warn: true });
  });
  it('online khata has more entries (e.g. new phone started empty): never wiped automatically', () => {
    expect(resolveAutoConflict({ exists: true, revision: 5, entries: 300 }, null, 2)).toEqual({ kind: 'keep_online' });
    expect(resolveAutoConflict({ exists: true, revision: 5, entries: 300 }, 4, 0)).toEqual({ kind: 'keep_online' });
  });
  it('old online copy without an entry count: this phone wins', () => {
    expect(resolveAutoConflict({ exists: true, revision: 1 }, null, 0)).toEqual({ kind: 'overwrite', warn: false });
  });
});

describe('UI', () => {
  it('runner force-saves on conflict and shows the one-phone note; the old dead-end bar is gone', () => {
    const src = read('components/support/CloudBackupRunner.tsx');
    expect(src).toMatch(/resolveAutoConflict\(err\.cloud, cloudBase\(\), khataStats\(data\)\.entries\)/);
    expect(src).toContain('saveOnline(() => actions.buildCloudBackupJson(), data, { force: true })');
    expect(src).toMatch(/একসাথে দুই ফোনে খাতা চালাবেন না/);
    expect(src).not.toMatch(/দেখুন ও ঠিক করুন/);
  });
  it('the "বাছুন" button opens settings with the backup group unfolded', () => {
    expect(read('components/support/CloudBackupRunner.tsx')).toMatch(/requestSettingsGroup\('backup'\)/);
    expect(read('components/views/SettingsView.tsx')).toMatch(/name="backup"/);
  });
});

describe('"এখনো অনলাইনে রাখা হয়নি" bar after syncing (owner, 2026-12-03)', () => {
  it('a check that finds nothing new, and a pull, both count as "in sync"', async () => {
    const mem = new Map<string, string>();
    (globalThis as unknown as { window: unknown }).window = {
      localStorage: { getItem: (k: string) => mem.get(k) ?? null, setItem: (k: string, v: string) => void mem.set(k, v), removeItem: (k: string) => void mem.delete(k) },
      dispatchEvent: () => true,
    };
    vi.resetModules();
    const cb = await import('@/lib/cloudBackup');
    const json = `{"checksum":"${'a'.repeat(64)}"}`;
    expect(cb.lastInSyncAt()).toBeNull();
    cb.markInSync(3, json); // pulled / restored from online
    const t1 = cb.lastInSyncAt();
    expect(t1).not.toBeNull();
    mem.delete('jk_cloud_in_sync_at');
    expect(await cb.saveOnlineIfChanged(async () => json, {} as never)).toBeNull(); // nothing new
    expect(cb.lastInSyncAt()).not.toBeNull();
    // an entry made before that moment no longer shows the bar, even days later
    const stats = { entries: 5, dataAt: new Date(Date.parse(cb.lastInSyncAt()!) - 60_000).toISOString() };
    expect(cb.cloudReminderDue(stats, cb.lastInSyncAt(), Date.now() + 3 * 86_400_000)).toBe(false);
  });

  it('"এখন রাখুন" always answers with a toast', () => {
    const src = read('components/support/CloudBackupRunner.tsx');
    expect(src).toMatch(/সব হিসাব আগেই অনলাইনে আছে/);
    expect(src).toMatch(/খাতা অনলাইনে রাখা হয়েছে/);
    expect(src).toMatch(/cloudReminderDue\(khataStats\(data\), lastInSyncAt\(\)\)/);
  });
});
