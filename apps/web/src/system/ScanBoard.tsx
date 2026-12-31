// The scan board (AR-0144; 0078 98a, 0100 S4–S6): the Scan Point puzzle for one body. The grid shows
// its plots (region borders once a Detailed Survey maps them), every reading placed there (strength
// as a number and a shade, so color is never the only cue), Core Sample results and struck deposits'
// best plots. Choose a plot, pick a band and place a Scan Point, or take a Core Sample, which uses a
// Scan Point too. Signature Profiles show as lower noise in their band. The arrow keys move between
// plots; every plot reads out its readings. Everything comes from the body's scan view; every action
// is a command.
import {
  SCAN_BANDS,
  type GameDuration,
  type KnownBody,
  type ScanBand,
  type ScanView,
} from '@astral-reach/sim';
import { useRef, useState, type KeyboardEvent } from 'react';
import { Button, Select } from '../ui';
import { formatGameDuration } from '../widgets';
import { useSystemCommand } from './use-command';
import styles from './ScanBoard.module.css';

const BAND_NAMES: Readonly<Record<ScanBand, string>> = {
  metals: 'Metals',
  volatiles: 'Volatiles',
  biological: 'Biological',
  exotic: 'Exotic',
};
const RESULT_NAMES = { core: 'Core', 'vein-edge': 'Vein edge', 'off-vein': 'Off vein' } as const;
const words = (id: string) => id.replaceAll('-', ' ');
const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

interface Plot {
  readonly x: number;
  readonly y: number;
}

type Scan = ScanView['scans'][number];

/** The readings at a plot, oldest first, and the sample taken there, if any. */
function plotFacts(scan: ScanView, plot: Plot) {
  const at = (p: Plot) => p.x === plot.x && p.y === plot.y;
  return {
    readings: scan.scans.filter(at).sort((a, b) => a.n - b.n),
    sample: scan.samples.find(at) ?? null,
    best: scan.struck.filter((d) => at(d.bestPlot)),
    region: scan.regions === null ? null : (scan.regions[plot.y * scan.columns + plot.x] ?? null),
  };
}

const reading = (s: Scan) => `${BAND_NAMES[s.band]} ${s.reading.toFixed(1)}`;

/** What a plot says to a screen reader: where it is, its region and everything found there. */
export function plotLabel(scan: ScanView, plot: Plot): string {
  const { readings, sample, best, region } = plotFacts(scan, plot);
  const parts = [`Plot ${plot.x}, ${plot.y}`];
  if (region !== null) parts.push(`region ${region}`);
  parts.push(
    readings.length === 0 ? 'no readings' : `readings: ${readings.map(reading).join(', ')}`,
  );
  if (sample !== null) parts.push(`Core Sample: ${RESULT_NAMES[sample.result].toLowerCase()}`);
  for (const d of best) parts.push(`best plot for ${words(d.material)}`);
  return parts.join('; ');
}

