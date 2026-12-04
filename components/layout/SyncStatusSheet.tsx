'use client';

import React, { useEffect, useState } from 'react';
import { Cloud, CloudOff, Smartphone } from 'lucide-react';
import { ModalSheet } from '@/components/ui/ModalSheet';
import { useJomarkhata } from '@/context/JomarkhataContext';
import { useOnline } from '@/hooks/use-online';
import { formatBanglaDateTime, formatBanglaNumber } from '@/lib/format';
import type { PendingRow } from '@/types/domain';

/** Table → what the shopkeeper calls it. */
const TABLE_LABEL: Record<string, string> = {
  sales: 'বিক্রি',
  purchases: 'কেনা',
  dueTransactions: 'বাকি লেনদেন',
  expenses: 'খরচ',
  parties: 'পার্টি',
  products: 'পণ্য',
  moneyMovements: 'টাকার হিসাব',
  stockMovements: 'স্টকের হিসাব',
  businessProfile: 'দোকানের তথ্য',
};

/**
 * "হিসাব কোথায় রাখা আছে" (S9, plan 7.7; efficient sync 04/12). Everything is saved on this phone at
 * once; signed in, changes go online by themselves (`pendingRows` = not online yet).
 */
export function SyncStatusSheet({ onClose }: { onClose: () => void }) {
  const { actions, data, auth } = useJomarkhata();
  const online = useOnline();
  const signedIn = auth.status === 'authenticated';
  const [state, setState] = useState<{ count: number; items: PendingRow[] } | null>(null);

  useEffect(() => {
    void actions.getSyncStatus().then(setState);
  }, [actions, data]);

  const waiting = state?.count ?? 0;

  return (
    <ModalSheet open onClose={onClose} title="হিসাব কোথায় রাখা আছে" subtitle={online ? 'ইন্টারনেট আছে' : 'ইন্টারনেট নেই — সমস্যা নেই, অ্যাপ চলবে'}>
      <div className="space-y-3 pb-2">
        <div className="flex items-start gap-3 rounded-2xl bg-tile-green-bg p-4">
          <Smartphone className="mt-0.5 h-5 w-5 shrink-0 text-tile-green-fg" />
          <div>
            <p className="text-base font-bold text-ink">সব হিসাব এই ফোনে সংরক্ষিত</p>
            <p className="text-sm text-ink-muted">ইন্টারনেট থাকুক বা না থাকুক, লেখা প্রতিটি হিসাব সাথে সাথে ফোনে জমা হয়।</p>
          </div>
        </div>
        {signedIn ? (
          <div className="flex items-start gap-3 rounded-2xl bg-surface-muted p-4">
            <Cloud className="mt-0.5 h-5 w-5 shrink-0 text-success" />
            <div>
              <p className="text-base font-bold text-ink">{waiting > 0 ? 'অনলাইনে যাওয়ার অপেক্ষায়' : 'সব হিসাব অনলাইনেও আছে'}</p>
              <p className="text-sm text-ink-muted">
                {waiting > 0
                  ? `${formatBanglaNumber(waiting)}টি পরিবর্তন এখনো অনলাইনে যায়নি। ইন্টারনেট পেলে নিজে থেকেই যাবে।`
                  : 'নতুন হিসাব লিখলে কিছুক্ষণের মধ্যে নিজে থেকেই অনলাইনে যায়।'}
              </p>
            </div>
          </div>
        ) : (
          <div className="flex items-start gap-3 rounded-2xl bg-surface-muted p-4">
            <CloudOff className="mt-0.5 h-5 w-5 shrink-0 text-ink-muted" />
            <div>
              <p className="text-base font-bold text-ink">অনলাইনে রাখা বন্ধ</p>
              <p className="text-sm text-ink-muted">লগইন করলে হিসাবের কপি নিজে থেকেই অনলাইনে থাকবে — ফোন হারালেও ফেরত পাবেন।</p>
            </div>
          </div>
        )}

        {state && state.items.length > 0 && (
          <div>
            <p className="mb-1.5 text-sm font-semibold text-ink-muted">অনলাইনে যাওয়া বাকি</p>
            <ul className="divide-y divide-border rounded-2xl bg-white shadow-card">
              {state.items.slice(0, 20).map((i) => (
                <li key={i.key} className="flex items-center justify-between gap-2 px-3.5 py-2.5 text-sm">
                  <span className="font-semibold text-ink">{TABLE_LABEL[i.table] ?? i.table}</span>
                  <span className="shrink-0 text-xs text-ink-muted">{formatBanglaDateTime(i.at.split('#')[0])}</span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </ModalSheet>
  );
}
