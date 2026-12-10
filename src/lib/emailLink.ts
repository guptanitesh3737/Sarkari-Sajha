import {
  isSignInWithEmailLink,
  sendEmailVerification,
  sendPasswordResetEmail,
  sendSignInLinkToEmail,
  signInWithEmailLink,
  User
} from 'firebase/auth';
import { auth } from './firebase';

const STORAGE_KEY = 'emailForSignIn';

/**
 * Ask the Worker to send a branded action email (our template, via Zoho ZeptoMail).
 * Returns false when branded email is unavailable, so the caller can let Firebase send its own.
 * Throws (with a readable message) for errors the user must see, e.g. rate limits.
 */
async function sendBranded(kind: 'reset' | 'verify' | 'signin', opts: { email?: string; user?: User; continueUrl?: string }): Promise<boolean> {
  let res: Response;
  try {
    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    if (opts.user) headers.Authorization = `Bearer ${await opts.user.getIdToken()}`;
    res = await fetch('/api/auth/email-link', {
      method: 'POST',
      headers,
      body: JSON.stringify({ kind, email: opts.email, continueUrl: opts.continueUrl })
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

/** If the current URL is a sign-in link, completes the sign-in. Returns the user, or null. */
export async function completeEmailLinkSignIn(): Promise<User | null> {
  try {
    if (!isSignInWithEmailLink(auth, window.location.href)) return null;
    let email: string | null = null;
    try {
      email = window.localStorage.getItem(STORAGE_KEY);
    } catch {
      // storage unavailable; fall back to prompt
    }
    if (!email) {
      email = window.prompt('Please confirm your email address to finish signing in');
    }
    if (!email) return null;
    const cred = await signInWithEmailLink(auth, email.trim(), window.location.href);
    try {
      window.localStorage.removeItem(STORAGE_KEY);
    } catch {
      // ignore
    }
    // Loaded on demand: only an actual email-link sign-in needs the Firestore SDK.
    const { syncUserProfileToFirestore } = await import('./firestoreService');
    await syncUserProfileToFirestore(cred.user.uid, {
      email: cred.user.email,
      displayName: cred.user.displayName
    });
    window.history.replaceState({}, document.title, window.location.pathname);
    return cred.user;
  } catch (err) {
    console.error('Email link sign-in failed:', err);
    return null;
  }
}
