/**
 * Admin "ডিভাইস" (owner, 2026-12-03): which device opened the app. Display only.
 */
import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { browserFromUa, deviceFromUa } from '@/lib/device';
import { deviceLabel } from '@/components/admin/AdminDashboard';

const UA = {
  chromeReduced: 'Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36',
  samsung: 'Mozilla/5.0 (Linux; Android 13; SM-A145F) AppleWebKit/537.36 (KHTML, like Gecko) SamsungBrowser/23.0 Chrome/115.0.0.0 Mobile Safari/537.36',
  facebook: 'Mozilla/5.0 (Linux; Android 12; RMX3263 Build/SP1A.210812.016; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/120.0 Mobile Safari/537.36 [FB_IAB/FB4A;FBAV/440.0.0.0;]',
  firefox: 'Mozilla/5.0 (Android 14; Mobile; rv:132.0) Gecko/132.0 Firefox/132.0',
  iphone: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1',
  windows: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
};

describe('device from the user-agent', () => {
  it("Chrome's hidden model ('Android 10; K') is not reported as a real model", () => {
    expect(deviceFromUa(UA.chromeReduced)).toEqual({ platform: 'Android', osVersion: '', model: '' });
    expect(browserFromUa(UA.chromeReduced)).toBe('Chrome');
  });
  it('Samsung Internet and Facebook keep the real model', () => {
    expect(deviceFromUa(UA.samsung)).toEqual({ platform: 'Android', osVersion: '13', model: 'SM-A145F' });
    expect(browserFromUa(UA.samsung)).toBe('Samsung Internet');
    expect(deviceFromUa(UA.facebook).model).toBe('RMX3263');
    expect(browserFromUa(UA.facebook)).toBe('Facebook');
  });
  it('Firefox, iPhone, Windows', () => {
    expect(browserFromUa(UA.firefox)).toBe('Firefox');
    expect(deviceFromUa(UA.iphone)).toEqual({ platform: 'iPhone', osVersion: '17.5', model: '' });
    expect(browserFromUa(UA.iphone)).toBe('Safari');
    expect(deviceFromUa(UA.windows).platform).toBe('Windows');
  });
});

describe('admin display', () => {
  it('label skips empty parts', () => {
    const base = { installed: true, firstSeenAt: '', lastSeenAt: '' };
    expect(deviceLabel({ ...base, platform: 'Android', osVersion: '14', model: 'RMX3830', browser: 'Chrome' })).toBe('Android 14 · RMX3830 · Chrome');
    expect(deviceLabel({ ...base, platform: 'Windows', osVersion: '', model: '', browser: 'Chrome' })).toBe('Windows · Chrome');
  });
  it('the app sends the device with /me; the admin user page lists it', () => {
    const read = (p: string) => fs.readFileSync(path.join(__dirname, '..', p), 'utf8');
    expect(read('lib/auth-firebase.ts')).toMatch(/\/me\?device=\$\{encodeURIComponent\(JSON\.stringify\(device\)\)\}/);
    expect(read('components/admin/AdminUserDetail.tsx')).toMatch(/u\.devices\.map/);
  });
});
