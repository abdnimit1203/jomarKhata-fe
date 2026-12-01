'use client';

/**
 * One period filter for every date-filtered list (sales, purchases, expenses, reports):
 * presets plus "অন্য সময়", which offers two ways (demo feedback: date-wise AND month-wise):
 *   মাস অনুযায়ী — the month + year picker (any month back to the oldest record);
 *   তারিখ অনুযায়ী — a "থেকে" and a "পর্যন্ত" date (same date twice = one day).
 */
import React, { useMemo, useState } from 'react';
import { SegmentedControl } from './segmented';
import { MonthYearPicker } from './MonthYearPicker';
import { DateInput } from './DateInput';
import { getPeriodBounds } from '@/services/financeCalculator';
import { currentMonth, monthRange, yearOptions, type MonthValue } from '@/lib/months';
import type { PeriodPreset } from '@/types/domain';

export type PeriodChoice = PeriodPreset | 'pick';

export const PERIOD_LABELS: Partial<Record<PeriodChoice, string>> = {
  today: 'আজ',
  week: 'সপ্তাহ',
  month: 'এই মাস',
  pick: 'তারিখ বাছুন',
  all: 'সব',
};

/** State + date range for a period filter. `dates` = the list's dates (for the year choices). */
const ymd = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

/** `yyyy-MM-dd` pair -> inclusive day range (swapped if given backwards). */
function daysRange(from: string, to: string): { start: Date; end: Date } {
  const [a, b] = from <= to ? [from, to] : [to, from];
  const [y1, m1, d1] = a.split('-').map(Number);
  const [y2, m2, d2] = b.split('-').map(Number);
  return { start: new Date(y1, m1 - 1, d1, 0, 0, 0, 0), end: new Date(y2, m2 - 1, d2, 23, 59, 59, 999) };
}

export function usePeriodFilter(dates: Array<string | undefined>, initial: PeriodChoice = 'pick') {
  const [period, setPeriod] = useState<PeriodChoice>(initial);
  const [picked, setPicked] = useState<MonthValue>(() => currentMonth());
  const [pickMode, setPickMode] = useState<'month' | 'days'>('month');
  const [from, setFrom] = useState(() => ymd(new Date()));
  const [to, setTo] = useState(() => ymd(new Date()));
  const years = useMemo(() => yearOptions(dates), [dates]);
  const range = useMemo(
    () => (period !== 'pick' ? getPeriodBounds(period) : pickMode === 'days' && from && to ? daysRange(from, to) : monthRange(picked)),
    [period, picked, pickMode, from, to],
  );
  return { period, setPeriod, picked, setPicked, pickMode, setPickMode, from, setFrom, to, setTo, years, range };
}

export type PeriodFilterState = ReturnType<typeof usePeriodFilter>;

export function PeriodFilter({
  state,
  presets = ['today', 'pick', 'all'],
  className = '',
}: {
  state: PeriodFilterState;
  presets?: PeriodChoice[];
  className?: string;
}) {
  return (
    <div className={`w-full space-y-2 ${className}`}>
      <SegmentedControl
        aria-label="সময়কাল"
        variant="track"
        size="sm"
        fullWidth
        value={state.period}
        onValueChange={(v) => state.setPeriod(v as PeriodChoice)}
        // five choices don't fit at 360px with "এই মাস", so the short "মাস" is used then
        options={presets.map((p) => ({ value: p, label: p === 'month' && presets.length > 4 ? 'মাস' : PERIOD_LABELS[p] ?? p }))}
      />
      {state.period === 'pick' && (
        <div className="space-y-2 rounded-2xl bg-surface-muted p-2.5">
          <SegmentedControl
            aria-label="কীভাবে বাছবেন"
            variant="chips"
            emphasis="soft"
            size="sm"
            value={state.pickMode}
            onValueChange={(v) => state.setPickMode(v as 'month' | 'days')}
            options={[
              { value: 'month', label: 'মাস অনুযায়ী' },
              { value: 'days', label: 'তারিখ অনুযায়ী' },
            ]}
          />
          {state.pickMode === 'month' ? (
            <MonthYearPicker value={state.picked} onChange={state.setPicked} years={state.years} />
          ) : (
            <div className="grid grid-cols-2 gap-2">
              <div>
                <span className="mb-1 block text-xs font-semibold text-ink-muted">থেকে</span>
                <DateInput value={state.from} onChange={state.setFrom} aria-label="শুরুর তারিখ" />
              </div>
              <div>
                <span className="mb-1 block text-xs font-semibold text-ink-muted">পর্যন্ত</span>
                <DateInput value={state.to} onChange={state.setTo} aria-label="শেষের তারিখ" />
              </div>
              <p className="col-span-2 text-xs text-ink-muted">এক দিনের হিসাব দেখতে দুটোতেই একই তারিখ দিন।</p>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
