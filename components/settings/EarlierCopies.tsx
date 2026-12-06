'use client';

/**
 * "আগের হিসাব" (FE-1 Q15, owner 2026-12-04): a plain list of earlier copies of this khata (date ·
 * entries). Tap one → see it next to this phone's khata → হ্যাঁ / না. No "ব্যাকআপ" / "অনলাইন" words.
 *
 * Bringing one back: first this phone's unsent entries go up (so the khata being replaced is kept
 * whole in the list too, and the choice can be undone), then the copy replaces the khata here (a
 * safety copy stays on the phone) and, as a reset, on every device.
 */
import React, { useState } from 'react';
import { FileText, History } from 'lucide-react';
import { useJomarkhata } from '@/context/JomarkhataContext';
import { useOnline } from '@/hooks/use-online';
import { khataWasReset } from '@/lib/cloudBackup';
import { COPY_REASON_LABEL, copySizeLabel, downloadEarlierCopy, listEarlierCopies, type EarlierCopy } from '@/lib/earlierCopies';
import { formatBanglaDateTime, formatBanglaNumber } from '@/lib/format';
import { khataStats, type KhataStats } from '@/lib/khataStats';
import type { AppDataSnapshot } from '@/services/jomarkhataService';
import { KhataCompare } from './KhataCompare';
import { printHtml } from '@/lib/dailyReport';
import { khataPdfHtml } from '@/lib/khataPdf';

export function EarlierCopies() {
  const { data, mode, auth, actions, showToast } = useJomarkhata();
  const online = useOnline();
  const [open, setOpen] = useState(false);
  const [list, setList] = useState<EarlierCopy[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [picked, setPicked] = useState<{ copy: EarlierCopy; text: string; stats: KhataStats; data: AppDataSnapshot } | null>(null);
  const [busy, setBusy] = useState(false);
  if (auth.status !== 'authenticated' || mode !== 'real' || !data) return null;

  const load = async () => {
    setError(null);
    setBusy(true);
    try {
      setList(await listEarlierCopies());
    } catch (e) {
      setError(e instanceof Error ? e.message : 'তালিকা আনা যায়নি।');
    } finally {
      setBusy(false);
    }
  };
  const toggle = () => {
    const next = !open;
    setOpen(next);
    setPicked(null);
    if (next) void load();
  };
  const see = async (copy: EarlierCopy) => {
    setError(null);
    setBusy(true);
    try {
      const { text, data: copyData } = await downloadEarlierCopy(copy.id);
      const snap = copyData as unknown as AppDataSnapshot;
      setPicked({ copy, text, stats: khataStats(snap), data: snap });
    } catch (e) {
      setError(e instanceof Error ? e.message : 'হিসাবটি আনা যায়নি।');
    } finally {
      setBusy(false);
    }
  };
  const bringBack = async () => {
    if (!picked) return;
    setBusy(true);
    setError(null);
    try {
      // this phone's unsent entries first: the khata replaced must be complete in the list (undo)
      const sent = await actions.syncOnline();
      if (sent.result !== 'synced') throw new Error('এই ফোনের নতুন হিসাব এখনো পাঠানো যায়নি। একটু পরে আবার চেষ্টা করুন।');
      await actions.applyNewerCloudCopy(picked.text, { message: `${formatBanglaDateTime(picked.copy.savedAt)}-এর হিসাব ফিরিয়ে আনা হয়েছে।` });
      khataWasReset(); // the brought-back khata becomes the khata on every device (not joined)
      void actions.syncOnline().catch(() => undefined);
      setPicked(null);
      setOpen(false);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'ফিরিয়ে আনা যায়নি। আপনার এখনকার হিসাব অক্ষত আছে।');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-2 rounded-2xl bg-white p-3">
      <button type="button" onClick={toggle} aria-expanded={open} className="flex w-full items-center gap-2.5 text-left">
        <History className="h-5 w-5 shrink-0 text-primary-ink" />
        <span className="min-w-0 flex-1 text-sm">
          <span className="block font-bold text-ink">আগের হিসাব</span>
        </span>
      </button>

      {open && (
        <div className="space-y-2">
          {!online && <p className="text-sm text-ink-muted">ইন্টারনেট লাগবে।</p>}
          {error && <p className="rounded-xl bg-danger-soft p-2.5 text-sm font-semibold text-danger">{error}</p>}
          {busy && !picked && <p className="text-sm text-ink-muted">দেখা হচ্ছে…</p>}

          {picked ? (
            <div className="space-y-2 rounded-xl bg-surface-muted p-2.5">
              <p className="text-sm font-bold text-ink">এই হিসাব ফিরিয়ে আনবেন?</p>
              <KhataCompare
                phone={khataStats(data)}
                other={picked.stats}
                otherLabel={`আগের হিসাব (${formatBanglaDateTime(picked.copy.savedAt)})`}
                warning="এই ফোনের খাতায় এর পরের হিসাব আছে। ফিরিয়ে আনলে সেগুলো খাতা থেকে সরে যাবে, তবে এখনকার খাতাও এই তালিকায় থেকে যাবে।"
              />
              <button
                type="button"
                onClick={() => printHtml(khataPdfHtml(picked.data, { copyAt: picked.copy.savedAt }))}
                className="flex h-10 w-full items-center justify-center gap-1.5 rounded-xl bg-tile-green-bg text-sm font-bold text-tile-green-fg"
              >
                <FileText className="h-4 w-4" /> PDF খাতা দেখুন
              </button>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  disabled={busy || !online}
                  onClick={bringBack}
                  className="h-11 rounded-xl bg-primary text-sm font-bold text-on-primary disabled:opacity-50"
                >
                  {busy ? 'আনা হচ্ছে…' : 'হ্যাঁ, এটা আনুন'}
                </button>
                <button type="button" disabled={busy} onClick={() => setPicked(null)} className="h-11 rounded-xl border border-border-strong bg-white text-sm font-bold text-ink">
                  না
                </button>
              </div>
            </div>
          ) : (
            list &&
            (list.length === 0 ? (
              <p className="text-sm text-ink-muted">এখনো কোনো আগের হিসাব নেই। প্রতিদিনের হিসাব নিজে থেকেই এখানে জমা হবে।</p>
            ) : (
              <ul className="divide-y divide-border rounded-xl border border-border">
                {list.map((c) => (
                  <li key={c.id}>
                    <button
                      type="button"
                      disabled={busy || !online}
                      onClick={() => void see(c)}
                      className="flex w-full items-center justify-between gap-2 px-3 py-2.5 text-left text-sm disabled:opacity-60"
                    >
                      <span className="min-w-0">
                        <span className="block font-semibold text-ink">{formatBanglaDateTime(c.savedAt)}</span>
                        <span className="block text-xs text-ink-muted">{COPY_REASON_LABEL[c.reason] ?? ''}</span>
                      </span>
                      <span className="shrink-0 text-xs font-semibold text-ink-muted">{[copySizeLabel(c.size), `${formatBanglaNumber(c.entries)}টা এন্ট্রি`].filter(Boolean).join(' · ')}</span>
                    </button>
                  </li>
                ))}
              </ul>
            ))
          )}
        </div>
      )}
    </div>
  );
}
