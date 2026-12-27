// The Bridge (AR-0056): the placeholder panel that gives the HUD frame something to show until the
// real panels arrive with their epics. It shows what the view already holds: the galaxy and the
// Commander's own record. In development builds it also shows the dev notes part and sends the
// `dev-note` command, so the command path and the feed can be tried in the browser.
import { DevNotesPartSchema, GalaxyInfoPartSchema, SelfPartSchema } from '@astral-reach/sim';
import { useState, type FormEvent } from 'react';
import { asApiError } from '../auth/form-errors';
import { useSendCommandMutation } from '../galaxy/view-api';
import { Button, Panel, TextField } from '../ui';
import { Timer } from '../widgets';
import type { PanelContext } from './panels';
import styles from './Hud.module.css';

const joined = new Intl.DateTimeFormat('en-US', { dateStyle: 'medium', timeStyle: 'short' });

export function BridgePanel({ galaxyId, loaded }: PanelContext) {
  const galaxy = GalaxyInfoPartSchema.safeParse(loaded.view.parts['galaxy']);
  const self = SelfPartSchema.safeParse(loaded.view.parts['self']);
  return (
    <div className={styles.panelStack}>
      <Panel title="Bridge">
        <p>Your expedition&apos;s systems come online here as your civilization grows.</p>
        <dl className={styles.facts}>
          <dt>Galaxy</dt>
          <dd>{galaxyId}</dd>
          {galaxy.success && (
            <>
              <dt>Commanders in this galaxy</dt>
              <dd>{galaxy.data.commanderCount}</dd>
            </>
          )}
          {self.success && (
            <>
              <dt>In command since</dt>
              <dd>{joined.format(self.data.joinedAt)}</dd>
            </>
          )}
        </dl>
      </Panel>
      {import.meta.env.DEV && <DevNotes galaxyId={galaxyId} loaded={loaded} />}
    </div>
  );
}

/** Development builds only: the dev notes part and the `dev-note` command. */
function DevNotes({ galaxyId, loaded }: PanelContext) {
  const part = DevNotesPartSchema.safeParse(loaded.view.parts['devNotes']);
  const [send, { isLoading }] = useSendCommandMutation();
  const [text, setText] = useState('');
  const [error, setError] = useState<string | undefined>();
  if (!part.success) return null;

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (text.trim() === '') return;
    const result = await send({ galaxyId, command: { type: 'dev-note', text } });
    if ('error' in result) {
      setError(asApiError(result.error).message);
      return;
    }
    setError(undefined);
    setText('');
  }

  return (
    <Panel title="Dev notes (development builds only)">
      {part.data.notes.length === 0 ? (
        <p>No notes yet.</p>
      ) : (
        <ul>
          {part.data.notes.map((note) => (
            <li key={note}>{note}</li>
          ))}
        </ul>
      )}
      {part.data.pendingTimers.map((timer) => (
        <p key={`${timer.label}-${timer.endsAt}`}>
          {timer.label}:{' '}
          <Timer
            label={timer.label}
            endsAt={timer.endsAt}
            asOf={loaded.view.computedAt}
            receivedAt={loaded.receivedAt}
          />
        </p>
      ))}
      <form className={styles.inlineForm} onSubmit={(e) => void submit(e)} noValidate>
        <TextField label="Note" value={text} onChange={setText} error={error} />
        <Button type="submit" variant="secondary" busy={isLoading}>
          Add note
        </Button>
      </form>
    </Panel>
  );
}
