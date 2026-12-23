'use client';

/**
 * "শুরুর ৩টা কাজ": a new shop's first entries, one tap each, ticked off as they are done. Home screen
 * only, while the khata is still nearly empty; ✕ hides it for good on this phone.
 */
import React, { useState } from 'react';
import { Check, ChevronRight, X } from 'lucide-react';
import { useJomarkhata, type ActiveSheet } from '@/context/JomarkhataContext';
import type { AppDataSnapshot } from '@/services/jomarkhataService';
import { formatBanglaNumber } from '@/lib/format';

const KEY = 'jk_starter_hidden';
/** A khata with more entries than this doesn't need a beginner's list. */
const FEW_ENTRIES = 10;

type Khata = Pick<AppDataSnapshot, 'sales' | 'purchases' | 'expenses' | 'dueTransactions'>;

/** Which first steps are done, or null when the list isn't needed (any more). */
export function starterProgress(k: Khata): { sale: boolean; due: boolean; expense: boolean } | null {
  const done = { sale: k.sales.length > 0, due: k.dueTransactions.length > 0, expense: k.expenses.length > 0 };
  const entries = k.sales.length + k.purchases.length + k.expenses.length + k.dueTransactions.length;
  return entries > FEW_ENTRIES || (done.sale && done.due && done.expense) ? null : done;
}

const STEPS: { id: 'sale' | 'due' | 'expense'; label: string; hint: string; sheet: ActiveSheet }[] = [
  { id: 'sale', label: 'একটা বিক্রি লিখুন', hint: 'শুধু টাকার অঙ্ক দিলেই হবে', sheet: { type: 'sale' } },
  { id: 'due', label: 'একজনের বাকি লিখুন', hint: 'নাম আর কত টাকা বাকি', sheet: { type: 'due', defaultEntryType: 'manual_due_given' } },
  { id: 'expense', label: 'আজকের একটা খরচ লিখুন', hint: 'যেমন: চা, ভাড়া, বিদ্যুৎ', sheet: { type: 'expense' } },
];

const wasHidden = () => {
  try {
    return window.localStorage.getItem(KEY) === '1';
  } catch {
    return false;
  }
};

export function StarterSteps() {
  const { data, mode, openSheet } = useJomarkhata();
  const [hidden, setHidden] = useState(() => typeof window === 'undefined' || wasHidden());
  const done = data ? starterProgress(data) : null;
  if (hidden || mode !== 'real' || !done) return null;

  const count = STEPS.filter((s) => done[s.id]).length;
  const next = STEPS.find((s) => !done[s.id])?.id;
  const hide = () => {
    setHidden(true);
    try {
      window.localStorage.setItem(KEY, '1');
    } catch {
      /* hidden until the app is opened again */
    }
  };

  return (
    <section aria-label="শুরুর কাজ" className="rounded-3xl bg-white p-4 shadow-card">
      <div className="flex items-start justify-between gap-2">
        <div>
          <h2 className="text-base font-bold text-ink">শুরু করুন, মাত্র ৩টা কাজ</h2>
          <p className="text-xs text-ink-muted">
            {formatBanglaNumber(count)}টা হয়েছে, {formatBanglaNumber(STEPS.length - count)}টা বাকি আছে
          </p>
        </div>
        <button type="button" onClick={hide} aria-label="এই তালিকা লুকান" className="-mt-1.5 -mr-1.5 flex h-10 w-10 items-center justify-center rounded-full text-ink-muted">
          <X className="h-4 w-4" />
        </button>
      </div>
      <ol className="mt-2 space-y-2">
        {STEPS.map((s, i) => {
          const isDone = done[s.id];
          return (
            <li key={s.id}>
              <button
                type="button"
                disabled={isDone}
                onClick={() => openSheet(s.sheet)}
                className={`flex min-h-14 w-full items-center gap-3 rounded-2xl px-3 py-2 text-left transition-colors ${
                  isDone ? 'bg-success-soft' : s.id === next ? 'bg-secondary ring-1 ring-primary' : 'bg-canvas'
                }`}
              >
                <span
                  className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-sm font-bold ${
                    isDone ? 'bg-success text-white' : 'bg-surface-muted text-ink-muted'
                  }`}
                >
                  {isDone ? <Check className="h-4 w-4" /> : formatBanglaNumber(i + 1)}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-bold text-ink">{s.label}</span>
                  {!isDone && <span className="block text-xs text-ink-muted">{s.hint}</span>}
                </span>
                {!isDone && <ChevronRight className="h-5 w-5 shrink-0 text-primary-ink" />}
              </button>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
