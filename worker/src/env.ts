import type { Hono } from 'hono';

/** Worker bindings / vars / secrets (see wrangler.jsonc). */
export interface Env {
  CACHE?: KVNamespace;
  ASSETS?: Fetcher;
  FIREBASE_PROJECT_ID: string;
  AI_DAILY_LIMIT?: string;
  FIREBASE_SERVICE_ACCOUNT?: string;
  GEMINI_API_KEY?: string;
  TURNSTILE_SECRET?: string;
  /** Local dev only, e.g. "127.0.0.1:8080". */
  FIRESTORE_EMULATOR_HOST?: string;
  FIREBASE_AUTH_EMULATOR_HOST?: string;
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
}

export type AppEnv = {
  Bindings: Env;
  Variables: { user: AuthUser | null };
};
export type App = Hono<AppEnv>;
