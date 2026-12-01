/**
 * Architecture review 2026-12-01, candidate 2: whether an action writes is declared on the action
 * (`writes()` in lib/actions.ts), not guessed from its name. Behaviour must match the old rule.
 */
import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { guardActions, isWrite, writes } from '@/lib/actions';

const opts = (canWrite: boolean) => ({
  canWrite: () => canWrite,
  readOnlyMessage: 'READ ONLY',
  around: <R,>(_n: string, run: () => Promise<R>) => run(),
  toError: (e: unknown) => new Error(`friendly: ${(e as Error).message}`),
});

describe('action runner', () => {
  const actions = {
    addThing: writes(async (n: number) => n * 2),
    // a write whose name no longer matches the old regex: still blocked
    renamedSave: writes(async () => 'saved'),
    readThing: async () => 'read',
    boom: writes(async () => {
      throw new Error('db');
    }),
  };

  it('read-only: writes are blocked, reads still work', async () => {
    const a = guardActions(actions, opts(false));
    await expect(a.addThing(2)).rejects.toThrow('READ ONLY');
    await expect(a.renamedSave()).rejects.toThrow('READ ONLY');
    await expect(a.readThing()).resolves.toBe('read');
  });

  it('can write: results pass through, errors become friendly', async () => {
    const a = guardActions(actions, opts(true));
    await expect(a.addThing(21)).resolves.toBe(42);
    await expect(a.boom()).rejects.toThrow('friendly: db');
    expect(isWrite(actions.addThing)).toBe(true);
    expect(isWrite(actions.readThing)).toBe(false);
  });

  it('the context marks exactly the actions the old name rule blocked', () => {
    const src = fs.readFileSync(path.join(process.cwd(), 'context/JomarkhataContext.tsx'), 'utf8');
    const block = src.slice(src.indexOf('const actions = useMemo(() => {'), src.indexOf('const safeActions'));
    const names = [...block.matchAll(/^ {6}([a-zA-Z]+): /gm)].map((m) => m[1]);
    const declaredWrites = [...block.matchAll(/^ {6}([a-zA-Z]+): (?:save|writes)\(/gm)].map((m) => m[1]).sort();
    const OLD_RULE = /^(create|edit|void|record|update|adjust|set|restore|clear|delete)/;
    expect(names.length).toBeGreaterThan(30);
    expect(declaredWrites).toEqual(names.filter((n) => OLD_RULE.test(n)).sort());
  });
});
