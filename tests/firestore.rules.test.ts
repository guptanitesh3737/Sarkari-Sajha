import { test, before, after, beforeEach, describe } from 'node:test';
import { readFileSync } from 'node:fs';
import { initializeTestEnvironment, assertFails, assertSucceeds, type RulesTestEnvironment } from '@firebase/rules-unit-testing';
import { doc, getDoc, setDoc, updateDoc, deleteDoc } from 'firebase/firestore';

let env: RulesTestEnvironment;

before(async () => {
  const [host, port] = (process.env.FIRESTORE_EMULATOR_HOST || '127.0.0.1:8080').split(':');
  env = await initializeTestEnvironment({
    projectId: 'demo-sarkarisajha',
    firestore: { rules: readFileSync('firestore.rules', 'utf8'), host, port: Number(port) },
  });
});
after(async () => { await env?.cleanup(); });

beforeEach(async () => {
  await env.clearFirestore();
  await env.withSecurityRulesDisabled(async (ctx) => {
    const db = ctx.firestore();
    await setDoc(doc(db, 'users/alice'), { displayName: 'Alice', role: 'candidate', status: 'active', isSubscriber: false });
    await setDoc(doc(db, 'users/bob'), { displayName: 'Bob', role: 'candidate' });
    await setDoc(doc(db, 'users/sus'), { displayName: 'Sus', role: 'candidate', status: 'suspended' });
    await setDoc(doc(db, 'quiz_attempts/a1'), { userId: 'alice', score: 5 });
    await setDoc(doc(db, 'applications/app1'), { userId: 'alice', vacancyId: 'v1', status: 'Applied' });
    await setDoc(doc(db, 'in_app_notifications/n1'), { userId: 'alice', title: 'Hi', isRead: false });
  });
});

const alice = () => env.authenticatedContext('alice').firestore();

describe('users', () => {
  test('owner cannot change own role', async () => {
    await assertFails(updateDoc(doc(alice(), 'users/alice'), { role: 'super_admin' }));
  });
  test('owner cannot change own status', async () => {
    await assertFails(updateDoc(doc(alice(), 'users/alice'), { status: 'suspended' }));
  });
  test('owner cannot set isSubscriber', async () => {
    await assertFails(updateDoc(doc(alice(), 'users/alice'), { isSubscriber: true }));
  });
  test('owner can update displayName', async () => {
    await assertSucceeds(updateDoc(doc(alice(), 'users/alice'), { displayName: 'Alice B' }));
  });
  test('owner writing same protected value is fine', async () => {
    await assertSucceeds(setDoc(doc(alice(), 'users/alice'), { displayName: 'X', role: 'candidate' }, { merge: true }));
  });
  test('owner cannot create with elevated role or premium', async () => {
    const c = env.authenticatedContext('newbie').firestore();
    await assertFails(setDoc(doc(c, 'users/newbie'), { role: 'admin' }));
    await assertFails(setDoc(doc(c, 'users/newbie'), { isSubscriber: true }));
    await assertSucceeds(setDoc(doc(c, 'users/newbie'), { role: 'candidate', displayName: 'N', subscriptionPlan: 'Free Plan', isSubscriber: false }));
  });
  test('client first-create payload (Free Plan / inactive) succeeds for a normal user', async () => {
    const c = env.authenticatedContext('fresh').firestore();
    await assertSucceeds(setDoc(doc(c, 'users/fresh'), {
      email: 'f@x.com', displayName: 'F', role: 'candidate', status: 'active',
      isSubscriber: false, subscriptionPlan: 'Free Plan', subscriptionStatus: 'inactive',
    }));
  });
  test('suspended owner cannot update own doc', async () => {
    const c = env.authenticatedContext('sus').firestore();
    await assertFails(updateDoc(doc(c, 'users/sus'), { displayName: 'Z' }));
  });
  test('no email is special any more: nobody can give themselves a role', async () => {
    const c = env.authenticatedContext('boot', { email: 'vlamdirp97@gmail.com', email_verified: true }).firestore();
    await assertFails(setDoc(doc(c, 'users/boot'), { role: 'super_admin' }));
  });
  test('non-owner cannot read another user', async () => {
    const c = env.authenticatedContext('bob').firestore();
    await assertFails(getDoc(doc(c, 'users/alice')));
  });
  test('owner can read self', async () => {
    await assertSucceeds(getDoc(doc(alice(), 'users/alice')));
  });
});

describe('quiz_attempts', () => {
  test('client write denied', async () => {
    await assertFails(setDoc(doc(alice(), 'quiz_attempts/a2'), { userId: 'alice', score: 99 }));
    await assertFails(updateDoc(doc(alice(), 'quiz_attempts/a1'), { score: 100 }));
    await assertFails(deleteDoc(doc(alice(), 'quiz_attempts/a1')));
  });
  test('owner read allowed, other denied', async () => {
    await assertSucceeds(getDoc(doc(alice(), 'quiz_attempts/a1')));
    await assertFails(getDoc(doc(env.authenticatedContext('bob').firestore(), 'quiz_attempts/a1')));
  });
});

