/**
 * Action runner (architecture review 2026-12-01, candidate 2).
 *
 * Every owner action in the context goes through `guardActions`: read-only guard, timing, and a
 * friendly error. Whether an action WRITES is declared on the action itself with `writes(fn)`,
 * never guessed from its name (before: a regex on the action's name, so renaming an action could
 * silently stop blocking it when the subscription had expired).
 */

export type Action = (...args: any[]) => Promise<any>;

const WRITES = Symbol('jk.writes');

/** Marks an action as one that changes the khata (blocked while read-only). */
export function writes<F extends Action>(fn: F): F {
  (fn as unknown as Record<symbol, boolean>)[WRITES] = true;
  return fn;
}

export function isWrite(fn: unknown): boolean {
  return typeof fn === 'function' && (fn as unknown as Record<symbol, boolean>)[WRITES] === true;
}

export interface GuardOptions {
  /** Read at call time (when the owner taps), not when the actions are built. */
  canWrite: () => boolean;
  readOnlyMessage: string;
  /** Wraps the run, e.g. for timing. */
  around: <R>(name: string, run: () => Promise<R>) => Promise<R>;
  toError: (err: unknown) => Error;
}

/** Same actions, same signatures; writes are blocked while read-only and every error is friendly. */
export function guardActions<T extends Record<string, Action>>(actions: T, opts: GuardOptions): T {
  const out: Record<string, Action> = {};
  for (const [name, fn] of Object.entries(actions)) {
    const write = isWrite(fn);
    out[name] = async (...args: unknown[]) => {
      if (write && !opts.canWrite()) throw new Error(opts.readOnlyMessage);
      try {
        return await opts.around(name, () => fn(...args));
      } catch (err) {
        throw opts.toError(err);
      }
    };
  }
  return out as T;
}
