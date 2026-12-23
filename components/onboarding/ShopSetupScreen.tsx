'use client';

import React, { useEffect, useState } from 'react';
import { Boxes, Ellipsis, Flame, Pill, ShoppingBasket, Store, type LucideIcon } from 'lucide-react';
import { useJomarkhata } from '@/context/JomarkhataContext';
import { NumericInput } from '@/components/ui/NumericInput';
import { parseNumericInput } from '@/lib/format';
import { isValidBdMobile } from '@/services/jomarkhataService';
import { RestoreFlow } from '@/components/settings/RestoreFlow';
import { ReqStar } from '@/components/ui/RequiredHint';
import { PhoneInput } from '@/components/ui/PhoneInput';
import { FIELD, FormError, MAIN_BUTTON, OnboardingFrame, TEXT_BUTTON } from './OnboardingFrame';

const BUSINESS_TYPES: { value: string; icon: LucideIcon }[] = [
  { value: 'মুদি দোকান', icon: ShoppingBasket },
  { value: 'ফার্মেসি / ওষুধের দোকান', icon: Pill },
  { value: 'গ্যাস সিলিন্ডার দোকান', icon: Flame },
  { value: 'সাধারণ খুচরা', icon: Store },
  { value: 'পাইকারি', icon: Boxes },
  { value: 'অন্যান্য', icon: Ellipsis },
];
const STEPS = 3;

/**
 * S3 shop setup: starts an EMPTY real khata (D3), in three small steps: shop → owner → cash in hand.
 * Only shown when the signed-in account has no khata online (FindKhata looks first).
 * Required (owner, 2026-12-04): shop name, owner's name and mobile — the owner needs them to find and
 * help the shop. All of it can be changed later in সেটিংস → দোকানের তথ্য. Cash is optional.
 */
