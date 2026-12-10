/**
 * The admin panel lives on a secret random path (not /admin). This bundle only holds a salted SHA-256 of
 * it, so reading the site's JavaScript does not reveal the URL. The real path is the Worker secret
 * ADMIN_PATH; signed-in admins get it from /api/auth/admin-path when they open the panel from the menu.
 *
 * Hiding the URL only stops casual discovery. The real protection is the admin role plus 2-step
 * verification (src/components/AdminMfaGate.tsx, worker/src/routes/admin-mfa.ts).
 */
const ADMIN_PATH_HASH = 'b3607b1114200257a65c726588783480f246a4a55f7a922d040003641d9dc3b8';
const SALT = 'sarkarisajha-admin:';

let adminBase: string | null = null;

async function sha256Hex(s: string): Promise<string> {
  const d = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)));
  return [...d].map((b) => b.toString(16).padStart(2, '0')).join('');
}

/** Call once before the first render: remembers the admin base if the URL is the secret path. */
export async function detectAdminPath(pathname: string): Promise<void> {
  const seg = pathname.toLowerCase().split('/')[1] || '';
  if (!/^[a-z0-9]{8,16}$/.test(seg) || !crypto?.subtle) return;
  try {
    if ((await sha256Hex(SALT + seg)) === ADMIN_PATH_HASH) adminBase = `/${seg}`;
  } catch {
    /* no WebCrypto: the panel stays reachable from the menu */
  }
}

/** True when `path` is the admin panel (or one of its sub-pages). */
export function isAdminPath(path: string): boolean {
  const p = path.toLowerCase();
  return !!adminBase && (p === adminBase || p.startsWith(adminBase + '/'));
}

/** The admin base path, asking the Worker (admins only) when this visit did not start on it. */
export async function getAdminBase(): Promise<string | null> {
  if (adminBase) return adminBase;
  try {
    const r = await fetch('/api/auth/admin-path');
    if (!r.ok) return null;
    const { path } = (await r.json()) as { path?: string };
    if (path && /^\/[a-z0-9]{8,16}$/.test(path)) adminBase = path;
  } catch {
    /* offline */
  }
  return adminBase;
}
