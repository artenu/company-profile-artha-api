import { z } from 'zod';

// An empty value in .env (`GITHUB_TOKEN=`) counts as "not set".
const optionalText = z
  .string()
  .trim()
  .transform((value) => value || undefined)
  .optional();

const envSchema = z.object({
  NODE_ENV: z
    .enum(['development', 'production', 'test'])
    .default('development'),
  PORT: z.coerce.number().int().positive().default(3000),
  /** Optional bind address. Production behind nginx uses 127.0.0.1. */
  HOST: optionalText,
  /** postgresql://user:password@host:5432/database (URL-encode special characters in the password). */
  DATABASE_URL: z.url({ protocol: /^postgres(ql)?$/ }),
  /** Where this app is reachable, e.g. https://cms.artha.co.id. Prefixes image URLs for the website. */
  PUBLIC_URL: z.url().transform((url) => url.replace(/\/+$/, '')),
  /** owner/repo of the website. With GITHUB_TOKEN, lets "Publish" rebuild the website. */
  GITHUB_REPO: optionalText.refine(
    (value) => !value || /^[\w.-]+\/[\w.-]+$/.test(value),
    {
      message: 'GITHUB_REPO must look like owner/repository',
    },
  ),
  /** Fine-grained token for that one repository, with "Contents: Read and write". */
  GITHUB_TOKEN: optionalText,
  /** DeepL API key (deepl.com → Account → API Keys). Without it the edit page has no Translate button. */
  DEEPL_API_KEY: optionalText,
});

export type Env = z.infer<typeof envSchema>;

/** Used by ConfigModule and by the CLI scripts. Stops with a readable message when a value is wrong. */
export function validateEnv(raw: Record<string, unknown>): Env {
  const result = envSchema.safeParse(raw);
  if (!result.success) {
    throw new Error(
      `Invalid environment (.env):\n${z.prettifyError(result.error)}`,
    );
  }
  return result.data;
}

/** For the CLI scripts: reads .env from the current folder when there is one, then validates. */
export function loadEnv(): Env {
  try {
    process.loadEnvFile();
  } catch {
    // No .env file: the variables come from the environment itself.
  }
  return validateEnv(process.env);
}
