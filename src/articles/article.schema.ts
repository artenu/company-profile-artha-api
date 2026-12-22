import { z } from 'zod';

// The shape of one article, identical to the website's src/content/news/*.js, so the website's
// components render CMS articles unchanged. Changing a block type here means changing the
// website's ArticleBody.jsx and the admin's BlockEditor.jsx too.

const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const UPLOADED_IMAGE = /^\/uploads\/[\w-]+\.(jpg|png|webp)$/;

const filled = z
  .string({ error: 'Required' })
  .trim()
  .min(1, 'Required: fill it in');
// Every check needs its own message: without one, Zod 4 reports the string's 'Required' for it.
const filledUpTo = (max: number) =>
  filled.max(max, `Too long: at most ${max} characters`);
// Keep in step with TEXT_LIMITS in admin/src/features/articles/lib/articleDraft.js (its character counters).
const TEXT_LIMITS = { title: 200, category: 80, excerpt: 600 } as const;
// Buttons link inside the website only ("/contact"); rules out "javascript:" and "//other.site".
const internalLink = filled.regex(
  /^\/(?!\/)/,
  'Must start with "/", e.g. /contact',
);

/**
 * A paragraph (text; *asterisks* for italics), a heading, a subheading, a highlighted quote, a
 * bulleted list, a callout box (heading + text, the dark box that closes an article) or a row of
 * buttons. A bullet point's bold `lead` ("Shipping Agency:") may be empty for a plain point.
 */
export const blockSchema = z.union(
  [
    filled,
    z.strictObject({ heading: filled }),
    z.strictObject({ subheading: filled }),
    z.strictObject({ quote: filled }),
    z.strictObject({
      callout: z.strictObject({ heading: filled, text: filled }),
    }),
    z.strictObject({
      list: z
        .array(
          z.strictObject({
            lead: z.string({ error: 'Required' }).trim(),
            text: filled,
          }),
        )
        .min(1),
    }),
    z.strictObject({
      actions: z
        .array(z.strictObject({ label: filled, to: internalLink }))
        .min(1),
    }),
  ],
  {
    error:
      'Empty block, or a button link that does not start with "/": fill it in or remove it',
  },
);

export const articleTextSchema = z.object({
  title: filledUpTo(TEXT_LIMITS.title),
  category: filledUpTo(TEXT_LIMITS.category),
  /** 1–2 sentences: the card text, and the opening paragraph of the article page. */
  excerpt: filledUpTo(TEXT_LIMITS.excerpt),
  /** Empty: the website shows the excerpt with a "being prepared" note, kept out of search. */
  body: z.array(blockSchema).max(300),
});

/** YYYY-MM-DD, or empty/null (and left out, for expiresOn) when there is none: null. */
const optionalDate = z
  .union([
    z.iso.date({ error: 'Must be a real date (YYYY-MM-DD), or left empty' }),
    z.literal(''),
    z.null(),
  ])
  .optional()
  .transform((value) => value || null);

/** What the admin page sends to create or save an article. */
export const articleInputSchema = z
  .object({
    slug: z
      .string()
      .trim()
      .max(120, 'Slug: at most 120 characters')
      .regex(
        SLUG,
        'Slug: lowercase letters, numbers and dashes only, e.g. beyond-business-dampak-nyata-artha',
      ),
    /** Publication date. Null: no date yet. */
    date: optionalDate,
    /** The day the article is taken down from the website (expiry.ts). Null: never. */
    expiresOn: optionalDate,
    featured: z.boolean(),
    status: z.enum(['draft', 'published']),
    cover: z.object(
      {
        src: z.string().regex(UPLOADED_IMAGE),
        width: z.number().int().positive(),
        height: z.number().int().positive(),
      },
      { error: 'Upload a cover image' },
    ),
    en: articleTextSchema,
    id: articleTextSchema, // Bahasa Indonesia, not a database id
  })
  .refine(({ date, expiresOn }) => !date || !expiresOn || expiresOn > date, {
    path: ['expiresOn'],
    message: 'The take-down date must be after the publication date',
  });

export type Block = z.infer<typeof blockSchema>;
export type ArticleText = z.infer<typeof articleTextSchema>;
export type ArticleInput = z.infer<typeof articleInputSchema>;
export type ArticleStatus = ArticleInput['status'];

/** An article as the admin page reads it: the input plus its database id. */
export interface Article extends ArticleInput {
  articleId: number;
  updatedAt: string;
  /** Its take-down date has come: it is no longer on the website (expiry.ts). */
  expired: boolean;
}
