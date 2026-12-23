'use client';

/**
 * Admin panel frame: left sidebar (desktop) / slide-in menu (phone), content on the right.
 * One super-admin check for every page. Not signed in → /admin/login; not super admin → no access.
 */
import { GRACE_DAYS } from '@/lib/access-policy';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import React, { useEffect, useState } from 'react';
import { setAdminLang, useAdminLang, useFmtDate, useNum, useTr } from './i18n';
import { BadgeCheck, Bug, CreditCard, LayoutDashboard, LogOut, Menu, Settings, Users } from 'lucide-react';
import { authProvider } from '@/lib/auth-firebase';
import { formatBanglaNumber, toBanglaDigits } from '@/lib/format';
import { adminFetch, checkAdmin } from './adminApi';

const MENU = [
  { href: '/admin/dashboard', label: 'ড্যাশবোর্ড', icon: LayoutDashboard },
  // one menu: অপেক্ষায় · অনুমোদিত (the old "অর্ডার") · বাতিল — same data, tabs inside
  { href: '/admin/payments', label: 'পেমেন্ট', icon: CreditCard, badge: true },
  { href: '/admin/users', label: 'ইউজার', icon: Users },
  { href: '/admin/reports', label: 'রিপোর্ট', icon: Bug },
  { href: '/admin/settings', label: 'সেটিংস', icon: Settings },
];

/** dd/MM/yyyy in Bangla digits (owner's date rule). */
export function fmtDate(d: string | Date | null | undefined): string {
  if (!d) return '—';
  const x = new Date(d);
  if (Number.isNaN(x.getTime())) return '—';
  const p = (n: number) => String(n).padStart(2, '0');
  return toBanglaDigits(`${p(x.getDate())}/${p(x.getMonth() + 1)}/${x.getFullYear()}`);
}

/**
 * Owner 06/12/2026: after the end date the app still lets the shop write for GRACE_DAYS (7) more
 * days (lib/access-policy.ts), then it is read-only. The admin sees which of the two it is, from the
 * same number. `days` = grace days left (only for 'grace').
 */
export function graceState(sub: { status: string; expiresAt: string | Date }, now = Date.now()): { state: 'ok' | 'grace' | 'locked'; days: number } {
  const end = new Date(sub.expiresAt).getTime();
  if (sub.status !== 'expired' && end > now) return { state: 'ok', days: 0 };
  const left = Math.ceil((end + GRACE_DAYS * 86_400_000 - now) / 86_400_000);
  return left > 0 ? { state: 'grace', days: left } : { state: 'locked', days: 0 };
}

/** The pill status for a subscription: 'grace' while the shop can still write after the end date. */
export const subPillStatus = (sub: { status: string; expiresAt: string | Date }, now = Date.now()) => (graceState(sub, now).state === 'grace' ? 'grace' : sub.status);

export const STATUS_LABEL: Record<string, { text: string; cls: string }> = {
  trial: { text: 'ট্রায়াল', cls: 'bg-tile-sky-bg text-tile-sky-fg' },
  active: { text: 'পেইড', cls: 'bg-success-soft text-success' },
  expired: { text: 'মেয়াদ শেষ', cls: 'bg-danger-soft text-danger' },
  grace: { text: 'গ্রেস চলছে', cls: 'bg-warning-soft text-warning-ink' },
  pending: { text: 'অপেক্ষায়', cls: 'bg-warning-soft text-warning-ink' },
  approved: { text: 'অনুমোদিত', cls: 'bg-success-soft text-success' },
  rejected: { text: 'বাতিল', cls: 'bg-danger-soft text-danger' },
  revoked: { text: 'ফেরত নেওয়া', cls: 'bg-danger-soft text-danger' },
  open: { text: 'খোলা', cls: 'bg-warning-soft text-warning-ink' },
  resolved: { text: 'সমাধান হয়েছে', cls: 'bg-success-soft text-success' },
};

