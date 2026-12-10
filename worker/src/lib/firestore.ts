// Minimal Firestore REST client (v1). No SDK: tiny and fast on Workers.
import type { Env } from '../env';
import { getAccessToken } from './google-auth';

export type Json = Record<string, any>;
export type Doc = Json & { id: string };

// ---------- typed value <-> plain JSON ----------
export function toValue(v: any): any {
  if (v === null || v === undefined) return { nullValue: null };
  switch (typeof v) {
    case 'boolean': return { booleanValue: v };
    case 'number':
      return Number.isInteger(v) ? { integerValue: String(v) } : { doubleValue: v };
    case 'string': return { stringValue: v };
  }
  if (v instanceof Date) return { timestampValue: v.toISOString() };
  if (Array.isArray(v)) return { arrayValue: { values: v.filter((x) => x !== undefined).map(toValue) } };
  return { mapValue: { fields: toFields(v) } };
}

export function toFields(obj: Json): Json {
  const out: Json = {};
  for (const [k, v] of Object.entries(obj)) if (v !== undefined) out[k] = toValue(v);
  return out;
}

export function fromValue(v: any): any {
  if (v == null) return null;
  if ('nullValue' in v) return null;
  if ('stringValue' in v) return v.stringValue;
  if ('booleanValue' in v) return v.booleanValue;
  if ('integerValue' in v) return Number(v.integerValue);
  if ('doubleValue' in v) return v.doubleValue;
  if ('timestampValue' in v) return v.timestampValue; // ISO string
  if ('referenceValue' in v) return v.referenceValue;
  if ('geoPointValue' in v) return v.geoPointValue;
  if ('bytesValue' in v) return v.bytesValue;
  if ('arrayValue' in v) return (v.arrayValue.values || []).map(fromValue);
  if ('mapValue' in v) return fromFields(v.mapValue.fields || {});
  return null;
}

export function fromFields(fields: Json = {}): Json {
  const out: Json = {};
  for (const [k, v] of Object.entries(fields)) out[k] = fromValue(v);
  return out;
}

/** Firestore document -> `{ id, ...data }` (data's own `id` field wins if present). */
function fromDocument(d: any): Doc {
  const id = String(d.name).split('/').pop() as string;
  return { id, ...fromFields(d.fields) } as Doc;
}

// ---------- plumbing ----------
export class FirestoreError extends Error {
  constructor(public status: number, message: string) { super(message); }
}

const dbPath = (env: Env) => `projects/${env.FIREBASE_PROJECT_ID}/databases/(default)/documents`;
const base = (env: Env) =>
  env.FIRESTORE_EMULATOR_HOST
    ? `http://${env.FIRESTORE_EMULATOR_HOST}/v1`
    : 'https://firestore.googleapis.com/v1';

async function authHeader(env: Env): Promise<string> {
  return env.FIRESTORE_EMULATOR_HOST ? 'Bearer owner' : `Bearer ${await getAccessToken(env)}`;
}

