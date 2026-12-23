import Link from 'next/link';
import { ArrowRight, Check, Download, Smartphone, WifiOff, Languages, ShieldCheck } from 'lucide-react';
import { AppIcon, type AppIconName } from '@/components/ui/AppIcon';
import { FeatureIcon, type FeatureTone } from '@/components/ui/FeatureIcon';
import './landing.css';
import { LegalLinks } from '@/components/legal/LegalLinks';
import { DueCalculator } from './DueCalculator';
import { LandingDemo } from './LandingDemo';
import { LandingNav } from './LandingNav';
import { LandingPricing } from './LandingPricing';
import { LandingVideos } from './LandingVideos';
import { APP_VERSION } from '@/lib/version';
import { toBanglaDigits } from '@/lib/format';
import { StandaloneRedirect } from './StandaloneRedirect';
import { PwaInstallButton } from './PwaInstallButton';
import { InAppBrowserBanner } from './InAppBrowserBanner';
import { DEVELOPER, SITE_DESCRIPTION, siteUrl } from '@/lib/seo';

/** schema.org SoftwareApplication with the developer as author (Google rich results). */
function jsonLd(): string {
  const author = {
    '@type': 'Person',
    name: DEVELOPER.name,
    alternateName: DEVELOPER.alternateName,
    url: DEVELOPER.url,
    sameAs: DEVELOPER.sameAs,
  };
  const data = {
    '@context': 'https://schema.org',
    '@type': 'SoftwareApplication',
    name: 'জমারখাতা (Jomarkhata)',
    alternateName: 'Jomarkhata',
    url: siteUrl().toString(),
    description: SITE_DESCRIPTION,
    applicationCategory: 'BusinessApplication',
    operatingSystem: 'Android, iOS, Web',
    inLanguage: 'bn',
    image: new URL('/og-image.jpg', siteUrl()).toString(),
    author,
    creator: author,
  };
  return JSON.stringify(data).replace(/</g, '\\u003c');
}

/**
 * Public landing page (L1). Bengali only. Every claim here must be true today:
 * no cloud backup, sync, encryption, prices, user counts or testimonials until they exist.
 */

const TRUST = [
  { icon: WifiOff, text: 'ইন্টারনেট ছাড়াই চলে' },
  { icon: Smartphone, text: 'হিসাব ফোনে, কপি অনলাইনে' },
  { icon: Languages, text: 'সম্পূর্ণ বাংলায়' },
  { icon: Download, text: 'ফোনে অ্যাপের মতো ইনস্টল' },
];

const FEATURES: Array<{ icon: AppIconName; tone: FeatureTone; title: string; text: string }> = [
  { icon: 'sale', tone: 'green', title: 'বিক্রির হিসাব', text: 'দ্রুত বিক্রি বা পণ্য ধরে বিক্রি, ক্যাশ বা বাকিতে।' },
  { icon: 'purchase', tone: 'blue', title: 'কেনার হিসাব', text: 'মহাজনের কাছ থেকে কেনা, স্টক নিজে থেকেই বাড়ে।' },
  { icon: 'book-due', tone: 'orange', title: 'বাকির হিসাব', text: 'কার কাছে কত বাকি পাবেন, কাকে কত দেবেন, এক নজরে।' },
  { icon: 'expense', tone: 'red', title: 'খরচের হিসাব', text: 'ভাড়া, বিল, বেতন, খাত ধরে খরচ লিখুন।' },
  { icon: 'cashbox', tone: 'gold', title: 'ক্যাশ বক্স', text: 'ক্যাশ, বিকাশ, নগদ, ব্যাংক আলাদা আলাদা।' },
  { icon: 'stock', tone: 'indigo', title: 'স্টক', text: 'কোন মাল কত আছে, কম পড়লে সতর্কতা।' },
  { icon: 'reports', tone: 'sky', title: 'রিপোর্ট', text: 'দিন ও মাসের বিক্রি, খরচ আর লাভ-ক্ষতি।' },
  { icon: 'party-list', tone: 'purple', title: 'কাস্টমার ও মহাজন', text: 'প্রত্যেকের আলাদা খাতা, পুরো লেনদেনের ইতিহাস।' },
];

const STEPS = [
  { title: 'অ্যাপ খুলুন', text: 'ফোনের ব্রাউজারে খুলে “ইনস্টল” চাপুন।' },
  { title: 'লগইন করে দোকানের নাম দিন', text: 'Google বা ইমেইল দিয়ে লগইন, তারপর ছোট ৩টা ধাপ।' },
  { title: 'প্রথম বিক্রি লিখুন', text: 'বিক্রি, বাকি বা খরচ লিখুন। হোমে ৩টা সহজ কাজ দেখানো থাকবে।' },
];

