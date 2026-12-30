// What stands between the account and a new Commander (AR-0099), explained with a way to fix it:
// the Begin Expedition screen lists them before the button, and joining by code shows the one the
// server refused with.
import type { ExpeditionRefusal } from '@astral-reach/sim';
import { PATHS } from '../app/paths';
import { Button, ButtonLink, Notice } from '../ui';
import styles from './Galaxies.module.css';

const REFUSALS: readonly string[] = [
  'EMAIL_NOT_VERIFIED',
  'TERMS_OUTDATED',
  'ALREADY_IN_ENROLLING_GALAXY',
] satisfies readonly ExpeditionRefusal[];

/** The refusal a failed join or Begin Expedition carries, if it's one of these. */
export function refusalOf(reason: unknown): ExpeditionRefusal | null {
  return typeof reason === 'string' && REFUSALS.includes(reason)
    ? (reason as ExpeditionRefusal)
    : null;
}

export function RequirementNotice({ reason }: { readonly reason: ExpeditionRefusal }) {
  switch (reason) {
    case 'EMAIL_NOT_VERIFIED':
      return (
        <Notice
          tone="warning"
          title="Verify your email first."
          action={<ButtonLink to={PATHS.account}>Go to your account</ButtonLink>}
        >
          <p>
            Open the link we emailed you, or link Google or Discord to your account. Your account
            page can send a new link.
          </p>
        </Notice>
      );
    case 'TERMS_OUTDATED':
      return (
        <Notice
          tone="warning"
          title="The Terms of Service have changed."
          action={<Button onClick={() => window.location.reload()}>Review the Terms</Button>}
        >
          <p>Accept the current version before you take command.</p>
        </Notice>
      );
    case 'ALREADY_IN_ENROLLING_GALAXY':
      return (
        <Notice
          tone="info"
          title="You already have a Commander in the galaxy that's enrolling."
          action={<ButtonLink to={PATHS.joinGalaxy}>Join by code</ButtonLink>}
        >
          <p>
            A new galaxy opens when that one closes. Until then, a friend&apos;s invite code can
            bring you into theirs.
          </p>
        </Notice>
      );
  }
}

export function RequirementList({ missing }: { readonly missing: readonly ExpeditionRefusal[] }) {
  if (missing.length === 0) return null;
  return (
    <ul className={styles.requirements} aria-label="Still needed">
      {missing.map((reason) => (
        <li key={reason}>
          <RequirementNotice reason={reason} />
        </li>
      ))}
    </ul>
  );
}
