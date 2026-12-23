"use client";

/**
 * PWA helpers (S12): update prompt + install prompt state shared between the service-worker
 * registration (root layout) and the app UI. Plain module state + window events; no React needed.
 */
export const SW_UPDATE_EVENT = "jk-sw-update";
export const INSTALL_EVENT = "jk-installable";

let waiting: ServiceWorker | null = null;
let userAskedToUpdate = false;

/** Called by the registration code when a new version has installed and is waiting. */
export function setWaitingWorker(w: ServiceWorker | null) {
  waiting = w;
  if (w) window.dispatchEvent(new Event(SW_UPDATE_EVENT));
}

export function hasWaitingUpdate(): boolean {
  return waiting !== null;
}

/** "আপডেট করুন": activate the waiting version; the page reloads once it takes control. */
export function applyUpdate() {
  if (!waiting) return;
  userAskedToUpdate = true;
  waiting.postMessage({ type: "SKIP_WAITING" });
}

/** The online khata needs a newer app: activate the waiting version, or load the page fresh. */
export function updateNow() {
  if (waiting) applyUpdate();
  else window.location.reload();
}

export function shouldReloadOnControllerChange(): boolean {
  return userAskedToUpdate;
}

// ---- install prompt (Android/desktop Chrome fire `beforeinstallprompt`; iOS Safari never does)
interface BeforeInstallPromptEvent extends Event {
  prompt(): Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}
let deferredInstall: BeforeInstallPromptEvent | null = null;

export function captureInstallPrompt(e: Event) {
  e.preventDefault(); // keep it for our own button
  deferredInstall = e as BeforeInstallPromptEvent;
  // The browser offers to install only when the app is NOT there: it was removed since we noted it.
  if (installState !== "installing") setInstallState("idle");
  window.dispatchEvent(new Event(INSTALL_EVENT));
}

// ---- is it installed? (owner, 23/12/2026)
export type InstallState = "idle" | "installing" | "installed";
const INSTALLED_KEY = "jk_installed";
let installState: InstallState | null = null;

/** Known state, also on a later visit (remembered on this device; a sure answer from the browser wins). */
export function getInstallState(): InstallState {
  if (installState === null) installState = wasInstalled() ? "installed" : "idle";
  return installState;
}

function setInstallState(s: InstallState) {
  installState = s;
  try {
    if (s === "installed") window.localStorage.setItem(INSTALLED_KEY, "1");
    if (s === "idle") window.localStorage.removeItem(INSTALLED_KEY);
  } catch {
    /* private mode: known until the page closes */
  }
  window.dispatchEvent(new Event(INSTALL_EVENT));
}

/** `appinstalled`: the browser says the app is now on this device. */
export function captureInstalled() {
  deferredInstall = null;
  setInstallState("installed");
}

/**
 * Ask the browser whether this app is on the device (Chrome on Android 84+, desktop 140+; needs
 * `related_applications` in the manifest). Only a "yes" counts: an empty answer can also mean "can't tell".
 */
export async function checkInstalled(): Promise<boolean> {
  const nav = navigator as Navigator & { getInstalledRelatedApps?: () => Promise<unknown[]> };
  try {
    if (!nav.getInstalledRelatedApps || (await nav.getInstalledRelatedApps()).length === 0) return false;
  } catch {
    return false;
  }
  if (getInstallState() !== "installed") captureInstalled();
  return true;
}

/** After "yes" in the browser's dialog: watch until the app is really there (at most a minute and a half). */
async function watchInstall() {
  for (let i = 0; i < 45 && installState === "installing"; i++) {
    await new Promise((r) => setTimeout(r, 2000));
    if (await checkInstalled()) return;
  }
}

export function canPromptInstall(): boolean {
  return deferredInstall !== null;
}

export async function promptInstall(): Promise<
  "accepted" | "dismissed" | "unavailable"
> {
  if (!deferredInstall) return "unavailable";
  const e = deferredInstall;
  deferredInstall = null;
  await e.prompt();
  const { outcome } = await e.userChoice;
  // `appinstalled` can come before this answer: never step back from "installed"
  if (outcome === "accepted" && getInstallState() !== "installed") {
    setInstallState("installing");
    void watchInstall();
  }
  return outcome;
}

export function isStandalone(): boolean {
  return (
    window.matchMedia?.("(display-mode: standalone)").matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true
  );
}

export function isIos(): boolean {
  return /iphone|ipad|ipod/i.test(navigator.userAgent);
}

/** Remembered from an earlier visit: this phone/PC already has the app. */
export function wasInstalled(): boolean {
  try {
    return window.localStorage.getItem(INSTALLED_KEY) === "1";
  } catch {
    return false;
  }
}

export function isAndroid(): boolean {
  return /android/i.test(navigator.userAgent);
}

/**
 * Android link that opens `href` straight in Google Chrome (works from most in-app browsers).
 * If Chrome isn't there, Android opens `href` in the default browser instead.
 */
export function chromeIntentUrl(href: string): string {
  const u = new URL(href);
  return `intent://${u.host}${u.pathname}${u.search}${u.hash}#Intent;scheme=${u.protocol.replace(':', '')};package=com.android.chrome;S.browser_fallback_url=${encodeURIComponent(href)};end`;
}

/**
 * "অ্যাপ খুলুন" from the browser. Android: a VIEW intent, which the installed app can answer; if the
 * phone doesn't hand it over, the same page opens in the browser. Desktop: a normal link (new Chrome
 * opens it in the installed app).
 */
export function openAppUrl(): string {
  const href = `${window.location.origin}/app`;
  if (!isAndroid()) return href;
  const u = new URL(href);
  return `intent://${u.host}${u.pathname}#Intent;scheme=${u.protocol.replace(':', '')};action=android.intent.action.VIEW;category=android.intent.category.BROWSABLE;S.browser_fallback_url=${encodeURIComponent(href)};end`;
}

/** Facebook / Messenger / Instagram etc. open links in their own browser, which cannot install apps. */
export function isInAppBrowser(): boolean {
  return /FBAN|FBAV|FB_IAB|Messenger|Instagram|Line\/|; wv\)/i.test(
    navigator.userAgent,
  );
}
