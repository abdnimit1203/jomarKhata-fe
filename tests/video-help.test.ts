/**
 * "▶ ভিডিও" on each page (owner, 01/12/2026; docs/plans/VIDEO_HELP_PLAN.md): one video per page,
 * opens YouTube, hidden offline or when no video is set; the list groups itself by page.
 */
import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { GROUP_ORDER, groupOf, placeForRoute, VIDEO_PLACES } from '@/lib/videoPlaces';

const read = (f: string) => fs.readFileSync(path.join(process.cwd(), f), 'utf8');

describe('video places', () => {
  it('each page maps to its own place; home and "সব লেনদেন" have none', () => {
    expect(placeForRoute('sales', false)).toBe('sale');
    expect(placeForRoute('purchases', false)).toBe('purchase');
    expect(placeForRoute('dues', false)).toBe('dues');
    expect(placeForRoute('dues', true)).toBe('party');
    expect(placeForRoute('dashboard', false)).toBeNull();
    expect(placeForRoute('ledger', false)).toBeNull();
  });

  it('the list groups itself from the place (admin never picks a group)', () => {
    expect(groupOf('start')).toBe('start');
    expect(groupOf('sale')).toBe('daily');
    expect(groupOf('party')).toBe('dues');
    expect(groupOf('reports')).toBe('books');
    expect(groupOf(undefined)).toBe('more');
    expect(groupOf('list')).toBe('more');
    expect(GROUP_ORDER[0]).toBe('start');
  });

  it('same keys as the backend', () => {
    const be = read('../jomarKhata-be/src/models/Settings.ts');
    for (const p of VIDEO_PLACES) expect(be).toContain(`'${p}'`);
  });
});

describe('chip', () => {
  it('sits in the top bar, opens YouTube directly, hides offline / without a video', () => {
    const src = read('components/support/TutorialVideos.tsx');
    expect(src).toMatch(/const show = Boolean\(online && video\)/);
    expect(src).toMatch(/if \(!show \|\| !video\) return null/);
    expect(src).toMatch(/target="_blank"/);
    expect(read('components/layout/AppShell.tsx')).toMatch(/<VideoHelpChip place=\{placeForRoute\(activeRoute, Boolean\(selectedPartyId\)\)\} \/>/);
  });

  it('admin: pick the page per video, warned on a second video for the same page, reorder', () => {
    const src = read('components/admin/AdminSettings.tsx');
    expect(src).toMatch(/কোথায় দেখাবে/);
    expect(src).toMatch(/এই জায়গায় আগে থেকেই একটা ভিডিও আছে/);
    expect(src).toMatch(/move\(i - 1\)/);
  });
});
