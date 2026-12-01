/**
 * "শুরু করার আগে" (owner, 2026-12-01): once per phone, before the button tour, replayable; the
 * landing page names the browser to use and warns inside Facebook/Messenger.
 */
import fs from 'node:fs';
import path from 'node:path';
import { beforeEach, describe, expect, it } from 'vitest';
import { forgetRulesSeen, markRulesSeen, rulesSeen } from '@/components/onboarding/WelcomeRules';

const read = (f: string) => fs.readFileSync(path.join(process.cwd(), f), 'utf8');
const mem = new Map<string, string>();

beforeEach(() => {
  mem.clear();
  (globalThis as unknown as { localStorage: unknown }).localStorage = {
    getItem: (k: string) => mem.get(k) ?? null,
    setItem: (k: string, v: string) => void mem.set(k, v),
    removeItem: (k: string) => void mem.delete(k),
  };
});

describe('welcome rules', () => {
  it('shown until "বুঝেছি", then never again unless replayed', () => {
    expect(rulesSeen()).toBe(false);
    markRulesSeen();
    expect(rulesSeen()).toBe(true);
    forgetRulesSeen();
    expect(rulesSeen()).toBe(false);
  });

  it('says what NOT to do, and the tour waits for it', () => {
    const src = read('components/onboarding/WelcomeRules.tsx');
    expect(src).toMatch(/দুই ফোনে একসাথে চালাবেন না/);
    expect(src).toMatch(/Clear data/);
    expect(read('components/layout/AppShell.tsx')).toMatch(/<FirstRunGuide enabled=\{appReady && isHome && rulesDone\} \/>/);
    expect(read('components/onboarding/FirstRunGuide.tsx')).toMatch(/removeItem\('jk_rules_v1'\)/);
  });

  it('landing page: Chrome is named, and Facebook/Messenger browsers get a warning', () => {
    const landing = read('components/landing/LandingPage.tsx');
    expect(landing).toMatch(/Google Chrome/);
    expect(landing).toMatch(/<InAppBrowserBanner \/>/);
  });
});
