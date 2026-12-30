// The Milestones panel (AR-0116; 0066, mechanics/milestones.md): where the civilization stands and
// what comes next. The next milestone shows its core requirement and its three paths, criterion by
// criterion, with the 2-of-3 rule said plainly; then what it unlocks, and the whole ladder of 21
// with the date each was awarded. Everything comes from the `milestones` view part, read from the
// same measures the sim awards by, so the panel always matches the rules.
import {
  gameDateAt,
  GalaxyInfoPartSchema,
  MilestonesPartSchema,
  type CriterionProgress,
  type MilestonesPart,
} from '@astral-reach/sim';
import type { LoadedView } from '../galaxy/view-api';
import type { PanelContext, PanelOverview } from '../hud/panels';
import { STAGES } from '../hud/panels';
import { Panel, Table } from '../ui';
import { formatGameDate } from '../widgets';
import { criterionLabel, criterionProgress } from './criteria';
import styles from './MilestonesPanel.module.css';

/** The `milestones` view part, if the view has one. */
export function milestonesPart(loaded: LoadedView): MilestonesPart | null {
  const parsed = MilestonesPartSchema.safeParse(loaded.view.parts['milestones']);
  return parsed.success ? parsed.data : null;
}

/** The current milestone as the HUD names it, e.g. "Expedition". */
export function currentMilestoneName(loaded: LoadedView): string {
  return milestonesPart(loaded)?.current.name ?? 'None yet';
}

const PATH_NAMES = {
  expansion: 'Expansion',
  development: 'Development',
  influence: 'Influence',
} as const;

/** The Milestones panel at the Overview: the current milestone and the 2-of-3 count for the next. */
export function milestonesOverview({ loaded }: PanelContext): PanelOverview {
  const part = milestonesPart(loaded);
  if (part === null) return { headline: 'Your civilization’s milestones.' };
  const { current, next } = part;
  const now =
    current.name === null ? 'No milestone yet' : `Milestone ${current.number}: ${current.name}`;
  if (next === null) return { headline: `${now}. Every milestone is reached.` };
  const paths = next.paths === null ? '' : `, ${next.pathsMet} of ${next.pathsNeeded} paths met`;
  return { headline: `${now} · next: ${next.name}${paths}` };
}

function Criteria({
  label,
  criteria,
}: {
  readonly label: string;
  readonly criteria: readonly CriterionProgress[];
}) {
  return (
    <ul className={styles.criteria} aria-label={label}>
      {criteria.map((c, i) => (
        <li key={i} data-met={c.met}>
          <span className={styles.mark} aria-hidden="true">
            {c.met ? '✓' : '·'}
          </span>
          <span>{criterionLabel(c)}</span>
          <span className={styles.progress}>
            {criterionProgress(c)}
            <span className="visually-hidden">{c.met ? ' (met)' : ' (not met)'}</span>
          </span>
        </li>
      ))}
    </ul>
  );
}

function NextMilestone({ next }: { readonly next: NonNullable<MilestonesPart['next']> }) {
  return (
    <Panel title={`Next: Milestone ${next.number}, ${next.name}`}>
      <h3 className={styles.subhead}>Core requirement{next.coreMet ? ' (met)' : ''}</h3>
      <Criteria label="Core requirement" criteria={next.core} />
      {next.number === 2 && (
        <p className={styles.note}>Founding the home world also meets Survey.</p>
      )}
      {next.paths !== null && (
        <>
          <h3 className={styles.subhead}>Paths</h3>
          <p className={styles.rule}>
            Meet any {next.pathsNeeded} of these 3 paths, with the core requirement. No path is
            required: any {next.pathsNeeded} will do.{' '}
            <strong>
              {next.pathsMet} of {next.pathsNeeded} met
              {next.pathsMet >= next.pathsNeeded ? '.' : ''}
            </strong>
          </p>
          <div className={styles.paths}>
            {(['expansion', 'development', 'influence'] as const).map((id) => {
              const path = next.paths?.[id];
              if (path === undefined) return null;
              return (
                <section key={id} className={styles.path} aria-label={`${PATH_NAMES[id]} path`}>
                  <h4 className={styles.pathName}>
                    {PATH_NAMES[id]}
                    {path.met && ' '}
                    {path.met && <span className={styles.met}>· Met</span>}
                  </h4>
                  <Criteria label={`${PATH_NAMES[id]} path`} criteria={path.criteria} />
                </section>
              );
            })}
          </div>
        </>
      )}
      <h3 className={styles.subhead}>Unlocks</h3>
      <p>{next.unlocks.map((u) => u.name).join(', ')}</p>
    </Panel>
  );
}

export function MilestonesPanel({ loaded }: PanelContext) {
  const part = milestonesPart(loaded);
  if (part === null) {
    return (
      <Panel title="Milestones">
        <p>No milestones to show.</p>
      </Panel>
    );
  }
  const galaxy = GalaxyInfoPartSchema.safeParse(loaded.view.parts['galaxy']);
  const awardedOn = (at: number) =>
    galaxy.success
      ? formatGameDate(gameDateAt(galaxy.data.createdAt, at))
      : new Date(at).toISOString();
  const { current, next } = part;
  return (
    <div className={styles.stack}>
      <Panel title="Milestones">
        <dl className={styles.facts}>
          <dt>Current milestone</dt>
          <dd>{current.name === null ? 'None yet' : `${current.number}: ${current.name}`}</dd>
          <dt>Interface stage</dt>
          <dd>{STAGES[current.stage].name}</dd>
        </dl>
        {next === null && <p>Every milestone is reached. Play continues.</p>}
      </Panel>
      {next !== null && <NextMilestone next={next} />}
      <Panel title="The ladder">
        <Table
          caption="All 21 milestones"
          rowKey={(row) => String(row.number)}
          rows={part.ladder}
          columns={[
            { key: 'number', header: '#', numeric: true, cell: (row) => row.number },
            { key: 'name', header: 'Milestone', cell: (row) => row.name },
            { key: 'stage', header: 'Stage', cell: (row) => STAGES[row.stage].name },
            {
              key: 'awarded',
              header: 'Awarded',
              cell: (row) => (row.awardedAt === null ? 'Not yet' : awardedOn(row.awardedAt)),
            },
            {
              key: 'unlocks',
              header: 'Unlocks',
              cell: (row) => row.unlocks.map((u) => u.name).join(', '),
            },
          ]}
        />
      </Panel>
    </div>
  );
}
