import {
  isSignInWithEmailLink,
  sendEmailVerification,
  sendPasswordResetEmail,
  sendSignInLinkToEmail,
  signInWithEmailLink,
  User
} from 'firebase/auth';
import { auth } from './firebase';
import { getTurnstileToken } from './turnstile';

const STORAGE_KEY = 'emailForSignIn';

/**
 * Ask the Worker to send a branded action email (our template, via Zoho ZeptoMail).
 * Returns false when branded email is unavailable, so the caller can let Firebase send its own.
 * Throws (with a readable message) for errors the user must see, e.g. rate limits.
 */
async function sendBranded(kind: 'reset' | 'verify' | 'signin', opts: { email?: string; user?: User; continueUrl?: string }): Promise<boolean> {
  let res: Response;
  let turnstileToken: string | undefined;
  if (!opts.user) {
    // Signed-out requests need the bot check. If it cannot run (blocked script), let Firebase send instead.
    try { turnstileToken = await getTurnstileToken(); } catch { return false; }
  }
  try {
    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    if (opts.user) headers.Authorization = `Bearer ${await opts.user.getIdToken()}`;
    res = await fetch('/api/auth/email-link', {
      method: 'POST',
      headers,
      body: JSON.stringify({ kind, email: opts.email, continueUrl: opts.continueUrl, turnstileToken })
    });
  } catch {
    return false; // offline / API unreachable: Firebase may still work
  }
  if (res.ok) return true;
  const data = await res.json().catch(() => ({} as any));
  if (res.status >= 500 || res.status === 404) return false; // off, or a server-side failure
  throw new Error(data.error || 'Could not send the email. Please try again.');
}

// Who sends what (keeps Zoho credits low; Firebase Spark free quota per day in brackets):
//  - verification (1,000/day) and password reset (150/day): Firebase first, Zoho only if Firebase fails
//    (e.g. its daily quota is used up);
//  - sign-in link (only 5/day on Spark): Zoho first, Firebase as the fallback.

/** Firebase errors that mean "your input is wrong", not "Firebase could not send": no Zoho fallback. */
const USER_ERRORS = new Set(['auth/invalid-email', 'auth/missing-email', 'auth/user-not-found', 'auth/user-disabled']);
const firebaseCouldNotSend = (err: any) => !USER_ERRORS.has(err?.code);

/** Sends a passwordless sign-in link (Zoho branded; falls back to Firebase's email). */
export async function sendLoginLink(email: string): Promise<void> {
  const continueUrl = window.location.origin + '/?emailLink=1';
  if (!(await sendBranded('signin', { email, continueUrl }))) {
    await sendSignInLinkToEmail(auth, email, { url: continueUrl, handleCodeInApp: true });
  }
  window.localStorage.setItem(STORAGE_KEY, email);
}

/** Sends a password reset link: Firebase (free), then Zoho if Firebase cannot send. */
export async function sendResetEmail(email: string): Promise<void> {
  try {
    await sendPasswordResetEmail(auth, email);
  } catch (err: any) {
    if (!firebaseCouldNotSend(err)) throw err;
    console.warn('Firebase reset email failed, using Zoho:', err?.code);
    if (!(await sendBranded('reset', { email }))) throw err;
  }
}

/** Sends an email verification link: Firebase (free), then Zoho if Firebase cannot send. */
export async function sendVerifyEmail(user: User): Promise<void> {
  try {
    await sendEmailVerification(user);
  } catch (err: any) {
    if (!firebaseCouldNotSend(err)) throw err;
    console.warn('Firebase verification email failed, using Zoho:', err?.code);
    if (!(await sendBranded('verify', { user }))) throw err;
  }
}

/** True when the page was opened from a passwordless sign-in link. */
export function isEmailLinkSignIn(): boolean {
  try {
    return isSignInWithEmailLink(auth, window.location.href);
  } catch {
    return false;
  }
}

/** The email saved by sendLoginLink on this browser, if any. */
export function getStoredSignInEmail(): string | null {
  try {
    return window.localStorage.getItem(STORAGE_KEY);
  } catch {
    return null; // storage unavailable (private mode / webview)
  }
}

/** Removes the one-time sign-in parameters from the address bar. */
export function clearEmailLinkFromUrl(): void {
  window.history.replaceState(window.history.state, document.title, window.location.pathname);
}

export type EmailLinkResult =
  | { status: 'not-a-link' }
  | { status: 'needs-email' }
  | { status: 'signed-in'; user: User }
  | { status: 'error'; reason: 'expired' | 'wrong-email' | 'other'; code?: string };

/**
 * Completes a sign-in from an email link.
 * Uses `email` when given, otherwise the email stored on this browser. When neither exists it returns
 * `needs-email` so the UI can ask the user (window.prompt is blocked in some browsers/webviews).
 */
export async function completeEmailLinkSignIn(email?: string): Promise<EmailLinkResult> {
  if (!isEmailLinkSignIn()) return { status: 'not-a-link' };
  const address = (email ?? getStoredSignInEmail() ?? '').trim();
  if (!address) return { status: 'needs-email' };
  try {
    const cred = await signInWithEmailLink(auth, address, window.location.href);
    try {
      window.localStorage.removeItem(STORAGE_KEY);
    } catch {
      // ignore
    }
    clearEmailLinkFromUrl();
    try {
      // Loaded on demand: only an actual email-link sign-in needs the Firestore SDK.
      const { syncUserProfileToFirestore } = await import('./firestoreService');
      await syncUserProfileToFirestore(cred.user.uid, {
        email: cred.user.email,
        displayName: cred.user.displayName
      });
    } catch (err) {
      console.error('Profile sync after email-link sign-in failed:', err);
    }
    return { status: 'signed-in', user: cred.user };
  } catch (err: any) {
    console.error('Email link sign-in failed:', err);
    const code: string | undefined = err?.code;
    if (code === 'auth/invalid-action-code' || code === 'auth/expired-action-code' || code === 'auth/argument-error') {
      return { status: 'error', reason: 'expired', code };
    }
    if (code === 'auth/invalid-email' || code === 'auth/missing-email') {
      return { status: 'error', reason: 'wrong-email', code };
    }
    return { status: 'error', reason: 'other', code };
  }
}
