'use client';

/**
 * "কীভাবে লিখবেন?" (owner, 2026-12-03): the old joined pill track ("সহজ কেনা | স্টকে পণ্য কেনা")
 * looked like two words side by side, so shopkeepers didn't see it was a switch. Now one row of
 * small coloured buttons (owner, 23/12/2026: the big cards took the whole phone screen); under it one
 * line says what the chosen one does.
 * Plan: docs/plans/DEVICE_ONBOARDING_PURCHASE_PLAN.md (f).
 */
import { ArrowRightLeft, Banknote, Package } from 'lucide-react';
import type { EntryMode } from '@/types/domain';
import { cn } from '@/lib/utils';

export type EntryChoice = EntryMode | 'transfer';

export interface EntryModeCardsProps {
  value: EntryChoice;
  onChange: (mode: EntryChoice) => void;
  /** 'purchase' → stock goes up; 'sale' → stock goes down */
  kind: 'purchase' | 'sale';
  /** Sale only: give stock to another shop without money. */
  withTransfer?: boolean;
}

const HINT = {
  purchase: { quick: 'মোট কত টাকার মাল কিনলেন', product: 'কোন মাল কয়টা কিনলেন, স্টক বাড়বে', transfer: '' },
  sale: {
    quick: 'মোট কত টাকার বিক্রি',
    product: 'কোন মাল কয়টা বিক্রি, স্টক কমবে',
    transfer: 'অন্য দোকানে মাল দিন, টাকা ছাড়া। বিক্রিতে যোগ হবে না',
  },
} as const;

const OPTIONS = [
  { mode: 'quick', title: 'শুধু টাকা', Icon: Banknote, chosen: 'border-tile-green-fg bg-tile-green-bg text-tile-green-fg' },
  { mode: 'product', title: 'পণ্য ধরে', Icon: Package, chosen: 'border-tile-indigo-fg bg-tile-indigo-bg text-tile-indigo-fg' },
  { mode: 'transfer', title: 'ট্রান্সফার', Icon: ArrowRightLeft, chosen: 'border-tile-orange-fg bg-tile-orange-bg text-tile-orange-fg' },
] as const;

export function EntryModeCards({ value, onChange, kind, withTransfer = false }: EntryModeCardsProps) {
  return (
    <div>
      <div role="radiogroup" aria-label="কীভাবে লিখবেন" className={cn('grid gap-1.5', withTransfer ? 'grid-cols-3' : 'grid-cols-2')}>
        {OPTIONS.filter((o) => withTransfer || o.mode !== 'transfer').map(({ mode, title, Icon, chosen }) => (
          <button
            key={mode}
            type="button"
            role="radio"
            aria-checked={value === mode}
            data-mode={mode}
            onClick={() => onChange(mode)}
            className={cn(
              'flex min-h-11 min-w-0 items-center justify-center gap-1 rounded-xl border-[1.5px] px-1 text-sm font-bold whitespace-nowrap transition-colors',
              value === mode ? chosen : 'border-border-strong bg-white text-ink-muted hover:bg-surface-muted'
            )}
          >
            <Icon className="h-4 w-4 shrink-0" aria-hidden />
            {title}
          </button>
        ))}
      </div>
      <p className="mt-1 text-xs text-ink-muted">{HINT[kind][value]}</p>
    </div>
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
