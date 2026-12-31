// The System panel (AR-0143; 0054, 0100, 0045, 0092): where the Commander explores. The system map
// shows the star, every known body with its designation (and name, once given), their orbits and
// the vessel. Choosing a body opens its panel: the facts its survey level reveals, deposit estimates
// as ranges, the surveys it can take (base time, departments, and what stops each), and naming when
// the Commander holds the right. The System Sweep starts from the map's header. The Local Star Chart
// is a Detail view from milestone 2. Only what the Commander knows appears: everything comes from
// the knowledge and starChart view parts, and every action is a command (architecture rule 3).
import {
  DEPARTMENT_NAMES,
  KnowledgePartSchema,
  StarChartPartSchema,
  type DepartmentId,
  type GameDuration,
  type KnowledgePart,
  type KnownBody,
  type KnownSystem,
  type StarChartPart,
} from '@astral-reach/sim';
import { useCallback, useId, useMemo, useState, type FormEvent } from 'react';
import { useSelector } from 'react-redux';
import { selectFeed } from '../galaxy/feed';
import type { LoadedView } from '../galaxy/view-api';
import type { PanelContext, PanelOverview } from '../hud/panels';
import { readoutLines } from '../hud/event-text';
import { MapView, type DrawObject, type DrawUnderlay } from '../map';
import { Button, Panel, Table, TextField } from '../ui';
import { formatGameDuration } from '../widgets';
import { bodyTitle, systemLayout, type SystemObject } from './layout';
import { RangeRing } from './RangeRing';
import { MiningActions } from '../refinery/MiningActions';
import { HuntingActions } from '../survival/HuntingActions';
import { ScanBoard } from './ScanBoard';
import { CourseActions, JumpCell, JumpStatus, travelOf, vesselText } from './travel';
import { useSystemCommand } from './use-command';
import styles from './SystemPanel.module.css';

const SURVEY_KINDS: ReadonlySet<string> = new Set([
  'system-sweep',
  'orbital-scan',
  'detailed-survey',
  'ground-survey',
]);
const LEVEL_NAMES = ['Not surveyed', 'Orbital Scan', 'Detailed Survey', 'Ground Survey'] as const;

export function knowledgeOf(loaded: LoadedView): KnowledgePart | null {
  const parsed = KnowledgePartSchema.safeParse(loaded.view.parts['knowledge']);
  return parsed.success ? parsed.data : null;
}

export function starChartOf(loaded: LoadedView): StarChartPart {
  const parsed = StarChartPartSchema.safeParse(loaded.view.parts['starChart']);
  return parsed.success ? parsed.data : null;
}

const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
const words = (id: string) => id.replaceAll('-', ' ');
const capitalized = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);
const department = (id: string) =>
  Object.hasOwn(DEPARTMENT_NAMES, id) ? DEPARTMENT_NAMES[id as DepartmentId] : words(id);
const duration = (d: GameDuration) => formatGameDuration(d);

/** The System panel at the Overview: what's known of the vessel's system. */
export function systemOverview({ loaded }: PanelContext): PanelOverview {
  const knowledge = knowledgeOf(loaded);
  const here = knowledge?.systems.find((s) => s.id === knowledge.currentSystemId);
  if (here === undefined) return { headline: 'The system the vessel is in.' };
  const surveyed = here.bodies.filter((b) => b.level > 0).length;
  const named = here.bodies.filter((b) => b.canName).length;
  return {
    headline: `${here.code}: ${plural(here.bodies.length, 'body', 'bodies')} known, ${surveyed} surveyed`,
    attention:
      named === 0
        ? []
        : [
            {
              id: 'naming-right',
              tone: 'info',
              text: `You may name ${plural(named, 'body', 'bodies')} you surveyed first.`,
            },
          ],
  };
}

/**
 * How the system map draws its objects. Labels that would overlap one already drawn this frame are
 * skipped (the selected and hovered objects always get theirs), so a crowded system stays readable;
 * the list beside the map names everything. `startFrame` clears the frame's labels.
 */
