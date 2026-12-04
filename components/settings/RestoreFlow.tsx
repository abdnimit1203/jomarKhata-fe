"use client";

import React, { useRef, useState } from "react";
import { CloudDownload, FileUp, ShieldCheck, TriangleAlert } from "lucide-react";
import { downloadCloudBackup, khataWasReset, markInSync, type CloudMeta } from "@/lib/cloudBackup";
import { forgetSyncState } from "@/lib/deltaSync";
import { khataStats, previewEntries } from "@/lib/khataStats";
import { KhataCompare, isPhoneNewer } from "@/components/settings/KhataCompare";
import { useJomarkhata } from "@/context/JomarkhataContext";
import { Button } from "@/components/ui/Button";
import { formatBanglaDateTime, formatBanglaNumber } from "@/lib/format";
import type { BackupPreview } from "@/lib/backup";

const COUNT_LABELS: Array<[string, string]> = [
  ["parties", "পার্টি"],
  ["products", "পণ্য"],
  ["sales", "বিক্রি"],
  ["purchases", "কেনা"],
  ["dueTransactions", "বাকি লেনদেন"],
  ["expenses", "খরচ"],
];

/**
 * Restore from a backup file (S8, plan 9.3): pick file → (password) → validate + preview →
 * explicit confirmation (extra one when it's a different shop) → atomic restore.
 * Used on the welcome screen (new phone) and in settings (replace the current khata).
 */
