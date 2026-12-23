'use client';

import React, { useEffect, useRef } from 'react';
import { X } from 'lucide-react';
import { useSheetGuard } from '@/lib/sheet-guard';
import { AppIcon, type AppIconName } from './AppIcon';
import type { FeatureTone } from './FeatureIcon';
import { Presence } from './Presence';

/** Coloured head (owner, 23/12/2026): বিক্রি, কেনা, বাকি, খরচ… are told apart before reading the title. */
const HEAD: Record<FeatureTone, string> = {
  green: 'bg-tile-green-bg border-tile-green-fg',
  blue: 'bg-tile-blue-bg border-tile-blue-fg',
  orange: 'bg-tile-orange-bg border-tile-orange-fg',
  red: 'bg-tile-red-bg border-tile-red-fg',
  teal: 'bg-tile-teal-bg border-tile-teal-fg',
  indigo: 'bg-tile-indigo-bg border-tile-indigo-fg',
  purple: 'bg-tile-purple-bg border-tile-purple-fg',
  sky: 'bg-tile-sky-bg border-tile-sky-fg',
  gold: 'bg-tile-gold-bg border-tile-gold-fg',
  slate: 'bg-tile-slate-bg border-tile-slate-fg',
};

interface ModalSheetProps {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
  maxWidthClass?: string;
  /** Same colour as this feature's button on the home page. */
  tone?: FeatureTone;
  icon?: AppIconName;
}

export function ModalSheet({
  open,
  onClose,
  title,
  subtitle,
  children,
  footer,
  maxWidthClass = 'lg:max-w-xl',
  tone,
  icon,
}: ModalSheetProps) {
  const { markDirty } = useSheetGuard();
  // Native listener (capture) so every typed character in any field marks the form as unsaved.
  const bodyRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = bodyRef.current;
    if (!open || !el) return;
    el.addEventListener('input', markDirty, true);
    el.addEventListener('change', markDirty, true);
    return () => {
      el.removeEventListener('input', markDirty, true);
      el.removeEventListener('change', markDirty, true);
    };
  });
  useEffect(() => {
    if (!open) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', handleKey);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', handleKey);
      document.body.style.overflow = prevOverflow;
    };
  }, [open, onClose]);

  return (
    <Presence
          open={open}
          className="fixed inset-0 z-50 flex items-end justify-center lg:items-center lg:p-6"
          role="dialog"
          aria-modal="true"
          aria-label={title}
        >
          <div
            onClick={onClose}
            className="jk-fade fixed inset-0 bg-ink/45 backdrop-blur-[2px]"
          />

          <div
            className={`jk-sheet-in relative z-10 flex max-h-[92dvh] w-full flex-col overflow-hidden rounded-t-3xl bg-canvas shadow-2xl lg:max-h-[88dvh] lg:rounded-3xl ${maxWidthClass}`}
          >
            <div className={`shrink-0 border-b-2 transition-colors duration-200 ${tone ? HEAD[tone] : 'border-border bg-white'}`}>
            {/* Mobile drag handle */}
            <div className="flex justify-center pt-2.5 pb-1 lg:hidden">
              <div className="h-1.5 w-10 rounded-full bg-ink/25" />
            </div>

            {/* Header */}
            <div className="flex items-center justify-between gap-3 px-4 pt-1 pb-2 lg:px-5 lg:pt-3">
              {icon && (
                <span aria-hidden="true" className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-white shadow-sm">
                  <AppIcon name={icon} />
                </span>
              )}
              <div className="min-w-0 flex-1">
                <h2 className="truncate text-lg font-semibold text-ink">{title}</h2>
                {subtitle && <p className="truncate text-xs text-ink-muted">{subtitle}</p>}
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="বন্ধ করুন"
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-white/80 text-ink transition-colors hover:bg-white active:scale-95"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            </div>

            {/* Body */}
            <div ref={bodyRef} className="jk-sheet-body flex-1 overflow-y-auto px-4 py-3 lg:px-5">
              {children}
            </div>

            {/* Footer */}
            {footer && (
              <div className="border-t border-border bg-white px-4 py-2.5 pb-safe lg:px-5">
                {footer}
              </div>
            )}
          </div>
    </Presence>
  );
}
