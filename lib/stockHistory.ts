/**
 * "কবে কিনলো, কবে কমালো" (owner, 2026-12-03): one product's stock changes by date, newest first,
 * built from the stockMovements the app already records with every sale, purchase and manual
 * change. Display only — nothing here changes stock.
 */
import type { StockMovement, StockMovementReason } from '@/types/domain';

export type StockHistoryTone = 'in' | 'out' | 'fix';

export interface StockHistoryRow {
  id: string;
  date: string;
  label: string;
  deltaQty: number;
  note: string;
  tone: StockHistoryTone;
}

export interface StockHistoryTotals {
  /** net from purchases (after edits / voids) */
  bought: number;
  /** net out through sales (after edits / voids), as a positive number */
  sold: number;
  /** added by hand ("স্টক যোগ") */
  addedByHand: number;
  /** taken out by hand without a sale ("স্টক কমান": family, damaged, given away), positive */
  removedByHand: number;
}

const LABEL: Record<StockMovementReason, string> = {
  purchase: 'কেনা',
  sale: 'বিক্রি',
  manual_add: 'স্টক যোগ',
  manual_remove: 'স্টক কমানো',
  transfer: 'ট্রান্সফার',
  edit_adjustment: 'সংশোধন',
  void_reversal: 'বাতিল',
};

function toneOf(m: StockMovement): StockHistoryTone {
  if (m.reason === 'edit_adjustment' || m.reason === 'void_reversal') return 'fix';
  return m.deltaQty >= 0 ? 'in' : 'out';
}

export function stockHistory(movements: StockMovement[], productId: string): { rows: StockHistoryRow[]; totals: StockHistoryTotals; transferred: number } {
  const mine = movements
    .filter((m) => m.productId === productId && m.deltaQty !== 0)
    .sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt));

  const totals: StockHistoryTotals = { bought: 0, sold: 0, addedByHand: 0, removedByHand: 0 };
  let transferred = 0;
  for (const m of mine) {
    if (m.sourceType === 'purchase') totals.bought += m.deltaQty;
    else if (m.sourceType === 'sale') totals.sold -= m.deltaQty;
    else if (m.reason === 'transfer') transferred -= m.deltaQty;
    else if (m.deltaQty > 0) totals.addedByHand += m.deltaQty;
    else totals.removedByHand -= m.deltaQty;
  }

  const rows = mine.map((m) => ({
    id: m.id,
    date: m.date,
    label: m.reason === 'transfer' && m.partyName ? `ট্রান্সফার → ${m.partyName}` : LABEL[m.reason] ?? 'স্টক বদল',
    deltaQty: m.deltaQty,
    note: m.note ?? '',
    tone: toneOf(m),
  }));
  return { rows, totals, transferred };
}

/** Ready reasons for "স্টক কমান" / "স্টক যোগ" so a family take-out is easy to find later. */
export const STOCK_REMOVE_REASONS = ['নিজে / পরিবার নিল', 'অন্যকে দিলাম', 'নষ্ট / মেয়াদ শেষ', 'হারিয়ে গেছে'] as const;
export const STOCK_ADD_REASONS = ['নতুন মাল এসেছে', 'ফেরত এসেছে', 'গুনে বেশি পেলাম'] as const;
