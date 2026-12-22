import {
  BadGatewayException,
  BadRequestException,
  Injectable,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Env } from '../config/env.js';
import type { Language, TranslatableText } from './translation.schema.js';

// DeepL takes at most 50 texts per request.
const BATCH_SIZE = 50;
// One click may use at most this many characters of the quota (this account's free plan has a
// lifetime limit of 1,000,000), so an accidental paste of a huge text cannot use it all up.
const MAX_CHARACTERS = 60_000;

// DeepL's language codes. As a target, English must name a variant.
const SOURCE = { en: 'EN', id: 'ID' } as const;
const TARGET = { en: 'EN-US', id: 'ID' } as const;

/** The quota of the DeepL account, from its /v2/usage. */
export interface TranslationUsage {
  /** False when DEEPL_API_KEY is not set: the edit page then hides the translate button. */
  configured: boolean;
  /** Characters translated so far, counted against `limit` (DeepL's /v2/usage). */
  used?: number;
  limit?: number;
}

// *Italics* travel as <em> tags (tag_handling: html), so DeepL keeps them around the right words.
const escapeHtml = (value: string) =>
  value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
export const toMarkup = (value: string) =>
  escapeHtml(value).replace(/\*([^*]+)\*/g, '<em>$1</em>');
export const fromMarkup = (value: string) =>
  value
    .replace(/<\/?em>/g, '*')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&amp;/g, '&');

/**
 * Translates an article's text between English and Bahasa Indonesia with DeepL (DEEPL_API_KEY).
 * Button links stay as they are; every text the website shows is translated. When the quota is
 * used up, DeepL refuses with HTTP 456 and the editor fills the text in by hand until the quota
 * is raised (a paid DeepL plan): nothing else in the CMS or on the website depends on DeepL.
 */
@Injectable()
export class TranslationService {
  constructor(private readonly config: ConfigService<Env, true>) {}

  async translateText(
    from: Language,
    source: TranslatableText,
  ): Promise<TranslatableText> {
    // Every text goes into one list; `put` writes its translation back into the copy.
    const texts: string[] = [];
    const puts: ((translated: string) => void)[] = [];
    const collect = (value: string, put: (translated: string) => void) => {
      if (!value.trim()) return put(value);
      texts.push(value);
      puts.push(put);
    };

    const result: TranslatableText = {
      title: '',
      category: '',
      excerpt: '',
      body: [],
    };
    collect(source.title, (t) => (result.title = t));
    collect(source.category, (t) => (result.category = t));
    collect(source.excerpt, (t) => (result.excerpt = t));
    source.body.forEach((block, index) => {
      if (typeof block === 'string') {
        collect(block, (t) => (result.body[index] = t));
      } else if ('heading' in block) {
        collect(block.heading, (t) => (result.body[index] = { heading: t }));
      } else if ('subheading' in block) {
        collect(
          block.subheading,
          (t) => (result.body[index] = { subheading: t }),
        );
      } else if ('quote' in block) {
        collect(block.quote, (t) => (result.body[index] = { quote: t }));
      } else if ('callout' in block) {
        const callout = { ...block.callout };
        result.body[index] = { callout };
        collect(callout.heading, (t) => (callout.heading = t));
        collect(callout.text, (t) => (callout.text = t));
      } else if ('list' in block) {
        const list = block.list.map((point) => ({ ...point }));
        result.body[index] = { list };
        list.forEach((point) => {
          collect(point.lead, (t) => (point.lead = t));
          collect(point.text, (t) => (point.text = t));
        });
      } else {
        const actions = block.actions.map((action) => ({ ...action }));
        result.body[index] = { actions };
        actions.forEach((action) =>
          collect(action.label, (t) => (action.label = t)),
        );
      }
    });

    const characters = texts.reduce((sum, value) => sum + value.length, 0);
    if (characters > MAX_CHARACTERS) {
      throw new BadRequestException(
        `The text is too long to translate at once (${characters} characters, at most ${MAX_CHARACTERS})`,
      );
    }

    const translated = await this.translate(texts, from);
    translated.forEach((value, index) => puts[index](value));
    return result;
  }

  async usage(): Promise<TranslationUsage> {
    const key = this.config.get('DEEPL_API_KEY', { infer: true });
    if (!key) return { configured: false };
    const response = await this.call(key, '/v2/usage', { method: 'GET' });
    const data = (await response.json()) as {
      character_count: number;
      character_limit: number;
    };
    return {
      configured: true,
      used: data.character_count,
      limit: data.character_limit,
    };
  }

  private async translate(texts: string[], from: Language): Promise<string[]> {
    if (texts.length === 0) return [];
    const key = this.config.get('DEEPL_API_KEY', { infer: true });
    if (!key) {
      throw new ServiceUnavailableException(
        'Translation is not set up on this server: DEEPL_API_KEY is missing',
      );
    }
    const to: Language = from === 'en' ? 'id' : 'en';

    const out: string[] = [];
    for (let start = 0; start < texts.length; start += BATCH_SIZE) {
      const batch = texts.slice(start, start + BATCH_SIZE);
      const response = await this.call(key, '/v2/translate', {
        method: 'POST',
        body: JSON.stringify({
          text: batch.map(toMarkup),
          source_lang: SOURCE[from],
          target_lang: TARGET[to],
          tag_handling: 'html',
        }),
      });
      const data = (await response.json()) as {
        translations: { text: string }[];
      };
      out.push(...data.translations.map(({ text }) => fromMarkup(text)));
    }
    return out;
  }

  private async call(
    key: string,
    path: string,
    init: { method: string; body?: string },
  ): Promise<Response> {
    // Keys of the free plan end in ":fx" and have their own address.
    const api = key.endsWith(':fx')
      ? 'https://api-free.deepl.com'
      : 'https://api.deepl.com';
    let response: Response;
    try {
      response = await fetch(`${api}${path}`, {
        ...init,
        headers: {
          Authorization: `DeepL-Auth-Key ${key}`,
          'Content-Type': 'application/json',
          'User-Agent': 'artha-cms',
        },
        signal: AbortSignal.timeout(30_000),
      });
    } catch {
      throw new BadGatewayException(
        'DeepL could not be reached: try again in a moment',
      );
    }
    if (!response.ok) throw new BadGatewayException(failure(response.status));
    return response;
  }
}

export function failure(status: number): string {
  if (status === 403) return 'DeepL refused the key: check DEEPL_API_KEY';
  if (status === 456)
    return 'The DeepL translation quota is used up. Fill in this language by hand for now.';
  if (status === 429) return 'DeepL is busy: try again in a moment';
  return `DeepL could not translate (HTTP ${status})`;
}
