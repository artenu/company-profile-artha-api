import { Module } from '@nestjs/common';
import { AdminArticlesController } from './admin-articles.controller.js';
import { ArticlesRepository } from './articles.repository.js';
import { PublicArticlesController } from './public-articles.controller.js';
import { SiteRebuildService } from './site-rebuild.service.js';

@Module({
  controllers: [PublicArticlesController, AdminArticlesController],
  providers: [ArticlesRepository, SiteRebuildService],
})
export class ArticlesModule {}
