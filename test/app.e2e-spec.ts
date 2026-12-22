import { randomUUID } from 'node:crypto';
import { PasswordHasher } from '@nestjs/authentication';
import { getDrizzleToken } from '@nestjs/drizzle';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { Test } from '@nestjs/testing';
import { eq, like } from 'drizzle-orm';
import request from 'supertest';
import { AppModule } from '../src/app.module.js';
import { configureApp } from '../src/app.setup.js';
import type { Database } from '../src/db/database.js';
import { todayOnSite } from '../src/articles/expiry.js';
import { articles, users } from '../src/db/schema.js';

// Runs the real app against the DATABASE_URL in .env. It creates its own admin and articles
// (slugs starting with "e2e-") and removes them afterwards.
try {
  process.loadEnvFile();
} catch {
  // No .env: skipped below unless DATABASE_URL is set in the environment.
}

const email = `e2e-${randomUUID()}@example.com`;
const password = 'a long e2e test password';
const slug = `e2e-${randomUUID().slice(0, 8)}`;

function article(
  status: 'draft' | 'published',
  expiresOn: string | null = null,
) {
  const text = {
    title: 'E2E',
    category: 'Test',
    excerpt: 'Excerpt.',
    body: ['Paragraph.'],
  };
  return {
    slug,
    date: '2020-01-01',
    expiresOn,
    featured: false,
    status,
    cover: { src: '/uploads/e2e.jpg', width: 1600, height: 900 },
    en: text,
    id: text,
  };
}

describe.skipIf(!process.env.DATABASE_URL)(
  'Admin sign-in and articles (e2e)',
  () => {
    // A cheap hash setting: the default costs ~0.3 s and 128 MiB per hash.
    const hasher = new PasswordHasher({ logN: 10 });
    let app: NestExpressApplication;
    let db: Database;

    beforeAll(async () => {
      const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
        .overrideProvider(PasswordHasher)
        .useValue(hasher)
        .compile();
      app = configureApp(
        moduleRef.createNestApplication<NestExpressApplication>(),
      );
      await app.init();
      db = app.get<Database>(getDrizzleToken());
      await db
        .insert(users)
        .values({ email, passwordHash: await hasher.hash(password) });
    });

    afterAll(async () => {
      await db.delete(articles).where(like(articles.slug, 'e2e-%'));
      await db.delete(users).where(eq(users.email, email));
      await app.close();
    });

    it('keeps admin routes closed without a session', async () => {
      await request(app.getHttpServer()).get('/api/admin/articles').expect(401);
      await request(app.getHttpServer())
        .post('/api/auth/sign-in')
        .send({ email, password: 'wrong password' })
        .expect(401);
    });

    it('signs in, saves a draft, and lists only published articles publicly', async () => {
      const server = app.getHttpServer();
      const signIn = await request(server)
        .post('/api/auth/sign-in')
        .send({ email: email.toUpperCase(), password })
        .expect(200);
      expect(signIn.body).toEqual({ id: expect.any(Number), email });
      // The session cookie is Secure; pass it on by hand over the test's plain HTTP.
      const cookie = String(signIn.get('Set-Cookie')?.[0]).split(';')[0];

      const created = await request(server)
        .post('/api/admin/articles')
        .set('Cookie', cookie)
        .send(article('draft'))
        .expect(201);
      const publicBefore = await request(server)
        .get('/api/articles')
        .expect(200);
      expect(
        publicBefore.body.map((a: { slug: string }) => a.slug),
      ).not.toContain(slug);

      await request(server)
        .put(`/api/admin/articles/${created.body.articleId}`)
        .set('Cookie', cookie)
        .send(article('published'))
        .expect(200);
      const publicAfter = await request(server)
        .get('/api/articles')
        .expect(200);
      const listed = publicAfter.body.find(
        (a: { slug: string }) => a.slug === slug,
      );
      expect(listed.cover.src).toMatch(/^https?:\/\/.+\/uploads\/e2e\.jpg$/);
      expect(listed).not.toHaveProperty('status');
      expect(listed).not.toHaveProperty('expiresOn');

      // From its take-down date (today, Jakarta time) it leaves the website but stays in the CMS.
      const expired = await request(server)
        .put(`/api/admin/articles/${created.body.articleId}`)
        .set('Cookie', cookie)
        .send(article('published', todayOnSite()))
        .expect(200);
      expect(expired.body).toMatchObject({
        expired: true,
        status: 'published',
      });
      const publicExpired = await request(server)
        .get('/api/articles')
        .expect(200);
      expect(
        publicExpired.body.map((a: { slug: string }) => a.slug),
      ).not.toContain(slug);

      await request(server)
        .post('/api/auth/sign-out')
        .set('Cookie', cookie)
        .expect(204);
      await request(server)
        .get('/api/auth/me')
        .set('Cookie', cookie)
        .expect(401);
    });
  },
);
