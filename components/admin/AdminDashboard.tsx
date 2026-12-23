'use client';

/**
 * /admin/dashboard: this month's income (vs last month), counts that open their lists, charts,
 * subscriptions running out in 7 / 30 days (WhatsApp reminder), and the latest payments.
 */
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import React, { useEffect, useState } from 'react';
import { useAgo, useFmtDate, useNum, useTr } from './i18n';
import { Activity, BadgeCheck, Bug, CalendarClock, ChevronRight, CircleAlert, CircleCheck, Clock, CloudOff, CreditCard, MessageCircle, MoonStar, Smartphone, TrendingDown, TrendingUp, Users, Wallet } from 'lucide-react';
import { SegmentedControl } from '@/components/ui/segmented';
import { toWhatsAppNumber } from '@/lib/dues';
import { DashboardCharts } from './DashboardCharts';
import { adminFetch, adminPeek } from './adminApi';
import { TONES, userTone, ZEBRA } from './tones';
import { Pill, TABLE, TD, TH, AdminSkeleton, graceState, subPillStatus } from './AdminShell';

export interface AdminUserRow {
  accountId: string;
  email: string;
  phone: string;
  shopName: string;
  displayName: string;
  ownerName?: string;
  /** 'google.com' | 'password' */
  signInProvider?: string;
  role: string;
  status: 'active' | 'blocked';
  referralCode: string;
  referrerType: string;
  createdAt: string;
  lastSeenAt: string;
  subscription: { status: 'trial' | 'active' | 'expired'; plan: string; expiresAt: string; daysLeft: number };
  /** Latest money-in (users list only). */
  lastPayment?: { amount: number; method: string; plan: string; at: string } | null;
  /** From the shop's online copy (null = never saved online). */
  activity?: { savedAt: string | null; dataAt: string | null; entries: number; appVersion: string } | null;
  /** The owner's private note (user detail only; missing = an older server). */
  adminNote?: string;
  /** Devices the app was opened on, newest first (user detail only). */
  devices?: AdminDevice[];
}

export interface AdminDevice {
  platform: string;
  osVersion: string;
  model: string;
  browser: string;
  installed: boolean;
  firstSeenAt: string;
  lastSeenAt: string;
}

/** "Android 14 · RMX3830 · Chrome" (empty parts left out). */
export function deviceLabel(d: AdminDevice): string {
  const os = [d.platform, d.osVersion].filter(Boolean).join(' ');
  return [os, d.model, d.browser].filter(Boolean).join(' · ') || '—';
}

/** "শেষ ব্যবহার" cell: when the app was last opened, then entries + last entry from the online copy. */
export function ActivityCell({ u }: { u: AdminUserRow }) {
  const tr = useTr();
  const ago = useAgo();
  const num = useNum();
  const a = u.activity;
  return (
    <>
      <b className="block text-sm text-ink">{ago(u.lastSeenAt)}</b>
      {a ? (
        <span className="block text-ink-muted">
          {num(a.entries)} {tr('এন্ট্রি')} · {tr('শেষ এন্ট্রি')} {ago(a.dataAt)}
        </span>
      ) : (
        <span className="block text-ink-subtle">{tr('অনলাইনে কপি নেই')}</span>
      )}
    </>
  );
}

