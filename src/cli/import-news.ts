// One-off: copies the articles that used to live in the website repo into the database.
// seed/news/ holds articles.json (exported from the website's src/content/news) and their
// cover images. Articles whose slug already exists are skipped, so running it twice is safe.
//
//   npm run import-news
import { copyFile, mkdir, readFile } from 'node:fs/promises';
import { basename, join } from 'node:path';
import { z } from 'zod';
import { articleInputSchema } from '../articles/article.schema.js';
import { loadEnv } from '../config/env.js';
import { connectDatabase } from '../db/database.js';
import { articles } from '../db/schema.js';
import { APP_ROOT, UPLOADS_DIR } from '../paths.js';

const SEED_DIR = join(APP_ROOT, 'seed', 'news');

// The exported files: cover.src is the image's file name inside seed/news/images.
const exportedSchema = z.array(
  z.looseObject({
    slug: z.string(),
    date: z.string(),
    cover: z.object({ src: z.string(), width: z.number(), height: z.number() }),
  }),
);

const env = loadEnv();
const exported = exportedSchema.parse(
  JSON.parse(await readFile(join(SEED_DIR, 'articles.json'), 'utf8')),
);
await mkdir(UPLOADS_DIR, { recursive: true });

const db = await connectDatabase(env.DATABASE_URL);
let imported = 0;
try {
  for (const article of exported) {
    const file = basename(article.cover.src);
    const parsed = articleInputSchema.safeParse({
      ...article,
      // Placeholder dates ("[ISI: ...]") become "no date yet".
      date: /^\d{4}-\d{2}-\d{2}$/.test(article.date) ? article.date : null,
      featured: article.featured === true,
      status: 'published',
      cover: { ...article.cover, src: `/uploads/${file}` },
    });
    if (!parsed.success) {
      console.warn(
        `Skipped ${article.slug}:\n${z.prettifyError(parsed.error)}`,
      );
      continue;
    }

    await copyFile(join(SEED_DIR, 'images', file), join(UPLOADS_DIR, file));
    const input = parsed.data;
    const inserted = await db
      .insert(articles)
      .values({
        slug: input.slug,
        publishedOn: input.date,
        featured: input.featured,
        status: input.status,
        coverSrc: input.cover.src,
        coverWidth: input.cover.width,
        coverHeight: input.cover.height,
        contentEn: input.en,
        contentId: input.id,
      })
      .onConflictDoNothing({ target: articles.slug })
      .returning({ id: articles.id });
    if (inserted.length > 0) imported += 1;
    console.log(
      `${inserted.length > 0 ? 'Imported' : 'Already there'}: ${input.slug}`,
    );
  }
} finally {
  await db.$client.end();
}
console.log(`Done: ${imported} new of ${exported.length} articles.`);
