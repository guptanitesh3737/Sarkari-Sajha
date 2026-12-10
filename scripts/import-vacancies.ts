/**
 * Imports verified official vacancy notices from scripts/vacancies/official-vacancies.json into Firestore.
 *
 * The JSON file is the hand-checked source of truth: every record comes from an official
 * gazette / commission / organisation website (official_source_url) and carries both BS and AD dates.
 * Re-running is safe: documents are keyed by a stable id and merged.
 *
 * Usage:
 *   npx tsx scripts/import-vacancies.ts                     # dry run: validate + print table (default)
 *   npx tsx scripts/import-vacancies.ts --emit out.json     # also write the normalised Vacancy docs to a file
 *   npx tsx scripts/import-vacancies.ts --yes               # write to the live Firestore project
 *   npx tsx scripts/import-vacancies.ts --yes --archive-missing
 *        # also archive earlier imported docs (source=official-import) that are no longer in the JSON
 *   npx tsx scripts/import-vacancies.ts --yes --archive vac_psc_001,vac_psc_002
 *        # hide specific docs (e.g. old sample seed notices) by setting status=archived
 *   FIRESTORE_EMULATOR_HOST=localhost:8080 npx tsx scripts/import-vacancies.ts --yes   # emulator
 *
 * Credentials (live only): FIREBASE_SERVICE_ACCOUNT (JSON or base64) or GOOGLE_APPLICATION_CREDENTIALS.
 * Status is derived from dates: closed notices are stored as "expired" (the site also re-derives
 * this on read via normalizeVacancy, so a notice flips to expired by itself after its last date).
 * After a live write the API cache (KV, 60 s TTL) refreshes on its own.
 */
import 'dotenv/config';
import { readFileSync, writeFileSync } from 'node:fs';
import { normalizeVacancy, generateVacancySlug } from '../src/utils/vacancyUtils';

const args = process.argv.slice(2);
const CONFIRMED = args.includes('--yes');
const ARCHIVE_MISSING = args.includes('--archive-missing');
const emitIdx = args.indexOf('--emit');
const EMIT = emitIdx >= 0 ? args[emitIdx + 1] : undefined;
const archIdx = args.indexOf('--archive');
/** Explicit ids to hide (status=archived), e.g. the old sample seed notices. */
const ARCHIVE_IDS = archIdx >= 0 ? String(args[archIdx + 1] ?? '').split(',').map((s) => s.trim()).filter(Boolean) : [];
const DATA_FILE = new URL('./vacancies/official-vacancies.json', import.meta.url);
const SOURCE_TAG = 'official-import';

const CATEGORIES = [
  'Lok Sewa (PSC)', 'Teacher Service (TSC)', 'Banking & Finance', 'Security Forces', 'Health Services',
  'Provincial Lok Sewa', 'Local Level (Nagarpalika)', 'Public Corporation', 'IT & Engineering',
];
const PROVINCES = ['All Nepal', 'Koshi', 'Madhesh', 'Bagmati', 'Gandaki', 'Lumbini', 'Karnali', 'Sudurpashchim'];
const QUALS = ['SEE/SLC', '+2 High School', 'Bachelor Degree', 'Master Degree', 'MPhil/PhD'];
const ISO = /^\d{4}-\d{2}-\d{2}$/;
const BS = /^20\d{2}-\d{2}-\d{2}$/;

type Rec = Record<string, any>;

function todayIso(): string {
  // Nepal time (UTC+5:45) so a notice closes at the end of its Nepali day.
  return new Date(Date.now() + 345 * 60_000).toISOString().slice(0, 10);
}

