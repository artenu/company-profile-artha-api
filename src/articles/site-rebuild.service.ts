import {
  BadGatewayException,
  Injectable,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Env } from '../config/env.js';

/**
 * Asks GitHub Actions to rebuild and deploy the website. The website's deploy.yml listens for
 * the "cms-publish" repository_dispatch event: it downloads the published articles from
 * GET /api/articles, prerenders every page and uploads the site.
 */
@Injectable()
export class SiteRebuildService {
  constructor(private readonly config: ConfigService<Env, true>) {}

  async trigger(): Promise<void> {
    const repo = this.config.get('GITHUB_REPO', { infer: true });
    const token = this.config.get('GITHUB_TOKEN', { infer: true });
    if (!repo || !token) {
      throw new ServiceUnavailableException(
        'Publishing is not set up on this server: GITHUB_REPO and GITHUB_TOKEN are missing',
      );
    }

    const response = await fetch(
      `https://api.github.com/repos/${repo}/dispatches`,
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          Accept: 'application/vnd.github+json',
          'X-GitHub-Api-Version': '2022-11-28',
          'User-Agent': 'artha-cms',
        },
        body: JSON.stringify({ event_type: 'cms-publish' }),
        signal: AbortSignal.timeout(15_000),
      },
    );
    if (!response.ok) {
      throw new BadGatewayException(
        `GitHub refused to start the rebuild (HTTP ${response.status}). Check GITHUB_REPO and GITHUB_TOKEN.`,
      );
    }
  }
}
