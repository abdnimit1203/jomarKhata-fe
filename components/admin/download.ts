/**
 * Admin downloads (owner, 01/12/2026): the list as it is filtered right now, ALL pages, as a file.
 *  - JSON for bug reports (long multi-line Bangla text survives; easy to hand to the developer)
 *  - CSV for users / payments (opens in Excel; the BOM keeps Bangla readable)
 * Browser-only, nothing stored. File names use dd-mm-yyyy (owner's date rule).
 */
import { adminFetch } from './adminApi';

const MAX_PAGES = 200; // 30 per page → 6,000 rows; more than enough for now

/** Every page of a paged admin list (`total`, `pageSize`, rows under `key`). */
export async function fetchAllPages<T>(path: string, params: Record<string, string>, key: string): Promise<T[]> {
  const out: T[] = [];
  for (let page = 1; page <= MAX_PAGES; page++) {
    const qs = new URLSearchParams({ ...params, page: String(page) });
    const r = await adminFetch<Record<string, unknown> & { total: number; pageSize: number }>(`${path}?${qs}`);
    const rows = (r[key] as T[]) ?? [];
    out.push(...rows);
    if (rows.length === 0 || out.length >= r.total || rows.length < r.pageSize) break;
  }
  return out;
}

export function fileDate(d = new Date()): string {
  const p = (n: number) => String(n).padStart(2, '0');
  return `${p(d.getDate())}-${p(d.getMonth() + 1)}-${d.getFullYear()}`;
}

/** dd/MM/yyyy with English digits (Excel can sort and filter it). */
export function csvDate(d: string | Date | null | undefined): string {
  if (!d) return '';
  const x = new Date(d);
  if (Number.isNaN(x.getTime())) return '';
  const p = (n: number) => String(n).padStart(2, '0');
  return `${p(x.getDate())}/${p(x.getMonth() + 1)}/${x.getFullYear()}`;
}

function save(name: string, text: string, type: string) {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function downloadJson(name: string, data: unknown) {
  save(name, JSON.stringify(data, null, 2), 'application/json;charset=utf-8');
}

/** One CSV cell: quoted when it holds a comma, quote or line break. */
export function csvCell(v: unknown): string {
  const s = v == null ? '' : v instanceof Date ? v.toISOString() : String(v);
  return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export function toCsv<T>(rows: T[], columns: [header: string, value: (r: T) => unknown][]): string {
  const lines = [columns.map(([h]) => csvCell(h)).join(',')];
  for (const r of rows) lines.push(columns.map(([, f]) => csvCell(f(r))).join(','));
  return lines.join('\r\n');
}

export function downloadCsv<T>(name: string, rows: T[], columns: [string, (r: T) => unknown][]) {
  // BOM: Excel otherwise reads UTF-8 Bangla as garbage
  save(name, String.fromCharCode(0xfeff) + toCsv(rows, columns), 'text/csv;charset=utf-8');
}
