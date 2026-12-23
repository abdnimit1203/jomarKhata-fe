'use client';

import React from 'react';
import { parseNumericInput } from '@/lib/format';

interface NumericInputProps {
  value: string;
  onChange: (raw: string, numericValue: number) => void;
  placeholder?: string;
  suffix?: string;
  id?: string;
  autoFocus?: boolean;
  className?: string;
  disabled?: boolean;
  inputSize?: 'md' | 'lg';
}

/**
 * Shopkeeper-friendly numeric input accepting both Bengali (০-৯) and English (0-9) digits.
 */
export function NumericInput({
  value,
  onChange,
  placeholder = '০',
  suffix = '৳',
  id,
  autoFocus = false,
  className = '',
  disabled = false,
  inputSize = 'md',
}: NumericInputProps) {
  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const raw = e.target.value;
    // Allow digits (Bangla & English), decimal point, and empty string
    const cleaned = raw.replace(/[^0-9০-৯.]/g, '');
    onChange(cleaned, parseNumericInput(cleaned));
  };

  return (
    <div className={`relative flex items-center ${className}`}>
      <input
        id={id}
        type="text"
        inputMode="decimal"
        autoFocus={autoFocus}
        disabled={disabled}
        value={value}
        onChange={handleChange}
        placeholder={placeholder}
        className={`w-full rounded-xl border border-border-strong bg-surface font-semibold tabular-nums text-ink placeholder:font-normal placeholder:text-ink-subtle transition-colors focus:border-primary-ink focus:bg-white focus:outline-none disabled:opacity-60 ${suffix ? 'pr-9' : 'pr-3'} ${
          inputSize === 'lg' ? 'h-12 pl-3 text-xl' : 'h-11 pl-3 text-base'
        }`}
      />
      {suffix && (
        <span className="pointer-events-none absolute right-3 text-sm font-semibold text-ink-muted">
          {suffix}
        </span>
      )}
    </div>
  );
}
