// The Manifest panel (AR-0171; 0047, 0049, 0062 92e): the ship stores, the food and NT-7 clocks,
// the crew and passengers, and the controls that change them: rationing, waking passengers,
// returning them to cryo and the standing wake order. Every number comes from the `manifest` view
// part; every action is a command (architecture rule 3).
import { ManifestPartSchema, type ManifestPart } from '@astral-reach/sim';
import { useState } from 'react';
import type { LoadedView } from '../galaxy/view-api';
import type { AttentionItem, PanelContext, PanelOverview } from '../hud/panels';
import { useSystemCommand } from '../system/use-command';
import { Button, Checkbox, NumberField, Panel } from '../ui';
import { formatGameSpan, formatNumber, Timer } from '../widgets';
import styles from './Survival.module.css';

export function manifestOf(loaded: LoadedView): ManifestPart | null {
  const parsed = ManifestPartSchema.safeParse(loaded.view.parts['manifest']);
  return parsed.success ? parsed.data : null;
}

const kg = (n: number) => `${formatNumber(Math.round(n))} kg`;

/** How long a clock has left, in game time, or a word when it has stopped. */
function left(at: number | null, now: number, none: string): string {
  if (at === null) return none;
  return at <= now ? 'none left' : formatGameSpan(at - now);
}

/** A clock is short when it has less than a game year left (one real day). */
const SHORT = 24 * 3_600_000;

/** The Overview card: the food and NT-7 clocks, and anything running low. */
export function manifestOverview({ loaded }: PanelContext): PanelOverview {
  const part = manifestOf(loaded);
  if (part === null) return { headline: 'No manifest readings.' };
  const now = loaded.view.computedAt;
  const attention: AttentionItem[] = [];
  const food = part.food.runsOutAt;
  if (food !== null && food <= now) {
    attention.push({
      id: 'food-out',
      tone: 'danger',
      text: 'The food is gone: people are starving.',
    });
  } else if (food !== null && food - now < SHORT) {
    attention.push({
      id: 'food-low',
      tone: 'warning',
      text: `Food runs out in ${left(food, now, '')}: hunt, ration or return passengers to cryo.`,
    });
  }
  const nt7 = part.passengers.nt7RunsOutAt;
  if (nt7 !== null && nt7 - now < SHORT) {
    attention.push({
      id: 'nt7-low',
      tone: 'warning',
      text: `NT-7 for the cryo bay runs out in ${left(nt7, now, '')}: the sleepers will wake.`,
    });
  }
  return {
    headline: `Food: ${left(food, now, 'no one eating')}. Cryo NT-7: ${left(nt7, now, 'no one asleep')}.`,
    attention,
  };
}

export function ManifestPanel({ galaxyId, loaded }: PanelContext) {
  const part = manifestOf(loaded);
  if (part === null) {
    return (
      <Panel title="Manifest">
        <p>No manifest readings.</p>
      </Panel>
    );
  }
  return (
    <div className={styles.stack}>
      <Clocks part={part} loaded={loaded} />
      <Stores part={part} />
      <Passengers galaxyId={galaxyId} part={part} />
      <Starting part={part} />
    </div>
  );
}

function Clocks({ part, loaded }: { part: ManifestPart; loaded: LoadedView }) {
  const now = loaded.view.computedAt;
  const { food, passengers } = part;
  return (
    <Panel title="Clocks">
      <dl className={styles.facts}>
        <dt>Awake and eating</dt>
        <dd>{`${formatNumber(food.awake)} people, ${kg(food.perYear)} a game year`}</dd>
        <dt>Food left</dt>
        <dd>
          {left(food.runsOutAt, now, 'no one eating')}
          {food.runsOutAt !== null && food.runsOutAt > now && (
            <>
              {' '}
              <Timer
                label="Food runs out"
                endsAt={food.runsOutAt}
                asOf={now}
                receivedAt={loaded.receivedAt}
              />
            </>
          )}
        </dd>
        <dt>Asleep in cryostasis</dt>
        <dd>{`${formatNumber(passengers.cryo)} passengers, ${kg(passengers.nt7PerMonth)} of NT-7 a game month`}</dd>
        <dt>Cryo NT-7 left</dt>
        <dd>
          {left(passengers.nt7RunsOutAt, now, 'no one asleep')}
          {passengers.nt7RunsOutAt !== null && passengers.nt7RunsOutAt > now && (
            <>
              {' '}
              <Timer
                label="Cryo NT-7 runs out"
                endsAt={passengers.nt7RunsOutAt}
                asOf={now}
                receivedAt={loaded.receivedAt}
              />
            </>
          )}
        </dd>
      </dl>
    </Panel>
  );
}

