'use client';

/**
 * Automatic cloud backup: ~20 seconds after the khata changes (and on start), if signed in, online,
 * in the real khata and auto backup is on → upload a fresh copy. Silent; failures retry on the next
 * change, when the internet comes back, or when the app is opened again.
 *
 * Less traffic (owner, 2026-12-02):
 * - nothing is uploaded when the khata is the same as the last online copy (`saveOnlineIfChanged`);
 * - auto uploads keep AUTO_GAP_MS (20 min) apart, so a busy hour makes about three uploads, not twenty;
 * - when the app goes to the background (closed / switched away) a pending change is saved at once;
 * - entries that have waited a day without going online show a small "এখন রাখুন" bar.
 *
 * FE-1 step ka (owner, 2026-12-04): when the online copy is not the one this phone last matched
 * (another phone, another account, or a bigger online khata), auto saving STOPS and the bar asks
 * "কোন খাতা রাখবেন?" (CloudChoice). Never forced. ✕ hides it for this session only; it comes back
 * when the app is opened again. Writing entries on the phone is never blocked.
 */
import { useEffect, useRef, useState } from 'react';
import { CloudUpload, X } from 'lucide-react';
import { useJomarkhata } from '@/context/JomarkhataContext';
import {
  CLOUD_BASE_EVENT,
  autoUploadWaitMs,
  cloudAutoEnabled,
  cloudReminderDue,
  lastInSyncAt,
  joinDepsFrom,
  pullIfNewer,
  saveOnlineSafely,
  type CloudMeta,
  type ConflictReason,
} from '@/lib/cloudBackup';
import { khataStats } from '@/lib/khataStats';
import { khataWriteCount } from '@/db/writeCounter';
import { CloudChoice } from '@/components/settings/CloudChoice';

const DELAY_MS = 20_000;

export function CloudBackupRunner() {
  const { data, mode, auth, actions, activeSheet, showToast } = useJomarkhata();
  const sheetOpen = activeSheet.type !== 'none';
  const dirty = useRef(true); // first run after opening the app (skipped if nothing changed)
  const busy = useRef(false);
  const signedIn = auth.status === 'authenticated';
  // The online save stopped and asks "কোন খাতা রাখবেন?" (FE-1 Q1/Q2/Q5). Auto saving and pulling
  // stay off until the owner chooses (here or in settings → CLOUD_BASE_EVENT clears it).
  const [question, setQuestion] = useState<{ cloud: CloudMeta; reason: ConflictReason } | null>(null);
  const conflict = question !== null;
  // ✕ on the bar: hidden for this session only (Q8). A new app start mounts this again.
  const [hidden, setHidden] = useState(false);
  // Re-check the reminder after each attempt (it reads the last save time from storage).
  const [, setTick] = useState(0);
  const [saving, setSaving] = useState(false);
  /** What one save attempt did, so the "এখন রাখুন" button can say it (it used to stay silent). */
  type RunResult = 'saved' | 'same' | 'skipped' | 'failed' | 'stopped';
  const runRef = useRef<(urgent: boolean) => Promise<RunResult>>(async () => 'skipped');

  useEffect(() => {
    const clear = () => setQuestion(null);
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
      let decision: Awaited<ReturnType<typeof pullIfNewer>> | null = null;
      try {
        decision = await pullIfNewer(
          () => actionsRef.current.buildCloudBackupJson(),
          (text, unchangedSince) => {
            // a form opened during the download: don't change the khata under the owner's hands
            if (sheetOpenRef.current) return Promise.reject(Object.assign(new Error('form open'), { name: 'PhoneChangedError' }));
            return actionsRef.current.applyNewerCloudCopy(text, { unchangedSince });
          },
          khataWriteCount,
        );
      } catch {
        /* offline / server busy: checked again next time the app comes to the front */
      } finally {
        busy.current = false;
      }
      // newer elsewhere AND new entries here (e.g. PC + phone): join them now (ADR 0001), not later
      if (decision === 'both_changed' && !stopped) {
        dirty.current = true;
        void runRef.current(true);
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
    const run = async (urgent: boolean): Promise<RunResult> => {
      if (!dirty.current || busy.current || !navigator.onLine || (!urgent && !cloudAutoEnabled())) return 'skipped';
      const wait = urgent ? 0 : autoUploadWaitMs();
      if (wait > 0) {
        window.clearTimeout(gapTimer);
        gapTimer = window.setTimeout(() => void run(false), wait);
        return 'skipped';
      }
      busy.current = true;
      dirty.current = false;
      let result: RunResult = 'failed';
      try {
        const r = await saveOnlineSafely(() => actions.buildCloudBackupJson(), data, {
          onlyIfChanged: true,
          join: joinDepsFrom(actions.applyNewerCloudCopy, () => sheetOpenRef.current),
        });
        if (r.result === 'ask') {
          setQuestion({ cloud: r.cloud, reason: r.reason });
          dirty.current = true;
          result = 'stopped';
        } else if (r.result === 'changed_meanwhile') {
          dirty.current = true; // a new entry (or an open form) during the join: next time
          result = 'skipped';
        } else {
          result = r.result === 'same' ? 'same' : 'saved';
        }
      } catch {
        dirty.current = true; // offline / server busy: try again later
      } finally {
        busy.current = false;
        setTick((n) => n + 1);
      }
      return result;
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

  if (question) {
    if (hidden) return null;
    return (
      <div role="alert" className="fixed inset-x-3 bottom-20 z-40 mx-auto max-h-[75vh] max-w-md overflow-y-auto rounded-2xl bg-warning-soft p-3 shadow-card lg:bottom-6">
        <button
          type="button"
          aria-label="বন্ধ করুন"
          onClick={() => setHidden(true)}
          className="float-right -mr-1 -mt-1 flex h-8 w-8 items-center justify-center rounded-lg text-warning-ink"
        >
          <X className="h-4 w-4" />
        </button>
        <CloudChoice cloud={question.cloud} reason={question.reason} />
      </div>
    );
  }

  if (!signedIn || mode !== 'real' || !data || !cloudReminderDue(khataStats(data), lastInSyncAt())) return null;
  const offline = typeof navigator !== 'undefined' && navigator.onLine === false;
  const save = async () => {
    setSaving(true);
    dirty.current = true;
    // a background check may be running: wait for it (up to ~10 s) instead of doing nothing
    for (let i = 0; i < 20 && busy.current; i++) await new Promise((r) => window.setTimeout(r, 500));
    const result = await runRef.current(true);
    setSaving(false);
    if (result === 'saved') showToast('খাতা অনলাইনে রাখা হয়েছে ✓');
    else if (result === 'same') showToast('সব হিসাব আগেই অনলাইনে আছে ✓');
    else if (result === 'failed') showToast('অনলাইনে রাখা যায়নি। নেট দেখে আবার চাপুন।', 'error');
    else if (result === 'skipped') showToast('একটু পরে আবার চাপুন।', 'info');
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
