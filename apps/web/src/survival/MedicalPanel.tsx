// The Medical panel (AR-0171; 0041, 0042, 0078 98d): injured crew and outbreaks and their treatment,
// treatment research, resistance and medical supplies, and the lab test board for the pathogen
// puzzle. Every number comes from the `manifest` view part; every action is a command (architecture
// rule 3).
import {
  INFECTION_TYPES,
  LAB_TEST_NAMES,
  LAB_TESTS,
  SUPPLIES,
  TREATMENT_FOR,
  TREATMENT_NAMES,
  type InfectionType,
  type LabTest,
  type ManifestPart,
  type Supply,
} from '@astral-reach/sim';
import { useState } from 'react';
import { useSelector } from 'react-redux';
import { selectFeed } from '../galaxy/feed';
import type { LoadedView } from '../galaxy/view-api';
import type { AttentionItem, PanelContext, PanelOverview } from '../hud/panels';
import { QueueList } from '../refinery/QueueList';
import { useSystemCommand } from '../system/use-command';
import { Button, Checkbox, NumberField, Panel, Select, Table } from '../ui';
import { formatNumber, Timer } from '../widgets';
import { manifestOf } from './ManifestPanel';
import styles from './Survival.module.css';

type Injury = ManifestPart['injuries'][number];
type Outbreak = ManifestPart['outbreaks'][number];
type Candidate = Outbreak['lab']['candidates'][number];

const words = (s: string) => s.charAt(0).toUpperCase() + s.slice(1).replace(/-/g, ' ');
const TYPE_NAMES: Readonly<Record<InfectionType, string>> = {
  viral: 'Viral',
  bacterial: 'Bacterial',
  fungal: 'Fungal',
};
const SUPPLY_NAMES: Readonly<Record<Supply, string>> = { medpac: 'Medpacs', ...TREATMENT_NAMES };
const DEPARTMENT_NAMES: Readonly<Record<string, string>> = {
  engineering: 'Engineering',
  science: 'Science',
  medical: 'Medical',
  tactical: 'Tactical',
  telemetry: 'Telemetry',
  hunting: 'Hunting',
  'mining-and-refining': 'Mining and Refining',
};
const department = (id: string) => DEPARTMENT_NAMES[id] ?? words(id);

export const MEDICAL_KINDS = new Set([
  'treat-injuries',
  'treat-outbreak',
  'research-treatment',
  'build-resistance',
  'make-medical-supplies',
  'lab-test',
  'treatment-trial',
]);

/** The Overview card: who is sick or hurt, and how much output it costs. */
export function medicalOverview({ loaded }: PanelContext): PanelOverview {
  const part = manifestOf(loaded);
  if (part === null) return { headline: 'No medical readings.' };
  const hurt = part.injuries.reduce((n, i) => n + i.count, 0);
  const attention: AttentionItem[] = part.outbreaks.map((o) => ({
    id: `outbreak-${o.id}`,
    tone: o.level === 'mild' ? 'warning' : 'danger',
    text: `${words(o.level)} ${o.type} outbreak: output down ${String(Math.round(part.outputLoss * 100))}%.`,
  }));
  if (part.injuries.some((i) => i.severity === 'critical' && !i.treated)) {
    attention.push({
      id: 'critical',
      tone: 'danger',
      text: 'Critically injured crew need treatment.',
    });
  }
  return {
    headline:
      hurt === 0 && part.outbreaks.length === 0
        ? 'The crew is well.'
        : `${formatNumber(hurt)} injured, ${formatNumber(part.outbreaks.length)} outbreaks.`,
    attention,
  };
}

export function MedicalPanel({ galaxyId, loaded }: PanelContext) {
  const part = manifestOf(loaded);
  if (part === null) {
    return (
      <Panel title="Medical">
        <p>No medical readings.</p>
      </Panel>
    );
  }
  return (
    <div className={styles.stack}>
      <Outbreaks galaxyId={galaxyId} part={part} loaded={loaded} />
      <Injuries galaxyId={galaxyId} part={part} loaded={loaded} />
      <Research galaxyId={galaxyId} part={part} />
      <Supplies galaxyId={galaxyId} part={part} />
      <LatestMedical galaxyId={galaxyId} />
      <QueueList loaded={loaded} kinds={[...MEDICAL_KINDS]} title="Medical queue" />
    </div>
  );
}

