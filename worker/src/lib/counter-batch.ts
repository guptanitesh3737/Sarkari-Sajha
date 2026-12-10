// In-memory batching of Firestore counter increments (views, apply clicks, searches, daily totals).
// Instead of one Firestore write per hit, hits are summed per document in isolate memory and
// written together later (see `scheduleCounterFlush` in routes/public.ts). Many hits on one doc
// within a flush period cost ONE write. Pending deltas are lost if the isolate is evicted before a
// flush, so counts are approximate by design. Pure module: no Workers / Firestore imports.

export interface PendingWrite {
  path: string;
  inc: Record<string, number>;
  extra: Record<string, unknown>;
  since: number;
}

export class CounterBatch {
  private pending = new Map<string, PendingWrite>();

  constructor(private readonly maxDocs = 400) {}

  /** Add increments (and fields to merge, latest wins) for a document path. Returns false if the batch is full. */
  add(path: string, inc: Record<string, number>, extra: Record<string, unknown> = {}, now = Date.now()): boolean {
    let p = this.pending.get(path);
    if (!p) {
      if (this.pending.size >= this.maxDocs) return false;
      p = { path, inc: {}, extra: {}, since: now };
      this.pending.set(path, p);
    }
    for (const [k, n] of Object.entries(inc)) {
      if (!n || !Number.isFinite(n)) continue;
      p.inc[k] = (p.inc[k] || 0) + n;
    }
    Object.assign(p.extra, extra);
    return true;
  }

  /** Not-yet-written increments for a path (empty object when none). */
  peek(path: string): Record<string, number> {
    return { ...(this.pending.get(path)?.inc || {}) };
  }

  /** Forget pending increments for a path (e.g. the document was deleted). */
  discard(path: string): void {
    this.pending.delete(path);
  }

  get size(): number {
    return this.pending.size;
  }

  /** Oldest pending timestamp, or null when empty. */
  oldest(): number | null {
    let o: number | null = null;
    for (const p of this.pending.values()) if (o === null || p.since < o) o = p.since;
    return o;
  }

  /**
   * Remove and return every pending write whose first hit is at least `minAgeMs` old (all of them
   * when `minAgeMs` is 0). Entries with no non-zero increments are dropped.
   */
  drain(now = Date.now(), minAgeMs = 0): PendingWrite[] {
    const out: PendingWrite[] = [];
    for (const [path, p] of this.pending) {
      if (now - p.since < minAgeMs) continue;
      this.pending.delete(path);
      if (Object.values(p.inc).some((n) => n !== 0)) out.push(p);
    }
    return out;
  }

  /** Put writes back after a failed flush, merging with anything added meanwhile. */
  restore(writes: PendingWrite[]): void {
    for (const w of writes) {
      const cur = this.pending.get(w.path);
      if (!cur) {
        if (this.pending.size >= this.maxDocs) continue;
        this.pending.set(w.path, { ...w, inc: { ...w.inc }, extra: { ...w.extra } });
        continue;
      }
      for (const [k, n] of Object.entries(w.inc)) cur.inc[k] = (cur.inc[k] || 0) + n;
      cur.extra = { ...w.extra, ...cur.extra };
      cur.since = Math.min(cur.since, w.since);
    }
  }
}
