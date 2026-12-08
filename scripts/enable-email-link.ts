/**
 * Turns on Firebase "Email link (passwordless sign-in)" while keeping email/password on.
 * Usage: GOOGLE_APPLICATION_CREDENTIALS=... npx tsx scripts/enable-email-link.ts
 */
import { GoogleAuth } from 'google-auth-library';

const project = 'sarkari-sanjha';
const auth = new GoogleAuth({ scopes: ['https://www.googleapis.com/auth/cloud-platform'] });
const client = await auth.getClient();
const url = `https://identitytoolkit.googleapis.com/admin/v2/projects/${project}/config`;
const before: any = (await client.request({ url })).data;
console.log('before:', JSON.stringify(before.signIn?.email));
await client.request({
  url: `${url}?updateMask=signIn.email.enabled,signIn.email.passwordRequired`,
  method: 'PATCH',
  data: { signIn: { email: { enabled: true, passwordRequired: false } } },
});
const after: any = (await client.request({ url })).data;
console.log('after:', JSON.stringify(after.signIn?.email));