function Stores({ part }: { part: ManifestPart }) {
  const s = part.stores;
  return (
    <Panel title="Ship stores">
      <dl className={styles.facts}>
        <dt>Food</dt>
        <dd>{kg(s.food)}</dd>
        <dt>Water</dt>
        <dd>{kg(s.water)}</dd>
        <dt>Oxygen</dt>
        <dd>{kg(s.oxygen)}</dd>
        <dt>Nitrogen</dt>
        <dd>{kg(s.nitrogen)}</dd>
        <dt>Medpacs</dt>
        <dd>{formatNumber(s.medpacs)}</dd>
        <dt>A.R.I. Credits</dt>
        <dd>{formatNumber(Math.round(s.credits * 100) / 100)}</dd>
      </dl>
    </Panel>
  );
}

function Passengers({ galaxyId, part }: { galaxyId: string; part: ManifestPart }) {
  const { run, busy, error } = useSystemCommand(galaxyId);
  const [wake, setWake] = useState<number | null>(50);
  const [back, setBack] = useState<number | null>(50);
  const [order, setOrder] = useState<number | null>(part.passengers.wakeOrder);
  const p = part.passengers;
  return (
    <Panel title="Crew and passengers">
      <p className={styles.lead}>
        {`${formatNumber(part.starting.crew)} crew set out, with ${formatNumber(part.starting.passengers)} passengers. Woken passengers eat; asleep, they cost NT-7.`}
      </p>
      <Checkbox
        label="Rationing"
        hint="Stretches the food, at a cost in favor and output."
        checked={part.food.rationing}
        disabled={busy}
        onChange={(on) => void run({ type: 'set-rationing', on })}
      />
      <div className={styles.row}>
        <NumberField
          label="Passengers to wake"
          hint={`${formatNumber(p.cryo)} asleep`}
          min={1}
          max={Math.max(1, p.cryo)}
          value={wake}
          onChange={setWake}
          disabled={busy}
        />
        <Button
          variant="ghost"
          disabled={busy || wake === null || p.cryo === 0}
          onClick={() => void run({ type: 'wake-passengers', count: wake ?? 1 })}
        >
          Wake passengers
        </Button>
      </div>
      <div className={styles.row}>
        <NumberField
          label="Passengers to return to cryo"
          hint={`${formatNumber(p.awake)} woken`}
          min={1}
          max={Math.max(1, p.awake)}
          value={back}
          onChange={setBack}
          disabled={busy}
        />
        <Button
          variant="ghost"
          disabled={busy || back === null || p.awake === 0}
          onClick={() => void run({ type: 'return-to-cryo', count: back ?? 1 })}
        >
          Return to cryo
        </Button>
      </div>
      <div className={styles.row}>
        <NumberField
          label="Wake order (a game month)"
          hint={
            p.wakeOrder === 0
              ? 'No standing order. It never wakes anyone food can’t cover.'
              : `Now ${formatNumber(p.wakeOrder)} a game month. It never wakes anyone food can’t cover.`
          }
          min={0}
          max={100_000}
          value={order}
          onChange={setOrder}
          disabled={busy}
        />
        <Button
          variant="ghost"
          disabled={busy || order === null}
          onClick={() => void run({ type: 'set-wake-order', perMonth: order ?? 0 })}
        >
          Set the wake order
        </Button>
      </div>
      {error !== undefined && (
        <p role="alert" className={styles.error}>
          {error}
        </p>
      )}
    </Panel>
  );
}

function Starting({ part }: { part: ManifestPart }) {
  const s = part.starting;
  return (
    <Panel title="As the vessel arrived">
      <dl className={styles.facts}>
        <dt>Food</dt>
        <dd>{kg(s.food)}</dd>
        <dt>NT-7, NT-8, NT-9</dt>
        <dd>{`${kg(s.nt7)}, ${kg(s.nt8)}, ${kg(s.nt9)}`}</dd>
        <dt>Medpacs</dt>
        <dd>{formatNumber(s.medpacs)}</dd>
        <dt>Cargo</dt>
        <dd>
          {s.cargo.length === 0 ? 'None' : s.cargo.map((c) => `${kg(c.kg)} ${c.name}`).join(', ')}
        </dd>
        <dt>Value</dt>
        <dd>{`${formatNumber(Math.round(s.value * 100) / 100)} A.R.I. Credits`}</dd>
      </dl>
    </Panel>
  );
}
