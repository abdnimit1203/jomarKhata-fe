'use client';

/**
 * /admin/users/[accountId]: one user. On top: who it is, call / WhatsApp / email, four numbers. Below:
 * phones show one part at a time (তথ্য · মেয়াদ · হিসাব · রেফারেল), wide screens show all. Subscription (extend +30/+180/+365 or custom, set an end
 * date, expire now — every change logged), block / unblock, who referred them, who they referred,
 * and the subscription history.
 */
import Link from 'next/link';
import React, { useCallback, useEffect, useState } from 'react';
import { BookOpen, CalendarClock, CalendarDays, CalendarX2, CirclePlus, CloudUpload, Copy, Gift, type LucideIcon, Mail, MessageCircle, History, Lock, LockOpen, NotebookPen, Phone, Smartphone, Undo2, UserPlus, UserRound, Wallet } from 'lucide-react';
import { useAgo, useFmtDate, useNum, useTr } from './i18n';
import { DateInput } from '@/components/ui/DateInput';
import { SimpleSelect } from '@/components/ui/select';
import { adminFetch, adminPeek } from './adminApi';
import { type AdminUserRow, deviceLabel, LoginBadge, UsersTable } from './AdminDashboard';
import { SegmentedControl } from '@/components/ui/segmented';
import { toWhatsAppNumber } from '@/lib/dues';
import { Pill, TABLE, TD, TH, AdminSkeleton, graceState, subPillStatus } from './AdminShell';
import { SectionHead, TONES, type Tone, userTone, ZEBRA } from './tones';
import { DeleteUser } from './DeleteUser';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';