describe('applications / saved_vacancies', () => {
  test('userId spoof denied', async () => {
    await assertFails(setDoc(doc(alice(), 'applications/x'), { userId: 'bob', vacancyId: 'v1', status: 'Applied' }));
  });
  test('valid create allowed; bad status/oversize notes denied', async () => {
    await assertSucceeds(setDoc(doc(alice(), 'applications/ok'), { userId: 'alice', vacancyId: 'v1', status: 'Interview', notes: 'n' }));
    await assertFails(setDoc(doc(alice(), 'applications/bad'), { userId: 'alice', vacancyId: 'v1', status: 'Hacked' }));
    await assertFails(setDoc(doc(alice(), 'applications/big'), { userId: 'alice', vacancyId: 'v1', notes: 'a'.repeat(2001) }));
  });
  test('cannot reassign userId on update', async () => {
    await assertFails(updateDoc(doc(alice(), 'applications/app1'), { userId: 'bob' }));
  });
  test('saved_vacancies requires Bookmarked status', async () => {
    await assertSucceeds(setDoc(doc(alice(), 'saved_vacancies/s1'), { userId: 'alice', vacancyId: 'v1', status: 'Bookmarked' }));
    await assertFails(setDoc(doc(alice(), 'saved_vacancies/s2'), { userId: 'alice', vacancyId: 'v1', status: 'Selected' }));
  });
  test('suspended user cannot create', async () => {
    const c = env.authenticatedContext('sus').firestore();
    await assertFails(setDoc(doc(c, 'saved_vacancies/s3'), { userId: 'sus', vacancyId: 'v1', status: 'Bookmarked' }));
  });
});

describe('in_app_notifications', () => {
  test('owner can mark read but not change title', async () => {
    await assertSucceeds(updateDoc(doc(alice(), 'in_app_notifications/n1'), { isRead: true, readAt: 'now' }));
    await assertFails(updateDoc(doc(alice(), 'in_app_notifications/n1'), { title: 'Pwned' }));
  });
  test('non-admin cannot create', async () => {
    await assertFails(setDoc(doc(alice(), 'in_app_notifications/n2'), { userId: 'alice', title: 't' }));
  });
});

describe('public submissions', () => {
  test('anonymous feedback ok, huge message denied', async () => {
    const anon = env.unauthenticatedContext().firestore();
    await assertSucceeds(setDoc(doc(anon, 'beta_feedbacks/f1'), { message: 'hello' }));
    await assertFails(setDoc(doc(anon, 'beta_feedbacks/f2'), { message: 'a'.repeat(5001) }));
  });
  test('spoofed userId denied', async () => {
    await assertFails(setDoc(doc(alice(), 'vacancy_reports/r1'), { userId: 'bob', description: 'x' }));
    await assertSucceeds(setDoc(doc(alice(), 'vacancy_reports/r2'), { userId: 'alice', description: 'x' }));
  });
});

describe('admin claims', () => {
  // Admin rights need the role AND the 2-step pass for this sign-in session (amfa == auth_time, not expired).
  const now = () => Math.floor(Date.now() / 1000);
  const adminCtx = (uid: string, role: string, extra: Record<string, unknown> = {}) =>
    env.authenticatedContext(uid, { role, auth_time: 1000, amfa: 1000, amfaExp: now() + 3600, ...extra }).firestore();

  test('admin with 2-step pass can write vacancies, normal user cannot', async () => {
    await assertSucceeds(setDoc(doc(adminCtx('adm', 'admin'), 'vacancies/v1'), { title: 'T' }));
    await assertFails(setDoc(doc(alice(), 'vacancies/v2'), { title: 'T' }));
  });
  test('admin role without the 2-step pass is refused', async () => {
    await assertFails(setDoc(doc(env.authenticatedContext('adm', { role: 'admin' }).firestore(), 'vacancies/v3'), { title: 'T' }));
  });
  test('a pass from another sign-in session is refused', async () => {
    await assertFails(setDoc(doc(adminCtx('adm', 'admin', { auth_time: 2000 }), 'vacancies/v4'), { title: 'T' }));
  });
  test('an expired pass is refused', async () => {
    await assertFails(setDoc(doc(adminCtx('adm', 'admin', { amfaExp: now() - 10 }), 'vacancies/v5'), { title: 'T' }));
  });
  test('editor cannot read users; admin can', async () => {
    await assertFails(getDoc(doc(adminCtx('ed', 'editor'), 'users/alice')));
    await assertSucceeds(getDoc(doc(adminCtx('adm', 'admin'), 'users/alice')));
  });
  test('admin_mfa secrets are never readable by clients, even admins', async () => {
    await assertFails(getDoc(doc(adminCtx('adm', 'super_admin'), 'admin_mfa/adm')));
    await assertFails(getDoc(doc(env.authenticatedContext('adm').firestore(), 'admin_mfa/adm')));
  });
});

