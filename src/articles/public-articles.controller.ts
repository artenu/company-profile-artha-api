import { Controller, Get } from '@nestjs/common';
import { Public } from '@nestjs/authentication';
import { ConfigService } from '@nestjs/config';
import type { Env } from '../config/env.js';
import { ArticlesRepository } from './articles.repository.js';

@Public()
@Controller('articles')
export class PublicArticlesController {
  constructor(
    private readonly articles: ArticlesRepository,
    private readonly config: ConfigService<Env, true>,
  ) {}

  /**
   * Published articles, downloaded by the website build (`npm run news:pull`): the same shape
   * as the website's src/content/news files, with absolute image URLs. No drafts, no articles
   * past their take-down date (expiry.ts), no CMS fields.
   */
  @Get()
  async list() {
    const publicUrl = this.config.get('PUBLIC_URL', { infer: true });
    const published = await this.articles.list({ liveOnly: true });
    return published.map((article) => ({
      slug: article.slug,
      date: article.date ?? '', // the website shows no date line for a value that isn't YYYY-MM-DD
      featured: article.featured,
      cover: { ...article.cover, src: `${publicUrl}${article.cover.src}` },
      en: article.en,
      id: article.id,
    }));
  }
}
