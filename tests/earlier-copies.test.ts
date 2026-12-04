/**
 * "আগের হিসাব" (FE-1 Q15, EFFICIENT_SYNC_PLAN step 3): an earlier copy = its full copy + the pieces
 * after it, joined; bringing one back sends this phone's unsent entries first, then resets.
 */
import fs from 'node:fs';
import path from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { buildBackupFile, type BackupData } from '@/lib/backup';

vi.mock('@/lib/auth-firebase', () => ({ currentIdToken: async () => 'JK-1' }));

type Row = Record<string, unknown> & { id: string };
const T = '2026-12-03T10:00:00.000Z';
let inv = 5000;
const sale = (id: string): Row => ({ id, invoiceNo: `INV-${++inv}`, status: 'active', revision: 1, items: [], total: 100, paidAmount: 100, dueAmount: 0, createdAt: T, updatedAt: T });
const khata = (sales: Row[]): BackupData => ({
  businessProfile: { id: 'default', shopName: 'রহিম স্টোর', updatedAt: T },
  parties: [], products: [], sales, purchases: [], moneyMovements: [], dueTransactions: [], expenses: [], stockMovements: [], auditLogs: [], syncQueue: [],
});
const read = (p: string) => fs.readFileSync(path.join(process.cwd(), p), 'utf8');

function serve(routes: Record<string, unknown>) {
  vi.stubEnv('NEXT_PUBLIC_API_URL', 'https://api.test');
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string) => {
      const body = routes[new URL(url).pathname];
      return new Response(JSON.stringify(body ?? { error: 'not_found', message: 'নেই' }), { status: body ? 200 : 404, headers: { 'content-type': 'application/json' } });
    }),
  );  vi.resetModules(); // API_URL is read when the module loads
}
afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe('earlier copies', () => {
  it('a copy kept before a reset comes back whole: full copy + its pieces joined', async () => {
    const { buildPiece } = await import('@/lib/deltaSync');
    const later = khata([sale('s1'), sale('s2'), sale('s3')]);
    const p1 = buildPiece(later, [{ key: 'sales/s2', table: 'sales', id: 's2', at: '1' }]).piece;
    const p2 = buildPiece(later, [{ key: 'sales/s3', table: 'sales', id: 's3', at: '2' }]).piece;
    serve({
      '/me/copies': { copies: [{ id: 'c1', reason: 'reset', savedAt: T, entries: 1, dataAt: T, shopName: 'রহিম স্টোর', pieces: 2 }] },
      '/me/copies/c1': {
        id: 'c1', reason: 'reset', encoding: 'plain', payload: await buildBackupFile(khata([sale('s1')]), 5),
        pieces: [{ seq: 1, encoding: 'plain', payload: JSON.stringify(p1) }, { seq: 2, encoding: 'plain', payload: JSON.stringify(p2) }],
      },
    });
    const { listEarlierCopies, downloadEarlierCopy } = await import('@/lib/earlierCopies');
    expect((await listEarlierCopies()).map((c) => c.id)).toEqual(['c1']);
    const { text, data } = await downloadEarlierCopy('c1');
    expect((data.sales as Row[]).map((r) => r.id).sort()).toEqual(['s1', 's2', 's3']);
    const { parseBackup } = await import('@/lib/backup');
    expect(((await parseBackup(text)).data.sales as Row[]).length).toBe(3); // a valid, checksummed khata file
  });

  it('a day copy without pieces is used as it is', async () => {
    const file = await buildBackupFile(khata([sale('d1')]), 5);
    serve({ '/me/copies/c2': { id: 'c2', reason: 'day', encoding: 'plain', payload: file, pieces: [] } });
    const { downloadEarlierCopy } = await import('@/lib/earlierCopies');
    expect((await downloadEarlierCopy('c2')).text).toBe(file);
  });
});

describe('wiring', () => {
  it('Settings: unsent entries go first, then the copy replaces the khata here and everywhere (reset)', () => {
    const src = read('components/settings/EarlierCopies.tsx');
    expect(src).toMatch(/await actions\.syncOnline\(\);[\s\S]{0,200}await actions\.applyNewerCloudCopy\(picked\.text[\s\S]{0,200}khataWasReset\(\);/);
    expect(read('components/settings/BackupSection.tsx')).toMatch(/<EarlierCopies \/>/);
  });

  it('the shopkeeper never reads "ব্যাকআপ" or "অনলাইন" there (Q15)', () => {
    const code = read('components/settings/EarlierCopies.tsx').replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '');
    expect(code).not.toMatch(/ব্যাকআপ|অনলাইন/);
    expect(code).toContain('আগের হিসাব');
    expect(read('lib/earlierCopies.ts')).not.toMatch(/: '.*(ব্যাকআপ|অনলাইন).*'/);
  });

  it('admin: list + bring back, always asked first', () => {
    const src = read('components/admin/AdminUserDetail.tsx');
    expect(src).toMatch(/<EarlierCopiesAdmin accountId=\{accountId\} \/>/);
    expect(src).toMatch(/\$\{base\}\/\$\{ask\.id\}\/restore/);
    expect(src).toMatch(/title=\{tr\('এই হিসাব ফেরত দেবেন\?'\)\}/);
  });
});
