import { drizzle, type NodePgDatabase } from 'drizzle-orm/node-postgres';
import { migrate } from 'drizzle-orm/node-postgres/migrator';
import type { Pool } from 'pg';
import { MIGRATIONS_DIR } from '../paths.js';

/** `$client` is the connection pool: the CLI scripts end it when they are done. */
export type Database = NodePgDatabase & { $client: Pool };

/**
 * Connects to PostgreSQL and applies any migration in drizzle/ that hasn't run yet, so the
 * schema is current before the first request. Used by the app and by the CLI scripts.
 * One instance on cPanel, so migrating at startup is safe.
 */
export async function connectDatabase(url: string): Promise<Database> {
  const db = drizzle({ connection: { connectionString: url, max: 5 } });
  await migrate(db, { migrationsFolder: MIGRATIONS_DIR });
  return db;
}

/** PostgreSQL's unique_violation (23505). Drizzle wraps the driver's error, so walk `cause`. */
export function isUniqueViolation(error: unknown): boolean {
  for (
    let current = error;
    current;
    current = (current as { cause?: unknown }).cause
  ) {
    if ((current as { code?: unknown }).code === '23505') return true;
  }
  return false;
}