function systemDrawing(): { draw: DrawObject<SystemObject>; startFrame: () => void } {
  let labels: { x: number; y: number; w: number; h: number }[] = [];
  const draw: DrawObject<SystemObject> = (ctx, object, info, colors) => {
    const { x, y } = info.screen;
    ctx.save();
    if (object.kind === 'vessel') {
      const r = Math.max(info.radius, 5);
      ctx.beginPath();
      ctx.moveTo(x, y - r);
      ctx.lineTo(x + r * 0.8, y + r * 0.7);
      ctx.lineTo(x - r * 0.8, y + r * 0.7);
      ctx.closePath();
      ctx.fillStyle = info.selected ? colors.selected : colors.hovered;
      ctx.fill();
    } else if (object.kind === 'belt') {
      // A belt is a scatter of rubble along its orbit: drawn as a ring of dots.
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI * 2;
        ctx.beginPath();
        ctx.arc(x + Math.cos(a) * info.radius, y + Math.sin(a) * info.radius, 1.5, 0, Math.PI * 2);
        ctx.fillStyle = info.selected ? colors.selected : colors.object;
        ctx.fill();
      }
    } else {
      ctx.beginPath();
      ctx.arc(x, y, info.radius, 0, Math.PI * 2);
      ctx.fillStyle =
        object.kind === 'star' ? colors.hovered : info.selected ? colors.selected : colors.object;
      ctx.fill();
    }
    if (info.selected || info.hovered) {
      ctx.beginPath();
      ctx.arc(x, y, info.radius + 4, 0, Math.PI * 2);
      ctx.strokeStyle = info.selected ? colors.selected : colors.hovered;
      ctx.lineWidth = 2;
      ctx.stroke();
    }
    if (object.kind !== 'vessel') {
      ctx.font = '11px sans-serif';
      const box = { x: x + info.radius + 4, y: y - 8, w: ctx.measureText(object.tag).width, h: 12 };
      const clear = labels.every(
        (l) => box.x > l.x + l.w || box.x + box.w < l.x || box.y > l.y + l.h || box.y + box.h < l.y,
      );
      if (clear || info.selected || info.hovered) {
        labels.push(box);
        ctx.fillStyle = info.selected ? colors.selected : colors.object;
        ctx.fillText(object.tag, box.x, y + 4);
      }
    }
    ctx.restore();
  };
  return {
    draw,
    startFrame: () => {
      labels = [];
    },
  };
}

