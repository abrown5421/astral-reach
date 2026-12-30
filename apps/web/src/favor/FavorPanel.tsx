// The Favor panel (AR-0130; 0079 63h, 0082, 0099): who your people are, how they feel and why, and
// what to do when trouble comes. Each internal faction shows its influence, favor and tier, where
// fading takes it, the trouble it causes, and what it wants and objects to; A.R.I., Enclaves and
// NPC factions follow; the favor log explains every recent change. A collapse stage shows as a
// banner, a Collapse Crisis with its countdown and the Final Warning, and the recovery actions
// with their effects after the caps. Retire Command closes the panel's choices. Every number comes
// from the `favor` view part; every change is a command (architecture rule 3).
import {
  CivilizationsPartSchema,
  FavorPartSchema,
  GalaxyInfoPartSchema,
  gameDateAt,
  internalFactionType,
  RETIRE_CONFIRMATION,
  type CivilizationsPart,
  type FavorPart,
  type FavorTrend,
} from '@astral-reach/sim';
import { useState } from 'react';
import { PATHS } from '../app/paths';
import { asApiError } from '../auth/form-errors';
import { useSendCommandMutation, type CommandInput, type LoadedView } from '../galaxy/view-api';
import type { AttentionItem, PanelContext, PanelOverview } from '../hud/panels';
import { Button, ButtonLink, ConfirmDialog, Notice, Panel, Table, TextField } from '../ui';
import { formatGameDate, formatNumber, Timer } from '../widgets';
import { favorHolderName, favorTierName } from './names';
import { FACTION_STANCES, favorReasonText, SEVERE_WORDS, TROUBLE_WORDS } from './wants';
import styles from './FavorPanel.module.css';

type Holder = FavorPart['holders'][number];
type Recovery = FavorPart['recovery'][number];

export function favorPart(loaded: LoadedView): FavorPart | null {
  const parsed = FavorPartSchema.safeParse(loaded.view.parts['favor']);
  return parsed.success ? parsed.data : null;
}

function civilizationsPart(loaded: LoadedView): CivilizationsPart | null {
  const parsed = CivilizationsPartSchema.safeParse(loaded.view.parts['civilizations']);
  return parsed.success ? parsed.data : null;
}

const capital = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);
const signed = (n: number) => `${n > 0 ? '+' : n < 0 ? '−' : ''}${formatNumber(Math.abs(n))}`;
const percent = (fraction: number) => `${Math.round(fraction * 100)}%`;

/** "Friendly (62.5)". */
const favorText = (value: number, tier: string) =>
  `${favorTierName(tier)} (${formatNumber(value)})`;

const TREND_WORDS: Readonly<Record<FavorTrend, string>> = {
  rising: 'Rising',
  falling: 'Falling',
  steady: 'Steady',
};

/** "Rising toward 50" or "Steady". */
export function trendText(holder: Pick<Holder, 'trend' | 'restPoint'>): string {
  if (holder.trend === 'steady' || holder.restPoint === null) return TREND_WORDS.steady;
  return `${TREND_WORDS[holder.trend]} toward ${formatNumber(holder.restPoint)}`;
}

/** "10% slower tasks; risks mutiny", or "None". */
export function troubleText(holder: Pick<Holder, 'trouble'>): string {
  const { trouble } = holder;
  if (trouble === null) return 'None';
  const effect = `${percent(trouble.strength)} ${TROUBLE_WORDS[trouble.area]}`;
  return trouble.severe === null ? effect : `${effect}; risks ${SEVERE_WORDS[trouble.severe]}`;
}

