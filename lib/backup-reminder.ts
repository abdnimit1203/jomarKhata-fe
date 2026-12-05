/** Backup reminder rule (S8): remind when there are records and no backup in the last N days. */
export const BACKUP_REMINDER_DAYS = 7;

export function needsBackupReminder(lastBackupAt: string | null, recordCount: number, now: Date = new Date()): boolean {
  if (recordCount === 0) return false;
  if (!lastBackupAt) return true;
  const age = now.getTime() - new Date(lastBackupAt).getTime();
  return !(age >= 0 && age < BACKUP_REMINDER_DAYS * 24 * 60 * 60 * 1000);
}

/**
 * EFFICIENT_SYNC_PLAN step 4 (04/12): the weekly "keep a copy in WhatsApp / Drive" bar on the home
 * screen. Extra safety only (the online copy is the main one). ✕ hides it for COPY_REMINDER_SNOOZE_MS.
 */
export const COPY_REMINDER_SNOOZE_MS = BACKUP_REMINDER_DAYS * 24 * 60 * 60 * 1000;
const SNOOZE_KEY = 'jk_copy_reminder_snooze';

export function showCopyReminder(lastBackupAt: string | null, recordCount: number, snoozedUntil: number, now: number = Date.now()): boolean {
  return now >= snoozedUntil && needsBackupReminder(lastBackupAt, recordCount, new Date(now));
}

/** Until when ✕ hid the bar on this device (0 = not hidden). */
export function copyReminderSnoozedUntil(): number {
  try {
    return Number(window.localStorage.getItem(SNOOZE_KEY) ?? 0) || 0;
  } catch {
    return 0;
  }
}

export function snoozeCopyReminder(now: number = Date.now()) {
  try {
    window.localStorage.setItem(SNOOZE_KEY, String(now + COPY_REMINDER_SNOOZE_MS));
  } catch {
    /* ignore */
  }
}
