'use client';

import React, { useState } from 'react';
import { CheckCircle2, AlertCircle, Info, X } from 'lucide-react';
import type { ToastMessage } from '@/context/JomarkhataContext';

export function DashboardSkeleton() {
  return (
    <div className="mx-auto max-w-5xl space-y-5 p-4 lg:p-6">
      <div className="h-44 w-full animate-pulse rounded-3xl bg-secondary-hover" />
      <div className="grid grid-cols-2 gap-3">
        <div className="h-16 animate-pulse rounded-2xl bg-surface-muted" />
        <div className="h-16 animate-pulse rounded-2xl bg-surface-muted" />
      </div>
      <div className="grid grid-cols-4 gap-3">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="h-20 animate-pulse rounded-2xl bg-surface-muted" />
        ))}
      </div>
      <div className="space-y-2.5">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="h-16 animate-pulse rounded-2xl bg-white" />
        ))}
      </div>
    </div>
  );
}

interface EmptyStateProps {
  icon: React.ReactNode;
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
}

export function EmptyState({
  icon,
  title,
  description,
  actionLabel,
  onAction,
}: EmptyStateProps) {
  return (
    <div className="flex flex-col items-center justify-center rounded-3xl bg-white px-6 py-12 text-center shadow-card">
      <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-secondary text-primary-ink">
        {icon}
      </div>
      <h3 className="mt-4 text-base font-semibold text-ink">{title}</h3>
      <p className="mt-1.5 max-w-xs text-sm text-ink-muted">{description}</p>
      {actionLabel && onAction && (
        <button
          type="button"
          onClick={onAction}
          className="mt-5 flex h-12 items-center justify-center rounded-full bg-primary-gradient px-6 text-sm font-semibold text-on-primary shadow-sm transition-colors hover:brightness-[0.97] active:scale-[0.98]"
        >
          {actionLabel}
        </button>
      )}
    </div>
  );
}

export function ToastContainer({
  toasts,
  onDismiss,
}: {
  toasts: ToastMessage[];
  onDismiss: (id: string) => void;
}) {
  // A dismissed toast stays until its closing animation ends (then onAnimationEnd drops it).
  const [previous, setPrevious] = useState(toasts);
  const [leaving, setLeaving] = useState<ToastMessage[]>([]);
  if (toasts !== previous) {
    const gone = previous.filter((p) => !toasts.some((t) => t.id === p.id));
    setPrevious(toasts);
    if (gone.length > 0) setLeaving((l) => [...l, ...gone]);
  }
  const leavingIds = new Set(leaving.map((t) => t.id));
  return (
    <div className="pointer-events-none fixed top-4 right-4 left-4 z-[70] flex flex-col items-center gap-2 lg:left-auto lg:w-96">
        {[...leaving, ...toasts].map((t) => (
          <div
            key={t.id}
            data-closing={leavingIds.has(t.id) ? '' : undefined}
            onAnimationEnd={() => {
              if (leavingIds.has(t.id)) setLeaving((l) => l.filter((x) => x.id !== t.id));
            }}
            // White card + coloured edge and icon, so it never blends into the blue header.
            className={`jk-toast-in pointer-events-auto flex w-full items-center gap-2.5 rounded-2xl border-l-4 bg-white px-3.5 py-3 text-sm font-semibold text-ink shadow-hero ring-1 ring-border ${
              t.type === 'error' ? 'border-danger' : t.type === 'info' ? 'border-primary-ink' : 'border-success'
            }`}
          >
            {t.type === 'error' ? (
              <AlertCircle className="h-5 w-5 shrink-0 text-danger" />
            ) : t.type === 'info' ? (
              <Info className="h-5 w-5 shrink-0 text-primary-ink" />
            ) : (
              <CheckCircle2 className="h-5 w-5 shrink-0 text-success" />
            )}
            <span className="flex-1">{t.text}</span>
            <button
              type="button"
              onClick={() => onDismiss(t.id)}
              aria-label="বন্ধ করুন"
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-ink-muted hover:bg-surface-muted"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        ))}
    </div>
  );
}
