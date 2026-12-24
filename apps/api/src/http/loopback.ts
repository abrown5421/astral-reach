// Loopback-only routes (AR-0039, decision 0111). The dev routes that hand out sessions
// (`/api/dev/token`, `sign-in-as`, `sign-up`, `outbox`, and the scenario routes) can't require a signed-in account, since
// they're how you get one. They answer only requests from this machine instead, so a local API on
// a shared network isn't open to the other devices on it.
//
// The check reads the TCP connection's address, never X-Forwarded-For: a proxy header can claim
// anything.

import type { RequestHandler } from 'express';
import { ApiError } from './errors.js';

const LOOPBACK = /^(127\.\d{1,3}\.\d{1,3}\.\d{1,3}|::1|::ffff:127\.\d{1,3}\.\d{1,3}\.\d{1,3})$/;

/** Whether a socket address is this machine (IPv4 127.0.0.0/8, IPv6 ::1, or mapped IPv4). */
export function isLoopback(address: string | undefined): boolean {
  return address !== undefined && LOOPBACK.test(address);
}

/** Refuses (403) any request whose connection doesn't come from this machine. */
export function loopbackOnly(
  addressOf = (socketAddress: string | undefined) => socketAddress,
): RequestHandler {
  return (req, _res, next) => {
    if (!isLoopback(addressOf(req.socket.remoteAddress))) {
      throw new ApiError(
        'NOT_ALLOWED',
        'This dev route only answers requests from the same machine.',
        {
          reason: 'NOT_LOOPBACK',
        },
      );
    }
    next();
  };
}
