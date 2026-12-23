/**
 * Which login this phone used last, shown masked ("ra•••@gmail.com") on the sign-in page. A shopkeeper
 * with two Gmails who has to sign in again would otherwise pick the wrong one, see an empty app and
 * think the khata is lost. Masked before it is stored: the full address never leaves the session.
 */
const KEY = 'jk_last_login';

export function maskEmail(email: string): string {
  const [name, host] = email.trim().split('@');
  if (!name || !host) return '';
  return `${name.slice(0, name.length > 3 ? 3 : 1)}•••@${host}`;
}

export function rememberLogin(email: string) {
  const masked = maskEmail(email);
  if (!masked) return;
  try {
    window.localStorage.setItem(KEY, masked);
  } catch {
    /* only a hint */
  }
}

export function lastLogin(): string | null {
  try {
    return window.localStorage.getItem(KEY);
  } catch {
    return null;
  }
}
