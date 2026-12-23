'use client';

/** Hero: a small khata to try with a finger. Pick an amount, tap what happened, see it written. */
import React, { useState } from 'react';
import { Cloud, RotateCcw, Smartphone, Wifi, WifiOff } from 'lucide-react';
import { AppIcon, type AppIconName } from '@/components/ui/AppIcon';
import { DEMO_START, demoAmount, demoOnline, writeDemo, type DemoKhata, type DemoKind } from '@/lib/demoKhata';
import { formatBanglaNumber, formatTaka } from '@/lib/format';

const AMOUNTS = [100, 500, 1000];
const ACTIONS: { kind: DemoKind; label: string; icon: AppIconName }[] = [
  { kind: 'sale', label: 'বিক্রি', icon: 'sale' },
  { kind: 'due', label: 'বাকি দিলাম', icon: 'book-due' },
  { kind: 'collect', label: 'বাকি আদায়', icon: 'due-collect' },
  { kind: 'expense', label: 'খরচ', icon: 'expense' },
];
/** Sign and colour of the amount in the khata line. */
const LOOK: Record<DemoKind, [string, string]> = {
  sale: ['+', 'text-success'],
  collect: ['+', 'text-success'],
  due: ['', 'text-tile-orange-fg'],
  expense: ['-', 'text-danger'],
};

export function LandingDemo() {
  const [khata, setKhata] = useState<DemoKhata>(DEMO_START);
  const [amount, setAmount] = useState(500);
  const [online, setOnline] = useState(true);
  const tried = khata.lines[0].id > DEMO_START.lines[0].id;

  const write = (kind: DemoKind) => setKhata((k) => writeDemo(k, kind, amount, online));
  const toggleNet = () => {
    if (!online) setKhata(demoOnline);
    setOnline(!online);
  };
  const waiting = khata.lines.filter((l) => l.waiting).length;

  return (
    <div className="lp-glass w-full max-w-sm rounded-3xl p-2.5 text-ink">
      <div className="overflow-hidden rounded-2xl bg-canvas">
        <div className="flex items-center justify-between bg-primary-gradient py-2 pr-2 pl-4 text-on-primary">
          <p className="text-sm font-bold">নমুনা খাতা</p>
          <button
            type="button"
            role="switch"
            aria-checked={online}
            aria-label="নমুনা খাতার ইন্টারনেট"
            onClick={toggleNet}
            className={`flex h-11 items-center gap-1.5 rounded-full px-3.5 text-xs font-semibold transition-colors ${online ? 'bg-white/20' : 'bg-warning-soft text-warning-ink'}`}
          >
            {online ? <Wifi className="h-4 w-4" /> : <WifiOff className="h-4 w-4" />} {online ? 'নেট আছে' : 'নেট নেই'}
          </button>
        </div>

        <dl className="grid grid-cols-3 gap-2 p-3 text-center">
          {(
            [
              ['হাতে টাকা', khata.cash, 'text-ink'],
              ['বাকি পাবেন', khata.due, 'text-tile-orange-fg'],
              ['আজ বিক্রি', khata.sales, 'text-success'],
            ] as const
          ).map(([label, value, tone]) => (
            <div key={label} className="rounded-xl bg-white px-1 py-2">
              <dt className="text-xs text-ink-muted">{label}</dt>
              <dd className={`text-base font-bold tabular-nums ${tone}`}>
                <span key={value} className="lp-pop">
                  {formatTaka(value)}
                </span>
              </dd>
            </div>
          ))}
        </dl>

        <ul aria-live="polite" className="lp-page mx-3 h-44 overflow-hidden rounded-xl">
          {khata.lines.map((l) => (
            <li key={l.id} className={`flex h-11 items-center gap-2 pr-3 text-sm ${l.id > 2 ? 'lp-write' : ''}`}>
              <span className="flex w-11 shrink-0 justify-center text-ink-subtle" title={l.waiting ? 'ফোনে লেখা আছে' : 'অনলাইনেও কপি আছে'}>
                {l.waiting ? <Smartphone className="h-4 w-4" /> : <Cloud className="h-4 w-4" />}
              </span>
              <span className="min-w-0 flex-1 truncate font-medium">{l.text}</span>
              <span className={`font-bold tabular-nums ${LOOK[l.kind][1]}`}>
                {LOOK[l.kind][0]}
                {formatTaka(l.amount)}
              </span>
            </li>
          ))}
        </ul>

        <div className="space-y-2.5 p-3">
          <div role="radiogroup" aria-label="কত টাকা" className="grid grid-cols-3 gap-2">
            {AMOUNTS.map((a) => (
              <button
                key={a}
                type="button"
                role="radio"
                aria-checked={amount === a}
                onClick={() => setAmount(a)}
                className={`h-11 rounded-full border text-sm font-bold ${amount === a ? 'border-primary bg-secondary text-primary-ink' : 'border-border-strong/60 bg-white text-ink-muted'}`}
              >
                {formatTaka(a)}
              </button>
            ))}
          </div>
          <div className="grid grid-cols-4 gap-2">
            {ACTIONS.map((a) => (
              <button
                key={a.kind}
                type="button"
                disabled={demoAmount(khata, a.kind, amount) <= 0}
                onClick={() => write(a.kind)}
                className="flex flex-col items-center gap-1 rounded-xl bg-white py-2 text-xs font-semibold shadow-sm transition-transform active:scale-95 disabled:opacity-40"
              >
                <span className="h-8 w-8">
                  <AppIcon name={a.icon} />
                </span>
                {a.label}
              </button>
            ))}
          </div>
          <p className="flex min-h-11 items-center justify-between gap-2 text-xs text-ink-muted">
            <span>
              {!online
                ? waiting
                  ? `নেট নেই, তবু ${formatBanglaNumber(waiting)}টা হিসাব ফোনে লেখা আছে। এবার নেট চালু করুন।`
                  : 'নেট বন্ধ। এবার একটা হিসাব লিখে দেখুন।'
                : tried
                  ? 'এত সহজ! উপরের “নেট আছে” চেপে নেট বন্ধ করেও দেখুন।'
                  : 'টাকার অঙ্ক বেছে নিচের একটা বাটন চাপুন।'}
            </span>
            {tried && (
              <button type="button" onClick={() => setKhata(DEMO_START)} aria-label="নমুনা খাতা আবার শুরু করুন" className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-primary-ink">
                <RotateCcw className="h-4 w-4" />
              </button>
            )}
          </p>
        </div>
      </div>
    </div>
  );
}
