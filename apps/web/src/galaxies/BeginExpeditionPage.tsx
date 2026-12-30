// Begin Expedition (AR-0099; 0009, 0096 Y2): what's about to happen, in the world's terms, what
// still stands in the way, and the button. The server chooses the galaxy and the starting region;
// seeds never appear.
import { useNavigate } from 'react-router';
import { ApiErrorState } from '../app/ErrorView';
import { usePageTitle } from '../app/page-title';
import { PATHS } from '../app/paths';
import { asApiError } from '../auth/form-errors';
import { Button, ButtonLink, LoadingState, Notice, Panel } from '../ui';
import { useBeginExpeditionMutation, useExpeditionRequirementsQuery } from './expeditions-api';
import { refusalOf, RequirementList, RequirementNotice } from './Requirements';
import styles from './Galaxies.module.css';

export function BeginExpeditionPage() {
  usePageTitle('Begin Expedition');
  const navigate = useNavigate();
  const requirements = useExpeditionRequirementsQuery(undefined);
  const [begin, beginning] = useBeginExpeditionMutation();
  const failure = beginning.error === undefined ? null : asApiError(beginning.error);
  const refusal = refusalOf(failure?.details?.reason);
  const missing = requirements.data?.missing ?? [];

  async function start() {
    const result = await begin(undefined);
    if ('data' in result && result.data !== undefined) {
      void navigate(PATHS.galaxy(result.data.galaxyId));
    } else {
      void requirements.refetch();
    }
  }

  return (
    <div className={styles.page}>
      <h1>Begin Expedition</h1>
      <Panel title="What happens next">
        <p>
          Earth can no longer sustain humanity, and the Astral Reach Institute has sent its exodus
          ships to the stars. You will wake from cryosleep as Commander of one of them: an
          Expedition Vessel, arrived in an Arrival System somewhere in a galaxy no one has charted.
        </p>
        <p>
          The galaxy is shared with other Commanders, up to 25 of them, each starting in a region of
          their own. Time runs on whether you&apos;re aboard or not.
        </p>
      </Panel>
      {requirements.isLoading ? (
        <LoadingState label="Checking your account…" />
      ) : requirements.error !== undefined ? (
        <ApiErrorState error={requirements.error} onRetry={() => void requirements.refetch()} />
      ) : (
        <RequirementList missing={missing} />
      )}
      {failure !== null &&
        (refusal !== null && !missing.includes(refusal) ? (
          <RequirementNotice reason={refusal} />
        ) : refusal === null ? (
          <Notice tone="danger" title="The expedition couldn't begin.">
            <p>{failure.message}</p>
          </Notice>
        ) : null)}
      <div className={styles.actions}>
        <Button
          variant="primary"
          busy={beginning.isLoading}
          busyLabel="Waking the crew…"
          disabled={requirements.data === undefined || missing.length > 0}
          onClick={() => void start()}
        >
          Begin Expedition
        </Button>
        <ButtonLink to={PATHS.joinGalaxy}>Join a friend by code</ButtonLink>
        <ButtonLink to={PATHS.galaxies} variant="ghost">
          Back to My galaxies
        </ButtonLink>
      </div>
    </div>
  );
}
