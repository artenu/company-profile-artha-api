import type { MfaState } from '@nestjs/authentication';
import { sql } from 'drizzle-orm';
import {
  boolean,
  check,
  date,
  index,
  integer,
  jsonb,
  pgTable,
  text,
  timestamp,
} from 'drizzle-orm/pg-core';
import type { ArticleText } from '../articles/article.schema.js';

// After changing this file: `npm run db:generate -- --name=<what changed>`, read the SQL it writes
// to drizzle/, and commit it. The app applies new migrations when it starts.

export const users = pgTable('users', {
  id: integer('id').primaryKey().generatedAlwaysAsIdentity(),
  email: text('email').notNull().unique(), // stored lowercase
  passwordHash: text('password_hash').notNull(),
  createdAt: timestamp('created_at', { withTimezone: true })
    .notNull()
    .defaultNow(),
});

// Admin sign-in sessions (@nestjs/authentication's SessionStore, see auth/postgres-session.store.ts).
export const sessions = pgTable(
  'sessions',
  {
    id: text('id').primaryKey(), // SHA-256 of the cookie token; the token itself is never stored
    userId: text('user_id').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull(),
    expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
    lastActiveAt: timestamp('last_active_at', { withTimezone: true }).notNull(),
    mfa: text('mfa').$type<MfaState>(),
    metadata: jsonb('metadata').$type<Record<string, unknown>>(),
  },
  (t) => [
    index('sessions_user_id_idx').on(t.userId),
    index('sessions_expires_at_idx').on(t.expiresAt),
  ],
);

// One row per Insights article. `content_en` / `content_id` hold { title, category, excerpt, body }
// in the exact shape the website renders (src/content/news on the website).
export const articles = pgTable(
  'articles',
  {
    id: integer('id').primaryKey().generatedAlwaysAsIdentity(),
    slug: text('slug').notNull().unique(), // the URL: /insight/<slug>
    publishedOn: date('published_on', { mode: 'string' }), // null: no publication date yet
    // The day it is taken down from the website (articles/expiry.ts). Null: it never expires.
    expiresOn: date('expires_on', { mode: 'string' }),
    featured: boolean('featured').notNull().default(false),
    status: text('status', { enum: ['draft', 'published'] })
      .notNull()
      .default('draft'),
    coverSrc: text('cover_src').notNull(), // "/uploads/<file>"
    coverWidth: integer('cover_width').notNull(),
    coverHeight: integer('cover_height').notNull(),
    contentEn: jsonb('content_en').$type<ArticleText>().notNull(),
    contentId: jsonb('content_id').$type<ArticleText>().notNull(),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .notNull()
      .defaultNow()
      .$onUpdate(() => new Date()),
  },
  (t) => [
    check('articles_status_check', sql`${t.status} in ('draft', 'published')`),
    index('articles_status_published_on_idx').on(t.status, t.publishedOn),
  ],
);