/** The Favor panel at the Overview: combined favor, the collapse stage, factions in trouble. */
export function favorOverview({ loaded }: PanelContext): PanelOverview {
  const part = favorPart(loaded);
  const ended = civilizationsPart(loaded)?.ended ?? null;
  if (ended !== null) {
    return {
      headline: ended.fate === 'retired' ? 'You retired from command.' : 'Your rule is over.',
      attention: [
        {
          id: 'ended',
          tone: ended.fate === 'retired' ? 'info' : 'danger',
          text: 'Begin a new expedition to play again.',
        },
      ],
    };
  }
  if (part === null || part.combined === null) return { headline: 'Your people’s favor.' };
  const attention: AttentionItem[] = [];
  const stage = part.collapse?.stage;
  if (stage === 'unrest') {
    attention.push({ id: 'collapse', tone: 'warning', text: 'Unrest: output is lower.' });
  } else if (stage === 'rebellion') {
    attention.push({ id: 'collapse', tone: 'danger', text: 'Rebellion: rebels are rising.' });
  } else if (stage === 'crisis') {
    attention.push({
      id: 'collapse',
      tone: 'danger',
      text: 'Collapse Crisis: take a recovery action before it ends.',
    });
  }
  for (const holder of part.holders) {
    if (holder.trouble === null) continue;
    attention.push({
      id: `trouble-${holder.holderId}`,
      tone: 'warning',
      text: `${capital(favorHolderName(holder.holderId))}: ${troubleText(holder)}.`,
    });
  }
  return {
    headline: `Your people: ${favorText(part.combined.value, part.combined.tier)}`,
    ...(attention.length > 0 ? { attention } : {}),
  };
}

/** Sends a command and keeps its refusal to show by the panel's controls. */
function useFavorCommand(galaxyId: string) {
  const [send, { isLoading }] = useSendCommandMutation();
  const [error, setError] = useState<string | undefined>();
  async function run(command: CommandInput): Promise<boolean> {
    const result = await send({ galaxyId, command });
    if ('error' in result) {
      setError(asApiError(result.error).message);
      return false;
    }
    setError(undefined);
    return true;
  }
  return { run, busy: isLoading, error };
}

type FavorCommand = ReturnType<typeof useFavorCommand>;

export function FavorPanel({ galaxyId, loaded }: PanelContext) {
  const part = favorPart(loaded);
  const civilizations = civilizationsPart(loaded);
  const command = useFavorCommand(galaxyId);
  if (civilizations?.ended != null) return <Ended ended={civilizations.ended} />;
  if (part === null || part.combined === null) {
    return (
      <Panel title="Favor">
        <p>Your people have no factions yet.</p>
      </Panel>
    );
  }
  const people = part.holders.filter((h) => h.kind === 'internal-faction');
  const others = part.holders.filter((h) => h.kind !== 'internal-faction');
  return (
    <div className={styles.stack}>
      <CollapseBanner part={part} loaded={loaded} />
      {command.error !== undefined && (
        <p role="alert" className={styles.error}>
          {command.error}
        </p>
      )}
      {part.recovery.length > 0 && <RecoveryActions part={part} command={command} />}
      <Panel title="Your people">
        <dl className={styles.facts}>
          <dt>Combined favor</dt>
          <dd>{favorText(part.combined.value, part.combined.tier)}</dd>
        </dl>
        <p className={styles.note}>
          Your people’s favor is the average of the factions’ favor, weighted by influence. It fades
          toward each faction’s rest point over time. Prosperity raises every faction a little.
        </p>
        <Table
          caption="Internal factions"
          rowKey={(h) => h.holderId}
          rows={people}
          columns={[
            {
              key: 'faction',
              header: 'Faction',
              cell: (h) => capital(favorHolderName(h.holderId, h.kind)),
            },
            {
              key: 'influence',
              header: 'Influence',
              numeric: true,
              cell: (h) => (h.influence === null ? '—' : `${formatNumber(h.influence)}%`),
            },
            { key: 'favor', header: 'Favor', cell: (h) => favorText(h.value, h.tier) },
            { key: 'trend', header: 'Trend', cell: trendText },
            { key: 'trouble', header: 'Trouble', cell: troubleText },
            {
              key: 'wants',
              header: 'Wants',
              cell: (h) => stanceOf(h.holderId)?.wants ?? '—',
            },
            {
              key: 'objects',
              header: 'Objects to',
              cell: (h) => stanceOf(h.holderId)?.objectsTo ?? '—',
            },
          ]}
        />
      </Panel>
      {part.underground !== null && (
        <Underground underground={part.underground} command={command} />
      )}
      <Panel title="Others">
        <Table
          caption="A.R.I., Enclaves and other factions"
          empty="No one else knows you yet."
          rowKey={(h) => h.holderId}
          rows={others}
          columns={[
            {
              key: 'holder',
              header: 'Who',
              cell: (h) => capital(favorHolderName(h.holderId, h.kind)),
            },
            { key: 'favor', header: 'Favor', cell: (h) => favorText(h.value, h.tier) },
            { key: 'trend', header: 'Trend', cell: trendText },
          ]}
        />
      </Panel>
      <FavorLog part={part} loaded={loaded} />
      <RetireCommand inCrisis={part.collapse?.crisis !== undefined} command={command} />
    </div>
  );
}

