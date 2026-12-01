'use client';

/**
 * Opened inside Facebook / Messenger / Instagram (owner, 2026-12-01): those built-in browsers
 * cannot install the app, so say it at the very top, before anyone looks for the install button.
 */
import React, { useState, useSyncExternalStore } from 'react';
import { Copy, TriangleAlert } from 'lucide-react';
import { isInAppBrowser } from '@/lib/pwa';

export function InAppBrowserBanner() {
  // false on the server and during hydration, the real answer right after (no mismatch)
  const show = useSyncExternalStore(
    () => () => {},
    () => isInAppBrowser(),
    () => false,
  );
  const [copied, setCopied] = useState(false);
  if (!show) return null;

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopied(true);
    } catch {
      /* the steps below still work */
    }
  };

  return (
    <div role="alert" className="bg-warning-soft px-4 py-3 text-sm text-warning-ink">
      <p className="mx-auto flex max-w-6xl items-start gap-2 font-semibold">
        <TriangleAlert className="mt-0.5 h-4 w-4 shrink-0" />
        <span>
          ফেসবুক/মেসেঞ্জারের ভেতর থেকে অ্যাপ ইনস্টল হয় না। উপরের ⋮ বা ••• মেনু থেকে “Open in Chrome” চাপুন, অথবা লিংক কপি করে Google
          Chrome-এ খুলুন।
        </span>
      </p>
      <div className="mx-auto mt-2 max-w-6xl">
        <button
          type="button"
          onClick={copy}
          className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-warning-ink px-3 font-bold text-white"
        >
          <Copy className="h-4 w-4" /> {copied ? 'কপি হয়েছে' : 'লিংক কপি করুন'}
        </button>
      </div>
    </div>
  );
}
