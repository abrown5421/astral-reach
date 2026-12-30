// Join by code (AR-0099; 0009, 0096 Y6): the player types a friend's invite code, sees the
// galaxy it names (its name and room), and confirms. Case, spaces and hyphens in the code don't
// matter. A preview counts as an attempt, like joining, so guessing stays limited.
import type { InvitePreviewResponse } from '@astral-reach/sim';
import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router';
import { usePageTitle } from '../app/page-title';
import { PATHS } from '../app/paths';
import { asApiError } from '../auth/form-errors';
import { playCue } from '../sound';
import { Button, ButtonLink, Notice, Panel, TextField } from '../ui';
import { useJoinByCodeMutation, usePreviewInviteMutation } from './expeditions-api';
import { refusalOf, RequirementNotice } from './Requirements';
import styles from './Galaxies.module.css';

type Previewed = InvitePreviewResponse['galaxy'];

export function JoinGalaxyPage() {
  usePageTitle('Join by code');
  const navigate = useNavigate();
  const [code, setCode] = useState('');
  const [fieldError, setFieldError] = useState<string | undefined>();
  const [galaxy, setGalaxy] = useState<{ code: string; galaxy: Previewed } | null>(null);
  const [preview, previewing] = usePreviewInviteMutation();
  const [join, joining] = useJoinByCodeMutation();
  const joinFailure = joining.error === undefined ? null : asApiError(joining.error);
  const refusal = refusalOf(joinFailure?.details?.reason);

  async function lookUp(event: FormEvent) {
    event.preventDefault();
    joining.reset();
    if (code.trim() === '') {
      setFieldError('Enter the invite code your friend sent you.');
      playCue('ui-error');
      return;
    }
    const result = await preview({ code });
    if ('error' in result) {
      setGalaxy(null);
      setFieldError(asApiError(result.error).message);
      playCue('ui-error');
      return;
    }
    setFieldError(undefined);
    setGalaxy({ code, galaxy: result.data.galaxy });
  }

  async function confirm() {
    if (galaxy === null) return;
    const result = await join({ code: galaxy.code });
    if ('data' in result && result.data !== undefined) {
      void navigate(PATHS.galaxy(result.data.galaxyId));
    }
  }

  return (
    <div className={styles.page}>
      <h1>Join by code</h1>
      <p>
        A Commander in an enrolling galaxy can send you an invite code, so your expedition wakes in
        the same galaxy as theirs.
      </p>
      <form className={styles.form} onSubmit={(e) => void lookUp(e)} noValidate>
        <TextField
          label="Invite code"
          hint="Ten letters and digits, like ABCDE-23456."
          value={code}
          onChange={(value) => {
            setCode(value);
            if (galaxy !== null) setGalaxy(null);
          }}
          autoComplete="off"
          error={fieldError}
        />
        <Button type="submit" busy={previewing.isLoading} busyLabel="Looking it up…">
          Look up the galaxy
        </Button>
      </form>
      {galaxy !== null && (
        <Panel title={galaxy.galaxy.name}>
          <dl className={styles.facts}>
            <dt>Status</dt>
            <dd>{galaxy.galaxy.status === 'enrolling' ? 'Enrolling' : 'Closed'}</dd>
            <dt>Commanders</dt>
            <dd>
              {galaxy.galaxy.commanderCount} of {galaxy.galaxy.capacity}
            </dd>
          </dl>
          {galaxy.galaxy.alreadyIn ? (
            <Notice tone="info" title="You already have a Commander in this galaxy.">
              <p>
                <Link to={PATHS.galaxy(galaxy.galaxy.galaxyId)}>Go to it</Link>.
              </p>
            </Notice>
          ) : galaxy.galaxy.status === 'closed' ? (
            <Notice tone="warning" title="This galaxy is closed to new Commanders.">
              <p>Its codes no longer work. Ask for another, or begin an expedition of your own.</p>
            </Notice>
          ) : (
            <div className={styles.actions}>
              <Button
                variant="primary"
                busy={joining.isLoading}
                busyLabel="Waking the crew…"
                onClick={() => void confirm()}
              >
                Join this galaxy
              </Button>
            </div>
          )}
        </Panel>
      )}
      {joinFailure !== null &&
        (refusal !== null ? (
          <RequirementNotice reason={refusal} />
        ) : (
          <Notice tone="danger" title="You couldn't join that galaxy.">
            <p>{joinFailure.message}</p>
          </Notice>
        ))}
      <div className={styles.actions}>
        <ButtonLink to={PATHS.beginExpedition}>Begin an expedition instead</ButtonLink>
        <ButtonLink to={PATHS.galaxies} variant="ghost">
          Back to My galaxies
        </ButtonLink>
      </div>
    </div>
  );
}