const stanceOf = (holderId: string) => {
  const type = internalFactionType(holderId);
  return type === null ? undefined : FACTION_STANCES[type];
};

function Ended({ ended }: { readonly ended: NonNullable<CivilizationsPart['ended']> }) {
  const retired = ended.fate === 'retired';
  return (
    <Panel title={retired ? 'You retired from command' : 'Your rule is over'}>
      <p>
        {retired
          ? 'Your civilization lives on as an Heir State: your legacy in this galaxy. Your Chronicle keeps its story.'
          : 'Your people overthrew you. Your civilization lives on as a Successor State, and your Chronicle keeps its story.'}
      </p>
      <p>Begin a new expedition to play again. Nothing carries over: every start is fair.</p>
      <ButtonLink to={PATHS.beginExpedition} variant="primary">
        Begin a new expedition
      </ButtonLink>
    </Panel>
  );
}

function CollapseBanner({
  part,
  loaded,
}: {
  readonly part: FavorPart;
  readonly loaded: LoadedView;
}) {
  const collapse = part.collapse;
  if (collapse === null) return null;
  if (collapse.stage === 'unrest') {
    return (
      <Notice tone="warning" title="Unrest">
        Your people’s combined favor is Unfriendly, and output is lower. Win back the factions in
        trouble to end it; if it falls to Hostile, Rebellion begins.
      </Notice>
    );
  }
  if (collapse.stage === 'rebellion') {
    return (
      <Notice tone="danger" title="Rebellion">
        Your people’s combined favor is Hostile. Rebels are rising, farthest holdings first. If it
        falls to Hated, a Collapse Crisis opens. Use the recovery actions below.
      </Notice>
    );
  }
  const crisis = collapse.crisis;
  if (crisis === undefined) return null;
  const now = loaded.view.computedAt;
  const final = now >= crisis.finalWarningAt;
  return (
    <Notice tone="danger" title={final ? 'Final Warning' : 'Collapse Crisis'}>
      <p className={styles.bannerText}>
        {final
          ? 'This is the last day of the Collapse Crisis. If your people still hate you when it ends, your game is over. It can’t end sooner than 1 real day after you’ve seen this warning.'
          : 'Your people’s combined favor is Hated. Rebels hold the home world. Lift your people out of Hated before the Crisis ends, or your game is over.'}
      </p>
      <dl className={styles.facts}>
        {!final && (
          <>
            <dt>Final Warning in</dt>
            <dd>
              <Timer
                label="Final Warning"
                endsAt={crisis.finalWarningAt}
                asOf={now}
                receivedAt={loaded.receivedAt}
              />
            </dd>
          </>
        )}
        <dt>Crisis ends in</dt>
        <dd>
          <Timer
            label="Collapse Crisis"
            endsAt={crisis.endsAt}
            asOf={now}
            receivedAt={loaded.receivedAt}
          />
        </dd>
      </dl>
    </Notice>
  );
}

const ACTION_NAMES: Readonly<Record<Recovery['action'], string>> = {
  concessions: 'Concessions',
  amnesty: 'Amnesty',
  relief: 'Relief',
  abdication: 'Abdication',
};

const ACTION_TEXT: Readonly<Record<Recovery['action'], string>> = {
  concessions:
    'Autonomy for a faction, paid in output for a while rather than materials. Always affordable.',
  amnesty: 'Pardon the rebels. The Guard resents it.',
  relief: 'Hand out food, materials or currency.',
  abdication:
    'The last resort: you step down early. Every faction is raised to Unfriendly, which ends the Crisis.',
};

