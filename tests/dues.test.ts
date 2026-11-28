/**
 * S5: Due Book helpers and the role-aware form mapping, checked against the real service.
 */
import { describe, expect, it } from 'vitest';
import { balanceText, fromEntryType, normalizeSearch, partyMatches, reminderMessage, toEntryType, toWhatsAppNumber } from '@/lib/dues';
import { bootEmptyShop } from './helpers/app';
import { assertLedgerInvariants } from './helpers/invariants';

describe('দিচ্ছি/নিচ্ছি × টাকা দিয়ে/শুধু বাকিতে → the 4 existing entry types', () => {
  it('maps both ways for all 4 combinations', () => {
    const combos = [
      ['give', true, 'supplier_payment'],
      ['give', false, 'manual_due_given'],
      ['take', true, 'customer_collection'],
      ['take', false, 'manual_due_received'],
    ] as const;
    for (const [flow, money, type] of combos) {
      expect(toEntryType(flow, money)).toBe(type);
      expect(fromEntryType(type)).toEqual({ flow, withMoney: money });
    }
  });

  it('real service: দিচ্ছি raises the balance, নিচ্ছি lowers it; money moves only "টাকা দিয়ে"', async () => {
    const app = await bootEmptyShop();
    const cust = await app.service.createParty({ name: 'রহিম', phone: '', role: 'customer' });
    const cases = [
      ['give', false, +500, 0], // বাকিতে মাল দিলাম → পাবো বাড়ে, ক্যাশ নড়ে না
      ['take', true, -200, +200], // টাকা নিলাম → পাবো কমে, ক্যাশ বাড়ে
      ['give', true, +100, -100], // টাকা দিলাম → balance up, ক্যাশ কমে
      ['take', false, -50, 0], // বাকিতে নিলাম → balance down, ক্যাশ নড়ে না
    ] as const;
    let balance = 0;
    for (const [flow, money, dBal, dCash] of cases) {
      const before = await app.service.loadAllData();
      const cashBefore = app.calc.computeCurrentBalances(before.businessProfile, before.parties, before.moneyMovements, before.products).cashInHand;
      await app.service.recordDueEntry({ partyId: cust.id, entryType: toEntryType(flow, money), amount: Math.abs(dBal), paymentMethod: money ? 'cash' : undefined });
      const after = await app.service.loadAllData();
      balance += dBal;
      expect(after.parties.find((p) => p.id === cust.id)!.balance).toBe(balance);
      const cashAfter = app.calc.computeCurrentBalances(after.businessProfile, after.parties, after.moneyMovements, after.products).cashInHand;
      expect(cashAfter - cashBefore).toBe(dCash);
    }
    await assertLedgerInvariants(app);
  });

  it('a backdated entry keeps its chosen date', async () => {
    const app = await bootEmptyShop();
    const cust = await app.service.createParty({ name: 'করিম', phone: '', role: 'customer' });
    const date = new Date(2026, 9, 5, 10, 30).toISOString();
    const d = await app.service.recordDueEntry({ partyId: cust.id, entryType: 'manual_due_given', amount: 300, date });
    expect(d.date).toBe(date);
  });
});

describe('party search (Bengali digits, phone or name)', () => {
  const p = { name: 'রহিম স্টোর', phone: '01712-345678' };
  it('matches name, phone, Bengali digits and ignores spaces/dashes', () => {
    expect(partyMatches(p, 'রহিম')).toBe(true);
    expect(partyMatches(p, '01712345678')).toBe(true);
    expect(partyMatches(p, '০১৭১২ ৩৪৫')).toBe(true);
    expect(partyMatches(p, 'করিম')).toBe(false);
    expect(partyMatches(p, '')).toBe(true);
    expect(normalizeSearch('০১৭ AB-c')).toBe('017abc');
  });

  it('searching 5,000 parties stays fast (≤ 100 ms budget)', () => {
    const many = Array.from({ length: 5000 }, (_, i) => ({ name: `কাস্টমার ${i}`, phone: `0171${String(i).padStart(7, '0')}` }));
    const t0 = performance.now();
    for (const q of ['কাস্টমার ৪৯', '01710004', 'নেই']) many.filter((x) => partyMatches(x, q));
    expect(performance.now() - t0).toBeLessThan(100);
  });
});

