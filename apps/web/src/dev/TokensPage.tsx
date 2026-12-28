// The token reference page (AR-0049, AR-0377), in dev builds only: the Cold Steel color scales and
// semantic tokens, the type roles, and each declared contrast pair with its ratio and whether it
// meets WCAG AA.
import { CONTRAST_PAIRS, colorTokens, contrastRatio } from '../styles/contrast';
import tokensCss from '../styles/tokens.css?raw';
import styles from './TokensPage.module.css';

const tokens = colorTokens(tokensCss);

/** Color families, in the order the style guide lists them. */
const FAMILIES: readonly (readonly [string, string])[] = [
  ['Steel', '--steel-'],
  ['Vacuum', '--vacuum-'],
  ['Imperial gold', '--gold-'],
  ['Signals', '--signal-'],
  ['Nutrillium', '--nutrillium-'],
  ['Semantic', '--color-'],
];

/** The typography standard's roles (0118), each with its token, weight and a sample. */
const TYPE_ROLES: readonly {
  readonly role: string;
  readonly family: string;
  readonly weight: string;
  readonly upper: boolean;
  readonly sample: string;
}[] = [
  {
    role: 'Game title',
    family: '--font-display',
    weight: '--font-weight-heavy',
    upper: true,
    sample: 'Astral Reach',
  },
  {
    role: 'A.R.I. identity',
    family: '--font-display',
    weight: '--font-weight-bold',
    upper: true,
    sample: 'Astral Reach Institute',
  },
  {
    role: 'Section heading',
    family: '--font-interface',
    weight: '--font-weight-bold',
    upper: true,
    sample: 'Colonial administration',
  },
  {
    role: 'Panel heading',
    family: '--font-interface',
    weight: '--font-weight-medium',
    upper: true,
    sample: 'Departments',
  },
  {
    role: 'Button',
    family: '--font-interface',
    weight: '--font-weight-bold',
    upper: true,
    sample: 'Commission starship',
  },
  {
    role: 'Narrative',
    family: '--font-body',
    weight: '--font-weight-normal',
    upper: false,
    sample: 'Seven holdings across three systems report normal operation.',
  },
  {
    role: 'Data',
    family: '--font-data',
    weight: '--font-weight-normal',
    upper: false,
    sample: 'SECTOR 04.218.006 · NT-9 14,280',
  },
];

export function TokensPage() {
  return (
    <main className={styles.page}>
      <h1>Design tokens</h1>
      {FAMILIES.map(([family, prefix]) => (
        <section key={family}>
          <h2>{family}</h2>
          <div className={styles.grid}>
            {[...tokens.entries()]
              .filter(([name]) => name.startsWith(prefix))
              .map(([name, hex]) => (
                <div key={name} className={styles.swatch}>
                  <div className={styles.chip} style={{ background: `var(${name})` }} />
                  <span className={styles.name}>{name}</span>
                  <span className={styles.hex}>{hex}</span>
                </div>
              ))}
          </div>
        </section>
      ))}
      <h2>Type roles</h2>
      <table className={styles.table}>
        <tbody>
          {TYPE_ROLES.map(({ role, family, weight, upper, sample }) => (
            <tr key={role}>
              <th scope="row">{role}</th>
              <td className={styles.name}>{family}</td>
              <td>
                <span
                  className={upper ? styles.upper : undefined}
                  style={{ fontFamily: `var(${family})`, fontWeight: `var(${weight})` }}
                >
                  {sample}
                </span>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <h2>Contrast pairs</h2>
      <table className={styles.table}>
        <thead>
          <tr>
            <th scope="col">Sample</th>
            <th scope="col">Foreground</th>
            <th scope="col">Background</th>
            <th scope="col">Ratio</th>
            <th scope="col">WCAG AA</th>
          </tr>
        </thead>
        <tbody>
          {CONTRAST_PAIRS.map(({ foreground, background, minimum }) => {
            const ratio = contrastRatio(tokens.get(foreground) ?? '', tokens.get(background) ?? '');
            const passes = ratio >= minimum;
            return (
              <tr key={`${foreground} ${background}`}>
                <td>
                  <span
                    className={styles.sample}
                    style={{ color: `var(${foreground})`, background: `var(${background})` }}
                  >
                    Aa
                  </span>
                </td>
                <td className={styles.name}>{foreground}</td>
                <td className={styles.name}>{background}</td>
                <td>{ratio.toFixed(2)}:1</td>
                <td className={passes ? styles.pass : styles.fail}>
                  {passes ? `Pass (${minimum}:1)` : `Fail (needs ${minimum}:1)`}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </main>
  );
}
