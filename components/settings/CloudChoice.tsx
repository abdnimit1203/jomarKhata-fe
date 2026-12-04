'use client';

/**
 * "কোন খাতা রাখবেন?" (FE-1 Q7, owner 2026-12-04). Shown when an online save stopped because the
 * online copy is not the one this phone last matched (another phone, another account, or a bigger
 * online khata). Used by the bottom bar (CloudBackupRunner) and Settings → ব্যাকআপ, same rule both.
 * - [এই ফোনের খাতা রাখুন]: this phone's khata goes online; the server keeps the replaced online copy.
 * - [অনলাইনের খাতা আনুন]: the online khata replaces this phone's (restore keeps a safety copy here).
 * Each asks yes/no first. Writing entries on the phone is never blocked meanwhile.
 */
import React, { useState } from 'react';
import { useJomarkhata } from '@/context/JomarkhataContext';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { KhataCompare } from '@/components/settings/KhataCompare';
import { downloadCloudBackup, markInSync, saveOnline, type CloudMeta, type ConflictReason } from '@/lib/cloudBackup';
import { khataStats } from '@/lib/khataStats';

export const CHOICE_HEADLINE: Record<ConflictReason, string> = {
  other_phone: '⚠️ অন্য একটা ফোনেও এই খাতায় লেখা হয়েছে।',
  other_account: '⚠️ এই ফোনের খাতাটা অন্য একটা account-এর। এই account-এর অনলাইনেও একটা খাতা আছে।',
  online_bigger: '⚠️ অনলাইনে এই ফোনের চেয়ে বেশি হিসাব আছে।',
};

export function CloudChoice({ cloud, reason, onDone }: { cloud: CloudMeta; reason: ConflictReason; onDone?: () => void }) {
  const { data, actions, showToast } = useJomarkhata();
  const [confirm, setConfirm] = useState<'phone' | 'online' | null>(null);
  const [busy, setBusy] = useState(false);
  if (!data) return null;

  const keepPhone = async () => {
    setBusy(true);
    try {
      await saveOnline(() => actions.buildCloudBackupJson(), data, { force: true });
      showToast('এই ফোনের খাতা অনলাইনে রাখা হলো। আগের অনলাইন খাতাটা সার্ভারে পুরোনো কপি হিসেবে আছে।');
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
      await actions.applyNewerCloudCopy(text, { message: 'অনলাইনের খাতা আনা হলো। এই ফোনের আগের খাতার একটা নিরাপদ কপি ফোনে রাখা আছে।' });
      markInSync(meta.revision ?? cloud.revision ?? 0, await actions.buildCloudBackupJson());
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
        otherLabel="অনলাইনে"
        warning="এই ফোনের খাতায় পরের এন্ট্রি আছে।"
      />
      <p className="text-xs text-warning-ink">কোন খাতা রাখবেন? বাছাই না করা পর্যন্ত অনলাইনে রাখা বন্ধ থাকবে। ফোনে হিসাব লেখা চলবে।</p>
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
          অনলাইনের খাতা আনুন
        </button>
      </div>
      <ConfirmDialog
        open={confirm === 'phone'}
        tone="primary"
        title="এই ফোনের খাতা রাখবেন?"
        description="অনলাইনের খাতার জায়গায় এই ফোনের খাতা যাবে। অনলাইনের আগের খাতাটা সার্ভারে পুরোনো কপি হিসেবে থেকে যাবে।"
        confirmLabel={busy ? 'রাখা হচ্ছে…' : 'হ্যাঁ, এই ফোনেরটা রাখুন'}
        cancelLabel="না"
        isSubmitting={busy}
        onCancel={() => setConfirm(null)}
        onConfirm={keepPhone}
      />
      <ConfirmDialog
        open={confirm === 'online'}
        tone="primary"
        title="অনলাইনের খাতা আনবেন?"
        description="এই ফোনের খাতার জায়গায় অনলাইনের খাতা আসবে। এই ফোনের খাতার একটা নিরাপদ কপি ফোনেই রাখা থাকবে।"
        confirmLabel={busy ? 'আনা হচ্ছে…' : 'হ্যাঁ, অনলাইনেরটা আনুন'}
        cancelLabel="না"
        isSubmitting={busy}
        onCancel={() => setConfirm(null)}
        onConfirm={takeOnline}
      />
    </div>
  );
}
