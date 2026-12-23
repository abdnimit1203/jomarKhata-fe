'use client';

import React, { useEffect, useState } from 'react';
import { CheckCircle2, Download, RefreshCw, Share, X } from 'lucide-react';
import {
  INSTALL_EVENT,
  SW_UPDATE_EVENT,
  applyUpdate,
  canPromptInstall,
  hasWaitingUpdate,
  isAndroid,
  isInAppBrowser,
  isIos,
  isStandalone,
  promptInstall,
} from '@/lib/pwa';
import { InstallStatusSheet, OpenAppLink, useInstallState } from './InstallStatusSheet';

/** "নতুন আপডেট আছে" (S12): shown when a new version is installed and waiting. */
export function UpdateBanner() {
  const [show, setShow] = useState(false);
  useEffect(() => {
    const on = () => setShow(true);
    if (hasWaitingUpdate()) on();
    window.addEventListener(SW_UPDATE_EVENT, on);
    return () => window.removeEventListener(SW_UPDATE_EVENT, on);
  }, []);
  if (!show) return null;
  return (
    <div role="status" className="mx-auto mb-4 flex max-w-6xl flex-wrap items-center justify-between gap-2 rounded-2xl bg-secondary px-4 py-3 text-sm font-semibold text-primary-ink">
      <span>নতুন আপডেট আছে। আপনার হিসাব নিরাপদ থাকবে।</span>
      <button
        type="button"
        onClick={applyUpdate}
        className="inline-flex items-center gap-1.5 rounded-full bg-primary-gradient px-3.5 py-1.5 text-sm font-bold text-on-primary"
      >
        <RefreshCw className="h-4 w-4" /> আপডেট করুন
      </button>
    </div>
  );
}

const DISMISS_KEY = 'jk_install_dismissed';
const readDismissed = () => {
  try {
    return window.localStorage.getItem(DISMISS_KEY) === '1';
  } catch {
    return false;
  }
};

/**
 * Install card (S12): Android/desktop Chrome → our own button using the captured
 * `beforeinstallprompt`; iPhone Safari → the Share → "Add to Home Screen" steps.
 * Other Android browsers (Firefox, Mi Browser…, or Chrome after the prompt was used up) → the ⋮ menu
 * steps (owner, 2026-12-03: the card used to vanish there). Facebook/Messenger's own browser → hidden;
 * InAppBrowserBanner already says "Chrome-এ খুলুন".
 * Hidden when already installed or dismissed (per-device convenience, localStorage).
 */
export function InstallCard({ dismissible = true }: { dismissible?: boolean }) {
  const [mode, setMode] = useState<'hidden' | 'prompt' | 'ios' | 'android' | 'installed' | 'in_app_now'>('hidden');
  const [status, setStatus] = useState(false);
  const install = useInstallState();
  useEffect(() => {
    const decide = () => {
      // home: nothing once installed. Settings: say that it is installed (owner, 23/12/2026).
      if (isStandalone()) return setMode(dismissible ? 'hidden' : 'in_app_now');
      if (install === 'installed') return setMode(dismissible ? 'hidden' : 'installed');
      if (dismissible && readDismissed()) return setMode('hidden');
      if (canPromptInstall()) return setMode('prompt');
      if (isInAppBrowser()) return setMode('hidden');
      if (isIos()) return setMode('ios');
      setMode(isAndroid() ? 'android' : 'hidden');
    };
    decide();
    window.addEventListener(INSTALL_EVENT, decide);
    return () => window.removeEventListener(INSTALL_EVENT, decide);
  }, [dismissible, install]);

  // kept open while the card itself changes to "installed"
  const sheet = status && <InstallStatusSheet onClose={() => setStatus(false)} />;
  if (mode === 'hidden') return sheet || null;
  if (mode === 'installed' || mode === 'in_app_now') {
    return (
      <section className="rounded-3xl bg-white p-4 shadow-card">
        <div className="flex items-start gap-3">
          <CheckCircle2 className="mt-0.5 h-6 w-6 shrink-0 text-success" />
          <div>
            <h2 className="text-base font-bold text-ink">এই ডিভাইসে অ্যাপ ইনস্টল করা আছে</h2>
            <p className="text-sm text-ink-muted">
              {mode === 'in_app_now' ? 'আপনি এখন অ্যাপ থেকেই চালাচ্ছেন।' : 'এখন ব্রাউজারে দেখছেন। হোম স্ক্রিনের জমারখাতা আইকন থেকে খুললে অ্যাপে চলবে।'}
            </p>
          </div>
        </div>
        {mode === 'installed' && <OpenAppLink className="mt-3" />}
        {sheet}
      </section>
    );
  }
  const dismiss = () => {
    try {
      window.localStorage.setItem(DISMISS_KEY, '1');
    } catch {
      /* private mode: just hide for now */
    }
    setMode('hidden');
  };

  return (
    <section className="relative rounded-3xl bg-white p-4 shadow-card">
      {dismissible && (
        <button type="button" onClick={dismiss} aria-label="বন্ধ করুন" className="absolute top-2 right-2 flex h-9 w-9 items-center justify-center rounded-full text-ink-subtle">
          <X className="h-4 w-4" />
        </button>
      )}
      <div className="flex items-start gap-3 pr-8">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/brand/logo-mark.png" alt="" width={44} height={44} className="h-11 w-11 shrink-0" />
        <div>
          <h2 className="text-base font-bold text-ink">ফোনে অ্যাপ হিসেবে রাখুন</h2>
          <p className="text-sm text-ink-muted">হোম স্ক্রিন থেকে এক ট্যাপে খুলবে, ইন্টারনেট ছাড়াও চলবে।</p>
        </div>
      </div>
      {mode === 'prompt' ? (
        <button
          type="button"
          onClick={async () => {
            const r = await promptInstall();
            if (r === 'accepted') setStatus(true);
            else if (r === 'unavailable') setMode(isAndroid() ? 'android' : 'hidden');
          }}
          className="mt-3 flex h-12 w-full items-center justify-center gap-2 rounded-2xl bg-primary-gradient text-base font-bold text-on-primary"
        >
          <Download className="h-5 w-5" /> ইনস্টল করুন
        </button>
      ) : mode === 'android' ? (
        <ol className="mt-3 list-decimal space-y-1 rounded-2xl bg-canvas p-3 pl-8 text-sm text-ink">
          <li>ব্রাউজারের উপরে বা নিচে ⋮ (তিন ডট) মেনু চাপুন</li>
          <li>“Install app” / “অ্যাপ ইনস্টল করুন” বা “Add to Home screen” বাছুন</li>
          <li>এই অপশন না পেলে Google Chrome দিয়ে খুলুন, Chrome-এ সবচেয়ে ভালো চলে</li>
        </ol>
      ) : (
        <ol className="mt-3 list-decimal space-y-1 rounded-2xl bg-canvas p-3 pl-8 text-sm text-ink">
          <li>
            নিচের <Share className="inline h-4 w-4" /> শেয়ার বাটন চাপুন
          </li>
          <li>“Add to Home Screen” বাছুন</li>
          <li>উপরে “Add” চাপুন</li>
        </ol>
      )}
      {sheet}
    </section>
  );
}
