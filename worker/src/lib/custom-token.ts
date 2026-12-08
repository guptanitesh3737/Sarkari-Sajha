// Firebase custom tokens (for signInWithCustomToken after an email-code login).
// Signed with the service-account key; the Auth emulator accepts unsigned tokens.
import { SignJWT, UnsecuredJWT, importPKCS8 } from 'jose';
import type { Env } from '../env';

const AUD = 'https://identitytoolkit.googleapis.com/google.identity.identitytoolkit.v1.IdentityToolkit';

export async function createCustomToken(env: Env, uid: string): Promise<string> {
  if (env.FIREBASE_AUTH_EMULATOR_HOST) {
    return new UnsecuredJWT({ uid })
      .setIssuer('firebase-auth-emulator@example.com')
      .setSubject('firebase-auth-emulator@example.com')
      .setAudience(AUD)
      .setIssuedAt()
      .setExpirationTime('1h')
      .encode();
  }
  if (!env.FIREBASE_SERVICE_ACCOUNT) throw new Error('FIREBASE_SERVICE_ACCOUNT secret is not configured');
  const sa = JSON.parse(env.FIREBASE_SERVICE_ACCOUNT) as { client_email: string; private_key: string };
  const key = await importPKCS8(sa.private_key, 'RS256');
  return new SignJWT({ uid })
    .setProtectedHeader({ alg: 'RS256', typ: 'JWT' })
    .setIssuer(sa.client_email)
    .setSubject(sa.client_email)
    .setAudience(AUD)
    .setIssuedAt()
    .setExpirationTime('1h')
    .sign(key);
}