/** "+15 the Crew, −10 the Guard". */
function effectsText(option: Recovery): string {
  const entries = Object.entries(option.effects);
  if (entries.length === 0) return '';
  const list = entries.map(([id, delta]) => `${signed(delta)} ${favorHolderName(id)}`).join(', ');
  return option.action === 'relief' ? `${list} for each unit given` : list;
}

function RecoveryActions({
  part,
  command,
}: {
  readonly part: FavorPart;
  readonly command: FavorCommand;
}) {
  const [abdicating, setAbdicating] = useState(false);
  const send = (option: Recovery) => {
    switch (option.action) {
      case 'concessions':
        if (option.holderId !== null) {
          void command.run({ type: 'grant-concessions', holderId: option.holderId });
        }
        return;
      case 'amnesty':
        void command.run({ type: 'grant-amnesty' });
        return;
      case 'abdication':
        setAbdicating(true);
        return;
      case 'relief':
        return;
    }
  };
  return (
    <Panel title="Recovery actions">
      <ul className={styles.actions}>
        {part.recovery.map((option) => {
          const name =
            option.action === 'concessions' && option.holderId !== null
              ? `Concessions to ${favorHolderName(option.holderId)}`
              : ACTION_NAMES[option.action];
          const effects = effectsText(option);
          // Relief needs supplies picked from the stores (E15, E21); until then it's refused.
          const open = option.available && option.action !== 'relief';
          return (
            <li key={`${option.action}-${option.holderId ?? ''}`} className={styles.action}>
              <div>
                <strong>{name}</strong>
                <p className={styles.note}>{ACTION_TEXT[option.action]}</p>
                {effects !== '' && <p className={styles.effects}>{effects}</p>}
                {option.reason !== null && <p className={styles.note}>{option.reason}</p>}
              </div>
              <Button
                variant={option.action === 'abdication' ? 'danger' : 'primary'}
                disabled={!open}
                busy={command.busy}
                cue={null}
                onClick={() => send(option)}
              >
                {option.action === 'abdication' ? 'Abdicate…' : name}
              </Button>
            </li>
          );
        })}
      </ul>
      <ConfirmDialog
        open={abdicating}
        title="Abdicate?"
        confirmLabel="Abdicate"
        cancelLabel="Keep command"
        danger
        busy={command.busy}
        onCancel={() => setAbdicating(false)}
        onConfirm={() => {
          void command.run({ type: 'abdicate', confirm: true });
          setAbdicating(false);
        }}
      >
        <p>
          You step down early and a successor is chosen. Every faction is raised to Unfriendly,
          which ends the Crisis; lost holdings stay lost.
        </p>
      </ConfirmDialog>
    </Panel>
  );
}

function Underground({
  underground,
  command,
}: {
  readonly underground: NonNullable<FavorPart['underground']>;
  readonly command: FavorCommand;
}) {
  const [confirming, setConfirming] = useState<'suppress' | 'purge' | null>(null);
  const suppressed = underground.suppressedAt !== undefined;
  return (
    <Panel title="The underground">
      <p>
        Since your defection, the A.R.I. Loyalists work underground. They keep{' '}
        {percent(underground.share)} of their former weight and shrink slowly.{' '}
        {suppressed
          ? 'You suppressed them: their sabotage has stopped.'
          : 'They risk sabotage and report to A.R.I.'}{' '}
        You can win them over, suppress them, or purge them.
      </p>
      <div className={styles.buttons}>
        <Button disabled={suppressed} busy={command.busy} onClick={() => setConfirming('suppress')}>
          Suppress…
        </Button>
        <Button variant="danger" busy={command.busy} onClick={() => setConfirming('purge')}>
          Purge…
        </Button>
      </div>
      <ConfirmDialog
        open={confirming === 'suppress'}
        title="Suppress the underground?"
        confirmLabel="Suppress"
        busy={command.busy}
        onCancel={() => setConfirming(null)}
        onConfirm={() => {
          void command.run({ type: 'suppress-underground' });
          setConfirming(null);
        }}
      >
        <p>Their sabotage stops. It counts as tyrannical conduct.</p>
      </ConfirmDialog>
      <ConfirmDialog
        open={confirming === 'purge'}
        title="Purge the underground?"
        confirmLabel="Purge"
        cancelLabel="Don’t purge"
        danger
        busy={command.busy}
        onCancel={() => setConfirming(null)}
        onConfirm={() => {
          void command.run({ type: 'purge-underground', confirm: true });
          setConfirming(null);
        }}
      >
        <p>
          A purge is an Atrocity. Every internal faction loses favor, the Remembrance and the
          Colonists most; Enclaves that learn of it turn against you; A.R.I. answers with
          enforcement. It kills as many people as the Loyalists’ share, never below the protected
          floor. It ends their sabotage for good. It can’t be undone.
        </p>
      </ConfirmDialog>
    </Panel>
  );
}

