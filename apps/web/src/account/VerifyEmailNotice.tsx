// The unverified-email notice (AR-0055): shown on the account page and across the signed-in area
// until the email is verified, with a button to send a new link.
import type { ProfileResponse } from '@astral-reach/sim';
import { asApiError } from '../auth/form-errors';
import { Button, Notice, useToast } from '../ui';
import { useResendVerificationMutation } from './account-api';
import { useProfileQuery } from './profile-api';

export function VerifyEmailNotice({ profile }: { readonly profile: ProfileResponse }) {
  const toast = useToast();
  const [resend, { isLoading }] = useResendVerificationMutation();
  if (profile.email === null || profile.emailVerified) return null;

  async function send() {
    const result = await resend(undefined);
    toast(
      'error' in result
        ? { tone: 'danger', title: asApiError(result.error).message }
        : result.data.emailVerified
          ? { tone: 'success', title: 'Your email address is already verified.' }
          : { tone: 'success', title: `We sent a new link to ${profile.email ?? ''}.` },
    );
  }

  return (
    <Notice
      tone="warning"
      title="Verify your email address."
      action={
        <Button busy={isLoading} onClick={() => void send()}>
          Send a new link
        </Button>
      }
    >
      <p>
        We sent a link to {profile.email}. Verifying lets you reset your password if you forget it.
      </p>
    </Notice>
  );
}

/** The notice for the signed-in frame, from the cached profile. */
export function FrameVerifyEmailNotice() {
  const { data } = useProfileQuery(undefined);
  return data === undefined ? null : <VerifyEmailNotice profile={data} />;
}
