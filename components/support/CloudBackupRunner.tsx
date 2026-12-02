'use client';

/**
 * Automatic cloud backup: ~20 seconds after the khata changes (and on start), if signed in, online,
 * in the real khata and auto backup is on → upload a fresh copy. Silent; failures retry on the next
 * change, when the internet comes back, or when the app is opened again.
 *
 * Less traffic (owner, 2026-12-02):
 * - nothing is uploaded when the khata is the same as the last online copy (`saveOnlineIfChanged`);
 * - auto uploads keep AUTO_GAP_MS apart, so 20 quick entries make one or two uploads, not twenty;
 * - when the app goes to the background (closed / switched away) a pending change is saved at once;
 * - entries that have waited a day without going online show a small "এখন রাখুন" bar.
 */
import { useEffect, useRef, useState } from 'react';
import { CloudAlert, CloudUpload } from 'lucide-react';
import { useJomarkhata } from '@/context/JomarkhataContext';
import {
  CLOUD_BASE_EVENT,
  CloudConflictError,
  autoUploadWaitMs,
  cloudAutoEnabled,
  cloudReminderDue,
  lastCloudBackupAt,
  pullIfNewer,
  saveOnlineIfChanged,
} from '@/lib/cloudBackup';
import { khataStats } from '@/lib/khataStats';

const DELAY_MS = 20_000;

export function CloudBackupRunner() {
  const { data, mode, auth, actions, navigate, activeSheet } = useJomarkhata();
  const sheetOpen = activeSheet.type !== 'none';
  const dirty = useRef(true); // first run after opening the app (skipped if nothing changed)
  const busy = useRef(false);
  const signedIn = auth.status === 'authenticated';
  // Another phone saved a newer copy: stop auto-saving (it would be refused anyway) and tell the owner.
  const [conflict, setConflict] = useState(false);
  // Re-check the reminder after each attempt (it reads the last save time from storage).
  const [, setTick] = useState(0);
  const [saving, setSaving] = useState(false);
  const runRef = useRef<(urgent: boolean) => Promise<void>>(async () => {});

  useEffect(() => {
    const clear = () => setConflict(false);
    window.addEventListener(CLOUD_BASE_EVENT, clear);
    return () => window.removeEventListener(CLOUD_BASE_EVENT, clear);
  }, []);

  useEffect(() => {
    dirty.current = true;
  }, [data]);

  // Multi-device step 1 (owner, 2026-12-03): when the app opens or comes back to the front, check the
  // online copy first. Newer there and nothing new on this phone → bring it in (e.g. the shop name
  // changed on the PC). Never while a form/sheet is open, so nothing changes under the owner's hands.
  const sheetOpenRef = useRef(sheetOpen);
  const actionsRef = useRef(actions);
  useEffect(() => {
    sheetOpenRef.current = sheetOpen;
    actionsRef.current = actions;
  }, [sheetOpen, actions]);
  useEffect(() => {
    if (!signedIn || mode !== 'real' || conflict) return;
    let stopped = false;
    const check = async () => {
      if (stopped || busy.current || !navigator.onLine || sheetOpenRef.current) return;
      busy.current = true;
      try {
        await pullIfNewer(
          () => actionsRef.current.buildCloudBackupJson(),
          (text) => actionsRef.current.applyNewerCloudCopy(text),
        );
      } catch {
        /* offline / server busy: checked again next time the app comes to the front */
      } finally {
        busy.current = false;
      }
    };
    void check();
    const onVisible = () => document.visibilityState === 'visible' && void check();
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      stopped = true;
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [signedIn, mode, conflict]);

  useEffect(() => {
    if (!signedIn || mode !== 'real' || !data || conflict) return;
    let gapTimer: number | undefined;
    /** urgent = app is closing or the owner tapped "এখন রাখুন": skip the gap between uploads. */
    const run = async (urgent: boolean) => {
      if (!dirty.current || busy.current || !navigator.onLine || (!urgent && !cloudAutoEnabled())) return;
      const wait = urgent ? 0 : autoUploadWaitMs();
      if (wait > 0) {
        window.clearTimeout(gapTimer);
        gapTimer = window.setTimeout(() => void run(false), wait);
        return;
      }
      busy.current = true;
      dirty.current = false;
      try {
        await saveOnlineIfChanged(() => actions.buildCloudBackupJson(), data);
      } catch (err) {
        if (err instanceof CloudConflictError) setConflict(true);
        dirty.current = true; // try again later
      } finally {
        busy.current = false;
        setTick((n) => n + 1);
      }
    };
    runRef.current = run;
    const onOnline = () => void run(false);
    const onHide = () => document.visibilityState === 'hidden' && cloudAutoEnabled() && void run(true);
    const timer = window.setTimeout(() => void run(false), DELAY_MS);
    window.addEventListener('online', onOnline);
    document.addEventListener('visibilitychange', onHide);
    return () => {
      window.clearTimeout(timer);
      window.clearTimeout(gapTimer);
      window.removeEventListener('online', onOnline);
      document.removeEventListener('visibilitychange', onHide);
    };
  }, [signedIn, mode, actions, data, conflict]);

  if (conflict) {
    return (
      <div role="alert" className="fixed inset-x-3 bottom-20 z-40 mx-auto max-w-md rounded-2xl bg-warning-soft p-3 shadow-card lg:bottom-6">
        <p className="flex items-start gap-2 text-sm font-semibold text-warning-ink">
          <CloudAlert className="mt-0.5 h-5 w-5 shrink-0" />
          <span>অনলাইনে অন্য ফোন থেকে রাখা নতুন খাতা আছে। এই ফোনের খাতা এখন অনলাইনে রাখা হচ্ছে না।</span>
        </p>
        <button
          type="button"
          onClick={() => navigate('settings')}
          className="mt-2 h-10 w-full rounded-xl bg-warning-ink text-sm font-bold text-white"
        >
          দেখুন ও ঠিক করুন
        </button>
      </div>
    );
  }

  if (!signedIn || mode !== 'real' || !data || !cloudReminderDue(khataStats(data), lastCloudBackupAt())) return null;
  const offline = typeof navigator !== 'undefined' && navigator.onLine === false;
  const save = async () => {
    setSaving(true);
    dirty.current = true;
    await runRef.current(true);
    setSaving(false);
  };
  return (
    <div role="status" className="fixed inset-x-3 bottom-20 z-40 mx-auto flex max-w-md items-center gap-2 rounded-2xl bg-secondary p-3 shadow-card lg:bottom-6">
      <CloudUpload className="h-5 w-5 shrink-0 text-primary-ink" />
      <span className="flex-1 text-sm font-semibold text-primary-ink">নতুন হিসাব এখনো অনলাইনে রাখা হয়নি।</span>
      <button
        type="button"
        onClick={save}
        disabled={saving || offline}
        className="h-9 shrink-0 rounded-xl bg-primary px-3 text-sm font-bold text-on-primary disabled:opacity-60"
      >
        {offline ? 'ইন্টারনেট নেই' : saving ? 'রাখা হচ্ছে…' : 'এখন রাখুন'}
      </button>
    </div>
  );
}
