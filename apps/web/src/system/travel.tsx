// Travel from the System panel and the Local Star Chart (AR-0152; 0017, 0101): plotting a course to a
// body on NT-8 or the Conventional Thrusters, jumping to a star in range with its preview and
// stranding warning, the countdown and cancel, and refining residual ore when stranded. Every
// number comes from the `travel` and `jumpDrive` view parts; every change is a command.
import {
  JumpDriveViewSchema,
  TravelPartSchema,
  type JumpDriveView,
  type Stranded,
  type TravelPart,
} from '@astral-reach/sim';
import type { LoadedView } from '../galaxy/view-api';
import { Button, Notice } from '../ui';
import { formatGameDuration, formatNumber, Timer } from '../widgets';
import { useSystemCommand } from './use-command';
import styles from './SystemPanel.module.css';

type Destination = TravelPart['destinations'][number];
type JumpPreview = TravelPart['jumps'][number];

export function travelOf(loaded: LoadedView): TravelPart | null {
  const parsed = TravelPartSchema.safeParse(loaded.view.parts['travel']);
  return parsed.success ? parsed.data : null;
}

export function jumpDriveOf(loaded: LoadedView): JumpDriveView | null {
  const parsed = JumpDriveViewSchema.safeParse(loaded.view.parts['jumpDrive']);
  return parsed.success ? parsed.data : null;
}

const kg = (n: number) => `${formatNumber(n)} kg`;

const timerProps = (loaded: LoadedView) => ({
  asOf: loaded.view.computedAt,
  receivedAt: loaded.receivedAt,
});

/** The Travel section of a body's panel: where the vessel is, or a course there. */
export function CourseActions({
  galaxyId,
  loaded,
  bodyId,
  designation,
}: {
  readonly galaxyId: string;
  readonly loaded: LoadedView;
  readonly bodyId: string;
  readonly designation: string;
}) {
  const travel = travelOf(loaded);
  const { run, busy, error } = useSystemCommand(galaxyId);
  if (travel === null) return null;
  const course = travel.underWay;
  const destination = travel.destinations.find((d) => d.bodyId === bodyId);
  return (
    <section className={styles.section} aria-label="Travel">
      <h3 className={styles.subhead}>Travel</h3>
      {travel.bodyId === bodyId ? (
        <p>The vessel orbits {designation}.</p>
      ) : course !== null && course.bodyId === bodyId ? (
        <div className={styles.sweep}>
          <Timer
            label={`Under way to ${designation}`}
            endsAt={course.endsAt}
            {...timerProps(loaded)}
          />
          <Button
            variant="ghost"
            busy={busy}
            onClick={() => void run({ type: 'cancel-task', taskId: course.taskId })}
          >
            Cancel course
          </Button>
        </div>
      ) : destination === undefined ? (
        <p>No course can be plotted there.</p>
      ) : (
        <CourseButtons
          destination={destination}
          busy={busy}
          onPlot={(drive) =>
            void run({ type: 'start-task', kind: 'plot-course', params: { bodyId, drive } })
          }
        />
      )}
      {error !== undefined && (
        <p role="alert" className={styles.error}>
          {error}
        </p>
      )}
    </section>
  );
}

function CourseButtons({
  destination: d,
  busy,
  onPlot,
}: {
  readonly destination: Destination;
  readonly busy: boolean;
  readonly onPlot: (drive: 'nt-8' | 'conventional-thrusters') => void;
}) {
  return (
    <>
      <p className={styles.meta}>{`${formatNumber(d.au)} AU away.`}</p>
      <ul className={styles.actions}>
        <li>
          <Button
            disabled={d.problem !== null || !d.affordable}
            busy={busy}
            onClick={() => onPlot('nt-8')}
          >
            Plot course on NT-8
          </Button>
          <span
            className={styles.meta}
          >{`${kg(d.nt8)} NT-8 · ${formatGameDuration(d.nt8Time)}`}</span>
          {d.problem === null && !d.affordable && (
            <span
              className={styles.problem}
            >{`Not enough NT-8: the trip needs ${kg(d.nt8)}.`}</span>
          )}
        </li>
        <li>
          <Button
            disabled={d.problem !== null}
            busy={busy}
            onClick={() => onPlot('conventional-thrusters')}
          >
            Plot course on Conventional Thrusters
          </Button>
          <span className={styles.meta}>{`No NT-8 · ${formatGameDuration(d.thrusterTime)}`}</span>
        </li>
      </ul>
      {d.problem !== null && <p className={styles.problem}>{d.problem}</p>}
    </>
  );
}

