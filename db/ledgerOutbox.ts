/**
 * Ledger write module (architecture review 2026-12-01, candidate 1).
 *
 * Interface: `ledgerTransaction(db, tables, body)`. Run every ledger mutation through it. Inside one
 * Dexie transaction it runs `body`, then puts every ledger row that `body` wrote into the outbox
 * (`syncQueue`) with its FINAL state read back from the database. A method can no longer forget a
 * linked row (money movement, due transaction, stock movement, product, party), and can no longer
 * queue a stale copy: the outbox follows what was actually written.
 *
 * How: a DBCore middleware remembers, per Dexie transaction, which ledger rows were written and
 * which outbox items were added. At the end of `body` each written row ends up with exactly ONE
 * outbox item for this action (an explicit `enqueueSyncMutation` item is overwritten with the final
 * state; extra explicit items for the same row are removed).
 *
 * Efficient sync step 2গ (04/12): the same written rows, plus the audit log rows, are also marked in
 * `pendingRows` ("table/id", a fresh `at`): what this device still has to put online. Only here:
 * restore, join and pulled pieces write outside ledgerTransaction, so they never become pending.
 *
 * Offline-first rules kept: one transaction per user action; the outbox is written in the same
 * transaction as the data, so both commit or neither does. Restore/clear/seed do NOT use this.
 */
import Dexie from 'dexie';
import type { DBCoreMutateRequest, Table } from 'dexie';
import type { PendingRow, SyncQueueItem } from '@/types/domain';
import { generateId } from '@/lib/format';

/** Ledger table → outbox entity type. Tables not listed here are never queued. */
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

interface TxLog {
  /** "table/id" → [table, id] of every ledger row written in this transaction */
  written: Map<string, [string, string]>;
  /** entity id → outbox item ids added for it in this transaction */
  queued: Map<string, string[]>;
  /** ids of audit log rows added in this transaction (pending, never queued in the outbox) */
  audits: Set<string>;
}

/** Audit log rows go online too (pendingRows), but never into the outbox. */
const AUDIT_TABLE = 'auditLogs';
let atCounter = 0;
/** A new value on every write (equality only): time + a counter for writes in the same millisecond. */
function freshAt(): string {
  return `${new Date().toISOString()}#${++atCounter}`;
}

const logs = new WeakMap<object, TxLog>();

function logFor(trans: object): TxLog {
  let log = logs.get(trans);
  if (!log) logs.set(trans, (log = { written: new Map(), queued: new Map(), audits: new Set() }));
  return log;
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
          if (!(name in LEDGER_ENTITY) && name !== 'syncQueue' && name !== AUDIT_TABLE) return table;
          return {
            ...table,
            mutate(req) {
              // Keyed by the Dexie transaction of the current zone: the same object ledgerTransaction
              // receives. Outside a transaction there is nothing to log.
              const trans = Dexie.currentTransaction as object | null;
              if (trans && (req.type === 'add' || req.type === 'put')) {
                const log = logFor(trans);
                if (name === 'syncQueue') {
                  for (const v of req.values) {
                    const item = v as { entityId?: unknown; id?: unknown } | null;
                    if (typeof item?.entityId !== 'string' || typeof item.id !== 'string') continue;
                    const list = log.queued.get(item.entityId) ?? [];
                    if (!list.includes(item.id)) list.push(item.id);
                    log.queued.set(item.entityId, list);
                  }
                } else if (name === AUDIT_TABLE) {
                  for (const id of idsOf(req)) if (typeof id === 'string') log.audits.add(id);
                } else {
                  for (const id of idsOf(req)) if (typeof id === 'string') log.written.set(`${name}/${id}`, [name, id]);
                }
              }
              return table.mutate(req);
            },
          };
        },
      };
    },
  });
}

async function flushOutbox(db: Dexie, trans: object): Promise<void> {
  const log = logs.get(trans);
  if (!log) return;
  const outbox = db.table('syncQueue');
  const pending: PendingRow[] = [];
  const mark = (table: string, id: string) => pending.push({ key: `${table}/${id}`, table, id, at: freshAt() });
  for (const id of log.audits) mark(AUDIT_TABLE, id);
  for (const [table, id] of log.written.values()) {
    const row = (await db.table(table).get(id)) as { status?: string; revision?: unknown } | undefined;
    if (!row) continue;
    mark(table, id);
    const [keep, ...extra] = log.queued.get(id) ?? [];
    if (extra.length) await outbox.bulkDelete(extra);
    const opId = keep ?? generateId();
    await outbox.put({
      id: opId,
      entityType: LEDGER_ENTITY[table],
      entityId: id,
      operation: row.status === 'voided' ? 'void' : 'upsert',
      payload: JSON.stringify(row),
      queuedAt: new Date().toISOString(),
      syncStatus: 'pending',
      opId,
      tenantId: null,
      baseRevision: typeof row.revision === 'number' ? row.revision : null,
      status: 'pending',
      retryCount: 0,
      lastAttemptAt: null,
      lastError: null,
    } satisfies SyncQueueItem);
  }
  if (pending.length) await db.table('pendingRows').bulkPut(pending);
  logs.delete(trans);
}

/**
 * One user action = one transaction. `tables` = the tables `body` touches; the audit log and the
 * outbox (and `pendingRows`) are added automatically. Returns what `body` returns.
 */
export async function ledgerTransaction<T>(db: Dexie, tables: Table[], body: () => Promise<T>): Promise<T> {
  const all = [...new Set<Table>([...tables, db.table('auditLogs'), db.table('syncQueue'), db.table('pendingRows')])];
  return db.transaction('rw', all, async (tx) => {
    const result = await body();
    await flushOutbox(db, tx as unknown as object);
    return result;
  });
}