export function Pill({ status }: { status: string }) {
  const tr = useTr();
  const fd = useFmtDate();
  const num = useNum();
  const s = STATUS_LABEL[status] ?? { text: status, cls: 'bg-surface-muted text-ink' };
  return <span className={`inline-block rounded-full px-2 py-0.5 text-xs font-bold whitespace-nowrap ${s.cls}`}>{tr(s.text)}</span>;
}

/** Grey placeholder blocks while a page loads for the first time (instead of a bare "লোড হচ্ছে…"). */
export function AdminSkeleton({ rows = 4 }: { rows?: number }) {
  return (
    <div className="animate-pulse space-y-3" aria-busy="true" aria-label="লোড হচ্ছে">
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="h-24 rounded-2xl bg-white shadow-card" />
        ))}
      </div>
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="h-12 rounded-xl bg-white shadow-card" />
      ))}
    </div>
  );
}

/** Shared table look for admin lists. */
export const TABLE = 'w-full min-w-[720px] text-left text-sm';
export const TH = 'border-b border-border bg-secondary px-3 py-3 text-xs font-extrabold text-ink';
export const TD = 'border-b border-border px-3 py-2.5 align-top';

export function AdminShell({ children }: { children: React.ReactNode }) {
  const tr = useTr();
  const langNow = useAdminLang();
  const fd = useFmtDate();
  const num = useNum();
  const router = useRouter();
  const path = usePathname() ?? '';
  const [state, setState] = useState<'loading' | 'ok' | 'forbidden' | 'error'>('loading');
  const [open, setOpen] = useState(false);
  const [pending, setPending] = useState(0);

  useEffect(() => {
    let alive = true;
    checkAdmin()
      .then((r) => {
        if (!alive) return;
        if (r === 'login') router.replace('/admin/login');
        else setState(r === 'ok' ? 'ok' : 'forbidden');
      })
      .catch(() => alive && setState('error'));
    return () => {
      alive = false;
    };
  }, [router]);

  // pending-requests badge: once now, then every minute (not on every click)
  useEffect(() => {
    if (state !== 'ok') return;
    const tick = () =>
      adminFetch<{ pending: number }>('/admin/payments?status=pending')
        .then((r) => setPending(r.pending))
        .catch(() => {});
    void tick();
    const t = window.setInterval(tick, 60_000);
    return () => window.clearInterval(t);
  }, [state]);

  if (state === 'loading') return <p className="p-10 text-center text-ink-muted">{tr("লোড হচ্ছে…")}</p>;
  if (state === 'forbidden') return <p className="p-10 text-center font-semibold text-danger">{tr("এই অ্যাকাউন্টের অ্যাডমিন অনুমতি নেই।")}</p>;
  if (state === 'error') return <p className="p-10 text-center font-semibold text-danger">{tr("সার্ভারে যোগাযোগ করা যায়নি। ইন্টারনেট দেখে আবার চেষ্টা করুন।")}</p>;

  const title = tr(MENU.find((m) => path.startsWith(m.href))?.label ?? 'অ্যাডমিন');
  const lang = langNow;
  const nav = (
    <nav className="flex h-full flex-col bg-admin-sidebar text-slate-200">
      {/* logo → the app's home (/app) */}
      <Link href="/app" className="flex items-center gap-2.5 px-5 py-5 hover:opacity-90" title={tr("অ্যাপে যান")}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/brand/logo-mark.png" alt="" width={34} height={34} className="h-9 w-9 rounded-lg" />
        <div>
          <p className="text-base font-extrabold text-white">{tr("জমারখাতা")}</p>
          <p className="flex items-center gap-1 text-xs text-slate-400">
            <BadgeCheck className="h-3.5 w-3.5 text-sky-400" /> {tr("সুপার অ্যাডমিন")}
          </p>
        </div>
      </Link>
      <ul className="flex-1 space-y-1 px-3">
        {MENU.map((m) => {
          const active = path.startsWith(m.href);
          const Icon = m.icon;
          return (
            <li key={m.href}>
              <Link
                href={m.href}
                onClick={() => setOpen(false)}
                className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold ${active ? 'jk-neo-blue text-white shadow-[0_8px_18px_-6px_rgba(70,100,224,.75),inset_0_1px_0_rgba(255,255,255,.3)]' : 'hover:bg-white/10'}`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span className="flex-1">{tr(m.label)}</span>
                {m.badge && pending > 0 && (
                  <span className="rounded-full bg-amber-400 px-2 py-0.5 text-xs font-extrabold text-slate-900">{num(pending)}</span>
                )}
              </Link>
            </li>
          );
        })}
      </ul>
      <button
        type="button"
        onClick={async () => {
          await authProvider.signOut().catch(() => {});
          router.replace('/admin/login');
        }}
        className="m-3 flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold text-slate-300 hover:bg-white/10"
      >
        <LogOut className="h-4 w-4" /> {tr("লগআউট")}
      </button>
      {/* language: admin panel only */}
      <div className="mx-3 mb-4 grid grid-cols-2 gap-1 rounded-xl bg-white/10 p-1 text-xs font-bold">
        {(['bn', 'en'] as const).map((l) => (
          <button
            key={l}
            type="button"
            onClick={() => setAdminLang(l)}
            className={`rounded-lg py-1.5 ${lang === l ? 'bg-white text-admin-sidebar' : 'text-slate-300'}`}
          >
            {l === 'bn' ? 'বাংলা' : 'English'}
          </button>
        ))}
      </div>
    </nav>
  );

  return (
    <div className="flex min-h-dvh bg-admin-canvas">
      <aside className="sticky top-0 hidden h-dvh w-64 shrink-0 lg:block">{nav}</aside>
      {open && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <button type="button" aria-label={tr("মেনু বন্ধ")} onClick={() => setOpen(false)} className="absolute inset-0 bg-black/50" />
          <aside className="relative h-full w-72">{nav}</aside>
        </div>
      )}
      <div className="min-w-0 flex-1">
        <header className="sticky top-0 z-30 flex h-14 items-center gap-3 border-b border-border bg-white px-4">
          <button type="button" aria-label={tr("মেনু")} onClick={() => setOpen(true)} className="rounded-lg p-1.5 lg:hidden">
            <Menu className="h-5 w-5" />
          </button>
          <h1 className="text-base font-bold text-ink">{title}</h1>
        </header>
        <main className="p-4 pb-32 lg:p-6">{children}</main>
      </div>
      {/* phones: a floating bar; the open page's icon floats up out of it (owner's reference, 23/12/2026).
          Language and logout stay in the ☰ menu. */}
      <nav aria-label={tr('অ্যাডমিন মেনু')} className="fixed inset-x-3 bottom-[max(0.75rem,env(safe-area-inset-bottom))] z-30 mx-auto max-w-md rounded-3xl border border-white bg-secondary/95 shadow-[0_10px_30px_-8px_rgba(22,32,74,0.35)] backdrop-blur lg:hidden">
        <ul className="grid grid-cols-5 px-1.5">
          {MENU.map((m) => {
            const active = path.startsWith(m.href);
            const Icon = m.icon;
            return (
              <li key={m.href}>
                <Link href={m.href} aria-current={active ? 'page' : undefined} className="flex min-h-17 flex-col items-center justify-end gap-1 pb-2.5 select-none">
                  <span
                    className={`relative grid place-items-center transition-all duration-300 ease-out motion-reduce:transition-none ${
                      active ? 'h-12 w-12 -translate-y-1.5 rounded-2xl bg-primary-gradient text-on-primary shadow-[0_8px_16px_-4px_rgba(70,100,224,0.7)]' : 'h-7 w-7 rounded-xl text-ink'
                    }`}
                  >
                    <Icon className={`transition-all duration-300 motion-reduce:transition-none ${active ? 'h-6 w-6' : 'h-5 w-5'}`} />
                    {m.badge && pending > 0 && <span className="absolute -top-1.5 -right-2 rounded-full bg-amber-400 px-1.5 text-xs font-extrabold text-slate-900">{num(pending)}</span>}
                  </span>
                  <span className={`text-xs leading-none whitespace-nowrap ${active ? 'font-extrabold text-primary-ink' : 'font-semibold text-ink-muted'}`}>{tr(m.label)}</span>
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
    </div>
  );
}
