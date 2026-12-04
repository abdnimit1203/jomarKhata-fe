/**
 * Counts every write to the khata's own tables (architecture plan 1ঘ, 2026-12-04).
 *
 * Why: bringing in a newer online copy replaces the whole khata. On a slow net the download takes a
 * while, and the shopkeeper may write an entry meanwhile; that entry must never be wiped. The pull
 * remembers `khataWriteCount()` when it decided "this phone has nothing new", and the restore checks
 * it again as the FIRST step inside its own transaction (`restoreBackup(..., { unchangedSince })`).
 * IndexedDB runs overlapping read-write transactions one after another, so a write either finished
 * before that check (→ counted → the pull is cancelled) or runs after the restore (→ it is written
 * into the restored khata). No gap.
 *
 * Every write path goes through Dexie's DBCore, so no service method can forget to count.
 */
import type Dexie from 'dexie';

let writes = 0;

/** Writes to the khata so far in this app session (only compared, never shown). */
export function khataWriteCount(): number {
  return writes;
}

/** Install once per database instance (JomarkhataDB constructor). */
export function installWriteCounter(db: Dexie) {
  db.use({
    stack: 'dbcore',
    name: 'jkWriteCounter',
    create(down) {
      return {
        ...down,
        table(name) {
          const table = down.table(name);
          if (name === 'appMeta' || name === 'syncQueue' || name === 'pendingRows') return table; // settings / outbox, not the khata
          return {
            ...table,
            mutate(req) {
              writes++;
              return table.mutate(req);
            },
          };
        },
      };
    },
  });
}
