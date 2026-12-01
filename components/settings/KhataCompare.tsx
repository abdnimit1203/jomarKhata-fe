'use client';

/**
 * This phone's khata and the other copy (online / backup file), side by side, so nobody replaces a
 * newer khata with an older one by mistake (owner, 2026-12-01).
 */
import React from 'react';
import { Smartphone, Cloud, TriangleAlert } from 'lucide-react';
import { formatBanglaDateTime, formatBanglaNumber } from '@/lib/format';
import type { KhataStats } from '@/lib/khataStats';

export function isPhoneNewer(phone: KhataStats, other: { dataAt?: string | null }): boolean {
  if (!phone.dataAt) return false;
  if (!other.dataAt) return phone.entries > 0;
  return Date.parse(phone.dataAt) > Date.parse(other.dataAt) + 1000;
}

function Row({ icon, label, stats }: { icon: React.ReactNode; label: string; stats: { entries?: number; dataAt?: string | null } }) {
  return (
    <div className="flex items-center gap-2.5 rounded-xl bg-white p-2.5">
      {icon}
      <span className="min-w-0 flex-1 text-sm">
        <span className="block font-bold text-ink">{label}</span>
        <span className="text-ink-muted">
          {stats.dataAt ? `শেষ লেখা: ${formatBanglaDateTime(stats.dataAt)}` : 'তারিখ জানা নেই'}
          {typeof stats.entries === 'number' ? ` · ${formatBanglaNumber(stats.entries)}টা এন্ট্রি` : ''}
        </span>
      </span>
    </div>
  );
}

export function KhataCompare({
  phone,
  other,
  otherLabel,
  warning,
}: {
  phone: KhataStats;
  other: { entries?: number; dataAt?: string | null };
  otherLabel: string;
  /** Shown in red when this phone's khata is newer than the other copy. */
  warning: string;
}) {
  const newer = isPhoneNewer(phone, other);
  return (
    <div className="space-y-2">
      <Row icon={<Smartphone className="h-5 w-5 shrink-0 text-primary-ink" />} label="এই ফোনে" stats={phone} />
      <Row icon={<Cloud className="h-5 w-5 shrink-0 text-success" />} label={otherLabel} stats={other} />
      {newer && (
        <p className="flex items-start gap-2 rounded-xl bg-danger-soft p-3 text-sm font-semibold text-danger">
          <TriangleAlert className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{warning}</span>
        </p>
      )}
    </div>
  );
}