const FAQ = [
  {
    q: 'ইন্টারনেট লাগবে কি?',
    a: 'প্রথমবার খুলতে ইন্টারনেট লাগে। এরপর বেচা-কেনা, বাকি, খরচ সব ইন্টারনেট ছাড়াই লেখা যায়।',
  },
  {
    q: 'আমার হিসাব কোথায় থাকে?',
    a: 'হিসাব আপনার ফোনে থাকে, তাই ইন্টারনেট ছাড়াও চলে। লগইন করা থাকলে নেট পেলেই খাতার একটা কপি অনলাইনে রাখা হয়। চাইলে ফাইল ব্যাকআপও রাখতে পারেন।',
  },
  {
    q: 'ফোন হারালে বা অ্যাপ মুছে ফেললে?',
    a: 'নতুন ফোনে একই অ্যাকাউন্টে লগইন করলে অনলাইনে রাখা হিসাব নিজে থেকেই চলে আসবে। যেটুকু তখনো অনলাইনে যায়নি, শুধু সেটুকু হারাতে পারে। তাই মাঝে মাঝে নেট চালু রাখুন।',
  },
  {
    q: 'দাম কত?',
    a: 'শুরুতে কয়েক দিন একদম ফ্রি ট্রায়াল। তারপর ১ মাস, ৬ মাস বা ১ বছরের প্ল্যান। দাম উপরের “সহজ দাম” অংশে আছে। পেমেন্ট বিকাশ, নগদ বা ব্যাংকে।',
  },
  {
    q: 'কোন ফোনে চলে?',
    a: 'Android-এ Chrome দিয়ে সবচেয়ে ভালো চলে। iPhone-এ Safari দিয়েও হোম স্ক্রিনে যোগ করা যায়।',
  },
];

