// The Refinery panel (AR-0161; 0060, 0067): the refinery board. Three setting dials and a test
// batch, the batches so far with their spectrum readouts and hints, saving good settings as a
// Process, Science's analysis, and production runs of Processes and the A.R.I. Standard Protocols.
// Every number comes from the `refinery` view part; every action is a command (architecture
// rule 3). The landscape itself stays hidden: the board shows only what the batches read out.
import {
  behaviorLabel,
  NUTRILLIUM_IDS,
  RefineryPartSchema,
  type NutrilliumId,
  type RefineryPart,
} from '@astral-reach/sim';
import { useId, useState } from 'react';
import { useSelector } from 'react-redux';
import { selectFeed } from '../galaxy/feed';
import type { LoadedView } from '../galaxy/view-api';
import type { PanelContext, PanelOverview } from '../hud/panels';
import { useSystemCommand } from '../system/use-command';
import { Button, Checkbox, NumberField, Panel, Select, Table } from '../ui';
import { formatNumber } from '../widgets';
import { QueueList } from './QueueList';
import { SpectrumChart } from './SpectrumChart';
import styles from './Refinery.module.css';

type Test = RefineryPart['tests'][number];
type Process = RefineryPart['processes'][number];
type Grade = RefineryPart['ore'][number]['grade'];
type Settings = Test['settings'];

export function refineryPart(loaded: LoadedView): RefineryPart | null {
  const parsed = RefineryPartSchema.safeParse(loaded.view.parts['refinery']);
  return parsed.success ? parsed.data : null;
}

const FINE = new Intl.NumberFormat('en-US', { maximumFractionDigits: 2 });
/** Refined Nutrillium comes in small amounts, so small weights keep two decimals. */
const kg = (n: number) => `${Math.abs(n) < 10 ? FINE.format(n) : formatNumber(n)} kg`;
const minutes = (ms: number) => `${String(Math.round(ms / 60_000))} min`;

export const GRADE_NAMES: Readonly<Record<Grade, string>> = {
  residual: 'Residual',
  poor: 'Poor',
  standard: 'Standard',
  rich: 'Rich',
};

const SETTING_KEYS = ['temperature', 'fieldStrength', 'gravityGradient'] as const;

/** "T4 · F4 · G4": settings in a line. */
export function settingsText(s: Settings): string {
  return `Temperature ${String(s.temperature)}, Field Strength ${String(s.fieldStrength)}, Gravity Gradient ${String(s.gravityGradient)}`;
}

const VARIANT_NAMES: Readonly<Record<string, string>> = {
  'high-yield': 'High-yield',
  fast: 'Fast',
  clean: 'Clean',
  dirty: 'Dirty',
};

/** The Overview card: ore aboard and the Processes held. */
export function refineryOverview({ loaded }: PanelContext): PanelOverview {
  const part = refineryPart(loaded);
  if (part === null) return { headline: 'No refinery readings.' };
  const ore = part.ore.reduce((sum, o) => sum + o.kg, 0);
  const own = part.processes.filter((p) => !p.standard).length;
  return {
    headline: `${kg(ore)} of Nutrillium ore aboard; ${String(own)} ${own === 1 ? 'Process' : 'Processes'} of your own and the A.R.I. Standard Protocols.`,
  };
}

export function RefineryPanel({ galaxyId, loaded }: PanelContext) {
  const part = refineryPart(loaded);
  if (part === null) {
    return (
      <Panel title="Refinery">
        <p>No refinery readings.</p>
      </Panel>
    );
  }
  return (
    <div className={styles.stack}>
      <TestBatchForm galaxyId={galaxyId} part={part} />
      <TestHistory galaxyId={galaxyId} part={part} />
      <AnalyzeForm galaxyId={galaxyId} />
      <Production galaxyId={galaxyId} part={part} />
      <QueueList
        loaded={loaded}
        kinds={['test-batch', 'analyze-results', 'run-process']}
        title="Refinery queue"
      />
      <LatestRefining galaxyId={galaxyId} />
    </div>
  );
}

const stepOptions = (steps: number) =>
  Array.from({ length: steps }, (_, i) => ({ value: String(i + 1), label: String(i + 1) }));

const behaviorOptions = NUTRILLIUM_IDS.map((id) => ({ value: id, label: behaviorLabel(id) }));

function gradeOptions(part: RefineryPart) {
  return part.ore.map((o) => ({
    value: o.grade,
    label: `${GRADE_NAMES[o.grade]} (${kg(o.kg)} aboard)`,
  }));
}

