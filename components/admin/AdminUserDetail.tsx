'use client';

/**
 * /admin/users/[accountId]: one user. Subscription (extend +30/+180/+365 or custom, set an end
 * date, expire now — every change logged), block / unblock, who referred them, who they referred,
 * and the subscription history.
 */
import Link from 'next/link';
import React, { useCallback, useEffect, useState } from 'react';
import { useAgo, useFmtDate, useNum, useTr } from './i18n';
import { DateInput } from '@/components/ui/DateInput';
import { SimpleSelect } from '@/components/ui/select';
import { formatBanglaNumber, formatTaka } from '@/lib/format';
import { adminFetch, adminPeek } from './adminApi';
import { type AdminUserRow, deviceLabel, LoginBadge, UsersTable } from './AdminDashboard';
import { SegmentedControl } from '@/components/ui/segmented';
import { toWhatsAppNumber } from '@/lib/dues';
import { Pill, TABLE, TD, TH, AdminSkeleton, graceState, subPillStatus } from './AdminShell';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';

interface LogRow {
  _id: string;
  action: 'extend' | 'set_date' | 'expire';
  plan: string;
  days: number;
  before: string;
  after: string;
  amount: number;
  method: string;
  trxId: string;
  note: string;
  by: string;
  createdAt: string;
}
interface Detail {
  user: AdminUserRow;
  referredBy: { accountId: string; email: string; referralCode: string } | null;
  referred: AdminUserRow[];
  history: LogRow[];
}
interface CopyRow {
  id: string;
  reason: 'day' | 'reset' | 'admin';
  savedAt: string;
  entries: number;
  pieces: number;
}
const COPY_REASON: Record<string, string> = { day: 'দিনের হিসাব', reset: 'খাতা নতুন করে শুরুর আগে', admin: 'ফেরত আনার আগে' };

/**
 * "আগের হিসাব" for one user (FE-1 Q15, step 3): the admin brings an earlier copy back. It becomes the
 * user's khata on every device (a reset); the khata before is kept in the same list (undo).
 */
