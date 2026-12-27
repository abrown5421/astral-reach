// The component gallery (AR-0050), in dev builds only: every base component in each of its states.
import { useState } from 'react';
import {
  Button,
  Checkbox,
  ConfirmDialog,
  EmptyState,
  ErrorState,
  LoadingState,
  Notice,
  NumberField,
  Panel,
  Select,
  Table,
  Tabs,
  TextField,
  useToast,
} from '../ui';
import styles from './GalleryPage.module.css';

interface Ore {
  readonly name: string;
  readonly tons: number;
}

const ORE: readonly Ore[] = [
  { name: 'Nutrillium', tons: 12 },
  { name: 'Iron', tons: 40 },
  { name: 'Silicates', tons: 7 },
];

export function GalleryPage() {
  const [name, setName] = useState('');
  const [probes, setProbes] = useState<number | null>(2);
  const [order, setOrder] = useState('survey');
  const [estimates, setEstimates] = useState(true);
  const [tab, setTab] = useState('systems');
  const [dialogOpen, setDialogOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const toast = useToast();

  return (
    <main className={styles.page}>
      <h1>Component gallery</h1>

      <section className={styles.section}>
        <h2>Button</h2>
        <div className={styles.row}>
          <Button variant="primary">Primary</Button>
          <Button>Secondary</Button>
          <Button variant="danger">Danger</Button>
          <Button variant="ghost">Ghost</Button>
        </div>
        <div className={styles.row}>
          <Button variant="primary" disabled>
            Disabled
          </Button>
          <Button variant="primary" busy busyLabel="Launching…">
            Busy
          </Button>
          <Button
            busy={busy}
            busyLabel="Working…"
            onClick={() => {
              setBusy(true);
              setTimeout(() => setBusy(false), 2000);
            }}
          >
            Press to go busy for 2 seconds
          </Button>
        </div>
      </section>

      <section className={styles.section}>
        <h2>Fields</h2>
        <div className={styles.column}>
          <TextField
            label="Commander name"
            hint="Shown to other Commanders"
            value={name}
            onChange={setName}
          />
          <TextField
            label="Fleet name"
            value="An overly long fleet name"
            onChange={() => {}}
            error="At most 20 characters"
          />
          <TextField label="Disabled field" value="Locked" onChange={() => {}} disabled />
          <NumberField
            label="Probes"
            hint="Arrow keys step from 0 to 5"
            min={0}
            max={5}
            value={probes}
            onChange={setProbes}
          />
          <Select
            label="Order"
            value={order}
            onChange={setOrder}
            options={[
              { value: 'survey', label: 'Survey' },
              { value: 'mine', label: 'Mine' },
              { value: 'hold', label: 'Hold position' },
            ]}
          />
          <Checkbox
            label="Show estimates"
            hint="Ranges instead of exact values"
            checked={estimates}
            onChange={setEstimates}
          />
          <Checkbox label="Disabled checkbox" checked={false} onChange={() => {}} disabled />
        </div>
      </section>

      <section className={styles.section}>
        <h2>Panel</h2>
        <Panel title="Cargo" actions={<Button variant="ghost">Unload</Button>}>
          <p>The hold carries what the jump drive allows.</p>
        </Panel>
      </section>

      <section className={styles.section}>
        <h2>Tabs</h2>
        <Tabs
          label="Survey views"
          selected={tab}
          onSelect={setTab}
          tabs={[
            { id: 'systems', label: 'Systems', content: <p>Systems in range.</p> },
            { id: 'bodies', label: 'Bodies', content: <p>Bodies in this system.</p> },
            { id: 'ore', label: 'Ore', content: <p>Ore found so far.</p> },
          ]}
        />
      </section>

      <section className={styles.section}>
        <h2>Confirm dialog</h2>
        <Button variant="danger" onClick={() => setDialogOpen(true)}>
          Abandon outpost…
        </Button>
        <ConfirmDialog
          open={dialogOpen}
          title="Abandon the outpost?"
          confirmLabel="Abandon"
          danger
          onConfirm={() => {
            setDialogOpen(false);
            toast({ tone: 'success', title: 'Outpost abandoned' });
          }}
          onCancel={() => setDialogOpen(false)}
        >
          <p>Its stores are lost. This can't be undone.</p>
        </ConfirmDialog>
      </section>

      <section className={styles.section}>
        <h2>Notice and Toast</h2>
        <div className={styles.column}>
          <Notice tone="info" title="Survey readouts are in." />
          <Notice tone="success" title="Course plotted." />
          <Notice tone="warning" title="NT-8 is low.">
            Restock before the next jump.
          </Notice>
          <Notice tone="danger" title="The jump drive is damaged." />
        </div>
        <div className={styles.row}>
          <Button onClick={() => toast({ tone: 'info', title: 'A probe returned.' })}>
            Info toast
          </Button>
          <Button onClick={() => toast({ tone: 'success', title: 'Course plotted.' })}>
            Success toast
          </Button>
          <Button onClick={() => toast({ tone: 'warning', title: 'NT-8 is low.' })}>
            Warning toast
          </Button>
          <Button
            onClick={() =>
              toast({ tone: 'danger', title: 'The jump failed.', body: 'Stays until dismissed.' })
            }
          >
            Danger toast
          </Button>
        </div>
      </section>

      <section className={styles.section}>
        <h2>Table</h2>
        <Table
          caption="Ore in the hold"
          columns={[
            { key: 'name', header: 'Ore', cell: (row: Ore) => row.name },
            { key: 'tons', header: 'Tons', cell: (row: Ore) => row.tons, numeric: true },
          ]}
          rows={ORE}
          rowKey={(row) => row.name}
        />
        <Table
          caption="Empty hold"
          columns={[]}
          rows={[]}
          rowKey={() => ''}
          empty="The hold is empty."
        />
      </section>

      <section className={styles.section}>
        <h2>Loading, Empty and Error states</h2>
        <div className={styles.row}>
          <LoadingState label="Loading the view…" />
          <EmptyState title="No probes">Build one at a shipyard.</EmptyState>
          <ErrorState
            message="The view didn't load."
            requestId="6b1f7a52-0c1e-4d3a-9a57-1f2b3c4d5e6f"
            onRetry={() => toast({ title: 'Retrying.' })}
          />
        </div>
      </section>
    </main>
  );
}
