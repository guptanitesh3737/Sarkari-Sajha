// Push notifications through Firebase Cloud Messaging (HTTP v1) with the service account.
// Nothing here ever throws into the caller: failures are logged and reported in the result.
//
// Topics the app subscribes to: `all`, `vacancies`, `exams`, `exam_<slug>`, and exactly one of
// `lang_en` / `lang_np` (so bilingual messages can go out in the reader's language).
// In local dev (FIRESTORE_EMULATOR_HOST set) or without a service account nothing is sent:
// the message is logged instead, unless PUSH_LIVE=1.
import type { Env } from '../env';
import { getAccessToken } from './google-auth';
import { createDoc, deleteDoc, setDoc } from './firestore';

type Json = Record<string, any>;

export interface PushContent {
  title: string;
  body: string;
  /** Nepali copy; when set (and different) readers on `lang_np` get it instead. */
  titleNp?: string;
  bodyNp?: string;
  /** What the app opens on tap, e.g. `/vacancy/vac_1`, `/quiz/exam/kharidar`, `/notifications`. */
  route: string;
  /** vacancy | announcement | broadcast | quiz | exam | deadline_reminder … */
  type: string;
  id?: string;
}

export interface PushResult {
  sent: number;
  failed: number;
  dryRun: boolean;
  removedTokens?: number;
}

type Target = { topic: string } | { condition: string } | { token: string };

const TOPIC_RE = /^[a-zA-Z0-9-_.~%]{1,900}$/;
/** Topic-safe version of an id/slug (e.g. exam profile slug -> `exam_<slug>`). */
export const topicSafe = (s: string) => String(s).toLowerCase().replace(/[^a-z0-9-_.~]/g, '_').slice(0, 80);

export const pushLive = (env: Env) =>
  env.PUSH_LIVE === '1' || (!env.FIRESTORE_EMULATOR_HOST && !!env.FIREBASE_SERVICE_ACCOUNT?.trim());

const clip = (s: string, n: number) => (s.length > n ? `${s.slice(0, n - 1)}…` : s);

/** The FCM v1 `message` object (exported for tests / one-off scripts). */
export function buildMessage(target: Target, title: string, body: string, data: Record<string, string>) {
  return {
    ...target,
    notification: { title: clip(title, 120), body: clip(body, 400) },
    data,
    android: {
      priority: 'high',
      ttl: '86400s',
      notification: { channel_id: 'updates', tag: data.id ? `${data.type}_${data.id}` : undefined },
    },
  };
}

const dataOf = (c: PushContent): Record<string, string> => {
  const d: Record<string, string> = { type: c.type, route: c.route };
  if (c.id) d.id = c.id;
  return d;
};

async function sendOne(env: Env, message: Json): Promise<{ ok: boolean; status: number; code?: string }> {
  const project = env.FCM_PROJECT_ID || env.FIREBASE_PROJECT_ID;
  const res = await fetch(`https://fcm.googleapis.com/v1/projects/${project}/messages:send`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${await getAccessToken(env)}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ message }),
  });
  if (res.ok) return { ok: true, status: res.status };
  const text = await res.text().catch(() => '');
  const code = /"errorCode":\s*"([A-Z_]+)"/.exec(text)?.[1] || /"status":\s*"([A-Z_]+)"/.exec(text)?.[1];
  console.warn('[push] FCM error', res.status, code, text.slice(0, 200));
  return { ok: false, status: res.status, code };
}
/** Each topic expression, paired with the language copy its readers get. */
function bilingual(expr: string, c: PushContent): { target: Target; title: string; body: string }[] {
  const np = (c.titleNp && c.titleNp !== c.title) || (c.bodyNp && c.bodyNp !== c.body);
  if (!np) return [{ target: TOPIC_RE.test(expr) ? { topic: expr } : { condition: expr }, title: c.title, body: c.body }];
  const scope = TOPIC_RE.test(expr) ? `'${expr}' in topics` : `(${expr})`;
  return [
    { target: { condition: `${scope} && 'lang_en' in topics` }, title: c.title, body: c.body },
    { target: { condition: `${scope} && 'lang_np' in topics` }, title: c.titleNp || c.title, body: c.bodyNp || c.body },
  ];
}

/**
 * Push to everyone subscribed to `topic` (or any of `topics`, max 3 so the language split fits
 * FCM's 5-topic condition limit). Bilingual content is split by the `lang_*` topics.
 */
