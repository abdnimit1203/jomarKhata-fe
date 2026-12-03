'use client';

/**
 * "কীভাবে লিখবেন?" (owner, 2026-12-03): the old joined pill track ("সহজ কেনা | স্টকে পণ্য কেনা")
 * looked like two words side by side, so shopkeepers didn't see it was a switch. Two big cards,
 * each with an icon, a short name, one line saying what it does, and a ✓ on the chosen one.
 * Plan: docs/plans/DEVICE_ONBOARDING_PURCHASE_PLAN.md (f).
 */
import React from 'react';
import { Banknote, CheckCircle2, Circle, Package } from 'lucide-react';
import type { EntryMode } from '@/types/domain';
import { cn } from '@/lib/utils';

export interface EntryModeCardsProps {
  value: EntryMode;
  onChange: (mode: EntryMode) => void;
  /** 'purchase' → stock goes up; 'sale' → stock goes down */
  kind: 'purchase' | 'sale';
}

const TEXT = {
  purchase: {
    quick: { title: 'শুধু টাকা', hint: 'মোট কত টাকার মাল কিনলেন' },
    product: { title: 'পণ্য ধরে', hint: 'কোন মাল কয়টা — স্টক বাড়বে' },
  },
  sale: {
    quick: { title: 'শুধু টাকা', hint: 'মোট কত টাকার বিক্রি' },
    product: { title: 'পণ্য ধরে', hint: 'কোন মাল কয়টা — স্টক কমবে' },
  },
} as const;

export function EntryModeCards({ value, onChange, kind }: EntryModeCardsProps) {
  const options: { mode: EntryMode; Icon: typeof Banknote }[] = [
    { mode: 'quick', Icon: Banknote },
    { mode: 'product', Icon: Package },
  ];
  return (
    <fieldset>
      <legend className="mb-1.5 text-sm font-semibold text-ink-muted">কীভাবে লিখবেন?</legend>
      <div role="radiogroup" aria-label="কীভাবে লিখবেন" className="grid grid-cols-2 gap-2">
        {options.map(({ mode, Icon }) => {
          const chosen = value === mode;
          const t = TEXT[kind][mode];
          const Mark = chosen ? CheckCircle2 : Circle;
          return (
            <button
              key={mode}
              type="button"
              role="radio"
              aria-checked={chosen}
              data-mode={mode}
              onClick={() => onChange(mode)}
              className={cn(
                'relative flex min-h-20 flex-col items-start gap-1 rounded-2xl border-2 p-3 text-left transition-colors',
                chosen ? 'border-primary-ink bg-secondary' : 'border-border-strong bg-white hover:bg-surface-muted'
              )}
            >
              <Mark
                className={cn('absolute top-2.5 right-2.5 h-5 w-5', chosen ? 'text-primary-ink' : 'text-ink-subtle')}
                aria-hidden
              />
              <span className="flex items-center gap-1.5 pr-6">
                <Icon className={cn('h-5 w-5 shrink-0', chosen ? 'text-primary-ink' : 'text-ink-muted')} aria-hidden />
                <span className={cn('text-base font-bold', chosen ? 'text-primary-ink' : 'text-ink')}>{t.title}</span>
              </span>
              <span className="text-xs leading-snug text-ink-muted">{t.hint}</span>
            </button>
          );
        })}
      </div>
    </fieldset>
  );
}

const LAST_MODE_KEY = { purchase: 'jk_last_mode_purchase', sale: 'jk_last_mode_sale' } as const;

/**
 * Which card starts chosen on a NEW entry: with no products only "শুধু টাকা" makes sense;
 * otherwise the one this phone used last time.
 */
export function initialEntryMode(kind: 'purchase' | 'sale', productCount: number): EntryMode {
  if (productCount === 0) return 'quick';
  try {
    return localStorage.getItem(LAST_MODE_KEY[kind]) === 'product' ? 'product' : 'quick';
  } catch {
    return 'quick';
  }
}

export function rememberEntryMode(kind: 'purchase' | 'sale', mode: EntryMode) {
  try {
    localStorage.setItem(LAST_MODE_KEY[kind], mode);
  } catch {
    /* storage blocked: fine, next time starts on "শুধু টাকা" */
  }
}
