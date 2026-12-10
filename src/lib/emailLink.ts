import {
  isSignInWithEmailLink,
  sendSignInLinkToEmail,
  signInWithEmailLink,
  User
} from 'firebase/auth';
import { auth } from './firebase';

const STORAGE_KEY = 'emailForSignIn';

/** Sends a Firebase passwordless sign-in link to the given email. */
export async function sendLoginLink(email: string): Promise<void> {
  await sendSignInLinkToEmail(auth, email, {
    url: window.location.origin + '/?emailLink=1',
    handleCodeInApp: true
  });
  window.localStorage.setItem(STORAGE_KEY, email);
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
