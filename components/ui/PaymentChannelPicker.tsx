'use client';

import React from 'react';
import { Banknote, Building2, Smartphone, Wallet } from 'lucide-react';
import type { PaymentChannel } from '@/types/domain';
import { PAYMENT_CHANNELS } from '@/lib/format';

/** Each way of paying has its own colour when chosen. */
const CHOSEN: Record<PaymentChannel, string> = {
  cash: 'border-tile-green-fg bg-tile-green-bg text-tile-green-fg',
  bkash: 'border-tile-red-fg bg-tile-red-bg text-tile-red-fg',
  nagad: 'border-tile-orange-fg bg-tile-orange-bg text-tile-orange-fg',
  bank: 'border-tile-blue-fg bg-tile-blue-bg text-tile-blue-fg',
};

interface PaymentChannelPickerProps {
  value: PaymentChannel;
  onChange: (channel: PaymentChannel) => void;
  label?: string;
}

function ChannelIcon({ channel, className }: { channel: PaymentChannel; className?: string }) {
  switch (channel) {
    case 'cash':
      return <Banknote className={className} />;
    case 'bkash':
      return <Smartphone className={className} />;
    case 'nagad':
      return <Wallet className={className} />;
    case 'bank':
      return <Building2 className={className} />;
  }
}

export function PaymentChannelPicker({ value, onChange, label }: PaymentChannelPickerProps) {
  return (
    <div>
      {label && <p className="mb-1.5 text-xs font-medium text-ink-muted">{label}</p>}
      <div className="grid grid-cols-4 gap-1.5">
        {PAYMENT_CHANNELS.map((ch) => {
          const active = value === ch.id;
          return (
            <button
              key={ch.id}
              type="button"
              aria-pressed={active}
              onClick={() => onChange(ch.id)}
              className={`flex min-h-11 min-w-0 items-center justify-center gap-1 rounded-xl border-[1.5px] px-1 text-sm font-semibold whitespace-nowrap transition-all active:scale-[0.98] ${
                active
                  ? CHOSEN[ch.id]
                  : 'border-border-strong bg-white text-ink hover:bg-surface-muted'
              }`}
            >
              <ChannelIcon channel={ch.id} className="h-4 w-4 shrink-0" />
              <span>{ch.shortLabel}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
