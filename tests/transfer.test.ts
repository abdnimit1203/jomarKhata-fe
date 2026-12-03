import { describe, expect, it } from 'vitest';
import { bootEmptyShop } from './helpers/app';
import { assertLedgerInvariants } from './helpers/invariants';
import { stockHistory } from '@/lib/stockHistory';
import { buildUnifiedLedger } from '@/services/financeCalculator';
import { ledgerReportHtml } from '@/lib/dailyReport';

describe('stock transfer (0-taka transfer to party)', () => {
  it('reduces stock, records party-linked movement, leaves sales/money/dues untouched, and appears in histories', async () => {
    const app = await bootEmptyShop();
    const prod = await app.service.createProduct({
      name: '১২ লিটার এলপিজি',
      category: 'গ্যাস সিলিন্ডার ও এলপিজি',
      unit: 'সিলিন্ডার',
      purchasePrice: 1100,
      sellingPrice: 1350,
      stockQty: 20,
      lowStockThreshold: 5,
    });
    const brother = await app.service.createParty({
      name: 'ভাইয়ের দোকান',
      phone: '01711112222',
      role: 'customer',
    });

    await app.service.transferStock({
      partyId: brother.id,
      items: [{ productId: prod.id, qty: 3 }],
      note: 'ভাইয়ের দোকানে দিলাম',
    });

    const snap = await assertLedgerInvariants(app);
    const updatedProd = snap.products.find((p) => p.id === prod.id)!;
    const updatedBrother = snap.parties.find((p) => p.id === brother.id)!;

    expect(updatedProd.stockQty).toBe(17);
    expect(updatedBrother.balance).toBe(0);
    expect(snap.sales).toHaveLength(0);
    expect(snap.moneyMovements).toHaveLength(0);

    const hist = stockHistory(snap.stockMovements, prod.id);
    expect(hist.transferred).toBe(3);
    expect(hist.rows[0].label).toBe('ট্রান্সফার → ভাইয়ের দোকান');
    expect(hist.rows[0].deltaQty).toBe(-3);

    const ledger = buildUnifiedLedger(
      snap.sales,
      snap.purchases,
      snap.dueTransactions,
      snap.expenses,
      snap.parties,
      snap.stockMovements
    );
    expect(ledger).toHaveLength(1);
    expect(ledger[0].sourceType).toBe('transfer');
    expect(ledger[0].qty).toBe(3);
    expect(ledger[0].unit).toBe('সিলিন্ডার');

    const html = ledgerReportHtml('বিসমিল্লাহ এন্টারপ্রাইজ', 'আজ', ledger);
    expect(html).toContain('ভাইয়ের দোকান');
    expect(html).toContain('১২ লিটার এলপিজি');
    expect(html).toContain('৩ সিলিন্ডার');
  });
});
