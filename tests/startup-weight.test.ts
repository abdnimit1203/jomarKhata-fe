/**
 * Keeps /app light to open on a cheap phone (owner rule, 06/12/2026: a heavy app is a dead app).
 * An animation library and the photo compressor once sat in the start-up code (56 KB gzip together).
 */
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const files = ['app', 'components', 'context', 'hooks', 'lib', 'services', 'db'].flatMap((dir) =>
  readdirSync(dir, { recursive: true, encoding: 'utf8' })
    .filter((f) => /\.tsx?$/.test(f))
    .map((f) => join(dir, f)),
);
/** Files with a normal (start-up) import of the package; `await import()` and `import type` are fine. */
const staticImports = (pkg: string) =>
  files.filter((f) => new RegExp(`^import (?!type )[^;]*from ['"]${pkg}(/[^'"]*)?['"]`, 'm').test(readFileSync(f, 'utf8')));

describe('start-up weight', () => {
  it('finds the source files', () => expect(files.length).toBeGreaterThan(100));

  it.each(['motion', 'framer-motion', 'browser-image-compression', 'firebase', 'apexcharts'])(
    '%s is never part of the start-up code',
    (pkg) => expect(staticImports(pkg)).toEqual([]),
  );
});