export async function sendToTopic(env: Env, topic: string | string[], content: PushContent): Promise<PushResult> {
  const topics = (Array.isArray(topic) ? topic : [topic]).filter((t) => TOPIC_RE.test(t)).slice(0, 3);
  const result: PushResult = { sent: 0, failed: 0, dryRun: !pushLive(env) };
  if (!topics.length) return result;
  const expr = topics.length === 1 ? topics[0] : topics.map((t) => `'${t}' in topics`).join(' || ');
  const msgs = bilingual(expr, content).map((m) => buildMessage(m.target, m.title, m.body, dataOf(content)));
  if (result.dryRun) {
    console.log('[push:dry-run] topic', JSON.stringify(msgs));
    result.sent = msgs.length;
    return result;
  }
  for (const m of msgs) {
    try {
      const r = await sendOne(env, m);
      r.ok ? result.sent++ : result.failed++;
    } catch (e) {
      result.failed++;
      console.warn('[push] topic send failed', String(e).slice(0, 200));
    }
  }
  return result;
}

export interface TokenTarget {
  token: string;
  /** devices/{docId}, deleted when FCM says the token is gone. */
  docId?: string;
  lang?: string;
}

/** Push to specific devices (each in its own language). Unregistered tokens are removed. */
export async function sendToTokens(env: Env, targets: TokenTarget[], content: PushContent): Promise<PushResult> {
  const result: PushResult = { sent: 0, failed: 0, dryRun: !pushLive(env), removedTokens: 0 };
  const msgFor = (t: TokenTarget) =>
    t.lang === 'np'
      ? buildMessage({ token: t.token }, content.titleNp || content.title, content.bodyNp || content.body, dataOf(content))
      : buildMessage({ token: t.token }, content.title, content.body, dataOf(content));
  if (result.dryRun) {
    console.log('[push:dry-run] tokens', targets.length, JSON.stringify(targets.length ? { ...msgFor(targets[0]), token: '<redacted>' } : {}));
    result.sent = targets.length;
    return result;
  }
  await Promise.all(
    targets.map(async (t) => {
      try {
        const r = await sendOne(env, msgFor(t));
        if (r.ok) { result.sent++; return; }
        result.failed++;
        if (t.docId && (r.status === 404 || r.code === 'UNREGISTERED' || (r.status === 400 && r.code === 'INVALID_ARGUMENT'))) {
          await deleteDoc(env, `devices/${t.docId}`).catch(() => {});
          result.removedTokens!++;
        }
      } catch (e) {
        result.failed++;
        console.warn('[push] token send failed', String(e).slice(0, 200));
      }
    }),
  );
  return result;
}

/** Device doc id for a token (never store raw tokens as ids). */
export async function deviceId(token: string): Promise<string> {
  const h = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(token));
  return [...new Uint8Array(h)].map((b) => b.toString(16).padStart(2, '0')).join('').slice(0, 40);
}

/**
 * Run `send` at most once per `key` (atomic create of `push_sent/{key}`), so re-saves and
 * retries never push twice. Logs the delivery in `notification_logs` for the admin panel.
 */
export async function pushOnce(env: Env, key: string, trigger: string, send: () => Promise<PushResult>): Promise<PushResult | null> {
  try {
    const id = topicSafe(key);
    if (!(await createDoc(env, `push_sent/${id}`, { key, trigger, at: new Date().toISOString() }))) return null;
    const r = await send();
    const now = new Date().toISOString();
    await setDoc(env, `push_sent/${id}`, { ...r, finishedAt: now }, { merge: true }).catch(() => {});
    await setDoc(env, `notification_logs/push_${id}`, {
      id: `push_${id}`,
      vacancyTitle: trigger.slice(0, 200),
      channel: 'push',
      recipientPhoneOrEmail: r.dryRun ? 'FCM topic (dry run)' : 'FCM topic',
      sentAt: now.replace('T', ' ').substring(0, 19),
      status: r.failed && !r.sent ? 'failed' : 'sent',
      triggerType: 'Push',
    }).catch(() => {});
    return r;
  } catch (e) {
    console.warn('[push] pushOnce failed', key, String(e).slice(0, 200));
    return null;
  }
}

/** Fire-and-forget on the request's execution context (falls back to a detached promise). */
export function inBackground(c: { executionCtx: { waitUntil(p: Promise<unknown>): void } }, p: Promise<unknown>) {
  const safe = p.catch((e) => console.warn('[push] background task failed', String(e).slice(0, 200)));
  try { c.executionCtx.waitUntil(safe); } catch { /* no execution context (tests) */ }
}
