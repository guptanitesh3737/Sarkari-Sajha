/**
 * Adds a hostname to Firebase Auth "authorized domains" (needed for sign-in on a new host).
 * Usage: GOOGLE_APPLICATION_CREDENTIALS=... npx tsx scripts/add-auth-domain.ts <hostname>
 */
import { GoogleAuth } from 'google-auth-library';

const host = process.argv[2];
if (!host) throw new Error('usage: add-auth-domain.ts <hostname>');
const project = 'sarkari-sanjha';
const auth = new GoogleAuth({ scopes: ['https://www.googleapis.com/auth/cloud-platform'] });
const client = await auth.getClient();
const url = `https://identitytoolkit.googleapis.com/admin/v2/projects/${project}/config`;
const cfg: any = (await client.request({ url })).data;
const domains: string[] = cfg.authorizedDomains || [];
if (domains.includes(host)) {
  console.log('already authorized:', domains.join(', '));
} else {
  const next = [...domains, host];
  await client.request({ url: `${url}?updateMask=authorizedDomains`, method: 'PATCH', data: { authorizedDomains: next } });
  console.log('authorized domains now:', next.join(', '));
}
