"use client";

import React, { useEffect, useState } from "react";
import { DatabaseBackup, Download, FileText, RotateCcw, Save, Trash2 } from "lucide-react";
import { useJomarkhata } from "@/context/JomarkhataContext";
import { Button } from "@/components/ui/Button";
import { ModalSheet } from "@/components/ui/ModalSheet";
import {
  downloadTextFile,
  formatBanglaDateTime,
  formatBanglaNumber,
} from "@/lib/format";
import { RestoreFlow } from "./RestoreFlow";
import { CloudAutoToggle, CloudBackupBox } from "./CloudBackupBox";
import { fileStamp, khataPdfHtml, safeShopName } from "@/lib/khataPdf";
import { printHtml } from "@/lib/dailyReport";
import { EarlierCopies } from "./EarlierCopies";

/** jomarkhata-<shop>-dd-MM-yyyy_HH-mm.json (owner 06/12/2026: every download carries date and time). */
export function backupFileName(shopName: string, at: Date = new Date()) {
  // \p{M} keeps Bengali vowel signs (কার) and hasanta, so "ব্যাকআপ" stays readable in the file name.
  return `jomarkhata-${safeShopName(shopName)}-${fileStamp(at)}.json`;
}

/** S8 settings block: backup (optional password), restore, safety copy, guarded clear khata. */
/**
 * `part="main"` (default): backup, restore, safety copy.
 * `part="danger"`: only the red "খাতা খালি করুন" (+ its confirm sheet), placed at the very bottom of
 * Settings so a dangerous button never sits in the middle of everyday settings (owner, 2026-11-25).
 */
