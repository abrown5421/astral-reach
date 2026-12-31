// Hunting from the body panel (AR-0171; 0046, AR-0166): a ground-surveyed body's huntable species,
// with a hunt for the Hunting department and a Species Survey for Science, which learns its
// nutrition and whether it's toxic. Both are commands (architecture rule 3); the sim refuses a
// hunt the vessel can't make, and the refusal shows here.
import type { KnownBody } from '@astral-reach/sim';
import { useSystemCommand } from '../system/use-command';
import { Button, Table } from '../ui';
import styles from './Survival.module.css';

type Species = NonNullable<KnownBody['ground']>['species'][number];

const words = (s: string) => s.charAt(0).toUpperCase() + s.slice(1).replace(/-/g, ' ');
/** A species as listed until the writing layer names it: its form and its short ID ("Grazer sp1"). */
const label = (s: Species) => `${words(s.form)} ${s.id.slice(s.id.lastIndexOf(':') + 1)}`;

export function HuntingActions({ galaxyId, body }: { galaxyId: string; body: KnownBody }) {
  const { run, busy, error } = useSystemCommand(galaxyId);
  const huntable = body.ground?.species.filter((s) => s.huntable) ?? [];
  if (body.ground === null) return null;
  return (
    <div>
      <Table<Species>
        caption="Hunting"
        rowKey={(s) => s.id}
        rows={huntable}
        empty="Nothing here the Hunting department can hunt."
        columns={[
          { key: 'form', header: 'Species', cell: (s) => `${label(s)} (${words(s.habitat)})` },
          {
            key: 'actions',
            header: 'Actions',
            cell: (s) => (
              <div className={styles.row}>
                <Button
                  variant="ghost"
                  disabled={busy}
                  onClick={() =>
                    void run({
                      type: 'start-task',
                      kind: 'hunt',
                      params: { bodyId: body.id, speciesId: s.id },
                    })
                  }
                >
                  {`Hunt: ${label(s)}`}
                </Button>
                <Button
                  variant="ghost"
                  disabled={busy}
                  onClick={() =>
                    void run({
                      type: 'start-task',
                      kind: 'survey-species',
                      params: { bodyId: body.id, speciesId: s.id },
                    })
                  }
                >
                  {`Species Survey: ${label(s)}`}
                </Button>
              </div>
            ),
          },
        ]}
      />
      {error !== undefined && (
        <p role="alert" className={styles.error}>
          {error}
        </p>
      )}
    </div>
  );
}
