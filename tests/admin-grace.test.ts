import { describe, expect, it } from 'vitest';
import { graceState, subPillStatus } from '@/components/admin/AdminShell';

const DAY = 86_400_000;
const now = Date.parse('2026-12-06T12:00:00Z');
const sub = (status: string, endOffsetDays: number) => ({ status, expiresAt: new Date(now + endOffsetDays * DAY).toISOString() });

describe('admin: grace after the end date (owner 06/12/2026)', () => {
  it('before the end date: ok', () => {
    expect(graceState(sub('trial', 3), now)).toEqual({ state: 'ok', days: 0 });
  });
  it('ended 5 days ago: grace, 2 days of writing left', () => {
    expect(graceState(sub('expired', -5), now)).toEqual({ state: 'grace', days: 2 });
    expect(subPillStatus(sub('expired', -5), now)).toBe('grace');
  });
  it('a stored "trial" past its date counts as ended too', () => {
    expect(graceState(sub('trial', -1), now).state).toBe('grace');
  });
  it('ended 7+ days ago: locked (read-only)', () => {
    expect(graceState(sub('expired', -7), now)).toEqual({ state: 'locked', days: 0 });
    expect(graceState(sub('expired', -30), now).state).toBe('locked');
  });
});
