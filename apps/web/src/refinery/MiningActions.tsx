// Mining from the body panel (AR-0161; 0038 67g, 0073): the deposits the Commander knows on the body
// the vessel orbits, how much of each accessible face is left, and a batch under each policy, with
// what it would bring in and how long the face would take to recover. From the `mining` view part;
// mining is a command (architecture rule 3).
import { MiningPartSchema, type MiningPart } from '@astral-reach/sim';
import type { LoadedView } from '../galaxy/view-api';
import { Button, Table } from '../ui';
import { formatGameDuration, formatNumber } from '../widgets';
import { useSystemCommand } from '../system/use-command';
import styles from './Refinery.module.css';

type Deposit = MiningPart['deposits'][number];

const POLICY_NAMES = { sustainable: 'Sustainable', strip: 'Strip' } as const;

export function miningOf(loaded: LoadedView): MiningPart | null {
  const parsed = MiningPartSchema.safeParse(loaded.view.parts['mining']);
  return parsed.success ? parsed.data : null;
}

/** Mining actions for a body: shown only while the vessel orbits it. */
export function MiningActions({
  galaxyId,
  loaded,
  bodyId,
}: {
  galaxyId: string;
  loaded: LoadedView;
  bodyId: string;
}) {
  const part = miningOf(loaded);
  const { run, busy, error } = useSystemCommand(galaxyId);
  if (part === null || part.bodyId !== bodyId) return null;
  return (
    <div>
      <Table<Deposit>
        caption="Mining"
        rowKey={(d) => d.depositId}
        rows={part.deposits}
        empty="No known deposits here yet: a Detailed Survey finds them."
        columns={[
          { key: 'name', header: 'Deposit', cell: (d) => d.name },
          {
            key: 'face',
            header: 'Face left',
            numeric: true,
            cell: (d) => `${String(Math.round(d.face * 100))}%`,
          },
          ...(['sustainable', 'strip'] as const).map((policy) => ({
            key: policy,
            header: POLICY_NAMES[policy],
            cell: (d: Deposit) => {
              const option = d.options.find((o) => o.policy === policy);
              if (option === undefined) return null;
              if (option.problem !== null) return option.problem;
              const recovery =
                option.recovery === null
                  ? 'never recovers'
                  : `recovers in ${formatGameDuration(option.recovery)}`;
              return (
                <Button
                  variant="ghost"
                  disabled={busy}
                  onClick={() =>
                    void run({
                      type: 'start-task',
                      kind: 'mine-deposit',
                      params: { bodyId, depositId: d.depositId, policy },
                    })
                  }
                >
                  {`Mine ${formatNumber(option.kg)} kg of ${d.name} (${POLICY_NAMES[policy].toLowerCase()}, ${recovery})`}
                </Button>
              );
            },
          })),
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
