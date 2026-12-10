import type { App } from '../env';
import { registerHealth } from './health';
import { registerPublic } from './public';
import { registerQuiz } from './quiz';
import { registerUser } from './user';
import { registerAi } from './ai';
import { registerAdmin } from './admin';
import { registerAuthOtp } from './auth-otp';
import { registerAuthEmailLink } from './auth-email-link';
import { registerAdminMfa } from './admin-mfa';
import { registerAvatar } from './avatar';
import { registerPush } from './push';
import { registerDownloads } from './downloads';

/**
 * Route registry. Each module exports `register<Name>(api, root)`.
 *  - `api` is mounted at /api (use paths like '/vacancies').
 *  - `root` is for non-API paths the Worker serves first (/sitemap.xml, /robots.txt).
 */
export function registerRoutes(api: App, root: App) {
  registerHealth(api);
  registerPublic(api, root);
  registerQuiz(api, root);
  registerUser(api, root);
  registerAi(api, root);
  registerAdminMfa(api, root);
  registerAdmin(api, root);
  registerAuthOtp(api, root);
  registerAuthEmailLink(api, root);
  registerAvatar(api);
  registerPush(api);
  registerDownloads(root);
}
