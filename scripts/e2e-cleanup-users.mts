import { initializeApp, cert } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
const app = initializeApp({ credential: cert(process.env.GOOGLE_APPLICATION_CREDENTIALS!) });
const res = await getAuth(app).listUsers(1000);
const e2e = res.users.filter(u => (u.email || '').startsWith('e2e-'));
console.log('total users', res.users.length, 'e2e leftovers', e2e.length);
if (process.argv[2] === '--delete' && e2e.length) { await getAuth(app).deleteUsers(e2e.map(u => u.uid)); console.log('deleted', e2e.length); }
