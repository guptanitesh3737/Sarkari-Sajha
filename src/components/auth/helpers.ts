import { setPersistence, browserLocalPersistence, browserSessionPersistence } from 'firebase/auth';
import { auth } from '../../lib/firebase';
import { Language } from '../../types';

export type Tr = (en: string, npText: string) => string;

/** Bilingual helper: returns the Nepali text when lang is 'np', otherwise English. */
export const makeTr = (lang: Language): Tr => (en, npText) => (lang === 'np' ? npText : en);

export const EMAIL_REGEX = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;

// Firestore SDK is loaded only when a sign-in actually needs to write the profile.
export const syncUserProfileToFirestore: typeof import('../../lib/firestoreService').syncUserProfileToFirestore = (...args) =>
  import('../../lib/firestoreService').then((m) => m.syncUserProfileToFirestore(...args));

/** Applies "Keep me signed in"; failures are logged and ignored. */
export const applyPersistence = async (rememberMe: boolean) => {
  try {
    await setPersistence(auth, rememberMe ? browserLocalPersistence : browserSessionPersistence);
  } catch (pErr) {
    console.warn('Persistence config warning:', pErr);
  }
};
