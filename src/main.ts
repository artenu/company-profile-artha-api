import { Logger } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { AppModule } from './app.module.js';
import { configureApp } from './app.setup.js';
import { findFreePort, saveDevPort } from './dev-port.js';

async function bootstrap() {
  const app = configureApp(
    await NestFactory.create<NestExpressApplication>(AppModule),
  );
  app.enableShutdownHooks();
  const port = await choosePort();
  if (process.env.HOST) await app.listen(port, process.env.HOST);
  else await app.listen(port);
  if (process.env.NODE_ENV === 'development') {
    saveDevPort(Number(port));
    Logger.log(`API on http://127.0.0.1:${port}`, 'Bootstrap');
  }
}

// Development: when PORT is taken (another project on this machine), use the next free one, and
// tell the admin dev server through .dev-api-port. Production keeps the port cPanel gives.
async function choosePort(): Promise<number | string> {
  const port = process.env.PORT ?? 3000;
  const wanted = Number(port);
  if (process.env.NODE_ENV !== 'development' || !Number.isInteger(wanted)) {
    return port;
  }
  const free = await findFreePort(wanted);
  if (free !== wanted) {
    Logger.warn(
      `Port ${wanted} is in use, so the API uses ${free}.`,
      'Bootstrap',
    );
  }
  return free;
}

// No top-level await: cPanel's Node runner loads this file with require(), which can't load a
// module that awaits at the top level.
void bootstrap();
