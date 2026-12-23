import type { ReactNode } from 'react';
import Link from 'next/link';
import { LegalContact } from './LegalContact';

/** Plain reading page for /privacy and /terms. Every line must stay true to what the code does. */
export function LegalPage({ title, items }: { title: string; items: { head: string; text: ReactNode }[] }) {
  return (
    <main className="min-h-dvh bg-canvas px-5 py-8 text-ink">
      <article className="mx-auto max-w-xl">
        <Link href="/" className="inline-flex min-h-11 items-center gap-2 text-sm font-bold text-primary-ink">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/brand/logo-mark.png" alt="" width={28} height={28} /> জমারখাতা
        </Link>
        <h1 className="mt-4 text-2xl font-bold">{title}</h1>
        <p className="mt-1 text-xs text-ink-muted">সর্বশেষ বদল: ২৩/১২/২০২৬</p>
        <div className="mt-6 space-y-5 text-sm leading-relaxed text-ink-muted">
          {[...items, { head: 'যোগাযোগ', text: <LegalContact /> }].map((i) => (
            <section key={i.head}>
              <h2 className="text-base font-semibold text-ink">{i.head}</h2>
              <p className="mt-1">{i.text}</p>
            </section>
          ))}
        </div>
      </article>
    </main>
  );
}
