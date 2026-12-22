import { z } from 'zod';

// One language's text as the edit page holds it, empty fields and unfinished blocks included,
// so a draft can be translated before it is complete. The save checks (article.schema.ts) still
// apply when the translated article is saved.
const text = z.string().max(20_000);

const blockSchema = z.union([
  text,
  z.strictObject({ heading: text }),
  z.strictObject({ subheading: text }),
  z.strictObject({ quote: text }),
  z.strictObject({ callout: z.strictObject({ heading: text, text: text }) }),
  z.strictObject({
    list: z.array(z.strictObject({ lead: text, text: text })).max(300),
  }),
  z.strictObject({
    actions: z.array(z.strictObject({ label: text, to: text })).max(20),
  }),
]);

export const translatableTextSchema = z.object({
  title: text,
  category: text,
  excerpt: text,
  body: z.array(blockSchema).max(300),
});

export const translateRequestSchema = z.object({
  /** The language the text is written in; it is translated into the other one. */
  from: z.enum(['en', 'id']),
  text: translatableTextSchema,
});

export type TranslatableText = z.infer<typeof translatableTextSchema>;
export type TranslateRequest = z.infer<typeof translateRequestSchema>;
export type Language = TranslateRequest['from'];
