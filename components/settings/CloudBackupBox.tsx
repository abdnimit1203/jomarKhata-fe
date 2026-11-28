'use client';

/** Settings → ব্যাকআপ: cloud copy status, "এখনই অনলাইনে রাখুন", and the auto on/off switch. */
import React, { useEffect, useState } from 'react';
import { Cloud, CloudUpload } from 'lucide-react';
import { useJomarkhata } from '@/context/JomarkhataContext';
import { useOnline } from '@/hooks/use-online';
import { cloudAutoEnabled, getCloudMeta, setCloudAuto, uploadCloudBackup } from '@/lib/cloudBackup';
import { formatBanglaDateTime } from '@/lib/format';

export function CloudBackupBox({ onLogin }: { onLogin?: () => void }) {
  const { auth, mode, data, actions, showToast } = useJomarkhata();
  const online = useOnline();
  const signedIn = auth.status === 'authenticated';
  const [savedAt, setSavedAt] = useState<string | null>(null);
  const [checked, setChecked] = useState(false);
  const [auto, setAuto] = useState(() => (typeof window === 'undefined' ? true : cloudAutoEnabled()));
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!signedIn || !online) return;
    let alive = true;
    getCloudMeta()
      .then((m) => alive && (setSavedAt(m.exists ? (m.savedAt ?? null) : null), setChecked(true)))
      .catch(() => alive && setChecked(true));
    return () => {
      alive = false;
    };
  }, [signedIn, online]);

  if (mode !== 'real' || !data) return null;

  if (!signedIn) {
    return (
      <div className="space-y-2 rounded-2xl bg-white p-3.5">
        <p className="flex items-center gap-2 text-sm font-bold text-ink">
          <Cloud className="h-5 w-5 text-success" /> অনলাইনে রাখা
        </p>
        <p className="text-sm text-ink-muted">লগইন করলে হিসাবের কপি নিজে থেকেই অনলাইনে থাকবে — ফোন হারালেও ফেরত পাবেন।</p>
        {onLogin && (
          <button type="button" onClick={onLogin} className="h-11 w-full rounded-2xl bg-primary text-sm font-bold text-on-primary">
            লগইন করুন
          </button>
        )}
      </div>
    );
  }

  const now = async () => {
    setBusy(true);
    try {
      setSavedAt(await uploadCloudBackup(await actions.buildCloudBackupJson(), data.businessProfile.shopName));
      showToast('খাতা অনলাইনে রাখা হয়েছে।');
    } catch (e) {
      showToast(e instanceof Error ? e.message : 'অনলাইনে রাখা যায়নি।', 'error');
    } finally {
      setBusy(false);
    }
  };

  // owner (29/11): one short line + one green button; details folded
  return (
    <div className="space-y-2 rounded-2xl bg-white p-3">
      <div className="flex items-center gap-2.5">
        <Cloud className="h-5 w-5 shrink-0 text-success" />
        <p className="min-w-0 flex-1 text-sm">
          <span className="block font-bold text-ink">অনলাইনে রাখা</span>
          <span className={savedAt ? 'text-success' : 'text-ink-muted'}>
            {savedAt ? `শেষ: ${formatBanglaDateTime(savedAt)}` : !online ? 'ইন্টারনেট নেই' : checked ? 'এখনও রাখা হয়নি' : 'দেখা হচ্ছে…'}
          </span>
        </p>
        <button
          type="button"
          disabled={busy || !online}
          onClick={now}
          className="flex h-10 shrink-0 items-center gap-1.5 rounded-xl bg-success px-3 text-sm font-bold text-on-primary disabled:opacity-50"
        >
          <CloudUpload className="h-4 w-4" /> {busy ? 'রাখা হচ্ছে…' : 'অনলাইনে রাখুন'}
        </button>
      </div>
      <label className="flex items-center gap-2 text-xs text-ink-muted">
        <input
          type="checkbox"
          checked={auto}
          onChange={(e) => {
            setAuto(e.target.checked);
            setCloudAuto(e.target.checked);
          }}
          className="h-4 w-4 accent-primary"
        />
        নেট থাকলে নিজে থেকেই রাখবে (নতুন ফোনে লগইন করলে খাতা ফেরত আসবে)
      </label>
    </div>
  );
}
