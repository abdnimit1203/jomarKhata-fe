'use client';

/**
 * ইনস্ট্যান্ট বাকি form (owner, 2026-12-01): only an amount and an optional note — no name, no
 * phone, no channel. See lib/instantDue.ts for how it is stored.
 */
import React, { useState } from 'react';
import { AlertCircle } from 'lucide-react';
import { ModalSheet } from '@/components/ui/ModalSheet';
import { NumericInput } from '@/components/ui/NumericInput';
import { useJomarkhata } from '@/context/JomarkhataContext';
import { parseNumericInput } from '@/lib/format';

interface InstantDueSheetProps {
  kind: 'gave' | 'got' | null;
  onClose: () => void;
}

export function InstantDueSheet({ kind, onClose }: InstantDueSheetProps) {
  const { actions } = useJomarkhata();
  const [amountRaw, setAmountRaw] = useState('');
  const [note, setNote] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const amount = Math.round(Math.max(0, parseNumericInput(amountRaw)));
  const gave = kind === 'gave';

  const close = () => {
    setAmountRaw('');
    setNote('');
    setError(null);
    onClose();
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!kind) return;
    if (amount <= 0) return setError('টাকার পরিমাণ লিখুন।');
    setBusy(true);
    try {
      await actions.recordInstantDue({ kind, amount, note });
      close();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'সংরক্ষণ করা যায়নি।');
    } finally {
      setBusy(false);
    }
  };

  return (
    <ModalSheet
      open={kind !== null}
      onClose={close}
      title={gave ? 'ইনস্ট্যান্ট বাকি দিলাম' : 'ইনস্ট্যান্ট বাকির টাকা পেলাম'}
      tone="orange"
      icon="due-collect"
      subtitle="নাম লাগবে না — শুধু টাকা"
      footer={
        <button
          type="submit"
          form="instant-due-form"
          disabled={busy || amount <= 0}
          className={`flex h-12 w-full items-center justify-center rounded-2xl text-base font-bold text-white shadow-sm disabled:opacity-50 ${
            gave ? 'bg-tile-orange-fg' : 'bg-success'
          }`}
        >
          {busy ? 'সংরক্ষণ হচ্ছে…' : 'সংরক্ষণ করুন'}
        </button>
      }
    >
      <form id="instant-due-form" onSubmit={submit} className="space-y-4">
        {error && (
          <div role="alert" className="flex items-start gap-2 rounded-2xl bg-danger-soft p-3 text-sm font-medium text-danger">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}
        <div>
          <label htmlFor="instant-amount" className="mb-1.5 block text-sm font-semibold text-ink-muted">
            কত টাকা?
          </label>
          <NumericInput id="instant-amount" value={amountRaw} onChange={setAmountRaw} placeholder="যেমন: ২০" inputSize="lg" autoFocus />
        </div>
        <div>
          <label htmlFor="instant-note" className="mb-1 block text-sm text-ink-muted">
            নোট (ঐচ্ছিক)
          </label>
          <input
            id="instant-note"
            type="text"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder={gave ? 'যেমন: রহিমের ছেলে, চা-বিস্কুট' : 'যেমন: রহিমের ছেলে দিল'}
            className="h-11 w-full rounded-xl border border-border-strong bg-surface px-3.5 text-base text-ink focus:border-primary-ink focus:bg-white focus:outline-none"
          />
        </div>
      </form>
    </ModalSheet>
  );
}