export function ScanBoard({
  galaxyId,
  systemId,
  body,
  scan,
}: {
  readonly galaxyId: string;
  readonly systemId: string;
  readonly body: KnownBody;
  readonly scan: ScanView;
}) {
  const [selected, setSelected] = useState<Plot>({ x: 0, y: 0 });
  const [band, setBand] = useState<ScanBand>('metals');
  const cells = useRef(new Map<string, HTMLButtonElement>());
  const { run, busy, error } = useSystemCommand(galaxyId);
  const strongest = Math.max(1, ...scan.scans.map((s) => s.reading));
  const facts = plotFacts(scan, selected);
  const target = { systemId, bodyId: body.id, x: selected.x, y: selected.y };
  const out = scan.remaining === 0;

  function move(event: KeyboardEvent, plot: Plot) {
    const step: Record<string, Plot> = {
      ArrowLeft: { x: -1, y: 0 },
      ArrowRight: { x: 1, y: 0 },
      ArrowUp: { x: 0, y: -1 },
      ArrowDown: { x: 0, y: 1 },
    };
    const d = step[event.key];
    if (d === undefined) return;
    event.preventDefault();
    const next = {
      x: Math.min(scan.columns - 1, Math.max(0, plot.x + d.x)),
      y: Math.min(scan.rows - 1, Math.max(0, plot.y + d.y)),
    };
    setSelected(next);
    cells.current.get(`${next.x},${next.y}`)?.focus();
  }

  const regionAt = (x: number, y: number) =>
    scan.regions === null ? null : (scan.regions[y * scan.columns + x] ?? null);

  return (
    <section className={styles.board} aria-label={`Scan board of ${body.designation}`}>
      <h3 className={styles.subhead}>Scan board</h3>
      <p className={styles.meta}>
        {`${plural(scan.remaining, 'Scan Point')} of ${scan.budget} left. Choose a plot with the mouse or the arrow keys.`}
      </p>
      <div
        role="grid"
        aria-label={`Plots of ${body.designation}`}
        className={styles.grid}
        style={{ gridTemplateColumns: `repeat(${scan.columns}, minmax(2.75rem, 1fr))` }}
      >
        {Array.from({ length: scan.rows }, (_, y) => (
          <div role="row" key={y} className={styles.row}>
            {Array.from({ length: scan.columns }, (_, x) => {
              const here = plotFacts(scan, { x, y });
              const last = here.readings.at(-1);
              const isSelected = selected.x === x && selected.y === y;
              const classes = [
                styles.cell,
                isSelected ? styles.selected : undefined,
                regionAt(x + 1, y) !== null && regionAt(x + 1, y) !== here.region
                  ? styles.borderRight
                  : undefined,
                regionAt(x, y + 1) !== null && regionAt(x, y + 1) !== here.region
                  ? styles.borderBottom
                  : undefined,
              ]
                .filter(Boolean)
                .join(' ');
              return (
                <div role="gridcell" key={x} aria-selected={isSelected}>
                  <button
                    type="button"
                    ref={(el) => {
                      if (el === null) cells.current.delete(`${x},${y}`);
                      else cells.current.set(`${x},${y}`, el);
                    }}
                    className={classes}
                    tabIndex={isSelected ? 0 : -1}
                    aria-label={plotLabel(scan, { x, y })}
                    style={
                      last === undefined
                        ? undefined
                        : { ['--strength' as string]: String(last.reading / strongest) }
                    }
                    onClick={() => setSelected({ x, y })}
                    onKeyDown={(e) => move(e, { x, y })}
                  >
                    {last !== undefined && (
                      <span className={styles.reading}>
                        {last.reading.toFixed(1)}
                        <span className={styles.band}>{BAND_NAMES[last.band].charAt(0)}</span>
                      </span>
                    )}
                    {here.readings.length > 1 && (
                      <span className={styles.more}>{`+${here.readings.length - 1}`}</span>
                    )}
                    {here.sample !== null && (
                      <span className={styles.sample}>{RESULT_NAMES[here.sample.result]}</span>
                    )}
                    {here.best.length > 0 && <span className={styles.best}>Best</span>}
                  </button>
                </div>
              );
            })}
          </div>
        ))}
      </div>
      <p className={styles.legend}>
        Each reading shows its strength and band (M, V, B, E); a darker shade is a stronger reading.
        +N marks more readings on the plot.
      </p>

      <div className={styles.controls}>
        <p aria-live="polite">
          <strong>{`Plot ${selected.x}, ${selected.y}`}</strong>
          {facts.region === null ? '' : `, region ${facts.region}`}
          {facts.readings.length > 0
            ? `: ${facts.readings.map(reading).join(', ')}`
            : ': no readings yet'}
          {facts.sample === null ? '' : `; Core Sample: ${RESULT_NAMES[facts.sample.result]}`}
        </p>
        <Select
          label="Band"
          value={band}
          onChange={(value) => setBand(value as ScanBand)}
          options={SCAN_BANDS.map((b) => ({ value: b, label: BAND_NAMES[b] }))}
        />
        <div className={styles.actions}>
          <Button
            busy={busy}
            disabled={out}
            onClick={() =>
              void run({ type: 'start-task', kind: 'place-scan', params: { ...target, band } })
            }
          >
            Place a Scan Point
          </Button>
          <span className={styles.meta}>{`${duration(scan.scanDuration)} base · Telemetry`}</span>
        </div>
        <div className={styles.actions}>
          <Button
            busy={busy}
            disabled={out}
            onClick={() => void run({ type: 'start-task', kind: 'core-sample', params: target })}
          >
            Take a Core Sample
          </Button>
          <span className={styles.meta}>
            {`Uses one Scan Point · ${duration(scan.sampleDuration)} base · Science`}
          </span>
        </div>
        {out && <p className={styles.meta}>No Scan Points left on this body.</p>}
        {error !== undefined && (
          <p role="alert" className={styles.error}>
            {error}
          </p>
        )}
      </div>

      <NoiseLine scan={scan} />

      {scan.struck.length > 0 && (
        <div>
          <h4 className={styles.subhead}>Struck on their cores</h4>
          <ul className={styles.list}>
            {scan.struck.map((d) => (
              <li key={d.id}>
                {`${words(d.material)}: exactly ${Math.round(d.amount).toLocaleString('en-US')} kg in region ${d.regionId}, best plot ${d.bestPlot.x}, ${d.bestPlot.y}`}
                {d.kind === 'vein' ? '' : ` (${words(d.kind)})`}
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}

const duration = (d: GameDuration) => formatGameDuration(d);

/** Each band's reading noise, and where a Signature Profile reduces it. */
function NoiseLine({ scan }: { readonly scan: ScanView }) {
  const reduced = scan.bands.filter((b) => b.profileFactor < 1);
  return (
    <div className={styles.noise}>
      <p className={styles.meta}>
        {`Reading noise: ${scan.bands.map((b) => `${BAND_NAMES[b.band]} ±${b.noise}`).join(', ')}.`}
      </p>
      {reduced.map((b) => (
        <p key={b.band}>
          {`Signature Profile: noise reduced in ${BAND_NAMES[b.band]} (×${b.profileFactor}).`}
        </p>
      ))}
    </div>
  );
}