function TestBatchForm({ galaxyId, part }: { galaxyId: string; part: RefineryPart }) {
  const { run, busy, error } = useSystemCommand(galaxyId);
  const errorId = useId();
  const [settings, setSettings] = useState<Settings>({
    temperature: 4,
    fieldStrength: 4,
    gravityGradient: 4,
  });
  const [ore, setOre] = useState<number | null>(3);
  const [grade, setGrade] = useState<Grade>('standard');
  const [target, setTarget] = useState<NutrilliumId>('nt-9');
  const names = Object.fromEntries(part.settings.map((s) => [s.id, s.name]));
  return (
    <Panel title="Refinery">
      <p className={styles.lead}>
        Set the three dials, spend a little ore and read the spectrum. Each test batch takes about{' '}
        {minutes(part.testBatchTime)} of Mining and Refining’s time.
      </p>
      <div className={styles.dials} role="group" aria-label="Refinery settings">
        {SETTING_KEYS.map((key) => (
          <Select
            key={key}
            label={names[key] ?? key}
            value={String(settings[key])}
            disabled={busy}
            onChange={(value) => setSettings({ ...settings, [key]: Number(value) })}
            options={stepOptions(part.steps)}
          />
        ))}
      </div>
      <div className={styles.row}>
        <NumberField
          label="Ore (kg)"
          hint="2 to 5 kg a test batch."
          min={2}
          max={5}
          step={0.5}
          value={ore}
          onChange={setOre}
          disabled={busy}
        />
        <Select
          label="Ore grade"
          value={grade}
          disabled={busy}
          onChange={(value) => setGrade(value as Grade)}
          options={gradeOptions(part)}
        />
        <Select
          label="Looking for"
          hint="The readout’s hints point toward it."
          value={target}
          disabled={busy}
          onChange={(value) => setTarget(value as NutrilliumId)}
          options={behaviorOptions}
        />
      </div>
      <Button
        busy={busy}
        disabled={ore === null || ore < 2 || ore > 5}
        aria-describedby={error === undefined ? undefined : errorId}
        onClick={() =>
          void run({
            type: 'start-task',
            kind: 'test-batch',
            params: { settings, ore: ore ?? 2, grade, target },
          })
        }
      >
        Run a test batch
      </Button>
      {error !== undefined && (
        <p id={errorId} role="alert" className={styles.error}>
          {error}
        </p>
      )}
    </Panel>
  );
}

function TestHistory({ galaxyId, part }: { galaxyId: string; part: RefineryPart }) {
  const { run, busy, error } = useSystemCommand(galaxyId);
  return (
    <Panel title="Test batches">
      <Table<Test>
        caption="Test batches, newest first"
        rowKey={(t) => `${String(t.at)}-${settingsText(t.settings)}`}
        rows={part.tests}
        empty="No test batches yet. Set the dials and run one."
        columns={[
          { key: 'settings', header: 'Settings', cell: (t) => settingsText(t.settings) },
          { key: 'target', header: 'Looking for', cell: (t) => behaviorLabel(t.target) },
          {
            key: 'spectrum',
            header: 'Spectrum',
            cell: (t) =>
              t.incident ? (
                'The batch flared and was lost.'
              ) : (
                <SpectrumChart spectrum={t.spectrum} highlight={t.target} />
              ),
          },
          {
            key: 'hints',
            header: 'Hints',
            cell: (t) => (t.hints.length === 0 ? 'None at this level' : t.hints.join(' ')),
          },
          {
            key: 'save',
            header: 'Process',
            cell: (t) => (
              <Button
                variant="ghost"
                disabled={busy}
                onClick={() =>
                  void run({ type: 'save-process', settings: t.settings, behavior: t.target })
                }
              >
                {`Save as ${behaviorLabel(t.target)} Process`}
              </Button>
            ),
          },
        ]}
      />
      {error !== undefined && (
        <p role="alert" className={styles.error}>
          {error}
        </p>
      )}
    </Panel>
  );
}

