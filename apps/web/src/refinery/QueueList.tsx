// What a panel's departments are working on (AR-0161): the running and queued tasks of some kinds,
// from the `departments` view part, so production and fabrication queues show where they're run.
import { DepartmentsPartSchema } from '@astral-reach/sim';
import type { LoadedView } from '../galaxy/view-api';
import { Panel } from '../ui';
import { Timer } from '../widgets';
import styles from './Refinery.module.css';

export function QueueList({
  loaded,
  kinds,
  title,
}: {
  loaded: LoadedView;
  kinds: readonly string[];
  title: string;
}) {
  const parsed = DepartmentsPartSchema.safeParse(loaded.view.parts['departments']);
  if (!parsed.success) return null;
  const wanted = new Set(kinds);
  const running = parsed.data.departments.flatMap((d) =>
    d.running
      .filter((t) => t.role === 'lead' && wanted.has(t.kind))
      .map((t) => ({ ...t, department: d.name })),
  );
  const queued = parsed.data.departments.flatMap((d) =>
    d.queue.filter((t) => wanted.has(t.kind)).map((t) => ({ ...t, department: d.name })),
  );
  return (
    <Panel title={title}>
      {running.length === 0 && queued.length === 0 ? (
        <p className={styles.lead}>Nothing running or queued.</p>
      ) : (
        <ul className={styles.plainList}>
          {running.map((t) => (
            <li key={t.id}>
              {`${t.name} (${t.department}): `}
              <Timer
                label={`${t.name} (${t.department})`}
                endsAt={t.endsAt}
                asOf={loaded.view.computedAt}
                receivedAt={loaded.receivedAt}
              />
            </li>
          ))}
          {queued.map((t, i) => (
            <li key={t.id}>{`${t.name} (${t.department}): queued, ${String(i + 1)} in line`}</li>
          ))}
        </ul>
      )}
    </Panel>
  );
}
