/// <reference types="vite/client" />
// Firestore client. Kept apart from ./firebase (auth) so the large Firestore SDK is only
// downloaded when a feature that reads Firestore directly is used (signed-in data, admin).
import { getFirestore, connectFirestoreEmulator } from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';
import app from './firebase';

export const db = getFirestore(app, (firebaseConfig as any).firestoreDatabaseId || undefined);

if (import.meta.env.VITE_USE_EMULATORS === 'true') {
  const firestorePort = Number(import.meta.env.VITE_FIRESTORE_EMULATOR_PORT || 8080);
  connectFirestoreEmulator(db, '127.0.0.1', firestorePort);
}
