/**
 * Architecture review 2026-12-01, candidate 1: every ledger row an action writes must be marked for
 * going online, in the same transaction. Before db/ledgerOutbox.ts, edits queued only the root record
 * (editSale skipped its money movement, due, stock and party rows). Since the lighter outbox (v5,
 * 04/12) the mark is `pendingRows` ("table/id" + a fresh `at`); the row itself is read when sending.
 */
import { describe, expect, it } from 'vitest';
import type { CreateSaleInput } from '@/services/jomarkhataService';
import { LEDGER_ENTITY } from '@/db/ledgerOutbox';
import { bootEmptyShop, type App } from './helpers/app';
import { assertLedgerInvariants } from './helpers/invariants';

const TABLES = Object.keys(LEDGER_ENTITY);

async function snapshot(app: App): Promise<Map<string, string>> {
  const out = new Map<string, string>();
  for (const t of TABLES) {
    for (const row of (await app.db.table(t).toArray()) as Array<{ id: string }>) out.set(`${t}:${row.id}`, JSON.stringify(row));
  }
  return out;
}

/** `at` of every pending mark ("table/id" → at). */
async function marks(app: App): Promise<Map<string, string>> {
  return new Map((await app.db.pendingRows.toArray()).map((p) => [p.key, p.at]));
}

/** Runs `action`, then checks every changed ledger row got a fresh pending mark. */
async function expectFullOutbox(app: App, label: string, action: () => Promise<unknown>) {
  const before = await snapshot(app);
  const seen = await marks(app);
  await action();
  const after = await snapshot(app);
  const now = await marks(app);
  const changed = [...after].filter(([k, v]) => before.get(k) !== v);
  expect(changed.length, `${label}: nothing changed?`).toBeGreaterThan(0);
  for (const [key] of changed) {
    const mark = key.replace(':', '/');
    expect(now.has(mark), `${label}: ${key} not marked`).toBe(true);
    expect(now.get(mark), `${label}: ${key} mark not renewed`).not.toBe(seen.get(mark));
  }
  expect(await app.db.syncQueue.count(), `${label}: the old outbox is not written`).toBe(0);
}

const quick = (total: number, extra: Partial<CreateSaleInput> = {}): CreateSaleInput => ({
  mode: 'quick',
  items: [{ productId: null, name: 'সহজ বিক্রি', qty: 1, unitPrice: total, unitCostSnapshot: null, lineTotal: total }],
  paidAmount: total,
  paymentMethod: 'cash',
  ...extra,
});

describe('outbox follows every ledger write', () => {
  it('sales, purchases, dues, expenses, products, parties — create, edit, void', async () => {
    const app = await bootEmptyShop();
    const c = await app.service.createParty({ name: 'করিম', phone: '01711111111', role: 'customer' });
    const sup = await app.service.createParty({ name: 'ঢাকা ট্রেডার্স', phone: '01811111111', role: 'supplier' });
    const prod = await app.service.createProduct({ name: 'চাল', category: 'মুদি', unit: 'কেজি', purchasePrice: 60, sellingPrice: 75, stockQty: 20, lowStockThreshold: 3 });
    const line = (qty: number) => ({ productId: prod.id, name: 'চাল', qty, unitPrice: 75, unitCostSnapshot: 60, lineTotal: qty * 75 });

    let saleId = '';
    await expectFullOutbox(app, 'create product sale on due', async () => {
      saleId = (await app.service.createSale({ mode: 'product', partyId: c.id, items: [line(4)], paidAmount: 100, paymentMethod: 'cash' })).id;
    });
    await expectFullOutbox(app, 'edit sale', () =>
      app.service.editSale(saleId, { mode: 'product', partyId: c.id, items: [line(2)], paidAmount: 50, paymentMethod: 'cash' })
    );
    await expectFullOutbox(app, 'void sale', () => app.service.voidSale(saleId, 'ভুল'));

    let purId = '';
    await expectFullOutbox(app, 'create purchase', async () => {
      purId = (await app.service.createPurchase({ mode: 'product', partyId: sup.id, items: [line(10)], paidAmount: 0, paymentMethod: 'cash' })).id;
    });
    await expectFullOutbox(app, 'edit purchase', () =>
      app.service.editPurchase(purId, { mode: 'product', partyId: sup.id, items: [line(8)], paidAmount: 100, paymentMethod: 'cash' })
    );
    await expectFullOutbox(app, 'void purchase', () => app.service.voidPurchase(purId, 'বাতিল'));

    let dueId = '';
    await expectFullOutbox(app, 'record due', async () => {
      dueId = (await app.service.recordDueEntry({ partyId: c.id, entryType: 'customer_collection', amount: 30, paymentMethod: 'cash' })).id;
    });
    await expectFullOutbox(app, 'edit due', () => app.service.editDueEntry(dueId, { amount: 40, paymentMethod: 'cash' }, 'ভুল'));
    await expectFullOutbox(app, 'void due', () => app.service.voidDueEntry(dueId, 'বাতিল'));

    let expId = '';
    await expectFullOutbox(app, 'create expense', async () => {
      expId = (await app.service.createExpense({ category: 'ভাড়া', title: 'ভাড়া', amount: 500, paymentMethod: 'cash' })).id;
    });
    await expectFullOutbox(app, 'edit expense', () => app.service.editExpense(expId, { category: 'ভাড়া', title: 'ভাড়া', amount: 600, paymentMethod: 'bkash' }));
    await expectFullOutbox(app, 'void expense', () => app.service.voidExpense(expId, 'বাতিল'));

    await expectFullOutbox(app, 'stock adjust', () => app.service.adjustProductStock(prod.id, -1, 'ভাঙা'));
    await expectFullOutbox(app, 'quick sale', () => app.service.createSale(quick(200)));
    await expectFullOutbox(app, 'instant due', () => app.service.recordInstantDue({ kind: 'gave', amount: 20 }));

    await assertLedgerInvariants(app);
  });

  it('adding one due entry rewrites one row, not the whole party history', async () => {
    const app = await bootEmptyShop();
    const c = await app.service.createParty({ name: 'রহিম', phone: '', role: 'customer' });
    for (let i = 0; i < 5; i++) await app.service.recordDueEntry({ partyId: c.id, entryType: 'manual_due_given', amount: 10 });
    const seen = await marks(app);
    await app.service.recordDueEntry({ partyId: c.id, entryType: 'manual_due_given', amount: 10 });
    const now = await marks(app);
    const renewed = [...now].filter(([k, at]) => k.startsWith('dueTransactions/') && seen.get(k) !== at);
    expect(renewed).toHaveLength(1);
  });
});
