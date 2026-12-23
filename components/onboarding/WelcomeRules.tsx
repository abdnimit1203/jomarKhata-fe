'use client';

/**
 * "শুরু করার আগে" (owner, 2026-12-01): once per phone, before the button tour, a short sheet with
 * what to do and — most of all — what NOT to do (one khata on two phones, clearing browser data).
 * Plan: docs/plans/FIRST_LOGIN_GUIDE_PLAN.md (workspace root). Closable; "আবার দেখুন" in Settings
 * shows it again (replayGuide). Works offline; the video button only shows online with a link set.
 */
import React from 'react';
import { CheckCircle2, PlayCircle, XCircle } from 'lucide-react';
import { ModalSheet } from '@/components/ui/ModalSheet';
import { useServerConfig } from '@/lib/serverConfig';
import { useOnline } from '@/hooks/use-online';

export const RULES_KEY = 'jk_rules_v1';

export function rulesSeen(): boolean {
  try {
    return localStorage.getItem(RULES_KEY) === 'done';
  } catch {
    return true; // storage blocked: don't show it every time
  }
}
export function markRulesSeen() {
  try {
    localStorage.setItem(RULES_KEY, 'done');
  } catch {
    /* ignore */
  }
}
export function forgetRulesSeen() {
  try {
    localStorage.removeItem(RULES_KEY);
  } catch {
    /* ignore */
  }
}

const DO = [
  'প্রতিদিনের বিক্রি, বাকি আর খরচ এখানেই লিখুন।',
  'নেট থাকলে খাতা নিজে থেকেই অনলাইনে থাকে।',
  'ফোন বদলালে একই অ্যাকাউন্টে লগইন করুন, সব হিসাব নিজে থেকেই চলে আসবে।',
];

const DONT = [
  'একই খাতা দুই ফোনে একসাথে চালাবেন না — এক ফোনের লেখা অন্য ফোনে নিজে থেকে যায় না।',
  'ব্রাউজারের “Clear data / ডেটা মুছুন” চাপবেন না — ফোনে রাখা খাতা মুছে যায়।',
  'অন্য কাউকে নিজের Gmail দিয়ে লগইন করতে দেবেন না।',
];

function Line({ ok, text }: { ok: boolean; text: string }) {
  const Icon = ok ? CheckCircle2 : XCircle;
  return (
    <li className="flex items-start gap-2.5 rounded-2xl bg-white p-3 shadow-card">
      <Icon className={`mt-0.5 h-5 w-5 shrink-0 ${ok ? 'text-success' : 'text-danger'}`} />
      <span className="text-base font-semibold leading-snug text-ink">{text}</span>
    </li>
  );
}

export function WelcomeRules({ open, onDone }: { open: boolean; onDone: () => void }) {
  const { tutorialVideos } = useServerConfig();
  const online = useOnline();
  const video = online ? tutorialVideos[0] : undefined;

  return (
    <ModalSheet
      open={open}
      onClose={onDone}
      title="শুরু করার আগে"
      subtitle="এক মিনিট পড়ে নিন"
      footer={
        <button
          type="button"
          onClick={onDone}
          className="flex h-12 w-full items-center justify-center rounded-2xl bg-primary-gradient text-base font-bold text-on-primary shadow-sm"
        >
          বুঝেছি
        </button>
      }
    >
      <div className="space-y-4">
        <section>
          <h3 className="mb-2 text-sm font-bold text-success">✅ যা করবেন</h3>
          <ul className="space-y-2">
            {DO.map((t) => (
              <Line key={t} ok text={t} />
            ))}
          </ul>
        </section>
        <section>
          <h3 className="mb-2 text-sm font-bold text-danger">⛔ যা করবেন না</h3>
          <ul className="space-y-2">
            {DONT.map((t) => (
              <Line key={t} ok={false} text={t} />
            ))}
          </ul>
        </section>
        {video && (
          <a
            href={video.url}
            target="_blank"
            rel="noopener noreferrer"
            className="flex min-h-12 items-center gap-3 rounded-2xl bg-danger-soft px-3 py-2.5 font-bold text-danger"
          >
            <PlayCircle className="h-6 w-6 shrink-0" />
            <span className="min-w-0 flex-1">ভিডিও দেখুন: {video.title}</span>
          </a>
        )}
      </div>
    </ModalSheet>
  );
}
