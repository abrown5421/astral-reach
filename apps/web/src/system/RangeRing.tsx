// The Local Star Chart's drawing (AR-0152): the vessel's system at the center, the jump drive's
// range as a ring, and each star in range where it lies. The table beside it carries the same stars
// for screen readers and keyboards; the drawing is a picture of it.
import type { StarChartPart } from '@astral-reach/sim';
import styles from './SystemPanel.module.css';

type Chart = NonNullable<StarChartPart>;

const SIZE = 240;
const PAD = 16;

export function RangeRing({
  chart,
  jumpingTo,
}: {
  readonly chart: Chart;
  readonly jumpingTo: string | null;
}) {
  const r = SIZE / 2 - PAD;
  const scale = r / chart.range;
  return (
    <svg
      className={styles.ring}
      viewBox={`${String(-SIZE / 2)} ${String(-SIZE / 2)} ${String(SIZE)} ${String(SIZE)}`}
      role="img"
      aria-label={`Jump range: ${String(chart.range)} light-years, ${String(chart.stars.length)} stars within it.`}
    >
      <circle className={styles.ringEdge} cx={0} cy={0} r={r} />
      <circle className={styles.ringHome} cx={0} cy={0} r={4} />
      {chart.stars.map((s) => (
        <circle
          key={s.systemId}
          className={s.systemId === jumpingTo ? styles.ringTarget : styles.ringStar}
          cx={s.offset.x * scale}
          cy={s.offset.y * scale}
          r={s.systemId === jumpingTo ? 5 : 3}
        >
          <title>{`${s.code}, ${String(s.distance)} ly`}</title>
        </circle>
      ))}
    </svg>
  );
}
