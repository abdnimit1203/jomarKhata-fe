'use client';

/**
 * "কোন খাতা রাখবেন?" (FE-1 Q5/Q7, owner 2026-12-04). Since ADR 0001 only for ANOTHER account's khata
 * on this phone (the same account's devices are joined by themselves). Used by the bottom bar
 * (CloudBackupRunner) and Settings → ব্যাকআপ.
 * - [এই ফোনের খাতা রাখুন]: this phone's khata goes online; the server keeps the replaced online copy.
 * - [অনলাইনের খাতা আনুন]: the online khata replaces this phone's (restore keeps a safety copy here).
 * Each asks yes/no first. Writing entries on the phone is never blocked meanwhile.
 */
import React, { useState } from 'react';
import { useJomarkhata } from '@/context/JomarkhataContext';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { KhataCompare } from '@/components/settings/KhataCompare';
import { downloadCloudBackup, khataWasReset, markInSync, type CloudMeta, type ConflictReason } from '@/lib/cloudBackup';
import { forgetSyncState } from '@/lib/deltaSync';
import { khataStats } from '@/lib/khataStats';

export const CHOICE_HEADLINE: Record<ConflictReason, string> = {
  other_account: '⚠️ এই ফোনে অন্য একটা অ্যাকাউন্টের খাতা আছে। এই অ্যাকাউন্টেরও একটা খাতা আছে।',
};

export function CloudChoice({ cloud, reason, onDone }: { cloud: CloudMeta; reason: ConflictReason; onDone?: () => void }) {
  const { data, actions, showToast } = useJomarkhata();
  const [confirm, setConfirm] = useState<'phone' | 'online' | null>(null);
  const [busy, setBusy] = useState(false);
  if (!data) return null;

  const keepPhone = async () => {
    setBusy(true);
    try {
      // this phone's khata replaces the account's online khata: a reset (new epoch), never joined
      khataWasReset();
      const r = await actions.syncOnline();
      if (r.result !== 'synced') throw new Error('অনলাইনে রাখা যায়নি। একটু পরে আবার চাপুন।');
      showToast('এই ফোনের খাতা রাখা হলো ✓');
      onDone?.();
    } catch (e) {
      showToast(e instanceof Error ? e.message : 'অনলাইনে রাখা যায়নি। নেট দেখে আবার চাপুন।', 'error');
    } finally {
      setBusy(false);
      setConfirm(null);
    }
  };

  const takeOnline = async () => {
    setBusy(true);
    try {
      const { text, meta } = await downloadCloudBackup();
      await actions.applyNewerCloudCopy(text, { message: 'অ্যাকাউন্টের খাতা আনা হলো। আগের খাতার একটা নিরাপদ কপি ফোনে রাখা আছে।' });
      markInSync(meta.revision ?? cloud.revision ?? 0, await actions.buildCloudBackupJson());
      forgetSyncState(); // the next round starts from this copy
      void actions.syncOnline().catch(() => undefined); // and brings in the pieces after it now
      onDone?.();
    } catch (e) {
      showToast(e instanceof Error ? e.message : 'অনলাইন থেকে আনা যায়নি। নেট দেখে আবার চাপুন।', 'error');
    } finally {
      setBusy(false);
      setConfirm(null);
    }
  };

  return (
    <div className="space-y-2">
      <p className="text-sm font-bold text-warning-ink">{CHOICE_HEADLINE[reason]}</p>
      <KhataCompare
        phone={khataStats(data)}
        other={{ entries: cloud.entries, dataAt: cloud.dataAt ?? cloud.savedAt }}
        otherLabel="এই অ্যাকাউন্টে"
        warning="এই ফোনের খাতায় পরের এন্ট্রি আছে।"
      />
      <p className="text-xs text-warning-ink">কোন খাতা রাখবেন? ফোনে হিসাব লেখা চলবে।</p>
      <div className="grid grid-cols-2 gap-2">
        <button
          type="button"
          disabled={busy}
          onClick={() => setConfirm('phone')}
          className="h-11 rounded-xl bg-primary px-2 text-sm font-bold text-on-primary disabled:opacity-60"
        >
          এই ফোনের খাতা রাখুন
        </button>
        <button
          type="button"
          disabled={busy}
          onClick={() => setConfirm('online')}
          className="h-11 rounded-xl bg-success px-2 text-sm font-bold text-on-primary disabled:opacity-60"
        >
          অ্যাকাউন্টের খাতা আনুন
        </button>
      </div>
      <ConfirmDialog
        open={confirm === 'phone'}
        tone="primary"
        title="এই ফোনের খাতা রাখবেন?"
        description="এই অ্যাকাউন্টে এই ফোনের খাতা থাকবে। অ্যাকাউন্টের আগের খাতাটা পরে ‘আগের হিসাব’ থেকে ফিরিয়ে আনা যাবে।"
        confirmLabel={busy ? 'রাখা হচ্ছে…' : 'হ্যাঁ, এই ফোনেরটা রাখুন'}
        cancelLabel="না"
        isSubmitting={busy}
        onCancel={() => setConfirm(null)}
        onConfirm={keepPhone}
      />
      <ConfirmDialog
        open={confirm === 'online'}
        tone="primary"
        title="অ্যাকাউন্টের খাতা আনবেন?"
        description="এই ফোনের খাতার জায়গায় এই অ্যাকাউন্টের খাতা আসবে। এই ফোনের খাতার একটা নিরাপদ কপি ফোনেই রাখা থাকবে।"
        confirmLabel={busy ? 'আনা হচ্ছে…' : 'হ্যাঁ, আনুন'}
        cancelLabel="না"
        isSubmitting={busy}
        onCancel={() => setConfirm(null)}
        onConfirm={takeOnline}
      />
    </div>
  );
}
