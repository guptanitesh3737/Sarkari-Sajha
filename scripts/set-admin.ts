// Usage: tsx scripts/set-admin.ts <email> <super_admin|admin|editor|none>
import { getAuth } from 'firebase-admin/auth';
import { getFirestore, FieldValue } from 'firebase-admin/firestore';
import { initAdmin } from './lib/admin.ts';

const ROLES = ['super_admin', 'admin', 'editor', 'none'];

async function main() {
  const [email, role] = process.argv.slice(2);
  if (!email || !ROLES.includes(role)) {
    console.error('Usage: tsx scripts/set-admin.ts <email> <super_admin|admin|editor|none>');
    process.exit(1);
  }

  const { app } = initAdmin();
  const auth = getAuth(app);

  const user = await auth.getUserByEmail(email).catch((e) => {
    if (e.code === 'auth/user-not-found') throw new Error(`No user with email ${email}. They must sign up first.`);
    throw e;
  });
  if (!user.emailVerified) throw new Error(`${email} has not verified their email. Refusing.`);

  const { role: _old, ...rest } = (user.customClaims ?? {}) as Record<string, unknown>;
  await auth.setCustomUserClaims(user.uid, role === 'none' ? rest : { ...rest, role });

  await getFirestore(app)
    .doc(`users/${user.uid}`)
    .set({ role: role === 'none' ? 'candidate' : role, roleUpdatedAt: FieldValue.serverTimestamp() }, { merge: true });

  await auth.revokeRefreshTokens(user.uid);
  console.log(`Set role "${role}" for ${email} (uid ${user.uid}).`);
  console.log('The user must sign out and sign in again for the new claim to apply.');

  if (role !== 'none') {
    const enrolled = (await getFirestore(app).doc(`admin_mfa/${user.uid}`).get()).get('secret');
    console.log(`Authenticator app set up: ${enrolled ? 'yes' : 'not yet'}`);
    if (!enrolled) console.log('On first visit to the admin panel they will be asked to set up 2-step verification.');
  }
}

main().catch((e) => {
  console.error('Error:', e.message ?? e);
  process.exit(1);
});
