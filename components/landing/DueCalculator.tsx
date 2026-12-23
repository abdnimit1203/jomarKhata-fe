'use client';

/** "How much goes on credit in a month?" Plain arithmetic on the visitor's own number, no claims. */
import React, { useState } from 'react';
import { formatTaka } from '@/lib/format';

const DAYS = 30;

export function DueCalculator() {
  const [perDay, setPerDay] = useState(500);
  const [forget, setForget] = useState(5);
  const month = perDay * DAYS;
  return (
    <div className="rounded-3xl bg-white p-5 shadow-card md:p-7">
      <label htmlFor="due-day" className="flex items-baseline justify-between gap-3 text-base font-semibold">
        দিনে কত টাকার বাকি দেন? <span className="shrink-0 text-xl font-bold whitespace-nowrap text-primary-ink tabular-nums">{formatTaka(perDay)}</span>
      </label>
      <input id="due-day" type="range" min={100} max={5000} step={100} value={perDay} onChange={(e) => setPerDay(Number(e.target.value))} className="lp-range mt-2 h-11 w-full" />
      <label htmlFor="due-forget" className="mt-3 flex items-baseline justify-between gap-3 text-base font-semibold">
        ১০০ টাকায় কত টাকা লিখতে ভুলে যান? <span className="shrink-0 text-xl font-bold whitespace-nowrap text-primary-ink tabular-nums">{formatTaka(forget)}</span>
      </label>
      <input id="due-forget" type="range" min={0} max={20} value={forget} onChange={(e) => setForget(Number(e.target.value))} className="lp-range mt-2 h-11 w-full" />
      <dl className="mt-4 grid grid-cols-2 gap-3 text-center" aria-live="polite">
        <div className="rounded-2xl bg-tile-orange-bg px-2 py-4">
          <dt className="text-sm text-ink">মাসে বাকিতে যায়</dt>
          <dd className="mt-1 text-2xl font-bold text-ink tabular-nums">{formatTaka(month)}</dd>
        </div>
        <div className="rounded-2xl bg-danger-soft px-2 py-4">
          <dt className="text-sm text-ink">হিসাব থেকে হারায়</dt>
          <dd className="mt-1 text-2xl font-bold text-danger tabular-nums">{formatTaka(Math.round((month * forget) / 100))}</dd>
        </div>
      </dl>
    </div>
  );
}
