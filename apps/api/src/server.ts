// Starting and stopping the HTTP server (AR-0013). Render sends SIGTERM before it replaces an
// instance: the server stops accepting connections, lets requests in flight finish (up to a grace
// period), then closes the database client.

import type { Server } from 'node:http';
import type { Express } from 'express';

/** How long requests in flight may run after shutdown starts before their connections are cut. */
export const SHUTDOWN_GRACE_MS = 10_000;

export function listen(app: Express, port: number): Promise<Server> {
  return new Promise((resolve, reject) => {
    const server = app.listen(port, (error?: Error) => {
      if (error) reject(error);
      else resolve(server);
    });
  });
}

/**
 * Stops accepting connections, waits for requests in flight, then runs `cleanup` (closing the
 * database). Idle keep-alive connections close at once; busy ones are cut after `graceMs`.
 */
export async function shutdown(
  server: Server,
  cleanup: () => Promise<void>,
  graceMs: number = SHUTDOWN_GRACE_MS,
): Promise<void> {
  const closed = new Promise<void>((resolve, reject) => {
    server.close((error) => (error ? reject(error) : resolve()));
  });
  server.closeIdleConnections();
  const force = setTimeout(() => server.closeAllConnections(), graceMs);
  force.unref();
  try {
    await closed;
  } finally {
    clearTimeout(force);
    await cleanup();
  }
}
