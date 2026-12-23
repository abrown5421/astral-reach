// Email templates (AR-0029): plain, text-first, and short. Links point at the web app, which
// reads the token from the link and calls the API (E05). Names in emails are the player's own
// display name, already checked when it was set.

import type { OutgoingEmail } from './mailer.js';

const SIGN_OFF = '\n\nAstral Reach\n';

function greeting(displayName: string | null): string {
  return displayName === null ? 'Hello,' : `Hello ${displayName},`;
}

function linkTo(webOrigin: string, path: string, token: string): string {
  const url = new URL(path, webOrigin);
  url.searchParams.set('token', token);
  return url.toString();
}

export interface LinkEmailInput {
  readonly to: string;
  readonly displayName: string | null;
  readonly webOrigin: string;
  readonly token: string;
  /** How long the link works, in hours, for the text. */
  readonly validHours: number;
}

function hours(n: number): string {
  return n === 1 ? '1 hour' : `${n} hours`;
}

export function verifyEmailMessage(input: LinkEmailInput): OutgoingEmail {
  const link = linkTo(input.webOrigin, '/verify-email', input.token);
  return {
    to: input.to,
    kind: 'verify-email',
    subject: 'Confirm your email for Astral Reach',
    link,
    text:
      `${greeting(input.displayName)}\n\n` +
      `Confirm this email address for your Astral Reach account:\n\n${link}\n\n` +
      `The link works once, for ${hours(input.validHours)}. ` +
      `If you didn't create an account, ignore this email.` +
      SIGN_OFF,
  };
}

export function passwordResetMessage(input: LinkEmailInput): OutgoingEmail {
  const link = linkTo(input.webOrigin, '/reset-password', input.token);
  return {
    to: input.to,
    kind: 'password-reset',
    subject: 'Reset your Astral Reach password',
    link,
    text:
      `${greeting(input.displayName)}\n\n` +
      `Someone asked to reset the password for your Astral Reach account. To choose a new one:\n\n${link}\n\n` +
      `The link works once, for ${hours(input.validHours)}, and signs you out everywhere. ` +
      `If it wasn't you, ignore this email; your password hasn't changed.` +
      SIGN_OFF,
  };
}

/** To an email's owner when someone tries to sign up with it (0109). */
export function signUpEmailTakenMessage(input: {
  readonly to: string;
  readonly displayName: string | null;
  readonly webOrigin: string;
}): OutgoingEmail {
  const signIn = new URL('/sign-in', input.webOrigin).toString();
  return {
    to: input.to,
    kind: 'sign-up-email-taken',
    subject: 'Someone tried to sign up with your email',
    text:
      `${greeting(input.displayName)}\n\n` +
      `Someone tried to create an Astral Reach account with this email address, which already has one. ` +
      `No new account was made and yours hasn't changed.\n\n` +
      `If it was you, sign in instead:\n\n${signIn}\n\n` +
      `If you've forgotten your password, you can reset it from the sign-in page. ` +
      `If it wasn't you, you don't need to do anything.` +
      SIGN_OFF,
  };
}
