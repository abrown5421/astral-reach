// The Departments panel (AR-0108; 0045 crew stations, 0055, 0097): in the Vessel stage the
// departments are how the Commander acts. Every unlocked department shows its head (their trait in
// plain words, or the Deputy and the three candidates to choose from), crew, level, task slots, its
// running tasks with timers and its queue, and lets the Commander start, queue, reorder, remove and
// cancel tasks and raise its level. Every duration factor shows on hover or focus. Crew transfers
// sit at the top, with their arrival timers. Everything comes from the departments view part; every
// change is a command (architecture rule 3).
import {
  DEPARTMENT_NAMES,
  DepartmentsPartSchema,
  type DepartmentId,
  type DepartmentView,
  type DepartmentsPart,
  type DurationBreakdown,
  type HeadTraitView,
  type TaskView,
} from '@astral-reach/sim';
import { useId, useState, type FormEvent } from 'react';
import { ApiErrorState } from '../app/ErrorView';
import { asApiError } from '../auth/form-errors';
import { useSendCommandMutation, type CommandInput, type LoadedView } from '../galaxy/view-api';
import type { AttentionItem, PanelContext, PanelOverview } from '../hud/panels';
import { Button, ConfirmDialog, Dialog, LoadingState, NumberField, Panel, Select } from '../ui';
import { formatGameDuration, formatNumber, Timer } from '../widgets';
import { useLongTextQuery } from './texts-api';
import styles from './DepartmentsPanel.module.css';

/** The task kind with its own control (the level-up section), not the task list. */
const RAISE_LEVEL_TASK = 'raise-department-level';
/**
 * Task kinds this panel doesn't start: raising a level has its own button, and surveys and scans
 * are aimed at a body, so they start from the system map and the scan map (AR-0143, AR-0144).
 */
const STARTED_ELSEWHERE: ReadonlySet<string> = new Set([
  RAISE_LEVEL_TASK,
  'orbital-scan',
  'detailed-survey',
  'ground-survey',
  'place-scan',
  'core-sample',
]);

function departmentsPart(loaded: LoadedView): DepartmentsPart | null {
  const parsed = DepartmentsPartSchema.safeParse(loaded.view.parts['departments']);
  return parsed.success ? parsed.data : null;
}

const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

/** The Departments panel at the Overview: tasks under way, crew, and any head to choose. */
export function departmentsOverview({ loaded }: PanelContext): PanelOverview {
  const part = departmentsPart(loaded);
  if (part === null) return { headline: "The vessel's departments and their tasks." };
  const open = part.departments.filter((d) => d.unlocked);
  const running = open.reduce((n, d) => n + d.running.filter((t) => t.role === 'lead').length, 0);
  const queued = open.reduce((n, d) => n + d.queue.length, 0);
  const attention: AttentionItem[] = open
    .filter((d) => d.head === null)
    .map((d) => ({
      id: `head-vacancy-${d.id}`,
      tone: 'warning',
      text: `${d.name} has no head: a Deputy runs it until you choose one of ${d.candidates.length} candidates.`,
    }));
  return {
    headline: `${plural(running, 'task')} running, ${queued} queued · ${part.crewTotal} crew`,
    attention,
  };
}

