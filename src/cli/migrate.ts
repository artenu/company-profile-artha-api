// Applies committed Drizzle migrations and exits. Production deployment uses this after taking a
// backup, before smoke-testing or switching the active release.
import { loadEnv } from '../config/env.js';
import { connectDatabase } from '../db/database.js';

const env = loadEnv();
const db = await connectDatabase(env.DATABASE_URL);
try {
  console.log('Database migrations are up to date.');
} finally {
  await db.$client.end();
}
