import { Injectable } from '@nestjs/common';
import {
  AuthenticationRegistry,
  SessionCookieProvider,
  type SessionRecord,
} from '@nestjs/authentication';
import type { User } from './user.js';
import { UsersRepository } from './users.repository.js';

/** Signs the admin page in with the session cookie that AuthController's sign-in sets. */
@Injectable()
export class SessionAuth extends SessionCookieProvider<User> {
  constructor(
    private readonly users: UsersRepository,
    registry: AuthenticationRegistry,
  ) {
    super();
    registry.registerProvider(this);
  }

  // Loads the user on every request, so a deleted admin is signed out at once.
  validate(session: SessionRecord) {
    return this.users.findById(Number(session.userId));
  }
}
