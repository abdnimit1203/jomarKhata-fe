'use client';

/**
 * Right after signing in on a phone without a khata: is this an old user or a new one? (owner,
 * 23/12/2026: an old user must SEE that the khata is there, choose it, and go on to the app.)
 * - Old user, khata online → "আপনার আগের হিসাব পাওয়া গেছে": the newest copy is already chosen, the
 *   earlier ones are below it; one button brings it and opens the app.
 * - Old account, nothing online → said plainly, with the ways to find it (other email, backup file)
 *   next to "নতুন খাতা শুরু করুন".
 * - Account created just now → straight to the shop setup (`onNone`); its small link comes back here
 *   (`ask`).
 * - The device holds ANOTHER login's khata (`here`): the same screen, with this email's khata chosen.
 *   That khata is a choice too when it has entries, and stays as a safety copy if not chosen.
 * - Couldn't look (net / server) → try again. Never on to the setup questions, or an existing shop
 *   would start a second, empty khata.
 */
import React, { useEffect, useRef, useState } from 'react';
import { Check, Loader2 } from 'lucide-react';
import { useJomarkhata } from '@/context/JomarkhataContext';
import { RestoreFlow } from '@/components/settings/RestoreFlow';
import { NewerKhataError } from '@/lib/backup';
import { downloadCloudBackup, getCloudMeta, khataOwnerUnknown, khataWasReset, markInSync } from '@/lib/cloudBackup';
import { copySizeLabel, downloadEarlierCopy, listEarlierCopies } from '@/lib/earlierCopies';
import { formatBanglaDateTime, formatBanglaNumber } from '@/lib/format';
import { updateNow } from '@/lib/pwa';
import { forgetSyncState } from '@/lib/deltaSync';
import { FormError, MAIN_BUTTON, OnboardingFrame, TEXT_BUTTON } from './OnboardingFrame';

/** The newest online khata; the other choices are earlier copies, by their id. */
const NEWEST = 'newest';
/** The khata already on this device (another login's). */
const HERE = 'here';
interface Choice {
  id: string;
  savedAt: string;
  entries: number;
  size?: number;
  shop?: string;
}
type Stage = 'looking' | 'choose' | 'bringing' | 'none' | 'failed';

interface FindKhataProps {
  onNone: () => void;
  onBrought: () => void;
  ask?: boolean;
  here?: { shopName: string; entries: number; dataAt: string | null };
  /** Couldn't look now: go on with the khata on the device. */
  onLater?: () => void;
}

