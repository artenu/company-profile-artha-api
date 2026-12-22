import { writeFileSync } from 'node:fs';
import { createServer } from 'node:net';
import { join } from 'node:path';
import { APP_ROOT } from './paths.js';

/**
 * Development only: the port the API really listens on, for the admin dev server's proxy
 * (admin/vite.config.js reads it). Not committed (.gitignore).
 */
export const DEV_PORT_FILE = join(APP_ROOT, '.dev-api-port');

// A port counts as free only when nothing listens on it over IPv4 or IPv6. Checking one address
// is not enough on Windows: another app on 127.0.0.1:3001 does not stop a listen on ::1:3001,
// and then the two answer the same URL.
const ADDRESSES = ['127.0.0.1', '0.0.0.0', '::1', '::'];

function canListen(port: number, host: string): Promise<boolean> {
  return new Promise((resolve) => {
    const server = createServer();
    server.unref();
    server.once('error', (err: NodeJS.ErrnoException) =>
      // This machine has no such address (e.g. IPv6 is off): not a clash.
      resolve(err.code === 'EADDRNOTAVAIL' || err.code === 'EAFNOSUPPORT'),
    );
    server.listen({ port, host, exclusive: true }, () =>
      server.close(() => resolve(true)),
    );
  });
}

export async function isPortFree(port: number): Promise<boolean> {
  for (const host of ADDRESSES) {
    if (!(await canListen(port, host))) return false;
  }
  return true;
}

/** The first free port from `start` on, trying `tries` ports. */
export async function findFreePort(start: number, tries = 50): Promise<number> {
  for (let port = start; port < start + tries; port++) {
    if (await isPortFree(port)) return port;
  }
  throw new Error(
    `No free port between ${start} and ${start + tries - 1}. Set PORT in .env to another range.`,
  );
}

export function saveDevPort(port: number): void {
  writeFileSync(DEV_PORT_FILE, `${port}\n`);
}
