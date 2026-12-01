/**
 * A khata in two numbers (owner, 2026-12-01), so the phone's copy and the online copy can be shown
 * side by side before a restore or an overwrite: how many entries, and when it last changed.
 */
import type { AppDataSnapshot } from '@/services/jomarkhataService';

export interface KhataStats {
  /** Sales + purchases + due entries + expenses (voided ones included: they are history too). */
  entries: number;
  /** Latest change in the khata (ISO), or null for an empty khata. */
  dataAt: string | null;
}

type Stamped = { updatedAt?: string | null; createdAt?: string | null };

export function khataStats(data: Pick<AppDataSnapshot, 'sales' | 'purchases' | 'dueTransactions' | 'expenses' | 'parties' | 'products'>): KhataStats {
  let latest = 0;
  const see = (rows: Stamped[]) => {
    for (const r of rows) {
      const t = Date.parse(r.updatedAt || r.createdAt || '');
      if (t > latest) latest = t;
    }
  };
  const entryTables = [data.sales, data.purchases, data.dueTransactions, data.expenses] as Stamped[][];
  entryTables.forEach(see);
  see(data.parties as Stamped[]);
  see(data.products as Stamped[]);
  return {
    entries: entryTables.reduce((n, rows) => n + rows.length, 0),
    dataAt: latest ? new Date(latest).toISOString() : null,
  };
}

/** Entries in a backup preview (same tables as `khataStats`). */
export function previewEntries(counts: Record<string, number>): number {
  return ['sales', 'purchases', 'dueTransactions', 'expenses'].reduce((n, k) => n + (counts[k] ?? 0), 0);
}