describe('labels and তাগাদা', () => {
  it('balance always carries our own word: পাওনা / দেনা', () => {
    expect(balanceText(500)).toMatch(/^বাকি পাবেন /);
    expect(balanceText(-500)).toMatch(/^বাকি দেবেন /);
    expect(balanceText(0)).toBe('হিসাব মিটে গেছে');
  });

  it('WhatsApp numbers are Bangladeshi international format; invalid numbers give null', () => {
    expect(toWhatsAppNumber('01712345678')).toBe('8801712345678');
    expect(toWhatsAppNumber('০১৮১২-৩৪৫৬৭৮')).toBe('8801812345678');
    expect(toWhatsAppNumber('+8801912345678')).toBe('8801912345678');
    expect(toWhatsAppNumber('12345')).toBeNull();
  });

  it('reminder message names the party, the shop and the amount', () => {
    const m = reminderMessage({ name: 'রহিম', balance: 1500 }, 'মায়ের দোয়া স্টোর');
    expect(m).toContain('রহিম');
    expect(m).toContain('মায়ের দোয়া স্টোর');
    expect(m).toContain('১,৫০০');
  });
});

describe('opening due side + removing a party (owner rules)', () => {
  it('a new customer can start with "আমি দেবো" (negative balance)', async () => {
    const app = await bootEmptyShop();
    const p = await app.service.createParty({ name: 'আগাম', phone: '', role: 'customer', openingDue: 500, openingDirection: 'payable' });
    const fresh = (await app.service.loadAllData()).parties.find((x) => x.id === p.id)!;
    expect(fresh.balance).toBe(-500);
  });

  it('cannot delete while a balance is left; can after it is settled, and it is only hidden', async () => {
    const app = await bootEmptyShop();
    const p = await app.service.createParty({ name: 'রহিম', phone: '', role: 'customer', openingDue: 1200 });
    await expect(app.service.deleteParty(p.id)).rejects.toThrow(/বাকি আছে/);
    await app.service.recordDueEntry({ partyId: p.id, entryType: 'customer_collection', amount: 1200, paymentMethod: 'cash' });
    await app.service.deleteParty(p.id);
    const kept = (await app.service.loadAllData()).parties.find((x) => x.id === p.id)!;
    expect(kept.deletedAt).toBeTruthy();
    expect(kept.name).toBe('রহিম');
  });
});

describe('start-of-day cash matching', () => {
  it('records the difference so today starts from the counted amount; sales flows untouched', async () => {
    const { openingBalancesAt, computePeriodFlows } = await import('@/services/financeCalculator');
    const app = await bootEmptyShop();
    let d = await app.service.loadAllData();
    const before = openingBalancesAt(d.businessProfile, d.moneyMovements, new Date()).cash;
    const delta = await app.service.adjustOpeningBalance('cash', before + 250, 'ভুলে গেছি');
    expect(delta).toBe(250);
    d = await app.service.loadAllData();
    expect(openingBalancesAt(d.businessProfile, d.moneyMovements, new Date()).cash).toBe(before + 250);
    const flows = computePeriodFlows({ start: null, end: null }, d.sales, d.purchases, d.moneyMovements, d.expenses, d.dueTransactions);
    expect(flows.cashInflow).toBe(0);
    expect(await app.service.adjustOpeningBalance('cash', before + 250)).toBe(0);
  });
});

describe('daily PDF report rows', () => {
  it('one row per day with sale, collection and running cash; html has a total row', async () => {
    const { buildDailyRows, dailyReportHtml } = await import('@/lib/dailyReport');
    const app = await bootEmptyShop();
    const p = await app.service.createParty({ name: 'রহিম', phone: '', role: 'customer', openingDue: 500 });
    await app.service.recordDueEntry({ partyId: p.id, entryType: 'customer_collection', amount: 200, paymentMethod: 'cash' });
    const d = await app.service.loadAllData();
    const start = new Date();
    start.setDate(start.getDate() - 2);
    const rows = buildDailyRows(d, { start, end: new Date() });
    expect(rows).toHaveLength(3);
    const today = rows[2];
    expect(today.collected).toBe(200);
    expect(today.closeCash - today.openCash).toBe(200);
    expect(dailyReportHtml('দোকান', 'আজ', rows)).toContain('মোট');
  });
});
