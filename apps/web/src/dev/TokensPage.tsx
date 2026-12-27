// The token reference page (AR-0049), in dev builds only: every color token, and each declared
// contrast pair with its ratio and whether it meets WCAG AA.
import { CONTRAST_PAIRS, colorTokens, contrastRatio } from '../styles/contrast';
import tokensCss from '../styles/tokens.css?raw';
import styles from './TokensPage.module.css';

const tokens = colorTokens(tokensCss);

export function TokensPage() {
  return (
    <main className={styles.page}>
      <h1>Design tokens</h1>
      <h2>Colors</h2>
      <div className={styles.grid}>
        {[...tokens.keys()].map((name) => (
          <div key={name} className={styles.swatch}>
            <div className={styles.chip} style={{ background: `var(${name})` }} />
            <span className={styles.name}>{name}</span>
          </div>
        ))}
      </div>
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
