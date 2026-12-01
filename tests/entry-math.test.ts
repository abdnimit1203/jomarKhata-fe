/**
 * Architecture review 2026-12-01, candidate 3: one place for entry and view math
 * (services/financeCalculator.ts). Forms, service and views all call these.
 */
import { describe, expect, it } from 'vitest';
import { computeEntryTotals, expenseBreakdown, groupDueRowsByMonth, sumActive } from '@/services/financeCalculator';
import type { DueTransaction, ExpenseRecord } from '@/types/domain';

describe('computeEntryTotals', () => {
  it('subtotal − discount = total; paid capped at total; the rest is due', () => {
    expect(computeEntryTotals({ lineTotals: [300, 200.4], discount: 50, paid: 100 })).toEqual({
      subtotal: 500,
      discount: 50,
      total: 450,
      paidAmount: 100,
      dueAmount: 350,
    });
  });

  it('discount can never exceed the subtotal (form and service now agree)', () => {
    const t = computeEntryTotals({ lineTotals: [100], discount: 500, paid: 0 });
    expect([t.discount, t.total, t.dueAmount]).toEqual([100, 0, 0]);
  });

  it('negative or missing numbers count as zero; overpay is capped', () => {
    expect(computeEntryTotals({ lineTotals: [200], discount: -5, paid: 999 })).toMatchObject({ discount: 0, paidAmount: 200, dueAmount: 0 });
    expect(computeEntryTotals({ lineTotals: [200], paid: Number.NaN })).toMatchObject({ paidAmount: 0, dueAmount: 200 });
  });
});

describe('view math', () => {
  it('sumActive skips voided rows', () => {
    const rows = [
      { status: 'active' as const, total: 100, dueAmount: 40 },
      { status: 'voided' as const, total: 900, dueAmount: 900 },
      { status: 'active' as const, total: 50, dueAmount: 0 },
    ];
    expect(sumActive(rows, ['total', 'dueAmount'])).toEqual({ total: 150, dueAmount: 40 });
  });

  it('expenseBreakdown: active rows in range, by category, biggest first', () => {
    const e = (category: string, amount: number, date: string, status: 'active' | 'voided' = 'active') =>
      ({ id: `${category}${amount}`, category, amount, date, status }) as unknown as ExpenseRecord;
    const range = { start: new Date('2026-12-01T00:00:00'), end: new Date('2026-12-31T23:59:59') };
    const out = expenseBreakdown(
      [e('ভাড়া', 600, '2026-12-02T10:00:00'), e('বিল', 200, '2026-12-03T10:00:00'), e('বিল', 200, '2026-12-04T10:00:00'), e('বেতন', 999, '2026-11-30T10:00:00'), e('ভাড়া', 500, '2026-12-05T10:00:00', 'voided')],
      range
    );
    expect(out).toEqual([
      { category: 'ভাড়া', amount: 600, percent: 60 },
      { category: 'বিল', amount: 400, percent: 40 },
    ]);
  });

  it('groupDueRowsByMonth keeps order and counts only active rows', () => {
    const d = (id: string, date: string, direction: 'given' | 'received', amount: number, status: 'active' | 'voided' = 'active') =>
      ({ id, date, direction, amount, status }) as unknown as DueTransaction;
    const g = groupDueRowsByMonth([
      d('a', '2026-12-05T10:00:00', 'given', 300),
      d('b', '2026-12-02T10:00:00', 'received', 100),
      d('c', '2026-12-01T10:00:00', 'given', 999, 'voided'),
      d('e', '2026-11-20T10:00:00', 'given', 50),
    ]);
    expect(g.map((x) => [x.year, x.month, x.rows.length, x.gave, x.got, x.net])).toEqual([
      [2026, 11, 3, 300, 100, 200],
      [2026, 10, 1, 50, 0, 50],
    ]);
  });
});
