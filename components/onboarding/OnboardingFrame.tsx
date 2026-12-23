'use client';

import React from 'react';
import { ArrowLeft } from 'lucide-react';
import { API_URL } from '@/lib/api';
import { formatBanglaNumber } from '@/lib/format';

/** `npm run dev` against a server on this PC: say so, or a real account looks as if its khata is gone. */
const TEST_SERVER = process.env.NODE_ENV === 'development' && /localhost|127\.0\.0\.1/.test(API_URL);

/**
 * The page around every "getting in" screen (sign in, new account, shop setup): one glass card on a
 * soft background, one question at a time (owner, 23/12/2026: clean, airy, step by step).
 */
export function OnboardingFrame({
  onBack,
  step,
  steps,
  title,
  subtitle,
  children,
  footer,
}: {
  onBack?: () => void;
  /** 1-based; leave out on screens that aren't counted. */
  step?: number;
  steps?: number;
  title: string;
  subtitle?: React.ReactNode;
  children: React.ReactNode;
  /** Small text under the card. */
  footer?: React.ReactNode;
}) {
  return (
    <div className="relative flex min-h-dvh flex-col items-center overflow-hidden bg-gradient-to-br from-secondary via-canvas to-tile-sky-bg px-5 py-6 sm:justify-center">
      <span aria-hidden="true" className="pointer-events-none absolute -top-24 -right-20 h-72 w-72 rounded-full bg-primary/25 blur-3xl" />
      <span aria-hidden="true" className="pointer-events-none absolute -bottom-24 -left-24 h-80 w-80 rounded-full bg-tile-sky-fg/20 blur-3xl" />

      <div className="relative w-full max-w-sm">
        <div className="relative flex h-11 items-center">
          {onBack && (
            <button
              type="button"
              onClick={onBack}
              aria-label="পিছনে যান"
              className="-ml-2 flex h-11 w-11 items-center justify-center rounded-full text-ink-muted transition-colors hover:bg-white/60"
            >
              <ArrowLeft className="h-5 w-5" />
            </button>
          )}
          {/* Counted steps have more to fill in: small logo in the bar, so a phone needs no scrolling */}
          {step && (
            <span className="pointer-events-none absolute inset-x-0 flex items-center justify-center gap-2">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/brand/logo-mark.png" alt="" width={28} height={28} />
              <span className="text-base font-bold text-primary-ink">জমারখাতা</span>
            </span>
          )}
        </div>

        {!step && (
          <div className="mt-4 flex flex-col items-center gap-2 sm:mt-0">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/brand/logo-mark.png" alt="" width={52} height={52} />
            <span className="text-base font-bold text-primary-ink">জমারখাতা</span>
          </div>
        )}

        <div className={`jk-glass rounded-3xl px-6 ${step ? 'mt-4 py-6' : 'mt-6 py-7'}`}>
          {step && steps ? (
            <div
              role="progressbar"
              aria-valuemin={1}
              aria-valuemax={steps}
              aria-valuenow={step}
              aria-label={`ধাপ ${formatBanglaNumber(step)} / ${formatBanglaNumber(steps)}`}
              className="mb-6 flex items-center gap-1.5"
            >
              {Array.from({ length: steps }, (_, i) => (
                <span key={i} className={`h-1 flex-1 rounded-full transition-colors duration-300 ${i < step ? 'bg-primary' : 'bg-border-strong/50'}`} />
              ))}
              <span className="ml-2 text-xs font-semibold text-ink-muted">
                {formatBanglaNumber(step)}/{formatBanglaNumber(steps)}
              </span>
            </div>
          ) : null}
          {/* keyed by title: each new question comes in gently */}
          <div key={title} className="jk-step-in">
            <h1 className="text-center text-xl font-bold text-ink">{title}</h1>
            {subtitle && <div className="mt-1.5 text-center text-sm leading-relaxed text-ink-muted">{subtitle}</div>}
            <div className="mt-6 space-y-4">{children}</div>
          </div>
        </div>
        {TEST_SERVER && <p className="mt-4 rounded-xl bg-warning-soft px-3 py-2 text-center text-xs text-warning-ink">এটা এই PC-র টেস্ট সার্ভার। লাইভ সাইটের আসল হিসাব এখানে দেখা যাবে না।</p>}
        {footer && <div className="mt-5 text-center text-sm text-ink-muted">{footer}</div>}
      </div>
    </div>
  );
}

export function FormError({ children }: { children: React.ReactNode }) {
  if (!children) return null;
  return (
    <p role="alert" className="rounded-xl bg-danger-soft px-3.5 py-2.5 text-sm font-medium text-danger">
      {children}
    </p>
  );
}

/** Answer field and main button of these screens: 48px, light. */
export const FIELD =
  'h-12 w-full rounded-xl border border-border-strong bg-white px-4 text-base font-medium text-ink placeholder:font-normal placeholder:text-ink-subtle focus:border-primary-ink focus:outline-none';
export const MAIN_BUTTON =
  'flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-primary-gradient text-base font-semibold text-on-primary shadow-sm transition-all hover:brightness-[0.97] active:scale-[0.99] disabled:opacity-50';
export const TEXT_BUTTON = 'min-h-11 font-semibold text-primary-ink underline-offset-4 hover:underline disabled:opacity-50';
