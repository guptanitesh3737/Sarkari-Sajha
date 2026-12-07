import type { Firestore } from 'firebase-admin/firestore';
import { getDb } from './firebase';

/**
 * Firestore-backed shared collections with a cheap version check.
 *
 * Each collection is held in memory per server instance (the existing route code keeps
 * working on plain arrays). A single `_meta/versions` document records a version stamp
 * per collection. Before handling a request the server reads that one document (at most
 * every few seconds) and reloads only the collections whose stamp changed. After a write
 * request, the arrays are diffed against a snapshot taken before the route ran and only
 * the changed documents are written back.
 */

export interface CollectionOptions<T> {
  /** Firestore collection name. */
  name: string;
  /** Read the current array (module variable in server.ts). */
  get: () => T[];
  /** Replace the current array. */
  set: (items: T[]) => void;
  /** Seed data used when Firestore has nothing yet (and as the in-memory fallback). */
  seed: T[];
  /** Field to order by and how many docs to load, for append-only logs. */
  orderBy?: string;
  limit?: number;
  /** Logs that are trimmed in memory should not delete documents in Firestore. */
  persistDeletes?: boolean;
  /** Append-only logs skip the version bump so other instances don't reload on every write. */
  bumpVersion?: boolean;
  /** Reload even without a version change after this long (for logs that skip bumping). */
  maxAgeMs?: number;
}

type Doc = Record<string, any> & { id?: string };

const META_COLLECTION = '_meta';
const META_DOC = 'versions';
const CHECK_INTERVAL_MS = Number(process.env.STORE_CHECK_INTERVAL_MS ?? 5000);

const idOf = (d: Doc) => (d && (d.id ?? d.uid ?? d.slug)) as string | undefined;

/** Firestore rejects some JS values; strip them so writes never fail on shape. */
const clean = (value: any): any => JSON.parse(JSON.stringify(value ?? null));

export class StoreRegistry {
  private cols: CollectionOptions<any>[] = [];
  private local: Record<string, string> = {};
  private loadedAt: Record<string, number> = {};
  private lastCheck = 0;
  private refreshing: Promise<void> | null = null;
  private seeded = false;

  register<T>(opts: CollectionOptions<T>) {
    this.cols.push({ persistDeletes: true, bumpVersion: true, ...opts });
  }

  get db(): Firestore | null {
    return getDb();
  }

  get enabled() {
    return !!this.db;
  }

  /** Bring every collection up to date. Cheap when nothing changed. */
  async refresh(force = false) {
    if (!this.db) return;
    const now = Date.now();
    if (!force && now - this.lastCheck < CHECK_INTERVAL_MS) return;
    if (this.refreshing) return this.refreshing;
    this.refreshing = this.doRefresh().finally(() => {
      this.refreshing = null;
    });
    return this.refreshing;
  }

  private async doRefresh() {
    const db = this.db!;
    this.lastCheck = Date.now();
    const metaRef = db.collection(META_COLLECTION).doc(META_DOC);
    const metaSnap = await metaRef.get();
    const remote: Record<string, string> = (metaSnap.exists ? metaSnap.data() : {}) || {};

    for (const col of this.cols) {
      const stamp = remote[col.name];
      const stale = col.maxAgeMs && Date.now() - (this.loadedAt[col.name] || 0) > col.maxAgeMs;
      if (!stamp) {
        // Nothing stored yet for this collection.
        if (!this.seeded && shouldAutoSeed()) await this.seedCollection(col);
        continue;
      }
      if (stamp === this.local[col.name] && !stale) continue;
      await this.load(col);
      this.local[col.name] = stamp;
    }
    this.seeded = true;
  }

  private async load(col: CollectionOptions<any>) {
    const db = this.db!;
    let q: FirebaseFirestore.Query = db.collection(col.name);
    if (col.orderBy) q = q.orderBy(col.orderBy, 'desc');
    if (col.limit) q = q.limit(col.limit);
    const snap = await q.get();
    col.set(snap.docs.map((d) => ({ ...d.data(), id: d.data().id ?? d.id })));
    this.loadedAt[col.name] = Date.now();
  }

  /** Write a collection's seed data into Firestore (one-time). */
  async seedCollection(col: CollectionOptions<any>) {
    const db = this.db!;
    const items = col.seed.filter((d: Doc) => idOf(d));
    for (let i = 0; i < items.length; i += 400) {
      const batch = db.batch();
      items.slice(i, i + 400).forEach((d: Doc) => batch.set(db.collection(col.name).doc(String(idOf(d))), clean(d)));
      await batch.commit();
    }
    const stamp = newStamp();
    await db.collection(META_COLLECTION).doc(META_DOC).set({ [col.name]: stamp }, { merge: true });
    this.local[col.name] = stamp;
    col.set([...col.seed]);
    this.loadedAt[col.name] = Date.now();
    console.log(`[store] Seeded ${items.length} docs into ${col.name}`);
  }

  async seedAll() {
    if (!this.db) throw new Error('Firestore is not configured.');
    for (const col of this.cols) await this.seedCollection(col);
    this.seeded = true;
  }

  /** Capture the state of every collection before a write request runs. */
  snapshot() {
    const snap: Record<string, Map<string, string>> = {};
    for (const col of this.cols) {
      const m = new Map<string, string>();
      for (const d of col.get()) {
        const id = idOf(d);
        if (id) m.set(String(id), JSON.stringify(d));
      }
      snap[col.name] = m;
    }
    return snap;
  }

  /** Write the documents that changed since `before`. Returns the number of writes. */
  async persist(before: Record<string, Map<string, string>>) {
    if (!this.db) return 0;
    const db = this.db;
    let writes = 0;
    const metaUpdate: Record<string, string> = {};

    for (const col of this.cols) {
      const prev = before[col.name] || new Map();
      const now = new Map<string, Doc>();
      for (const d of col.get()) {
        const id = idOf(d);
        if (id) now.set(String(id), d);
      }
      const ops: { type: 'set' | 'delete'; id: string; data?: Doc }[] = [];
      for (const [id, d] of now) {
        const json = JSON.stringify(d);
        if (prev.get(id) !== json) ops.push({ type: 'set', id, data: d });
      }
      if (col.persistDeletes) {
        for (const id of prev.keys()) if (!now.has(id)) ops.push({ type: 'delete', id });
      }
      if (!ops.length) continue;

      for (let i = 0; i < ops.length; i += 400) {
        const batch = db.batch();
        ops.slice(i, i + 400).forEach((op) => {
          const ref = db.collection(col.name).doc(op.id);
          if (op.type === 'set') batch.set(ref, clean(op.data));
          else batch.delete(ref);
        });
        await batch.commit();
      }
      writes += ops.length;
      if (col.bumpVersion) {
        const stamp = newStamp();
        metaUpdate[col.name] = stamp;
        this.local[col.name] = stamp;
      }
    }

    if (Object.keys(metaUpdate).length) {
      await db.collection(META_COLLECTION).doc(META_DOC).set(metaUpdate, { merge: true });
      writes += 1;
    }
    return writes;
  }
}

const newStamp = () => `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;

/** Seed automatically against the emulator, or when explicitly allowed. */
const shouldAutoSeed = () => !!process.env.FIRESTORE_EMULATOR_HOST || process.env.SEED_ON_EMPTY === 'true';
