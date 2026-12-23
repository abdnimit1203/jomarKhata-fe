'use client';

/**
 * Automatic online copy: ~20 seconds after the khata changes (and on start / back to the front), if
 * signed in, online, in the real khata and auto is on → one sync round. Silent; failures retry on
 * the next change, when the internet comes back, or when the app is opened again.
 *
 * Less traffic (owner, 2026-12-02):
 * - nothing is sent when nothing changed (no pending rows);
 * - auto sends keep AUTO_GAP_MS (20 min) apart, so a busy hour makes about three uploads, not twenty;
 * - when the app goes to the background (closed / switched away) a pending change is saved at once;
 * - entries that have waited a day without going online show a small "এখন রাখুন" bar.
 *
 * Efficient sync 2ঘ (owner, 2026-12-04, docs/plans/EFFICIENT_SYNC_PLAN.md): every round is
 * `actions.syncOnline` (lib/deltaSync.ts): only changed rows travel, as pieces; other devices' pieces
 * are joined in (ADR 0001). The whole khata goes online only once a day, after a reset, or on a
 * device's first round.
 *
 * Another account's khata on this device (Q5): the round stops and the bar asks "কোন খাতা রাখবেন?"
 * (CloudChoice). ✕ hides it for this session only. Writing entries on the phone is never blocked.
 */
import { useEffect, useRef, useState } from 'react';
import { CloudUpload, LogIn, RefreshCw, X } from 'lucide-react';
import { useJomarkhata } from '@/context/JomarkhataContext';
import {
  CLOUD_BASE_EVENT,
  SignInAgainError,
  autoUploadWaitMs,
  cloudAutoEnabled,
  cloudReminderDue,
  getCloudMeta,
  lastInSyncAt,
  type CloudMeta,
  type ConflictReason,
} from '@/lib/cloudBackup';
import { NewerKhataError } from '@/lib/backup';
import { khataStats } from '@/lib/khataStats';
import { updateNow } from '@/lib/pwa';
import { AuthScreen } from '@/components/onboarding/AuthScreen';
import { CloudChoice } from '@/components/settings/CloudChoice';
import { SYNC_DONE_EVENT, SYNC_NOW_EVENT } from './SyncNowBar';

const DELAY_MS = 20_000;

