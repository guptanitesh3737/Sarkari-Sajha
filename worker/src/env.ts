import type { Hono } from 'hono';

/** Worker bindings / vars / secrets (see wrangler.jsonc). */
export interface Env {
  CACHE?: KVNamespace;
  ASSETS?: Fetcher;
  /** R2 bucket for profile photos (avatars/{uid}.webp). */
  AVATARS?: R2Bucket;
  FIREBASE_PROJECT_ID: string;
  AI_DAILY_LIMIT?: string;
  FIREBASE_SERVICE_ACCOUNT?: string;
  GEMINI_API_KEY?: string;
  TURNSTILE_SECRET?: string;
  /** AES-256 key (base64, 32 bytes) that encrypts admins' authenticator secrets in Firestore. */
  ADMIN_MFA_KEY?: string;
  /** Secret admin-panel path segment (e.g. "k3x9q2m7wa"); the web bundle only holds its hash. */
  ADMIN_PATH?: string;
  /** Email one-time codes (Zoho ZeptoMail "Send Mail" token). Sender domain verified in ZeptoMail. */
  ZEPTOMAIL_TOKEN?: string;
  /** "api.zeptomail.in" for zoho.in accounts; default api.zeptomail.com. */
  ZEPTOMAIL_API_HOST?: string;
  OTP_FROM_EMAIL?: string;
  OTP_FROM_NAME?: string;
  /** Extra secret mixed into stored code hashes. */
  OTP_PEPPER?: string;
  /** Local emulator only: return the code in the API response instead of emailing it. */
  OTP_DEV_ECHO?: string;
  /** Local dev only, e.g. "127.0.0.1:8080". */
  FIRESTORE_EMULATOR_HOST?: string;
  FIREBASE_AUTH_EMULATOR_HOST?: string;
  /** "1" sends real pushes even in local dev / emulator mode (otherwise they are only logged). */
  PUSH_LIVE?: string;
  /** Project that owns FCM (defaults to FIREBASE_PROJECT_ID). */
  FCM_PROJECT_ID?: string;
}

export type UserRole = 'candidate' | 'editor' | 'admin' | 'super_admin' | string;

/** Authenticated caller placed on `c.var.user`. */
export interface AuthUser {
  uid: string;
  email: string;
  emailVerified: boolean;
  name: string;
  role: UserRole;
  /** Raw `users/{uid}` Firestore doc (null if none). */
  profile: Record<string, any> | null;
  /** Token `auth_time` (seconds): identifies this sign-in session. */
  authTime: number;
  /** Unix seconds until which this session passed admin 2-step verification (0 = not verified). */
  adminMfaUntil: number;
}

export type AppEnv = {
  Bindings: Env;
  Variables: { user: AuthUser | null };
};
export type App = Hono<AppEnv>;
