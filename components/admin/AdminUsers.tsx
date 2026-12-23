'use client';

/**
 * /admin/users: filter chips with counts, search while typing, own order, pages. The choice is kept in
 * the address, so coming back from a user opens the same list.
 */
import { useSearchParams } from 'next/navigation';
import React, { useEffect, useRef, useState } from 'react';
import { Search, X } from 'lucide-react';
import { useFmtDate, useNum, useTr } from './i18n';
import { SimpleSelect } from '@/components/ui/select';
import { adminFetch, adminPeek } from './adminApi';
import { type AdminUserRow, type Stats, UsersTable } from './AdminDashboard';
import { type Tone, TONES } from './tones';
import { AdminSkeleton } from './AdminShell';
import { DownloadButton } from './DownloadButton';
import { csvDate, downloadCsv, fetchAllPages, fileDate } from './download';

type Filter = 'all' | 'today' | 'trial' | 'paid' | 'ending7' | 'ending30' | 'expired' | 'inactive7' | 'nocopy' | 'blocked';
type Sort = 'auto' | 'new' | 'seen' | 'expiry' | 'name';

/** `count` comes with the dashboard numbers; `since` = only a server that knows this filter shows it. */
const FILTERS: { value: Filter; label: string; count: (s: Stats) => number | undefined; since?: true; tone: Tone }[] = [
  { value: 'all', tone: 'indigo', label: 'সবাই', count: (s) => s.total },
  { value: 'today', tone: 'teal', label: 'আজ খুলেছে', count: (s) => s.openedToday, since: true },
  { value: 'trial', tone: 'sky', label: 'ট্রায়াল', count: (s) => s.trial },
  { value: 'paid', tone: 'green', label: 'পেইড', count: (s) => s.paid },
  { value: 'ending7', tone: 'red', label: '৭ দিনে শেষ', count: (s) => s.endingSoon.length },
  { value: 'ending30', tone: 'gold', label: '৩০ দিনে শেষ', count: (s) => s.ending30 },
  { value: 'expired', tone: 'red', label: 'মেয়াদ শেষ', count: (s) => s.expired },
  { value: 'inactive7', tone: 'purple', label: '৭ দিন খোলেনি', count: (s) => s.inactive7 },
  { value: 'nocopy', tone: 'orange', label: 'অনলাইনে কপি নেই', count: (s) => s.noCopy, since: true },
  { value: 'blocked', tone: 'slate', label: 'বন্ধ', count: (s) => s.blocked },
];

interface Page {
  total: number;
  pageSize: number;
  users: AdminUserRow[];
}
const listPath = (q: string, filter: Filter, page: number, sort: Sort) =>
  `/admin/users?${new URLSearchParams({ q, filter, page: String(page), ...(sort === 'auto' ? {} : { sort }) })}`;

