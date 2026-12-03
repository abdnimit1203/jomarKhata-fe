/**
 * Day-by-day report (owner 29/11: CSV is too hard for shopkeepers — give a PDF).
 * Rows: date · sale · due collected · new due given · expense · purchase · start/end cash, plus a total.
 * The PDF is the phone's own "Save as PDF" from a print-ready page (no library, works offline).
 */
import { openingBalancesAt, type DateRange } from '@/services/financeCalculator';
import { formatBanglaDate, formatBanglaDateTime, formatBanglaNumber, formatTaka, getLocalDateKey } from '@/lib/format';
import type { AppDataSnapshot } from '@/services/jomarkhataService';
import type { UnifiedLedgerItem } from '@/types/domain';

export interface DailyRow {
  key: string;
  date: Date;
  sales: number;
  collected: number;
  dueGiven: number;
  expenses: number;
  purchases: number;
  openCash: number;
  closeCash: number;
}

const MAX_DAYS = 400;

export function buildDailyRows(data: AppDataSnapshot, range: DateRange): DailyRow[] {
  const today = new Date();
  let start = range.start;
  if (!start) {
    const dates = [...data.sales, ...data.expenses, ...data.purchases].map((r) => Date.parse(r.date)).filter(Number.isFinite);
    start = dates.length ? new Date(Math.min(...dates)) : today;
  }
  const end = range.end && range.end < today ? range.end : today;
  const first = new Date(start.getFullYear(), start.getMonth(), start.getDate());
  const rows: DailyRow[] = [];
  const byKey = new Map<string, DailyRow>();
  for (let d = new Date(first); d <= end && rows.length < MAX_DAYS; d.setDate(d.getDate() + 1)) {
    const day = new Date(d);
    const row: DailyRow = { key: getLocalDateKey(day.toISOString()), date: day, sales: 0, collected: 0, dueGiven: 0, expenses: 0, purchases: 0, openCash: 0, closeCash: 0 };
    rows.push(row);
    byKey.set(row.key, row);
  }
  if (!rows.length) return rows;

  const at = (iso: string) => byKey.get(getLocalDateKey(iso));
  for (const s of data.sales) if (s.status === 'active') { const r = at(s.date); if (r) r.sales += s.total; }
  for (const e of data.expenses) if (e.status === 'active') { const r = at(e.date); if (r) r.expenses += e.amount; }
  for (const p of data.purchases) if (p.status === 'active') { const r = at(p.date); if (r) r.purchases += p.total; }
  for (const m of data.moneyMovements) {
    if (m.status !== 'active' || m.direction !== 'in' || m.sourceType !== 'customer_collection') continue;
    const r = at(m.date);
    if (r) r.collected += m.amount;
  }
  for (const t of data.dueTransactions) {
    if (t.status !== 'active' || t.direction !== 'given' || (t.source !== 'sale' && t.source !== 'manual_due')) continue;
    const r = at(t.date);
    if (r) r.dueGiven += t.amount;
  }

  // start cash of day 1, then walk forward with each day's cash movements
  let cash = openingBalancesAt(data.businessProfile, data.moneyMovements, rows[0].date).cash;
  const cashDelta = new Map<string, number>();
  for (const m of data.moneyMovements) {
    if (m.status !== 'active' || m.channel !== 'cash') continue;
    const k = getLocalDateKey(m.date);
    cashDelta.set(k, (cashDelta.get(k) ?? 0) + (m.direction === 'in' ? m.amount : -m.amount));
  }
  for (const r of rows) {
    r.openCash = cash;
    cash += cashDelta.get(r.key) ?? 0;
    r.closeCash = cash;
  }
  return rows;
}

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);

