// Creates an admin, or sets a new password for an existing one (which also signs them out
// everywhere). Build first, then run it from the project folder:
//
//   npm run create-admin -- admin@artha.co.id "a long password"
import { PasswordHasher } from '@nestjs/authentication';
import { eq } from 'drizzle-orm';
import { z } from 'zod';
import { loadEnv } from '../config/env.js';
import { connectDatabase } from '../db/database.js';
import { sessions, users } from '../db/schema.js';

const MIN_PASSWORD_LENGTH = 12;

const [emailArg, password] = process.argv.slice(2);
const email = z.email().safeParse(emailArg?.trim().toLowerCase());
if (!email.success || !password) {
  console.error('Usage: npm run create-admin -- <email> "<password>"');
  process.exit(1);
}
if (password.length < MIN_PASSWORD_LENGTH) {
  console.error(
    `The password needs at least ${MIN_PASSWORD_LENGTH} characters.`,
  );
  process.exit(1);
}

const env = loadEnv();
const db = await connectDatabase(env.DATABASE_URL);
try {
  // Same hasher, same default settings as the app's sign-in.
  const passwordHash = await new PasswordHasher().hash(password);
  const [user] = await db
    .insert(users)
    .values({ email: email.data, passwordHash })
    .onConflictDoUpdate({ target: users.email, set: { passwordHash } })
    .returning({ id: users.id });
  await db.delete(sessions).where(eq(sessions.userId, String(user.id)));
  console.log(
    `Saved admin ${email.data}. They can sign in with this password now.`,
  );
} finally {
  await db.$client.end();
}
