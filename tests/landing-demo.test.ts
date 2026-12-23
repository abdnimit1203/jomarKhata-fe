import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { DEMO_START, demoAmount, demoOnline, writeDemo } from '@/lib/demoKhata';

const read = (p: string) => fs.readFileSync(path.join(process.cwd(), p), 'utf8');

describe('landing: try-it khata', () => {
  it('sums follow the app: credit is a sale without cash, collecting moves due to cash', () => {
    let k = writeDemo(DEMO_START, 'sale', 100, true);
    expect([k.cash, k.due, k.sales]).toEqual([1600, 500, 1100]);
    k = writeDemo(k, 'due', 500, true);
    expect([k.cash, k.due, k.sales]).toEqual([1600, 1000, 1600]);
    k = writeDemo(k, 'collect', 1000, true);
    expect([k.cash, k.due, k.sales]).toEqual([2600, 0, 1600]);
    k = writeDemo(k, 'expense', 100, true);
    expect([k.cash, k.expense]).toEqual([2500, 100]);
  });
  it('never collects more than is owed or spends more than there is', () => {
    expect(demoAmount(DEMO_START, 'collect', 1000)).toBe(500);
    const none = { ...DEMO_START, due: 0, cash: 0 };
    expect(writeDemo(none, 'collect', 100, true)).toBe(none);
    expect(writeDemo(none, 'expense', 100, true)).toBe(none);
  });
  it('written offline → waits on the phone, copied when the internet is back', () => {
    const k = writeDemo(DEMO_START, 'sale', 100, false);
    expect(k.lines[0].waiting).toBe(true);
    expect(demoOnline(k).lines.some((l) => l.waiting)).toBe(false);
  });
  it('stays light: no storage, server or animation library, styles not loaded by the app', () => {
    const src = ['lib/demoKhata.ts', 'components/landing/LandingDemo.tsx', 'components/landing/LandingNav.tsx', 'components/landing/DueCalculator.tsx'].map(read).join('\n');
    expect(src).not.toMatch(/localStorage|fetch\(|dexie|framer|from 'motion|gsap|addEventListener\('scroll'/);
    expect(read('app/globals.css')).not.toMatch(/\.lp-/);
  });
});
