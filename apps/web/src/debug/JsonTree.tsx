// A collapsible JSON viewer for the raw galaxy state (AR-0061). Objects and arrays fold; the top
// level starts open.
import styles from './DebugPanel.module.css';

export function JsonTree({
  name,
  value,
  open = false,
}: {
  readonly name: string;
  readonly value: unknown;
  readonly open?: boolean;
}) {
  if (value === null || typeof value !== 'object') {
    return (
      <div className={styles.jsonLeaf}>
        <span className={styles.jsonKey}>{name}:</span> <code>{JSON.stringify(value)}</code>
      </div>
    );
  }
  const entries = Array.isArray(value)
    ? value.map((item, i) => [String(i), item] as const)
    : Object.entries(value);
  const size = Array.isArray(value) ? `[${entries.length}]` : `{${entries.length}}`;
  return (
    <details className={styles.jsonNode} open={open}>
      <summary>
        <span className={styles.jsonKey}>{name}</span>{' '}
        <span className={styles.jsonSize}>{size}</span>
      </summary>
      {entries.map(([key, child]) => (
        <JsonTree key={key} name={key} value={child} />
      ))}
    </details>
  );
}
