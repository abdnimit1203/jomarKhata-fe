'use client';

/**
 * Settings → ব্যাকআপ: one status line + "এখন সিঙ্ক করুন" (asks হ্যাঁ / না first, owner 06/12/2026).
 * The auto on/off switch is `CloudAutoToggle`, folded under "আরও" in BackupSection.
 */
import React, { useEffect, useRef, useState } from 'react';
import { Cloud, RefreshCw } from 'lucide-react';
import { useJomarkhata } from '@/context/JomarkhataContext';
import { useOnline } from '@/hooks/use-online';
import { CLOUD_BASE_EVENT, cloudAutoEnabled, khataFromOtherAccount, getCloudMeta, lastCloudBackupAt, lastCloudError, setCloudAuto, type CloudMeta, type ConflictReason } from '@/lib/cloudBackup';
import { formatBanglaDateTime } from '@/lib/format';
import { khataStats } from '@/lib/khataStats';
import { CloudChoice } from '@/components/settings/CloudChoice';

export function CloudBackupBox({ onLogin }: { onLogin?: () => void }) {
  const { auth, mode, data, actions, showToast } = useJomarkhata();
  const online = useOnline();
  const signedIn = auth.status === 'authenticated';
  const [savedAt, setSavedAt] = useState<string | null>(null);
  const [checked, setChecked] = useState(false);
  const [busy, setBusy] = useState(false);
  const [ask, setAsk] = useState(false);
  // same rule as the auto save and logout (FE-1 step ka): the online copy isn't the one this phone
  // last matched → ask "কোন খাতা রাখবেন?" (never a one-tap overwrite)
  const [conflict, setConflict] = useState<{ cloud: CloudMeta; reason: ConflictReason } | null>(null);
  const [failed, setFailed] = useState(() => (typeof window === 'undefined' ? null : lastCloudError()));
  const entriesRef = useRef(0);
  useEffect(() => {
    entriesRef.current = data ? khataStats(data).entries : 0;
  }, [data]);

  useEffect(() => {
    const done = () => {
      setConflict(null);
      setSavedAt(lastCloudBackupAt());
    };
    window.addEventListener(CLOUD_BASE_EVENT, done);
    return () => window.removeEventListener(CLOUD_BASE_EVENT, done);
  }, []);

  useEffect(() => {
    if (!signedIn || !online) return;
    let alive = true;
    getCloudMeta()
      .then((m) => {
        if (!alive) return;
        setSavedAt(m.exists ? (m.savedAt ?? null) : null);
        setChecked(true);
        // This phone holds another account's khata and this account has one too: show the choice
        // right away (the same account's devices are joined by themselves, ADR 0001).
        if (m.exists && khataFromOtherAccount()) setConflict({ cloud: m, reason: 'other_account' });
      })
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
    setAsk(false);
    setBusy(true);
    try {
      // efficient sync 2ঘ: one round (bring in other devices' entries, send this device's)
      const r = await actions.syncOnline();
      if (r.result === 'ask') setConflict({ cloud: await getCloudMeta().catch((): CloudMeta => ({ exists: true })), reason: 'other_account' });
      else if (r.result === 'changed_meanwhile') showToast('একটু পরে আবার চাপুন।', 'info');
      else {
        setSavedAt(lastCloudBackupAt());
        setConflict(null);
        setFailed(null);
        showToast('সিঙ্ক হয়েছে।');
      }
    } catch (e) {
      setFailed(lastCloudError());
      showToast(e instanceof Error ? e.message : 'অনলাইনে রাখা যায়নি।', 'error');
    } finally {
      setBusy(false);
    }
  };

  // owner (06/12): one short line + one green "এখন সিঙ্ক করুন" that asks হ্যাঁ / না; nothing else
  return (
    <div id="cloud-backup" className="space-y-2 scroll-mt-24">
      <p className="flex items-center gap-2 text-sm">
        <Cloud className="h-4 w-4 shrink-0 text-success" />
        <span className={savedAt ? 'text-success' : 'text-ink-muted'}>
          {savedAt ? `শেষ সিঙ্ক: ${formatBanglaDateTime(savedAt)}` : !online ? 'ইন্টারনেট নেই' : checked ? 'এখনও সিঙ্ক হয়নি' : 'দেখা হচ্ছে…'}
        </span>
      </p>
      {ask ? (
        <div className="space-y-2 rounded-2xl bg-white p-3">
          <p className="text-sm font-bold text-ink">এখন সিঙ্ক করবেন?</p>
          <div className="grid grid-cols-2 gap-2">
            <button type="button" onClick={() => void now()} className="h-11 rounded-xl bg-success text-sm font-bold text-on-primary">
              হ্যাঁ
            </button>
            <button type="button" onClick={() => setAsk(false)} className="h-11 rounded-xl border border-border-strong bg-white text-sm font-bold text-ink">
              না
            </button>
          </div>
        </div>
      ) : (
        <button
          type="button"
          disabled={busy || !online}
          onClick={() => setAsk(true)}
          className="flex h-12 w-full items-center justify-center gap-2 rounded-2xl bg-success text-base font-bold text-on-primary disabled:opacity-50"
        >
          <RefreshCw className={`h-5 w-5 ${busy ? 'animate-spin' : ''}`} /> {busy ? 'সিঙ্ক হচ্ছে…' : 'এখন সিঙ্ক করুন'}
        </button>
      )}
      {failed && !conflict && (!savedAt || Date.parse(failed.at) > Date.parse(savedAt)) && (
        <p className="rounded-xl bg-danger-soft px-3 py-2 text-xs font-semibold text-danger">
          {formatBanglaDateTime(failed.at)}-এ সিঙ্ক হয়নি: {failed.message}
        </p>
      )}
      {conflict && (
        <div className="rounded-xl bg-warning-soft p-3">
          <CloudChoice cloud={conflict.cloud} reason={conflict.reason} />
        </div>
      )}
    </div>
  );
}

/** "নেট থাকলে নিজে থেকেই সিঙ্ক" on/off (folded under "আরও"). */
export function CloudAutoToggle() {
  const { auth, mode } = useJomarkhata();
  const [auto, setAuto] = useState(() => (typeof window === 'undefined' ? true : cloudAutoEnabled()));
  if (mode !== 'real' || auth.status !== 'authenticated') return null;
  return (
    <label className="flex items-center gap-2.5 text-sm font-semibold text-ink">
      <input
        type="checkbox"
        checked={auto}
        onChange={(e) => {
          setAuto(e.target.checked);
          setCloudAuto(e.target.checked);
        }}
        className="h-5 w-5 accent-primary"
      />
      নেট থাকলে নিজে থেকেই সিঙ্ক
    </label>
  );
}
