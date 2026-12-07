import type { App } from '../env';

export function registerHealth(api: App) {
  api.get('/health', (c) => c.json({ status: 'ok', time: new Date().toISOString() }));
  api.get('/health/storage', (c) => c.json({ persistence: 'firestore-rest' }));
}
