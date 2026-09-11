import { config } from 'dotenv';
import { fileURLToPath } from 'node:url';
import { resolve } from 'node:path';

/** Process variables win, followed by backend/.env and the root Compose .env. */
export function loadEnvironment() {
  const root = fileURLToPath(new URL('../../', import.meta.url));
  config({ path: [resolve(root, 'backend/.env'), resolve(root, '.env')], quiet: true });
  if (!process.env.DATABASE_URL && process.env.POSTGRES_PASSWORD) {
    process.env.DATABASE_URL = databaseUrl(process.env);
  }
}

export function databaseUrl(env: Record<string, string | undefined>) {
  const port = env.POSTGRES_PORT || '5432';
  if (!/^\d+$/.test(port) || Number(port) < 1 || Number(port) > 65535) {
    throw new Error('POSTGRES_PORT must be a port number between 1 and 65535.');
  }
  const user = encodeURIComponent(env.POSTGRES_USER || 'ein');
  const password = encodeURIComponent(env.POSTGRES_PASSWORD || '');
  const database = encodeURIComponent(env.POSTGRES_DB || 'ein');
  return `postgresql://${user}:${password}@127.0.0.1:${port}/${database}`;
}

loadEnvironment();
