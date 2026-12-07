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

  const totp = (user.multiFactor?.enrolledFactors ?? []).some((f) => f.factorId === 'totp');
  console.log(`TOTP second factor enrolled: ${totp ? 'yes' : 'NO'}`);
  if (!totp && role !== 'none') {
    console.warn('WARNING: admin access requires TOTP 2-step verification. The user must enroll before using admin features.');
  }
}

main().catch((e) => {
  console.error('Error:', e.message ?? e);
  process.exit(1);
});
