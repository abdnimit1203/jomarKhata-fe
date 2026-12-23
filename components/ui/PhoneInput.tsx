'use client';

/**
 * Mobile number field used everywhere (shop, customers, suppliers, settings). A fixed "+৮৮" on the
 * left shows the country code is added by itself; the person types only the 11-digit number.
 * Bengali digits are accepted; anything that isn't a digit is dropped; a pasted +880… is cleaned.
 * Shows a digit counter and, once typed or left, a red message when the number is wrong.
 */
import React, { useState } from 'react';
import { CheckCircle2 } from 'lucide-react';
import { bdMobileError, normalizeBdMobile } from '@/lib/phone';
import { cn } from '@/lib/utils';

export function PhoneInput({
  value,
  onChange,
  id,
  className,
  autoFocus,
  'aria-label': ariaLabel,
}: {
  value: string;
  onChange: (v: string) => void;
  id?: string;
  className?: string;
  autoFocus?: boolean;
  'aria-label'?: string;
}) {
  const [touched, setTouched] = useState(false);
  const n = normalizeBdMobile(value);
  const err = bdMobileError(value);
  const showErr = Boolean(err) && (touched || n.length >= 11);
  const ok = n.length === 11 && !err;
  return (
    <div>
      <div
        className={cn(
          'flex h-12 items-center overflow-hidden rounded-xl border bg-white focus-within:border-primary-ink',
          showErr ? 'border-danger bg-danger-soft' : 'border-border-strong',
          className,
        )}
      >
        <span className="flex h-full shrink-0 items-center border-r border-border bg-surface-muted px-3 text-base font-semibold text-ink-muted">+88</span>
        <input
          id={id}
          type="tel"
          inputMode="numeric"
          autoComplete="tel-national"
          aria-label={ariaLabel}
          aria-invalid={showErr || undefined}
          autoFocus={autoFocus}
          value={n /* English digits (owner): what you see is what gets dialled */}
          onChange={(e) => onChange(normalizeBdMobile(e.target.value).slice(0, 11))}
          onBlur={() => setTouched(true)}
          placeholder="017XXXXXXXX"
          className="jk-bare h-full min-w-0 flex-1 bg-transparent px-3 text-base tracking-wide text-ink placeholder:text-ink-subtle focus:outline-none"
        />
        <span className={cn('shrink-0 pr-3 text-xs font-semibold tabular-nums', ok ? 'text-success' : 'text-ink-subtle')}>
          {ok ? <CheckCircle2 className="h-5 w-5" /> : `${n.length}/11`}
        </span>
      </div>
      {showErr && <p className="mt-1 text-xs font-semibold text-danger">{err}</p>}
    </div>
  );
}
