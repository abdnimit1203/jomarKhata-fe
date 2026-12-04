/**
 * ADR 0001 (owner, 2026-12-04): a PC and a phone write the same khata without internet; joining the
 * two copies keeps every entry and the books still balance. Real data layer (fake-indexeddb).
 */
import { describe, expect, it } from 'vitest';
import { bootApp, bootEmptyShop } from './helpers/app';
import { buildRealisticShop } from './helpers/shop';
import { assertLedgerInvariants } from './helpers/invariants';
import { buildBackupFile, parseBackup, type BackupData } from '@/lib/backup';
import { mergeKhata, pickWinner } from '@/lib/khataMerge';
import type { SaleRecord } from '@/types/domain';

const quickSale = (name: string, amount = 50) => ({
  mode: 'quick' as const,
  paymentMethod: 'cash' as const,
  paidAmount: amount,
  items: [{ productId: null, name, qty: 1, unitPrice: amount, unitCostSnapshot: null, lineTotal: amount }],
});
const dataOf = async (file: string) => (await parseBackup(file)).data;
const dbVersionOf = (file: string) => (JSON.parse(file) as { dbVersion: number }).dbVersion;

/** Start: one khata (online). Then the PC and the phone each work on their own copy. */
async function twoDevices() {
  const pc = await bootEmptyShop();
  await pc.service.keepLegacyAsMine();
  const shop = await buildRealisticShop(pc);
  const base = await pc.service.exportBackupJson();
  return { pc, shop, base };
}

async function phoneFrom(base: string) {
  const phone = await bootApp();
  await phone.service.restoreBackup(base);
  return phone;
}

/** Put a merged khata on a fresh device and check the books. */
async function openMerged(merged: BackupData, dbVersion: number) {
  const app = await bootApp();
  await app.service.restoreBackup(await buildBackupFile(merged, dbVersion));
  return assertLedgerInvariants(app);
}

describe("owner's example: shop name changed on the PC, the phone sells offline", () => {
  it('both stay: the new name AND every phone sale; books balance', async () => {
    const { pc, base } = await twoDevices();
    const p = (await pc.service.loadAllData()).businessProfile;
    await pc.service.updateBusinessProfile({ ...p, shopName: 'নতুন নাম স্টোর' } as never);
    await pc.service.createSale(quickSale('পিসির বিক্রি'));
    const online = await pc.service.exportBackupJson();

    const phone = await phoneFrom(base);
    for (let i = 1; i <= 10; i++) await phone.service.createSale(quickSale(`ফোন ${i}`));
    const local = await phone.service.exportBackupJson();

    const { data, localAdded, onlineAdded } = mergeKhata(await dataOf(local), await dataOf(online));
    expect(localAdded && onlineAdded).toBe(true);
    const s = await openMerged(data, dbVersionOf(online));
    expect(s.businessProfile.shopName).toBe('নতুন নাম স্টোর');
    const names = s.sales.map((x) => x.items[0].name);
    for (let i = 1; i <= 10; i++) expect(names).toContain(`ফোন ${i}`);
    expect(names).toContain('পিসির বিক্রি');
    // the PC and the phone both made the next invoice number: no duplicates after the join
    const nos = s.sales.map((x) => x.invoiceNo);
    expect(new Set(nos).size).toBe(nos.length);
  });
});

describe('the same entry changed on both', () => {
  it('voided on one, edited on the other: the void wins and money/due rows stay consistent', async () => {
    const { pc, shop, base } = await twoDevices();
    await pc.service.voidSale(shop.sale.id, 'ভুল');
    const online = await pc.service.exportBackupJson();

    const phone = await phoneFrom(base);
    const sale = (await phone.service.loadAllData()).sales.find((x) => x.id === shop.sale.id)!;
    await phone.service.editSale(sale.id, {
      mode: 'product', partyId: sale.partyId!, paymentMethod: 'bkash', paidAmount: 380,
      items: sale.items.map((it) => ({ ...it, qty: 2, lineTotal: 380 })),
    } as never);
    const local = await phone.service.exportBackupJson();

    const { data } = mergeKhata(await dataOf(local), await dataOf(online));
    const s = await openMerged(data, dbVersionOf(online));
    expect(s.sales.find((x) => x.id === shop.sale.id)!.status).toBe('voided');
  });

  it('edited on both: one whole version wins (newer), never half of each', async () => {
    const { pc, shop, base } = await twoDevices();
    const edit = async (app: typeof pc, qty: number) => {
      const sale = (await app.service.loadAllData()).sales.find((x) => x.id === shop.sale.id)!;
      await app.service.editSale(sale.id, {
        mode: 'product', partyId: sale.partyId!, paymentMethod: 'bkash', paidAmount: 0,
        items: sale.items.map((it) => ({ ...it, qty, lineTotal: qty * it.unitPrice })),
      } as never);
    };
    await edit(pc, 4);
    const online = await pc.service.exportBackupJson();
    const phone = await phoneFrom(base);
    await new Promise((r) => setTimeout(r, 5));
    await edit(phone, 2); // later
    const local = await phone.service.exportBackupJson();

    const { data } = mergeKhata(await dataOf(local), await dataOf(online));
    const s = await openMerged(data, dbVersionOf(online)); // invariants: one due, stock = movements
    expect(s.sales.find((x) => x.id === shop.sale.id)!.items[0].qty).toBe(2);
  });
});

