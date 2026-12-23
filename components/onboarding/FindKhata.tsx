'use client';

/**
 * Right after signing in on a phone without a khata (owner, 23/12/2026: never "ফিরিয়ে আনুন" and
 * "দোকানের নাম দিন" on one page): look whether this account already has a khata online.
 * - Yes → it is brought here by itself, the home screen opens and `onBrought` shows what came.
 * - No → `onNone`: a new shop, so the setup questions.
 * - Couldn't look (net / server) → say so and try again. Never on to the setup questions, or an
 *   existing shop would start a second, empty khata.
 */
import React, { useEffect, useRef, useState } from 'react';
import { Loader2 } from 'lucide-react';
import { useJomarkhata } from '@/context/JomarkhataContext';
import { downloadCloudBackup, getCloudMeta, markInSync, type CloudMeta } from '@/lib/cloudBackup';
import { forgetSyncState } from '@/lib/deltaSync';
import { MAIN_BUTTON, OnboardingFrame, TEXT_BUTTON } from './OnboardingFrame';

export function FindKhata({ onNone, onBrought }: { onNone: () => void; onBrought: (meta: CloudMeta) => void }) {
  const { actions, signOut } = useJomarkhata();
  const [found, setFound] = useState<CloudMeta | null>(null);
  const [error, setError] = useState<string | null>(null);
  const running = useRef(false);

  const look = async () => {
    if (running.current) return;
    running.current = true;
    setError(null);
    try {
      const meta = await getCloudMeta();
      if (!meta.exists) return onNone();
      setFound(meta);
      const copy = await downloadCloudBackup();
      // not `restoreBackup`: a shop whose paid time is over must still get its own khata back
      await actions.applyNewerCloudCopy(copy.text, { quiet: true });
      markInSync(copy.meta.revision ?? 0, await actions.buildCloudBackupJson());
      forgetSyncState(); // the next round starts from this copy…
      onBrought(copy.meta);
      void actions.syncOnline().catch(() => undefined); // …and brings the entries written after it
    } catch (err) {
      setError(err instanceof Error ? err.message : 'আপনার হিসাব আনা যায়নি।');
    } finally {
      running.current = false;
    }
  };
  const lookRef = useRef(look);
  useEffect(() => {
    void lookRef.current();
  }, []);

  if (error)
    return (
      <OnboardingFrame title="এখন হিসাব খোঁজা গেল না" subtitle={error}>
        <p className="rounded-xl bg-secondary px-3.5 py-2.5 text-center text-sm text-ink">আগের হিসাব থাকলে তার কিছুই মুছে যায়নি।</p>
        <button type="button" onClick={() => void look()} className={MAIN_BUTTON}>
          আবার চেষ্টা করুন
        </button>
        <button type="button" onClick={() => void signOut()} className={`w-full text-sm ${TEXT_BUTTON}`}>
          অন্য অ্যাকাউন্টে ঢুকুন
        </button>
      </OnboardingFrame>
    );

  return (
    <OnboardingFrame
      title={found ? 'আপনার হিসাব আনা হচ্ছে' : 'আপনার হিসাব খোঁজা হচ্ছে'}
      subtitle={found?.shopName ? `“${found.shopName}” পাওয়া গেছে` : 'কয়েক সেকেন্ড লাগবে'}
    >
      <p role="status" className="flex justify-center py-4">
        <Loader2 className="h-9 w-9 animate-spin text-primary-ink" />
        <span className="sr-only">অপেক্ষা করুন</span>
      </p>
    </OnboardingFrame>
  );
}
