'use client';

/** Popup after signing in on a new phone: which khata came, from when to when, how many entries. */
import React from 'react';
import { CheckCircle2 } from 'lucide-react';
import { Presence } from '@/components/ui/Presence';
import type { AppDataSnapshot } from '@/services/jomarkhataService';
import { khataStats } from '@/lib/khataStats';
import { formatBanglaDate, formatBanglaNumber } from '@/lib/format';
import { MAIN_BUTTON, TEXT_BUTTON } from './OnboardingFrame';

/** First and last entry date of a khata (voided entries count: they are history too). */
export function khataPeriod(k: Pick<AppDataSnapshot, 'sales' | 'purchases' | 'expenses' | 'dueTransactions'>): { from: string; to: string } | null {
  const dates = [k.sales, k.purchases, k.expenses, k.dueTransactions].flatMap((rows) => rows.map((r) => r.date)).filter(Boolean);
  if (dates.length === 0) return null;
  let [from, to] = [dates[0], dates[0]];
  for (const d of dates) {
    if (Date.parse(d) < Date.parse(from)) from = d;
    if (Date.parse(d) > Date.parse(to)) to = d;
  }
  return { from, to };
}

export function KhataArrived({ open, data, onClose, onOlder }: { open: boolean; data: AppDataSnapshot; onClose: () => void; onOlder: () => void }) {
  const period = khataPeriod(data);
  const rows: [string, string][] = [
    ...(period
      ? ([
          ['প্রথম হিসাব', formatBanglaDate(period.from)],
          ['শেষ হিসাব', formatBanglaDate(period.to)],
        ] as [string, string][])
      : []),
    ['মোট এন্ট্রি', `${formatBanglaNumber(khataStats(data).entries)}টা`],
  ];
  return (
    <Presence open={open} role="dialog" aria-modal="true" aria-label="আপনার হিসাব চলে এসেছে" className="fixed inset-0 z-[60] flex items-center justify-center p-5">
      <div onClick={onClose} className="jk-fade fixed inset-0 bg-ink/40 backdrop-blur-sm" />
      <div className="jk-pop-in relative z-10 w-full max-w-sm rounded-3xl bg-white px-6 py-7 text-center shadow-2xl">
        <CheckCircle2 className="mx-auto h-12 w-12 text-success" strokeWidth={1.75} />
        <h2 className="mt-3 text-xl font-bold text-ink">আপনার হিসাব চলে এসেছে</h2>
        <p className="mt-1 text-sm text-ink-muted">{data.businessProfile.shopName}</p>
        <dl className="mt-5 divide-y divide-border rounded-2xl bg-canvas px-4">
          {rows.map(([label, value]) => (
            <div key={label} className="flex items-center justify-between py-3 text-sm">
              <dt className="text-ink-muted">{label}</dt>
              <dd className="font-semibold tabular-nums text-ink">{value}</dd>
            </div>
          ))}
        </dl>
        <button type="button" onClick={onClose} className={`mt-6 ${MAIN_BUTTON}`}>
          খাতা খুলুন
        </button>
        <button type="button" onClick={onOlder} className={`mt-1 text-sm ${TEXT_BUTTON}`}>
          কিছু কম মনে হচ্ছে? আগের কপি দেখুন
        </button>
      </div>
    </Presence>
  );
}
