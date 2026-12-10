// Shared firebase-admin init for the CLI scripts in this folder.
import 'dotenv/config';
import fs from 'node:fs';
import { initializeApp, cert, applicationDefault, type App } from 'firebase-admin/app';

function loadServiceAccount(): Record<string, any> | null {
  const raw = process.env.FIREBASE_SERVICE_ACCOUNT?.trim();
  if (raw) {
    const json = raw.startsWith('{') ? raw : Buffer.from(raw, 'base64').toString('utf8');
    return JSON.parse(json);
  }
  const path = process.env.GOOGLE_APPLICATION_CREDENTIALS;
  if (path) return JSON.parse(fs.readFileSync(path, 'utf8'));
  return null;
}

export function initAdmin(): { app: App; projectId: string } {
  const sa = loadServiceAccount();
  if (!sa && !process.env.GOOGLE_APPLICATION_CREDENTIALS) {
    throw new Error('Set FIREBASE_SERVICE_ACCOUNT (JSON or base64) or GOOGLE_APPLICATION_CREDENTIALS (path).');
  }
  let fallback: string | undefined;
  try {
    fallback = JSON.parse(fs.readFileSync('firebase-applet-config.json', 'utf8')).projectId;
  } catch {}
  const projectId = sa?.project_id || process.env.FIREBASE_PROJECT_ID || fallback;
  if (!projectId) throw new Error('Could not determine the Firebase project id.');

  const app = initializeApp({
    credential: sa ? cert(sa) : applicationDefault(),
    projectId,
  });
  console.log(`Firebase project: ${projectId}`);
  return { app, projectId };
}
