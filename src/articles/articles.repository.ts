import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectDrizzle } from '@nestjs/drizzle';
import { and, asc, eq, gt, isNull, ne, or, sql } from 'drizzle-orm';
import { isUniqueViolation, type Database } from '../db/database.js';
import { articles } from '../db/schema.js';
import type { Article, ArticleInput } from './article.schema.js';
import { isExpired, todayOnSite } from './expiry.js';

type ArticleRow = typeof articles.$inferSelect;

function toArticle(row: ArticleRow): Article {
  return {
    articleId: row.id,
    slug: row.slug,
    date: row.publishedOn,
    expiresOn: row.expiresOn,
    expired: isExpired(row.expiresOn),
    featured: row.featured,
    status: row.status,
    cover: {
      src: row.coverSrc,
      width: row.coverWidth,
      height: row.coverHeight,
    },
    en: row.contentEn,
    id: row.contentId,
    updatedAt: row.updatedAt.toISOString(),
  };
}

function toValues(input: ArticleInput) {
  return {
    slug: input.slug,
    publishedOn: input.date,
    expiresOn: input.expiresOn,
    featured: input.featured,
    status: input.status,
    coverSrc: input.cover.src,
    coverWidth: input.cover.width,
    coverHeight: input.cover.height,
    contentEn: input.en,
    contentId: input.id,
  };
}

function rethrowDuplicateSlug(error: unknown): never {
  if (isUniqueViolation(error)) {
    throw new ConflictException('This slug is already used by another article');
  }
  throw error;
}

// Newest first; articles without a date after the dated ones, in the order they were added
// (the website keeps that order for undated articles, as it kept file order before the CMS).
const newestFirst = [
  sql`${articles.publishedOn} desc nulls last`,
  asc(articles.id),
];

@Injectable()
export class ArticlesRepository {
  constructor(@InjectDrizzle() private readonly db: Database) {}

  /** `liveOnly`: what the website shows, i.e. published and not yet taken down. */
  async list({ liveOnly }: { liveOnly: boolean }): Promise<Article[]> {
    const rows = await this.db
      .select()
      .from(articles)
      .where(
        liveOnly
          ? and(
              eq(articles.status, 'published'),
              or(
                isNull(articles.expiresOn),
                gt(articles.expiresOn, todayOnSite()),
              ),
            )
          : undefined,
      )
      .orderBy(...newestFirst);
    return rows.map(toArticle);
  }

  async findById(id: number): Promise<Article> {
    const [row] = await this.db
      .select()
      .from(articles)
      .where(eq(articles.id, id));
    if (!row) throw new NotFoundException('Article not found');
    return toArticle(row);
  }

  async create(input: ArticleInput): Promise<Article> {
    const [row] = await this.db
      .insert(articles)
      .values(toValues(input))
      .returning()
      .catch(rethrowDuplicateSlug);
    return toArticle(row);
  }

  async update(id: number, input: ArticleInput): Promise<Article> {
    // One statement: a published article keeps its slug (its URL is live and may be shared),
    // a draft may still change it. A read first could race with another save.
    const [row] = await this.db
      .update(articles)
      .set(toValues(input))
      .where(
        and(
          eq(articles.id, id),
          or(ne(articles.status, 'published'), eq(articles.slug, input.slug)),
        ),
      )
      .returning()
      .catch(rethrowDuplicateSlug);
    if (row) return toArticle(row);

    await this.findById(id); // 404 when the article is gone
    throw new BadRequestException(
      'The slug cannot change after the article is published: its URL is already live',
    );
  }

  async remove(id: number): Promise<void> {
    const deleted = await this.db
      .delete(articles)
      .where(eq(articles.id, id))
      .returning({ id: articles.id });
    if (deleted.length === 0) throw new NotFoundException('Article not found');
  }
}
