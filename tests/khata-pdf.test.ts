/** Whole-khata PDF (owner 06/12/2026): sections, dd/MM/yyyy dates, a file name with date + time. */
import { describe, expect, it } from 'vitest';
import { dmy, dmyTime, fileStamp, khataPdfHtml, khataPdfTitle } from '@/lib/khataPdf';
import { bootEmptyShop } from './helpers/app';

describe('khata PDF', () => {
  it('dates are dd/MM/yyyy; the file name carries date and time', () => {
    const at = new Date(2026, 11, 6, 18, 5);
    expect(dmy(at)).toBe('০৬/১২/২০২৬');
    expect(dmyTime(at)).toBe('০৬/১২/২০২৬ · ১৮:০৫');
    expect(fileStamp(at)).toBe('06-12-2026_18-05');
    expect(khataPdfTitle('মা গ্যাস বিতান', at)).toBe('jomarkhata-মা-গ্যাস-বিতান-06-12-2026_18-05');
  });

  it('has every section, the parties with dues, expenses, and the copy time; voided entries are left out', async () => {
    const app = await bootEmptyShop();
    await app.service.createParty({ name: 'রহিম', phone: '01711111111', role: 'customer', openingDue: 500 });
    await app.service.createExpense({ category: 'ভাড়া', title: 'দোকান ভাড়া', amount: 3000, paymentMethod: 'cash' });
    const gone = await app.service.createExpense({ category: 'বিল', title: 'ভুল এন্ট্রি', amount: 99, paymentMethod: 'cash' });
    await app.service.voidExpense(gone.id, 'ভুল');
    const data = await app.service.loadAllData();
    const html = khataPdfHtml(data, { copyAt: new Date(2026, 11, 4, 9, 30), now: new Date(2026, 11, 6, 18, 5) });
    for (const s of ['সারসংক্ষেপ', 'বাকির খাতা', 'বিক্রির খাতা', 'কেনার খাতা', 'খরচের খাতা', 'বাকি ও আদায়ের হিসাব', 'পণ্য ও স্টক']) expect(html).toContain(s);
    expect(html).toContain('রহিম');
    expect(html).toContain('দোকান ভাড়া');
    expect(html).not.toContain('ভুল এন্ট্রি');
    expect(html).toContain('খাতার সময়: ০৪/১২/২০২৬ · ০৯:৩০');
    expect(html).toContain('print-color-adjust:exact');
  });

  it('entries read oldest first, like a paper khata', async () => {
    const app = await bootEmptyShop();
    await app.service.createExpense({ category: 'ভাড়া', title: 'পরের খরচ', amount: 20, paymentMethod: 'cash', date: new Date(2026, 11, 5).toISOString() });
    await app.service.createExpense({ category: 'ভাড়া', title: 'আগের খরচ', amount: 10, paymentMethod: 'cash', date: new Date(2026, 11, 1).toISOString() });
    const html = khataPdfHtml(await app.service.loadAllData());
    expect(html.indexOf('আগের খরচ')).toBeLessThan(html.indexOf('পরের খরচ'));
  });

  it('escapes names (no HTML from the khata runs in the PDF page)', async () => {
    const app = await bootEmptyShop();
    await app.service.createParty({ name: '<img src=x onerror=alert(1)>', phone: '', role: 'customer', openingDue: 10 });
    const html = khataPdfHtml(await app.service.loadAllData());
    expect(html).not.toContain('<img src=x');
    expect(html).toContain('&lt;img');
  });
});
