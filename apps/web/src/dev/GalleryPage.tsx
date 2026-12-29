// The component gallery (AR-0050, AR-0378), in dev builds only: every base component in each of its
// states, in the Cold Steel style (0118).
import {
  DEFAULT_INSIGNIA,
  INSIGNIA_PARTS,
  type Insignia as InsigniaData,
  type InsigniaLayer,
} from '@astral-reach/sim';
import { useState } from 'react';
import {
  AriDispatch,
  Button,
  ButtonLink,
  Checkbox,
  ConfirmDialog,
  EmptyState,
  ErrorState,
  Icon,
  LoadingState,
  Notice,
  NumberField,
  Panel,
  Select,
  Sidebar,
  Table,
  Tabs,
  TextField,
  useToast,
} from '../ui';
import { Avatar } from '../brand/Avatar';
import { Insignia } from '../brand/Insignia';
import { SoundPanel } from '../account/SoundPanel';
import { Starfield } from '../brand/Starfield';
import { CATALOG, CATEGORIES, CATEGORY_LABEL, CUE_IDS, playCue, resolveCue } from '../sound';
import { Amount, EventList, GameDateDisplay, Range, Timer } from '../widgets';
import styles from './GalleryPage.module.css';

const MINUTE = 60_000;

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
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const toast = useToast();
  // A pretend view that arrived when the page opened: its server time is the browser's.
  const [view] = useState(() => {
    const now = Date.now();
    return { asOf: now, receivedAt: now };
  });

  return (
    <main className={styles.page}>
      <h1>Component gallery</h1>

      <section className={styles.section}>
        <h2>Button</h2>
        <div className={styles.row}>
          <Button>View colony</Button>
          <Button variant="primary">Plot course</Button>
          <Button variant="exceptional">Commission starship</Button>
          <Button variant="secondary">Return to command</Button>
          <Button variant="danger">Declare independence</Button>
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
        <div className={styles.stack}>
          <Panel title="Cargo" actions={<Button variant="ghost">Unload</Button>}>
            <p>Standard: the hold carries what the jump drive allows.</p>
          </Panel>
          <Panel title="Colonial administration" variant="framed">
            <p>Framed: an important panel, with cut corners and a gold registration mark.</p>
          </Panel>
          <Panel title="Milestone available" variant="exceptional">
            <p>Exceptional: requirements fulfilled. Gold marks what truly matters.</p>
          </Panel>
        </div>
      </section>

      <section className={styles.section}>
        <h2>Icons</h2>
        <div className={styles.row}>
          {(['info', 'success', 'warning', 'danger', 'close', 'lock'] as const).map((name) => (
            <span key={name} className={styles.iconSample}>
              <Icon name={name} size={20} /> {name}
            </span>
          ))}
        </div>
      </section>

      <section className={styles.section}>
        <h2>A.R.I. dispatch</h2>
        <AriDispatch
          reference="ARI-0080"
          subject="Formal review of your standing"
          issued="Year 3, month 4, day 12"
          responseRequired
          actions={
            <>
              <Button variant="secondary">Review later</Button>
              <Button variant="exceptional">Review dispatch</Button>
            </>
          }
        >
          <p>
            Commander, your continued refusal to fill A.R.I. Orders has opened a formal review of
            your standing with the Institute.
          </p>
        </AriDispatch>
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
        <h2>Account menu</h2>
        <p>The initials Insignia at three sizes, a Sign in link, and the Sidebar (AR-0383).</p>
        <div className={styles.row}>
          <Avatar displayName="Commander Vale" size={24} />
          <Avatar displayName="Commander Vale" size={36} />
          <Avatar displayName="Nova" size={64} label="Insignia of Nova" />
          <ButtonLink to="/sign-in" variant="primary">
            Sign in
          </ButtonLink>
          <Button onClick={() => setSidebarOpen(true)}>Open the sidebar</Button>
        </div>
        <Sidebar
          open={sidebarOpen}
          title="Sidebar"
          onClose={() => setSidebarOpen(false)}
          footer={
            <Button variant="danger" onClick={() => setSidebarOpen(false)}>
              Sign out
            </Button>
          }
        >
          <p>Menus slide in from the right; Escape or the backdrop closes them.</p>
        </Sidebar>
      </section>

      <section className={styles.section}>
        <h2>Sound</h2>
        <p>
          Every Sound Cue (AR-0394, 0122). Click anywhere first: browsers keep audio locked until
          then. A cue with no file plays its fallback, shown after the arrow.
        </p>
        <SoundPanel />
        {CATEGORIES.map((category) => (
          <div key={category}>
            <h3>{CATEGORY_LABEL[category]}</h3>
            <div className={styles.row}>
              {CUE_IDS.filter((cue) => CATALOG[cue].category === category).map((cue) => {
                const plays = resolveCue(cue);
                return (
                  <button
                    key={cue}
                    type="button"
                    className={styles.cue}
                    onClick={() => {
                      playCue(cue);
                    }}
                  >
                    {cue}
                    {plays !== cue && <span> → {plays ?? 'silent'}</span>}
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </section>

      <section className={styles.section}>
        <h2>Sign-in backdrop</h2>
        <p>The starfield behind the sign-in pages, still and animated (AR-0399, 0123).</p>
        <div className={styles.row}>
          <figure className={styles.backdrop}>
            <Starfield horizon />
            <figcaption>Still</figcaption>
          </figure>
          <figure className={styles.backdrop}>
            <Starfield horizon animated />
            <figcaption>Animated</figcaption>
          </figure>
        </div>
      </section>

      <section className={styles.section}>
        <h2>Insignia</h2>
        <p>
          Every frame, field and symbol (AR-0386), drawn with the default colors. Below 40 px the
          field pattern and inner rings drop out.
        </p>
        <div className={styles.row}>
          {[24, 36, 48, 64, 160, 256].map((size) => (
            <Insignia key={size} insignia={SAMPLE_INSIGNIA} displayName="Nova" size={size} />
          ))}
        </div>
        {(['frame', 'field', 'symbol'] as const).map((layer) => (
          <div key={layer}>
            <h3>{LAYER_TITLES[layer]}</h3>
            <div className={styles.row}>
              {INSIGNIA_PARTS.filter((part) => part.layer === layer).map((part) => (
                <figure key={part.id} className={styles.part}>
                  <Insignia insignia={withPart(layer, part.id)} displayName="Nova" size={64} />
                  <figcaption>{part.name}</figcaption>
                </figure>
              ))}
            </div>
          </div>
        ))}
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
        <h2>Game display widgets</h2>
        <div className={styles.row}>
          <Timer
            label="Survey of Tarsis II"
            endsAt={view.asOf + 2 * MINUTE + 5_000}
            {...view}
            onDone={() => toast({ tone: 'success', title: 'The survey timer reached zero.' })}
          />
          <Timer label="Jump" endsAt={view.asOf + 2 * 24 * 60 * MINUTE} {...view} />
          <Timer label="Finished repair" endsAt={view.asOf - 1} {...view} />
        </div>
        <div className={styles.column}>
          <span>
            Game date:{' '}
            <GameDateDisplay date={{ year: 3, month: 4, day: 12, hour: 14, dayOfYear: 102 }} />
          </span>
          <span>
            Amounts: <Amount value={24.96} unit="kg" />,{' '}
            <Amount value={1} unit={{ one: 'Medpac', other: 'Medpacs' }} />,{' '}
            <Amount value={1250} unit="A.R.I. Credits" />
          </span>
          <span>
            Ranges: <Range estimate={{ kind: 'exact', value: 4 }} unit="kg" />,{' '}
            <Range
              estimate={{ kind: 'range', min: 3, max: 5 }}
              unit={{ one: 'frigate', other: 'frigates' }}
            />
            , <Range estimate={{ kind: 'likely', guess: 'frigates' }} />,{' '}
            <Range estimate={{ kind: 'unknown' }} />
          </span>
        </div>
        <Panel title="Readouts">
          <EventList
            label="Readouts"
            events={[
              {
                id: 'e1',
                kind: 'survey-started',
                at: view.asOf - 3 * MINUTE,
                gameDate: { year: 3, month: 4, day: 10, hour: 2, dayOfYear: 100 },
                text: 'Survey of Tarsis II started.',
              },
              {
                id: 'e2',
                kind: 'nt8-low',
                at: view.asOf - 2 * MINUTE,
                gameDate: { year: 3, month: 4, day: 11, hour: 9, dayOfYear: 101 },
                text: 'NT-8 is low.',
                tone: 'warning',
              },
              {
                id: 'e3',
                kind: 'survey-finished',
                at: view.asOf - MINUTE,
                gameDate: { year: 3, month: 4, day: 12, hour: 14, dayOfYear: 102 },
                text: 'Survey of Tarsis II finished.',
                tone: 'success',
              },
            ]}
          />
        </Panel>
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

const SAMPLE_INSIGNIA: InsigniaData = {
  ...DEFAULT_INSIGNIA,
  frame: 'shield',
  field: 'quartered',
  symbol: 'ringed-planet',
};

const LAYER_TITLES: Readonly<Record<Exclude<InsigniaLayer, 'succession'>, string>> = {
  frame: 'Frames',
  field: 'Fields',
  symbol: 'Symbols',
};

/** The default Insignia with one part swapped. */
function withPart(layer: 'frame' | 'field' | 'symbol', id: string): InsigniaData {
  return { ...DEFAULT_INSIGNIA, [layer]: id };
}