interface LogRow {
  _id: string;
  action: 'extend' | 'set_date' | 'expire' | 'revoke';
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
const COPY_TONE: Record<string, Tone> = { day: 'purple', reset: 'orange', admin: 'sky' };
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
  const time = (iso: string) => `${fd(iso)} ${new Date(iso).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })}`;
  return (
    <section className="overflow-hidden rounded-2xl bg-white shadow-card">
      <SectionHead tone="purple" icon={BookOpen} title={tr('আগের হিসাব')} hint={tr('ভুল হলে পুরোনো কপি ফেরত দিন')} />
      {msg && <p className="px-4 pt-3 text-sm font-semibold">{msg}</p>}
      {!copies ? null : copies.length === 0 ? (
        <p className="px-4 py-6 text-center text-sm text-ink-muted">{tr('এখনও কোনো আগের হিসাব নেই।')}</p>
      ) : (
        <>
          <ul className="divide-y divide-border text-xs md:hidden">
            {copies.map((c) => (
              <li key={c.id} className={`flex items-center justify-between gap-3 border-l-4 px-4 py-3 ${ZEBRA} ${TONES[COPY_TONE[c.reason] ?? 'slate'].stripe}`}>
                <div className="min-w-0 space-y-0.5">
                  <p className="font-semibold text-ink">{tr(COPY_REASON[c.reason] ?? c.reason)}</p>
                  <p className="text-ink-muted">
                    {time(c.savedAt)} · {num(c.entries)}
                    {c.pieces ? ` (+${num(c.pieces)})` : ''} {tr('এন্ট্রি')}
                  </p>
                </div>
                <button type="button" onClick={() => setAsk(c)} className="jk-neo jk-neo-purple shrink-0 text-xs">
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
                  <tr key={c.id} className={ZEBRA}>
                    <td className={`${TD} border-l-4 text-xs font-semibold ${TONES[COPY_TONE[c.reason] ?? 'slate'].stripe}`}>{time(c.savedAt)}</td>
                    <td className={`${TD} text-xs`}>{tr(COPY_REASON[c.reason] ?? c.reason)}</td>
                    <td className={`${TD} text-xs`}>
                      {num(c.entries)}
                      {c.pieces ? ` (+${num(c.pieces)})` : ''}
                    </td>
                    <td className={`${TD} text-right`}>
                      <button type="button" onClick={() => setAsk(c)} className="jk-neo jk-neo-purple text-xs">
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

const ACTION: Record<string, string> = { extend: 'মেয়াদ বাড়ানো', set_date: 'তারিখ ঠিক করা', expire: 'মেয়াদ শেষ করা', revoke: 'পেমেন্ট ফেরত' };
const ACTION_LOOK: Record<string, { tone: Tone; icon: LucideIcon }> = {
  extend: { tone: 'green', icon: CirclePlus },
  set_date: { tone: 'sky', icon: CalendarDays },
  expire: { tone: 'red', icon: CalendarX2 },
  revoke: { tone: 'orange', icon: Undo2 },
};
// 16px on phones: a smaller one makes iPhone zoom into the field
const input = 'h-11 min-w-0 w-full rounded-xl border border-border-strong bg-white px-3 text-base focus:border-primary-ink focus:outline-none sm:text-sm';
const BOX = 'min-w-0 overflow-hidden rounded-2xl bg-white shadow-card';
const BODY = 'p-4 sm:p-5';

/** One fact: label left, value right; long values wrap instead of pushing the page wide. */
function Fact({ label, icon: Icon, tone = 'slate', children }: { label: string; icon: LucideIcon; tone?: Tone; children: React.ReactNode }) {
  return (
    <div className={`flex items-start justify-between gap-4 px-4 py-2.5 sm:px-5 ${ZEBRA}`}>
      <dt className="flex max-w-[45%] shrink-0 items-center gap-2 text-xs leading-5 text-ink-muted">
        <Icon className={`h-4 w-4 shrink-0 ${TONES[tone].fg}`} /> {label}
      </dt>
      <dd className="min-w-0 text-right text-sm font-semibold break-words text-ink">{children}</dd>
    </div>
  );
}

function StatTile({ label, value, note, box, tone, icon: Icon }: { label: string; value: string; note: string; box: string; tone: string; icon: LucideIcon }) {
  return (
    <div className={`min-w-0 rounded-2xl p-3.5 shadow-card sm:p-4 ${box}`}>
      <p className={`flex items-center gap-1.5 text-xs font-bold ${tone}`}>
        <Icon className="h-4 w-4 shrink-0" /> <span className="truncate">{label}</span>
      </p>
      <p className={`mt-1.5 text-lg leading-tight font-extrabold break-words sm:text-2xl ${tone}`}>{value}</p>
      <p className="mt-0.5 text-xs break-words text-ink-muted">{note}</p>
    </div>
  );
}

/** The owner's private note. An older server doesn't send `adminNote`: then nothing shows. */
function AdminNote({ accountId, saved }: { accountId: string; saved: string }) {
  const tr = useTr();
  const [note, setNote] = useState(saved);
  const [kept, setKept] = useState(saved);
  const [state, setState] = useState<'idle' | 'busy' | 'failed'>('idle');
  const save = async () => {
    setState('busy');
    try {
      const r = await adminFetch<{ adminNote: string }>(`/admin/users/${encodeURIComponent(accountId)}/note`, { method: 'POST', body: { note } });
      setNote(r.adminNote);
      setKept(r.adminNote);
      setState('idle');
    } catch {
      setState('failed');
    }
  };
  return (
    <section className={BOX}>
      <SectionHead tone="gold" icon={NotebookPen} title={tr('আমার নোট')} hint={tr('শুধু অ্যাডমিন দেখে। ইউজার কখনো দেখবে না।')} />
      <div className={BODY}>
      <textarea
        value={note}
        onChange={(e) => setNote(e.target.value)}
        maxLength={1000}
        rows={3}
        aria-label={tr('আমার নোট')}
        placeholder={tr('যেমন: ফোনে কথা হয়েছে, আগামী মাসে টাকা দেবেন')}
        className="w-full rounded-xl border border-border-strong bg-white p-3 text-base focus:border-primary-ink focus:outline-none sm:text-sm"
      />
      {note.trim() !== kept && (
        <button type="button" disabled={state === 'busy'} onClick={() => void save()} className="jk-neo jk-neo-blue mt-2 h-10 text-sm">
          {tr('নোট রাখুন')}
        </button>
      )}
      {state === 'failed' && <p className="mt-2 text-xs font-semibold text-danger">{tr('নোট রাখা যায়নি। আবার চাপুন।')}</p>}
      </div>
    </section>
  );
}

type Tab = 'info' | 'plan' | 'khata' | 'referral';
const TABS: { id: Tab; label: string; icon: LucideIcon; tone: Tone }[] = [
  { id: 'info', label: 'তথ্য', icon: UserRound, tone: 'sky' },
  { id: 'plan', label: 'মেয়াদ', icon: CalendarClock, tone: 'green' },
  { id: 'khata', label: 'হিসাব', icon: BookOpen, tone: 'purple' },
  { id: 'referral', label: 'রেফারেল', icon: Gift, tone: 'teal' },
];

interface Ask {
  run: () => Promise<void>;
  title: string;
  text: string;
  danger?: boolean;
}

export function AdminUserDetail({ accountId }: { accountId: string }) {
  const tr = useTr();
  const fd = useFmtDate();
  const num = useNum();
  const ago = useAgo();
  const base = `/admin/users/${encodeURIComponent(accountId)}`;
  const [d, setD] = useState<Detail | null>(() => adminPeek<Detail>(base));
  const [err, setErr] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [days, setDays] = useState('');
  const [date, setDate] = useState('');
  const [pay, setPay] = useState({ amount: '', method: 'bkash', trxId: '', note: '' });
  // phones: one part at a time; wide screens show everything
  const [tab, setTab] = useState<Tab>('info');
  // every change asks first (owner: "এক ক্লিকে ঠাস করে শুরু হয়ে যায় — আগে জিজ্ঞেস করবে")
  const [ask, setAsk] = useState<Ask | null>(null);

  const load = useCallback(() => {
    adminFetch<Detail>(base)
      .then(setD)
      .catch((e: unknown) => setErr(e instanceof Error ? e.message : 'লোড করা যায়নি।'));
  }, [base]);
  useEffect(load, [load]);
  useEffect(() => {
    if (!msg) return;
    const t = window.setTimeout(() => setMsg(null), 6000);
    return () => window.clearTimeout(t);
  }, [msg]);

  if (err) return <p className="rounded-xl bg-danger-soft p-3 text-sm font-semibold text-danger">{err}</p>;
  if (!d) return <AdminSkeleton />;
  const u = d.user;
  const name = u.shopName || u.ownerName || u.displayName || u.email;
  const wa = u.phone ? toWhatsAppNumber(u.phone) : null;
  const grace = graceState(u.subscription);
  const payments = d.history.filter((h) => h.amount);
  const paid = payments.reduce((sum, h) => sum + (h.action === 'revoke' ? -Math.abs(h.amount) : h.amount), 0);

  /** Send one change, say what happened, show the new state. */
  const send = async (path: string, body: Record<string, unknown>, done: string) => {
    setBusy(true);
    try {
      await adminFetch(`${base}/${path}`, { method: 'POST', body });
      setMsg(done);
      load();
      return true;
    } catch (e) {
      setMsg(e instanceof Error ? e.message : tr('করা যায়নি।'));
      return false;
    } finally {
      setBusy(false);
    }
  };
  const change = async (body: Record<string, unknown>, done: string) => {
    const payment = { amount: Number(pay.amount) || 0, method: pay.method, trxId: pay.trxId.trim(), note: pay.note.trim() };
    if (await send('subscription', { ...body, ...payment }, done)) {
      setPay({ amount: '', method: 'bkash', trxId: '', note: '' });
      setDays('');
      setDate('');
    }
  };
  const who = `${name} (${u.accountId})`;
  const askExtend = (n: number) => {
    // runs only on a button click (not during render)
    // eslint-disable-next-line react-hooks/purity
    const from = Math.max(Date.now(), new Date(u.subscription.expiresAt).getTime());
    setAsk({
      run: () => change({ action: 'extend', days: n, plan: `${n}d` }, `${num(n)} দিন বাড়ানো হয়েছে।`),
      title: tr('সাবস্ক্রিপশন দেবেন?'),
      text: `${who}-কে ${num(n)} দিন সাবস্ক্রিপশন দেবেন? নতুন মেয়াদ হবে ${fd(new Date(from + n * 86_400_000))} পর্যন্ত।${pay.amount ? ` টাকা: ৳${num(Number(pay.amount))}` : ''}`,
    });
  };
  const askLock = () =>
    setAsk({ run: async () => void (await send('status', { status: 'blocked' }, tr('অ্যাকাউন্ট বন্ধ হয়েছে।'))), title: tr('অ্যাকাউন্ট বন্ধ করবেন?'), text: who, danger: true });
  const copyId = () => {
    void navigator.clipboard
      ?.writeText(u.accountId)
      .then(() => setMsg(tr('আইডি কপি হয়েছে')))
      .catch(() => {});
  };
  const show = (t: Tab) => (tab === t ? '' : 'hidden xl:block');

  return (
    <div className="space-y-4 sm:space-y-5">
      <Link href="/admin/users" className="inline-flex min-h-9 items-center text-sm font-bold text-primary-ink">
        {tr('← সব ইউজার')}
      </Link>

      {/* who it is, and one tap to reach them */}
      <section className={`${BOX} ${BODY} space-y-4 border-t-4 ${TONES[userTone(u)].top}`}>
        <div className="flex items-start gap-3">
          <span aria-hidden className={`grid h-12 w-12 shrink-0 place-items-center rounded-2xl text-xl font-extrabold text-white sm:h-14 sm:w-14 ${TONES[userTone(u)].solid}`}>
            {Array.from(name)[0]}
          </span>
          <div className="min-w-0 flex-1">
            <h2 className="text-lg leading-snug font-extrabold break-words sm:text-xl">{name}</h2>
            {u.ownerName && u.ownerName !== name && <p className="text-sm break-words text-ink-muted">{u.ownerName}</p>}
            <button type="button" onClick={copyId} className="mt-0.5 inline-flex min-h-8 items-center gap-1.5 font-mono text-xs font-bold text-ink-muted hover:text-ink" title={tr('আইডি কপি করুন')}>
              {u.accountId} <Copy className="h-3.5 w-3.5" />
            </button>
            <div className="mt-1 flex flex-wrap items-center gap-1.5">
              <Pill status={subPillStatus(u.subscription)} />
              {u.status === 'blocked' && <span className="rounded-full bg-danger-soft px-2 py-0.5 text-xs font-bold text-danger">{tr('বন্ধ')}</span>}
              {u.role === 'super_admin' && <span className="rounded-full bg-secondary px-2 py-0.5 text-xs font-bold text-primary-ink">{tr('অ্যাডমিন')}</span>}
              {u.referrerType === 'promoter' && <span className="rounded-full bg-tile-purple-bg px-2 py-0.5 text-xs font-bold text-tile-purple-fg">{tr('প্রচারক')}</span>}
            </div>
          </div>
        </div>
        <div className="grid grid-cols-3 gap-2 sm:flex">
          {u.phone ? (
            <a href={`tel:${u.phone}`} className="jk-neo jk-neo-blue h-11 min-w-0 px-2 text-sm sm:px-4">
              <Phone className="h-4 w-4 shrink-0" /> {tr('কল')}
            </a>
          ) : (
            <span className="grid h-11 place-items-center rounded-xl bg-canvas px-3 text-xs font-semibold text-ink-muted">{tr('নম্বর নেই')}</span>
          )}
          {wa && (
            <a href={`https://wa.me/${wa}`} target="_blank" rel="noopener noreferrer" className="jk-neo jk-neo-green h-11 min-w-0 px-2 text-sm sm:px-4">
              <MessageCircle className="hidden h-4 w-4 shrink-0 min-[400px]:block" /> WhatsApp
            </a>
          )}
          <a href={`mailto:${u.email}`} className="jk-neo jk-neo-indigo h-11 min-w-0 px-2 text-sm sm:px-4">
            <Mail className="h-4 w-4 shrink-0" /> {tr('ইমেইল')}
          </a>
        </div>
      </section>

      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        <StatTile
          icon={CalendarClock}
          label={tr('মেয়াদ')}
          value={grace.state === 'ok' ? `${num(u.subscription.daysLeft)} ${tr('দিন বাকি')}` : grace.state === 'grace' ? `${tr('গ্রেস')} · ${num(grace.days)} ${tr('দিন')}` : tr('লেখা বন্ধ')}
          note={fd(u.subscription.expiresAt)}
          box={grace.state === 'ok' ? 'bg-tile-green-bg' : grace.state === 'grace' ? 'bg-tile-gold-bg' : 'bg-tile-red-bg'}
          tone={grace.state === 'ok' ? 'text-tile-green-fg' : grace.state === 'grace' ? 'text-tile-gold-fg' : 'text-tile-red-fg'}
        />
        <StatTile icon={Smartphone} label={tr('অ্যাপ খুলেছে')} value={ago(u.lastSeenAt)} note={fd(u.lastSeenAt)} box="bg-tile-sky-bg" tone="text-tile-sky-fg" />
        <StatTile
          icon={BookOpen}
          label={tr('এন্ট্রি')}
          value={u.activity ? num(u.activity.entries) : '—'}
          note={u.activity ? `${tr('শেষ এন্ট্রি')} ${ago(u.activity.dataAt)}` : tr('অনলাইনে কপি নেই')}
          box="bg-tile-indigo-bg"
          tone="text-tile-indigo-fg"
        />
        <StatTile
          icon={Wallet}
          label={tr('মোট দিয়েছেন')}
          value={`৳${num(paid)}`}
          note={payments.length ? `${tr('শেষ')} ${fd(payments[0].createdAt)}` : tr('এখনো টাকা দেননি')}
          box="bg-tile-gold-bg"
          tone="text-tile-gold-fg"
        />
      </div>

      <div role="tablist" aria-label={tr('ইউজারের তথ্য')} className="sticky top-16 z-20 grid grid-cols-4 gap-1.5 rounded-2xl bg-white p-1.5 shadow-card xl:hidden">
        {TABS.map(({ id, label, icon: Icon, tone }) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={tab === id}
            onClick={() => setTab(id)}
            className={`flex min-h-12 flex-col items-center justify-center gap-0.5 rounded-xl text-xs font-bold transition-colors ${tab === id ? `text-ink ring-2 ${TONES[tone].bg} ${TONES[tone].ring}` : 'text-ink-muted active:bg-canvas'}`}
          >
            <span className={`grid h-6 w-6 place-items-center rounded-lg ${tab === id ? `text-white ${TONES[tone].solid}` : TONES[tone].fg}`}>
              <Icon className="h-4 w-4" />
            </span>
            {tr(label)}
          </button>
        ))}
      </div>

      <div className="grid items-start gap-4 sm:gap-5 xl:grid-cols-2">
        <div className={`min-w-0 space-y-4 sm:space-y-5 ${show('info')}`}>
          <section className={BOX}>
            <SectionHead tone="sky" icon={UserRound} title={tr('পরিচয় ও ব্যবহার')} />
            <dl>
              <Fact icon={Mail} tone="indigo" label={tr('ইমেইল')}>
                <span className="break-all">{u.email}</span> <LoginBadge provider={u.signInProvider} />
              </Fact>
              <Fact icon={UserRound} tone="sky" label={tr('মালিক')}>{u.ownerName || '—'}</Fact>
              <Fact icon={Phone} tone="green" label={tr('ফোন')}>{u.phone || '—'}</Fact>
              <Fact icon={CalendarDays} tone="purple" label={tr('যোগ দিয়েছেন')}>{fd(u.createdAt)}</Fact>
              <Fact icon={CloudUpload} tone="teal" label={tr('অনলাইনে রেখেছে')}>
                {u.activity?.savedAt ? `${ago(u.activity.savedAt)} · ${fd(u.activity.savedAt)}` : '—'}
                {u.activity?.appVersion ? <span className="block text-xs font-normal text-ink-muted">v{u.activity.appVersion}</span> : null}
              </Fact>
              <Fact icon={Smartphone} tone="orange" label={tr('ডিভাইস')}>
                {u.devices && u.devices.length > 0 ? (
                  <ul className="space-y-2">
                    {u.devices.map((dv) => (
                      <li key={`${deviceLabel(dv)}|${dv.installed}`}>
                        <span className="block">{deviceLabel(dv)}</span>
                        <span className="text-xs font-normal text-ink-muted">
                          <b className={dv.installed ? 'text-success' : 'text-ink-muted'}>{dv.installed ? tr('অ্যাপ') : tr('ব্রাউজার')}</b> · {ago(dv.lastSeenAt)}
                        </span>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <span className="font-normal text-ink-muted">{tr('এখনো জানা নেই')}</span>
                )}
              </Fact>
            </dl>
          </section>
          {u.adminNote !== undefined && <AdminNote accountId={accountId} saved={u.adminNote} />}
          {u.role !== 'super_admin' && (
            <section className={`flex items-center gap-3 rounded-2xl border-l-4 bg-white p-4 shadow-card ${TONES[u.status === 'blocked' ? 'slate' : 'red'].stripe}`}>
              {u.status === 'blocked' ? <Lock className="h-5 w-5 shrink-0 text-tile-slate-fg" /> : <LockOpen className="h-5 w-5 shrink-0 text-success" />}
              <div className="min-w-0 flex-1">
                <h2 className="text-sm font-bold">{u.status === 'blocked' ? tr('অ্যাকাউন্ট বন্ধ আছে') : tr('অ্যাকাউন্ট চালু আছে')}</h2>
                <p className="text-xs text-ink-muted">{tr('লক করলে নতুন কিছু লিখতে পারবে না, আগের হিসাব দেখতে পারবে।')}</p>
              </div>
              {u.status === 'blocked' ? (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => setAsk({ run: async () => void (await send('status', { status: 'active' }, tr('অ্যাকাউন্ট চালু হয়েছে।'))), title: tr('অ্যাকাউন্ট চালু করবেন?'), text: who })}
                  className="jk-neo jk-neo-green h-10 shrink-0 text-sm"
                >
                  {tr('চালু করুন')}
                </button>
              ) : (
                <button
                  type="button"
                  disabled={busy}
                  onClick={askLock}
                  className="jk-neo jk-neo-amber h-10 shrink-0 text-sm"
                >
                  <Lock className="h-4 w-4" /> {tr('লক করুন')}
                </button>
              )}
            </section>
          )}
          {u.role !== 'super_admin' && (
            <section className="flex items-center gap-3 rounded-2xl border border-danger/40 bg-danger-soft p-4">
              <div className="min-w-0 flex-1">
                <h2 className="text-sm font-bold text-danger">{tr('ইউজার একদম মুছে ফেলা')}</h2>
                <p className="text-xs text-ink">{tr('লগইন, খাতা, পেমেন্ট সব যাবে। আর ফেরানো যাবে না।')}</p>
              </div>
              <DeleteUser user={u} name={name} paid={paid} onLock={askLock} />
            </section>
          )}
        </div>

        <div className={`min-w-0 space-y-4 sm:space-y-5 ${show('plan')}`}>
          <section className={BOX}>
            <SectionHead tone="green" icon={CalendarClock} title={tr('মেয়াদ বাড়ান')} hint={tr('বাকি থাকা দিনের পরে যোগ হয়।')} />
            <div className={`${BODY} space-y-4`}>
            <div className="grid grid-cols-3 gap-2">
              {(
                [
                  [30, 'jk-neo-blue'],
                  [180, 'jk-neo-purple'],
                  [365, 'jk-neo-green'],
                ] as const
              ).map(([n, tone]) => (
                <button key={n} type="button" disabled={busy} onClick={() => askExtend(n)} className={`jk-neo h-12 justify-center text-sm ${tone}`}>
                  +{num(n)} {tr('দিন')}
                </button>
              ))}
            </div>
            <div className="grid grid-cols-[1fr_auto] gap-2">
              <input className={input} inputMode="numeric" placeholder={tr('অন্য সংখ্যা, যেমন 45')} value={days} onChange={(e) => setDays(e.target.value)} aria-label={tr('দিন')} />
              <button type="button" disabled={busy || !(Number.isInteger(Number(days)) && Number(days) > 0)} onClick={() => askExtend(Number(days))} className="jk-neo jk-neo-green h-11 text-sm">
                {tr('দিন বাড়ান')}
              </button>
            </div>

            <fieldset className="space-y-2 rounded-xl bg-tile-gold-bg/60 p-3">
              <legend className="float-left mb-2 w-full text-xs font-bold text-ink">{tr('টাকা পেলে লিখে রাখুন (ঐচ্ছিক)')}</legend>
              <div className="clear-both grid grid-cols-2 gap-2">
                <input className={input} placeholder={tr('টাকা')} aria-label={tr('টাকা')} inputMode="decimal" value={pay.amount} onChange={(e) => setPay({ ...pay, amount: e.target.value })} />
                <SimpleSelect
                  aria-label={tr('মাধ্যম')}
                  size="sm"
                  className="min-h-11"
                  value={pay.method}
                  onValueChange={(v) => setPay({ ...pay, method: v })}
                  options={[
                    { value: 'bkash', label: tr('বিকাশ') },
                    { value: 'nagad', label: tr('নগদ') },
                    { value: 'bank', label: tr('ব্যাংক') },
                    { value: 'cash', label: tr('ক্যাশ') },
                    { value: 'free', label: tr('ফ্রি') },
                  ]}
                />
                <input className={input} placeholder="TrxID" aria-label="TrxID" value={pay.trxId} onChange={(e) => setPay({ ...pay, trxId: e.target.value })} />
                <input className={input} placeholder={tr('নোট')} aria-label={tr('নোট')} value={pay.note} onChange={(e) => setPay({ ...pay, note: e.target.value })} />
              </div>
              <p className="text-xs text-ink-muted">{tr('এরপর উপরের দিনের বাটন চাপুন, দুটো একসাথে জমা হবে।')}</p>
            </fieldset>

            <div className="space-y-2 border-t border-border pt-4">
              <p className="text-xs font-bold text-ink">{tr('নির্দিষ্ট তারিখ বা এখনই শেষ')}</p>
              <div className="grid gap-2 sm:grid-cols-[1fr_auto]">
                <DateInput value={date} onChange={setDate} aria-label={tr('শেষ তারিখ')} />
                <button
                  type="button"
                  disabled={busy || !date}
                  onClick={() =>
                    setAsk({
                      run: () => change({ action: 'set_date', expiresAt: date, plan: 'custom' }, tr('তারিখ ঠিক করা হয়েছে।')),
                      title: tr('মেয়াদের তারিখ বদলাবেন?'),
                      text: `${who}-এর মেয়াদ ${fd(date)} পর্যন্ত করা হবে।`,
                    })
                  }
                  className="jk-neo jk-neo-amber h-12 justify-center text-sm"
                >
                  {tr('এই তারিখ পর্যন্ত')}
                </button>
              </div>
              <button
                type="button"
                disabled={busy}
                onClick={() =>
                  setAsk({ run: () => change({ action: 'expire' }, tr('মেয়াদ শেষ করা হয়েছে।')), title: tr('মেয়াদ এখনই শেষ করবেন?'), text: `${who}-এর সাবস্ক্রিপশন এখনই বন্ধ হবে।`, danger: true })
                }
                className="min-h-10 text-sm font-bold text-danger hover:underline"
              >
                {tr('এখনই মেয়াদ শেষ করুন')}
              </button>
            </div>
            </div>
          </section>

          <section className="overflow-hidden rounded-2xl bg-white shadow-card">
            <SectionHead tone="indigo" icon={History} title={tr('মেয়াদ ও টাকার ইতিহাস')} />
            {d.history.length === 0 ? (
              <p className="px-4 py-6 text-center text-sm text-ink-muted">{tr('এখনও কোনো বদল নেই।')}</p>
            ) : (
              <ol className="divide-y divide-border">
                {d.history.map((h) => {
                  const look = ACTION_LOOK[h.action] ?? { tone: 'slate' as const, icon: History };
                  return (
                  <li key={h._id} className={`flex gap-3 px-4 py-3 text-xs ${ZEBRA}`}>
                    <span className={`grid h-9 w-9 shrink-0 place-items-center rounded-full ${TONES[look.tone].bg} ${TONES[look.tone].fg}`}>
                      <look.icon className="h-4 w-4" />
                    </span>
                    <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex items-start justify-between gap-3">
                      <b className="text-sm text-ink">
                        {tr(ACTION[h.action] ?? h.action)}
                        {h.days ? ` · ${num(h.days)} ${tr('দিন')}` : ''}
                      </b>
                      {h.amount ? (
                        <b className={`shrink-0 text-sm ${h.action === 'revoke' ? 'text-danger' : 'text-tile-green-fg'}`}>
                          {h.action === 'revoke' ? '−' : ''}৳{num(Math.abs(h.amount))}
                        </b>
                      ) : null}
                    </div>
                    <p className="text-ink">
                      {fd(h.before)} → <b>{fd(h.after)}</b>
                    </p>
                    <p className="break-words text-ink-muted">{[fd(h.createdAt), h.amount ? h.method : '', h.trxId, h.note, h.by].filter(Boolean).join(' · ')}</p>
                    </div>
                  </li>
                  );
                })}
              </ol>
            )}
          </section>
        </div>
      </div>

      <div className={show('khata')}>
        <EarlierCopiesAdmin accountId={accountId} />
      </div>

      <div className={`space-y-4 sm:space-y-5 ${show('referral')}`}>
        <section className={BOX}>
          <SectionHead tone="teal" icon={Gift} title={tr('রেফারেল')} />
          <dl>
            <Fact icon={Gift} tone="teal" label={tr('রেফারেল কোড')}>
              <span className="font-mono">{u.referralCode}</span>
            </Fact>
            <Fact icon={UserPlus} tone="indigo" label={tr('যাকে দিয়ে এসেছে')}>
              {d.referredBy ? (
                <Link href={`/admin/users/${d.referredBy.accountId}`} className="text-primary-ink hover:underline">
                  {d.referredBy.accountId} ({d.referredBy.referralCode})
                </Link>
              ) : (
                '—'
              )}
            </Fact>
          </dl>
          <div className="border-t border-border px-4 py-3 sm:px-5">
          <p className="mb-1 text-xs text-ink-muted">{tr('রেফারেলের ধরন')}</p>
          <SegmentedControl
            aria-label={tr('রেফারেলের ধরন')}
            size="sm"
            className="flex-wrap"
            value={u.referrerType === 'promoter' ? 'promoter' : 'regular'}
            onValueChange={(v) => void send('referrer-type', { referrerType: v }, tr('রেফারেলের ধরন বদলানো হয়েছে।'))}
            options={[
              { value: 'regular', label: tr('সাধারণ (ফ্রি মাস)') },
              { value: 'promoter', label: tr('প্রচারক (কমিশন)') },
            ]}
          />
          </div>
        </section>
        <section className="overflow-hidden rounded-2xl bg-white shadow-card">
          <SectionHead tone="indigo" icon={UserPlus} title={`${tr('এই ইউজারের রেফারেলে এসেছে')} (${num(d.referred.length)})`} />
          <UsersTable users={d.referred} empty={tr('এখনও কেউ না।')} />
        </section>
      </div>

      {/* above the phone's bottom menu, whichever part is open */}
      {msg && (
        <p role="status" className="fixed inset-x-4 bottom-32 z-40 mx-auto max-w-md rounded-xl bg-ink px-4 py-3 text-center text-sm font-semibold text-white shadow-lg lg:bottom-6">
          {msg}
        </p>
      )}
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
          await ask.run();
          setAsk(null);
        }}
      />
    </div>
  );
}
