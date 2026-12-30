// The milestone event (AR-0116; 0066 49b, glossary: Milestone Event): the moment a milestone is
// awarded, with its writing-layer text and a message from A.R.I. Several earned at once are shown
// one after another: closing one sends `close-milestone-event`, and the next opens once the view
// comes back. The queue lives in the sim, so every device shows the same order.
import { MilestoneEventsPartSchema, type MilestoneEventsPart } from '@astral-reach/sim';
import { useState } from 'react';
import { asApiError } from '../auth/form-errors';
import { useSendCommandMutation, type LoadedView } from '../galaxy/view-api';
import { AriDispatch, Dialog, Notice, type PanelCues } from '../ui';
import styles from './MilestonesPanel.module.css';

/** A milestone is earned: the event opens with the unlock cue. */
const MILESTONE_CUES: PanelCues = { open: 'progress-unlock', close: 'ui-panel-close' };

type QueuedEvent = MilestoneEventsPart['queue'][number];

/** The first open milestone event, if any. */
export function firstMilestoneEvent(loaded: LoadedView): QueuedEvent | null {
  const parsed = MilestoneEventsPartSchema.safeParse(loaded.view.parts['milestoneEvents']);
  return parsed.success ? (parsed.data.queue[0] ?? null) : null;
}

const textOf = (loaded: LoadedView, slot: string | null): string | null =>
  slot === null ? null : (loaded.view.texts[slot]?.text ?? null);

export function MilestoneEventModal({
  galaxyId,
  loaded,
  suppressed = false,
}: {
  readonly galaxyId: string;
  readonly loaded: LoadedView;
  /** Another dialog is open: wait for it. */
  readonly suppressed?: boolean;
}) {
  const event = firstMilestoneEvent(loaded);
  const [send, { isLoading }] = useSendCommandMutation();
  const [error, setError] = useState<string | undefined>();
  // The event being closed: hidden at once, so a slow reply doesn't show it twice.
  const [closing, setClosing] = useState<number | null>(null);
  const open = event !== null && !suppressed && closing !== event.number;

  async function close() {
    if (event === null || isLoading) return;
    setClosing(event.number);
    const result = await send({
      galaxyId,
      command: { type: 'close-milestone-event', number: event.number },
    });
    if ('error' in result) {
      setClosing(null);
      setError(asApiError(result.error).message);
      return;
    }
    setError(undefined);
  }

  const text = event === null ? null : textOf(loaded, event.text);
  const message = event === null ? null : textOf(loaded, event.message);
  return (
    <Dialog
      open={open}
      title={event === null ? '' : `Milestone ${event.number}: ${event.name}`}
      closeLabel="Continue"
      cues={MILESTONE_CUES}
      onClose={() => void close()}
    >
      {event !== null && (
        <div className={styles.event}>
          {error !== undefined && (
            <Notice tone="danger" title="That didn't go through.">
              <p>{error}</p>
            </Notice>
          )}
          {text !== null && <p>{text}</p>}
          {event.unlocks.length > 0 && (
            <div>
              <h3 className={styles.subhead}>Unlocked</h3>
              <ul className={styles.unlocks} aria-label="Unlocked">
                {event.unlocks.map((u) => (
                  <li key={u.id}>{u.name}</li>
                ))}
              </ul>
            </div>
          )}
          {message !== null && (
            <AriDispatch
              reference={`ARI-M${String(event.number).padStart(2, '0')}`}
              subject={event.name}
            >
              <p>{message}</p>
            </AriDispatch>
          )}
        </div>
      )}
    </Dialog>
  );
}