function validate(r: Rec, i: number): string[] {
  const e: string[] = [];
  const need = ['id', 'title', 'organization', 'category', 'province', 'qualification', 'number_of_posts',
    'deadline_ad', 'deadline_bs', 'published_ad', 'official_source_url', 'noticeNumber'];
  for (const k of need) if (r[k] === undefined || r[k] === '' || r[k] === null) e.push(`missing ${k}`);
  if (r.category && !CATEGORIES.includes(r.category)) e.push(`bad category ${r.category}`);
  if (r.province && !PROVINCES.includes(r.province)) e.push(`bad province ${r.province}`);
  if (r.qualification && !QUALS.includes(r.qualification)) e.push(`bad qualification ${r.qualification}`);
  for (const k of ['deadline_ad', 'double_fee_deadline_ad', 'published_ad', 'exam_date_ad'])
    if (r[k] && !ISO.test(r[k])) e.push(`${k} not YYYY-MM-DD`);
  for (const k of ['deadline_bs', 'double_fee_deadline_bs', 'published_bs', 'exam_date_bs'])
    if (r[k] && !BS.test(r[k])) e.push(`${k} not BS YYYY-MM-DD`);
  if (r.double_fee_deadline_ad && r.deadline_ad && r.double_fee_deadline_ad < r.deadline_ad) e.push('double-fee date before deadline');
  if (r.official_source_url && !/^https:\/\//.test(r.official_source_url)) e.push('source url must be https');
  return e.map((m) => `#${i} ${r.id ?? '?'}: ${m}`);
}

/** Maps a compact record from the JSON file to the site's Vacancy shape. */
function toVacancy(r: Rec, verifiedAt: string) {
  const lastDate = r.double_fee_deadline_ad || r.deadline_ad;
  const status = lastDate < todayIso() ? 'expired' : 'published';
  const bsLine = [
    `Notice ${r.noticeNumber}${r.advertisementNumbers ? `, advertisement no. ${r.advertisementNumbers}` : ''}.`,
    `Published ${r.published_bs} BS (${r.published_ad}).`,
    `Apply by ${r.deadline_bs} BS (${r.deadline_ad})${r.double_fee_deadline_bs ? `; with double fee until ${r.double_fee_deadline_bs} BS (${r.double_fee_deadline_ad})` : ''}.`,
  ].join(' ');
  const base = normalizeVacancy({
    id: r.id,
    slug: generateVacancySlug(r.title, r.id),
    title: r.title,
    titleNp: r.titleNp,
    organization: r.organization,
    org: r.organization,
    shortOrg: r.shortOrg,
    department: r.department,
    position: r.position || r.title,
    number_of_posts: r.number_of_posts,
    province: r.province,
    district: r.district,
    job_level: r.job_level,
    employment_type: r.employment_type || 'Permanent',
    qualification: r.qualification,
    required_field: r.required_field || r.qualification_text,
    eligibleFields: r.eligibleFields,
    experience: r.experience,
    age_requirement: r.age,
    ageLimits: r.age ? { min: r.age.min, maxMale: r.age.maxMale, maxFemale: r.age.maxFemale } : undefined,
    category_requirements: r.quota,
    quotaBreakdown: r.quota,
    category: r.category,
    application_fee: r.fee ?? 0,
    application_start_date: r.published_ad,
    application_deadline: lastDate,
    singleFeeDeadline: r.deadline_ad,
    doubleFeeDeadline: r.double_fee_deadline_ad,
    exam_date: r.exam_date_ad,
    salary: r.salary,
    required_documents: r.required_documents,
    application_instructions: r.application_instructions,
    official_source_name: r.official_source_name,
    official_source_url: r.official_source_url,
    applyUrl: r.applyUrl || r.official_source_url,
    officialNoticeUrl: r.official_source_url,
    source_document: r.source_document || r.official_source_name || `${r.organization} notice ${r.noticeNumber}`,
    published_at: r.published_ad,
    verified_at: verifiedAt,
    verified_by: 'Official source import (scripts/import-vacancies.ts)',
    status,
    noticeNumber: r.noticeNumber,
    description: [r.description, bsLine, r.fee_note].filter(Boolean).join('\n\n'),
    qualifications: {
      minLevel: r.qualification,
      fields: r.eligibleFields?.length ? r.eligibleFields : [r.required_field || 'As per notice'],
      minAge: r.age?.min ?? 18,
      maxAge: r.age?.maxMale ?? 35,
    },
    syllabusPoints: r.syllabusPoints || ['Written exam, skill test and interview as per the published syllabus (see official notice).'],
    createdAt: r.published_ad,
    updatedAt: verifiedAt,
  } as any);
  // normalizeVacancy keeps only the known fields; add the traceability / BS-date extras after it.
  return {
    ...base,
    source: SOURCE_TAG,
    importedAt: new Date().toISOString(),
    deadlineBs: r.deadline_bs,
    doubleFeeDeadlineBs: r.double_fee_deadline_bs,
    publishedBs: r.published_bs,
    examDateBs: r.exam_date_bs,
    advertisementNumbers: r.advertisementNumbers,
    feeNote: r.fee_note,
    qualificationText: r.qualification_text,
  };
}

async function main() {
  const file = JSON.parse(readFileSync(DATA_FILE, 'utf8')) as { verified_at: string; vacancies: Rec[] };
  const recs = file.vacancies;
  const errors = recs.flatMap(validate);
  const ids = recs.map((r) => r.id);
  const dup = ids.filter((id, i) => ids.indexOf(id) !== i);
  if (dup.length) errors.push(`duplicate ids: ${[...new Set(dup)].join(', ')}`);
  if (errors.length) {
    console.error(`Validation failed:\n  ${errors.join('\n  ')}`);
    process.exit(1);
  }

  const docs = recs.map((r) => toVacancy(r, file.verified_at));
  const open = docs.filter((d) => d.status !== 'expired');
  console.log(`Records: ${docs.length} (open ${open.length}, closed ${docs.length - open.length}); today (NPT) ${todayIso()}`);
  console.table(docs.map((d: any) => ({
    id: d.id, org: d.shortOrg, title: String(d.title).slice(0, 48), posts: d.number_of_posts,
    deadline: d.singleFeeDeadline, lastDate: d.application_deadline, status: d.status,
  })));

  if (EMIT) {
    writeFileSync(EMIT, JSON.stringify(docs, null, 2));
    console.log(`Wrote ${docs.length} normalised docs to ${EMIT}`);
  }
  if (!CONFIRMED) {
    console.log('Dry run only. Re-run with --yes to write to Firestore.');
    return;
  }

  const { initializeApp, cert, deleteApp } = await import('firebase-admin/app');
  const { getFirestore } = await import('firebase-admin/firestore');
  let app;
  if (process.env.FIRESTORE_EMULATOR_HOST) {
    app = initializeApp({ projectId: process.env.FIREBASE_PROJECT_ID || 'sarkari-sanjha' });
    console.log(`Target: EMULATOR ${process.env.FIRESTORE_EMULATOR_HOST}`);
  } else {
    const { initAdmin } = await import('./lib/admin.ts');
    app = initAdmin().app;
    console.log('Target: LIVE Firestore');
  }
  const db = getFirestore(app);
  const clean = (v: unknown) => JSON.parse(JSON.stringify(v));

  const batch = db.batch();
  for (const d of docs) batch.set(db.collection('vacancies').doc(d.id), clean(d), { merge: true });
  await batch.commit();
  console.log(`Upserted ${docs.length} vacancies.`);

  if (ARCHIVE_IDS.length) {
    for (const id of ARCHIVE_IDS) {
      const ref = db.collection('vacancies').doc(id);
      if (!(await ref.get()).exists) { console.warn(`  skip ${id}: not found`); continue; }
      await ref.update({ status: 'archived', updatedAt: todayIso() });
      console.log(`  archived ${id}`);
    }
  }

  if (ARCHIVE_MISSING) {
    const prev = await db.collection('vacancies').where('source', '==', SOURCE_TAG).get();
    const keep = new Set(ids);
    const stale = prev.docs.filter((s) => !keep.has(s.id));
    if (stale.length) {
      const b = db.batch();
      stale.forEach((s) => b.update(s.ref, { status: 'archived', updatedAt: todayIso() }));
      await b.commit();
    }
    console.log(`Archived ${stale.length} earlier imported vacancies not in the file.`);
  }
  await deleteApp(app);
}

main().catch((err) => {
  console.error(`Import failed: ${(err as Error).message}`);
  process.exitCode = 1;
});
