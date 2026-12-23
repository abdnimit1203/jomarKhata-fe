'use client';

import React, { useState } from 'react';
import { Check, Eye, EyeOff, Gift } from 'lucide-react';
import type { AuthProvider, AuthState } from '@/lib/auth';
import { addReferral, authProvider } from '@/lib/auth-firebase';
import { useOnline } from '@/hooks/use-online';
import { lastLogin } from '@/lib/lastLogin';
import { normalizeReferralCode, referralFromSearch } from '@/lib/referral';
import { LegalConsent } from '@/components/legal/LegalLinks';
import { FIELD, FormError, MAIN_BUTTON, OnboardingFrame, TEXT_BUTTON } from './OnboardingFrame';

type Step = 'start' | 'password';
const EMAIL = /^\S+@\S+\.\S+$/;
const MIN_PASSWORD = 6;

/**
 * Sign in / new account, one thing at a time (owner, 23/12/2026: clean, usual layout, easy).
 *  1. "Google দিয়ে লগইন" (old and new accounts alike) · অথবা · email → এগিয়ে যান
 *  2. password
 * What happens to an existing khata after signing in is not decided here: AppShell looks it up and
 * brings it by itself (FindKhata).
 * Firebase checks the password; our server never sees or stores it. A `?ref=CODE` link is used for a
 * new account; without one, a new account is asked once for a referral code (it can be skipped).
 */
