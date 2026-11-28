'use client';

/** The one "Subscribe" button (owner 29/11): purple, white text, soft glow; slim size for strips. */
import React from 'react';
import { Crown } from 'lucide-react';
import { cn } from '@/lib/utils';

export function SubscribeButton({ onClick, className }: { onClick: () => void; className?: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        'inline-flex shrink-0 items-center gap-1.5 rounded-full bg-tile-purple-fg px-4 py-1.5 text-xs font-bold tracking-wide text-white',
        'shadow-lg shadow-tile-purple-fg/40 ring-1 ring-white/25 ring-inset transition active:scale-95 active:shadow-sm',
        className,
      )}
    >
      <Crown className="h-3.5 w-3.5" /> Subscribe
    </button>
  );
}