/** Sends a command and keeps its refusal to show next to the control that sent it. */
function useDepartmentCommand(galaxyId: string) {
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

export function DepartmentsPanel({ galaxyId, loaded }: PanelContext) {
  const part = departmentsPart(loaded);
  if (part === null) {
    return (
      <Panel title="Departments">
        <p>No departments to show.</p>
      </Panel>
    );
  }
  const open = part.departments.filter((d) => d.unlocked);
  const closed = part.departments.filter((d) => !d.unlocked);
  return (
    <div className={styles.stack}>
      <CrewPanel galaxyId={galaxyId} loaded={loaded} part={part} />
      {open.map((department) => (
        <DepartmentCard
          key={department.id}
          galaxyId={galaxyId}
          loaded={loaded}
          department={department}
        />
      ))}
      {closed.length > 0 && (
        <Panel title="Not open yet">
          <p>
            {closed.map((d) => d.name).join(', ')}: they open as your civilization grows (Farming
            and Logistics at founding).
          </p>
        </Panel>
      )}
    </div>
  );
}

/** The vessel's crew: where they are, transfers in progress, and a transfer form. */
function CrewPanel({
  galaxyId,
  loaded,
  part,
}: {
  readonly galaxyId: string;
  readonly loaded: LoadedView;
  readonly part: DepartmentsPart;
}) {
  const open = part.departments.filter((d) => d.unlocked);
  const options = open.map((d) => ({ value: d.id, label: `${d.name} (${d.crew} crew)` }));
  const [from, setFrom] = useState(open[0]?.id ?? '');
  const [to, setTo] = useState(open[1]?.id ?? '');
  const [count, setCount] = useState<number | null>(1);
  const { run, busy, error } = useDepartmentCommand(galaxyId);
  const nameOf = (id: string) => part.departments.find((d) => d.id === id)?.name ?? id;

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (count === null) return;
    await run({ type: 'transfer-crew', from, to, count });
  }

  return (
    <Panel title="Crew">
      <dl className={styles.facts}>
        <dt>In departments</dt>
        <dd>{part.crewTotal}</dd>
        <dt>In transfer</dt>
        <dd>{part.crewInTransfer}</dd>
      </dl>
      {part.transfers.length > 0 && (
        <ul className={styles.list} aria-label="Crew transfers">
          {part.transfers.map((t) => {
            const label = `${plural(t.count, 'crew member', 'crew')}, ${nameOf(t.from)} to ${nameOf(t.to)}`;
            return (
              <li key={`${t.from}-${t.to}-${t.arrivesAt}`} className={styles.row}>
                <span>{label}</span>
                <Timer
                  label={label}
                  endsAt={t.arrivesAt}
                  asOf={loaded.view.computedAt}
                  receivedAt={loaded.receivedAt}
                />
              </li>
            );
          })}
        </ul>
      )}
      <form className={styles.form} onSubmit={(e) => void submit(e)} noValidate>
        <Select label="From" value={from} onChange={setFrom} options={options} />
        <Select label="To" value={to} onChange={setTo} options={options} />
        <NumberField label="Crew" value={count} onChange={setCount} min={1} max={1000} />
        {/* The command's answer plays its own cue (AR-0397). */}
        <Button type="submit" busy={busy} cue={null} disabled={count === null}>
          Transfer
        </Button>
      </form>
      <p className={styles.hint}>
        Crew in transfer count for neither department until they arrive.
      </p>
      {error !== undefined && (
        <p role="alert" className={styles.error}>
          {error}
        </p>
      )}
    </Panel>
  );
}

/** A trait in plain words: "Daring: better results, but more mishaps". */
function traitText(trait: HeadTraitView): string {
  return `${trait.name}: ${trait.benefit.text}, but ${trait.drawback.text}`;
}

