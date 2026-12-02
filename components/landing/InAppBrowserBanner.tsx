'use client';

/**
 * Opened inside Facebook / Messenger / Instagram (owner, 2026-12-01): those built-in browsers
 * cannot install the app, so say it at the very top, before anyone looks for the install button.
 *
 * Inside the app too (owner, 2026-12-03): a khata written in Messenger's browser stays in that
 * browser only. It isn't in Chrome or the installed app, and the in-app browser may clear it.
 * One big "Chrome-এ খুলুন" button (Android intent link); copying the link stays as the fallback.
 * Only a banner: writing entries is never blocked (offline-first).
 */
import React, { useState, useSyncExternalStore } from 'react';
import { Copy, ExternalLink, TriangleAlert } from 'lucide-react';
import { chromeIntentUrl, isAndroid, isInAppBrowser } from '@/lib/pwa';

const COPY = {
  landing:
    'ফেসবুক/মেসেঞ্জারের ভেতর থেকে অ্যাপ ইনস্টল হয় না। নিচের বাটনে Chrome-এ খুলুন, অথবা উপরের ⋮ বা ••• মেনু থেকে “Open in Chrome” চাপুন।',
  app: 'ফেসবুক/মেসেঞ্জারের ভেতরে খুলেছেন। এখানে লেখা হিসাব পরে অ্যাপে বা Chrome-এ দেখা যাবে না, মুছেও যেতে পারে। Chrome-এ খুলে হিসাব লিখুন।',
};

export function InAppBrowserBanner({ variant = 'landing' }: { variant?: 'landing' | 'app' }) {
  // false on the server and during hydration, the real answer right after (no mismatch)
  const show = useSyncExternalStore(
    () => () => {},
    () => isInAppBrowser(),
    () => false,
  );
  const android = useSyncExternalStore(
    () => () => {},
    () => isAndroid(),
    () => false,
  );
  const [copied, setCopied] = useState(false);
  if (!show) return null;

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopied(true);
    } catch {
      /* the ⋮ menu steps still work */
    }
  };

  const box =
    variant === 'app'
      ? 'mx-auto mb-4 max-w-6xl rounded-2xl bg-warning-soft px-4 py-3 text-sm text-warning-ink'
      : 'bg-warning-soft px-4 py-3 text-sm text-warning-ink';

  return (
    <div role="alert" className={box}>
      <p className="mx-auto flex max-w-6xl items-start gap-2 font-semibold">
        <TriangleAlert className="mt-0.5 h-4 w-4 shrink-0" />
        <span>{COPY[variant]}</span>
      </p>
      <div className="mx-auto mt-2 flex max-w-6xl flex-wrap gap-2">
        {android && (
          <a
            href={chromeIntentUrl(window.location.href)}
            className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-warning-ink px-4 font-bold text-white"
          >
            <ExternalLink className="h-4 w-4" /> Chrome-এ খুলুন
          </a>
        )}
        <button
          type="button"
          onClick={copy}
          className={`inline-flex h-10 items-center gap-1.5 rounded-xl px-3 font-bold ${
            android ? 'bg-white text-warning-ink' : 'bg-warning-ink text-white'
          }`}
        >
          <Copy className="h-4 w-4" /> {copied ? 'কপি হয়েছে' : 'লিংক কপি করুন'}
        </button>
      </div>
    </div>
  );
}
