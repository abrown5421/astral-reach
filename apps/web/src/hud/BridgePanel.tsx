// The Bridge (AR-0056): the placeholder panel that gives the HUD frame something to show until the
// real panels arrive with their epics. It shows what the view already holds: the galaxy and the
// Commander's own record. In development builds it also shows the dev notes part and sends the
// `dev-note` command, so the command path and the feed can be tried in the browser.
// Command Depths (0119): its Overview card counts the Commanders; its Detail view, the galaxy
// record, lists everything the view says about the galaxy and the Commander, densely. Pending dev
// timers surface at the Overview's attention list, standing in for real time-critical items.
import {
  DevNotesPartSchema,
  GalaxyInfoPartSchema,
  InterfacePartSchema,
  SelfPartSchema,
} from '@astral-reach/sim';
import { useState, type FormEvent } from 'react';
import { asApiError } from '../auth/form-errors';
import { useSendCommandMutation } from '../galaxy/view-api';
import { Button, Panel, TextField } from '../ui';
import { GameDateDisplay, Timer } from '../widgets';
import type { AttentionItem, PanelContext, PanelOverview } from './panels';
import styles from './Hud.module.css';

const joined = new Intl.DateTimeFormat('en-US', { dateStyle: 'medium', timeStyle: 'short' });

/** The Bridge at the Overview. */
export function bridgeOverview({ loaded }: PanelContext): PanelOverview {
  const galaxy = GalaxyInfoPartSchema.safeParse(loaded.view.parts['galaxy']);
  const dev = DevNotesPartSchema.safeParse(loaded.view.parts['devNotes']);
  const attention: AttentionItem[] = dev.success
    ? dev.data.pendingTimers.map((timer) => ({
        id: `dev-timer-${timer.label}-${timer.endsAt}`,
        tone: 'info',
        text: `Dev timer running: ${timer.label}`,
      }))
    : [];
  const count = galaxy.success ? galaxy.data.commanderCount : null;
  return {
    headline:
      count === null
        ? 'The command center of the expedition.'
        : `${count} ${count === 1 ? 'Commander' : 'Commanders'} in this galaxy.`,
    attention,
  };
}

/** The Bridge's Detail view: the galaxy record, all the facts at once. */
export function GalaxyRecord({ galaxyId, loaded }: PanelContext) {
  const galaxy = GalaxyInfoPartSchema.safeParse(loaded.view.parts['galaxy']);
  const self = SelfPartSchema.safeParse(loaded.view.parts['self']);
  const ui = InterfacePartSchema.safeParse(loaded.view.parts['interface']);
  return (
    <Panel title="Galaxy record">
      <dl className={`${styles.facts} ${styles.record}`}>
        <dt>Galaxy</dt>
        <dd className={styles.data}>{galaxyId}</dd>
        {galaxy.success && (
          <>
            <dt>Created</dt>
            <dd className={styles.data}>{new Date(galaxy.data.createdAt).toISOString()}</dd>
            <dt>Commanders</dt>
            <dd className={styles.data}>{galaxy.data.commanderCount}</dd>
          </>
        )}
        <dt>Commander</dt>
        <dd className={styles.data}>{loaded.view.commanderId}</dd>
        {self.success && (
          <>
            <dt>In command since</dt>
            <dd className={styles.data}>{new Date(self.data.joinedAt).toISOString()}</dd>
          </>
        )}
        <dt>Game date</dt>
        <dd>
          <GameDateDisplay date={loaded.view.gameDate} />
        </dd>
        {ui.success && (
          <>
            <dt>Unlocks</dt>
            <dd className={styles.data}>
              {ui.data.unlocks.length === 0 ? 'None' : ui.data.unlocks.join(', ')}
            </dd>
          </>
        )}
        <dt>View computed</dt>
        <dd className={styles.data}>{new Date(loaded.view.computedAt).toISOString()}</dd>
      </dl>
    </Panel>
  );
}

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
        {/* The command's answer plays its own cue (AR-0397). */}
        <Button type="submit" busy={isLoading} cue={null}>
          Add note
        </Button>
      </form>
    </Panel>
  );
}