/** Where the vessel is, for its panel on the system map. */
export function vesselText(travel: TravelPart | null, name: (bodyId: string) => string): string {
  if (travel === null) return 'The vessel holds station in this system.';
  if (travel.jumping !== null) return 'The vessel is jumping.';
  if (travel.underWay !== null) {
    const drive = travel.underWay.drive === 'nt-8' ? 'NT-8' : 'the Conventional Thrusters';
    return `The vessel is under way to ${name(travel.underWay.bodyId)} on ${drive}.`;
  }
  if (travel.bodyId !== null) return `The vessel orbits ${name(travel.bodyId)}.`;
  return 'The vessel holds station near the star. Plot a course from a body’s panel to fly there.';
}

/** One way out of stranding, in words. */
export function wayOutText(way: Stranded['waysOut'][number]): string {
  if (way.kind === 'residual-ore') {
    return `refine residual ore (${kg(way.batchNt9)} NT-9 a batch, ${formatGameDuration(way.batchTime)} each, slow but always there)`;
  }
  return way.available ? 'send a distress beacon' : 'a distress beacon (not yet available)';
}

/** The jump drive's state, the jump under way, stranding and the residual ore, on the star chart. */
export function JumpStatus({ galaxyId, loaded }: { galaxyId: string; loaded: LoadedView }) {
  const travel = travelOf(loaded);
  const drive = jumpDriveOf(loaded);
  const { run, busy, error } = useSystemCommand(galaxyId);
  if (travel === null) return null;
  const jumping = travel.jumping;
  return (
    <>
      {drive !== null && (
        <p className={styles.summary}>
          {`Jump drive stage ${String(drive.stage)}: ${String(drive.range)} light-years.`}
          {drive.repaired
            ? ''
            : ` Damaged: ${drive.damaged.map((p) => p.name).join(', ')}. Every damaged part must be fixed before a jump.`}
        </p>
      )}
      {jumping !== null && (
        <div className={styles.sweep}>
          <Timer label="Jump fires in" endsAt={jumping.endsAt} {...timerProps(loaded)} />
          <Button
            variant="ghost"
            busy={busy}
            onClick={() => void run({ type: 'cancel-task', taskId: jumping.taskId })}
          >
            Cancel jump
          </Button>
        </div>
      )}
      {travel.stranded !== null && (
        <Notice tone="warning" title="Stranded">
          {`${kg(travel.stranded.nt9)} NT-9 held; the shortest jump out needs ${kg(travel.stranded.needed)}. `}
          {`Ways out: ${travel.stranded.waysOut.map(wayOutText).join('; ')}.`}
        </Notice>
      )}
      <div className={styles.sweep}>
        <Button
          disabled={travel.residualOre.problem !== null}
          busy={busy}
          onClick={() => void run({ type: 'start-task', kind: 'refine-residual-ore', params: {} })}
        >
          Refine residual ore
        </Button>
        <span className={styles.meta}>
          {`${kg(travel.residualOre.kg)} of residual ore here (it regrows to ${kg(travel.residualOre.floor)})`}
        </span>
      </div>
      {travel.residualOre.problem !== null && (
        <p className={styles.problem}>{travel.residualOre.problem}</p>
      )}
      {error !== undefined && (
        <p role="alert" className={styles.error}>
          {error}
        </p>
      )}
    </>
  );
}

/** The Jump cell of a star's row on the chart. */
export function JumpCell({
  galaxyId,
  preview,
}: {
  readonly galaxyId: string;
  readonly preview: JumpPreview | undefined;
}) {
  const { run, busy, error } = useSystemCommand(galaxyId);
  if (preview === undefined) return <span className={styles.meta}>—</span>;
  const blocked =
    preview.problem ??
    (preview.affordable ? null : `Not enough NT-9: the jump needs ${kg(preview.nt9)}.`);
  return (
    <div className={styles.jumpCell}>
      <Button
        disabled={blocked !== null}
        busy={busy}
        onClick={() =>
          void run({ type: 'start-task', kind: 'jump', params: { systemId: preview.systemId } })
        }
      >
        {`Jump (${kg(preview.nt9)} NT-9)`}
      </Button>
      <span className={styles.meta}>{`${kg(preview.left)} left after`}</span>
      {preview.warning !== null && <span className={styles.warning}>{preview.warning}</span>}
      {blocked !== null && <span className={styles.problem}>{blocked}</span>}
      {error !== undefined && (
        <span role="alert" className={styles.error}>
          {error}
        </span>
      )}
    </div>
  );
}
