'use client';

/**
 * Automatic cloud backup: ~20 seconds after the khata changes (and on start), if signed in, online,
 * in the real khata and auto backup is on → upload a fresh copy. Silent; failures retry on the next
 * change, when the internet comes back, or when the app is opened again.
 */
import { useEffect, useRef, useState } from 'react';
import { CloudAlert } from 'lucide-react';
import { useJomarkhata } from '@/context/JomarkhataContext';
import { CLOUD_BASE_EVENT, CloudConflictError, cloudAutoEnabled, saveOnline } from '@/lib/cloudBackup';

const DELAY_MS = 20_000;

export function CloudBackupRunner() {
  const { data, mode, auth, actions, navigate } = useJomarkhata();
  const dirty = useRef(true); // first run after opening the app
  const busy = useRef(false);
  const signedIn = auth.status === 'authenticated';
  // Another phone saved a newer copy: stop auto-saving (it would be refused anyway) and tell the owner.
  const [conflict, setConflict] = useState(false);

  useEffect(() => {
    const clear = () => setConflict(false);
    window.addEventListener(CLOUD_BASE_EVENT, clear);
    return () => window.removeEventListener(CLOUD_BASE_EVENT, clear);
  }, []);

  useEffect(() => {
    dirty.current = true;
  }, [data]);

  useEffect(() => {
    if (!signedIn || mode !== 'real' || !data || conflict) return;
    const run = async () => {
      if (!dirty.current || busy.current || !navigator.onLine || !cloudAutoEnabled()) return;
      busy.current = true;
      dirty.current = false;
      try {
        await saveOnline(() => actions.buildCloudBackupJson(), data);
      } catch (err) {
        if (err instanceof CloudConflictError) setConflict(true);
        dirty.current = true; // try again later
      } finally {
        busy.current = false;
      }
    };
    const timer = window.setTimeout(run, DELAY_MS);
    window.addEventListener('online', run);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('online', run);
    };
  }, [signedIn, mode, actions, data, conflict]);

  if (!conflict) return null;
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