export function CloudBackupRunner() {
  const { data, mode, auth, actions, activeSheet, showToast, completeSignIn } = useJomarkhata();
  const sheetOpen = activeSheet.type !== 'none';
  const dirty = useRef(true); // first run after opening the app
  const busy = useRef(false);
  const signedIn = auth.status === 'authenticated';
  // Another account's khata on this device (Q5): the round stops and asks "কোন খাতা রাখবেন?".
  // Auto sync stays off until the owner chooses (here or in settings → CLOUD_BASE_EVENT clears it).
  const [question, setQuestion] = useState<{ cloud: CloudMeta; reason: ConflictReason } | null>(null);
  const conflict = question !== null;
  // ✕ on the bar: hidden for this session only (Q8). A new app start mounts this again.
  const [hidden, setHidden] = useState(false);
  // Re-check the reminder after each attempt (it reads the last save time from storage).
  const [, setTick] = useState(0);
  const [saving, setSaving] = useState(false);
  // Another device uses a newer app: nothing travels until this one is updated (lib/backup KHATA_FORMAT).
  const [outdated, setOutdated] = useState(false);
  // Google ended the sign-in on this phone: entries stay here and wait until the owner signs in again.
  const [signInAgain, setSignInAgain] = useState(false);
  const [loginOpen, setLoginOpen] = useState(false);
  /** What one round did, so the "এখন রাখুন" button can say it. */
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

  const sheetOpenRef = useRef(sheetOpen);
  const actionsRef = useRef(actions);
  useEffect(() => {
    sheetOpenRef.current = sheetOpen;
    actionsRef.current = actions;
  }, [sheetOpen, actions]);

  /**
   * One sync round (efficient sync 2ঘ, `actions.syncOnline`): other devices' entries come in, this
   * device's changed rows go out. Never writes while a form is open (→ tried again later).
   */
  const round = async (): Promise<RunResult> => {
    if (busy.current || !navigator.onLine) return 'skipped';
    busy.current = true;
    dirty.current = false;
    let result: RunResult = 'failed';
    try {
      const r = await actionsRef.current.syncOnline({ busy: () => sheetOpenRef.current });
      setSignInAgain(false);
      if (r.result === 'ask') {
        const cloud = await getCloudMeta().catch((): CloudMeta => ({ exists: true }));
        setQuestion({ cloud, reason: 'other_account' });
        dirty.current = true;
        result = 'stopped';
      } else if (r.result === 'changed_meanwhile') {
        dirty.current = true; // a new entry (or an open form) while entries came in: next time
        result = 'skipped';
      } else {
        result = r.pushed > 0 || r.full ? 'saved' : 'same';
      }
    } catch (err) {
      if (err instanceof NewerKhataError) setOutdated(true);
      if (err instanceof SignInAgainError) setSignInAgain(true);
      dirty.current = true; // offline / server busy: try again later
    } finally {
      busy.current = false;
      setTick((n) => n + 1);
    }
    return result;
  };

  // When the app opens or comes back to the front: a round at once (e.g. the PC wrote meanwhile),
  // without waiting for the gap between automatic sends.
  useEffect(() => {
    if (!signedIn || mode !== 'real' || conflict) return;
    const check = () => {
      if (!sheetOpenRef.current) void round();
    };
    check();
    const onVisible = () => document.visibilityState === 'visible' && check();
    document.addEventListener('visibilitychange', onVisible);
    return () => document.removeEventListener('visibilitychange', onVisible);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [signedIn, mode, conflict]);

  // After a change: a round ~20 s later, at most one automatic send per AUTO_GAP_MS (20 min).
  useEffect(() => {
    if (!signedIn || mode !== 'real' || !data || conflict) return;
    let gapTimer: number | undefined;
    /** urgent = app is closing or the owner tapped "এখন রাখুন": skip the gap. */
    const run = async (urgent: boolean): Promise<RunResult> => {
      if (!dirty.current || busy.current || !navigator.onLine || (!urgent && !cloudAutoEnabled())) return 'skipped';
      const wait = urgent ? 0 : autoUploadWaitMs();
      if (wait > 0) {
        window.clearTimeout(gapTimer);
        gapTimer = window.setTimeout(() => void run(false), wait);
        return 'skipped';
      }
      return round();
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
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [signedIn, mode, data, conflict]);

  /** "এখন রাখুন" / home "অনলাইনে রাখুন": send now (no gap), bring others' entries in, say what happened. */
  const syncNow = async () => {
    setSaving(true);
    dirty.current = true;
    // a background check may be running: wait for it (up to ~10 s) instead of doing nothing
    for (let i = 0; i < 20 && busy.current; i++) await new Promise((r) => window.setTimeout(r, 500));
    const result = await runRef.current(true);
    setSaving(false);
    window.dispatchEvent(new Event(SYNC_DONE_EVENT));
    if (result === 'saved') showToast('খাতা অনলাইনে রাখা হয়েছে ✓');
    else if (result === 'same') showToast('সব হিসাব আগেই অনলাইনে আছে ✓');
    else if (result === 'failed') showToast('অনলাইনে রাখা যায়নি। নেট দেখে আবার চাপুন।', 'error');
    else if (result === 'skipped') showToast('একটু পরে আবার চাপুন।', 'info');
  };
  const syncNowRef = useRef(syncNow);
  useEffect(() => {
    syncNowRef.current = syncNow;
  });
  useEffect(() => {
    const onAsk = () => void syncNowRef.current();
    window.addEventListener(SYNC_NOW_EVENT, onAsk);
    return () => window.removeEventListener(SYNC_NOW_EVENT, onAsk);
  }, []);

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

  if (loginOpen) {
    return (
      <div className="fixed inset-0 z-[60] overflow-y-auto">
        <AuthScreen
          onBack={() => setLoginOpen(false)}
          onSignedIn={async (state) => {
            await completeSignIn(state);
            setLoginOpen(false);
            setSignInAgain(false);
            void round();
          }}
        />
      </div>
    );
  }
  if (signInAgain) {
    return (
      <div role="alert" className="fixed inset-x-3 bottom-20 z-40 mx-auto flex max-w-md items-center gap-3 rounded-2xl bg-warning-soft p-3 shadow-card lg:bottom-6">
        <p className="flex-1 text-sm font-semibold text-warning-ink">সব হিসাব এই ফোনে নিরাপদ আছে। অনলাইনে রাখতে আবার লগইন করুন।</p>
        <button
          type="button"
          onClick={() => setLoginOpen(true)}
          className="flex h-11 shrink-0 items-center gap-1.5 rounded-xl bg-primary px-3.5 text-sm font-bold text-on-primary"
        >
          <LogIn className="h-4 w-4" /> লগইন
        </button>
      </div>
    );
  }

  if (outdated) {
    return (
      <div role="alert" className="fixed inset-x-3 bottom-20 z-40 mx-auto flex max-w-md items-center gap-3 rounded-2xl bg-warning-soft p-3 shadow-card lg:bottom-6">
        <p className="flex-1 text-sm font-semibold text-warning-ink">
          অ্যাপ আপডেট করুন। তার আগে নতুন হিসাব অনলাইনে যাবে না, তবে এই ফোনে নিরাপদ আছে।
        </p>
        <button
          type="button"
          onClick={updateNow}
          className="flex h-11 shrink-0 items-center gap-1.5 rounded-xl bg-primary px-3.5 text-sm font-bold text-on-primary"
        >
          <RefreshCw className="h-4 w-4" /> আপডেট
        </button>
      </div>
    );
  }

  if (!signedIn || mode !== 'real' || !data || !cloudReminderDue(khataStats(data), lastInSyncAt())) return null;
  const offline = typeof navigator !== 'undefined' && navigator.onLine === false;
  return (
    <div role="status" className="fixed inset-x-3 bottom-20 z-40 mx-auto flex max-w-md items-center gap-2 rounded-2xl bg-secondary p-3 shadow-card lg:bottom-6">
      <CloudUpload className="h-5 w-5 shrink-0 text-primary-ink" />
      <span className="flex-1 text-sm font-semibold text-primary-ink">নতুন হিসাব এখনো অনলাইনে রাখা হয়নি।</span>
      <button
        type="button"
        onClick={() => void syncNow()}
        disabled={saving || offline}
        className="h-9 shrink-0 rounded-xl bg-primary px-3 text-sm font-bold text-on-primary disabled:opacity-60"
      >
        {offline ? 'ইন্টারনেট নেই' : saving ? 'রাখা হচ্ছে…' : 'এখন রাখুন'}
      </button>
    </div>
  );
}
