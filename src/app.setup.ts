import { StandardSchemaValidationPipe } from '@nestjs/common';
import type { NestExpressApplication } from '@nestjs/platform-express';

/** App-wide settings, shared by main.ts and the e2e tests so both run the same app. */
export function configureApp(
  app: NestExpressApplication,
): NestExpressApplication {
  // cPanel runs the app behind a proxy: needed for the real client IP (sign-in rate limit).
  app.set('trust proxy', 1);
  app.setGlobalPrefix('api');
  // Validates every @Body({ schema }) / @Param(..., { schema }) with its Zod schema.
  app.useGlobalPipes(new StandardSchemaValidationPipe());
  // Refuses state-changing requests sent from other websites.
  app.enableCsrfProtection();
  return app;
}
