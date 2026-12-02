'use client';

/** /admin/users: search (ID, email, phone, shop, referral code) + filter + pages, as a table. */
import { useSearchParams } from 'next/navigation';
import React, { useEffect, useState } from 'react';
import { useFmtDate, useNum, useTr } from './i18n';
import { SimpleSelect } from '@/components/ui/select';
import { formatBanglaNumber } from '@/lib/format';
import { adminFetch, adminPeek } from './adminApi';
import { type AdminUserRow, UsersTable } from './AdminDashboard';
import { DownloadButton } from './DownloadButton';
import { csvDate, downloadCsv, fetchAllPages, fileDate } from './download';

type Filter = 'all' | 'trial' | 'paid' | 'ending7' | 'ending30' | 'expired' | 'inactive7' | 'blocked';

export function AdminUsers() {
  const tr = useTr();
  const fd = useFmtDate();
  const num = useNum();
  const params = useSearchParams();
  const [q, setQ] = useState('');
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<Filter>((params?.get('filter') as Filter) || 'all');
  const [page, setPage] = useState(1);
  const [res, setRes] = useState<{ total: number; pageSize: number; users: AdminUserRow[] } | null>(() =>
    adminPeek(`/admin/users?${new URLSearchParams({ q: '', filter: (params?.get('filter') as Filter) || 'all', page: '1' })}`),
  );
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    const qs = new URLSearchParams({ q: query, filter, page: String(page) });
    adminFetch<{ total: number; pageSize: number; users: AdminUserRow[] }>(`/admin/users?${qs}`)
      .then((r) => {
        if (!alive) return;
        setRes(r);
        setErr(null);
      })
      .catch((e: unknown) => alive && setErr(e instanceof Error ? e.message : 'লোড করা যায়নি।'));
    return () => {
      alive = false;
    };
  }, [query, filter, page]);

  const pages = res ? Math.max(1, Math.ceil(res.total / res.pageSize)) : 1;
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            setPage(1);
            setQuery(q.trim());
          }}
          className="flex min-w-[260px] flex-1 gap-2"
        >
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder={tr("আইডি, ইমেইল, ফোন, দোকান বা রেফারেল কোড")}
            aria-label={tr("ইউজার খুঁজুন")}
            className="h-10 min-w-0 flex-1 rounded-xl border border-border-strong bg-white px-3.5 text-sm focus:border-primary-ink focus:outline-none"
          />
          <button type="submit" className="jk-neo jk-neo-blue h-10 px-4 text-sm">
            {tr("খুঁজুন")}
          </button>
        </form>
        <SimpleSelect
          aria-label={tr("কাদের দেখাবে")}
          value={filter}
          onValueChange={(v) => {
            setPage(1);
            setFilter(v as Filter);
          }}
          options={[
            { value: 'all', label: tr("সবাই") },
            { value: 'trial', label: tr("ট্রায়ালে আছে") },
            { value: 'paid', label: tr("পেইড (সাবস্ক্রাইবার)") },
            { value: 'ending7', label: tr("৭ দিনে মেয়াদ শেষ হবে") },
            { value: 'ending30', label: tr("৩০ দিনে মেয়াদ শেষ হবে") },
            { value: 'expired', label: tr("মেয়াদ শেষ") },
            { value: 'inactive7', label: tr("৭ দিন অ্যাপ খোলেনি") },
            { value: 'blocked', label: tr("বন্ধ") },
          ]}
          size="sm"
          className="w-full sm:w-60"
        />
        <DownloadButton
          label={tr('Excel (CSV)')}
          run={async () => {
            const rows = await fetchAllPages<AdminUserRow>('/admin/users', { q: query, filter }, 'users');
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
      {err && <p className="text-danger">{err}</p>}
      {res && (
        <section className="overflow-hidden rounded-2xl bg-white shadow-card">
          <p className="border-b border-border px-4 py-2.5 text-xs font-semibold text-ink-muted">মোট {num(res.total)} জন</p>
          <UsersTable users={res.users} />
        </section>
      )}
      {pages > 1 && (
        <div className="flex items-center justify-center gap-3">
          <button type="button" disabled={page <= 1} onClick={() => setPage(page - 1)} className="jk-neo jk-neo-indigo h-9 text-sm">
            {tr("আগের")}
          </button>
          <span className="text-sm">
            {num(page)} / {num(pages)}
          </span>
          <button type="button" disabled={page >= pages} onClick={() => setPage(page + 1)} className="jk-neo jk-neo-indigo h-9 text-sm">
            {tr("পরের")}
          </button>
        </div>
      )}
    </div>
  );
}
