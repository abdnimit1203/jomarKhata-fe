'use client';

/**
 * Landing top bar: a floating glass pill. Clear over the night hero, white after it; marks the section
 * being read; on phones the links open in a small glass panel. Sections that aren't on the page
 * (prices and videos wait for the server) are left out, so no link leads nowhere.
 */
import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { Menu, X } from 'lucide-react';

const LINKS = [
  { id: 'features', label: 'ফিচার' },
  { id: 'baki', label: 'বাকির হিসাব' },
  { id: 'videos', label: 'ভিডিও' },
  { id: 'pricing', label: 'দাম' },
  { id: 'install', label: 'ইনস্টল' },
  { id: 'faq', label: 'প্রশ্নোত্তর' },
];

export function LandingNav({ install }: { install: React.ReactNode }) {
  const [solid, setSolid] = useState(false);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState('');
  const [missing, setMissing] = useState<string[]>(['videos', 'pricing']);

  useEffect(() => {
    // "am I past the hero?" without a scroll listener
    const mark = document.getElementById('hero');
    const top = new IntersectionObserver(([e]) => setSolid(!e.isIntersecting), { rootMargin: '-72px 0px 0px 0px' });
    if (mark) top.observe(mark);
    const reading = new IntersectionObserver((es) => es.forEach((e) => e.isIntersecting && setActive(e.target.id)), { rootMargin: '-40% 0px -55% 0px' });
    const seen = new Set<string>();
    const scan = () => {
      for (const { id } of LINKS) {
        const el = document.getElementById(id);
        if (el && !seen.has(id)) {
          seen.add(id);
          reading.observe(el);
        }
      }
      setMissing(LINKS.filter((l) => !seen.has(l.id)).map((l) => l.id));
    };
    // the page grows when prices / videos arrive
    const grown = new ResizeObserver(scan);
    grown.observe(document.body);
    return () => {
      top.disconnect();
      reading.disconnect();
      grown.disconnect();
    };
  }, []);

  useEffect(() => {
    if (!open) return;
    const close = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    window.addEventListener('keydown', close);
    return () => window.removeEventListener('keydown', close);
  }, [open]);

  const links = LINKS.filter((l) => !missing.includes(l.id));
  return (
    <header className="sticky top-0 z-40 h-0">
      <span aria-hidden="true" className="lp-progress fixed inset-x-0 top-0 h-1 bg-highlight" />
      <div className="mx-auto max-w-6xl px-3 pt-3">
        <div data-solid={solid || open || undefined} className="lp-nav rounded-3xl">
          <div className="flex h-14 items-center justify-between gap-2 pr-2 pl-3">
            <Link href="/" className="flex items-center gap-2">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/brand/logo-mark.png" alt="" width={32} height={32} />
              <span className="text-lg font-bold">জমারখাতা</span>
            </Link>
            <nav aria-label="পেজের অংশ" className="hidden items-center gap-1 text-sm font-semibold md:flex">
              {links.map((l) => (
                <a
                  key={l.id}
                  href={`#${l.id}`}
                  aria-current={active === l.id ? 'true' : undefined}
                  className={`rounded-full px-3.5 py-2 transition-colors ${active === l.id ? 'bg-primary/20' : 'opacity-85 hover:bg-primary/10 hover:opacity-100'}`}
                >
                  {l.label}
                </a>
              ))}
            </nav>
            <div className="flex items-center gap-1.5">
              <span className="hidden sm:block">{install}</span>
              <Link
                href="/app"
                className="inline-flex h-10 items-center rounded-full bg-primary-gradient px-4 text-sm font-bold text-on-primary shadow-sm transition-transform active:scale-95"
              >
                অ্যাপ খুলুন
              </Link>
              <button
                type="button"
                onClick={() => setOpen((v) => !v)}
                aria-expanded={open}
                aria-label={open ? 'মেনু বন্ধ করুন' : 'মেনু খুলুন'}
                className="flex h-11 w-11 items-center justify-center rounded-full md:hidden"
              >
                {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
              </button>
            </div>
          </div>
          {open && (
            <nav aria-label="মেনু" className="jk-step-in grid grid-cols-2 gap-1.5 border-t border-border-strong/40 p-2.5 md:hidden">
              {links.map((l) => (
                <a key={l.id} href={`#${l.id}`} onClick={() => setOpen(false)} className="flex min-h-12 items-center rounded-2xl bg-secondary px-4 text-sm font-semibold text-primary-ink">
                  {l.label}
                </a>
              ))}
            </nav>
          )}
        </div>
      </div>
    </header>
  );
}
