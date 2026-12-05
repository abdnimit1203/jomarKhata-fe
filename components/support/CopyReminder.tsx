'use client';

/**
 * Home screen, once a week (EFFICIENT_SYNC_PLAN step 4, 04/12): "keep a copy of the khata in WhatsApp
 * or Drive". Extra safety: the online copy is the main one. The button opens the phone's share sheet
 * (WhatsApp, Drive …) or downloads the file on a PC. ✕ hides it for 7 days. Replaces the old S8
 * download-only bar.
 */
import React, { useEffect, useState } from 'react';
import { Share2, X } from 'lucide-react';
import { useJomarkhata } from '@/context/JomarkhataContext';
import { copyReminderSnoozedUntil, showCopyReminder, snoozeCopyReminder } from '@/lib/backup-reminder';
import { shareOrDownload } from '@/lib/shareFile';
import { backupFileName } from '@/components/settings/BackupSection';

export function CopyReminder() {
  const { data, mode, auth, actions, showToast } = useJomarkhata();
  const [lastBackupAt, setLastBackupAt] = useState<string | null | undefined>(undefined);
  // read once on mount (the bar renders nothing until the last-copy date has loaded anyway)
  const [snoozedUntil, setSnoozedUntil] = useState(() => (typeof window === 'undefined' ? 0 : copyReminderSnoozedUntil()));
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    void actions.getLastBackupAt().then(setLastBackupAt);
  }, [actions]);

  if (mode !== 'real' || !data || lastBackupAt === undefined) return null;
  const entries = data.sales.length + data.purchases.length + data.expenses.length + data.dueTransactions.length;
  if (!showCopyReminder(lastBackupAt, entries, snoozedUntil)) return null;
  const signedIn = auth.status === 'authenticated';

  const keep = async () => {
    setBusy(true);
    try {
      const json = await actions.exportBackupJson();
      const r = await shareOrDownload(backupFileName(data.businessProfile.shopName), json, 'application/json');
      if (r === 'cancelled') return;
      setLastBackupAt(new Date().toISOString());
      showToast(r === 'shared' ? 'খাতার কপি রাখা হলো ✓' : 'খাতার কপি ফোনে নামানো হলো। WhatsApp বা Drive-এ নিজের কাছে পাঠিয়ে রাখুন।');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'কপি বানানো যায়নি।', 'error');
    } finally {
      setBusy(false);
    }
  };
  const later = () => {
    snoozeCopyReminder();
    setSnoozedUntil(copyReminderSnoozedUntil());
  };

  return (
    <div role="status" className="flex items-center gap-2 rounded-2xl bg-warning-soft px-3 py-2.5 text-sm font-semibold text-warning-ink">
      <span className="min-w-0 flex-1">
        <span className="block">খাতার কপি WhatsApp বা Drive-এ রাখুন</span>
        <span className="block text-xs font-medium">
          {signedIn ? 'বাড়তি নিরাপত্তা, সপ্তাহে একবার।' : 'লগইন নেই: ফোন হারালে হিসাবও হারাবে।'}
        </span>
      </span>
      <button
        type="button"
        onClick={keep}
        disabled={busy}
        className="flex shrink-0 items-center gap-1.5 rounded-full bg-white px-3 py-1.5 text-sm font-bold text-warning-ink shadow-sm disabled:opacity-60"
      >
        <Share2 className="h-4 w-4" /> {busy ? 'হচ্ছে…' : 'রাখুন'}
      </button>
      <button type="button" aria-label="এখন না" onClick={later} className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg">
        <X className="h-4 w-4" />
      </button>
    </div>
  );
}
