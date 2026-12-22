import type { AddressInfo } from 'node:net';
import express from 'express';
import { describe, expect, it } from 'vitest';
import { listen, shutdown } from './server.js';

/** An app whose `/slow` route reports when it has the request, then waits for `release`. */
function slowApp(release: Promise<void>) {
  let received!: () => void;
  const inHandler = new Promise<void>((resolve) => (received = resolve));
  const app = express();
  app.get('/slow', async (_req, res) => {
    received();
    await release;
    res.json({ done: true });
  });
  app.get('/fast', (_req, res) => {
    res.json({ done: true });
  });
  return { app, inHandler };
}

/** Settles to the response status, or `'failed'` if the connection was refused or cut. */
function attempt(url: string): Promise<number | 'failed'> {
  return fetch(url).then(
    async (res) => {
      await res.arrayBuffer();
      return res.status;
    },
    () => 'failed' as const,
  );
}

describe('shutdown', () => {
  it('lets a request in flight finish, refuses new ones, then runs cleanup', async () => {
    let release!: () => void;
    const released = new Promise<void>((resolve) => (release = resolve));
    const { app, inHandler } = slowApp(released);
    const server = await listen(app, 0);
    const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;

    const inFlight = attempt(`${base}/slow`);
    await inHandler;

    const order: string[] = [];
    const stopping = shutdown(server, async () => {
      order.push('cleanup');
    }).then(() => order.push('stopped'));

    expect(await attempt(`${base}/fast`)).toBe('failed');
    expect(order).toEqual([]);

    release();
    expect(await inFlight).toBe(200);
    await stopping;
    expect(order).toEqual(['cleanup', 'stopped']);
    expect(server.listening).toBe(false);
  });

  it('cuts connections still busy after the grace period', async () => {
    const { app, inHandler } = slowApp(new Promise<void>(() => {}));
    const server = await listen(app, 0);
    const stuck = attempt(`http://127.0.0.1:${(server.address() as AddressInfo).port}/slow`);
    await inHandler;

    let cleaned = false;
    await shutdown(
      server,
      async () => {
        cleaned = true;
      },
      50,
    );
    expect(cleaned).toBe(true);
    expect(await stuck).toBe('failed');
  });

  it('runs cleanup when the server has no connections', async () => {
    const server = await listen(slowApp(Promise.resolve()).app, 0);
    let cleaned = false;
    await shutdown(server, async () => {
      cleaned = true;
    });
    expect(cleaned).toBe(true);
  });
});
