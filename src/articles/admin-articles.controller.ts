import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  Post,
  Put,
} from '@nestjs/common';
import { z } from 'zod';
import { articleInputSchema, type ArticleInput } from './article.schema.js';
import { ArticlesRepository } from './articles.repository.js';
import { SiteRebuildService } from './site-rebuild.service.js';

const articleId = z.coerce.number().int().positive();

// Every route here needs a signed-in admin: @nestjs/authentication's global guard closes all
// routes that aren't marked @Public().
@Controller('admin')
export class AdminArticlesController {
  constructor(
    private readonly articles: ArticlesRepository,
    private readonly siteRebuild: SiteRebuildService,
  ) {}

  @Get('articles')
  list() {
    return this.articles.list({ liveOnly: false });
  }

  @Get('articles/:id')
  findOne(@Param('id', { schema: articleId }) id: number) {
    return this.articles.findById(id);
  }

  @Post('articles')
  create(@Body({ schema: articleInputSchema }) body: ArticleInput) {
    return this.articles.create(body);
  }

  @Put('articles/:id')
  update(
    @Param('id', { schema: articleId }) id: number,
    @Body({ schema: articleInputSchema }) body: ArticleInput,
  ) {
    return this.articles.update(id, body);
  }

  @Delete('articles/:id')
  @HttpCode(204)
  remove(@Param('id', { schema: articleId }) id: number) {
    return this.articles.remove(id);
  }

  /** Starts the website rebuild; the new version is live about a minute later. */
  @Post('publish')
  @HttpCode(202)
  async publish() {
    await this.siteRebuild.trigger();
    return { started: true };
  }
}
