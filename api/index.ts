// Vercel Function entry: every /api/* request (plus sitemap and robots) is routed here
// by vercel.json and handled by the same Express app used in development.
import type { IncomingMessage, ServerResponse } from 'node:http';
import { createApp } from '../server';

const appPromise = createApp();

export default async function handler(req: IncomingMessage, res: ServerResponse) {
  const app = await appPromise;
  return (app as unknown as (req: IncomingMessage, res: ServerResponse) => void)(req, res);
}