export function AuthScreen({
  onBack,
  onSignedIn,
  provider = authProvider,
}: {
  onBack: () => void;
  /** A real session was opened. */
  onSignedIn?: (state: AuthState) => void | Promise<void>;
  provider?: AuthProvider;
}) {
  const online = useOnline();
  const [step, setStep] = useState<Step>('start');
  const [mode, setMode] = useState<'signin' | 'signup'>('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [referral] = useState(() => (typeof window !== 'undefined' ? referralFromSearch(window.location?.search ?? '') : null));
  const [before] = useState(() => (typeof window !== 'undefined' ? lastLogin() : null));
  // one-time referral step after a new account is created
  const [pending, setPending] = useState<AuthState | null>(null);
  const [claimCode, setClaimCode] = useState('');

  const say = (error: string | null, note: string | null = null) => {
    setMessage(error);
    setInfo(note);
  };
  const go = (to: Step) => {
    say(null);
    setStep(to);
  };

  const attempt = async (fn: () => Promise<AuthState | void>) => {
    setBusy(true);
    say(null);
    try {
      const state = await fn();
      if (state && state.status === 'authenticated') {
        // A brand-new account with no referrer (e.g. Google, or no code in the link): ask ONCE.
        if (state.user.isNewAccount && state.user.canAddReferral) setPending(state);
        else await onSignedIn?.(state);
      }
    } catch (err) {
      // "আমি নতুন" with an email that already has an account: same page, now signing in
      if ((err as { code?: string }).code === 'auth/email-already-in-use') {
        setMode('signin');
        say(null, 'এই ইমেইলে আগে থেকেই অ্যাকাউন্ট আছে। সেটার পাসওয়ার্ড দিয়ে ঢুকুন।');
      } else setMessage(err instanceof Error ? err.message : 'লগইন করা যায়নি।');
    } finally {
      setBusy(false);
    }
  };

  const opt = referral ? { referralCode: referral } : {};

  const submitEmail = (e: React.FormEvent) => {
    e.preventDefault();
    if (!EMAIL.test(email.trim())) return say('ইমেইল ঠিকভাবে লিখুন। যেমন: rahim@gmail.com');
    setPassword('');
    go('password');
  };
  const switchMode = () => {
    say(null);
    setMode((m) => (m === 'signin' ? 'signup' : 'signin'));
  };

  const submitPassword = (e: React.FormEvent) => {
    e.preventDefault();
    if (password.length < MIN_PASSWORD) return say('পাসওয়ার্ড কমপক্ষে ৬ অক্ষরের দিন।');
    void attempt(() => (mode === 'signin' ? provider.signInWithEmail(email, password) : provider.signUpWithEmail(email, password, opt)));
  };

  const forgot = () =>
    void attempt(async () => {
      await provider.sendPasswordReset(email);
      say(null, 'পাসওয়ার্ড বদলানোর লিংক আপনার ইমেইলে পাঠানো হয়েছে। ইমেইল খুলে লিংকে চাপুন।');
    });

  if (pending) {
    const finish = async (state: AuthState) => {
      setPending(null);
      await onSignedIn?.(state);
    };
    const submitClaim = async (e: React.FormEvent) => {
      e.preventDefault();
      const code = normalizeReferralCode(claimCode);
      if (!code) return say('রেফারেল কোডটি ঠিক নেই।');
      setBusy(true);
      say(null);
      try {
        await finish(await addReferral(code));
      } catch (err) {
        say(err instanceof Error ? err.message : 'কোড যোগ করা যায়নি।');
      } finally {
        setBusy(false);
      }
    };
    return (
      <OnboardingFrame title="কেউ আপনাকে রেফার করেছে?" subtitle="থাকলে তার রেফারেল কোড দিন। না থাকলে এগিয়ে যান।">
        <form onSubmit={submitClaim} className="space-y-4">
          <input
            id="claim-referral"
            autoCapitalize="characters"
            autoComplete="off"
            value={claimCode}
            onChange={(e) => setClaimCode(e.target.value)}
            placeholder="যেমন: JK7Q4M2X"
            aria-label="রেফারেল কোড"
            className={`${FIELD} text-center font-mono tracking-wider uppercase placeholder:font-sans placeholder:tracking-normal placeholder:normal-case`}
          />
          <FormError>{message}</FormError>
          <button type="submit" disabled={busy || !claimCode.trim()} className={MAIN_BUTTON}>
            <Gift className="h-4 w-4" /> {busy ? 'অপেক্ষা করুন…' : 'কোড যোগ করুন'}
          </button>
          <button type="button" disabled={busy} onClick={() => void finish(pending)} className={`w-full ${TEXT_BUTTON}`}>
            না, এগিয়ে যান
          </button>
        </form>
      </OnboardingFrame>
    );
  }

  const isNew = mode === 'signup';
  const notice = !provider.available
    ? 'লগইন এখন চালু নেই। একটু পরে আবার চেষ্টা করুন।'
    : !online
      ? 'এখন ইন্টারনেট নেই। লগইন করতে একবার নেট লাগবে। আপনার হিসাব নিরাপদ আছে।'
      : null;
  const feedback = (
    <>
      {notice && (
        <p role="status" className="rounded-xl bg-warning-soft px-3.5 py-2.5 text-sm font-medium text-warning-ink">
          {notice}
        </p>
      )}
      <FormError>{message}</FormError>
      {info && (
        <p role="status" className="rounded-xl bg-success-soft px-3.5 py-2.5 text-sm font-medium text-ink">
          {info}
        </p>
      )}
    </>
  );
  const other = (
    <>
      {isNew ? 'আগে থেকেই অ্যাকাউন্ট আছে?' : 'প্রথমবার এসেছেন?'}{' '}
      <button type="button" disabled={busy} onClick={switchMode} className={TEXT_BUTTON}>
        {isNew ? 'লগইন করুন' : 'নতুন অ্যাকাউন্ট খুলুন'}
      </button>
      <LegalConsent />
    </>
  );

  if (step === 'start')
    return (
      <OnboardingFrame
        onBack={onBack}
        title={isNew ? 'নতুন অ্যাকাউন্ট খুলুন' : 'লগইন করুন'}
        subtitle={
          isNew ? (
            'এক মিনিটেই হয়ে যাবে'
          ) : before ? (
            <>
              আগেরবার ঢুকেছিলেন <b className="block font-semibold break-all text-ink">{before}</b>
            </>
          ) : (
            'আগের সব হিসাব নিজে থেকেই চলে আসবে'
          )
        }
        footer={other}
      >
        {isNew && referral && (
          <p className="flex items-center justify-center gap-2 text-sm font-medium text-ink">
            <Gift className="h-4 w-4 shrink-0 text-success" /> রেফারেল কোড <span className="font-mono">{referral}</span> যোগ হবে
          </p>
        )}
        <button
          type="button"
          disabled={busy || !provider.available}
          onClick={() => void attempt(() => provider.signInWithGoogle(opt))}
          className="flex h-12 w-full items-center justify-center gap-3 rounded-xl border border-border-strong bg-white text-base font-medium text-ink transition-colors hover:bg-canvas disabled:opacity-50"
        >
          {/* Official multicolour "G" (Google's sign-in branding guidelines allow it on a Google sign-in button) */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/icons/google-g.svg" alt="" width={20} height={20} />
          {busy ? 'অপেক্ষা করুন…' : isNew ? 'Google দিয়ে অ্যাকাউন্ট খুলুন' : 'Google দিয়ে লগইন করুন'}
        </button>
        <div className="flex items-center gap-3 py-1 text-xs text-ink-subtle">
          <span className="h-px flex-1 bg-border-strong/60" /> অথবা <span className="h-px flex-1 bg-border-strong/60" />
        </div>
        <form onSubmit={submitEmail} className="space-y-4" noValidate>
          <input
            id="auth-email"
            type="email"
            inputMode="email"
            autoComplete="email"
            aria-label="ইমেইল"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="আপনার ইমেইল"
            className={FIELD}
          />
          {feedback}
          <button type="submit" disabled={busy || !provider.available} className={MAIN_BUTTON}>
            এগিয়ে যান
          </button>
        </form>
      </OnboardingFrame>
    );

  const longEnough = password.length >= MIN_PASSWORD;
  return (
    <OnboardingFrame
      onBack={() => go('start')}
      title={isNew ? 'একটা পাসওয়ার্ড বানান' : 'পাসওয়ার্ড দিন'}
      subtitle={<span className="break-all">{email.trim()}</span>}
      footer={other}
    >
      <form onSubmit={submitPassword} className="space-y-4" noValidate>
        {/* for the phone's password manager: which account this password belongs to */}
        <input type="email" autoComplete="username" value={email.trim()} readOnly hidden />
        <div className="relative">
          <input
            id="auth-password"
            type={showPassword ? 'text' : 'password'}
            autoComplete={isNew ? 'new-password' : 'current-password'}
            autoFocus
            aria-label="পাসওয়ার্ড"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className={`${FIELD} pr-12`}
          />
          <button
            type="button"
            onClick={() => setShowPassword((v) => !v)}
            aria-label={showPassword ? 'পাসওয়ার্ড লুকান' : 'পাসওয়ার্ড দেখুন'}
            className="absolute top-1/2 right-0.5 flex h-11 w-11 -translate-y-1/2 items-center justify-center text-ink-muted"
          >
            {showPassword ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
          </button>
        </div>
        {isNew && (
          <p className={`flex items-center gap-1.5 text-sm ${longEnough ? 'font-medium text-success' : 'text-ink-muted'}`}>
            <Check className={`h-4 w-4 ${longEnough ? '' : 'opacity-40'}`} /> কমপক্ষে ৬ অক্ষর
          </p>
        )}
        {feedback}
        <button type="submit" disabled={busy} className={MAIN_BUTTON}>
          {busy ? 'অপেক্ষা করুন…' : isNew ? 'অ্যাকাউন্ট খুলুন' : 'লগইন করুন'}
        </button>
        {!isNew && (
          <button type="button" disabled={busy} onClick={forgot} className={`w-full text-sm ${TEXT_BUTTON}`}>
            পাসওয়ার্ড ভুলে গেছি
          </button>
        )}
      </form>
    </OnboardingFrame>
  );
}