function EarlierCopiesAdmin({ accountId }: { accountId: string }) {
  const tr = useTr();
  const fd = useFmtDate();
  const num = useNum();
  const [copies, setCopies] = useState<CopyRow[] | null>(null);
  const [ask, setAsk] = useState<CopyRow | null>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const base = `/admin/users/${encodeURIComponent(accountId)}/copies`;
  useEffect(() => {
    adminFetch<{ copies: CopyRow[] }>(base)
      .then((r) => setCopies(r.copies))
      .catch((e: unknown) => setMsg(e instanceof Error ? e.message : tr('লোড করা যায়নি।')));
  }, [base, tr]);
  const time = (iso: string) => `${fd(iso)} ${new Date(iso).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}`;
  return (
    <section className="overflow-hidden rounded-2xl bg-white shadow-card">
      <h2 className="border-b border-border px-4 py-3 text-sm font-bold">{tr('আগের হিসাব')}</h2>
      {msg && <p className="px-4 pt-3 text-sm font-semibold">{msg}</p>}
      {!copies ? null : copies.length === 0 ? (
        <p className="px-4 py-6 text-center text-sm text-ink-muted">{tr('এখনও কোনো আগের হিসাব নেই।')}</p>
      ) : (
        <>
          <ul className="divide-y divide-border text-xs md:hidden">
            {copies.map((c) => (
              <li key={c.id} className="flex items-center justify-between gap-3 px-4 py-3">
                <div className="min-w-0 space-y-0.5">
                  <p className="font-semibold text-ink">{tr(COPY_REASON[c.reason] ?? c.reason)}</p>
                  <p className="text-ink-muted">
                    {time(c.savedAt)} · {num(c.entries)}
                    {c.pieces ? ` (+${num(c.pieces)})` : ''} {tr('এন্ট্রি')}
                  </p>
                </div>
                <button type="button" onClick={() => setAsk(c)} className="jk-neo shrink-0 text-xs">
                  {tr('ফেরত দিন')}
                </button>
              </li>
            ))}
          </ul>
          <div className="hidden overflow-x-auto md:block">
            <table className={TABLE}>
              <thead>
                <tr>
                  <th className={TH}>{tr('তারিখ')}</th>
                  <th className={TH}>{tr('কোনটা')}</th>
                  <th className={TH}>{tr('এন্ট্রি')}</th>
                  <th className={TH} />
                </tr>
              </thead>
              <tbody>
                {copies.map((c) => (
                  <tr key={c.id}>
                    <td className={`${TD} text-xs`}>{time(c.savedAt)}</td>
                    <td className={`${TD} text-xs`}>{tr(COPY_REASON[c.reason] ?? c.reason)}</td>
                    <td className={`${TD} text-xs`}>
                      {num(c.entries)}
                      {c.pieces ? ` (+${num(c.pieces)})` : ''}
                    </td>
                    <td className={`${TD} text-right`}>
                      <button type="button" onClick={() => setAsk(c)} className="jk-neo text-xs">
                        {tr('ফেরত দিন')}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
      <ConfirmDialog
        open={ask !== null}
        title={tr('এই হিসাব ফেরত দেবেন?')}
        description={ask ? `${time(ask.savedAt)} · ${tr(COPY_REASON[ask.reason] ?? ask.reason)} — ${tr('ইউজারের সব ডিভাইসে এই হিসাব চলে যাবে। এখনকার খাতাটাও এই তালিকায় থেকে যাবে, তাই পরে উল্টানো যাবে।')}` : ''}
        confirmLabel={tr('হ্যাঁ, নিশ্চিত')}
        cancelLabel={tr('না')}
        tone="danger"
        isSubmitting={busy}
        onCancel={() => setAsk(null)}
        onConfirm={async () => {
          if (!ask) return;
          setBusy(true);
          try {
            const r = await adminFetch<{ copies: CopyRow[] }>(`${base}/${ask.id}/restore`, { method: 'POST', body: {} });
            setCopies(r.copies);
            setMsg(tr('ফেরত দেওয়া হয়েছে। ইউজারের অ্যাপ পরের বার খুললেই এই হিসাব পাবে।'));
          } catch (e) {
            setMsg(e instanceof Error ? e.message : tr('করা যায়নি।'));
          } finally {
            setBusy(false);
            setAsk(null);
          }
        }}
      />
    </section>
  );
}

const ACTION: Record<string, string> = { extend: 'মেয়াদ বাড়ানো', set_date: 'তারিখ ঠিক করা', expire: 'মেয়াদ শেষ করা' };
const input = 'h-9 min-w-0 w-full rounded-xl border border-border-strong bg-white px-2.5 text-xs focus:border-primary-ink focus:outline-none sm:h-10 sm:px-3';

export function AdminUserDetail({ accountId }: { accountId: string }) {
  const tr = useTr();
  const fd = useFmtDate();
  const num = useNum();
  const ago = useAgo();
  const [d, setD] = useState<Detail | null>(() => adminPeek<Detail>(`/admin/users/${encodeURIComponent(accountId)}`));
  const [err, setErr] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [days, setDays] = useState('30');
  const [date, setDate] = useState('');
  const [pay, setPay] = useState({ amount: '', method: 'bkash', trxId: '', note: '' });
  // every subscription change asks first (owner: "এক ক্লিকে ঠাস করে শুরু হয়ে যায় — আগে জিজ্ঞেস করবে")
  const [ask, setAsk] = useState<{ body: Record<string, unknown>; done: string; title: string; text: string; danger?: boolean } | null>(null);

  const load = useCallback(() => {
    adminFetch<Detail>(`/admin/users/${encodeURIComponent(accountId)}`)
      .then(setD)
      .catch((e: unknown) => setErr(e instanceof Error ? e.message : 'লোড করা যায়নি।'));
  }, [accountId]);
  useEffect(load, [load]);

  if (err) return <p className="text-danger">{err}</p>;
  if (!d) return <AdminSkeleton />;
  const u = d.user;

  const change = async (body: Record<string, unknown>, done: string) => {
    setBusy(true);
    setMsg(null);
    try {
      const payment = { amount: Number(pay.amount) || 0, method: pay.method, trxId: pay.trxId.trim(), note: pay.note.trim() };
      await adminFetch(`/admin/users/${encodeURIComponent(accountId)}/subscription`, { method: 'POST', body: { ...body, ...payment } });
      setMsg(done);
      setPay({ amount: '', method: 'bkash', trxId: '', note: '' });
      load();
    } catch (e) {
      setMsg(e instanceof Error ? e.message : 'করা যায়নি।');
    } finally {
      setBusy(false);
    }
  };
  const who = `${u.shopName || u.displayName || u.email} (${u.accountId})`;
  const extendText = (n: number) => {
    // runs only on a button click (not during render)
    // eslint-disable-next-line react-hooks/purity
    const from = Math.max(Date.now(), new Date(u.subscription.expiresAt).getTime());
    return `${who}-কে ${num(n)} দিন সাবস্ক্রিপশন দেবেন? নতুন মেয়াদ হবে ${fd(new Date(from + n * 86_400_000))} পর্যন্ত।${pay.amount ? ` টাকা: ৳${num(Number(pay.amount))}` : ''}`;
  };
  const askExtend = (n: number) =>
    setAsk({ body: { action: 'extend', days: n, plan: `${n}d` }, done: `${n} দিন বাড়ানো হয়েছে।`, title: tr('সাবস্ক্রিপশন দেবেন?'), text: extendText(n) });

  const setReferrerType = async (referrerType: 'regular' | 'promoter') => {
    try {
      await adminFetch(`/admin/users/${encodeURIComponent(accountId)}/referrer-type`, { method: 'POST', body: { referrerType } });
      load();
    } catch (e) {
      setMsg(e instanceof Error ? e.message : tr('করা যায়নি।'));
    }
  };
  const setStatus = async (status: 'active' | 'blocked') => {
    try {
      await adminFetch(`/admin/users/${encodeURIComponent(accountId)}/status`, { method: 'POST', body: { status } });
      load();
    } catch (e) {
      setMsg(e instanceof Error ? e.message : 'করা যায়নি।');
    }
  };

  return (
    <div className="space-y-4 text-xs sm:space-y-5">
      <Link href="/admin/users" className="inline-block text-xs font-bold text-primary-ink sm:text-sm">
        {tr("← সব ইউজার")}
      </Link>

      <div className="grid gap-4 sm:gap-5 xl:grid-cols-2">
        <section className="min-w-0 space-y-3 rounded-2xl bg-white p-4 shadow-card sm:p-5">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0 flex-1">
              <h2 className="break-words text-base font-extrabold sm:text-lg">{u.shopName || u.displayName || u.email}</h2>
              <p className="font-mono text-xs font-bold text-ink-muted sm:text-sm">{u.accountId}</p>
            </div>
            {u.role !== 'super_admin' &&
              (u.status === 'blocked' ? (
                <button type="button" onClick={() => setStatus('active')} className="jk-neo jk-neo-green h-8 shrink-0 text-xs">
                  {tr("চালু করুন")}
                </button>
              ) : (
                <button type="button" onClick={() => setStatus('blocked')} className="jk-neo jk-neo-red h-8 shrink-0 text-xs">
                  {tr("বন্ধ করুন")}
                </button>
              ))}
          </div>
          <dl className="divide-y divide-border/60 text-xs sm:divide-y-0">
            <div className="flex flex-col gap-0.5 py-2 first:pt-0 last:pb-0 sm:grid sm:grid-cols-[8.5rem_1fr] sm:items-baseline sm:gap-x-3 sm:py-1">
              <dt className="font-semibold text-ink-muted sm:font-normal">{tr("ইমেইল")}</dt>
              <dd className="min-w-0 break-all">
                {u.email} <LoginBadge provider={u.signInProvider} />
              </dd>
            </div>
            <div className="flex flex-col gap-0.5 py-2 first:pt-0 last:pb-0 sm:grid sm:grid-cols-[8.5rem_1fr] sm:items-baseline sm:gap-x-3 sm:py-1">
              <dt className="font-semibold text-ink-muted sm:font-normal">{tr('মালিক')}</dt>
              <dd className="min-w-0 break-words">{u.ownerName || '—'}</dd>
            </div>
            <div className="flex flex-col gap-0.5 py-2 first:pt-0 last:pb-0 sm:grid sm:grid-cols-[8.5rem_1fr] sm:items-baseline sm:gap-x-3 sm:py-1">
              <dt className="font-semibold text-ink-muted sm:font-normal">{tr("ফোন")}</dt>
              <dd className="min-w-0 break-words font-mono">{u.phone || '—'}</dd>
            </div>
            <div className="flex flex-col gap-0.5 py-2 first:pt-0 last:pb-0 sm:grid sm:grid-cols-[8.5rem_1fr] sm:items-baseline sm:gap-x-3 sm:py-1">
              <dt className="font-semibold text-ink-muted sm:font-normal">{tr("অবস্থা")}</dt>
              <dd>{u.status === 'blocked' ? <span className="font-bold text-danger">{tr("বন্ধ")}</span> : 'চালু'}</dd>
            </div>
            <div className="flex flex-col gap-0.5 py-2 first:pt-0 last:pb-0 sm:grid sm:grid-cols-[8.5rem_1fr] sm:items-baseline sm:gap-x-3 sm:py-1">
              <dt className="font-semibold text-ink-muted sm:font-normal">{tr("রেফারেল কোড")}</dt>
              <dd className="font-mono font-bold">{u.referralCode}</dd>
            </div>
            <div className="flex flex-col gap-1 py-2 first:pt-0 last:pb-0 sm:grid sm:grid-cols-[8.5rem_1fr] sm:items-center sm:gap-x-3 sm:py-1">
              <dt className="font-semibold text-ink-muted sm:font-normal">{tr('রেফারেলের ধরন')}</dt>
              <dd className="min-w-0">
                <SegmentedControl
                  aria-label={tr('রেফারেলের ধরন')}
                  variant="chips"
                  size="sm"
                  className="flex-wrap"
                  value={u.referrerType === 'promoter' ? 'promoter' : 'regular'}
                  onValueChange={(v) => void setReferrerType(v as 'regular' | 'promoter')}
                  options={[
                    { value: 'regular', label: tr('সাধারণ (ফ্রি মাস)') },
                    { value: 'promoter', label: tr('প্রচারক (কমিশন)') },
                  ]}
                />
              </dd>
            </div>
            <div className="flex flex-col gap-0.5 py-2 first:pt-0 last:pb-0 sm:grid sm:grid-cols-[8.5rem_1fr] sm:items-baseline sm:gap-x-3 sm:py-1">
              <dt className="font-semibold text-ink-muted sm:font-normal">{tr("যাকে দিয়ে এসেছে")}</dt>
              <dd className="min-w-0 break-words">
                {d.referredBy ? (
                  <Link href={`/admin/users/${d.referredBy.accountId}`} className="text-primary-ink hover:underline">
                    {d.referredBy.accountId} ({d.referredBy.referralCode})
                  </Link>
                ) : (
                  '—'
                )}
              </dd>
            </div>
            <div className="flex flex-col gap-0.5 py-2 first:pt-0 last:pb-0 sm:grid sm:grid-cols-[8.5rem_1fr] sm:items-baseline sm:gap-x-3 sm:py-1">
              <dt className="font-semibold text-ink-muted sm:font-normal">{tr("যোগ দিয়েছেন")}</dt>
              <dd>{fd(u.createdAt)}</dd>
            </div>
            <div className="flex flex-col gap-0.5 py-2 first:pt-0 last:pb-0 sm:grid sm:grid-cols-[8.5rem_1fr] sm:items-baseline sm:gap-x-3 sm:py-1">
              <dt className="font-semibold text-ink-muted sm:font-normal">{tr("অ্যাপ খুলেছে")}</dt>
              <dd className="min-w-0 break-words">
                {ago(u.lastSeenAt)} <span className="text-ink-muted">({fd(u.lastSeenAt)})</span>
              </dd>
            </div>
            <div className="flex flex-col gap-0.5 py-2 first:pt-0 last:pb-0 sm:grid sm:grid-cols-[8.5rem_1fr] sm:items-baseline sm:gap-x-3 sm:py-1">
              <dt className="font-semibold text-ink-muted sm:font-normal">{tr("শেষ এন্ট্রি")}</dt>
              <dd className="min-w-0 break-words">{u.activity ? `${ago(u.activity.dataAt)} · ${num(u.activity.entries)} ${tr('এন্ট্রি')}` : tr('অনলাইনে কপি নেই')}</dd>
            </div>
            <div className="flex flex-col gap-0.5 py-2 first:pt-0 last:pb-0 sm:grid sm:grid-cols-[8.5rem_1fr] sm:items-baseline sm:gap-x-3 sm:py-1">
              <dt className="font-semibold text-ink-muted sm:font-normal">{tr("অনলাইনে রেখেছে")}</dt>
              <dd className="min-w-0 break-words">
                {u.activity?.savedAt ? `${ago(u.activity.savedAt)} (${fd(u.activity.savedAt)})` : '—'}
                {u.activity?.appVersion ? <span className="ml-1 text-ink-muted">v{u.activity.appVersion}</span> : null}
              </dd>
            </div>
            <div className="flex flex-col gap-1 py-2 first:pt-0 last:pb-0 sm:grid sm:grid-cols-[8.5rem_1fr] sm:items-baseline sm:gap-x-3 sm:py-1">
              <dt className="font-semibold text-ink-muted sm:font-normal">{tr("ডিভাইস")}</dt>
              <dd className="min-w-0">
                {u.devices && u.devices.length > 0 ? (
                  <ul className="space-y-1">
                    {u.devices.map((dv) => (
                      <li key={`${deviceLabel(dv)}|${dv.installed}`} className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5">
                        <span className="font-semibold text-ink">{deviceLabel(dv)}</span>
                        <span className={`rounded-full px-1.5 py-0.5 text-[11px] font-bold ${dv.installed ? 'bg-success-soft text-success' : 'bg-canvas text-ink-muted'}`}>
                          {dv.installed ? tr('অ্যাপ') : tr('ব্রাউজার')}
                        </span>
                        <span className="text-ink-muted">{ago(dv.lastSeenAt)}</span>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <span className="text-ink-muted">{tr('এখনো জানা নেই')}</span>
                )}
              </dd>
            </div>
          </dl>
          {/* one-tap contact */}
          <div className="flex flex-wrap gap-2 pt-1">
            {u.phone && (
              <a href={`tel:${u.phone}`} className="jk-neo jk-neo-blue h-8 text-xs">
                {tr('কল')}
              </a>
            )}
            {u.phone && toWhatsAppNumber(u.phone) && (
              <a href={`https://wa.me/${toWhatsAppNumber(u.phone)}`} target="_blank" rel="noopener noreferrer" className="jk-neo jk-neo-green h-8 text-xs">
                WhatsApp
              </a>
            )}
            <a href={`mailto:${u.email}`} className="jk-neo jk-neo-indigo h-8 text-xs">
              {tr('ইমেইল')}
            </a>
          </div>
        </section>

        <section className="min-w-0 space-y-3 rounded-2xl bg-white p-4 shadow-card sm:p-5">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-sm font-bold">{tr("সাবস্ক্রিপশন")}</h2>
            <Pill status={subPillStatus(u.subscription)} />
          </div>
          <p className="text-xs leading-relaxed">
            <b>{fd(u.subscription.expiresAt)}</b> পর্যন্ত
            {(() => {
              const g = graceState(u.subscription);
              if (g.state === 'grace') return ` · ${tr('মেয়াদ শেষ, কিন্তু আরও')} ${num(g.days)} ${tr('দিন লিখতে পারবেন, তারপর লেখা বন্ধ')}`;
              if (g.state === 'locked') return ` · ${tr('লেখা বন্ধ (শুধু দেখা ও ব্যাকআপ)')}`;
              return ` · ${num(u.subscription.daysLeft)} দিন বাকি`;
            })()}
          </p>
          <div className="grid grid-cols-1 gap-2 min-[360px]:grid-cols-2 sm:grid-cols-4">
            <input className={input} placeholder={tr("টাকা (ঐচ্ছিক)")} inputMode="decimal" value={pay.amount} onChange={(e) => setPay({ ...pay, amount: e.target.value })} />
            <SimpleSelect
              aria-label={tr("মাধ্যম")}
              value={pay.method}
              onValueChange={(v) => setPay({ ...pay, method: v })}
              options={[
                { value: 'bkash', label: tr("বিকাশ") },
                { value: 'nagad', label: tr("নগদ") },
                { value: 'bank', label: tr("ব্যাংক") },
                { value: 'cash', label: tr("ক্যাশ") },
                { value: 'free', label: tr("ফ্রি") },
              ]}
            />
            <input className={input} placeholder={tr("TrxID (ঐচ্ছিক)")} value={pay.trxId} onChange={(e) => setPay({ ...pay, trxId: e.target.value })} />
            <input className={input} placeholder="নোট" value={pay.note} onChange={(e) => setPay({ ...pay, note: e.target.value })} />
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {(
              [
                [30, 'jk-neo-blue'],
                [180, 'jk-neo-purple'],
                [365, 'jk-neo-green'],
              ] as const
            ).map(([n, tone]) => (
              <button key={n} type="button" disabled={busy} onClick={() => askExtend(n)} className={`jk-neo text-xs ${tone}`}>
                +{num(n)} দিন
              </button>
            ))}
            <span className="flex items-center gap-1.5">
              <input
                className="h-9 w-14 rounded-xl border border-border-strong bg-white px-2 text-center text-xs font-bold focus:border-primary-ink focus:outline-none"
                inputMode="numeric"
                value={days}
                onChange={(e) => setDays(e.target.value)}
                aria-label={tr("দিন")}
              />
              <button type="button" disabled={busy || !(Number(days) > 0)} onClick={() => askExtend(Number(days))} className="jk-neo jk-neo-green text-xs">
                {tr("দিন বাড়ান")}
              </button>
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="w-full min-[420px]:w-44">
              <DateInput value={date} onChange={setDate} aria-label={tr("শেষ তারিখ")} />
            </div>
            <button type="button" disabled={busy || !date} onClick={() =>
                setAsk({
                  body: { action: 'set_date', expiresAt: date, plan: 'custom' },
                  done: 'তারিখ ঠিক করা হয়েছে।',
                  title: tr('মেয়াদের তারিখ বদলাবেন?'),
                  text: `${who}-এর মেয়াদ ${fd(date)} পর্যন্ত করা হবে।`,
                })
              } className="jk-neo jk-neo-amber text-xs">
              {tr("এই তারিখ পর্যন্ত")}
            </button>
            <button type="button" disabled={busy} onClick={() =>
                setAsk({ body: { action: 'expire' }, done: 'মেয়াদ শেষ করা হয়েছে।', title: tr('মেয়াদ এখনই শেষ করবেন?'), text: `${who}-এর সাবস্ক্রিপশন এখনই বন্ধ হবে।`, danger: true })
              } className="jk-neo jk-neo-red text-xs sm:ml-auto">
              {tr("এখনই মেয়াদ শেষ")}
            </button>
          </div>
          {msg && <p className="rounded-xl bg-surface-muted p-2.5 text-xs font-semibold">{msg}</p>}
          <p className="text-xs leading-relaxed text-ink-muted">{tr("দিন বাড়ালে বাকি থাকা দিনের পরে যোগ হয়। প্রতিটা বদল নিচের ইতিহাসে থাকে।")} {tr("টাকা, TrxID আর নোট ঐচ্ছিক — শুধু রেকর্ড রাখার জন্য (যেমন কেউ সরাসরি টাকা দিল, বা প্রচারের জন্য ফ্রি দিন)।")}</p>
        </section>
      </div>

      <section className="overflow-hidden rounded-2xl bg-white shadow-card">
        <h2 className="border-b border-border px-4 py-3 text-sm font-bold">{tr("সাবস্ক্রিপশনের ইতিহাস")}</h2>
        {d.history.length === 0 ? (
          <p className="px-4 py-6 text-center text-xs text-ink-muted">{tr("এখনও কোনো বদল নেই।")}</p>
        ) : (
          <>
            <ul className="divide-y divide-border text-xs md:hidden">
              {d.history.map((h) => (
                <li key={h._id} className="space-y-1 px-4 py-3">
                  <div className="flex items-start justify-between gap-2">
                    <span className="font-bold text-ink">
                      {tr(ACTION[h.action])}
                      {h.days ? ` (+${num(h.days)} দিন)` : ''}
                    </span>
                    <span className="shrink-0 text-ink-muted">{fd(h.createdAt)}</span>
                  </div>
                  <p className="text-ink">
                    {fd(h.before)} → <b>{fd(h.after)}</b>
                  </p>
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-ink-muted">
                    <span>
                      {h.amount ? `৳ ${num(h.amount)}` : '—'} {h.method}
                    </span>
                    {(h.trxId || h.note) && (
                      <span className="break-all">
                        {h.trxId && <span className="font-mono">{h.trxId}</span>} {h.note}
                      </span>
                    )}
                    {h.by && <span className="break-all">{h.by}</span>}
                  </div>
                </li>
              ))}
            </ul>
            <div className="hidden overflow-x-auto md:block">
              <table className={TABLE}>
                <thead>
                  <tr>
                    <th className={TH}>{tr("তারিখ")}</th>
                    <th className={TH}>{tr("কাজ")}</th>
                    <th className={TH}>{tr("আগে → পরে")}</th>
                    <th className={TH}>{tr("টাকা · মাধ্যম")}</th>
                    <th className={TH}>{tr("TrxID · নোট")}</th>
                    <th className={TH}>{tr("কে করেছে")}</th>
                  </tr>
                </thead>
                <tbody>
                  {d.history.map((h) => (
                    <tr key={h._id}>
                      <td className={`${TD} text-xs`}>{fd(h.createdAt)}</td>
                      <td className={`${TD} text-xs`}>
                        {tr(ACTION[h.action])}
                        {h.days ? ` (+${num(h.days)} দিন)` : ''}
                      </td>
                      <td className={`${TD} text-xs`}>
                        {fd(h.before)} → <b>{fd(h.after)}</b>
                      </td>
                      <td className={`${TD} text-xs`}>
                        {h.amount ? `৳ ${num(h.amount)}` : '—'} {h.method}
                      </td>
                      <td className={`${TD} text-xs`}>
                        <span className="font-mono">{h.trxId}</span> {h.note}
                      </td>
                      <td className={`${TD} text-xs text-ink-muted`}>{h.by}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </section>

      <EarlierCopiesAdmin accountId={accountId} />

      <section className="overflow-hidden rounded-2xl bg-white shadow-card">
        <h2 className="border-b border-border px-4 py-3 text-sm font-bold">এই ইউজারের রেফারেলে এসেছে ({num(d.referred.length)})</h2>
        <UsersTable users={d.referred} empty="এখনও কেউ না।" />
      </section>
      <ConfirmDialog
        open={ask !== null}
        title={ask?.title ?? ''}
        description={ask?.text ?? ''}
        confirmLabel={tr('হ্যাঁ, নিশ্চিত')}
        cancelLabel={tr('না')}
        tone={ask?.danger ? 'danger' : 'primary'}
        isSubmitting={busy}
        onCancel={() => setAsk(null)}
        onConfirm={async () => {
          if (!ask) return;
          await change(ask.body, ask.done);
          setAsk(null);
        }}
      />
    </div>
  );
}
