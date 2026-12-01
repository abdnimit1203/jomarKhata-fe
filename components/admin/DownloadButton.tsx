'use client';

import React, { useState } from 'react';
import { Download, LoaderCircle } from 'lucide-react';
import { useTr } from './i18n';

/** "⬇ ডাউনলোড" next to a list's filters; `run` fetches every page and saves the file. */
export function DownloadButton({ label, run }: { label: string; run: () => Promise<void> }) {
  const tr = useTr();
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState(false);
  return (
    <button
      type="button"
      disabled={busy}
      onClick={async () => {
        setBusy(true);
        setErr(false);
        try {
          await run();
        } catch {
          setErr(true);
        } finally {
          setBusy(false);
        }
      }}
      title={err ? tr('ডাউনলোড হয়নি, আবার চেষ্টা করুন') : undefined}
      className={`jk-neo ${err ? 'jk-neo-red' : 'jk-neo-ghost'} h-10 shrink-0`}
    >
      {busy ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />}
      {err ? tr('আবার চেষ্টা') : label}
    </button>
  );
}