function Outbreaks({
  galaxyId,
  part,
  loaded,
}: {
  galaxyId: string;
  part: ManifestPart;
  loaded: LoadedView;
}) {
  const { run, busy, error } = useSystemCommand(galaxyId);
  const researched = part.medicine.researched;
  return (
    <Panel title="Outbreaks">
      <p className={styles.lead}>
        Medpacs lower an outbreak a half-step; the matching treatment, once researched, cures it.
        The Lab Board identifies the pathogen.
      </p>
      <Table<Outbreak>
        caption="Outbreaks among the crew"
        rowKey={(o) => o.id}
        rows={part.outbreaks}
        empty="No outbreaks."
        columns={[
          { key: 'type', header: 'Infection', cell: (o) => TYPE_NAMES[o.type] },
          {
            key: 'level',
            header: 'Severity',
            cell: (o) => `${words(o.level)}${o.held ? ' (held while you were away)' : ''}`,
          },
          {
            key: 'symptom',
            header: 'Symptom',
            cell: (o) => (o.symptom === null ? '—' : words(o.symptom)),
          },
          { key: 'source', header: 'Source', cell: (o) => words(o.source) },
          {
            key: 'pathogen',
            header: 'Pathogen',
            cell: (o) => o.pathogenId ?? `Unknown: ${String(o.lab.remaining.length)} candidates`,
          },
          {
            key: 'next',
            header: 'Next change',
            cell: (o) => (
              <Timer
                label={`Next change of the ${o.type} outbreak`}
                endsAt={o.changesAt}
                asOf={loaded.view.computedAt}
                receivedAt={loaded.receivedAt}
              />
            ),
          },
          {
            key: 'treat',
            header: 'Treat',
            cell: (o) => (
              <div className={styles.row}>
                <Button
                  variant="ghost"
                  disabled={busy}
                  onClick={() =>
                    void run({
                      type: 'start-task',
                      kind: 'treat-outbreak',
                      params: { outbreakId: o.id },
                    })
                  }
                >
                  {`Treat with Medpacs: ${o.type}`}
                </Button>
                {researched.map((t) => (
                  <Button
                    key={t}
                    variant="ghost"
                    disabled={busy}
                    onClick={() =>
                      void run({
                        type: 'start-task',
                        kind: 'treat-outbreak',
                        params: { outbreakId: o.id, treatment: TREATMENT_FOR[t] },
                      })
                    }
                  >
                    {`Treat with ${TREATMENT_NAMES[TREATMENT_FOR[t]]}: ${o.type}`}
                  </Button>
                ))}
              </div>
            ),
          },
        ]}
      />
      {part.outbreaks
        .filter((o) => o.pathogenId === null)
        .map((o) => (
          <LabBoard key={o.id} galaxyId={galaxyId} outbreak={o} />
        ))}
      {error !== undefined && (
        <p role="alert" className={styles.error}>
          {error}
        </p>
      )}
    </Panel>
  );
}

/** The lab test board: an outbreak's candidate profiles, the tests run, and naming it (0078 98d). */
export function LabBoard({ galaxyId, outbreak }: { galaxyId: string; outbreak: Outbreak }) {
  const { run, busy, error } = useSystemCommand(galaxyId);
  const { lab } = outbreak;
  const alive = (c: Candidate) => lab.remaining.includes(c.pathogenId);
  return (
    <section className={styles.board} aria-label={`Lab Board: ${outbreak.type} outbreak`}>
      <h3 className={styles.heading}>{`Lab Board: ${TYPE_NAMES[outbreak.type]} outbreak`}</h3>
      <p className={styles.lead}>
        {`Presenting ${outbreak.symptom ?? 'no clear symptom'}, from ${outbreak.source}. ${String(lab.remaining.length)} of ${String(lab.candidates.length)} candidates left. Each Lab Test reads one signature; a Treatment Trial names a candidate.`}
      </p>
      <div className={styles.row}>
        {LAB_TESTS.map((test: LabTest) => (
          <Button
            key={test}
            variant="ghost"
            disabled={busy || lab.results[test] !== undefined}
            onClick={() =>
              void run({
                type: 'start-task',
                kind: 'lab-test',
                params: { outbreakId: outbreak.id, test },
              })
            }
          >
            {lab.results[test] === undefined
              ? `Run: ${LAB_TEST_NAMES[test]}`
              : `${LAB_TEST_NAMES[test]}: ${lab.results[test] ?? ''}`}
          </Button>
        ))}
      </div>
      <Table<Candidate>
        caption="Candidate profiles"
        rowKey={(c) => c.pathogenId}
        rows={lab.candidates}
        columns={[
          { key: 'id', header: 'Candidate', cell: (c) => c.pathogenId },
          {
            key: 'status',
            header: 'Status',
            cell: (c) =>
              alive(c)
                ? 'Possible'
                : lab.ruledOut.includes(c.pathogenId)
                  ? 'Trial failed'
                  : 'Ruled out',
          },
          { key: 'symptoms', header: 'Symptoms', cell: (c) => c.symptoms.map(words).join(', ') },
          { key: 'spreads', header: 'Spreads by', cell: (c) => c.spreadsBy.map(words).join(', ') },
          ...LAB_TESTS.map((test) => ({
            key: test,
            header: LAB_TEST_NAMES[test],
            cell: (c: Candidate) => {
              const read = lab.results[test];
              const sig = c.signatures[test];
              return read === undefined ? sig : `${sig}${read === sig ? ' (matches)' : ''}`;
            },
          })),
          {
            key: 'trial',
            header: 'Name it',
            cell: (c) =>
              alive(c) ? (
                <Button
                  variant="ghost"
                  disabled={busy}
                  aria-label={`Treatment Trial: ${c.pathogenId}`}
                  onClick={() =>
                    void run({
                      type: 'start-task',
                      kind: 'treatment-trial',
                      params: { outbreakId: outbreak.id, pathogenId: c.pathogenId },
                    })
                  }
                >
                  Trial
                </Button>
              ) : null,
          },
        ]}
      />
      {error !== undefined && (
        <p role="alert" className={styles.error}>
          {error}
        </p>
      )}
    </section>
  );
}

