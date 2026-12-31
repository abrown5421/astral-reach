// A spectrum readout as a bar chart (AR-0161; 0060 40a): each behavior's share of a batch's output,
// NT-1 to NT-9. The bars are drawn for sighted players and the same numbers are its accessible name
// and a visible line, so nothing depends on seeing the chart (0092).
import { behaviorLabel, type NutrilliumId } from '@astral-reach/sim';
import styles from './Refinery.module.css';

export interface SpectrumLine {
  readonly behavior: NutrilliumId;
  readonly share: number;
}

const percent = (share: number) => `${String(Math.round(share * 100))}%`;

/** "NT-7 62%, NT-8 14%, NT-9 3%": the largest shares first, the rest summed up. */
export function spectrumText(spectrum: readonly SpectrumLine[]): string {
  const top = [...spectrum].sort((a, b) => b.share - a.share).slice(0, 3);
  return top.map((l) => `${l.behavior.toUpperCase()} ${percent(l.share)}`).join(', ');
}

const WIDTH = 12;
const GAP = 3;
const HEIGHT = 40;

export function SpectrumChart({
  spectrum,
  highlight,
}: {
  spectrum: readonly SpectrumLine[];
  highlight: NutrilliumId;
}) {
  const label = `Spectrum: ${spectrum.map((l) => `${behaviorLabel(l.behavior)} ${percent(l.share)}`).join(', ')}`;
  return (
    <div className={styles.spectrum}>
      <svg
        role="img"
        aria-label={label}
        width={spectrum.length * (WIDTH + GAP)}
        height={HEIGHT + 12}
        viewBox={`0 0 ${String(spectrum.length * (WIDTH + GAP))} ${String(HEIGHT + 12)}`}
      >
        {spectrum.map((l, i) => {
          const h = Math.max(1, l.share * HEIGHT);
          return (
            <g key={l.behavior}>
              <rect
                x={i * (WIDTH + GAP)}
                y={HEIGHT - h}
                width={WIDTH}
                height={h}
                className={l.behavior === highlight ? styles.barTarget : styles.bar}
              />
              <text x={i * (WIDTH + GAP) + WIDTH / 2} y={HEIGHT + 10} className={styles.barLabel}>
                {String(i + 1)}
              </text>
            </g>
          );
        })}
      </svg>
      <span className={styles.spectrumText}>{spectrumText(spectrum)}</span>
    </div>
  );
}
