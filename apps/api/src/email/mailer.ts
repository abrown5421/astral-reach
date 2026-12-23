// Sending email (AR-0029, 0110). Routes hand a message to a `Mailer`; which one depends on APP_ENV:
//
// - local and test: the dev outbox. Each message is stored in `dev_outbox` (read it with
//   GET /dev/outbox) and logged with a link to it there. Real mail is never sent.
// - staging and production: not configured yet. Nothing is sent; an `email-not-sent` warning
//   names the kind of email, never the address. AR-0367 adds a real provider (0110).

import { randomUUID } from 'node:crypto';
import { RealTimestampSchema } from '@astral-reach/sim';
import { z } from 'zod';
import { defineCollection, type TypedCollection } from '../database/collection.js';
import type { Logger } from '../logging/logger.js';
import type { AppEnv } from '../settings.js';

export const EmailKindSchema = z.enum(['verify-email', 'password-reset', 'sign-up-email-taken']);
export type EmailKind = z.infer<typeof EmailKindSchema>;

export interface OutgoingEmail {
  readonly to: string;
  readonly kind: EmailKind;
  readonly subject: string;
  /** Plain text: every email is text-first. */
  readonly text: string;
  /** The link the email exists for, if any (verification, reset). */
  readonly link?: string;
}

export interface Mailer {
  send(email: OutgoingEmail): Promise<void>;
}

/** How long the dev outbox keeps a message. */
const OUTBOX_RETENTION_MS = 7 * 24 * 60 * 60 * 1000;

export const OutboxMessageSchema = z.strictObject({
  schemaVersion: z.literal(1),
  messageId: z.string().regex(/^msg-[0-9a-f]{32}$/),
  to: z.string(),
  kind: EmailKindSchema,
  subject: z.string(),
  text: z.string(),
  link: z.string().nullable(),
  createdAt: RealTimestampSchema,
  /** The TTL index deletes the message after this. */
  expiresAt: z.date(),
});
export type OutboxMessage = z.infer<typeof OutboxMessageSchema>;

/** Local and test only; staging and production never write to it. */
export const DEV_OUTBOX = defineCollection({
  name: 'dev_outbox',
  schema: OutboxMessageSchema,
  indexes: [
    { name: 'messageId_unique', key: { messageId: 1 }, unique: true },
    { name: 'to_createdAt', key: { to: 1, createdAt: -1 } },
    { name: 'expires_ttl', key: { expiresAt: 1 }, expireAfterSeconds: 0 },
  ],
});

/** The dev outbox: stores each message and logs where to read it. */
export function createOutboxMailer(
  collection: TypedCollection<OutboxMessage>,
  deps: { readonly logger: Logger; readonly serverNow: () => number },
): Mailer {
  return {
    async send(email) {
      const now = deps.serverNow();
      const messageId = `msg-${randomUUID().replaceAll('-', '')}`;
      await collection.insertOne({
        schemaVersion: 1,
        messageId,
        to: email.to,
        kind: email.kind,
        subject: email.subject,
        text: email.text,
        link: email.link ?? null,
        createdAt: now,
        expiresAt: new Date(now + OUTBOX_RETENTION_MS),
      });
      // A link into the outbox, not the email's own link: tokens never go in the log.
      deps.logger.info('dev-outbox', {
        kind: email.kind,
        messageId,
        read: `GET /dev/outbox?messageId=${messageId}`,
      });
    },
  };
}

/** Staging and production until a provider exists (0110): sends nothing, says so. */
export function createUnconfiguredMailer(logger: Logger): Mailer {
  return {
    send(email) {
      logger.warn('email-not-sent', { kind: email.kind, reason: 'no email provider (0110)' });
      return Promise.resolve();
    },
  };
}

/** Whether this environment uses the dev outbox. */
export function usesDevOutbox(appEnv: AppEnv): boolean {
  return appEnv === 'local' || appEnv === 'test';
}
