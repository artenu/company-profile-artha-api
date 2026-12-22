import type { AuthenticationStorage } from '@nestjs/authentication';
import { authenticationStoreContract } from '@nestjs/authentication/testing';
import { like } from 'drizzle-orm';
import { connectDatabase, type Database } from '../db/database.js';
import { sessions } from '../db/schema.js';
import { PostgresSessionStore } from './postgres-session.store.js';

// Runs @nestjs/authentication's own contract cases against PostgreSQL (the DATABASE_URL in .env).
// Its user ids look like "user-<uuid>", so the rows it writes are removed afterwards and real
// admin sessions are left alone.
try {
  process.loadEnvFile();
} catch {
  // No .env: skipped below unless DATABASE_URL is set in the environment.
}
const databaseUrl = process.env.DATABASE_URL;

describe.skipIf(!databaseUrl)('PostgresSessionStore', () => {
  let db: Database;
  const storage = {
    registerSource: () => undefined,
  } as unknown as AuthenticationStorage;

  beforeAll(async () => {
    db = await connectDatabase(databaseUrl!);
  });

  afterAll(async () => {
    await db.delete(sessions).where(like(sessions.userId, 'user-%'));
    await db.$client.end();
  });

  const cases = authenticationStoreContract(
    () => ({ sessions: new PostgresSessionStore(db, storage) }),
    { contracts: ['sessions'], concurrent: true },
  );
  for (const contractCase of cases) {
    it(contractCase.name, () => contractCase.run());
  }
});
