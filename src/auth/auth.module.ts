import { Module } from '@nestjs/common';
import { ThrottlerModule } from '@nestjs/throttler';
import { AuthController } from './auth.controller.js';
import { CredentialsService } from './credentials.service.js';
import { PostgresSessionStore } from './postgres-session.store.js';
import { SessionAuth } from './session-auth.provider.js';
import { UsersRepository } from './users.repository.js';

@Module({
  imports: [ThrottlerModule.forRoot([{ ttl: 15 * 60 * 1000, limit: 10 }])],
  controllers: [AuthController],
  providers: [
    UsersRepository,
    CredentialsService,
    SessionAuth,
    PostgresSessionStore,
  ],
})
export class AuthModule {}
