/**
 * Architecture plan 1ঘ (2026-12-04): bringing in a newer online copy must never wipe an entry the
 * shopkeeper wrote while the copy was downloading (slow net). Real data layer (fake-indexeddb).
 */
import { describe, expect, it } from 'vitest';
import { bootEmptyShop } from './helpers/app';
import { buildRealisticShop } from './helpers/shop';

async function setup() {
  const pc = await bootEmptyShop();
  await pc.service.keepLegacyAsMine();
  await buildRealisticShop(pc);
  const newerOnline = await pc.service.buildCloudBackupJson(); // the PC's newer khata, online

  const phone = await bootEmptyShop();
  await phone.service.keepLegacyAsMine();
  const { khataWriteCount } = await import('@/db/writeCounter');
  const { PhoneChangedError } = await import('@/services/jomarkhataService');
  return { phone, newerOnline, khataWriteCount, PhoneChangedError };
}
const quickSale = (name: string) => ({
  mode: 'quick' as const,
  paymentMethod: 'cash' as const,
  paidAmount: 50,
  items: [{ productId: null, name, qty: 1, unitPrice: 50, unitCostSnapshot: null, lineTotal: 50 }],
});

describe('auto pull vs. a new entry during the download', () => {
  it('reading the khata (building the backup) is not counted as a write', async () => {
    const { phone, khataWriteCount } = await setup();
    const before = khataWriteCount();
    await phone.service.buildCloudBackupJson();
    await phone.service.loadAllData();
    expect(khataWriteCount()).toBe(before);
  });

  it('nothing written meanwhile: the newer copy comes in', async () => {
    const { phone, newerOnline, khataWriteCount } = await setup();
    const mark = khataWriteCount();
    const snap = await phone.service.restoreBackup(newerOnline, undefined, { unchangedSince: mark });
    expect(snap.sales.length).toBeGreaterThan(0);
  });

  it('a sale written during the download: nothing is replaced, the sale stays', async () => {
    const { phone, newerOnline, khataWriteCount, PhoneChangedError } = await setup();
    const mark = khataWriteCount();
    await phone.service.createSale(quickSale('চা')); // while downloading
    await expect(phone.service.restoreBackup(newerOnline, undefined, { unchangedSince: mark })).rejects.toBeInstanceOf(PhoneChangedError);
    const sales = (await phone.service.loadAllData()).sales;
    expect(sales.map((s) => s.items[0].name)).toEqual(['চা']);
  });

  it('a sale at the very same moment as the replace: never lost, whichever runs first', async () => {
    const { phone, newerOnline, khataWriteCount } = await setup();
    const mark = khataWriteCount();
    await Promise.allSettled([
      phone.service.restoreBackup(newerOnline, undefined, { unchangedSince: mark }),
      phone.service.createSale(quickSale('পান')),
    ]);
    const sales = (await phone.service.loadAllData()).sales;
    expect(sales.some((s) => s.items[0].name === 'পান')).toBe(true);
  });

  it('manual restore (no unchangedSince) is unchanged', async () => {
    const { phone, newerOnline } = await setup();
    await phone.service.createSale(quickSale('চা'));
    const snap = await phone.service.restoreBackup(newerOnline);
    expect(snap.sales.some((s) => s.items[0].name === 'চা')).toBe(false);
  });
});

describe('online copy size (EFFICIENT_SYNC_PLAN step 1)', () => {
  it('neither the online copy nor a file backup carries an outbox (lighter outbox, v5)', async () => {
    const { phone } = await setup();
    await phone.service.createSale(quickSale('চা'));
    const cloud = JSON.parse(await phone.service.buildCloudBackupJson());
    expect(cloud.data.syncQueue).toEqual([]);
    expect(cloud.data.sales).toHaveLength(1);
    const file = JSON.parse(await phone.service.exportBackupJson());
    expect(file.data.syncQueue).toEqual([]);
  });
});
