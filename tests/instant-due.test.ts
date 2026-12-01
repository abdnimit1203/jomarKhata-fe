/**
 * ইনস্ট্যান্ট বাকি (owner, 2026-12-01): small nameless dues on one built-in customer.
 * Must count in বিক্রি / নতুন বাকি দেওয়া / বাকি আদায় and keep every ledger invariant.
 */
import { describe, expect, it } from 'vitest';
import { INSTANT_PARTY_ID, listableParties } from '@/lib/instantDue';
import { buildDailyRows } from '@/lib/dailyReport';
import { bootEmptyShop } from './helpers/app';
import { assertLedgerInvariants } from './helpers/invariants';

describe('ইনস্ট্যান্ট বাকি', () => {
  it('adds up small dues and collections without any name', async () => {
    const app = await bootEmptyShop();
    const before = await app.service.loadAllData();
    const cash0 = app.calc.computeCurrentBalances(before.businessProfile, before.parties, before.moneyMovements, before.products).cashInHand;

    await app.service.recordInstantDue({ kind: 'gave', amount: 20 });
    await app.service.recordInstantDue({ kind: 'gave', amount: 30, note: 'রহিমের ছেলে' });
    await app.service.recordInstantDue({ kind: 'gave', amount: 50 });
    await app.service.recordInstantDue({ kind: 'got', amount: 40 });

    const data = await app.service.loadAllData();
    const party = data.parties.find((p) => p.id === INSTANT_PARTY_ID)!;
    expect(party.balance).toBe(60); // 20 + 30 + 50 − 40
    expect(data.parties.filter((p) => p.id === INSTANT_PARTY_ID)).toHaveLength(1); // created once
    expect(listableParties(data.parties).some((p) => p.id === INSTANT_PARTY_ID)).toBe(false); // hidden

    const cash1 = app.calc.computeCurrentBalances(data.businessProfile, data.parties, data.moneyMovements, data.products).cashInHand;
    expect(cash1 - cash0).toBe(40); // only the collection is real cash

    const now = new Date();
    const start = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const end = new Date(start.getTime() + 86_399_999);
    const [today] = buildDailyRows(data, { start, end });
    expect(today.sales).toBe(100);
    expect(today.dueGiven).toBe(100);
    expect(today.collected).toBe(40);

    await assertLedgerInvariants(app);
  });

  it('cannot be edited or deleted', async () => {
    const app = await bootEmptyShop();
    await app.service.ensureInstantParty();
    await expect(app.service.deleteParty(INSTANT_PARTY_ID)).rejects.toThrow();
    await expect(app.service.updateParty(INSTANT_PARTY_ID, { name: 'x', phone: '01711111111' })).rejects.toThrow();
  });

  it('rejects zero or empty amounts', async () => {
    const app = await bootEmptyShop();
    await expect(app.service.recordInstantDue({ kind: 'gave', amount: 0 })).rejects.toThrow();
  });
});
