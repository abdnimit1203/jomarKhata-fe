/**
 * The whole khata as a PDF that looks like a khata (owner 06/12/2026).
 *
 * Built on the phone from the khata in hand and printed with the phone's own "Save as PDF"
 * (`printHtml`, like the day-by-day report): no library, works offline, nothing goes to the server.
 * The PDF is saved only on the owner's phone.
 *
 * Sections, each its own coloured table: সারসংক্ষেপ · বাকির খাতা (per party) · বিক্রি · কেনা · খরচ ·
 * বাকি ও আদায় · পণ্য ও স্টক. Only active (not voided) entries; deleted parties are left out.
 * Dates are dd/MM/yyyy (owner's rule) with the time where an entry has one.
 */
import { formatBanglaNumber, formatTaka, getChannelLabel, toBanglaDigits } from '@/lib/format';
import { T } from '@/lib/terms';
import type { AppDataSnapshot } from '@/services/jomarkhataService';
import type { DueTransaction, PaymentChannel } from '@/types/domain';

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
const p2 = (n: number) => String(n).padStart(2, '0');

/** dd/MM/yyyy in Bangla digits. */
export function dmy(iso: string | Date): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return toBanglaDigits(`${p2(d.getDate())}/${p2(d.getMonth() + 1)}/${d.getFullYear()}`);
}

/** dd/MM/yyyy · hh:mm (24h) in Bangla digits. */
export function dmyTime(iso: string | Date): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return `${dmy(d)} · ${toBanglaDigits(`${p2(d.getHours())}:${p2(d.getMinutes())}`)}`;
}

/** File-name-safe "dd-MM-yyyy_HH-mm" (Latin digits: some phones mangle Bangla in file names). */
export function fileStamp(at: Date = new Date()): string {
  return `${p2(at.getDate())}-${p2(at.getMonth() + 1)}-${at.getFullYear()}_${p2(at.getHours())}-${p2(at.getMinutes())}`;
}

/** Shop name for a file name: letters (Bangla too), vowel signs and digits; the rest becomes "-". */
export function safeShopName(shopName: string): string {
  return shopName.replace(/[^\p{L}\p{M}\p{N}]+/gu, '-').replace(/^-|-$/g, '') || 'khata';
}

/** What each due row means to a shopkeeper (CONTEXT.md words). */
function dueLabel(t: DueTransaction): string {
  if (t.partyRole === 'supplier') return t.direction === 'received' ? T.payable : 'টাকা ফেরত';
  return t.direction === 'given' ? 'বাকি দিলাম' : 'টাকা পেলাম (আদায়)';
}

const CHANNELS: PaymentChannel[] = ['cash', 'bkash', 'nagad', 'bank'];

export interface KhataPdfOptions {
  /** When the khata copy was saved (an earlier copy); default = now (this phone's khata). */
  copyAt?: string | Date;
  /** "now" for tests. */
  now?: Date;
}

export function khataPdfTitle(shopName: string, at: Date = new Date()): string {
  return `jomarkhata-${safeShopName(shopName)}-${fileStamp(at)}`;
}