export function dailyReportHtml(shopName: string, periodLabel: string, rows: DailyRow[]): string {
  const sum = (k: keyof DailyRow) => rows.reduce((a, r) => a + (r[k] as number), 0);
  const tk = (n: number) => esc(formatTaka(n));
  const body = rows
    .map(
      (r) =>
        `<tr><td>${esc(formatBanglaDate(r.date.toISOString()))}</td><td>${tk(r.sales)}</td><td>${tk(r.collected)}</td><td>${tk(r.dueGiven)}</td><td>${tk(r.expenses)}</td><td>${tk(r.purchases)}</td><td>${tk(r.openCash)}</td><td>${tk(r.closeCash)}</td></tr>`
    )
    .join('');
  const last = rows[rows.length - 1];
  return `<!doctype html><html lang="bn"><head><meta charset="utf-8"><title>${esc(shopName)} - রিপোর্ট</title>
<style>
@page{size:A4;margin:12mm}
body{font-family:'Hind Siliguri','Noto Sans Bengali',sans-serif;color:#111;margin:0}
h1{font-size:18px;margin:0}p{margin:2px 0 10px;font-size:12px;color:#444}
table{width:100%;border-collapse:collapse;font-size:11px}
th,td{border:1px solid #bbb;padding:4px 5px;text-align:right;white-space:nowrap}
th{background:#e8f3ee}td:first-child,th:first-child{text-align:left}
tfoot td{font-weight:700;background:#f3f3f3}
</style></head><body>
<h1>${esc(shopName)}: দিনভিত্তিক হিসাব</h1>
<p>সময়: ${esc(periodLabel)} · তৈরি: ${esc(formatBanglaDate(new Date().toISOString()))} · জমারখাতা</p>
<table><thead><tr><th>তারিখ</th><th>বিক্রি</th><th>বাকি আদায়</th><th>নতুন বাকি দেওয়া</th><th>খরচ</th><th>কেনা</th><th>শুরুর ক্যাশ</th><th>শেষের ক্যাশ</th></tr></thead>
<tbody>${body}</tbody>
<tfoot><tr><td>মোট</td><td>${tk(sum('sales'))}</td><td>${tk(sum('collected'))}</td><td>${tk(sum('dueGiven'))}</td><td>${tk(sum('expenses'))}</td><td>${tk(sum('purchases'))}</td><td>${tk(rows[0]?.openCash ?? 0)}</td><td>${tk(last?.closeCash ?? 0)}</td></tr></tfoot>
</table></body></html>`;
}

/** Opens the phone's print screen for the page; there the owner picks "Save as PDF" or shares it. */
export function printHtml(html: string): void {
  const frame = document.createElement('iframe');
  frame.setAttribute('aria-hidden', 'true');
  frame.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0';
  document.body.appendChild(frame);
  const doc = frame.contentDocument!;
  doc.open();
  doc.write(html);
  doc.close();
  setTimeout(() => {
    frame.contentWindow?.focus();
    frame.contentWindow?.print();
    setTimeout(() => frame.remove(), 60_000);
  }, 300);
}

export function ledgerReportHtml(shopName: string, periodLabel: string, items: UnifiedLedgerItem[]): string {
  const body = items
    .map((item) => {
      const amountText =
        item.sourceType === 'transfer'
          ? `${formatBanglaNumber(item.qty ?? 0)} ${item.unit || 'টি'}`
          : formatTaka(item.amount);
      return `<tr><td>${esc(formatBanglaDateTime(item.date))}</td><td>${esc(item.title)}</td><td>${esc(item.subtitle)}</td><td>${esc(item.badgeText ?? '')}</td><td>${esc(amountText)}</td></tr>`;
    })
    .join('');

  return `<!doctype html><html lang="bn"><head><meta charset="utf-8"><title>${esc(shopName)} - লেনদেন</title>
<style>
@page{size:A4;margin:12mm}
body{font-family:'Hind Siliguri','Noto Sans Bengali',sans-serif;color:#111;margin:0}
h1{font-size:18px;margin:0}p{margin:2px 0 10px;font-size:12px;color:#444}
table{width:100%;border-collapse:collapse;font-size:11px}
th,td{border:1px solid #bbb;padding:4px 6px;text-align:left;vertical-align:top}
th{background:#e8f3ee}
td:last-child,th:last-child{text-align:right;white-space:nowrap}
</style></head><body>
<h1>${esc(shopName)}: সব লেনদেন</h1>
<p>সময়: ${esc(periodLabel)} · মোট: ${esc(formatBanglaNumber(items.length))} টি · তৈরি: ${esc(formatBanglaDate(new Date().toISOString()))} · জমারখাতা</p>
<table><thead><tr><th>তারিখ ও সময়</th><th>নাম / শিরোনাম</th><th>বিবরণ</th><th>ধরন / মাধ্যম</th><th>পরিমাণ / টাকা</th></tr></thead>
<tbody>${body || '<tr><td colspan="5" style="text-align:center">কোনো লেনদেন নেই</td></tr>'}</tbody>
</table></body></html>`;
}

export function dailyRowsCsv(rows: DailyRow[]): string {
  const head = ['তারিখ', 'বিক্রি', 'বাকি আদায়', 'নতুন বাকি দেওয়া', 'খরচ', 'কেনা', 'শুরুর ক্যাশ', 'শেষের ক্যাশ'];
  const sum = (k: keyof DailyRow) => rows.reduce((a, r) => a + (r[k] as number), 0);
  const lines = rows.map((r) => [`"${formatBanglaDate(r.date.toISOString())}"`, r.sales, r.collected, r.dueGiven, r.expenses, r.purchases, r.openCash, r.closeCash].join(','));
  lines.push(['মোট', sum('sales'), sum('collected'), sum('dueGiven'), sum('expenses'), sum('purchases'), rows[0]?.openCash ?? 0, rows[rows.length - 1]?.closeCash ?? 0].join(','));
  return '﻿' + [head.join(','), ...lines].join('\n');
}
