'use client';

/**
 * Admin colours (owner, 23/12/2026: "everything looks the same is boring and hard to read"). One
 * colour = one meaning on every admin page: green paid / extend, sky trial / facts, gold waiting or
 * grace / notes, red over / blocked, purple earlier khatas, teal referral, indigo everyone / history.
 */
import type { LucideIcon } from 'lucide-react';
import React from 'react';
import { graceState } from './AdminShell';

export type Tone = 'indigo' | 'sky' | 'green' | 'gold' | 'red' | 'purple' | 'teal' | 'orange' | 'slate';

/** Whole class names, so Tailwind finds them. */
export const TONES: Record<Tone, { bg: string; fg: string; solid: string; ring: string; stripe: string; top: string }> = {
  indigo: { bg: 'bg-tile-indigo-bg', fg: 'text-tile-indigo-fg', solid: 'bg-tile-indigo-fg', ring: 'ring-tile-indigo-fg', stripe: 'border-l-tile-indigo-fg', top: 'border-t-tile-indigo-fg' },
  sky: { bg: 'bg-tile-sky-bg', fg: 'text-tile-sky-fg', solid: 'bg-tile-sky-fg', ring: 'ring-tile-sky-fg', stripe: 'border-l-tile-sky-fg', top: 'border-t-tile-sky-fg' },
  green: { bg: 'bg-tile-green-bg', fg: 'text-tile-green-fg', solid: 'bg-tile-green-fg', ring: 'ring-tile-green-fg', stripe: 'border-l-tile-green-fg', top: 'border-t-tile-green-fg' },
  gold: { bg: 'bg-tile-gold-bg', fg: 'text-tile-gold-fg', solid: 'bg-tile-gold-fg', ring: 'ring-tile-gold-fg', stripe: 'border-l-tile-gold-fg', top: 'border-t-tile-gold-fg' },
  red: { bg: 'bg-tile-red-bg', fg: 'text-tile-red-fg', solid: 'bg-tile-red-fg', ring: 'ring-tile-red-fg', stripe: 'border-l-tile-red-fg', top: 'border-t-tile-red-fg' },
  purple: { bg: 'bg-tile-purple-bg', fg: 'text-tile-purple-fg', solid: 'bg-tile-purple-fg', ring: 'ring-tile-purple-fg', stripe: 'border-l-tile-purple-fg', top: 'border-t-tile-purple-fg' },
  teal: { bg: 'bg-tile-teal-bg', fg: 'text-tile-teal-fg', solid: 'bg-tile-teal-fg', ring: 'ring-tile-teal-fg', stripe: 'border-l-tile-teal-fg', top: 'border-t-tile-teal-fg' },
  orange: { bg: 'bg-tile-orange-bg', fg: 'text-tile-orange-fg', solid: 'bg-tile-orange-fg', ring: 'ring-tile-orange-fg', stripe: 'border-l-tile-orange-fg', top: 'border-t-tile-orange-fg' },
  slate: { bg: 'bg-tile-slate-bg', fg: 'text-tile-slate-fg', solid: 'bg-tile-slate-fg', ring: 'ring-tile-slate-fg', stripe: 'border-l-tile-slate-fg', top: 'border-t-tile-slate-fg' },
};

/** Every other row lightly tinted: the eye stays on one line of a wide table. */
export const ZEBRA = 'odd:bg-white even:bg-canvas/60';

/** A user's colour: the state of the subscription (blocked = grey). */
export function userTone(u: { status: string; subscription: { status: string; expiresAt: string | Date } }): Tone {
  if (u.status === 'blocked') return 'slate';
  const g = graceState(u.subscription).state;
  if (g === 'grace') return 'gold';
  if (g === 'locked') return 'red';
  return u.subscription.status === 'trial' ? 'sky' : 'green';
}

export const PAYMENT_TONE: Record<string, Tone> = { pending: 'gold', approved: 'green', rejected: 'red', revoked: 'orange' };

/** Coloured top of a box: icon, name, and what is said about it. */
export function SectionHead({ tone, icon: Icon, title, hint, right }: { tone: Tone; icon: LucideIcon; title: React.ReactNode; hint?: string; right?: React.ReactNode }) {
  const t = TONES[tone];
  return (
    <div className={`flex items-center gap-3 px-4 py-3 ${t.bg}`}>
      <span className={`grid h-9 w-9 shrink-0 place-items-center rounded-xl text-white ${t.solid}`}>
        <Icon className="h-4 w-4" />
      </span>
      <div className="min-w-0 flex-1">
        <h2 className="text-sm font-extrabold text-ink">{title}</h2>
        {hint && <p className="text-xs text-ink-muted">{hint}</p>}
      </div>
      {right}
    </div>
  );
}
