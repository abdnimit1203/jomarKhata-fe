/**
 * Ledger write module (architecture review 2026-12-01, candidate 1).
 *
 * Interface: `ledgerTransaction(db, tables, body)`. Run every ledger mutation through it. Inside one
 * Dexie transaction it runs `body`, then marks every ledger row that `body` wrote, and every audit
 * log row it added, as pending in `pendingRows` ("table/id" + a fresh `at`): what this device still
 * has to put online (efficient sync, lib/deltaSync.ts). A method can't forget a linked row (money
 * movement, due transaction, stock movement, product, party): the marks follow what was written.
 *
 * Lighter outbox (EFFICIENT_SYNC_PLAN step 2, 04/12): this used to copy each written row in full into
 * `syncQueue` (more than half of a khata's size). `pendingRows` keeps only "table/id"; the row is
 * read when sending and the mark is removed once it is online. `syncQueue` is no longer written.
 *
 * Offline-first rules kept: one transaction per user action; the marks are written in the same
 * transaction as the data, so both commit or neither does. Restore/clear/seed/pulled rows do NOT use
 * this, so they never become pending.
 */
import Dexie from 'dexie';
import type { DBCoreMutateRequest, Table } from 'dexie';
import type { PendingRow, SyncQueueItem } from '@/types/domain';

/** Ledger tables (→ their old outbox entity type). Rows of other tables are never marked, except audit logs. */
export const LEDGER_ENTITY: Record<string, SyncQueueItem['entityType']> = {
  businessProfile: 'business_profile',
  parties: 'party',
  products: 'product',
  sales: 'sale',
  purchases: 'purchase',
  moneyMovements: 'money_movement',
  dueTransactions: 'due_transaction',
  expenses: 'expense',
  stockMovements: 'stock_movement',
};

/** Audit log rows go online too. */
const AUDIT_TABLE = 'auditLogs';

/** "table/id" → [table, id] of every ledger / audit row written in one transaction */
type TxLog = Map<string, [string, string]>;
const logs = new WeakMap<object, TxLog>();

let atCounter = 0;
/** A new value on every write (equality only): time + a counter for writes in the same millisecond. */
function freshAt(): string {
  return `${new Date().toISOString()}#${++atCounter}`;
}

function idsOf(req: DBCoreMutateRequest): unknown[] {
  if (req.type !== 'add' && req.type !== 'put') return [];
  return req.keys ?? req.values.map((v) => (v as { id?: unknown } | null)?.id);
}

/** Install once per database instance (JomarkhataDB constructor). */
export function installLedgerOutbox(db: Dexie) {
  db.use({
    stack: 'dbcore',
    name: 'jkLedgerOutbox',
    create(down) {
      return {
        ...down,
        table(name) {
          const table = down.table(name);
          if (!(name in LEDGER_ENTITY) && name !== AUDIT_TABLE) return table;
          return {
            ...table,
            mutate(req) {
              // Keyed by the Dexie transaction of the current zone: the same object ledgerTransaction
              // receives. Outside a transaction there is nothing to log.
              const trans = Dexie.currentTransaction as object | null;
              if (trans && (req.type === 'add' || req.type === 'put')) {
                let log = logs.get(trans);
                if (!log) logs.set(trans, (log = new Map()));
                for (const id of idsOf(req)) if (typeof id === 'string') log.set(`${name}/${id}`, [name, id]);
              }
              return table.mutate(req);
            },
          };
        },
      };
    },
  });
}

async function markPending(db: Dexie, trans: object): Promise<void> {
  const log = logs.get(trans);
  if (!log) return;
  const pending: PendingRow[] = [];
  for (const [key, [table, id]] of log) {
    if (table !== AUDIT_TABLE && !(await db.table(table).get(id))) continue;
    pending.push({ key, table, id, at: freshAt() });
  }
  if (pending.length) await db.table('pendingRows').bulkPut(pending);
  logs.delete(trans);
}

/**
 * One user action = one transaction. `tables` = the tables `body` touches; the audit log and
 * `pendingRows` are added automatically. Returns what `body` returns.
 */
export async function ledgerTransaction<T>(db: Dexie, tables: Table[], body: () => Promise<T>): Promise<T> {
  const all = [...new Set<Table>([...tables, db.table('auditLogs'), db.table('pendingRows')])];
  return db.transaction('rw', all, async (tx) => {
    const result = await body();
    await markPending(db, tx as unknown as object);
    return result;
  });
}