export function LandingPage() {
  return (
    <div className="min-h-dvh bg-canvas text-ink">
      <StandaloneRedirect />
      <InAppBrowserBanner />
      {/* Structured data for search engines (our own constants only; "<" escaped). */}
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd() }} />

      <LandingNav install={<PwaInstallButton variant="header" />} />

      <main>
        {/* Hero: say it in one line, then let them try it */}
        <section id="hero" className="lp-night overflow-hidden text-on-primary">
          <div className="mx-auto grid max-w-6xl items-center gap-9 px-4 pt-24 pb-16 md:grid-cols-2 md:pt-32 md:pb-24">
            <div className="text-center md:text-left">
              <p className="lp-glass inline-flex items-center gap-2 rounded-full px-3.5 py-1.5 text-xs font-semibold">
                <span className="h-2 w-2 rounded-full bg-highlight" /> বাংলাদেশের দোকানদারদের জন্য
              </p>
              <h1 className="mt-5 text-4xl leading-tight font-bold md:text-6xl md:leading-tight">
                দোকানের সব হিসাব, <span className="text-highlight">এক খাতায়।</span>
              </h1>
              <p className="mx-auto mt-4 max-w-md text-base opacity-85 md:mx-0 md:text-lg">
                বিক্রি, বাকি, খরচ আর স্টক। ইন্টারনেট না থাকলেও লেখা যায়।
              </p>
              <div className="mt-7 flex flex-col gap-3 sm:flex-row sm:justify-center md:justify-start">
                <Link
                  href="/app"
                  className="inline-flex min-h-13 items-center justify-center gap-2 rounded-full bg-highlight px-7 text-base font-bold text-ink shadow-hero transition-transform duration-200 hover:scale-[1.02] active:scale-95"
                >
                  ফ্রি শুরু করুন <ArrowRight className="h-5 w-5" />
                </Link>
                <PwaInstallButton variant="hero" />
              </div>
            </div>
            <div className="flex flex-col items-center gap-3">
              <p className="text-sm font-semibold opacity-90">নিজে চেপে দেখুন 👇</p>
              <LandingDemo />
              <p className="text-xs opacity-75">এটা শুধু নমুনা। এখানে লেখা কিছুই জমা থাকে না।</p>
            </div>
          </div>
        </section>

        {/* Trust strip */}
        <section aria-label="মূল সুবিধা" className="relative mx-auto -mt-7 max-w-6xl px-4">
          <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
            {TRUST.map(({ icon: Icon, text }) => (
              <div key={text} className="flex items-center gap-2.5 rounded-2xl bg-white p-3.5 shadow-card transition-all duration-200 hover:-translate-y-0.5">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-secondary text-primary-ink">
                  <Icon className="h-5 w-5" />
                </span>
                <span className="text-sm font-bold">{text}</span>
              </div>
            ))}
          </div>
        </section>

        {/* Features */}
        <section id="features" className="mx-auto max-w-6xl scroll-mt-20 px-4 py-14">
          <h2 className="text-2xl font-bold md:text-3xl">দোকান চালাতে যা যা লাগে</h2>
          <p className="mt-2 text-base text-ink-muted">রঙ দেখেই চেনা যায় কোন বাটন কী কাজের।</p>
          <div className="mt-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
            {FEATURES.map((f) => (
              <div key={f.title} className="lp-rise flex flex-col gap-3 rounded-3xl bg-white p-4 shadow-card transition-shadow duration-200 hover:shadow-hero md:p-5">
                <FeatureIcon tone={f.tone}>
                  <AppIcon name={f.icon} />
                </FeatureIcon>
                <div>
                  <h3 className="text-base font-bold">{f.title}</h3>
                  <p className="mt-0.5 text-sm text-ink-muted">{f.text}</p>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Their own numbers */}
        <section id="baki" className="mx-auto max-w-6xl scroll-mt-20 px-4 pb-14">
          <div className="lp-rise grid items-center gap-6 md:grid-cols-2">
            <div>
              <h2 className="text-2xl font-bold md:text-3xl">মুখে মুখে বাকি দিলে কত হারায়?</h2>
              <p className="mt-2 text-base text-ink-muted">নিজের দোকানের অঙ্ক বসিয়ে দেখুন। খাতায় লেখা থাকলে ভুলে যাওয়ার ভয় নেই।</p>
              <Link href="/app" className="mt-4 inline-flex min-h-11 items-center gap-1.5 text-base font-semibold text-primary-ink underline-offset-4 hover:underline">
                আজকের বাকি লিখে রাখুন <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
            <DueCalculator />
          </div>
        </section>

        {/* Showcase: বাকি */}
        <section className="bg-gradient-to-b from-canvas to-secondary py-14">
          <div className="mx-auto grid max-w-6xl items-center gap-8 px-4 md:grid-cols-2">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/mockups/dues.webp" alt="বাকির তালিকা আর একজন কাস্টমারের হিসাব" width={900} height={1060} loading="lazy" className="lp-rise mx-auto h-auto w-full max-w-[440px] drop-shadow-xl" />
            <div>
              <h2 className="text-2xl font-bold md:text-3xl">কে কত বাকি, এক নজরে</h2>
              <ul className="mt-5 space-y-3 text-base font-semibold text-ink">
                {[
                  'সবুজ মানে আপনি পাবেন, লাল মানে আপনি দেবেন',
                  'নামে চাপ দিলেই পুরো হিসাব, তারিখসহ',
                  '“মনে করান” চাপলে বার্তা তৈরি, হোয়াটসঅ্যাপে পাঠান',
                  'আদায়ের দিন লিখে রাখুন, ভুলবেন না',
                ].map((t) => (
                  <li key={t} className="flex items-start gap-2.5">
                    <Check className="mt-1 h-5 w-5 shrink-0 text-success" /> {t}
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </section>

        <LandingVideos />

        <LandingPricing />

        {/* How it works */}
        <section id="how" className="scroll-mt-20 bg-white py-14">
          <div className="mx-auto max-w-6xl px-4">
            <h2 className="text-2xl font-bold md:text-3xl">৩ ধাপে শুরু</h2>
            <ol className="mt-6 grid gap-3 md:grid-cols-3">
              {STEPS.map((s, i) => (
                <li key={s.title} className="rounded-2xl bg-canvas p-5 transition-all duration-200 hover:-translate-y-0.5">
                  <span className="flex h-9 w-9 items-center justify-center rounded-full bg-primary-gradient text-base font-bold text-on-primary">
                    {['১', '২', '৩'][i]}
                  </span>
                  <h3 className="mt-3 text-lg font-bold">{s.title}</h3>
                  <p className="mt-1 text-sm text-ink-muted">{s.text}</p>
                </li>
              ))}
            </ol>
            <p className="mt-6 text-sm font-semibold text-ink-muted">
              কাদের জন্য: মুদি দোকান, সাধারণ খুচরা ও পাইকারি দোকান।
            </p>
          </div>
        </section>

        {/* Install */}
        <section id="install" className="mx-auto max-w-6xl scroll-mt-20 px-4 py-14">
          <h2 className="text-2xl font-bold md:text-3xl">ফোনে ইনস্টল করবেন যেভাবে</h2>
          <p className="mt-3 rounded-2xl bg-secondary px-4 py-3 text-sm font-semibold text-primary-ink">
            Android ফোনে <b>Google Chrome</b> দিয়ে খুলুন (Brave, Edge বা Samsung Internet-ও চলবে)। ফেসবুক বা মেসেঞ্জারের ভেতরে খুললে
            ইনস্টল বাটন আসবে না।
          </p>
          <div className="mt-6 grid gap-3 md:grid-cols-2">
            <div className="rounded-2xl bg-white p-5 shadow-card transition-all duration-200 hover:-translate-y-0.5">
              <h3 className="text-lg font-bold">Android (Chrome)</h3>
              <ol className="mt-2 list-decimal space-y-1 pl-5 text-sm text-ink-muted">
                <li>Chrome-এ এই সাইট খুলে “অ্যাপ খুলুন” চাপুন।</li>
                <li>উপরের ⋮ মেনু থেকে “অ্যাপ ইনস্টল করুন” চাপুন।</li>
                <li>হোম স্ক্রিনের জমারখাতা আইকন থেকে খুলুন।</li>
              </ol>
            </div>
            <div className="rounded-2xl bg-white p-5 shadow-card transition-all duration-200 hover:-translate-y-0.5">
              <h3 className="text-lg font-bold">iPhone (Safari)</h3>
              <ol className="mt-2 list-decimal space-y-1 pl-5 text-sm text-ink-muted">
                <li>Safari-তে এই সাইট খুলে “অ্যাপ খুলুন” চাপুন।</li>
                <li>নিচের শেয়ার বাটন থেকে “Add to Home Screen” চাপুন।</li>
                <li>হোম স্ক্রিনের আইকন থেকে খুলুন।</li>
              </ol>
            </div>
          </div>
        </section>

        {/* FAQ */}
        <section id="faq" className="scroll-mt-20 bg-white py-14">
          <div className="mx-auto max-w-3xl px-4">
            <h2 className="text-2xl font-bold md:text-3xl">প্রশ্নোত্তর</h2>
            <div className="mt-6 space-y-2.5">
              {FAQ.map((f) => (
                <details key={f.q} className="group rounded-2xl bg-canvas p-4 transition-all duration-200 open:bg-white open:shadow-card">
                  <summary className="cursor-pointer list-none text-base font-bold marker:hidden">
                    <span className="flex items-center justify-between gap-3">
                      {f.q}
                      <span aria-hidden="true" className="text-primary-ink transition-transform duration-200 group-open:rotate-45">
                        +
                      </span>
                    </span>
                  </summary>
                  <p className="mt-2 text-sm text-ink-muted leading-relaxed">{f.a}</p>
                </details>
              ))}
            </div>
          </div>
        </section>

        {/* Final CTA */}
        <section className="mx-auto max-w-6xl px-4 py-14">
          <div className="lp-night lp-rise rounded-3xl px-6 py-12 text-center text-on-primary shadow-hero">
            <h2 className="text-2xl font-bold md:text-3xl">আজ থেকেই হিসাব রাখুন সহজে</h2>
            <p className="mt-2 text-base text-on-primary">খাতা-কলমের ঝামেলা ছাড়া, ফোনেই।</p>
            <Link
              href="/app"
              className="mt-5 inline-flex min-h-13 items-center gap-2 rounded-full bg-highlight px-7 text-base font-bold text-ink shadow-sm transition-all duration-200 hover:scale-[1.03] active:scale-95"
            >
              অ্যাপ খুলুন <ArrowRight className="h-5 w-5" />
            </Link>
          </div>
        </section>
      </main>

      <footer className="border-t border-border bg-white">
        <div className="mx-auto flex max-w-6xl flex-col gap-2 px-4 py-6 text-sm text-ink-muted md:flex-row md:items-center md:justify-between">
          <p className="flex items-center gap-2">
            <ShieldCheck className="h-4 w-4" /> হিসাব আপনার ফোনে, কপি অনলাইনে।
          </p>
          <p>
            © জমারখাতা · সংস্করণ {toBanglaDigits(APP_VERSION)} · Developed by{' '}
            <a href={DEVELOPER.url} target="_blank" rel="author noopener" className="font-semibold text-primary-ink hover:underline">
              {DEVELOPER.name}
            </a>{' '}
            (abdnimit)
          </p>
          <LegalLinks />
        </div>
      </footer>
    </div>
  );
}