function FavorLog({ part, loaded }: { readonly part: FavorPart; readonly loaded: LoadedView }) {
  const galaxy = GalaxyInfoPartSchema.safeParse(loaded.view.parts['galaxy']);
  const when = (at: number) =>
    galaxy.success ? formatGameDate(gameDateAt(galaxy.data.createdAt, at)) : '—';
  const rows = [...part.log].reverse().map((entry, i) => ({ ...entry, key: String(i) }));
  return (
    <Panel title="Favor log">
      <Table
        caption="Recent changes, newest first"
        empty="No changes yet."
        rowKey={(row) => row.key}
        rows={rows}
        columns={[
          { key: 'when', header: 'When', cell: (row) => when(row.at) },
          {
            key: 'who',
            header: 'With',
            cell: (row) => capital(favorHolderName(row.holderId)),
          },
          {
            key: 'change',
            header: 'Change',
            numeric: true,
            cell: (row) =>
              Math.abs(row.applied - row.requested) < 0.005
                ? signed(row.applied)
                : `${signed(row.applied)} (capped from ${signed(row.requested)})`,
          },
          { key: 'value', header: 'Now', numeric: true, cell: (row) => formatNumber(row.value) },
          {
            key: 'why',
            header: 'Why',
            cell: (row) =>
              row.via === undefined
                ? favorReasonText(row.reason)
                : `${favorReasonText(row.reason)}: a ripple from ${favorHolderName(row.via)}`,
          },
          {
            key: 'source',
            header: 'Kind',
            cell: (row) => (row.source === 'deliberate' ? 'Your choice' : 'Circumstance'),
          },
        ]}
      />
    </Panel>
  );
}

function RetireCommand({
  inCrisis,
  command,
}: {
  readonly inCrisis: boolean;
  readonly command: FavorCommand;
}) {
  const [open, setOpen] = useState(false);
  const [typed, setTyped] = useState('');
  const close = () => {
    setOpen(false);
    setTyped('');
  };
  return (
    <Panel title="Retire Command">
      <p>
        End your civilization by choice. It isn’t a loss: one of your factions inherits it, most
        likely the one with the most influence and favor, and it lives on as an Heir State. You can
        begin a new expedition afterwards.
      </p>
      {inCrisis && (
        <p className={styles.note}>Closed during a Collapse Crisis. Win your people back first.</p>
      )}
      <Button variant="danger" disabled={inCrisis} onClick={() => setOpen(true)}>
        Retire Command…
      </Button>
      <ConfirmDialog
        open={open}
        title="Retire Command?"
        confirmLabel="Retire"
        cancelLabel="Keep command"
        danger
        busy={command.busy}
        confirmDisabled={typed.trim() !== RETIRE_CONFIRMATION}
        onCancel={close}
        onConfirm={() => {
          if (typed.trim() !== RETIRE_CONFIRMATION) return;
          void command.run({ type: 'retire-command', confirmation: RETIRE_CONFIRMATION });
          close();
        }}
      >
        <p>This ends your civilization for good. Nothing carries over to your next expedition.</p>
        <TextField
          label={`Type ${RETIRE_CONFIRMATION} to confirm`}
          value={typed}
          onChange={setTyped}
          autoComplete="off"
        />
      </ConfirmDialog>
    </Panel>
  );
}