export function AdminUsers() {
  const tr = useTr();
  const num = useNum();
  const params = useSearchParams();
  const [q, setQ] = useState(params?.get('q') ?? '');
  const [query, setQuery] = useState(params?.get('q') ?? '');
  const [filter, setFilter] = useState<Filter>(() => FILTERS.find((f) => f.value === params?.get('filter'))?.value ?? 'all');
  const [sort, setSort] = useState<Sort>((params?.get('sort') as Sort) || 'auto');
  const [page, setPage] = useState(Math.max(1, Number(params?.get('page')) || 1));
  const [res, setRes] = useState<Page | null>(() => adminPeek<Page>(listPath(query, filter, page, sort)));
  const [shown, setShown] = useState(''); // the list on screen; another one is on its way while they differ
  const [stats, setStats] = useState<Stats | null>(() => adminPeek<Stats>('/admin/stats'));
  const [err, setErr] = useState<string | null>(null);
  const activeChip = useRef<HTMLButtonElement>(null);
  const path = listPath(query, filter, page, sort);

  useEffect(() => {
    adminFetch<Stats>('/admin/stats')
      .then(setStats)
      .catch(() => {}); // only the counts on the chips
  }, []);

  // search while typing, a moment after the last key
  useEffect(() => {
    if (q.trim() === query) return;
    const t = window.setTimeout(() => {
      setPage(1);
      setQuery(q.trim());
    }, 400);
    return () => window.clearTimeout(t);
  }, [q, query]);

  useEffect(() => {
    let alive = true;
    adminFetch<Page>(path)
      .then((r) => {
        if (!alive) return;
        setRes(r);
        setErr(null);
      })
      .catch((e: unknown) => alive && setErr(e instanceof Error ? e.message : 'লোড করা যায়নি।'))
      .finally(() => alive && setShown(path));
    const keep = new URLSearchParams();
    if (query) keep.set('q', query);
    if (filter !== 'all') keep.set('filter', filter);
    if (sort !== 'auto') keep.set('sort', sort);
    if (page > 1) keep.set('page', String(page));
    window.history.replaceState(window.history.state, '', `/admin/users${keep.size ? `?${keep}` : ''}`);
    return () => {
      alive = false;
    };
  }, [path, query, filter, sort, page]);

  useEffect(() => {
    activeChip.current?.scrollIntoView({ block: 'nearest', inline: 'center' });
  }, [filter, stats]);

  const newServer = stats?.openedToday !== undefined;
  const pages = res ? Math.max(1, Math.ceil(res.total / res.pageSize)) : 1;
  return (
    <div className="space-y-3 sm:space-y-4">
      <form
        role="search"
        onSubmit={(e) => {
          e.preventDefault();
          setPage(1);
          setQuery(q.trim());
        }}
        className="relative"
      >
        <Search aria-hidden className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-ink-muted" />
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder={tr('নাম, ফোন, দোকান, ইমেইল বা আইডি')}
          aria-label={tr('ইউজার খুঁজুন')}
          className="h-12 w-full rounded-2xl border border-border-strong bg-white pr-12 pl-10 text-base focus:border-primary-ink focus:outline-none sm:text-sm"
        />
        {q && (
          <button type="button" onClick={() => setQ('')} aria-label={tr('লেখা মুছুন')} className="absolute top-1/2 right-1 grid h-10 w-10 -translate-y-1/2 place-items-center rounded-xl text-ink-muted hover:text-ink">
            <X className="h-4 w-4" />
          </button>
        )}
      </form>

      {/* phones: one line that scrolls sideways; wider: all of them */}
      <div role="group" aria-label={tr('কাদের দেখাবে')} className="-mx-4 flex gap-2 overflow-x-auto px-4 py-1 [scrollbar-width:none] sm:mx-0 sm:flex-wrap sm:px-0">
        {FILTERS.filter((f) => !f.since || newServer).map((f) => {
          const on = f.value === filter;
          const count = stats ? f.count(stats) : undefined;
          return (
            <button
              key={f.value}
              ref={on ? activeChip : undefined}
              type="button"
              aria-pressed={on}
              onClick={() => {
                setPage(1);
                setFilter(f.value);
              }}
              className={`inline-flex min-h-10 shrink-0 items-center gap-2 rounded-xl border px-3 text-sm font-semibold whitespace-nowrap transition-colors ${
                on ? `border-transparent text-ink ring-2 ring-inset ${TONES[f.tone].bg} ${TONES[f.tone].ring}` : 'border-transparent bg-white text-ink-muted shadow-card hover:text-ink'
              }`}
            >
              <span aria-hidden className={`h-2.5 w-2.5 rounded-full ${TONES[f.tone].solid}`} />
              {tr(f.label)}
              {count !== undefined && <span className={`rounded-md px-1.5 py-0.5 text-xs font-bold tabular-nums ${on ? `text-white ${TONES[f.tone].solid}` : 'bg-canvas'}`}>{num(count)}</span>}
            </button>
          );
        })}
      </div>

      <div className="flex items-center justify-between gap-2">
        {newServer ? (
          <SimpleSelect
            aria-label={tr('কোন নিয়মে সাজানো')}
            value={sort}
            onValueChange={(v) => {
              setPage(1);
              setSort(v as Sort);
            }}
            options={[
              { value: 'auto', label: tr('সাজানো: নিজে থেকে') },
              { value: 'new', label: tr('নতুন যোগ দিয়েছেন আগে') },
              { value: 'seen', label: tr('শেষ খুলেছেন আগে') },
              { value: 'expiry', label: tr('মেয়াদ আগে শেষ আগে') },
              { value: 'name', label: tr('দোকানের নাম') },
            ]}
            size="sm"
            className="min-w-0 flex-1 sm:w-60 sm:flex-none"
          />
        ) : (
          <span />
        )}
        <DownloadButton
          label={tr('Excel (CSV)')}
          run={async () => {
            const rows = await fetchAllPages<AdminUserRow>('/admin/users', { q: query, filter, ...(sort === 'auto' ? {} : { sort }) }, 'users');
            downloadCsv(`jomarkhata-users-${filter}-${fileDate()}.csv`, rows, [
              ['ID', (u) => u.accountId],
              ['Owner', (u) => u.ownerName || u.displayName],
              ['Phone', (u) => u.phone],
              ['Shop', (u) => u.shopName],
              ['Email', (u) => u.email],
              ['Status', (u) => (u.status === 'blocked' ? 'blocked' : u.subscription.status)],
              ['Plan', (u) => u.subscription.plan],
              ['Valid until', (u) => csvDate(u.subscription.expiresAt)],
              ['Days left', (u) => Math.max(0, u.subscription.daysLeft)],
              ['Last paid (৳)', (u) => u.lastPayment?.amount ?? ''],
              ['Last paid on', (u) => (u.lastPayment ? csvDate(u.lastPayment.at) : '')],
              ['Last opened app', (u) => csvDate(u.lastSeenAt)],
              ['Last entry', (u) => (u.activity?.dataAt ? csvDate(u.activity.dataAt) : '')],
              ['Saved online', (u) => (u.activity?.savedAt ? csvDate(u.activity.savedAt) : '')],
              ['Entries', (u) => u.activity?.entries ?? ''],
              ['Joined', (u) => csvDate(u.createdAt)],
              ['Referral code', (u) => u.referralCode],
            ]);
          }}
        />
      </div>
      {err && <p className="rounded-xl bg-danger-soft p-3 text-sm font-semibold text-danger">{err}</p>}
      {!res && !err && <AdminSkeleton rows={6} />}
      {res && (
        <section aria-busy={shown !== path} className={`overflow-hidden rounded-2xl bg-white shadow-card transition-opacity ${shown && shown !== path ? 'opacity-60' : ''}`}>
          <p className="border-b border-border px-4 py-2.5 text-xs font-semibold text-ink-muted">
            {tr(FILTERS.find((f) => f.value === filter)?.label ?? '')} · {num(res.total)} {tr('জন')}
          </p>
          <UsersTable users={res.users} />
        </section>
      )}
      {pages > 1 && (
        <div className="flex items-center justify-center gap-3">
          <button type="button" disabled={page <= 1} onClick={() => setPage(page - 1)} className="jk-neo jk-neo-indigo h-11 text-sm">
            {tr("আগের")}
          </button>
          <span className="text-sm">
            {num(page)} / {num(pages)}
          </span>
          <button type="button" disabled={page >= pages} onClick={() => setPage(page + 1)} className="jk-neo jk-neo-indigo h-11 text-sm">
            {tr("পরের")}
          </button>
        </div>
      )}
    </div>
  );
}