export function khataPdfHtml(data: AppDataSnapshot, opts: KhataPdfOptions = {}): string {
  const now = opts.now ?? new Date();
  const copyAt = opts.copyAt ? new Date(opts.copyAt) : now;
  const shop = data.businessProfile;
  const tk = (n: number) => esc(formatTaka(n));
  // like a paper khata: oldest first
  const byDate = <X extends { date: string }>(xs: X[]) => [...xs].sort((a, b) => Date.parse(a.date) - Date.parse(b.date));
  const sales = byDate(data.sales.filter((s) => s.status === 'active'));
  const purchases = byDate(data.purchases.filter((p) => p.status === 'active'));
  const expenses = byDate(data.expenses.filter((e) => e.status === 'active'));
  const dues = byDate(data.dueTransactions.filter((t) => t.status === 'active'));
  const parties = data.parties.filter((p) => !p.deletedAt);
  const partyName = new Map(data.parties.map((p) => [p.id, p.name]));
  const products = data.products.filter((p) => p.isActive);
  const sum = <X>(xs: X[], f: (x: X) => number) => xs.reduce((a, x) => a + f(x), 0);

  // money in hand per channel: opening + every active movement
  const balance: Record<PaymentChannel, number> = { ...shop.openingBalances };
  for (const m of data.moneyMovements) {
    if (m.status !== 'active') continue;
    balance[m.channel] = (balance[m.channel] ?? 0) + (m.direction === 'in' ? m.amount : -m.amount);
  }
  const receivable = sum(parties.filter((p) => p.balance > 0), (p) => p.balance);
  const payable = sum(parties.filter((p) => p.balance < 0), (p) => -p.balance);

  const items = (xs: { name: string; qty: number; unit?: string }[], fallback?: string) =>
    xs.length ? xs.map((i) => `${i.name} × ${formatBanglaNumber(i.qty)}${i.unit ? ` ${i.unit}` : ''}`).join(', ') : (fallback ?? '');

  const table = (tone: string, title: string, head: string[], rows: string[][], foot?: string[]) => {
    const th = head.map((h) => `<th>${esc(h)}</th>`).join('');
    const body = rows.length
      ? rows.map((r) => `<tr>${r.map((c) => `<td>${c}</td>`).join('')}</tr>`).join('')
      : `<tr><td colspan="${head.length}" class="empty">কিছু লেখা নেই</td></tr>`;
    const tf = foot ? `<tfoot><tr>${foot.map((c) => `<td>${c}</td>`).join('')}</tr></tfoot>` : '';
    return `<section class="${tone}"><h2>${esc(title)} <small>${esc(formatBanglaNumber(rows.length))}টা</small></h2><table><thead><tr>${th}</tr></thead><tbody>${body}</tbody>${tf}</table></section>`;
  };

  const summary = `<section class="sum"><h2>সারসংক্ষেপ</h2><div class="cards">
<div><span>মোট বিক্রি</span><b>${tk(sum(sales, (s) => s.total))}</b></div>
<div><span>মোট কেনা</span><b>${tk(sum(purchases, (p) => p.total))}</b></div>
<div><span>মোট খরচ</span><b>${tk(sum(expenses, (e) => e.amount))}</b></div>
<div class="g"><span>${esc(T.receivable)}</span><b>${tk(receivable)}</b></div>
<div class="r"><span>${esc(T.payable)}</span><b>${tk(payable)}</b></div>
${CHANNELS.filter((c) => c === 'cash' || balance[c])
  .map((c) => `<div><span>${esc(getChannelLabel(c))}-এ আছে</span><b>${tk(balance[c] ?? 0)}</b></div>`)
  .join('')}
</div></section>`;

  const partyRows = parties
    .filter((p) => p.balance !== 0)
    .sort((a, b) => Math.abs(b.balance) - Math.abs(a.balance))
    .map((p) => [
      esc(p.name),
      esc(p.role === 'supplier' ? 'সাপ্লায়ার' : 'কাস্টমার'),
      esc(p.phone ? toBanglaDigits(p.phone) : ''),
      p.balance > 0 ? `<b class="gt">${tk(p.balance)}</b>` : '',
      p.balance < 0 ? `<b class="rt">${tk(-p.balance)}</b>` : '',
    ]);

  const saleRows = sales.map((s) => [
    esc(dmyTime(s.date)),
    esc(s.partyName || ''),
    esc(items(s.items, s.description || s.note)),
    tk(s.total),
    tk(s.paidAmount),
    s.dueAmount ? `<b class="gt">${tk(s.dueAmount)}</b>` : '',
  ]);
  const purchaseRows = purchases.map((p) => [
    esc(dmyTime(p.date)),
    esc(p.partyName || ''),
    esc(items(p.items, p.description || p.note)),
    tk(p.total),
    tk(p.paidAmount),
    p.dueAmount ? `<b class="rt">${tk(p.dueAmount)}</b>` : '',
  ]);
  const expenseRows = expenses.map((e) => [
    esc(dmyTime(e.date)),
    esc(e.category || ''),
    esc([e.title, e.note].filter(Boolean).join(' · ')),
    esc(getChannelLabel(e.paymentMethod)),
    tk(e.amount),
  ]);
  const dueRows = dues.map((t) => [
    esc(dmyTime(t.date)),
    esc(partyName.get(t.partyId) ?? ''),
    esc(dueLabel(t)),
    tk(t.amount),
    esc(t.note || ''),
  ]);
  const productRows = products.map((p) => [
    esc(p.name),
    esc(p.unit),
    tk(p.purchasePrice),
    tk(p.sellingPrice),
    p.stockQty <= p.lowStockThreshold ? `<b class="rt">${esc(formatBanglaNumber(p.stockQty))}</b>` : esc(formatBanglaNumber(p.stockQty)),
  ]);

  const who = [shop.ownerName, shop.phone && toBanglaDigits(shop.phone), shop.address].filter(Boolean).join(' · ');
  return `<!doctype html><html lang="bn"><head><meta charset="utf-8"><title>${esc(khataPdfTitle(shop.shopName, copyAt))}</title>
<style>
@page{size:A4;margin:11mm}
*{-webkit-print-color-adjust:exact;print-color-adjust:exact;box-sizing:border-box}
body{font-family:'Hind Siliguri','Noto Sans Bengali',sans-serif;color:#1a1a1a;margin:0;font-size:11px}
header{border-bottom:3px double #1f6f54;padding-bottom:6px;margin-bottom:10px}
h1{font-size:20px;margin:0;color:#1f6f54}header p{margin:2px 0;color:#444}
.stamp{display:inline-block;margin-top:4px;padding:2px 8px;border-radius:10px;background:#fff4d6;color:#7a5200;font-weight:700}
section{margin:0 0 12px;break-inside:auto}
h2{font-size:14px;margin:0;padding:5px 8px;border-radius:6px 6px 0 0;color:#fff}
h2 small{font-weight:400;opacity:.85;font-size:11px}
table{width:100%;border-collapse:collapse}
th,td{border:1px solid #c9c9c9;padding:3px 5px;text-align:left;vertical-align:top}
th{font-weight:700}
tbody tr:nth-child(even) td{background:#fafafa}
td:nth-last-child(-n+3),td:first-child{white-space:nowrap}
tfoot td{font-weight:700;background:#f0f0f0}
.empty{text-align:center;color:#888}
.gt{color:#0f7a3d}.rt{color:#b42318}
.sum h2{background:#1f6f54}.sum .cards{display:grid;grid-template-columns:repeat(4,1fr);gap:6px;padding:6px;border:1px solid #c9c9c9;border-top:0}
.cards div{border:1px solid #e2e2e2;border-radius:6px;padding:5px 7px}.cards span{display:block;color:#555}.cards b{font-size:13px}
.cards .g{background:#eaf7ef}.cards .r{background:#fdecec}
.due h2{background:#b7791f}.due th{background:#fdf3e1}
.sale h2{background:#15803d}.sale th{background:#e7f6ec}
.buy h2{background:#1d4ed8}.buy th{background:#e8eefc}
.exp h2{background:#b42318}.exp th{background:#fdecec}
.coll h2{background:#7c3aed}.coll th{background:#f1eafd}
.stock h2{background:#3f3f9f}.stock th{background:#ececf8}
footer{margin-top:8px;color:#777;font-size:10px;text-align:center}
</style></head><body>
<header><h1>${esc(shop.shopName)}</h1>${who ? `<p>${esc(who)}</p>` : ''}
<span class="stamp">খাতার সময়: ${esc(dmyTime(copyAt))}</span></header>
${summary}
${table('due', 'বাকির খাতা', ['নাম', 'ধরন', 'মোবাইল', T.receivable, T.payable], partyRows, ['মোট', '', '', `<b class="gt">${tk(receivable)}</b>`, `<b class="rt">${tk(payable)}</b>`])}
${table('sale', 'বিক্রির খাতা', ['তারিখ', 'কাস্টমার', 'কী বিক্রি', 'মোট', 'জমা', 'বাকি'], saleRows, ['মোট', '', '', tk(sum(sales, (s) => s.total)), tk(sum(sales, (s) => s.paidAmount)), tk(sum(sales, (s) => s.dueAmount))])}
${table('buy', 'কেনার খাতা', ['তারিখ', 'সাপ্লায়ার', 'কী কেনা', 'মোট', 'দেওয়া', T.payable], purchaseRows, ['মোট', '', '', tk(sum(purchases, (p) => p.total)), tk(sum(purchases, (p) => p.paidAmount)), tk(sum(purchases, (p) => p.dueAmount))])}
${table('exp', 'খরচের খাতা', ['তারিখ', 'খাত', 'বিবরণ', 'মাধ্যম', 'টাকা'], expenseRows, ['মোট', '', '', '', tk(sum(expenses, (e) => e.amount))])}
${table('coll', 'বাকি ও আদায়ের হিসাব', ['তারিখ', 'নাম', 'কী হলো', 'টাকা', 'নোট'], dueRows)}
${table('stock', 'পণ্য ও স্টক', ['পণ্য', 'একক', 'কেনা দাম', 'বিক্রি দাম', 'স্টকে আছে'], productRows)}
<footer>জমারখাতা · তৈরি ${esc(dmyTime(now))}</footer>
</body></html>`;
}
