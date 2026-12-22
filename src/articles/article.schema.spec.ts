import { articleInputSchema } from './article.schema.js';

const valid = {
  slug: 'beyond-business-dampak-nyata-artha',
  date: '2026-11-23',
  featured: true,
  status: 'published',
  cover: { src: '/uploads/3f1c.jpg', width: 1448, height: 1086 },
  en: {
    title: 'Beyond Business: Real Impact for the Community',
    category: 'Industry Events',
    excerpt: 'One or two sentences.',
    body: [
      'A paragraph with a *foreign term*.',
      { heading: 'A section' },
      { subheading: 'A part of the section' },
      { quote: 'A sentence worth highlighting.' },
      { callout: { heading: 'Interested?', text: 'Talk to our team.' } },
      { list: [{ lead: 'Shipping Agency:', text: 'fast port clearance.' }] },
      { actions: [{ label: 'Contact us', to: '/contact' }] },
    ],
  },
  id: { title: 'Judul', category: 'Kegiatan', excerpt: 'Ringkasan.', body: [] },
};

function messagesFor(input: unknown): string[] {
  const result = articleInputSchema.safeParse(input);
  return result.success
    ? []
    : result.error.issues.map((issue) => issue.message);
}

describe('articleInputSchema', () => {
  it('accepts every block type the website renders', () => {
    expect(articleInputSchema.safeParse(valid).success).toBe(true);
  });

  it('trims text and turns an empty date into null', () => {
    const parsed = articleInputSchema.parse({
      ...valid,
      date: '',
      en: { ...valid.en, title: '  Spaced  ' },
    });
    expect(parsed.date).toBeNull();
    expect(parsed.en.title).toBe('Spaced');
  });

  it('treats a missing or empty take-down date as "never"', () => {
    expect(articleInputSchema.parse(valid).expiresOn).toBeNull();
    expect(
      articleInputSchema.parse({ ...valid, expiresOn: '' }).expiresOn,
    ).toBeNull();
    expect(
      articleInputSchema.parse({ ...valid, expiresOn: '2027-01-31' }).expiresOn,
    ).toBe('2027-01-31');
  });

  it('wants the take-down date after the publication date', () => {
    for (const expiresOn of ['2026-11-23', '2026-11-01']) {
      expect(messagesFor({ ...valid, expiresOn })).toEqual([
        'The take-down date must be after the publication date',
      ]);
    }
    // Without a publication date, any take-down date is fine.
    expect(
      messagesFor({ ...valid, date: null, expiresOn: '2026-11-01' }),
    ).toEqual([]);
  });

  it('says which text is too long, rather than that it is missing', () => {
    expect(
      messagesFor({
        ...valid,
        en: { ...valid.en, excerpt: 'x'.repeat(601) },
        id: { ...valid.id, title: 'x'.repeat(201) },
      }),
    ).toEqual([
      'Too long: at most 600 characters',
      'Too long: at most 200 characters',
    ]);
    expect(
      messagesFor({ ...valid, en: { ...valid.en, excerpt: undefined } }),
    ).toEqual(['Required']);
  });

  it('accepts a bullet point without a bold start, but not one without text', () => {
    const withPoint = (point: object) => ({
      ...valid,
      en: { ...valid.en, body: [{ list: [point] }] },
    });
    expect(messagesFor(withPoint({ lead: '', text: 'Tanjung Priok' }))).toEqual(
      [],
    );
    expect(messagesFor(withPoint({ lead: 'Port:', text: ' ' }))).not.toEqual(
      [],
    );
  });

  it('rejects an empty paragraph', () => {
    expect(
      messagesFor({ ...valid, en: { ...valid.en, body: ['   '] } }),
    ).not.toEqual([]);
  });

  it('only allows buttons that link inside the website', () => {
    for (const to of [
      'javascript:alert(1)',
      'https://other.site',
      '//other.site',
    ]) {
      const body = [{ actions: [{ label: 'Go', to }] }];
      expect(messagesFor({ ...valid, en: { ...valid.en, body } })).not.toEqual(
        [],
      );
    }
  });

  it('rejects unknown block shapes and fields', () => {
    const body = [{ heading: 'H', html: '<script></script>' }];
    expect(messagesFor({ ...valid, en: { ...valid.en, body } })).not.toEqual(
      [],
    );
  });

  it('rejects slugs that are not URL-safe, and impossible dates', () => {
    expect(messagesFor({ ...valid, slug: 'Bad Slug' })).not.toEqual([]);
    expect(messagesFor({ ...valid, date: '2026-02-30' })).toEqual([
      'Must be a real date (YYYY-MM-DD), or left empty',
    ]);
  });

  it('requires an uploaded cover image', () => {
    expect(messagesFor({ ...valid, cover: null })).toEqual([
      'Upload a cover image',
    ]);
    expect(
      messagesFor({
        ...valid,
        cover: { ...valid.cover, src: 'https://elsewhere/x.jpg' },
      }),
    ).not.toEqual([]);
  });
});