export function FindKhata({ onNone, onBrought, ask = false, here, onLater }: FindKhataProps) {
  const { actions, auth, signOut } = useJomarkhata();
  const user = auth.status === 'authenticated' ? auth.user : null;
  const [stage, setStage] = useState<Stage>('looking');
  const [choices, setChoices] = useState<Choice[]>([]);
  const [picked, setPicked] = useState(NEWEST);
  const [shopName, setShopName] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [newer, setNewer] = useState(false);
  const [onlineAt, setOnlineAt] = useState<string | null>(null);
  const [showFile, setShowFile] = useState(false);
  const running = useRef(false);

  const phoneIsNewer = (online: string | null | undefined) => !!here && here.entries > 0 && !!here.dataAt && (!online || Date.parse(here.dataAt) > Date.parse(online));

  const look = async () => {
    if (running.current) return;
    running.current = true;
    setStage('looking');
    setError(null);
    try {
      const meta = await getCloudMeta();
      // the list is an extra: if only it fails, the newest khata can still be brought
      const earlier = await listEarlierCopies().catch(() => []);
      const found: Choice[] = [
        ...(meta.exists ? [{ id: NEWEST, savedAt: meta.savedAt ?? new Date().toISOString(), entries: meta.entries ?? 0, size: meta.size, shop: meta.shopName }] : []),
        ...earlier,
      ];
      if (found.length && here && here.entries > 0) found.push({ id: HERE, savedAt: here.dataAt ?? '', entries: here.entries, shop: here.shopName });
      if (found.length) {
        setChoices(found);
        // Whose khata the phone holds isn't known and it has later entries: nothing is chosen for the
        // owner, or their newest entries would drop out of sight.
        setPicked(phoneIsNewer(meta.dataAt ?? meta.savedAt) && khataOwnerUnknown() ? '' : found[0].id);
        setOnlineAt(meta.dataAt ?? meta.savedAt ?? null);
        setShopName(meta.shopName || earlier[0]?.shopName || '');
        setStage('choose');
      } else if (user?.isNewAccount && !ask) onNone();
      else setStage('none');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'আপনার হিসাব খোঁজা যায়নি।');
      setStage('failed');
    } finally {
      running.current = false;
    }
  };
  const lookRef = useRef(look);
  useEffect(() => {
    void lookRef.current();
  }, []);

  /** The khata on this device becomes this email's khata; what was online stays there as an earlier copy. */
  const keepHere = () => {
    khataWasReset(); // also closes this screen (the khata is this account's now)
    void actions.syncOnline().catch(() => undefined);
  };

  const bring = async () => {
    if (picked === HERE) return keepHere();
    if (running.current) return;
    running.current = true;
    setStage('bringing');
    setError(null);
    try {
      // `applyNewerCloudCopy`, not `restoreBackup`: a shop whose paid time is over must still get its khata
      if (picked === NEWEST) {
        const copy = await downloadCloudBackup();
        await actions.applyNewerCloudCopy(copy.text, { quiet: true });
        markInSync(copy.meta.revision ?? 0, await actions.buildCloudBackupJson());
        forgetSyncState(); // the next round starts from this copy…
      } else {
        const { text } = await downloadEarlierCopy(picked);
        await actions.applyNewerCloudCopy(text, { quiet: true });
        khataWasReset(); // chosen on purpose: it becomes the khata everywhere; the server keeps the newest too
      }
      onBrought();
      void actions.syncOnline().catch(() => undefined); // …and brings the entries written after it
    } catch (err) {
      setError(err instanceof Error ? err.message : 'এই হিসাব আনা যায়নি।');
      // written by a newer app: an older copy must not replace it, update first
      setNewer(err instanceof NewerKhataError);
      setStage('choose');
    } finally {
      running.current = false;
    }
  };

  const otherAccount = (
    <button type="button" onClick={() => void signOut()} className={TEXT_BUTTON}>
      অন্য ইমেইল দিয়ে ঢুকুন
    </button>
  );

  if (stage === 'failed')
    return (
      <OnboardingFrame title="এখন হিসাব খোঁজা গেল না" subtitle={error} footer={otherAccount}>
        <p className="rounded-xl bg-secondary px-3.5 py-2.5 text-center text-sm text-ink">আগের হিসাব থাকলে তার কিছুই মুছে যায়নি।</p>
        <button type="button" onClick={() => void look()} className={MAIN_BUTTON}>
          আবার চেষ্টা করুন
        </button>
        {onLater && (
          <button type="button" onClick={onLater} className={SECOND_BUTTON}>
            পরে করব, এই ফোনের খাতা খুলুন
          </button>
        )}
      </OnboardingFrame>
    );

  if (stage === 'none' && here)
    return (
      <OnboardingFrame
        title="এই ইমেইলে আগের হিসাব নেই"
        subtitle={
          <>
            <b className="block font-semibold break-all text-ink">{user?.email}</b> এই ফোনে “{here.shopName}”-এর খাতা আছে, সেটা অন্য ইমেইলের।
          </>
        }
      >
        <button type="button" onClick={() => void signOut()} className={MAIN_BUTTON}>
          আগের ইমেইলে ঢুকুন
        </button>
        <button type="button" onClick={keepHere} className={SECOND_BUTTON}>
          এই খাতাই এই ইমেইলে রাখুন
        </button>
      </OnboardingFrame>
    );

  if (stage === 'none')
    return (
      <OnboardingFrame
        title="অনলাইনে আগের হিসাব নেই"
        subtitle={
          <>
            <b className="block font-semibold break-all text-ink">{user?.email}</b> এই ইমেইলে কোনো হিসাব জমা নেই।
          </>
        }
      >
        <button type="button" onClick={onNone} className={MAIN_BUTTON}>
          নতুন খাতা শুরু করুন
        </button>
        <div className="space-y-2 border-t border-border-strong/40 pt-4 text-center">
          <p className="text-sm font-semibold text-ink">আগে হিসাব রাখতেন?</p>
          <button type="button" onClick={() => void signOut()} className={SECOND_BUTTON}>
            অন্য ইমেইলে খুঁজুন
          </button>
          <button type="button" onClick={() => setShowFile((v) => !v)} aria-expanded={showFile} className={SECOND_BUTTON}>
            ব্যাকআপ ফাইল থেকে আনুন
          </button>
          {showFile && (
            <div className="rounded-xl bg-white p-3 text-left">
              <RestoreFlow />
            </div>
          )}
        </div>
      </OnboardingFrame>
    );

  if (stage === 'choose')
    return (
      <OnboardingFrame
        title="আপনার আগের হিসাব পাওয়া গেছে"
        subtitle={shopName ? `“${shopName}”-এর খাতা। কোনটা আনবেন, বেছে নিন।` : 'কোনটা আনবেন, বেছে নিন।'}
        footer={otherAccount}
      >
        <div role="radiogroup" aria-label="কোন হিসাব আনবেন" className="space-y-2">
          {choices.map((c, i) => {
            const on = picked === c.id;
            return (
              <button
                key={c.id}
                type="button"
                role="radio"
                aria-checked={on}
                onClick={() => setPicked(c.id)}
                className={`flex min-h-16 w-full items-center gap-3 rounded-2xl border px-4 py-3 text-left transition-colors ${
                  on ? 'border-primary bg-secondary' : 'border-border-strong/60 bg-white'
                }`}
              >
                <span className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full border ${on ? 'border-primary bg-primary text-on-primary' : 'border-border-strong'}`}>
                  {on && <Check className="h-4 w-4" />}
                </span>
                <span className="min-w-0 flex-1">
                  {i === 0 && <span className="mb-1 inline-block rounded-full bg-success-soft px-2.5 py-0.5 text-xs font-semibold text-success">সবচেয়ে নতুন</span>}
                  {c.id === HERE && <span className="mb-1 inline-block rounded-full bg-warning-soft px-2.5 py-0.5 text-xs font-semibold text-warning-ink">{khataOwnerUnknown() ? 'এই ফোনে আছে' : 'এই ফোনে আছে, অন্য ইমেইলের'}</span>}
                  {here && c.shop && <span className="block truncate text-base font-bold text-ink">{c.shop}</span>}
                  <span className={here ? 'block text-sm text-ink' : 'block text-base font-semibold text-ink'}>{c.savedAt ? formatBanglaDateTime(c.savedAt) : 'তারিখ জানা নেই'}</span>
                  <span className="block text-xs text-ink-muted">{[`${formatBanglaNumber(c.entries)}টা এন্ট্রি`, copySizeLabel(c.size)].filter(Boolean).join(' · ')}</span>
                </span>
              </button>
            );
          })}
        </div>
        {picked === HERE ? (
          <p className="rounded-xl bg-warning-soft px-3.5 py-2.5 text-sm text-warning-ink">এই ইমেইলের খাতার জায়গায় “{here?.shopName}” বসবে। বুঝতে না পারলে উপরেরটা নিন।</p>
        ) : picked !== '' && picked !== choices[0]?.id && (
          <p className="rounded-xl bg-warning-soft px-3.5 py-2.5 text-sm text-warning-ink">এটা পুরোনো কপি। এর পরে লেখা হিসাব খাতায় দেখাবে না। বুঝতে না পারলে উপরেরটা নিন।</p>
        )}
        {here && phoneIsNewer(onlineAt) && picked !== HERE && (
          <p className="rounded-xl bg-warning-soft px-3.5 py-2.5 text-sm text-warning-ink">এই ফোনের খাতায় পরের এন্ট্রি আছে। এটা আপনারই দোকান হলে ফোনেরটা নিন।</p>
        )}
        {here && here.entries > 0 && picked !== HERE && (
          <p className="rounded-xl bg-secondary px-3.5 py-2.5 text-sm text-ink">“{here.shopName}”-এর খাতার একটা কপি এই ফোনেই রাখা থাকবে।</p>
        )}
        <FormError>{error}</FormError>
        <button type="button" disabled={!picked && !newer} onClick={() => (newer ? updateNow() : void bring())} className={MAIN_BUTTON}>
          {newer ? 'অ্যাপ আপডেট করুন' : here ? 'এই খাতা খুলুন' : 'এই হিসাব আনুন'}
        </button>
      </OnboardingFrame>
    );

  return (
    <OnboardingFrame
      title={stage === 'bringing' ? 'আপনার হিসাব আনা হচ্ছে' : 'আগের হিসাব আছে কিনা দেখা হচ্ছে'}
      subtitle="কয়েক সেকেন্ড লাগবে"
    >
      <p role="status" className="flex justify-center py-4">
        <Loader2 className="h-9 w-9 animate-spin text-primary-ink" />
        <span className="sr-only">অপেক্ষা করুন</span>
      </p>
    </OnboardingFrame>
  );
}

const SECOND_BUTTON = 'h-12 w-full rounded-xl border border-border-strong bg-white text-base font-medium text-ink transition-colors hover:bg-canvas';
