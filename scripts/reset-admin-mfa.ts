// Usage: npm run admin:mfa-reset -- <email>
// Last-resort recovery when an admin lost both their phone and backup codes (normally a super admin
// resets others from the panel: POST /api/admin/mfa-reset). Removes their authenticator secret and the
// 2-step session claim; on the next visit to the admin panel they set it up again.
import { getAuth } from 'firebase-admin/auth';
import { getFirestore } from 'firebase-admin/firestore';
import { initAdmin } from './lib/admin.ts';

async function main() {
  const email = (process.argv[2] || '').trim().toLowerCase();
  if (!email.includes('@')) {
    console.error('Usage: npm run admin:mfa-reset -- <email>');
    process.exit(1);
  }
  const { app } = initAdmin();
  const auth = getAuth(app);
  const user = await auth.getUserByEmail(email);
  const { amfa: _a, amfaExp: _e, ...rest } = (user.customClaims || {}) as Record<string, unknown>;
  await auth.setCustomUserClaims(user.uid, rest);
  await getFirestore(app).doc(`admin_mfa/${user.uid}`).delete();
  await auth.revokeRefreshTokens(user.uid);
  console.log(`Reset two-step verification for ${email}. They must sign in again and set it up.`);
}

main().catch((e) => {
  console.error('Error:', e.message ?? e);
  process.exit(1);
});
