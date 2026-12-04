/**
 * Efficient sync 2গ on the real database: `pendingRows` (Dexie v4) is written by ledgerTransaction
 * only (the owner's own entries, with the audit log), never by restore / pulled rows; sending forgets
 * only rows not written again; pulled rows are written only when nothing was written meanwhile.
 */
import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { bootEmptyShop, closeApp } from './helpers/app';
import { buildRealisticShop } from './helpers/shop';

describe('pendingRows (real database)', () => {
  it('a sale marks the sale, its linked rows and its audit log as pending', async () => {
    const app = await bootEmptyShop();
    await app.db.pendingRows.clear();
    const sale = await app.service.createSale({
      mode: 'quick', paymentMethod: 'cash', paidAmount: 120,
      items: [{ productId: null, name: 'বিস্কুট', qty: 1, unitPrice: 120, unitCostSnapshot: null, lineTotal: 120 }],
    });
    const pending = await app.service.readPendingRows();
    const keys = pending.map((p) => p.key);
    expect(keys).toContain(`sales/${sale.id}`);
    expect(keys).toContain(`moneyMovements/${sale.moneyMovementId}`);
    expect(pending.some((p) => p.table === 'auditLogs')).toBe(true);
    expect(pending.every((p) => p.key === `${p.table}/${p.id}` && p.at)).toBe(true);
    closeApp(app);
  });

  it('every ledger row written by a realistic shop is pending; restore adds nothing', async () => {
    const app = await bootEmptyShop();
    await buildRealisticShop(app);
    const pending = new Set((await app.service.readPendingRows()).map((p) => p.key));
    for (const t of ['parties', 'products', 'sales', 'purchases', 'moneyMovements', 'dueTransactions', 'expenses', 'stockMovements', 'auditLogs']) {
      for (const r of await app.db.table(t).toArray()) expect(pending.has(`${t}/${r.id}`), `${t}/${r.id}`).toBe(true);
    }
    const json = await app.service.buildCloudBackupJson();
    await app.db.pendingRows.clear();
    await app.service.restoreBackup(json);
    expect(await app.db.pendingRows.count()).toBe(0);
    closeApp(app);
  });

  it('clearPendingRows keeps a row written again after it was read', async () => {
    const app = await bootEmptyShop();
    const { cust } = await buildRealisticShop(app);
    const sent = await app.service.readPendingRows();
    await app.service.updateParty(cust.id, { name: 'করিম স্টোর ২', phone: cust.phone ?? '' });
    await app.service.clearPendingRows(sent);
    const left = (await app.service.readPendingRows()).map((p) => p.key);
    expect(left).toContain(`parties/${cust.id}`);
    expect(left.filter((k) => k.startsWith('sales/'))).toEqual([]);
    closeApp(app);
  });

  it('applyRowChange writes pulled rows without making them pending, and refuses after a new entry', async () => {
    const app = await bootEmptyShop();
    const { khataWriteCount } = await import('@/db/writeCounter');
    const { sale } = await buildRealisticShop(app);
    await app.db.pendingRows.clear();
    const row = { ...(await app.db.sales.get(sale.id))!, note: 'PC থেকে' };
    await app.service.applyRowChange({ put: { sales: [row] }, del: {} }, khataWriteCount());
    expect((await app.db.sales.get(sale.id))?.note).toBe('PC থেকে');
    expect(await app.db.pendingRows.count()).toBe(0);

    const mark = khataWriteCount();
    await app.service.createExpense({ category: 'ভাড়া', title: 'বিদ্যুৎ', amount: 100, paymentMethod: 'cash' });
    await expect(app.service.applyRowChange({ put: { sales: [{ ...row, note: 'x' }] }, del: {} }, mark)).rejects.toMatchObject({ name: 'PhoneChangedError' });
    expect((await app.db.sales.get(sale.id))?.note).toBe('PC থেকে');
    closeApp(app);
  });

  it('a restore clears pending rows, except when another device’s reset keeps this device’s unsent rows', async () => {
    const app = await bootEmptyShop();
    await buildRealisticShop(app);
    const json = await app.service.buildCloudBackupJson();
    const n = await app.db.pendingRows.count();
    await app.service.restoreBackup(json, undefined, { keepPending: true });
    expect(await app.db.pendingRows.count()).toBe(n);
    await app.service.restoreBackup(json);
    expect(await app.db.pendingRows.count()).toBe(0);
    closeApp(app);
  });
});

describe('wiring (efficient sync 2ঘ)', () => {
  it('the context runs deltaSync with the real service: changed rows only, reset keeps pending, form open waits', () => {
    const ctx = fs.readFileSync(path.join(process.cwd(), 'context/JomarkhataContext.tsx'), 'utf8');
    const block = /syncOnline: async[\s\S]*?\n {6}\},/.exec(ctx)![0];
    expect(block).toMatch(/svc\.applyRowChange\(change, unchangedSince\)/);
    expect(block).toMatch(/keepPending: true/);
    expect(block.match(/if \(busy\(\)\) throw formOpen\(\)/g)).toHaveLength(2);
    expect(block).toMatch(/noteCloudError\(err\)/);
  });
});
