/**
 * Seeds the public starter content into Firestore.
 *
 * Usage:
 *   npx tsx scripts/seed.ts                 # dry run against a live project: refused without --yes
 *   npx tsx scripts/seed.ts --yes           # write to the live project
 *   npx tsx scripts/seed.ts --yes --force   # also overwrite docs in collections that already have data
 *   FIRESTORE_EMULATOR_HOST=localhost:8080 npx tsx scripts/seed.ts   # emulator, no credentials needed
 *
 * Only public content collections are seeded. Users, admin team, alerts, logs,
 * feedback, coupons and demo personal data are never written by this script.
 *
 * Credentials (live only), in order:
 *  1. FIREBASE_SERVICE_ACCOUNT: raw JSON or base64 JSON.
 *  2. GOOGLE_APPLICATION_CREDENTIALS: path to a service-account JSON file (keep it outside the repo).
 */
import 'dotenv/config';
import { readFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { initializeApp, cert, deleteApp, type App } from 'firebase-admin/app';
import { getFirestore, type Firestore } from 'firebase-admin/firestore';
import {
  INITIAL_VACANCIES,
  INITIAL_QUIZ_CATEGORIES,
  INITIAL_EXAM_PROFILES,
  INITIAL_QUIZ_SETS,
  INITIAL_QUIZ_QUESTIONS,
  INITIAL_SYLLABUS_POSTS,
  INITIAL_SUBJECTIVE_QUESTIONS,
} from '../src/data/seedData';

type Doc = Record<string, any> & { id?: string | number };

const BATCH_SIZE = 400;
const FORCE = process.argv.includes('--force');
const CONFIRMED = process.argv.includes('--yes');

/** Public content only. Order matters: quiz_sets before quiz_questions reads naturally. */
const COLLECTIONS: { name: string; items: Doc[] }[] = [
  { name: 'vacancies', items: INITIAL_VACANCIES as Doc[] },
  { name: 'quiz_categories', items: INITIAL_QUIZ_CATEGORIES as Doc[] },
  { name: 'exam_profiles', items: INITIAL_EXAM_PROFILES as Doc[] },
  { name: 'quiz_sets', items: INITIAL_QUIZ_SETS as Doc[] },
  { name: 'quiz_questions', items: INITIAL_QUIZ_QUESTIONS as Doc[] },
  { name: 'syllabus_posts', items: INITIAL_SYLLABUS_POSTS as Doc[] },
  { name: 'subjective_questions', items: INITIAL_SUBJECTIVE_QUESTIONS as Doc[] },
];

const config = JSON.parse(
  readFileSync(new URL('../firebase-applet-config.json', import.meta.url), 'utf8'),
) as { projectId: string; firestoreDatabaseId?: string };

/** Strips undefined (and other non-JSON values) so Firestore never rejects a write. */
const clean = (value: unknown) => JSON.parse(JSON.stringify(value));

const expandHome = (p: string) => (p.startsWith('~/') ? `${homedir()}/${p.slice(2)}` : p);

function loadServiceAccount(): Record<string, any> | null {
  const raw = process.env.FIREBASE_SERVICE_ACCOUNT;
  if (raw) {
    const text = raw.trim().startsWith('{') ? raw : Buffer.from(raw, 'base64').toString('utf8');
    return JSON.parse(text);
  }
  const file = process.env.GOOGLE_APPLICATION_CREDENTIALS;
  if (file) return JSON.parse(readFileSync(expandHome(file), 'utf8'));
  return null;
}

async function main() {
  const emulatorHost = process.env.FIRESTORE_EMULATOR_HOST;
  const databaseId = process.env.FIRESTORE_DATABASE_ID ?? config.firestoreDatabaseId ?? '(default)';

  let app: App;
  let projectId: string;
  let target: string;

  if (emulatorHost) {
    projectId = process.env.FIREBASE_PROJECT_ID || config.projectId;
    app = initializeApp({ projectId });
    target = `EMULATOR at ${emulatorHost}`;
  } else {
    const sa = loadServiceAccount();
    if (!sa) {
      throw new Error(
        'No credentials. Set FIREBASE_SERVICE_ACCOUNT or GOOGLE_APPLICATION_CREDENTIALS, or FIRESTORE_EMULATOR_HOST for the emulator.',
      );
    }
    projectId = sa.project_id || process.env.FIREBASE_PROJECT_ID || config.projectId;
    app = initializeApp({ credential: cert(sa as any), projectId });
    target = 'LIVE (non-emulator)';
  }

  console.log(`Target: project=${projectId} database=${databaseId} mode=${target}`);

  if (!emulatorHost && !CONFIRMED) {
    throw new Error('Refusing to write to a live project without --yes. Re-run with --yes to confirm.');
  }

  const db: Firestore =
    databaseId && databaseId !== '(default)' ? getFirestore(app, databaseId) : getFirestore(app);

  for (const { name, items } of COLLECTIONS) {
    const probe = await db.collection(name).limit(1).get();
    if (!probe.empty && !FORCE) {
      console.log(`  ${name}: skipped (already has documents; use --force to overwrite)`);
      continue;
    }

    const withId = items.filter((d) => d.id !== undefined && d.id !== null && String(d.id) !== '');
    const skipped = items.length - withId.length;

    for (let i = 0; i < withId.length; i += BATCH_SIZE) {
      const batch = db.batch();
      for (const item of withId.slice(i, i + BATCH_SIZE)) {
        const ref = db.collection(name).doc(String(item.id));
        batch.set(ref, clean(item), { merge: true });
      }
      await batch.commit();
    }

    const note = skipped ? ` (${skipped} skipped: no id)` : '';
    console.log(`  ${name}: wrote ${withId.length}${note}`);
  }

  await deleteApp(app);
  console.log('Done.');
}

main().catch((err) => {
  console.error(`Seed failed: ${(err as Error).message}`);
  process.exitCode = 1;
});
