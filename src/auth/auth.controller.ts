import {
  Body,
  Controller,
  Get,
  HttpCode,
  Post,
  UnauthorizedException,
  UseGuards,
} from '@nestjs/common';
import { CurrentUser, Public, SignInService } from '@nestjs/authentication';
import { ThrottlerGuard } from '@nestjs/throttler';
import { z } from 'zod';
import { CredentialsService } from './credentials.service.js';
import type { User } from './user.js';

const signInSchema = z.object({
  email: z.string().trim().toLowerCase().max(254),
  password: z.string().min(1).max(1024),
});
type SignInBody = z.infer<typeof signInSchema>;

@Controller('auth')
export class AuthController {
  constructor(
    private readonly credentials: CredentialsService,
    private readonly signInService: SignInService,
  ) {}

  /** Sets the session cookie. Limited to 10 attempts per 15 minutes per IP (AuthModule). */
  @Public()
  @UseGuards(ThrottlerGuard)
  @Post('sign-in')
  @HttpCode(200)
  async signIn(
    @Body({ schema: signInSchema }) body: SignInBody,
  ): Promise<User> {
    const user = await this.credentials.verify(body.email, body.password);
    if (!user) throw new UnauthorizedException('Wrong email or password');
    await this.signInService.signIn(String(user.id), { method: 'password' });
    return user;
  }

  @Post('sign-out')
  @HttpCode(204)
  async signOut() {
    await this.signInService.signOut();
  }

  /** The signed-in admin; 401 when signed out (the admin page uses it to decide). */
  @Get('me')
  me(@CurrentUser() user: User) {
    return user;
  }
}
