'use client';

/**
 * "ভিডিও দেখে শিখুন" (owner, 2026-11-25): a small card on the home screen — never a big player.
 * Shown only when online and when the owner has set video links (admin settings); ✕ hides it for
 * good on this phone. The list opens in YouTube. Settings → অ্যাপ keeps a "ভিডিও টিউটোরিয়াল" button.
 * Each page with its own video also gets a "▶ ভিডিও" chip in the top bar (VideoHelpChip).
 */
import React, { useEffect, useState } from 'react';
import { PlayCircle, X } from 'lucide-react';
import { ModalSheet } from '@/components/ui/ModalSheet';
import { useServerConfig, type TutorialVideo } from '@/lib/serverConfig';
import { GROUP_ORDER, GROUP_TITLE, groupOf } from '@/lib/videoPlaces';
import { useOnline } from '@/hooks/use-online';

const HIDE_KEY = 'jk_tutorial_card_hidden';

function VideoRow({ v, n, first }: { v: TutorialVideo; n: number; first?: boolean }) {
  return (
    <a
      href={v.url}
      target="_blank"
      rel="noopener noreferrer"
      className={`flex min-h-14 items-center gap-3 rounded-2xl px-3 py-2.5 shadow-card ${first ? 'bg-danger-soft ring-2 ring-danger/40' : 'bg-white'}`}
    >
      <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${first ? 'bg-danger text-white' : 'bg-danger-soft text-danger'}`}>
        <PlayCircle className="h-6 w-6" />
      </span>
      <span className="min-w-0 flex-1 text-base font-bold text-ink">
        {first ? 'প্রথমে এটা দেখুন: ' : `${n}. `}
        {v.title}
      </span>
      <span className="text-xs font-semibold text-ink-muted">ইউটিউবে দেখুন</span>
    </a>
  );
}

/** All videos in 4–5 plain groups (by the page each one is for), "প্রথমে এটা দেখুন" on top. */
export function TutorialList() {
  const { tutorialVideos } = useServerConfig();
  const first = tutorialVideos.find((v) => v.place === 'start');
  const rest = tutorialVideos.filter((v) => v !== first);
  let n = 0;
  return (
    <div className="space-y-4 pb-2">
      {first && <VideoRow v={first} n={0} first />}
      {GROUP_ORDER.map((g) => {
        const vs = rest.filter((v) => groupOf(v.place) === g);
        if (vs.length === 0) return null;
        return (
          <section key={g} className="space-y-2">
            <h3 className="px-1 text-sm font-extrabold text-ink-muted">{GROUP_TITLE[g]}</h3>
            {vs.map((v, i) => (
              <VideoRow key={`${i}-${v.url}`} v={v} n={++n} />
            ))}
          </section>
        );
      })}
      <p className="pt-1 text-center text-xs text-ink-muted">ভিডিও দেখতে ইন্টারনেট লাগবে।</p>
    </div>
  );
}

const PULSE_KEY = 'jk_video_chip_seen';

/** How many times this page's chip was shown (first 3 → a gentle pulse, then still). */
function seenCount(place: string): number {
  try {
    return (JSON.parse(window.localStorage.getItem(PULSE_KEY) ?? '{}') as Record<string, number>)[place] ?? 0;
  } catch {
    return 99;
  }
}
function markSeen(place: string) {
  try {
    const all = JSON.parse(window.localStorage.getItem(PULSE_KEY) ?? '{}') as Record<string, number>;
    all[place] = (all[place] ?? 0) + 1;
    window.localStorage.setItem(PULSE_KEY, JSON.stringify(all));
  } catch {
    /* ignore */
  }
}

/**
 * "▶ ভিডিও" in the top bar of a page that has its own video (owner, 01/12/2026). Opens YouTube
 * straight away. Hidden offline or when no video is set for this page: no broken buttons.
 */
export function VideoHelpChip({ place }: { place: string | null }) {
  const { tutorialVideos } = useServerConfig();
  const online = useOnline();
  const video = place ? tutorialVideos.find((v) => v.place === place && v.url) : undefined;
  const show = Boolean(online && video);
  const [pulse, setPulse] = useState(false);
  useEffect(() => {
    if (!show || !place) return;
    const fresh = seenCount(place) < 3;
    markSeen(place);
    if (!fresh) return;
    const on = setTimeout(() => setPulse(true), 0);
    const off = setTimeout(() => setPulse(false), 2600);
    return () => {
      clearTimeout(on);
      clearTimeout(off);
    };
  }, [show, place]);
  if (!show || !video) return null;
  return (
    <a
      href={video.url}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={`ভিডিও দেখুন: ${video.title}`}
      title={video.title}
      className={`inline-flex h-9 min-w-11 shrink-0 items-center justify-center gap-1 rounded-full bg-white px-3 text-sm font-extrabold text-danger shadow-sm ${pulse ? 'animate-pulse' : ''}`}
    >
      <PlayCircle className="h-4 w-4" />
      <span>ভিডিও</span>
      <span className="hidden sm:inline">দেখুন</span>
    </a>
  );
}

export function TutorialSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  return (
    <ModalSheet open={open} onClose={onClose} title="ভিডিও দেখে শিখুন" subtitle="ছোট ছোট ভিডিও, এক মিনিটেরও কম">
      <TutorialList />
    </ModalSheet>
  );
}

export function TutorialCard() {
  const { tutorialVideos } = useServerConfig();
  const online = useOnline();
  const [hidden, setHidden] = useState(() => {
    try {
      return typeof window !== 'undefined' && window.localStorage.getItem(HIDE_KEY) === '1';
    } catch {
      return false;
    }
  });
  const [open, setOpen] = useState(false);
  if (hidden || !online || tutorialVideos.length === 0) return null;
  const hide = () => {
    try {
      window.localStorage.setItem(HIDE_KEY, '1');
    } catch {
      /* private mode: hide for now */
    }
    setHidden(true);
  };
  return (
    <>
      <section className="flex items-center gap-3 rounded-2xl bg-white p-3 shadow-card">
        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-danger-soft text-danger">
          <PlayCircle className="h-6 w-6" />
        </span>
        <button type="button" onClick={() => setOpen(true)} className="min-w-0 flex-1 text-left">
          <span className="block text-sm font-bold text-ink">ভিডিও দেখে শিখুন</span>
          <span className="block truncate text-xs text-ink-muted">বিক্রি, বাকি, ইনস্টল — ১ মিনিটের ভিডিও</span>
        </button>
        <button type="button" onClick={() => setOpen(true)} className="shrink-0 rounded-xl bg-primary px-3 py-2 text-xs font-bold text-on-primary">
          দেখুন
        </button>
        <button type="button" onClick={hide} aria-label="আর দেখাবেন না" className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-ink-subtle">
          <X className="h-4 w-4" />
        </button>
      </section>
      <TutorialSheet open={open} onClose={() => setOpen(false)} />
    </>
  );
}