export function BackupSection({
  part = "main",
  bare = false,
  onLogin,
}: {
  part?: "main" | "danger";
  bare?: boolean;
  /** Guest mode: the cloud box offers sign-in. */
  onLogin?: () => void;
}) {
  const { data, actions, showToast, mode, storagePersisted } = useJomarkhata();
  const [lastBackupAt, setLastBackupAt] = useState<string | null>(null);
  const [safety, setSafety] = useState<{
    reason: string;
    createdAt: string;
    json: string;
  } | null>(null);
  const [usePassword, setUsePassword] = useState(false);
  const [password, setPassword] = useState("");
  const [clearOpen, setClearOpen] = useState(false);
  const [typed, setTyped] = useState("");
  const [busy, setBusy] = useState(false);
  const [restoreOpen, setRestoreOpen] = useState(false);
  const [saveOpen, setSaveOpen] = useState(false);

  useEffect(() => {
    void actions.getLastBackupAt().then(setLastBackupAt);
    void actions.getSafetyCopy().then(setSafety);
  }, [actions, data]);

  if (!data) return null;
  const shopName = data.businessProfile.shopName;

  const download = async () => {
    if (usePassword && password.length < 4)
      return showToast("পাসওয়ার্ড অন্তত ৪ অক্ষরের দিন।", "error");
    try {
      const json = await actions.exportBackupJson(
        usePassword ? password : undefined,
      );
      downloadTextFile(backupFileName(shopName), json, "application/json");
      setLastBackupAt(new Date().toISOString());
      showToast(
        usePassword
          ? "পাসওয়ার্ডসহ ব্যাকআপ ডাউনলোড হয়েছে। পাসওয়ার্ড ভুলবেন না।"
          : "ব্যাকআপ ডাউনলোড হয়েছে।",
      );
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : "ব্যাকআপ নেওয়া যায়নি।",
        "error",
      );
    }
  };

  // the whole khata as a PDF that looks like a khata, made on this phone (nothing goes online)
  const pdf = () => {
    printHtml(khataPdfHtml(data));
    showToast("“PDF হিসেবে সেভ” বা “Save as PDF” বেছে নিন।", "info");
  };

  const clear = async () => {
    setBusy(true);
    try {
      await actions.clearKhata();
      setClearOpen(false);
      setTyped("");
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : "খাতা খালি করা যায়নি।",
        "error",
      );
    } finally {
      setBusy(false);
    }
  };

  if (part === "danger") {
    if (mode !== "real") return null;
    return (
      <>
        {mode === "real" && (
          <button
            type="button"
            onClick={() => setClearOpen(true)}
            className="flex h-11 w-full items-center justify-center gap-2 rounded-2xl border border-danger-border text-sm font-bold text-danger"
          >
            <Trash2 className="h-4 w-4" /> খাতা খালি করুন
          </button>
        )}

        {clearOpen && (
          <ModalSheet
            open
            onClose={() => setClearOpen(false)}
            title="খাতা খালি করবেন?"
            subtitle="সব বিক্রি, কেনা, বাকি, খরচ, পণ্য ও পার্টি মুছে যাবে"
          >
            <div className="space-y-3 pb-2">
              <p className="text-sm text-ink">
                মোট {formatBanglaNumber(data.sales.length)}টি বিক্রি,{" "}
                {formatBanglaNumber(data.parties.length)} জন পার্টি ও{" "}
                {formatBanglaNumber(data.expenses.length)}টি খরচ মুছে যাবে।
                দোকানের নাম থাকবে।
              </p>
              <Button variant="secondary" fullWidth onClick={download}>
                <Download className="h-5 w-5" /> আগে ব্যাকআপ ডাউনলোড করুন
              </Button>
              <label
                htmlFor="clear-confirm"
                className="block text-sm font-semibold text-ink-muted"
              >
                নিশ্চিত করতে লিখুন: <strong className="text-danger">খালি</strong>
              </label>
              <input
                id="clear-confirm"
                value={typed}
                onChange={(e) => setTyped(e.target.value)}
                className="h-12 w-full rounded-2xl border border-border-strong bg-white px-4 text-base text-ink focus:border-danger focus:outline-none"
              />
              <Button
                variant="danger"
                fullWidth
                disabled={typed.trim() !== "খালি" || busy}
                onClick={clear}
              >
                {busy ? "খালি হচ্ছে…" : "হ্যাঁ, খাতা খালি করুন"}
              </Button>
            </div>
          </ModalSheet>
        )}
      </>
    );
  }

  // owner (06/12/2026): three clear buttons — এখন সিঙ্ক করুন · ফোনে নামান · ফেরত আনুন; the rest under "আরও"
  return (
    <section
      className={
        bare
          ? "space-y-3"
          : "space-y-3 rounded-3xl bg-tile-green-bg p-4 shadow-card"
      }
    >
      {!bare && (
        <h2 className="flex items-center gap-2 text-base font-bold text-ink">
          <DatabaseBackup className="h-5 w-5 text-primary-ink" /> ব্যাকআপ
        </h2>
      )}

      <CloudBackupBox onLogin={onLogin} />

      <div className="grid grid-cols-2 gap-2">
        <button
          type="button"
          onClick={() => {
            setSaveOpen((v) => !v);
            setRestoreOpen(false);
          }}
          aria-expanded={saveOpen}
          className="flex h-12 items-center justify-center gap-1.5 rounded-2xl border border-border-strong bg-white text-sm font-bold text-ink"
        >
          <Download className="h-5 w-5" /> ফোনে নামান
        </button>
        {mode === "real" && (
          <button
            type="button"
            onClick={() => {
              setRestoreOpen((v) => !v);
              setSaveOpen(false);
            }}
            aria-expanded={restoreOpen}
            className="flex h-12 items-center justify-center gap-1.5 rounded-2xl bg-tile-sky-bg text-sm font-bold text-tile-sky-fg"
          >
            <RotateCcw className="h-5 w-5" /> ফেরত আনুন
          </button>
        )}
      </div>

      {saveOpen && (
        <div className="grid grid-cols-2 gap-2 rounded-2xl bg-white p-2">
          <button
            type="button"
            onClick={pdf}
            className="flex h-11 items-center justify-center gap-1.5 rounded-xl bg-tile-green-bg text-sm font-bold text-tile-green-fg"
          >
            <FileText className="h-4 w-4" /> PDF খাতা
          </button>
          <button
            type="button"
            onClick={download}
            className="flex h-11 items-center justify-center gap-1.5 rounded-xl bg-surface-muted text-sm font-bold text-ink"
          >
            <Save className="h-4 w-4" /> খাতার ফাইল
          </button>
        </div>
      )}

      {restoreOpen && mode === "real" && (
        <div className="space-y-2 rounded-2xl border border-border bg-white p-3">
          <RestoreFlow currentShopName={shopName} />
          <EarlierCopies />
        </div>
      )}

      <details className="rounded-2xl bg-white/60 px-3 py-2 text-sm">
        <summary className="cursor-pointer font-semibold text-ink-muted">আরও</summary>
        <div className="mt-2 space-y-2.5">
          <CloudAutoToggle />
          <label className="flex items-center gap-2.5 text-sm font-semibold text-ink">
            <input
              type="checkbox"
              checked={usePassword}
              onChange={(e) => setUsePassword(e.target.checked)}
              className="h-5 w-5 accent-primary"
            />
            পাসওয়ার্ড দিয়ে সুরক্ষিত করুন
          </label>
          {usePassword && (
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="পাসওয়ার্ড (ভুললে ফাইল খোলা যাবে না)"
              aria-label="ব্যাকআপ পাসওয়ার্ড"
              className="h-11 w-full rounded-xl border border-border-strong bg-white px-3 text-base text-ink focus:border-primary-ink focus:outline-none"
            />
          )}
          <p className="text-xs text-ink-muted">
            শেষ ফাইল নামানো: {lastBackupAt ? formatBanglaDateTime(lastBackupAt) : "এখনও হয়নি"}
            {storagePersisted === false && " · ফোনে স্থায়ী সংরক্ষণ চালু হয়নি"}
          </p>
          {safety && (
            <div className="flex items-center justify-between gap-2 rounded-xl bg-canvas p-2.5 text-xs">
              <span className="text-ink-muted">
                নিরাপত্তা-কপি (
                {safety.reason === "restore" ? "রিস্টোরের আগে" : "খালি করার আগে"}):{" "}
                {formatBanglaDateTime(safety.createdAt)}
              </span>
              <button
                type="button"
                onClick={() =>
                  downloadTextFile(
                    `jomarkhata-safety-copy-${fileStamp(new Date(safety.createdAt))}.json`,
                    safety.json,
                    "application/json",
                  )
                }
                className="shrink-0 font-bold text-primary-ink"
              >
                ডাউনলোড
              </button>
            </div>
          )}
        </div>
      </details>
    </section>
  );
}
