// Usage: tsx scripts/enable-mfa.ts
// Enables TOTP multi-factor auth for the project.
// NOTE: MFA requires Identity Platform to be enabled on the project (a free-tier-friendly
// upgrade of Firebase Auth). Without it, the API fails with CONFIGURATION_NOT_FOUND / 
// "requires Identity Platform".
import { getAuth } from 'firebase-admin/auth';
import { initAdmin } from './lib/admin.ts';

async function main() {
  const { app } = initAdmin();
  try {
    const cfg = await getAuth(app)
      .projectConfigManager()
      .updateProjectConfig({
        multiFactorConfig: {
          state: 'ENABLED',
          providerConfigs: [{ state: 'ENABLED', totpProviderConfig: { adjacentIntervals: 5 } }],
        },
      });
    console.log('TOTP MFA enabled. Resulting multiFactorConfig:');
    console.log(JSON.stringify(cfg.multiFactorConfig, null, 2));
  } catch (e: any) {
    const msg = String(e?.message ?? e);
    if (/identity platform|CONFIGURATION_NOT_FOUND|billing|upgrade/i.test(msg) || e?.code === 'auth/configuration-not-found') {
      console.error('Identity Platform is not enabled on this project.');
      console.error('Upgrade in Firebase Console -> Authentication -> Settings, then re-run this script.');
      process.exit(1);
    }
    throw e;
  }
}

main().catch((e) => {
  console.error('Error:', e.message ?? e);
  process.exit(1);
});
