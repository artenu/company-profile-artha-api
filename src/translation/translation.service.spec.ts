import { BadGatewayException } from '@nestjs/common';
import type { ConfigService } from '@nestjs/config';
import type { Env } from '../config/env.js';
import {
  failure,
  fromMarkup,
  toMarkup,
  TranslationService,
} from './translation.service.js';

const service = (key?: string) =>
  new TranslationService({
    get: () => key,
  } as unknown as ConfigService<Env, true>);

afterEach(() => vi.unstubAllGlobals());

describe('translation', () => {
  it('keeps *italics* and special characters through DeepL', () => {
    const markup = toMarkup('A *bold* move & <more>');
    expect(markup).toBe('A <em>bold</em> move &amp; &lt;more&gt;');
    expect(fromMarkup(markup)).toBe('A *bold* move & <more>');
  });

  it('translates every text and keeps button links', async () => {
    const fetchMock = vi.fn(async (_url: string, init: RequestInit) => {
      const body = JSON.parse(init.body as string) as { text: string[] };
      return Response.json({
        translations: body.text.map((text) => ({ text: `ID:${text}` })),
      });
    });
    vi.stubGlobal('fetch', fetchMock);

    const result = await service('key:fx').translateText('en', {
      title: 'Title',
      category: '',
      excerpt: 'Excerpt',
      body: [
        'Paragraph',
        { heading: 'Heading' },
        { subheading: 'Subheading' },
        { quote: 'Quote' },
        { callout: { heading: 'Callout', text: 'Text' } },
        { list: [{ lead: '', text: 'Point' }] },
        { actions: [{ label: 'Contact us', to: '/contact' }] },
      ],
    });

    expect(result).toEqual({
      title: 'ID:Title',
      category: '',
      excerpt: 'ID:Excerpt',
      body: [
        'ID:Paragraph',
        { heading: 'ID:Heading' },
        { subheading: 'ID:Subheading' },
        { quote: 'ID:Quote' },
        { callout: { heading: 'ID:Callout', text: 'ID:Text' } },
        { list: [{ lead: '', text: 'ID:Point' }] },
        { actions: [{ label: 'ID:Contact us', to: '/contact' }] },
      ],
    });
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe('https://api-free.deepl.com/v2/translate');
    expect(JSON.parse(init.body as string)).toMatchObject({
      source_lang: 'EN',
      target_lang: 'ID',
    });
  });

  it('translates Bahasa Indonesia into English', async () => {
    const fetchMock = vi.fn(async () =>
      Response.json({ translations: [{ text: 'Title' }] }),
    );
    vi.stubGlobal('fetch', fetchMock);
    await service('key').translateText('id', {
      title: 'Judul',
      category: '',
      excerpt: '',
      body: [],
    });
    const [url, init] = fetchMock.mock.calls[0] as unknown as [
      string,
      RequestInit,
    ];
    expect(url).toBe('https://api.deepl.com/v2/translate');
    expect(JSON.parse(init.body as string)).toMatchObject({
      source_lang: 'ID',
      target_lang: 'EN-US',
    });
  });

  it('explains a used-up quota instead of failing silently', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => new Response('', { status: 456 })),
    );
    const call = service('key:fx').translateText('en', {
      title: 'Title',
      category: '',
      excerpt: '',
      body: [],
    });
    await expect(call).rejects.toBeInstanceOf(BadGatewayException);
    await expect(call).rejects.toThrow(failure(456));
  });

  it('reports the quota, or that DeepL is not set up', async () => {
    expect(await service().usage()).toEqual({ configured: false });
    vi.stubGlobal(
      'fetch',
      vi.fn(async () =>
        Response.json({ character_count: 1200, character_limit: 500000 }),
      ),
    );
    expect(await service('key:fx').usage()).toEqual({
      configured: true,
      used: 1200,
      limit: 500000,
    });
  });
});