function Injuries({
  galaxyId,
  part,
  loaded,
}: {
  galaxyId: string;
  part: ManifestPart;
  loaded: LoadedView;
}) {
  const { run, busy, error } = useSystemCommand(galaxyId);
  return (
    <Panel title="Injuries">
      <Table<Injury>
        caption="Injured crew, out of their departments"
        rowKey={(i) => i.id}
        rows={part.injuries}
        empty="No one is injured."
        columns={[
          { key: 'department', header: 'Department', cell: (i) => department(i.department) },
          { key: 'count', header: 'Crew', numeric: true, cell: (i) => formatNumber(i.count) },
          { key: 'severity', header: 'Severity', cell: (i) => words(i.severity) },
          { key: 'cause', header: 'Cause', cell: (i) => words(i.cause) },
          {
            key: 'changes',
            header: 'Heals or worsens',
            cell: (i) => (
              <Timer
                label={`Injury ${i.id} changes`}
                endsAt={i.changesAt}
                asOf={loaded.view.computedAt}
                receivedAt={loaded.receivedAt}
              />
            ),
          },
          {
            key: 'treat',
            header: 'Treat',
            cell: (i) =>
              i.treated ? (
                'Treated'
              ) : (
                <Button
                  variant="ghost"
                  disabled={busy}
                  onClick={() =>
                    void run({
                      type: 'start-task',
                      kind: 'treat-injuries',
                      params: { injuryId: i.id },
                    })
                  }
                >
                  {`Treat: ${department(i.department)}, ${String(i.count)} crew`}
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

function Research({ galaxyId, part }: { galaxyId: string; part: ManifestPart }) {
  const { run, busy, error } = useSystemCommand(galaxyId);
  const m = part.medicine;
  return (
    <Panel title="Treatment Research and resistance">
      <Table<InfectionType>
        caption="By infection type"
        rowKey={(t) => t}
        rows={[...INFECTION_TYPES]}
        columns={[
          { key: 'type', header: 'Infection', cell: (t) => TYPE_NAMES[t] },
          {
            key: 'treatment',
            header: 'Treatment',
            cell: (t) =>
              m.researched.includes(t) ? (
                `${TREATMENT_NAMES[TREATMENT_FOR[t]]}: researched`
              ) : m.seen.includes(t) ? (
                <Button
                  variant="ghost"
                  disabled={busy}
                  onClick={() =>
                    void run({
                      type: 'start-task',
                      kind: 'research-treatment',
                      params: { type: t },
                    })
                  }
                >
                  {`Research ${TREATMENT_NAMES[TREATMENT_FOR[t]]}`}
                </Button>
              ) : (
                'Needs samples from an outbreak'
              ),
          },
          {
            key: 'doses',
            header: 'Doses',
            numeric: true,
            cell: (t) => formatNumber(m.supplies[TREATMENT_FOR[t]]),
          },
          {
            key: 'resistance',
            header: 'Resistance',
            cell: (t) => (
              <div className={styles.row}>
                <span>{`Level ${String(m.resistance[t])} of 5`}</span>
                {m.resistance[t] < 5 && (
                  <Button
                    variant="ghost"
                    disabled={busy}
                    onClick={() =>
                      void run({
                        type: 'start-task',
                        kind: 'build-resistance',
                        params: { type: t },
                      })
                    }
                  >
                    {`Build Resistance: ${t}`}
                  </Button>
                )}
              </div>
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

function Supplies({ galaxyId, part }: { galaxyId: string; part: ManifestPart }) {
  const { run, busy, error } = useSystemCommand(galaxyId);
  const [supply, setSupply] = useState<Supply>('medpac');
  const [batches, setBatches] = useState<number | null>(1);
  const [lichen, setLichen] = useState(false);
  const options = SUPPLIES.filter(
    (s) => s === 'medpac' || part.medicine.researched.some((t) => TREATMENT_FOR[t] === s),
  ).map((s) => ({ value: s, label: SUPPLY_NAMES[s] }));
  return (
    <Panel title="Medical supplies">
      <p className={styles.lead}>
        {`Medical makes Medpacs from common materials (${formatNumber(part.stores.medpacs)} in the stores), and researched treatments from Medical Extracts, or more doses from Solace Lichen.`}
      </p>
      <div className={styles.row}>
        <Select
          label="Supply"
          value={supply}
          onChange={(v) => setSupply(v as Supply)}
          options={options}
        />
        <NumberField
          label="Batches"
          min={1}
          max={10}
          value={batches}
          onChange={setBatches}
          disabled={busy}
        />
        {supply !== 'medpac' && (
          <Checkbox
            label="Use Solace Lichen"
            checked={lichen}
            onChange={setLichen}
            disabled={busy}
          />
        )}
        <Button
          variant="ghost"
          disabled={busy || batches === null}
          onClick={() =>
            void run({
              type: 'start-task',
              kind: 'make-medical-supplies',
              params: {
                supply,
                batches: batches ?? 1,
                ...(supply !== 'medpac' && lichen ? { lichen: true } : {}),
              },
            })
          }
        >
          Make Medical Supplies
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

/** One line for a finished medical task's readouts. */
export function medicalReadout(kind: string, r: Record<string, unknown>): string {
  const list = (v: unknown) => (Array.isArray(v) ? v.map(String).join(', ') : '');
  switch (kind) {
    case 'lab-test':
      return r['result'] === null
        ? 'The outbreak was over before the test came back.'
        : `${LAB_TEST_NAMES[r['test'] as LabTest]} read ${String(r['result'])}. Ruled out: ${list(r['ruledOut']) || 'none'}. Left: ${list(r['remaining'])}.`;
    case 'treatment-trial':
      if (r['correct'] === null) return 'The outbreak was over before the trial ended.';
      return r['correct'] === true
        ? `${String(r['pathogenId'])} it is: a Pathogen Profile${r['protocol'] === null ? '' : ' and a Treatment Protocol'} saved.`
        : `Not ${String(r['pathogenId'])}. Left: ${list(r['remaining'])}.`;
    case 'treat-outbreak':
      return r['cured'] === true
        ? 'Cured.'
        : r['matched'] === false
          ? 'The wrong treatment: no change.'
          : `Down to ${String(r['level'] ?? 'gone')}.`;
    case 'research-treatment':
      return `${TREATMENT_NAMES[r['treatment'] as keyof typeof TREATMENT_NAMES] ?? 'The treatment'} researched.`;
    case 'build-resistance':
      return `Resistance to ${String(r['type'])} infection at level ${String(r['level'])}.`;
    case 'make-medical-supplies':
      return `Made ${String(r['made'])} ${SUPPLY_NAMES[r['supply'] as Supply] ?? ''}.`;
    default:
      return 'Done.';
  }
}

/** The latest finished medical tasks this visit. */
function LatestMedical({ galaxyId }: { galaxyId: string }) {
  const feed = useSelector((state: Parameters<typeof selectFeed>[0]) =>
    selectFeed(state, galaxyId),
  );
  const done = feed
    .filter((e) => e.kind === 'task-completed')
    .map((e) => ({ id: e.id, data: (e.data ?? {}) as Record<string, unknown> }))
    .filter((e) => MEDICAL_KINDS.has(String(e.data['kind'])))
    .slice(0, 5);
  if (done.length === 0) return null;
  return (
    <Panel title="Latest medical readouts">
      <ul className={styles.plainList}>
        {done.map((e) => (
          <li key={e.id}>
            <strong>{String(e.data['name'] ?? e.data['kind'])}</strong>
            {`: ${medicalReadout(String(e.data['kind']), (e.data['readouts'] ?? {}) as Record<string, unknown>)}`}
          </li>
        ))}
      </ul>
    </Panel>
  );
}
