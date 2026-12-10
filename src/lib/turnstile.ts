/**
 * Cloudflare Turnstile (free bot check) for the requests that cost us email credits while signed out:
 * sign-in links, password-reset fallbacks and login codes. The Worker verifies the token
 * (worker/src/lib/turnstile.ts) only when TURNSTILE_SECRET is set.
 *
 * Most visitors never see anything: the widget runs in the background and only shows a small
 * checkbox when Cloudflare is unsure. Off the live domain (localhost, e2e) no token is fetched.
 */

/** Public site key (safe to ship); the widget is limited to sarkari-sajha.com and www. */
export const TURNSTILE_SITE_KEY = '0x4AAAAAAGqARVIBFc7EsMYr';
const LIVE_HOSTS = new Set(['sarkari-sajha.com', 'www.sarkari-sajha.com']);
const SCRIPT_URL = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
const TIMEOUT_MS = 60_000;

interface TurnstileApi {
  render(el: HTMLElement, opts: Record<string, unknown>): string;
  remove(id: string): void;
}
declare global {
  interface Window { turnstile?: TurnstileApi }
}

let scriptPromise: Promise<TurnstileApi> | null = null;

function loadScript(): Promise<TurnstileApi> {
  if (window.turnstile) return Promise.resolve(window.turnstile);
  if (scriptPromise) return scriptPromise;
  scriptPromise = new Promise<TurnstileApi>((resolve, reject) => {
    const s = document.createElement('script');
    s.src = SCRIPT_URL;
    s.async = true;
    s.onload = () => (window.turnstile ? resolve(window.turnstile) : reject(new Error('Turnstile did not load')));
    s.onerror = () => reject(new Error('Turnstile did not load'));
    document.head.appendChild(s);
  }).catch((err) => {
    scriptPromise = null; // allow a retry later
    throw err;
  });
  return scriptPromise;
}

/** True when this page should send Turnstile tokens (the live site). */
export function turnstileEnabled(): boolean {
  return typeof window !== 'undefined' && LIVE_HOSTS.has(window.location.hostname);
}

/** Start loading the script early (e.g. when the sign-in modal opens) so the check is quick. */
export function preloadTurnstile(): void {
  if (turnstileEnabled()) loadScript().catch(() => {});
}

/**
 * Get a fresh single-use token. Resolves undefined off the live domain.
 * Rejects with a readable message if the check cannot run (blocked script, timeout).
 */
export async function getTurnstileToken(): Promise<string | undefined> {
  if (!turnstileEnabled()) return undefined;
  let ts: TurnstileApi;
  try {
    ts = await loadScript();
  } catch {
    throw new Error('Security check could not load. Please check your connection or turn off content blockers, then try again.');
  }

  // A floating holder: invisible unless Cloudflare needs the visitor to tick the box.
  const holder = document.createElement('div');
  holder.setAttribute('role', 'dialog');
  holder.setAttribute('aria-label', 'Security check');
  holder.style.cssText = 'position:fixed;left:50%;bottom:24px;transform:translateX(-50%);z-index:2147483647;';
  document.body.appendChild(holder);

  return new Promise<string>((resolve, reject) => {
    let widgetId: string | undefined;
    const done = (fn: () => void) => {
      clearTimeout(timer);
      if (widgetId) { try { ts.remove(widgetId); } catch { /* already gone */ } }
      holder.remove();
      fn();
    };
    const fail = () => done(() => reject(new Error('Security check failed. Please try again.')));
    const timer = setTimeout(fail, TIMEOUT_MS);
    try {
      widgetId = ts.render(holder, {
        sitekey: TURNSTILE_SITE_KEY,
        appearance: 'interaction-only',
        action: 'email',
        callback: (token: string) => done(() => resolve(token)),
        'error-callback': fail,
        'expired-callback': fail,
        'timeout-callback': fail
      });
    } catch {
      fail();
    }
  });
}