function AnalyzeForm({ galaxyId }: { galaxyId: string }) {
  const { run, busy, error } = useSystemCommand(galaxyId);
  const [target, setTarget] = useState<NutrilliumId>('nt-9');
  return (
    <Panel title="Analyze results">
      <p className={styles.lead}>
        Science studies your test batches and marks out where a peak lies. It narrows the search; it
        never finds the peak for you.
      </p>
      <div className={styles.row}>
        <Select
          label="Behavior to analyze"
          value={target}
          disabled={busy}
          onChange={(value) => setTarget(value as NutrilliumId)}
          options={behaviorOptions}
        />
        <Button
          busy={busy}
          onClick={() =>
            void run({ type: 'start-task', kind: 'analyze-results', params: { target } })
          }
        >
          Analyze results (Science)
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

function Production({ galaxyId, part }: { galaxyId: string; part: RefineryPart }) {
  const { run, busy, error } = useSystemCommand(galaxyId);
  const [process, setProcess] = useState(part.processes[0]?.id ?? '');
  const [ore, setOre] = useState<number | null>(Math.min(40, part.batchLimit));
  const [grade, setGrade] = useState<Grade>('standard');
  const [repeat, setRepeat] = useState(false);
  return (
    <Panel title="Processes">
      <Table<Process>
        caption="Processes"
        rowKey={(p) => p.id}
        rows={part.processes}
        columns={[
          { key: 'name', header: 'Process', cell: (p) => p.name },
          {
            key: 'kind',
            header: 'Kind',
            cell: (p) =>
              p.standard
                ? 'A.R.I. Standard Protocol'
                : p.variant === null
                  ? 'Rough'
                  : (VARIANT_NAMES[p.variant] ?? p.variant),
          },
          {
            key: 'settings',
            header: 'Settings',
            cell: (p) => (p.settings === null ? 'A.R.I.’s own' : settingsText(p.settings)),
          },
          {
            key: 'ore',
            header: 'Standard ore per kg',
            numeric: true,
            cell: (p) => kg(p.orePerKg),
          },
        ]}
      />
      <div className={styles.row}>
        <Select
          label="Process to run"
          value={process}
          disabled={busy}
          onChange={setProcess}
          options={part.processes.map((p) => ({ value: p.id, label: p.name }))}
        />
        <NumberField
          label="Ore for the run (kg)"
          hint={`At most ${kg(part.batchLimit)} a run.`}
          min={1}
          max={part.batchLimit}
          value={ore}
          onChange={setOre}
          disabled={busy}
        />
        <Select
          label="Grade for the run"
          value={grade}
          disabled={busy}
          onChange={(value) => setGrade(value as Grade)}
          options={gradeOptions(part)}
        />
      </div>
      <Checkbox
        label="Standing order"
        hint="Queue the next run as each ends, until the ore runs short."
        checked={repeat}
        onChange={setRepeat}
        disabled={busy}
      />
      <Button
        busy={busy}
        disabled={ore === null || ore <= 0 || ore > part.batchLimit || process === ''}
        onClick={() =>
          void run({
            type: 'start-task',
            kind: 'run-process',
            params: { process, ore: ore ?? 1, grade, repeat },
          })
        }
      >
        Run the Process
      </Button>
      {error !== undefined && (
        <p role="alert" className={styles.error}>
          {error}
        </p>
      )}
    </Panel>
  );
}

const REFINING_KINDS = new Set(['test-batch', 'analyze-results', 'run-process']);

/** One line for a finished refining task's readouts. */
export function refiningReadout(kind: string, readouts: Record<string, unknown>): string {
  if (typeof readouts['incident'] === 'string') return readouts['incident'];
  if (kind === 'analyze-results') {
    const window = readouts['window'] as Record<string, [number, number]> | null | undefined;
    if (window === null || window === undefined) return 'Nothing to analyze.';
    const span = (key: string, name: string) => {
      const w = window[key];
      return w === undefined ? '' : `${name} ${String(w[0])}–${String(w[1])}`;
    };
    return `${String(readouts['summary'] ?? '')} ${[
      span('temperature', 'Temperature'),
      span('fieldStrength', 'Field Strength'),
      span('gravityGradient', 'Gravity Gradient'),
    ].join(', ')}.`;
  }
  if (kind === 'run-process') {
    const behavior = readouts['behavior'] as NutrilliumId | undefined;
    return `${String(readouts['process'] ?? 'The Process')} made ${kg(Number(readouts['kg'] ?? 0))}${behavior === undefined ? '' : ` of ${behaviorLabel(behavior)}`}.`;
  }
  const hints = readouts['hints'];
  return Array.isArray(hints) && hints.length > 0 ? hints.join(' ') : 'Spectrum read.';
}

/** The latest finished refining tasks this visit: Science's windows and production results. */
function LatestRefining({ galaxyId }: { galaxyId: string }) {
  const feed = useSelector((state: Parameters<typeof selectFeed>[0]) =>
    selectFeed(state, galaxyId),
  );
  const done = feed
    .filter((e) => e.kind === 'task-completed')
    .map((e) => ({ id: e.id, data: (e.data ?? {}) as Record<string, unknown> }))
    .filter((e) => REFINING_KINDS.has(String(e.data['kind'])))
    .slice(0, 4);
  if (done.length === 0) return null;
  return (
    <Panel title="Latest refinery readouts">
      <ul className={styles.plainList}>
        {done.map((e) => (
          <li key={e.id}>
            <strong>{String(e.data['name'] ?? e.data['kind'])}</strong>
            {`: ${refiningReadout(String(e.data['kind']), (e.data['readouts'] ?? {}) as Record<string, unknown>)}`}
          </li>
        ))}
      </ul>
    </Panel>
  );
}
