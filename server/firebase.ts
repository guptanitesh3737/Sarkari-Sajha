import { initializeApp, cert, getApps, applicationDefault, type App } from 'firebase-admin/app';
import { getFirestore, type Firestore } from 'firebase-admin/firestore';
import { getAuth, type Auth } from 'firebase-admin/auth';
import firebaseAppletConfig from '../firebase-applet-config.json';

/**
 * Firebase Admin bootstrap.
 *
 * Credentials, in order of preference:
 *  1. FIRESTORE_EMULATOR_HOST set → local emulator (tests, offline dev). No key needed.
 *  2. FIREBASE_SERVICE_ACCOUNT → service-account JSON, raw or base64 (Vercel, local .env).
 *  3. Application Default Credentials (Google Cloud Run, or `gcloud auth application-default login`).
 *  4. None of the above → persistence is disabled and the server runs on in-memory seed data.
 */
const config = firebaseAppletConfig as { projectId: string; firestoreDatabaseId?: string };

let app: App | null = null;
let firestore: Firestore | null = null;
let auth: Auth | null = null;
let mode: 'emulator' | 'service-account' | 'adc' | 'memory' = 'memory';

const parseServiceAccount = (raw: string) => {
  const text = raw.trim().startsWith('{') ? raw : Buffer.from(raw, 'base64').toString('utf8');
  return JSON.parse(text);
};

export function initFirebase() {
  if (app) return { app, firestore, auth, mode };
  const projectId = process.env.FIREBASE_PROJECT_ID || config.projectId;

  try {
    if (process.env.FIRESTORE_EMULATOR_HOST) {
      app = getApps()[0] || initializeApp({ projectId });
      mode = 'emulator';
    } else if (process.env.FIREBASE_SERVICE_ACCOUNT) {
      app = getApps()[0] || initializeApp({ credential: cert(parseServiceAccount(process.env.FIREBASE_SERVICE_ACCOUNT)), projectId });
      mode = 'service-account';
    } else if (process.env.K_SERVICE || process.env.GOOGLE_APPLICATION_CREDENTIALS || process.env.USE_ADC === 'true') {
      app = getApps()[0] || initializeApp({ credential: applicationDefault(), projectId });
      mode = 'adc';
    }
  } catch (err) {
    console.error('[firebase] Admin init failed, falling back to in-memory data:', (err as Error).message);
    app = null;
  }

  if (app) {
    const databaseId = process.env.FIRESTORE_DATABASE_ID ?? config.firestoreDatabaseId;
    firestore = databaseId && databaseId !== '(default)' ? getFirestore(app, databaseId) : getFirestore(app);
    firestore.settings({ ignoreUndefinedProperties: true });
    auth = getAuth(app);
    console.log(`[firebase] Firestore persistence enabled (${mode}${databaseId ? `, db ${databaseId}` : ''})`);
  } else {
    mode = 'memory';
    console.warn('[firebase] No credentials found. Data lives in memory only and is lost on restart.');
  }
  return { app, firestore, auth, mode };
}

export const getDb = () => initFirebase().firestore;
export const getAdminAuth = () => initFirebase().auth;
export const persistenceMode = () => initFirebase().mode;