function DepartmentCard({
  galaxyId,
  loaded,
  department: d,
}: {
  readonly galaxyId: string;
  readonly loaded: LoadedView;
  readonly department: DepartmentView;
}) {
  const command = useDepartmentCommand(galaxyId);
  const [bio, setBio] = useState<{ id: string; title: string } | null>(null);
  const [cancelling, setCancelling] = useState<TaskView | null>(null);
  const run = (input: CommandInput) => void command.run(input);
  const free = d.slots - d.running.length;
  return (
    <Panel title={d.name} actions={<span className={styles.level}>Level {d.level}</span>}>
      <dl className={styles.facts}>
        <dt>Head</dt>
        <dd>
          {d.head === null ? (
            'A Deputy (no benefit, no drawback)'
          ) : (
            <>
              {traitText(d.head.trait)}. Age {d.head.age}.{' '}
              <Button
                variant="ghost"
                cue={null}
                onClick={() => setBio({ id: d.head?.id ?? '', title: `Head of ${d.name}` })}
              >
                Read bio
              </Button>
            </>
          )}
        </dd>
        <dt>Crew</dt>
        <dd>{d.crew}</dd>
        <dt>Task slots</dt>
        <dd>
          {d.running.length} of {d.slots} in use
        </dd>
      </dl>

      {d.head === null && d.candidates.length > 0 && (
        <section aria-label={`Candidates for head of ${d.name}`} className={styles.section}>
          <h3 className={styles.subhead}>Choose a new head</h3>
          <ul className={styles.list}>
            {d.candidates.map((c) => (
              <li key={c.id} className={styles.row}>
                <span>
                  {traitText(c.trait)}. Age {c.age}.
                </span>
                <span className={styles.actions}>
                  <Button
                    variant="ghost"
                    cue={null}
                    onClick={() => setBio({ id: c.id, title: `Candidate for head of ${d.name}` })}
                  >
                    Read bio
                  </Button>
                  <Button
                    cue={null}
                    busy={command.busy}
                    aria-label={`Choose the ${c.trait.name} candidate as head of ${d.name}`}
                    onClick={() =>
                      run({ type: 'choose-head', department: d.id, candidateId: c.id })
                    }
                  >
                    Choose
                  </Button>
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section aria-label={`${d.name} tasks`} className={styles.section}>
        <h3 className={styles.subhead}>Running</h3>
        {d.running.length === 0 ? (
          <p className={styles.quiet}>Nothing running.</p>
        ) : (
          <ul className={styles.list}>
            {d.running.map((t) => (
              <li key={t.id} className={styles.row}>
                <span>
                  {t.name}
                  {t.partner !== null && (
                    <span className={styles.quiet}>
                      {' '}
                      ({t.role === 'lead' ? 'with' : 'supporting'} {departmentName(t.partner)})
                    </span>
                  )}
                </span>
                <Timer
                  label={`${t.name} in ${d.name}`}
                  endsAt={t.endsAt}
                  asOf={loaded.view.computedAt}
                  receivedAt={loaded.receivedAt}
                />
                <DurationFactors task={t} breakdown={t.breakdown} />
                {t.role === 'lead' && (
                  <Button variant="ghost" cue={null} onClick={() => setCancelling(t)}>
                    Cancel
                  </Button>
                )}
              </li>
            ))}
          </ul>
        )}

        <h3 className={styles.subhead}>
          Queue ({d.queue.length} of {d.queueLength})
        </h3>
        {d.queue.length === 0 ? (
          <p className={styles.quiet}>Nothing waiting.</p>
        ) : (
          <ol className={styles.list}>
            {d.queue.map((t, i) => {
              const ids = d.queue.map((q) => q.id);
              const moved = (to: number) => {
                const order = ids.filter((id) => id !== t.id);
                order.splice(to, 0, t.id);
                return order;
              };
              return (
                <li key={t.id} className={styles.row}>
                  <span>{t.name}</span>
                  <span className={styles.actions}>
                    <Button
                      variant="ghost"
                      cue={null}
                      disabled={i === 0}
                      aria-label={`Move ${t.name} up`}
                      onClick={() =>
                        run({ type: 'reorder-queue', department: d.id, taskIds: moved(i - 1) })
                      }
                    >
                      Up
                    </Button>
                    <Button
                      variant="ghost"
                      cue={null}
                      disabled={i === d.queue.length - 1}
                      aria-label={`Move ${t.name} down`}
                      onClick={() =>
                        run({ type: 'reorder-queue', department: d.id, taskIds: moved(i + 1) })
                      }
                    >
                      Down
                    </Button>
                    <Button
                      variant="ghost"
                      cue={null}
                      aria-label={`Remove ${t.name} from the queue`}
                      onClick={() => run({ type: 'remove-queued-task', taskId: t.id })}
                    >
                      Remove
                    </Button>
                  </span>
                </li>
              );
            })}
          </ol>
        )}
        <StartTask department={d} free={free} onStart={run} busy={command.busy} />
      </section>

      <LevelUp department={d} onRaise={run} busy={command.busy} />

      {command.error !== undefined && (
        <p role="alert" className={styles.error}>
          {command.error}
        </p>
      )}

      <ConfirmDialog
        open={cancelling !== null}
        title={cancelling === null ? '' : `Cancel ${cancelling.name}?`}
        confirmLabel="Cancel task"
        cancelLabel="Keep it running"
        danger
        busy={command.busy}
        onCancel={() => setCancelling(null)}
        onConfirm={() => {
          if (cancelling === null) return;
          void command.run({ type: 'cancel-task', taskId: cancelling.id });
          setCancelling(null);
        }}
      >
        <p>Its inputs come back in full. The time it has already run is lost.</p>
      </ConfirmDialog>
      {bio !== null && (
        <BioDialog
          galaxyId={galaxyId}
          headId={bio.id}
          title={bio.title}
          onClose={() => setBio(null)}
        />
      )}
    </Panel>
  );
}

const departmentName = (id: string) =>
  Object.hasOwn(DEPARTMENT_NAMES, id) ? DEPARTMENT_NAMES[id as DepartmentId] : id;

/** Start (or queue) one of the department's task kinds. */
function StartTask({
  department: d,
  free,
  onStart,
  busy,
}: {
  readonly department: DepartmentView;
  readonly free: number;
  readonly onStart: (command: CommandInput) => void;
  readonly busy: boolean;
}) {
  const kinds = d.taskKinds.filter((k) => !STARTED_ELSEWHERE.has(k.id));
  const [kind, setKind] = useState(kinds[0]?.id ?? '');
  if (kinds.length === 0) return null;
  const full = free <= 0 && d.queue.length >= d.queueLength;
  const willQueue = free <= 0 || d.queue.length > 0;
  return (
    <form
      className={styles.form}
      onSubmit={(event) => {
        event.preventDefault();
        onStart({ type: 'start-task', kind });
      }}
      noValidate
    >
      <Select
        label={`New ${d.name} task`}
        value={kind}
        onChange={setKind}
        options={kinds.map((k) => ({
          value: k.id,
          label: k.support === null ? k.name : `${k.name} (with ${departmentName(k.support)})`,
        }))}
      />
      <Button type="submit" busy={busy} cue={null} disabled={full}>
        {willQueue ? 'Queue' : 'Start'}
      </Button>
      {full && <p className={styles.hint}>The queue is full.</p>}
    </form>
  );
}

/** Raising the department's level: what it takes, and what's missing. */
function LevelUp({
  department: d,
  onRaise,
  busy,
}: {
  readonly department: DepartmentView;
  readonly onRaise: (command: CommandInput) => void;
  readonly busy: boolean;
}) {
  const next = d.nextLevel;
  return (
    <section aria-label={`${d.name} level`} className={styles.section}>
      <h3 className={styles.subhead}>Level</h3>
      {next === null ? (
        <p>Level {d.level}: the highest level.</p>
      ) : (
        <>
          <p>
            Level {d.level} of 5 (your milestones allow up to level {d.levelCap}). Quality ×
            {formatNumber(d.quality)}. Raising it to level {next.level} is an Engineering task of
            about {formatGameDuration(next.baseDuration)} before its factors, and{' '}
            {next.inputs.length === 0
              ? 'takes no materials'
              : `takes ${next.inputs.map((i) => `${formatNumber(i.amount)} ${i.id}`).join(', ')}`}
            .
          </p>
          {next.blocked !== null && <p className={styles.blocked}>Not yet: {next.blocked}</p>}
          <Button
            cue={null}
            busy={busy}
            disabled={next.blocked !== null}
            onClick={() => onRaise({ type: 'raise-department-level', department: d.id })}
          >
            Raise to level {next.level}
          </Button>
        </>
      )}
    </section>
  );
}

const FACTORS: readonly { key: keyof DurationBreakdown; name: string }[] = [
  { key: 'crew', name: 'Crew' },
  { key: 'head', name: 'Head' },
  { key: 'level', name: 'Level' },
  { key: 'morale', name: 'Morale' },
];

/** Every factor of a task's duration, shown on hover or keyboard focus (0055 46f). */
function DurationFactors({
  task,
  breakdown,
}: {
  readonly task: TaskView;
  readonly breakdown: DurationBreakdown;
}) {
  const id = useId();
  return (
    <span className={styles.factors}>
      <button
        type="button"
        className={styles.factorsButton}
        aria-label={`Factors of ${task.name}`}
        aria-describedby={id}
      >
        Factors
      </button>
      <span role="tooltip" id={id} className={styles.tooltip}>
        <span>Base time: {formatGameDuration(breakdown.base)}</span>
        {FACTORS.map((f) => (
          <span key={f.key}>
            {f.name}: ×{breakdown[f.key].toFixed(2)}
          </span>
        ))}
        <span>Duration: {formatGameDuration(breakdown.duration)}</span>
      </span>
    </span>
  );
}

/** A head's or candidate's bio (the `head-bio` text). */
function BioDialog({
  galaxyId,
  headId,
  title,
  onClose,
}: {
  readonly galaxyId: string;
  readonly headId: string;
  readonly title: string;
  readonly onClose: () => void;
}) {
  const { data, error, isLoading, refetch } = useLongTextQuery({
    galaxyId,
    slot: `head-bio:${headId}`,
  });
  return (
    <Dialog open title={title} onClose={onClose}>
      {isLoading ? (
        <LoadingState label="Loading the bio…" />
      ) : data === undefined ? (
        <ApiErrorState error={error} onRetry={() => void refetch()} />
      ) : (
        data.text.split('\n\n').map((paragraph) => <p key={paragraph}>{paragraph}</p>)
      )}
    </Dialog>
  );
}