export function ShopSetupScreen({ onBack }: { onBack: () => void }) {
  const { actions, auth } = useJomarkhata();
  const [step, setStep] = useState(1);
  const [showOther, setShowOther] = useState(false);
  const [showRestore, setShowRestore] = useState(false);
  const [shopName, setShopName] = useState('');
  // the Google account's name is usually right; it can be typed over
  const [ownerName, setOwnerName] = useState(auth.status === 'authenticated' ? auth.user.displayName ?? '' : '');
  const [phone, setPhone] = useState('');
  const [businessType, setBusinessType] = useState('');
  const [cash, setCash] = useState('');
  const [bkash, setBkash] = useState('');
  const [nagad, setNagad] = useState('');
  const [bank, setBank] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const problem = (): string | null => {
    if (step === 1) return !shopName.trim() ? 'দোকানের নাম লিখুন।' : !businessType ? 'কীসের দোকান, একটা বেছে নিন।' : null;
    if (step === 2) {
      if (!ownerName.trim()) return 'মালিকের নাম লিখুন।';
      // the owner needs the shopkeeper's number (admin, support): required, 11 digits
      if (!phone.trim()) return 'দোকানির মোবাইল নম্বর দিন।';
      if (!isValidBdMobile(phone)) return 'সঠিক মোবাইল নম্বর লিখুন: ১১ সংখ্যা, ০১ দিয়ে শুরু।';
    }
    return null;
  };

  const next = async (e: React.FormEvent) => {
    e.preventDefault();
    const wrong = problem();
    setError(wrong);
    if (wrong) return;
    if (step < STEPS) return setStep(step + 1);
    setSaving(true);
    try {
      await actions.createShop({
        shopName,
        ownerName,
        phone,
        businessType,
        openingBalances: {
          cash: parseNumericInput(cash),
          bkash: parseNumericInput(bkash),
          nagad: parseNumericInput(nagad),
          bank: parseNumericInput(bank),
        },
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'খাতা শুরু করা যায়নি।');
      setSaving(false);
    }
  };
  const back = () => {
    setError(null);
    if (step > 1) setStep(step - 1);
    else onBack();
  };

  const [title, subtitle] = [
    ['আপনার দোকান', 'পরে যেকোনো সময় বদলাতে পারবেন: সেটিংস → দোকানের তথ্য'],
    ['আপনার পরিচয়', 'দরকারে আপনাকে সাহায্য করতে লাগবে'],
    ['এখন হাতে কত টাকা আছে?', 'না জানলে খালি রাখুন, পরে দেওয়া যাবে'],
  ][step - 1];
  const label = 'mb-1.5 block text-sm font-medium text-ink';

  // each step starts at its top, also after the keyboard moved the page
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [step]);

  return (
    <OnboardingFrame
      onBack={back}
      step={step}
      steps={STEPS}
      title={title}
      subtitle={subtitle}
      footer={
        step === 1 && (
          <>
            {/* A second Gmail is the usual reason for "my khata is gone" */}
            {auth.status === 'authenticated' && (
              <p>
                <span className="font-semibold break-all text-ink">{auth.user.email}</span> দিয়ে আগের কোনো হিসাব নেই। অন্য ইমেইলে ছিল?{' '}
                <button type="button" onClick={onBack} className={TEXT_BUTTON}>
                  সেটা দিয়ে ঢুকুন
                </button>
              </p>
            )}
            {/* No khata online, but a backup file from an old phone (S8) */}
            <button type="button" onClick={() => setShowRestore((v) => !v)} aria-expanded={showRestore} className={TEXT_BUTTON}>
              আগের ব্যাকআপ ফাইল আছে?
            </button>
            {showRestore && (
              <div className="jk-glass mt-2 rounded-2xl p-4 text-left">
                <RestoreFlow />
              </div>
            )}
          </>
        )
      }
    >
      <form onSubmit={next} className="space-y-5" noValidate>
        {step === 1 && (
          <>
            <div>
              <label htmlFor="setup-shop" className={label}>
                দোকানের নাম <ReqStar />
              </label>
              <input
                id="setup-shop"
                className={FIELD}
                value={shopName}
                onChange={(e) => {
                  setShopName(e.target.value);
                  setError(null);
                }}
                placeholder="যেমন: মায়ের দোয়া স্টোর"
                autoComplete="organization"
              />
            </div>
            <div role="radiogroup" aria-label="কীসের দোকান">
              <span className={label}>
                কীসের দোকান? <ReqStar />
              </span>
              <div className="grid grid-cols-2 gap-2">
                {BUSINESS_TYPES.map(({ value, icon: Icon }) => {
                  const on = businessType === value;
                  return (
                    <button
                      key={value}
                      type="button"
                      role="radio"
                      aria-checked={on}
                      onClick={() => {
                        setBusinessType(value);
                        setError(null);
                      }}
                      className={`flex min-h-12 items-center gap-2 rounded-xl border px-3 py-2 text-left text-xs leading-tight font-medium transition-colors ${
                        on ? 'border-primary bg-secondary text-primary-ink' : 'border-border-strong/70 bg-white text-ink'
                      }`}
                    >
                      <Icon className="h-4 w-4 shrink-0" strokeWidth={1.75} /> {value}
                    </button>
                  );
                })}
              </div>
            </div>
          </>
        )}

        {step === 2 && (
          <>
            <div>
              <label htmlFor="setup-owner" className={label}>
                মালিকের নাম <ReqStar />
              </label>
              <input
                id="setup-owner"
                className={FIELD}
                value={ownerName}
                onChange={(e) => setOwnerName(e.target.value)}
                placeholder="যেমন: আব্দুর রহিম"
                autoComplete="name"
              />
            </div>
            <div>
              <label htmlFor="setup-phone" className={label}>
                দোকানির মোবাইল নম্বর <ReqStar />
              </label>
              <PhoneInput id="setup-phone" value={phone} onChange={setPhone} />
            </div>
          </>
        )}

        {step === 3 && (
          <>
            {/* Cash first; bKash / Nagad / bank only if the owner wants them (keeps the step short) */}
            {(
              [
                ['ক্যাশ', cash, setCash],
                ...(showOther
                  ? ([
                      ['বিকাশ', bkash, setBkash],
                      ['নগদ', nagad, setNagad],
                      ['ব্যাংক', bank, setBank],
                    ] as const)
                  : []),
              ] as const
            ).map(([name, value, set], i) => (
              <div key={name}>
                <label htmlFor={`setup-money-${i}`} className={label}>
                  {name}
                </label>
                <NumericInput id={`setup-money-${i}`} value={value} onChange={(raw) => set(raw)} />
              </div>
            ))}
            {!showOther && (
              <button type="button" onClick={() => setShowOther(true)} className={`text-sm ${TEXT_BUTTON}`}>
                + বিকাশ, নগদ বা ব্যাংকে টাকা আছে?
              </button>
            )}
          </>
        )}

        <FormError>{error}</FormError>
        <button type="submit" disabled={saving} className={MAIN_BUTTON}>
          {saving ? 'শুরু হচ্ছে…' : step < STEPS ? 'এগিয়ে যান' : 'খাতা শুরু করুন'}
        </button>
      </form>
    </OnboardingFrame>
  );
}
