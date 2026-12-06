'use client';

/**
 * New phone / reinstalled app, signed in: if this account has a cloud copy, offer it before setting
 * up an empty shop ("আপনার খাতা অনলাইনে আছে"). Uses the normal RestoreFlow preview + confirmation.
 *
 * Owner 06/12/2026: also list the earlier copies (date · KB · entries) so the owner can pick an
 * older one if the newest was overwritten by an auto-sync. Picking one = হ্যাঁ / না, then it becomes
 * the khata here and, as a reset, on every device (the server keeps the replaced one as an earlier
 * copy, so it can be undone from Settings → আগের হিসাব).
 */
import React, { useEffect, useState } from 'react';
import { CloudDownload } from 'lucide-react';
import { useJomarkhata } from '@/context/JomarkhataContext';
import { RestoreFlow } from '@/components/settings/RestoreFlow';
import { getCloudMeta, khataWasReset, type CloudMeta } from '@/lib/cloudBackup';
import { copySizeLabel, downloadEarlierCopy, listEarlierCopies, type EarlierCopy } from '@/lib/earlierCopies';
import { formatBanglaDateTime, formatBanglaNumber } from '@/lib/format';

const rowInfo = (size: number | undefined, entries: number | undefined) =>
  [copySizeLabel(size), entries ? `${formatBanglaNumber(entries)}টা এন্ট্রি` : ''].filter(Boolean).join(' · ');

export function CloudRestoreOffer() {
  const { auth, actions, showToast } = useJomarkhata();
  const signedIn = auth.status === 'authenticated';
  const [meta, setMeta] = useState<CloudMeta | null>(null);
  const [earlier, setEarlier] = useState<EarlierCopy[]>([]);
  const [picked, setPicked] = useState<EarlierCopy | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!signedIn || !navigator.onLine) return;
    let alive = true;
    getCloudMeta()
      .then((m) => alive && setMeta(m))
      .catch(() => {});
    listEarlierCopies()
      .then((l) => alive && setEarlier(l))
      .catch(() => {}); // the newest copy still works without the list
    return () => {
      alive = false;
    };
  }, [signedIn]);

  const bringBack = async () => {
    if (!picked) return;
    setBusy(true);
    setError(null);
    try {
      const { text } = await downloadEarlierCopy(picked.id);
      await actions.restoreBackup(text);
      khataWasReset(); // this older khata becomes the khata on every device (not joined)
      void actions.syncOnline().catch(() => undefined);
      showToast(`${formatBanglaDateTime(picked.savedAt)}-এর হিসাব আনা হয়েছে।`, 'success');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'আনা যায়নি। আবার চেষ্টা করুন।');
    } finally {
      setBusy(false);
    }
  };

  if (!meta?.exists) return null;
  return (
    <section className="mt-5 space-y-3 rounded-3xl bg-tile-green-bg p-4 shadow-card">
      <p className="flex items-center gap-2 text-base font-bold text-ink">
        <CloudDownload className="h-5 w-5 text-tile-green-fg" /> আপনার খাতা অনলাইনে আছে
      </p>
      <p className="text-sm text-ink-muted">
        {meta.shopName ? `“${meta.shopName}” · ` : ''}
        {meta.savedAt ? `${formatBanglaDateTime(meta.savedAt)}-এর কপি` : ''}
        {rowInfo(meta.size, meta.entries) ? ` · ${rowInfo(meta.size, meta.entries)}` : ''}
      </p>
      <RestoreFlow />

      {earlier.length > 0 && (
        <div className="space-y-2 rounded-2xl bg-white p-3">
          <p className="text-sm font-bold text-ink">অথবা আগের কপি</p>
          {error && <p className="rounded-xl bg-danger-soft p-2.5 text-sm font-semibold text-danger">{error}</p>}
          {picked ? (
            <div className="space-y-2">
              <p className="text-sm text-ink">
                <span className="font-bold">{formatBanglaDateTime(picked.savedAt)}</span>-এর হিসাব আনবেন?
              </p>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void bringBack()}
                  className="h-11 rounded-xl bg-primary text-sm font-bold text-on-primary disabled:opacity-50"
                >
                  {busy ? 'আনা হচ্ছে…' : 'হ্যাঁ, এটা আনুন'}
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => setPicked(null)}
                  className="h-11 rounded-xl border border-border-strong bg-white text-sm font-bold text-ink"
                >
                  না
                </button>
              </div>
            </div>
          ) : (
            <ul className="divide-y divide-border rounded-xl border border-border">
              {earlier.map((c) => (
                <li key={c.id}>
                  <button
                    type="button"
                    onClick={() => setPicked(c)}
                    className="flex w-full items-center justify-between gap-2 px-3 py-2.5 text-left text-sm"
                  >
                    <span className="font-semibold text-ink">{formatBanglaDateTime(c.savedAt)}</span>
                    <span className="shrink-0 text-xs font-semibold text-ink-muted">{rowInfo(c.size, c.entries)}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </section>
  );
}
