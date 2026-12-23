'use client';

/**
 * Delete a user for good (owner, 23/12/2026): two steps. First what will be lost, with "lock instead"
 * as the easy way out; then the last four digits of the ID typed by hand. The server checks the full ID
 * again and never deletes a super admin.
 */
import { useRouter } from 'next/navigation';
import React, { useState } from 'react';
import { ShieldAlert, Trash2 } from 'lucide-react';
import { Presence } from '@/components/ui/Presence';
import type { AdminUserRow } from './AdminDashboard';
import { adminFetch } from './adminApi';
import { useNum, useTr } from './i18n';

const latin = (s: string) => s.replace(/[০-৯]/g, (c) => String('০১২৩৪৫৬৭৮৯'.indexOf(c))).replace(/\D/g, '');

export function DeleteUser({ user, name, paid, onLock }: { user: AdminUserRow; name: string; paid: number; onLock?: () => void }) {
  const tr = useTr();
  const num = useNum();
  const router = useRouter();
  const [step, setStep] = useState<0 | 1 | 2>(0);
  const [typed, setTyped] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const code = user.accountId.slice(-4);
  const close = () => {
    if (busy) return;
    setStep(0);
    setTyped('');
    setErr(null);
  };
  const remove = async () => {
    setBusy(true);
    setErr(null);
    try {
      await adminFetch(`/admin/users/${encodeURIComponent(user.accountId)}`, { method: 'DELETE', body: { confirm: user.accountId } });
      router.replace('/admin/users');
    } catch (e) {
      setErr(e instanceof Error ? e.message : tr('মোছা যায়নি।'));
      setBusy(false);
    }
  };
  const lost = [
    tr('লগইন (Firebase)। এই অ্যাকাউন্টে আর ঢোকা যাবে না।'),
    user.activity ? `${tr('অনলাইনের খাতা')}: ${num(user.activity.entries)} ${tr('এন্ট্রি, আর সব আগের কপি')}` : tr('অনলাইনের খাতা ও সব আগের কপি'),
    paid ? `${tr('পেমেন্টের রেকর্ড')}: ৳${num(paid)}। ${tr('আপনার আয়ের হিসাব থেকেও এটা কমে যাবে।')}` : tr('পেমেন্ট ও মেয়াদের রেকর্ড'),
    tr('রিপোর্ট, ছবি, ফোন নম্বর ও আপনার নোট'),
  ];
  return (
    <>
      <button type="button" onClick={() => setStep(1)} className="jk-neo jk-neo-red h-10 shrink-0 text-sm">
        <Trash2 className="h-4 w-4" /> {tr('মুছুন')}
      </button>
      <Presence open={step > 0} className="fixed inset-0 z-[60] flex items-center justify-center p-4" role="alertdialog" aria-modal="true" aria-label={tr('ইউজার একদম মুছে ফেলা')}>
        <div onClick={close} className="jk-fade fixed inset-0 bg-ink/60 backdrop-blur-[2px]" />
        <div className="jk-pop-in relative z-10 max-h-[90dvh] w-full max-w-md overflow-y-auto rounded-3xl bg-white shadow-2xl">
          <div className="flex items-center gap-3 bg-danger px-5 py-4 text-white">
            <ShieldAlert className="h-7 w-7 shrink-0" />
            <div className="min-w-0">
              <h3 className="text-base font-extrabold">{step === 2 ? tr('শেষ ধাপ: আইডি লিখুন') : tr('একদম মুছে ফেলবেন?')}</h3>
              <p className="text-sm break-words">
                {name} · <span className="font-mono">{user.accountId}</span>
              </p>
            </div>
          </div>
          <div className="space-y-4 p-5">
            {step === 1 ? (
              <>
                <div>
                  <p className="text-sm font-bold text-ink">{tr('এগুলো চিরতরে মুছে যাবে:')}</p>
                  <ul className="mt-2 list-disc space-y-1.5 pl-5 text-sm text-ink">
                    {lost.map((l) => (
                      <li key={l}>{l}</li>
                    ))}
                  </ul>
                </div>
                <p className="rounded-xl bg-warning-soft px-3.5 py-2.5 text-sm text-warning-ink">
                  {tr('আর ফেরানো যাবে না। একই ইমেইলে সে আবার নতুন অ্যাকাউন্ট খুলতে পারবে, নতুন ট্রায়ালসহ। কাউকে আটকাতে চাইলে লক করুন।')}
                </p>
                <div className="grid gap-2 sm:grid-cols-2">
                  {onLock && user.status !== 'blocked' && (
                    <button
                      type="button"
                      onClick={() => {
                        close();
                        onLock();
                      }}
                      className="jk-neo jk-neo-amber h-12 text-sm"
                    >
                      {tr('না, শুধু লক করুন')}
                    </button>
                  )}
                  <button type="button" onClick={() => setStep(2)} className="h-12 rounded-xl border border-danger text-sm font-bold text-danger hover:bg-danger-soft">
                    {tr('বুঝেছি, পরের ধাপ')}
                  </button>
                </div>
              </>
            ) : (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!busy && latin(typed) === code) void remove();
                }}
                className="space-y-4"
              >
                <label className="block text-sm text-ink">
                  {tr('নিশ্চিত হতে আইডির শেষ ৪টা সংখ্যা লিখুন:')} <b className="font-mono text-base">{code}</b>
                  <input
                    autoFocus
                    inputMode="numeric"
                    autoComplete="off"
                    maxLength={4}
                    value={typed}
                    onChange={(e) => setTyped(e.target.value)}
                    className="mt-2 h-14 w-full rounded-xl border border-border-strong bg-white text-center font-mono text-2xl font-bold tracking-[0.4em] focus:border-danger focus:outline-none"
                  />
                </label>
                <button type="submit" disabled={busy || latin(typed) !== code} className="jk-neo jk-neo-red h-12 w-full text-sm">
                  <Trash2 className="h-4 w-4" /> {busy ? tr('মোছা হচ্ছে…') : tr('চিরতরে মুছে ফেলুন')}
                </button>
              </form>
            )}
            {err && <p className="rounded-xl bg-danger-soft p-3 text-sm font-semibold text-danger">{err}</p>}
            <button type="button" disabled={busy} onClick={close} className="h-11 w-full rounded-xl bg-surface-muted text-sm font-semibold text-ink disabled:opacity-50">
              {tr('না, থাক')}
            </button>
          </div>
        </div>
      </Presence>
    </>
  );
}
