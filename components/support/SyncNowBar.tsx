'use client';

/**
 * Home screen, top (owner, 05/12/2026): when this device has entries not online yet, a small bar
 * "N টা নতুন হিসাব অনলাইনে যায়নি · অনলাইনে রাখুন". Automatic sends wait (gap between sends), so
 * the other phone / PC sees new entries late; the button sends at once AND brings the other
 * devices' entries in (one sync round).
 *
 * The round itself is run by CloudBackupRunner (it owns the busy guard, so two rounds never run
 * together): this bar asks with SYNC_NOW_EVENT and waits for SYNC_DONE_EVENT.
 */
import React, { useEffect, useState } from 'react';
import { CloudUpload } from 'lucide-react';
import { useJomarkhata } from '@/context/JomarkhataContext';
import { useOnline } from '@/hooks/use-online';
import { formatBanglaNumber } from '@/lib/format';

export const SYNC_NOW_EVENT = 'jk:sync-now';
export const SYNC_DONE_EVENT = 'jk:sync-done';

export function SyncNowBar() {
  const { data, mode, auth } = useJomarkhata();
  const online = useOnline();
  const [saving, setSaving] = useState(false);
  useEffect(() => {
    const done = () => setSaving(false);
    window.addEventListener(SYNC_DONE_EVENT, done);
    return () => window.removeEventListener(SYNC_DONE_EVENT, done);
  }, []);

  const pending = data?.pendingSyncCount ?? 0;
  if (auth.status !== 'authenticated' || mode !== 'real' || !data || pending === 0) return null;

  const send = () => {
    setSaving(true);
    window.dispatchEvent(new Event(SYNC_NOW_EVENT));
  };

  return (
    <div role="status" className="flex items-center gap-2 rounded-2xl bg-secondary px-3 py-2 text-sm font-semibold text-primary-ink">
      <CloudUpload className="h-5 w-5 shrink-0" />
      <span className="min-w-0 flex-1">{formatBanglaNumber(pending)}টা নতুন হিসাব অনলাইনে যায়নি</span>
      <button
        type="button"
        onClick={send}
        disabled={saving || !online}
        className="h-9 shrink-0 rounded-xl bg-primary px-3 text-sm font-bold text-on-primary disabled:opacity-60"
      >
        {!online ? 'ইন্টারনেট নেই' : saving ? 'রাখা হচ্ছে…' : 'অনলাইনে রাখুন'}
      </button>
    </div>
  );
}
