import { Controller, Get } from '@nestjs/common';
import { Public } from '@nestjs/authentication';

/** GET /api/health: a quick "is the app up?" check after deploying to cPanel. */
@Public()
@Controller('health')
export class HealthController {
  @Get()
  check() {
    return { status: 'ok' };
  }
}