async function call(env: Env, method: string, url: string, body?: any, okStatuses: number[] = []): Promise<any> {
  const res = await fetch(url, {
    method,
    headers: { Authorization: await authHeader(env), 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  if (res.ok) return res.status === 204 ? {} : res.json();
  if (okStatuses.includes(res.status)) return null;
  throw new FirestoreError(res.status, `Firestore ${method} ${res.status}: ${(await res.text()).slice(0, 300)}`);
}

const encPath = (p: string) => p.split('/').map(encodeURIComponent).join('/');
const docUrl = (env: Env, path: string) => `${base(env)}/${dbPath(env)}/${encPath(path)}`;
/** Quote a top-level field name for use in fieldPaths. */
const fp = (k: string) => (/^[A-Za-z_][A-Za-z0-9_]*$/.test(k) ? k : '`' + k.replace(/[`\\]/g, '\\$&') + '`');
const maskQS = (keys: string[]) => keys.map((k) => `updateMask.fieldPaths=${encodeURIComponent(fp(k))}`).join('&');
const definedKeys = (o: Json) => Object.keys(o).filter((k) => o[k] !== undefined);

// ---------- CRUD ----------
/** Read a document by path ("users/abc"). Returns null if missing. */
export async function getDoc(env: Env, path: string): Promise<Doc | null> {
  const d = await call(env, 'GET', docUrl(env, path), undefined, [404]);
  return d ? fromDocument(d) : null;
}

/** Create/overwrite a document. `{merge:true}` only touches the given top-level keys. */
export async function setDoc(env: Env, path: string, data: Json, opts: { merge?: boolean } = {}): Promise<void> {
  const qs = opts.merge ? '?' + (maskQS(definedKeys(data)) || 'updateMask.fieldPaths=__none__') : '';
  await call(env, 'PATCH', docUrl(env, path) + qs, { fields: toFields(data) });
}

/** Update top-level keys of an EXISTING document (404 error if missing). */
export async function updateDoc(env: Env, path: string, data: Json): Promise<void> {
  const qs = '?currentDocument.exists=true&' + maskQS(definedKeys(data));
  await call(env, 'PATCH', docUrl(env, path) + qs, { fields: toFields(data) });
}

export async function deleteDoc(env: Env, path: string): Promise<void> {
  await call(env, 'DELETE', docUrl(env, path));
}

/** Create a document only if it does not exist yet. Returns false if it already existed (atomic claim). */
export async function createDoc(env: Env, path: string, data: Json): Promise<boolean> {
  const i = path.lastIndexOf('/');
  const url = `${docUrl(env, path.slice(0, i))}?documentId=${encodeURIComponent(path.slice(i + 1))}`;
  const r = await call(env, 'POST', url, { fields: toFields(data) }, [409]);
  return r !== null;
}

/** Read many documents in one request (missing ones are omitted). */
export async function getDocs(env: Env, paths: string[]): Promise<Doc[]> {
  if (!paths.length) return [];
  const rows: any[] = await call(env, 'POST', `${base(env)}/${dbPath(env).replace('/documents', '')}/documents:batchGet`, {
    documents: paths.map((p) => `${dbPath(env)}/${p}`),
  });
  return rows.filter((r) => r.found).map((r) => fromDocument(r.found));
}

/** List documents in a collection (one page). Returns docs and next page token. */
export async function listDocs(env: Env, collection: string, pageSize = 100, pageToken?: string): Promise<{ docs: Doc[]; nextPageToken?: string }> {
  const qs = `?pageSize=${pageSize}` + (pageToken ? `&pageToken=${encodeURIComponent(pageToken)}` : '');
  const r = await call(env, 'GET', docUrl(env, collection) + qs);
  return { docs: (r.documents || []).map(fromDocument), nextPageToken: r.nextPageToken };
}

// ---------- queries ----------
export type Op = '==' | '!=' | '<' | '<=' | '>' | '>=' | 'in' | 'not-in' | 'array-contains' | 'array-contains-any';
const OPS: Record<Op, string> = {
  '==': 'EQUAL', '!=': 'NOT_EQUAL', '<': 'LESS_THAN', '<=': 'LESS_THAN_OR_EQUAL', '>': 'GREATER_THAN',
  '>=': 'GREATER_THAN_OR_EQUAL', in: 'IN', 'not-in': 'NOT_IN', 'array-contains': 'ARRAY_CONTAINS',
  'array-contains-any': 'ARRAY_CONTAINS_ANY',
};
export interface QueryOpts {
  /** Collection id ("vacancies") or, with `parent`, a subcollection id. */
  collection: string;
  /** Parent document path for subcollection queries ("users/abc"). */
  parent?: string;
  where?: [field: string, op: Op, value: any][];
  orderBy?: [field: string, dir?: 'asc' | 'desc'][];
  limit?: number;
  offset?: number;
}

function buildStructuredQuery(q: QueryOpts): Json {
  const sq: Json = { from: [{ collectionId: q.collection }] };
  if (q.where?.length) {
    const filters = q.where.map(([field, op, value]) => ({
      fieldFilter: { field: { fieldPath: fp(field) }, op: OPS[op], value: toValue(value) },
    }));
    sq.where = filters.length === 1 ? filters[0] : { compositeFilter: { op: 'AND', filters } };
  }
  if (q.orderBy?.length)
    sq.orderBy = q.orderBy.map(([f, d]) => ({ field: { fieldPath: fp(f) }, direction: d === 'desc' ? 'DESCENDING' : 'ASCENDING' }));
  if (q.limit) sq.limit = q.limit;
  if (q.offset) sq.offset = q.offset;
  return sq;
}
const parentUrl = (env: Env, parent?: string) => `${base(env)}/${dbPath(env)}${parent ? '/' + encPath(parent) : ''}`;

export async function runQuery(env: Env, q: QueryOpts): Promise<Doc[]> {
  const rows: any[] = await call(env, 'POST', `${parentUrl(env, q.parent)}:runQuery`, { structuredQuery: buildStructuredQuery(q) });
  return rows.filter((r) => r.document).map((r) => fromDocument(r.document));
}

/** COUNT(*) aggregation for a query (ignores limit/orderBy semantics beyond Firestore's own). */
export async function countDocs(env: Env, q: QueryOpts): Promise<number> {
  const rows: any[] = await call(env, 'POST', `${parentUrl(env, q.parent)}:runAggregationQuery`, {
    structuredAggregationQuery: {
      structuredQuery: buildStructuredQuery(q),
      aggregations: [{ alias: 'n', count: {} }],
    },
  });
  const v = rows?.[0]?.result?.aggregateFields?.n;
  return v ? Number(fromValue(v)) : 0;
}

// ---------- writes / batch / increment ----------
export type Write = Json; // raw Firestore Write object; build with the w* helpers below

const fullName = (env: Env, path: string) => `${dbPath(env)}/${path}`;
export const wSet = (env: Env, path: string, data: Json, merge = false): Write => ({
  update: { name: fullName(env, path), fields: toFields(data) },
  ...(merge ? { updateMask: { fieldPaths: definedKeys(data).map(fp) } } : {}),
});
export const wDelete = (env: Env, path: string): Write => ({ delete: fullName(env, path) });
/** Atomic numeric increment of fields (also creates the doc if missing), optionally with extra merged fields. */
export const wIncrement = (env: Env, path: string, inc: Record<string, number>, extra: Json = {}): Write => ({
  update: { name: fullName(env, path), fields: toFields(extra) },
  updateMask: { fieldPaths: definedKeys(extra).map(fp) },
  updateTransforms: Object.entries(inc).map(([k, n]) => ({
    fieldPath: fp(k),
    increment: Number.isInteger(n) ? { integerValue: String(n) } : { doubleValue: n },
  })),
});

/** Commit writes atomically, chunked to 500 per commit (each chunk is atomic). */
export async function batchWrite(env: Env, writes: Write[]): Promise<void> {
  for (let i = 0; i < writes.length; i += 500)
    await call(env, 'POST', `${base(env)}/${dbPath(env).replace('/documents', '')}/documents:commit`, { writes: writes.slice(i, i + 500) });
}

/**
 * Atomically increment fields on a doc (upsert) and return the new values,
 * e.g. `incrementDoc(env,'ai_usage/u_2026-01-01',{count:1},{userId:'u'})` -> `{count: 3}`.
 */
export async function incrementDoc(env: Env, path: string, inc: Record<string, number>, extra: Json = {}): Promise<Record<string, number>> {
  const r = await call(env, 'POST', `${base(env)}/${dbPath(env).replace('/documents', '')}/documents:commit`, {
    writes: [wIncrement(env, path, inc, extra)],
  });
  const results: any[] = r?.writeResults?.[0]?.transformResults || [];
  const out: Record<string, number> = {};
  Object.keys(inc).forEach((k, i) => { out[k] = Number(fromValue(results[i])); });
  return out;
}
