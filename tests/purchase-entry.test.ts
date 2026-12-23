/**
 * Owner, 2026-12-03 (plan: docs/plans/DEVICE_ONBOARDING_PURCHASE_PLAN.md e + f):
 * - (f) "কীভাবে লিখবেন?" — two big cards instead of the pill track nobody saw as a switch.
 * - (e) a new product can be made right inside the purchase, with stock 0, so the purchase adds it once.
 * - date-wise stock history: when bought, sold, or taken out (e.g. the brother took 6).
 */
import fs from 'node:fs';
import path from 'node:path';
import { beforeEach, describe, expect, it } from 'vitest';
import { bootEmptyShop, type App } from './helpers/app';
import { stockHistory } from '@/lib/stockHistory';
import { initialEntryMode, rememberEntryMode } from '@/components/ui/EntryModeCards';
import { productTone } from '@/components/ui/ProductPick';

const read = (p: string) => fs.readFileSync(path.join(__dirname, '..', p), 'utf8');

let app: App;
const mem = new Map<string, string>();
beforeEach(async () => {
  app = await bootEmptyShop();
  mem.clear();
  (globalThis as unknown as { localStorage: unknown }).localStorage = {
    getItem: (k: string) => mem.get(k) ?? null,
    setItem: (k: string, v: string) => void mem.set(k, v),
    removeItem: (k: string) => void mem.delete(k),
  };
});

describe('(e) new product from inside a purchase', () => {
  it('made with stock 0, then the purchase adds stock exactly once (one movement)', async () => {
    const prod = await app.service.createProduct({ name: 'গ্যাস সিলিন্ডার', category: 'অন্যান্য', unit: 'পিস', purchasePrice: 1300, sellingPrice: 1450, stockQty: 0, lowStockThreshold: 5 });
    await app.service.createPurchase({
      mode: 'product',
      paymentMethod: 'cash',
      paidAmount: 6500,
      items: [{ productId: prod.id, name: prod.name, unit: prod.unit, qty: 5, unitPrice: 1300, lineTotal: 6500 }],
    });
    expect((await app.db.products.get(prod.id))!.stockQty).toBe(5);
    const moves = (await app.db.stockMovements.toArray()).filter((m) => m.productId === prod.id);
    expect(moves.map((m) => [m.reason, m.deltaQty])).toEqual([['purchase', 5]]);
  });

  it('the purchase sheet creates it with stockQty 0 and offers it when the search finds nothing', () => {
    const src = read('components/sheets/PurchaseFormSheet.tsx');
    expect(src).toMatch(/actions\.createProduct\(\{[\s\S]*?stockQty: 0,/);
    expect(src).toMatch(/নতুন পণ্য হিসেবে যোগ করুন/);
    expect(src).not.toMatch(/>কোনো পণ্য নেই</);
  });
});

describe('(f) "কীভাবে লিখবেন?" cards', () => {
  it('purchase and sale use the cards, not the old pill track', () => {
    for (const f of ['components/sheets/PurchaseFormSheet.tsx', 'components/sheets/SaleFormSheet.tsx']) {
      const src = read(f);
      expect(src, f).toMatch(/<EntryModeCards\s+kind="(purchase|sale)"/);
      expect(src, f).not.toMatch(/সহজ কেনা|স্টকে পণ্য কেনা|সহজ বিক্রি \(দ্রুত\)|পণ্য থেকে বিক্রি/);
    }
  });

  it('starts on "শুধু টাকা" with no products, else the mode this phone used last', () => {
    expect(initialEntryMode('purchase', 0)).toBe('quick');
    expect(initialEntryMode('purchase', 3)).toBe('quick');
    rememberEntryMode('purchase', 'product');
    expect(initialEntryMode('purchase', 3)).toBe('product');
    expect(initialEntryMode('purchase', 0)).toBe('quick');
    expect(initialEntryMode('sale', 3)).toBe('quick'); // sale remembered separately
  });
});

describe('date-wise stock history', () => {
  it('bought 5, sold 2, brother took 6 on an earlier day: newest first, with totals', async () => {
    const prod = await app.service.createProduct({ name: 'চাল', category: 'মুদি', unit: 'কেজি', purchasePrice: 60, sellingPrice: 75, stockQty: 10, lowStockThreshold: 3 });
    await app.service.createPurchase({
      mode: 'product', paymentMethod: 'cash', paidAmount: 300, date: '2026-12-01T10:00:00.000Z',
      items: [{ productId: prod.id, name: prod.name, unit: 'কেজি', qty: 5, unitPrice: 60, lineTotal: 300 }],
    });
    await app.service.createSale({
      mode: 'product', paymentMethod: 'cash', paidAmount: 150, date: '2026-12-03T10:00:00.000Z',
      items: [{ productId: prod.id, name: prod.name, unit: 'কেজি', qty: 2, unitPrice: 75, unitCostSnapshot: 60, lineTotal: 150 }],
    });
    await app.service.adjustProductStock(prod.id, -6, 'ভাই নিয়ে গেছে', '2026-12-02T10:00:00.000Z');

    expect((await app.db.products.get(prod.id))!.stockQty).toBe(7);
    const { rows, totals } = stockHistory(await app.db.stockMovements.toArray(), prod.id);
    // the opening stock (10, dated "now") is left out; the rest must be newest first
    expect(rows.filter((r) => r.label !== 'স্টক যোগ').map((r) => [r.label, r.deltaQty, r.date.slice(0, 10)])).toEqual([
      ['বিক্রি', -2, '2026-12-03'],
      ['স্টক কমানো', -6, '2026-12-02'],
      ['কেনা', 5, '2026-12-01'],
    ]);
    expect(rows.every((r, i) => i === 0 || rows[i - 1].date >= r.date)).toBe(true);
    expect(rows.find((r) => r.deltaQty === -6)!.note).toBe('ভাই নিয়ে গেছে');
    expect(totals).toEqual({ bought: 5, sold: 2, addedByHand: 10, removedByHand: 6 });
  });

  it('stock page has an ইতিহাস button; the adjust sheet asks for a date and offers reasons', () => {
    expect(read('components/views/StockView.tsx')).toMatch(/type: 'stock_history'/);
    const sheets = read('components/sheets/ProductAndPartySheets.tsx');
    expect(sheets).toMatch(/export function StockHistorySheet/);
    expect(sheets).toMatch(/dateInputToIso\(dateValue\)/);
    expect(sheets).toMatch(/STOCK_REMOVE_REASONS/);
  });
});

describe('sale / purchase forms fit a small phone (owner, 23/12/2026)', () => {
  it('neighbouring products never share a colour, and a product keeps its own', () => {
    const list = Array.from({ length: 12 }, (_, i) => ({ id: `p${i}` }));
    const tones = list.map((p) => productTone(list, p.id));
    tones.slice(1).forEach((t, i) => expect(t).not.toBe(tones[i]));
    expect(productTone([...list, { id: 'new' }], 'p3')).toBe(tones[3]);
  });
  it('both forms use the shared product rows', () => {
    for (const f of ['SaleFormSheet', 'PurchaseFormSheet']) expect(read(`components/sheets/${f}.tsx`), f).toMatch(/<ProductPickRow[\s\S]*<ChosenProductRow/);
  });
});