function orbitsUnderlay(objects: readonly SystemObject[], startFrame: () => void): DrawUnderlay {
  return (ctx, toScreen, zoom, colors) => {
    startFrame();
    const center = toScreen({ x: 0, y: 0 });
    ctx.save();
    ctx.strokeStyle = colors.object;
    ctx.globalAlpha = 0.3;
    for (const object of objects) {
      if (object.orbitRadius === null) continue;
      ctx.beginPath();
      ctx.setLineDash(object.kind === 'belt' ? [2, 4] : []);
      ctx.lineWidth = object.kind === 'belt' ? 3 : 1;
      ctx.arc(center.x, center.y, object.orbitRadius * zoom, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
  };
}

export function SystemPanel({ galaxyId, loaded }: PanelContext) {
  const knowledge = knowledgeOf(loaded);
  const [systemId, setSystemId] = useState<string | null>(null);
  if (knowledge === null) {
    return (
      <Panel title="System">
        <p>No system to show.</p>
      </Panel>
    );
  }
  const system =
    knowledge.systems.find((s) => s.id === (systemId ?? knowledge.currentSystemId)) ??
    knowledge.systems[0];
  if (system === undefined) {
    return (
      <Panel title="System">
        <p>No system to show.</p>
      </Panel>
    );
  }
  const others = knowledge.systems.filter((s) => s.id !== system.id);
  return (
    <div className={styles.stack}>
      <SystemView
        key={system.id}
        galaxyId={galaxyId}
        loaded={loaded}
        knowledge={knowledge}
        system={system}
      />
      {others.length > 0 && (
        <Panel title="Other known systems">
          <ul className={styles.plainList}>
            {others.map((s) => (
              <li key={s.id}>
                <Button variant="ghost" onClick={() => setSystemId(s.id)}>
                  {`${s.code}${s.id === knowledge.currentSystemId ? ' (the vessel is here)' : ''}`}
                </Button>
              </li>
            ))}
          </ul>
        </Panel>
      )}
    </div>
  );
}

function SystemView({
  galaxyId,
  loaded,
  knowledge,
  system,
}: {
  readonly galaxyId: string;
  readonly loaded: LoadedView;
  readonly knowledge: KnowledgePart;
  readonly system: KnownSystem;
}) {
  const here = system.id === knowledge.currentSystemId;
  const travel = useMemo(() => travelOf(loaded), [loaded]);
  const vesselBody = here ? (travel?.bodyId ?? null) : undefined;
  const layout = useMemo(
    () => systemLayout(system, vesselBody === undefined ? null : { bodyId: vesselBody }),
    [system, vesselBody],
  );
  const drawing = useMemo(() => systemDrawing(), []);
  const underlay = useMemo(
    () => orbitsUnderlay(layout.objects, drawing.startFrame),
    [layout, drawing],
  );
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const select = useCallback(
    (object: SystemObject | null) => setSelectedId(object?.id ?? null),
    [],
  );
  const selected = layout.objects.find((o) => o.id === selectedId) ?? null;
  const body = system.bodies.find((b) => b.id === selected?.bodyId) ?? null;
  const star = system.stars[0];
  return (
    <>
      <Panel
        title={`System ${system.code}`}
        actions={
          here ? <SweepButton galaxyId={galaxyId} duration={knowledge.sweepDuration} /> : undefined
        }
      >
        <p className={styles.summary}>
          {star === undefined ? '' : `${capitalized(words(star.starClass))} star`}
          {system.stars.length > 1 ? ` with ${plural(system.stars.length - 1, 'companion')}` : ''}
          {' · '}
          {plural(system.bodies.length, 'body', 'bodies')} known
          {' · '}
          {plural(system.sweeps, 'System Sweep')}
          {here ? ' · the vessel is here' : system.charted ? ' · charted' : ''}
        </p>
        <div className={styles.map}>
          <MapView
            label={`System map of ${system.code}`}
            objects={layout.objects}
            bounds={layout.bounds}
            selectedId={selectedId}
            onSelect={select}
            draw={drawing.draw}
            underlay={underlay}
          />
        </div>
        <LatestReadouts galaxyId={galaxyId} />
      </Panel>
      {body !== null && (
        <BodyPanel
          key={body.id}
          galaxyId={galaxyId}
          loaded={here ? loaded : null}
          systemId={system.id}
          body={body}
        />
      )}
      {selected?.kind === 'star' && star !== undefined && (
        <Panel title={star.designation}>
          <p>{`A ${words(star.starClass)} star.`}</p>
        </Panel>
      )}
      {selected?.kind === 'vessel' && (
        <Panel title="Your vessel">
          <p>{vesselText(travel, (id) => nameOf(system, id))}</p>
        </Panel>
      )}
    </>
  );
}

function SweepButton({ galaxyId, duration: base }: { galaxyId: string; duration: GameDuration }) {
  const { run, busy, error } = useSystemCommand(galaxyId);
  const errorId = useId();
  return (
    <div className={styles.sweep}>
      <Button
        busy={busy}
        aria-describedby={error === undefined ? undefined : errorId}
        onClick={() => void run({ type: 'start-task', kind: 'system-sweep' })}
      >
        {`Start a System Sweep (${duration(base)}, Telemetry)`}
      </Button>
      {error !== undefined && (
        <span id={errorId} role="alert" className={styles.error}>
          {error}
        </span>
      )}
    </div>
  );
}

/** The readouts of the latest finished sweeps and surveys this visit: what shapes the next move. */
function LatestReadouts({ galaxyId }: { galaxyId: string }) {
  const feed = useSelector((state: Parameters<typeof selectFeed>[0]) =>
    selectFeed(state, galaxyId),
  );
  // The feed is newest first.
  const done = feed
    .filter((e) => e.kind === 'task-completed')
    .map((e) => ({ id: e.id, data: (e.data ?? {}) as Record<string, unknown> }))
    .filter((e) => SURVEY_KINDS.has(String(e.data['kind'])))
    .slice(0, 3);
  if (done.length === 0) return null;
  return (
    <section className={styles.readouts} aria-label="Latest readouts">
      <h3 className={styles.subhead}>Latest readouts</h3>
      <ul className={styles.plainList}>
        {done.map((e) => {
          const readouts = e.data['readouts'];
          const target =
            typeof readouts === 'object' && readouts !== null && 'designation' in readouts
              ? ` of ${String(readouts.designation)}`
              : '';
          return (
            <li key={e.id}>
              <strong>{`${String(e.data['name'] ?? e.data['kind'])}${target}`}</strong>
              {`: ${readoutLines(readouts).join(' ') || 'Done.'}`}
            </li>
          );
        })}
      </ul>
    </section>
  );
}

/** A body's title by ID, or its ID when it isn't known. */
function nameOf(system: KnownSystem, bodyId: string): string {
  const known = system.bodies.find((b) => b.id === bodyId);
  return known === undefined ? bodyId : bodyTitle(known);
}

function BodyPanel({
  galaxyId,
  loaded,
  systemId,
  body,
}: {
  galaxyId: string;
  /** The view, when the vessel is in this body's system (travel needs it); otherwise null. */
  loaded: LoadedView | null;
  systemId: string;
  body: KnownBody;
}) {
  return (
    <Panel title={bodyTitle(body)}>
      <dl className={styles.facts}>
        <dt>Kind</dt>
        <dd>{body.kind}</dd>
        <dt>Size</dt>
        <dd>{`${body.radius} Earth radii`}</dd>
        <dt>Orbit</dt>
        <dd>
          {`${body.orbit} AU from its ${body.parentId === null ? 'star' : 'planet'}, every ${duration(body.orbitalPeriod)}`}
        </dd>
        <dt>Survey level</dt>
        <dd>
          {LEVEL_NAMES[body.level]}
          {body.level > 0 ? ` (capability ${body.capability})` : ''}
        </dd>
        {body.orbital !== null && (
          <>
            <dt>Type</dt>
            <dd>{words(body.orbital.type)}</dd>
            <dt>Gravity</dt>
            <dd>{`${body.orbital.gravity} g`}</dd>
            <dt>Temperature</dt>
            <dd>{`${body.orbital.temperature} K`}</dd>
            <dt>Atmosphere</dt>
            <dd>
              {words(body.orbital.atmosphere.kind)}
              {body.orbital.atmosphere.pressure > 0
                ? `, ${body.orbital.atmosphere.pressure} bar`
                : ''}
              {body.orbital.atmosphere.gas === null
                ? ''
                : `, mostly ${words(body.orbital.atmosphere.gas)}`}
            </dd>
          </>
        )}
        {body.detailed !== null && (
          <>
            <dt>Regions</dt>
            <dd>
              {plural(body.detailed.regions.length, 'region')}
              {hazardsLine(body)}
            </dd>
            <dt>Life</dt>
            <dd>{body.detailed.lifeSigns ? 'Signs of life' : 'No signs of life'}</dd>
          </>
        )}
        {body.ground !== null && (
          <>
            <dt>Species</dt>
            <dd>
              {body.ground.species.length === 0
                ? 'None'
                : body.ground.species
                    .map(
                      (s) =>
                        `${words(s.form)} (${words(s.habitat)}${s.sapient ? ', sapient' : ''})`,
                    )
                    .join('; ')}
            </dd>
            <dt>Landing sites</dt>
            <dd>
              {body.ground.landingSites.length === 0
                ? 'None safe'
                : plural(body.ground.landingSites.length, 'safe region')}
            </dd>
          </>
        )}
      </dl>
      {body.detailed !== null && (
        <div className={styles.section}>
          <Table
            caption="Deposits"
            columns={[
              { key: 'material', header: 'Material', cell: (d) => words(d.material) },
              {
                key: 'place',
                header: 'Where',
                cell: (d) => (d.place.id === null ? words(d.place.kind) : d.place.id),
              },
              { key: 'estimate', header: 'Estimate', cell: (d) => d.estimate.text },
            ]}
            rows={body.detailed.deposits}
            rowKey={(d) => d.id}
            empty="No deposits mapped."
          />
        </div>
      )}
      {body.scan !== null && (
        <ScanBoard galaxyId={galaxyId} systemId={systemId} body={body} scan={body.scan} />
      )}
      <SurveyActions galaxyId={galaxyId} systemId={systemId} body={body} />
      {loaded !== null && <MiningActions galaxyId={galaxyId} loaded={loaded} bodyId={body.id} />}
      {loaded !== null && <HuntingActions galaxyId={galaxyId} body={body} />}
      {loaded !== null && (
        <CourseActions
          galaxyId={galaxyId}
          loaded={loaded}
          bodyId={body.id}
          designation={bodyTitle(body)}
        />
      )}
      {body.canName && <NameForm galaxyId={galaxyId} systemId={systemId} body={body} />}
    </Panel>
  );
}

function hazardsLine(body: KnownBody): string {
  const hazards = [...new Set(body.detailed?.regions.flatMap((r) => r.hazards) ?? [])];
  return hazards.length === 0 ? ', no hazards' : `; hazards: ${hazards.map(words).join(', ')}`;
}

function SurveyActions({
  galaxyId,
  systemId,
  body,
}: {
  galaxyId: string;
  systemId: string;
  body: KnownBody;
}) {
  const { run, busy, error } = useSystemCommand(galaxyId);
  return (
    <section className={styles.section} aria-label="Surveys">
      <h3 className={styles.subhead}>Surveys</h3>
      <ul className={styles.actions}>
        {body.surveys.map((s) => {
          const done = body.level >= s.level;
          return (
            <li key={s.kind}>
              <Button
                disabled={s.problem !== null}
                busy={busy}
                onClick={() =>
                  void run({
                    type: 'start-task',
                    kind: s.kind,
                    params: { systemId, bodyId: body.id },
                  })
                }
              >
                {`${done ? 'Repeat' : 'Start'} ${s.name}`}
              </Button>
              <span className={styles.meta}>
                {`${duration(s.baseDuration)} base · ${department(s.lead)} with ${department(s.support)}`}
              </span>
              {s.problem !== null && <span className={styles.problem}>{s.problem}</span>}
            </li>
          );
        })}
      </ul>
      {error !== undefined && (
        <p role="alert" className={styles.error}>
          {error}
        </p>
      )}
    </section>
  );
}

function NameForm({
  galaxyId,
  systemId,
  body,
}: {
  galaxyId: string;
  systemId: string;
  body: KnownBody;
}) {
  const { run, busy, error } = useSystemCommand(galaxyId);
  const [name, setName] = useState('');
  async function submit(event: FormEvent) {
    event.preventDefault();
    if (await run({ type: 'name-body', systemId, bodyId: body.id, name })) setName('');
  }
  return (
    <form className={styles.section} onSubmit={(e) => void submit(e)} aria-label="Name this body">
      <TextField
        label={`Name ${body.designation}`}
        hint="You surveyed it first, so you may name it. Names are public and permanent, and the designation always shows beside it."
        value={name}
        onChange={setName}
        error={error}
      />
      <Button type="submit" busy={busy} disabled={name.trim() === ''}>
        Name it
      </Button>
    </form>
  );
}

/**
 * The Local Star Chart (a Detail view): the stars within jump range, from milestone 2, with the
 * jump drive's state, the range ring, and a jump to each star with its preview (AR-0152).
 */
export function StarChartView({ galaxyId, loaded }: PanelContext) {
  const chart = starChartOf(loaded);
  const travel = travelOf(loaded);
  if (chart === null) {
    return (
      <Panel title="Local Star Chart">
        <p>The Local Star Chart comes with the Survey milestone (milestone 2).</p>
      </Panel>
    );
  }
  return (
    <Panel title="Local Star Chart">
      <p className={styles.summary}>
        {`Stars within jump range (${chart.range} light-years), nearest first.`}
      </p>
      <JumpStatus galaxyId={galaxyId} loaded={loaded} />
      <RangeRing chart={chart} jumpingTo={travel?.jumping?.systemId ?? null} />
      <Table
        caption="Stars in range"
        columns={[
          { key: 'code', header: 'Star', cell: (s) => s.code },
          {
            key: 'type',
            header: 'Type',
            cell: (s) =>
              `${capitalized(words(s.starClass))}${s.companions > 0 ? ` with ${plural(s.companions, 'companion')}` : ''}`,
          },
          {
            key: 'distance',
            header: 'Distance',
            cell: (s) => `${s.distance} ly`,
            numeric: true,
          },
          {
            key: 'known',
            header: 'Known',
            cell: (s) => (s.visited ? 'Visited' : s.charted ? 'Charted' : 'Not yet'),
          },
          {
            key: 'jump',
            header: 'Jump',
            cell: (s) => (
              <JumpCell
                galaxyId={galaxyId}
                preview={travel?.jumps.find((j) => j.systemId === s.systemId)}
              />
            ),
          },
        ]}
        rows={chart.stars}
        rowKey={(s) => s.systemId}
        empty="No stars within jump range."
      />
    </Panel>
  );
}