export function RestoreFlow({
  currentShopName,
  onDone,
}: {
  currentShopName?: string;
  onDone?: () => void;
}) {
  const { actions, auth, data, mode } = useJomarkhata();
  const signedIn = auth.status === "authenticated";
  const fileRef = useRef<HTMLInputElement>(null);
  const [text, setText] = useState<string | null>(null);
  const [needsPassword, setNeedsPassword] = useState(false);
  const [password, setPassword] = useState("");
  const [preview, setPreview] = useState<BackupPreview | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [otherShopOk, setOtherShopOk] = useState(false);
  const [busy, setBusy] = useState(false);
  // set when the backup came from the cloud (its revision becomes this phone's base after restore)
  const [cloudMeta, setCloudMeta] = useState<CloudMeta | null>(null);
  const [olderOk, setOlderOk] = useState(false);

  const reset = () => {
    setCloudMeta(null);
    setOlderOk(false);
    setText(null);
    setPreview(null);
    setNeedsPassword(false);
    setPassword("");
    setError(null);
    setOtherShopOk(false);
    if (fileRef.current) fileRef.current.value = "";
  };

  const inspect = async (content: string, pw?: string) => {
    setError(null);
    setBusy(true);
    try {
      setPreview(await actions.inspectBackup(content, pw));
      setNeedsPassword(false);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "ফাইলটি পড়া যায়নি।";
      if (/পাসওয়ার্ড/.test(msg)) setNeedsPassword(true);
      setError(msg);
    } finally {
      setBusy(false);
    }
  };

  const onFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (!f) return;
    const content = await f.text();
    setText(content);
    setPreview(null);
    await inspect(content);
  };

  /** The latest cloud copy goes through the same preview + confirmation as a file. */
  const fromCloud = async () => {
    setError(null);
    setBusy(true);
    try {
      const { text: content, meta } = await downloadCloudBackup();
      setText(content);
      setCloudMeta(meta);
      setPreview(null);
      await inspect(content);
    } catch (err) {
      setError(err instanceof Error ? err.message : "অনলাইন থেকে আনা যায়নি।");
      setBusy(false);
    }
  };

  const differentShop =
    !!preview && !!currentShopName && preview.shopName !== currentShopName;
  // This phone already has a khata: compare it with the copy about to replace it.
  const phone = mode === "real" && data ? khataStats(data) : null;
  const other = preview
    ? { entries: previewEntries(preview.counts), dataAt: cloudMeta?.dataAt ?? preview.exportedAt }
    : null;
  const phoneNewer = !!phone && phone.entries > 0 && !!other && isPhoneNewer(phone, other);

  const restore = async () => {
    if (!text) return;
    setBusy(true);
    setError(null);
    try {
      await actions.restoreBackup(text, password || undefined);
      // from the cloud: this phone now matches that copy (so later newer copies can be pulled in
      // automatically) · from a file: unknown, so ask before the next online save
      if (cloudMeta) {
        markInSync(cloudMeta.revision ?? 0, await actions.buildCloudBackupJson());
        forgetSyncState(); // efficient sync: the next round starts from this copy (joins in full)
        // the full copy holds entries up to the last daily copy: bring in the newer pieces right away
        void actions.syncOnline().catch(() => undefined);
      } else khataWasReset(); // a file chosen on purpose: it becomes the online khata too (no join)
      reset();
      onDone?.();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "ফিরিয়ে আনা যায়নি। আপনার বর্তমান হিসাব অক্ষত আছে।",
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-3">
      <input
        ref={fileRef}
        type="file"
        accept="application/json,.json"
        onChange={onFile}
        className="hidden"
        aria-label="ব্যাকআপ ফাইল বাছুন"
      />
      {!text && (
        <Button
          variant="tonal"
          fullWidth
          onClick={() => fileRef.current?.click()}
        >
          <FileUp className="h-5 w-5" /> ব্যাকআপ ফাইল বাছুন
        </Button>
      )}
      {!text && signedIn && (
        <Button variant="secondary" fullWidth disabled={busy} onClick={fromCloud}>
          <CloudDownload className="h-5 w-5" /> {busy ? "আনা হচ্ছে…" : "অনলাইন থেকে আনুন"}
        </Button>
      )}

      {needsPassword && (
        <div className="space-y-2">
          <label
            htmlFor="restore-password"
            className="block text-sm font-semibold text-ink-muted"
          >
            ব্যাকআপের পাসওয়ার্ড
          </label>
          <input
            id="restore-password"
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="h-12 w-full rounded-2xl border border-border-strong bg-white px-4 text-base text-ink focus:border-primary-ink focus:outline-none"
          />
          <Button
            fullWidth
            disabled={!password || busy}
            onClick={() => text && inspect(text, password)}
          >
            খুলুন
          </Button>
        </div>
      )}

      {error && (
        <p
          role="alert"
          className="flex items-start gap-2 rounded-2xl bg-danger-soft p-3 text-sm font-semibold text-danger"
        >
          <TriangleAlert className="mt-0.5 h-4 w-4 shrink-0" /> {error}
        </p>
      )}

      {preview && (
        <div className="space-y-3 rounded-2xl bg-canvas p-4">
          <p className="flex items-center gap-2 text-sm font-bold text-success">
            <ShieldCheck className="h-4 w-4" />
            {preview.checksumVerified
              ? "ফাইল যাচাই হয়েছে — অক্ষত আছে"
              : "ফাইল পড়া গেছে"}
          </p>
          <div>
            <p className="text-lg font-bold text-ink">{preview.shopName}</p>
            {preview.exportedAt && (
              <p className="text-sm text-ink-muted">
                ব্যাকআপ: {formatBanglaDateTime(preview.exportedAt)}
              </p>
            )}
          </div>
          <div className="grid grid-cols-3 gap-2 text-center">
            {COUNT_LABELS.map(([k, label]) => (
              <div key={k} className="rounded-xl bg-white p-2">
                <p className="text-base font-bold tabular-nums text-ink">
                  {formatBanglaNumber(preview.counts[k] ?? 0)}
                </p>
                <p className="text-xs text-ink-muted">{label}</p>
              </div>
            ))}
          </div>
          {preview.notes.map((n) => (
            <p key={n} className="text-sm text-warning-ink">
              {n}
            </p>
          ))}
          {currentShopName && (
            <p className="rounded-xl bg-warning-soft p-3 text-sm font-semibold text-warning-ink">
              এই ফোনের বর্তমান হিসাবের জায়গায় ব্যাকআপের হিসাব বসবে (দুটো মেশানো হবে
              না)। বর্তমান হিসাবের একটি কপি নিজে থেকেই এই ফোনে রাখা হবে।
            </p>
          )}
          {phone && phone.entries > 0 && other && (
            <KhataCompare
              phone={phone}
              other={other}
              otherLabel={cloudMeta ? "অনলাইনে" : "ব্যাকআপ ফাইলে"}
              warning="এই ফোনের খাতা নতুন! ফিরিয়ে আনলে এই ফোনের নতুন এন্ট্রিগুলো সরে যাবে।"
            />
          )}
          {phoneNewer && (
            <label className="flex items-start gap-2.5 text-sm font-semibold text-danger">
              <input
                type="checkbox"
                checked={olderOk}
                onChange={(e) => setOlderOk(e.target.checked)}
                className="mt-0.5 h-5 w-5 accent-danger"
              />
              আমি বুঝে পুরোনো খাতাটা বসাতে চাই।
            </label>
          )}
          {differentShop && (
            <label className="flex items-start gap-2.5 text-sm font-semibold text-danger">
              <input
                type="checkbox"
                checked={otherShopOk}
                onChange={(e) => setOtherShopOk(e.target.checked)}
                className="mt-0.5 h-5 w-5 accent-danger"
              />
              এটি অন্য দোকানের (“{preview.shopName}”) খাতা। আমি বুঝে এটি বসাতে
              চাই।
            </label>
          )}
          {/* stacked: the long Bangla label never pushes past a narrow phone screen */}
          <div className="flex flex-col gap-2">
            <Button
              fullWidth
              className="whitespace-normal"
              disabled={busy || (differentShop && !otherShopOk) || (phoneNewer && !olderOk)}
              onClick={restore}
            >
              {busy ? "ফিরিয়ে আনা হচ্ছে…" : "এই ব্যাকআপ ফিরিয়ে আনুন"}
            </Button>
            <Button variant="ghost" fullWidth onClick={reset} disabled={busy}>
              বাতিল
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
