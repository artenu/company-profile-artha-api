import { Module } from '@nestjs/common';
import { AuthenticationModule } from '@nestjs/authentication';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { DrizzleModule } from '@nestjs/drizzle';
import { ServeStaticModule } from '@nestjs/serve-static';
import { ArticlesModule } from './articles/articles.module.js';
import { AuthModule } from './auth/auth.module.js';
import { validateEnv, type Env } from './config/env.js';
import { connectDatabase } from './db/database.js';
import { HealthController } from './health.controller.js';
import { ADMIN_DIST, UPLOADS_DIR } from './paths.js';
import { TranslationModule } from './translation/translation.module.js';
import { UploadsModule } from './uploads/uploads.module.js';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true, validate: validateEnv }),
    DrizzleModule.forRootAsync({
      inject: [ConfigService],
      useFactory: async (config: ConfigService<Env, true>) => ({
        db: await connectDatabase(config.get('DATABASE_URL', { infer: true })),
      }),
    }),
    // Global guard: every route needs a signed-in admin unless it is marked @Public().
    AuthenticationModule.forRoot({
      session: { absoluteTtl: '1d', idleTtl: '2h' },
    }),
    // One domain serves everything: the API (/api), cover images (/uploads) and the admin page (/).
    ServeStaticModule.forRoot(
      {
        rootPath: UPLOADS_DIR,
        serveRoot: '/uploads',
        // File names are random and never reused, so browsers may cache them for a year.
        serveStaticOptions: {
          maxAge: '1y',
          immutable: true,
          index: false,
          fallthrough: false,
        },
      },
      { rootPath: ADMIN_DIST, exclude: ['/api/{*path}', '/uploads/{*path}'] },
    ),
    AuthModule,
    ArticlesModule,
    UploadsModule,
    TranslationModule,
  ],
  controllers: [HealthController],
})
export class AppModule {}