/** Days left as a coloured chip: red ≤ 7, amber ≤ 30, green beyond; "শেষ" when over. */
export function DaysLeftChip({ sub }: { sub: AdminUserRow['subscription'] }) {
  const tr = useTr();
  const num = useNum();
  const d = sub.daysLeft;
  const g = graceState(sub);
  // after the end date: still writing for 7 days (গ্রেস, amber), then লেখা বন্ধ (red)
  if (g.state === 'grace')
    return (
      <span className="inline-flex items-center rounded-full bg-tile-gold-bg px-2 py-0.5 text-xs font-extrabold whitespace-nowrap text-tile-gold-fg">
        {`${tr('গ্রেস')} · ${num(g.days)} ${tr('দিন বাকি')}`}
      </span>
    );
  const over = g.state === 'locked' || d <= 0;
  const tone = over || d <= 7 ? 'bg-tile-red-bg text-tile-red-fg' : d <= 30 ? 'bg-tile-gold-bg text-tile-gold-fg' : 'bg-tile-green-bg text-tile-green-fg';
  return (
    <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-extrabold whitespace-nowrap ${tone}`}>
      {over ? tr('লেখা বন্ধ') : `${num(d)} ${tr('দিন বাকি')}`}
    </span>
  );
}

export interface Stats {
  /** App use and things to look at (missing = an older server). */
  openedToday?: number;
  active7?: number;
  inactive7?: number;
  ending30?: number;
  noCopy?: number;
  openReports?: number;
  total: number;
  trial: number;
  paid: number;
  expired: number;
  blocked: number;
  endingSoon: AdminUserRow[];
  signupsByDay: { day: string; users: number }[];
  revenueByMonth: { month: string; taka: number; orders: number }[];
}

/** Tiny badge: how the user signs in. */
export function LoginBadge({ provider }: { provider?: string }) {
  const tr = useTr();
  if (!provider) return null;
  const google = provider === 'google.com';
  return (
    <span className={`ml-1 rounded px-1 py-px text-xs font-bold ${google ? 'bg-tile-red-bg text-tile-red-fg' : 'bg-tile-slate-bg text-tile-slate-fg'}`}>
      {google ? 'Google' : tr('ইমেইল')}
    </span>
  );
}

/** Users table (dashboard + users page). Row click opens the user. */
export function UsersTable({ users, empty = 'কাউকে পাওয়া যায়নি।' }: { users: AdminUserRow[]; empty?: string }) {
  const tr = useTr();
  const fd = useFmtDate();
  const num = useNum();
  const ago = useAgo();
  const router = useRouter();
  if (users.length === 0) return <p className="px-4 py-8 text-center text-sm text-ink-muted">{tr(empty)}</p>;
  return (
    <>
      <ul className="divide-y divide-border md:hidden">
        {users.map((u) => {
          const name = u.shopName || u.ownerName || u.displayName || u.email;
          const wa = u.phone ? toWhatsAppNumber(u.phone) : null;
          return (
            <li key={u.accountId} className={`flex items-center gap-1 border-l-4 pr-2 ${ZEBRA} ${TONES[userTone(u)].stripe}`}>
              <Link href={`/admin/users/${u.accountId}`} className="flex min-w-0 flex-1 items-start gap-3 py-3.5 pl-3 active:bg-canvas">
                <span aria-hidden className={`grid h-10 w-10 shrink-0 place-items-center rounded-xl text-base font-extrabold ${TONES[userTone(u)].bg} ${TONES[userTone(u)].fg}`}>
                  {Array.from(name)[0]}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-bold text-ink">
                    {name}
                    {u.status === 'blocked' && <span className="ml-1 text-xs text-danger">{tr('(বন্ধ)')}</span>}
                    {u.role === 'super_admin' && <span className="ml-1 text-xs text-primary-ink">{tr('(অ্যাডমিন)')}</span>}
                  </span>
                  <span className="block truncate text-xs text-ink-muted">{[u.ownerName !== name && u.ownerName, u.phone || u.email].filter(Boolean).join(' · ')}</span>
                  <span className="mt-1.5 flex flex-wrap items-center gap-1.5">
                    {/* after the end date the second chip says it all (গ্রেস / লেখা বন্ধ) */}
                    {graceState(u.subscription).state === 'ok' && <Pill status={subPillStatus(u.subscription)} />}
                    <DaysLeftChip sub={u.subscription} />
                    <span className="text-xs text-ink-muted">{ago(u.lastSeenAt)}</span>
                  </span>
                </span>
              </Link>
              {wa && (
                <a href={`https://wa.me/${wa}`} target="_blank" rel="noopener noreferrer" aria-label={`WhatsApp ${name}`} className="grid h-11 w-11 shrink-0 place-items-center rounded-xl text-tile-green-fg active:bg-tile-green-bg">
                  <MessageCircle className="h-5 w-5" />
                </a>
              )}
            </li>
          );
        })}
      </ul>
      <div className="hidden overflow-x-auto md:block">
        <table className={TABLE}>
        <thead>
          <tr>
            <th className={TH}>{tr("আইডি")}</th>
            <th className={TH}>{tr("দোকানি · মোবাইল")}</th>
            <th className={TH}>{tr("দোকান · ইমেইল")}</th>
            <th className={TH}>{tr("অবস্থা")}</th>
            <th className={TH}>{tr("মেয়াদ")}</th>
            <th className={TH}>{tr("শেষ পেমেন্ট")}</th>
            <th className={TH}>{tr("শেষ ব্যবহার")}</th>
            <th className={TH}>{tr("যোগ দিয়েছেন")}</th>
          </tr>
        </thead>
        <tbody>
          {users.map((u) => (
            <tr key={u.accountId} onClick={() => router.push(`/admin/users/${u.accountId}`)} className={`cursor-pointer hover:bg-secondary ${ZEBRA}`}>
              <td className={`${TD} border-l-4 font-mono text-xs font-bold whitespace-nowrap ${TONES[userTone(u)].stripe}`}>{u.accountId}</td>
              {/* owner: the shopkeeper's name and number matter most; the shop name is secondary */}
              <td className={TD}>
                <span className="font-semibold">{u.ownerName || u.displayName || '—'}</span>
                {u.status === 'blocked' && <span className="ml-1 text-xs font-bold text-danger">{tr("(বন্ধ)")}</span>}
                {u.role === 'super_admin' && <span className="ml-1 text-xs font-bold text-primary-ink">{tr("(অ্যাডমিন)")}</span>}
                {u.phone ? (
                  <a href={`tel:${u.phone}`} onClick={(e) => e.stopPropagation()} className="block font-mono text-sm font-bold text-primary-ink hover:underline">
                    {u.phone}
                  </a>
                ) : (
                  <span className="block text-xs text-danger">{tr("নম্বর নেই")}</span>
                )}
              </td>
              <td className={`${TD} text-xs text-ink-muted`}>
                <span className="block text-sm text-ink">{u.shopName || '—'}</span>
                {u.email} <LoginBadge provider={u.signInProvider} />
              </td>
              <td className={TD}>
                <Pill status={subPillStatus(u.subscription)} />
              </td>
              <td className={`${TD} text-xs`}>
                <div className="mb-1">{fd(u.subscription.expiresAt)}</div>
                <DaysLeftChip sub={u.subscription} />
              </td>
              <td className={`${TD} text-xs`}>
                {u.lastPayment ? (
                  <>
                    <b className="text-sm text-tile-green-fg">৳{num(u.lastPayment.amount)}</b>
                    <span className="block text-ink-muted">
                      {u.lastPayment.method} · {fd(u.lastPayment.at)}
                    </span>
                  </>
                ) : (
                  <span className="text-ink-subtle">—</span>
                )}
              </td>
              <td className={`${TD} text-xs`}>
                <ActivityCell u={u} />
              </td>
              <td className={`${TD} text-xs text-ink-muted`}>{fd(u.createdAt)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
    </>
  );
}

interface RecentPayment {
  _id: string;
  accountId: string;
  shopName: string;
  email: string;
  planLabel: string;
  amount: number;
  method: string;
  decidedAt: string | null;
  createdAt: string;
}

const WA_TEXT = (date: string) =>
  `আসসালামু আলাইকুম। আপনার জমারখাতার মেয়াদ ${date} তারিখে শেষ হবে। অ্যাপ চালু রাখতে সেটিংস → নবায়ন থেকে পেমেন্ট করে নিন। ধন্যবাদ।`;

/** Subscriptions running out: 7 / 30 days, soonest first, one-tap WhatsApp reminder. */
function EndingSoon({ first }: { first: AdminUserRow[] }) {
  const tr = useTr();
  const fd = useFmtDate();
  const num = useNum();
  const [range, setRange] = useState<'ending7' | 'ending30'>('ending7');
  const [rows, setRows] = useState<{ ending7: AdminUserRow[] | null; ending30: AdminUserRow[] | null }>({ ending7: first, ending30: null });
  const [total, setTotal] = useState<Record<string, number>>({});
  useEffect(() => {
    let alive = true;
    adminFetch<{ total: number; users: AdminUserRow[] }>(`/admin/users?${new URLSearchParams({ q: '', filter: range, page: '1' })}`)
      .then((r) => {
        if (!alive) return;
        setRows((x) => ({ ...x, [range]: r.users }));
        setTotal((t) => ({ ...t, [range]: r.total }));
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [range]);
  const list = rows[range];
  return (
    <section className="overflow-hidden rounded-2xl bg-white shadow-card">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-warning-soft px-4 py-2.5">
        <h2 className="flex items-center gap-2 text-sm font-bold text-warning-ink">
          <CalendarClock className="h-4 w-4" /> {tr('মেয়াদ শেষ হবে')}
          {total[range] != null && <span className="rounded-full bg-white px-2 py-0.5 text-xs">{num(total[range])} {tr('জন')}</span>}
        </h2>
        <SegmentedControl
          aria-label={tr('কত দিনের মধ্যে')}
          variant="track"
          size="sm"
          value={range}
          onValueChange={setRange}
          options={[
            { value: 'ending7', label: tr('৭ দিন') },
            { value: 'ending30', label: tr('৩০ দিন') },
          ]}
        />
      </div>
      {!list ? (
        <p className="px-4 py-8 text-center text-sm text-ink-muted">{tr('লোড হচ্ছে…')}</p>
      ) : list.length === 0 ? (
        <p className="px-4 py-8 text-center text-sm text-ink-muted">{tr('এই সময়ের মধ্যে কারো মেয়াদ শেষ হচ্ছে না।')}</p>
      ) : (
        <ul className="divide-y divide-border">
          {list.slice(0, 8).map((u) => {
            const wa = u.phone ? toWhatsAppNumber(u.phone) : null;
            return (
              <li key={u.accountId} className="flex items-center gap-3 px-4 py-2.5">
                <Link href={`/admin/users/${u.accountId}`} className="min-w-0 flex-1 hover:underline">
                  <span className="block truncate text-sm font-bold">{u.ownerName || u.displayName || u.shopName || u.email}</span>
                  <span className="block truncate text-xs text-ink-muted">
                    {u.shopName || u.email} · {fd(u.subscription.expiresAt)}
                  </span>
                </Link>
                <DaysLeftChip sub={u.subscription} />
                {wa && (
                  <a
                    href={`https://wa.me/${wa}?text=${encodeURIComponent(WA_TEXT(fd(u.subscription.expiresAt)))}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="jk-neo jk-neo-green h-8 px-2.5"
                    title={tr('WhatsApp-এ মনে করান')}
                    aria-label={tr('WhatsApp-এ মনে করান')}
                  >
                    <MessageCircle className="h-4 w-4" />
                  </a>
                )}
              </li>
            );
          })}
        </ul>
      )}
      <Link href={`/admin/users?filter=${range}`} className="block border-t border-border px-4 py-2.5 text-center text-sm font-bold text-primary-ink hover:bg-canvas">
        {tr('সবাইকে দেখুন ›')}
      </Link>
    </section>
  );
}

/** Last 5 approved payments: who paid, how much, when. */
function RecentPayments() {
  const tr = useTr();
  const fd = useFmtDate();
  const num = useNum();
  const [rows, setRows] = useState<RecentPayment[] | null>(
    () => adminPeek<{ requests: RecentPayment[] }>('/admin/payments?status=approved&q=')?.requests ?? null,
  );
  useEffect(() => {
    adminFetch<{ requests: RecentPayment[] }>('/admin/payments?status=approved&q=')
      .then((r) => setRows(r.requests))
      .catch(() => {});
  }, []);
  return (
    <section className="overflow-hidden rounded-2xl bg-white shadow-card">
      <h2 className="flex items-center gap-2 border-b border-border bg-tile-green-bg px-4 py-3 text-sm font-bold text-tile-green-fg">
        <Wallet className="h-4 w-4" /> {tr('সাম্প্রতিক পেমেন্ট')}
      </h2>
      {!rows ? (
        <p className="px-4 py-8 text-center text-sm text-ink-muted">{tr('লোড হচ্ছে…')}</p>
      ) : rows.length === 0 ? (
        <p className="px-4 py-8 text-center text-sm text-ink-muted">{tr('এখনো কোনো পেমেন্ট নেই।')}</p>
      ) : (
        <ul className="divide-y divide-border">
          {rows.slice(0, 5).map((p) => (
            <li key={p._id}>
              <Link href={`/admin/users/${p.accountId}`} className="flex items-center gap-3 px-4 py-2.5 hover:bg-canvas">
                <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-tile-green-bg text-tile-green-fg">
                  <BadgeCheck className="h-4 w-4" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-bold">{p.shopName || p.email}</span>
                  <span className="block truncate text-xs text-ink-muted">
                    {p.planLabel} · {p.method} · {fd(p.decidedAt ?? p.createdAt)}
                  </span>
                </span>
                <b className="text-sm text-tile-green-fg">৳{num(p.amount)}</b>
              </Link>
            </li>
          ))}
        </ul>
      )}
      <Link href="/admin/orders" className="block border-t border-border px-4 py-2.5 text-center text-sm font-bold text-primary-ink hover:bg-canvas">
        {tr('সব অর্ডার ›')}
      </Link>
    </section>
  );
}

/** What needs the owner now; a line with nothing to do is left out. */
function NeedsLook({ s, pending }: { s: Stats; pending: number }) {
  const tr = useTr();
  const num = useNum();
  const items = [
    { n: pending, text: tr('পেমেন্ট অনুমোদনের অপেক্ষায়'), href: '/admin/payments', icon: CreditCard, tone: 'bg-tile-gold-bg text-tile-gold-fg' },
    { n: s.openReports ?? 0, text: tr('রিপোর্ট খোলা আছে'), href: '/admin/reports', icon: Bug, tone: 'bg-tile-orange-bg text-tile-orange-fg' },
    { n: s.endingSoon.length, text: tr('জনের মেয়াদ ৭ দিনে শেষ'), href: '/admin/users?filter=ending7', icon: CalendarClock, tone: 'bg-tile-red-bg text-tile-red-fg' },
    { n: s.inactive7 ?? 0, text: tr('জন ৭ দিন অ্যাপ খোলেনি'), href: '/admin/users?filter=inactive7', icon: MoonStar, tone: 'bg-tile-purple-bg text-tile-purple-fg' },
    { n: s.noCopy ?? 0, text: tr('জনের হিসাব শুধু ফোনে, অনলাইনে নেই'), href: '/admin/users?filter=nocopy', icon: CloudOff, tone: 'bg-tile-slate-bg text-tile-slate-fg' },
  ].filter((i) => i.n > 0);
  return (
    <section className="overflow-hidden rounded-2xl bg-white shadow-card">
      <h2 className="px-4 pt-3.5 pb-2 text-sm font-bold">{tr('এখন যা দেখা দরকার')}</h2>
      {items.length === 0 ? (
        <p className="flex items-center gap-2 px-4 pb-4 text-sm text-ink-muted">
          <CircleCheck className="h-5 w-5 text-success" /> {tr('সব দেখা হয়েছে')}
        </p>
      ) : (
        <ul className="grid sm:grid-cols-2 xl:grid-cols-3">
          {items.map((i) => (
            <li key={i.href}>
              <Link href={i.href} className="flex min-h-14 items-center gap-3 px-4 py-2 hover:bg-canvas active:bg-canvas">
                <span className={`grid h-10 w-10 shrink-0 place-items-center rounded-xl ${i.tone}`}>
                  <i.icon className="h-5 w-5" />
                </span>
                <span className="min-w-0 flex-1 text-sm text-ink">
                  <b className="text-base">{num(i.n)}</b> {i.text}
                </span>
                <ChevronRight className="h-4 w-4 shrink-0 text-ink-subtle" />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

export function AdminDashboard() {
  const tr = useTr();
  const num = useNum();
  const [s, setS] = useState<Stats | null>(() => adminPeek<Stats>('/admin/stats'));
  const [pending, setPending] = useState<number | null>(() => adminPeek<{ pending: number }>('/admin/payments?status=pending')?.pending ?? null);
  const [err, setErr] = useState<string | null>(null);
  useEffect(() => {
    adminFetch<Stats>('/admin/stats')
      .then(setS)
      .catch((e: unknown) => setErr(e instanceof Error ? e.message : 'লোড করা যায়নি।'));
    adminFetch<{ pending: number }>('/admin/payments?status=pending')
      .then((r) => setPending(r.pending))
      .catch(() => {});
  }, []);
  if (err) return <p className="text-danger">{err}</p>;
  if (!s) return <AdminSkeleton />;

  const months = s.revenueByMonth;
  const thisMonth = months.at(-1) ?? { taka: 0, orders: 0 };
  const lastMonth = months.at(-2) ?? { taka: 0, orders: 0 };
  const change = lastMonth.taka > 0 ? Math.round(((thisMonth.taka - lastMonth.taka) / lastMonth.taka) * 100) : null;
  const newThisWeek = s.signupsByDay.slice(-7).reduce((a, d) => a + d.users, 0);

  // each box its own colour, so the numbers are easy to tell apart at a glance; the small line
  // under the number says what a click opens
  const cards = [
    { label: tr('মোট ইউজার'), value: s.total, note: `${tr('এই সপ্তাহে')} +${num(newThisWeek)}`, href: '/admin/users', box: 'bg-tile-indigo-bg', tone: 'text-tile-indigo-fg', icon: Users },
    // who really uses it (needs the newer server)
    ...(s.openedToday !== undefined && s.active7 !== undefined
      ? [
          { label: tr('আজ খুলেছে'), value: s.openedToday, note: tr('আজ অ্যাপ খুলেছেন ›'), href: '/admin/users?filter=today', box: 'bg-tile-teal-bg', tone: 'text-tile-teal-fg', icon: Smartphone },
          { label: tr('৭ দিনে চালু'), value: s.active7, note: `${tr('মোটের')} ${num(s.total ? Math.round((s.active7 / s.total) * 100) : 0)}%`, href: '/admin/users?sort=seen', box: 'bg-tile-purple-bg', tone: 'text-tile-purple-fg', icon: Activity },
        ]
      : []),
    { label: tr('ট্রায়ালে'), value: s.trial, note: tr('ফ্রি ট্রায়াল চলছে'), href: '/admin/users?filter=trial', box: 'bg-tile-sky-bg', tone: 'text-tile-sky-fg', icon: Clock },
    { label: tr('পেইড'), value: s.paid, note: tr('সাবস্ক্রাইবার লিস্ট ›'), href: '/admin/users?filter=paid', box: 'bg-tile-green-bg', tone: 'text-tile-green-fg', icon: BadgeCheck },
    { label: tr('মেয়াদ শেষ'), value: s.expired, note: tr('ফিরিয়ে আনার লিস্ট ›'), href: '/admin/users?filter=expired', box: 'bg-tile-red-bg', tone: 'text-tile-red-fg', icon: CircleAlert },
  ];
  return (
    <div className="space-y-4 sm:space-y-6">
      {/* hero: the month's money at a glance (owner, 01/12/2026: the dashboard looked boring) */}
      <section className="relative overflow-hidden rounded-3xl bg-primary-gradient p-5 text-on-primary shadow-card sm:p-6">
        <div aria-hidden className="pointer-events-none absolute -top-16 -right-10 h-48 w-48 rounded-full bg-white/10" />
        <div aria-hidden className="pointer-events-none absolute right-24 -bottom-20 h-40 w-40 rounded-full bg-white/10" />
        <div className="relative flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-sm font-bold opacity-90">{tr('এই মাসের আয়')}</p>
            <p className="mt-1 text-4xl font-extrabold tracking-tight">৳{num(thisMonth.taka)}</p>
            <p className="mt-2 flex flex-wrap items-center gap-2 text-sm font-semibold">
              {change != null && (
                <span className={`inline-flex items-center gap-1 rounded-full bg-white px-2 py-0.5 text-xs font-extrabold ${change >= 0 ? 'text-tile-green-fg' : 'text-tile-red-fg'}`}>
                  {change >= 0 ? <TrendingUp className="h-3.5 w-3.5" /> : <TrendingDown className="h-3.5 w-3.5" />}
                  {num(Math.abs(change))}%
                </span>
              )}
              <span className="opacity-90">
                {tr('গত মাসে')} ৳{num(lastMonth.taka)} · {tr('এই মাসে')} {num(thisMonth.orders)} {tr('টি অর্ডার')}
              </span>
            </p>
          </div>
          <div className="hidden flex-wrap gap-2 sm:flex">
            <Link href="/admin/users?filter=paid" className="jk-neo jk-neo-green h-10">
              <BadgeCheck className="h-4 w-4" /> {num(s.paid)} {tr('জন পেইড')}
            </Link>
            <Link href="/admin/payments" className="jk-neo jk-neo-amber h-10">
              <CreditCard className="h-4 w-4" /> {num(pending ?? 0)} {tr('রিকোয়েস্ট')}
            </Link>
          </div>
        </div>
      </section>

      <NeedsLook s={s} pending={pending ?? 0} />

      <div className={`grid grid-cols-2 gap-3 ${cards.length > 4 ? 'md:grid-cols-3 xl:grid-cols-6' : 'md:grid-cols-4'}`}>
        {cards.map((c) => (
          <Link key={c.label} href={c.href} className={`rounded-2xl p-4 shadow-card transition hover:-translate-y-0.5 hover:shadow-lg ${c.box}`}>
            <div className="flex items-center justify-between">
              <p className={`text-xs font-bold ${c.tone}`}>{c.label}</p>
              <span className="grid h-8 w-8 place-items-center rounded-xl bg-white/70">
                <c.icon className={`h-4 w-4 ${c.tone}`} />
              </span>
            </div>
            <p className={`mt-2 text-3xl font-extrabold ${c.tone}`}>{num(c.value)}</p>
            <p className={`mt-1 text-xs font-semibold opacity-80 ${c.tone}`}>{c.note}</p>
          </Link>
        ))}
      </div>
      <DashboardCharts s={s} />
      <div className="grid gap-4 xl:grid-cols-2">
        <EndingSoon first={s.endingSoon} />
        <RecentPayments />
      </div>
    </div>
  );
}
