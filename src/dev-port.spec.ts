import { createServer, type Server } from 'node:net';
import { findFreePort, isPortFree } from './dev-port.js';

const listen = (port: number, host: string) =>
  new Promise<Server>((resolve, reject) => {
    const server = createServer();
    server.once('error', reject);
    server.listen(port, host, () => resolve(server));
  });

const close = (server: Server) =>
  new Promise<void>((resolve) => server.close(() => resolve()));

describe('findFreePort', () => {
  it('skips a port another app holds on 127.0.0.1 only', async () => {
    const start = await findFreePort(43100);
    const other = await listen(start, '127.0.0.1');
    try {
      expect(await isPortFree(start)).toBe(false);
      expect(await findFreePort(start)).toBeGreaterThan(start);
    } finally {
      await close(other);
    }
  });

  it('keeps the requested port when it is free', async () => {
    const start = await findFreePort(43200);
    expect(await findFreePort(start)).toBe(start);
  });
});
