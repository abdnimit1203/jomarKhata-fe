'use client';

/**
 * A short description of this device for the admin's user page (owner, 2026-12-03), sent with
 * GET /me. Display only, never used for security.
 *
 * Chrome hides the phone model in its user-agent ("Android 10; K"). Chromium browsers still tell
 * the real model + Android version through client hints (`navigator.userAgentData`), so ask for
 * those; other browsers fall back to what the user-agent says.
 */
import { isStandalone } from './pwa';

export interface DeviceInfo {
  platform: string;
  osVersion: string;
  model: string;
  browser: string;
  installed: boolean;
}

/** Browser name from a user-agent. Order matters: in-app and Chromium forks before plain Chrome. */
export function browserFromUa(ua: string): string {
  if (/FBAN|FBAV|FB_IAB/i.test(ua)) return 'Facebook';
  if (/Messenger/i.test(ua)) return 'Messenger';
  if (/Instagram/i.test(ua)) return 'Instagram';
  if (/SamsungBrowser/i.test(ua)) return 'Samsung Internet';
  if (/MiuiBrowser|XiaoMi/i.test(ua)) return 'Mi Browser';
  if (/EdgA?\//i.test(ua)) return 'Edge';
  if (/OPR\/|Opera/i.test(ua)) return 'Opera';
  if (/UCBrowser/i.test(ua)) return 'UC Browser';
  if (/Firefox|FxiOS/i.test(ua)) return 'Firefox';
  if (/CriOS|Chrome\//i.test(ua)) return 'Chrome';
  if (/Safari/i.test(ua)) return 'Safari';
  return '';
}

/** Platform, OS version and (when not hidden) model from a user-agent. */
export function deviceFromUa(ua: string): Pick<DeviceInfo, 'platform' | 'osVersion' | 'model'> {
  const android = /Android\s([\d.]+)?;?\s*([^;)]*)/i.exec(ua);
  if (android) {
    const model = (android[2] ?? '').replace(/\sBuild\/.*$/i, '').trim();
    // Chrome's reduced user-agent always says "Android 10; K": both are placeholders.
    const reduced = model === 'K';
    return { platform: 'Android', osVersion: reduced ? '' : (android[1] ?? ''), model: reduced ? '' : model };
  }
  if (/iPhone|iPad|iPod/i.test(ua)) {
    const v = /OS (\d+)[_.]?(\d+)?/i.exec(ua);
    return { platform: /iPad/i.test(ua) ? 'iPad' : 'iPhone', osVersion: v ? [v[1], v[2]].filter(Boolean).join('.') : '', model: '' };
  }
  if (/Windows/i.test(ua)) return { platform: 'Windows', osVersion: '', model: '' };
  if (/Mac OS X/i.test(ua)) return { platform: 'macOS', osVersion: '', model: '' };
  if (/Linux/i.test(ua)) return { platform: 'Linux', osVersion: '', model: '' };
  return { platform: '', osVersion: '', model: '' };
}

type UaData = { getHighEntropyValues?: (hints: string[]) => Promise<{ model?: string; platformVersion?: string }> };

export async function getDeviceInfo(): Promise<DeviceInfo> {
  const ua = navigator.userAgent;
  const info: DeviceInfo = { ...deviceFromUa(ua), browser: browserFromUa(ua), installed: isStandalone() };
  try {
    const hints = await (navigator as Navigator & { userAgentData?: UaData }).userAgentData?.getHighEntropyValues?.(['model', 'platformVersion']);
    if (hints?.model) info.model = hints.model;
    if (info.platform === 'Android' && hints?.platformVersion) info.osVersion = hints.platformVersion.split('.')[0];
  } catch {
    /* hints refused: the user-agent answer stays */
  }
  return info;
}