describe('linked rows follow their sale (rule 3)', () => {
  it('the losing side’s edit made a NEW money row: it is dropped, no extra cash appears', async () => {
    const pc = await bootEmptyShop();
    await pc.service.keepLegacyAsMine();
    const { cust } = await buildRealisticShop(pc);
    const credit = await pc.service.createSale({ ...quickSale('বাকিতে', 300), partyId: cust.id, paidAmount: 0 });
    const base = await pc.service.exportBackupJson();
    const editPaid = async (app: typeof pc, paidAmount: number) =>
      app.service.editSale(credit.id, { ...quickSale('বাকিতে', 300), partyId: cust.id, paidAmount } as never);
    await editPaid(pc, 0); // the PC edits twice (higher revision → wins), still all on due
    await editPaid(pc, 0);
    const online = await pc.service.exportBackupJson();

    const phone = await phoneFrom(base);
    await editPaid(phone, 100); // the phone took 100 in cash → a new money movement
    const local = await phone.service.exportBackupJson();

    const { data } = mergeKhata(await dataOf(local), await dataOf(online));
    const s = await openMerged(data, dbVersionOf(online)); // invariants: no orphan cash
    expect(s.sales.find((x) => x.id === credit.id)!.paidAmount).toBe(0);
    expect(s.moneyMovements.filter((m) => m.sourceId === credit.id && m.status === 'active')).toHaveLength(0);
  });
});

describe('dues and stock are counted again', () => {
  it('a collection on each device: the customer’s balance has both', async () => {
    const { pc, shop, base } = await twoDevices();
    const before = (await pc.service.loadAllData()).parties.find((x) => x.id === shop.cust.id)!.balance;
    await pc.service.recordDueEntry({ partyId: shop.cust.id, entryType: 'customer_collection', amount: 100, paymentMethod: 'cash' });
    const online = await pc.service.exportBackupJson();
    const phone = await phoneFrom(base);
    await phone.service.recordDueEntry({ partyId: shop.cust.id, entryType: 'customer_collection', amount: 40, paymentMethod: 'cash' });
    const local = await phone.service.exportBackupJson();

    const { data } = mergeKhata(await dataOf(local), await dataOf(online));
    const s = await openMerged(data, dbVersionOf(online));
    expect(s.parties.find((x) => x.id === shop.cust.id)!.balance).toBe(before - 140);
  });

  it('the same product sold on both: stock goes down by both', async () => {
    const { pc, shop, base } = await twoDevices();
    const stock0 = (await pc.service.loadAllData()).products.find((x) => x.id === shop.prod.id)!.stockQty;
    const sell = (app: typeof pc) =>
      app.service.createSale({
        mode: 'product', paymentMethod: 'cash', paidAmount: 190,
        items: [{ productId: shop.prod.id, name: shop.prod.name, unit: 'বোতল', qty: 1, unitPrice: 190, unitCostSnapshot: 170, lineTotal: 190 }],
      });
    await sell(pc);
    const online = await pc.service.exportBackupJson();
    const phone = await phoneFrom(base);
    await sell(phone);
    await sell(phone);
    const local = await phone.service.exportBackupJson();

    const { data } = mergeKhata(await dataOf(local), await dataOf(online));
    const s = await openMerged(data, dbVersionOf(online));
    expect(s.products.find((x) => x.id === shop.prod.id)!.stockQty).toBe(stock0 - 3);
  });
});

describe('stable', () => {
  it('nothing new on this device: the result is the online copy (a plain pull)', async () => {
    const { pc, base } = await twoDevices();
    await pc.service.createSale(quickSale('পিসি'));
    const online = await pc.service.exportBackupJson();
    const r = mergeKhata(await dataOf(base), await dataOf(online));
    expect(r.localAdded).toBe(false);
    expect(r.onlineAdded).toBe(true);
  });
  it('joining twice changes nothing more', async () => {
    const { pc, base } = await twoDevices();
    await pc.service.createSale(quickSale('পিসি'));
    const online = await dataOf(await pc.service.exportBackupJson());
    const phone = await phoneFrom(base);
    await phone.service.createSale(quickSale('ফোন'));
    const local = await dataOf(await phone.service.exportBackupJson());
    const once = mergeKhata(local, online).data;
    const twice = mergeKhata(once, once);
    expect(twice.localAdded || twice.onlineAdded).toBe(false);
    expect((twice.data.sales as SaleRecord[]).length).toBe((once.sales as SaleRecord[]).length);
  });
  it('winner rule: void, then revision, then time, then online', () => {
    const a = { id: 'x', status: 'active', revision: 3, updatedAt: '2026-12-04T10:00:00Z' };
    expect(pickWinner({ ...a, status: 'voided', revision: 1 }, a)).toBe('local');
    expect(pickWinner({ ...a, revision: 4 }, a)).toBe('local');
    expect(pickWinner(a, { ...a, updatedAt: '2026-12-04T11:00:00Z' })).toBe('online');
    expect(pickWinner(a, { ...a })).toBe('online');
  });
});
