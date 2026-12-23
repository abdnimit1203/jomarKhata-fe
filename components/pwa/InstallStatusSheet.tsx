'use client';

import React, { useEffect, useState, useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';
import { CheckCircle2, ExternalLink, Loader2, X } from 'lucide-react';
import { INSTALL_EVENT, getInstallState, isAndroid, openAppUrl, type InstallState } from '@/lib/pwa';

const subscribe = (cb: () => void) => {
  window.addEventListener(INSTALL_EVENT, cb);
  return () => window.removeEventListener(INSTALL_EVENT, cb);
};

/** idle → installing (owner said yes) → installed (the browser confirmed it). Same everywhere on the page. */
export function useInstallState(): InstallState {
  return useSyncExternalStore(subscribe, getInstallState, () => 'idle');
}

/** Opens the installed app where the device allows it; otherwise the same page opens in the browser. */
export function OpenAppLink({ className = '' }: { className?: string }) {
  const android = isAndroid();
  return (
    <a
      href={openAppUrl()}
      {...(android ? {} : { target: '_blank', rel: 'noopener' })}
      className={`flex h-12 w-full items-center justify-center gap-2 rounded-2xl bg-primary-gradient text-base font-bold text-on-primary ${className}`}
    >
      <ExternalLink className="h-5 w-5" /> অ্যাপ খুলুন
    </a>
  );
}

/**
 * Says plainly what is happening after "ইনস্টল করুন" (owner, 23/12/2026: people could not tell whether
 * it had installed). It turns to "ইনস্টল হয়েছে" only when the browser itself says so.
 */
export function InstallStatusSheet({ onClose }: { onClose: () => void }) {
  const state = useInstallState();
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    if (state !== 'installing') return;
    const t = window.setTimeout(() => setSlow(true), 45_000);
    return () => window.clearTimeout(t);
  }, [state]);

  const done = state === 'installed';
  const title = done ? 'ইনস্টল হয়েছে' : slow ? 'একটু সময় লাগছে' : 'ইনস্টল হচ্ছে…';
  return createPortal(
    <div role="dialog" aria-modal="true" aria-label={title} onClick={onClose} className="fixed inset-0 z-[70] flex items-end justify-center bg-black/50 p-4 sm:items-center">
      <div onClick={(e) => e.stopPropagation()} className="relative w-full max-w-sm rounded-3xl bg-white p-5 text-center shadow-card">
        <button type="button" onClick={onClose} aria-label="বন্ধ করুন" className="absolute top-3 right-3 flex h-10 w-10 items-center justify-center rounded-full text-ink-subtle">
          <X className="h-5 w-5" />
        </button>

        {/* A small home screen: where the icon will be */}
        <div aria-hidden className="mx-auto mt-2 grid w-44 grid-cols-3 gap-3 rounded-3xl bg-canvas p-4">
          {[0, 1, 2, 3, 4, 5].map((i) =>
            i === 4 ? (
              <span key={i} className="relative flex flex-col items-center gap-1">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src="/icons/icon-192.png" alt="" width={44} height={44} className={`h-11 w-11 rounded-xl shadow-card transition-opacity duration-500 ${done ? 'opacity-100' : 'animate-pulse opacity-50'}`} />
                <span className="text-xs font-semibold text-ink">জমারখাতা</span>
              </span>
            ) : (
              <span key={i} className="h-11 w-11 rounded-xl bg-border" />
            ),
          )}
        </div>

        <div role="status" className="mt-4">
          <h2 className="flex items-center justify-center gap-2 text-lg font-bold text-ink">
            {done ? <CheckCircle2 className="h-6 w-6 text-success" /> : <Loader2 className="h-5 w-5 animate-spin text-primary-ink" />}
            {title}
          </h2>
          <p className="mt-1 text-sm text-ink-muted">
            {done
              ? 'জমারখাতা এখন এই ডিভাইসে আছে। হোম স্ক্রিন বা অ্যাপের তালিকায় এই আইকনে চাপ দিয়ে খুলবেন।'
              : slow
                ? 'হোম স্ক্রিন আর অ্যাপের তালিকায় এই আইকনটা দেখুন। না থাকলে ইন্টারনেট দেখে আবার ইনস্টল চাপুন।'
                : 'কয়েক সেকেন্ড লাগবে। হয়ে গেলে এখানেই লেখা উঠবে।'}
          </p>
        </div>

        {done && <OpenAppLink className="mt-4" />}
        <button type="button" onClick={onClose} className="mt-2 h-11 w-full rounded-2xl text-sm font-semibold text-ink-muted">
          {done ? 'ঠিক আছে' : 'বন্ধ করুন'}
        </button>
      </div>
    </div>,
    document.body,
  );
}
