'use client';

/**
 * "শুরুর ক্যাশ" card (owner: daily cash matching was too hard).
 * Shows each channel's balance at the start of the chosen day. For today, "মেলান" lets the owner
 * type the amount they actually counted; the app records the difference with a note and carries on
 * from that amount. Works offline (local DB only).
 */
import React, { useMemo, useState } from 'react';
import { Scale } from 'lucide-react';
import { useJomarkhata } from '@/context/JomarkhataContext';
import { openingBalancesAt } from '@/services/financeCalculator';
import { formatBanglaDate, formatTaka, PAYMENT_CHANNELS } from '@/lib/format';
import type { PaymentChannel } from '@/types/domain';

export function OpeningCashCard({ day }: { day: Date }) {
  const { data, actions, showToast } = useJomarkhata();
  const [editing, setEditing] = useState<PaymentChannel | null>(null);
  const [amount, setAmount] = useState('');
  const [note, setNote] = useState('');
  const [saving, setSaving] = useState(false);

  const balances = useMemo(
    () => (data ? openingBalancesAt(data.businessProfile, data.moneyMovements, day) : null),
    [data, day]
  );
  if (!data || !balances) return null;

  const isToday = new Date().toDateString() === day.toDateString();
  const save = async () => {
    if (!editing || amount.trim() === '') return;
    setSaving(true);
    try {
      await actions.adjustOpeningBalance(editing, Number(amount), note);
      setEditing(null);
      setAmount('');
      setNote('');
    } catch (e) {
      showToast((e as Error).message, 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="rounded-3xl bg-white p-5 shadow-card">
      <h2 className="flex items-center gap-2 text-sm font-semibold text-ink">
        <Scale className="h-4 w-4 text-primary-ink" />
        {isToday ? 'আজ শুরুর ক্যাশ' : `শুরুর ক্যাশ: ${formatBanglaDate(day.toISOString())}`}
      </h2>
      <div className="mt-3 space-y-2">
        {PAYMENT_CHANNELS.map((c) => (
          <div key={c.id} className="rounded-xl bg-surface-muted px-3 py-2">
            <div className="flex items-center justify-between gap-2 text-sm">
              <span className="text-ink-muted">{c.label}</span>
              <span className="flex items-center gap-2">
                <span className="font-bold tabular-nums text-ink">{formatTaka(balances[c.id])}</span>
                {isToday && editing !== c.id && (
                  <button
                    type="button"
                    onClick={() => {
                      setEditing(c.id);
                      setAmount('');
                      setNote('');
                    }}
                    className="rounded-lg bg-secondary px-2.5 py-1 text-xs font-bold text-primary-ink"
                  >
                    মেলান
                  </button>
                )}
              </span>
            </div>
            {editing === c.id && (
              <div className="mt-2 space-y-2">
                <p className="text-xs text-ink-muted">
                  অ্যাপের হিসাবে আজ শুরুর {c.label} {formatTaka(balances[c.id])}। আসলে কত আছে গুনে লিখুন:
                </p>
                <input
                  type="number"
                  inputMode="numeric"
                  min={0}
                  autoFocus
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  placeholder="আসল টাকা"
                  aria-label={`আসল ${c.label}`}
                  className="h-11 w-full rounded-xl border border-border-strong bg-white px-3 text-base text-ink focus:border-primary-ink focus:outline-none"
                />
                <input
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="নোট (ঐচ্ছিক), যেমন: হিসাব লিখতে ভুলে গেছি"
                  aria-label="নোট"
                  className="h-11 w-full rounded-xl border border-border-strong bg-white px-3 text-sm text-ink focus:border-primary-ink focus:outline-none"
                />
                <div className="flex gap-2">
                  <button type="button" onClick={() => setEditing(null)} className="h-11 flex-1 rounded-xl bg-white text-sm font-semibold text-ink-muted">
                    বাদ দিন
                  </button>
                  <button
                    type="button"
                    disabled={saving || amount.trim() === ''}
                    onClick={save}
                    className="h-11 flex-1 rounded-xl bg-primary-gradient text-sm font-bold text-on-primary disabled:opacity-50"
                  >
                    ঠিক করুন
                  </button>
                </div>
              </div>
            )}
          </div>
        ))}
      </div>
      {isToday && <p className="mt-2 text-xs text-ink-subtle">মেলালে বিক্রি বা খরচের হিসাব বদলায় না, শুধু ক্যাশের অংক ঠিক হয়।</p>}
    </div>
  );
}
