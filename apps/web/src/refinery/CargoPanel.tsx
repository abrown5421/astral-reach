// The Cargo panel (AR-0161; 0038, 0060 40j, 0074): the vessel's cargo hold by category, and the
// fabrication board, where Mining and Refining refines materials and Engineering builds components
// from recipes. Every number comes from the `stockpiles` and `fabrication` view parts; every action
// is a command (architecture rule 3).
import {
  FabricationPartSchema,
  MATERIAL_CATEGORIES,
  MATERIAL_CATEGORY_NAMES,
  StockpilesPartSchema,
  type FabricationPart,
  type StockpilesPart,
} from '@astral-reach/sim';
import { useState } from 'react';
import type { LoadedView } from '../galaxy/view-api';
import type { PanelContext, PanelOverview } from '../hud/panels';
import { useSystemCommand } from '../system/use-command';
import { Button, NumberField, Panel, Table } from '../ui';
import { formatNumber } from '../widgets';
import { QueueList } from './QueueList';
import styles from './Refinery.module.css';

type Item = StockpilesPart['vessel']['items'][number];
type Recipe = FabricationPart['recipes'][number];

export function stockpilesOf(loaded: LoadedView): StockpilesPart | null {
  const parsed = StockpilesPartSchema.safeParse(loaded.view.parts['stockpiles']);
  return parsed.success ? parsed.data : null;
}

export function fabricationOf(loaded: LoadedView): FabricationPart | null {
  const parsed = FabricationPartSchema.safeParse(loaded.view.parts['fabrication']);
  return parsed.success ? parsed.data : null;
}

const kg = (n: number) => `${formatNumber(Math.round(n * 1000) / 1000)} kg`;
const minutes = (ms: number) => `${String(Math.round(ms / 60_000))} min`;

/** The Overview card: how full the hold is. */
export function cargoOverview({ loaded }: PanelContext): PanelOverview {
  const part = stockpilesOf(loaded);
  if (part === null) return { headline: 'No cargo readings.' };
  const { used, capacity, free } = part.vessel;
  return {
    headline: `Cargo hold: ${kg(used)} of ${kg(capacity)}.`,
    attention:
      free === 0
        ? [{ id: 'hold-full', tone: 'warning', text: 'The cargo hold is full: mining stops.' }]
        : [],
  };
}

export function CargoPanel({ galaxyId, loaded }: PanelContext) {
  const stock = stockpilesOf(loaded);
  const fabrication = fabricationOf(loaded);
  return (
    <div className={styles.stack}>
      {stock === null ? (
        <Panel title="Cargo">
          <p>No cargo readings.</p>
        </Panel>
      ) : (
        <Hold part={stock} />
      )}
      {fabrication !== null && <Fabrication galaxyId={galaxyId} part={fabrication} />}
      <QueueList
        loaded={loaded}
        kinds={['refine-material', 'build-component', 'mine-deposit']}
        title="Fabrication queue"
      />
    </div>
  );
}

function Hold({ part }: { part: StockpilesPart }) {
  const { used, capacity, free, items } = part.vessel;
  const categories = MATERIAL_CATEGORIES.filter((c) => items.some((i) => i.category === c));
  return (
    <Panel title="Cargo">
      <p className={styles.meter}>
        {`${kg(used)} of ${kg(capacity)} in use, ${kg(free)} free.`}{' '}
        <meter min={0} max={capacity} value={used} aria-label="Cargo hold in use" />
      </p>
      {categories.length === 0 ? (
        <p className={styles.lead}>The hold is empty. Mine a deposit to fill it.</p>
      ) : (
        categories.map((category) => (
          <Table<Item>
            key={category}
            caption={MATERIAL_CATEGORY_NAMES[category]}
            rowKey={(i) => i.id}
            rows={items.filter((i) => i.category === category)}
            columns={[
              { key: 'name', header: 'Material', cell: (i) => i.name },
              { key: 'tier', header: 'Tier', cell: (i) => TIER_NAMES[i.tier] },
              { key: 'kg', header: 'Aboard', numeric: true, cell: (i) => kg(i.kg) },
            ]}
          />
        ))
      )}
    </Panel>
  );
}

const TIER_NAMES: Readonly<Record<Item['tier'], string>> = {
  raw: 'Raw',
  refined: 'Refined',
  component: 'Component',
};

function Fabrication({ galaxyId, part }: { galaxyId: string; part: FabricationPart }) {
  const { run, busy, error } = useSystemCommand(galaxyId);
  const [batches, setBatches] = useState<Record<string, number | null>>({});
  const available = part.recipes.filter((r) => r.available);
  return (
    <Panel title="Fabrication">
      <p className={styles.lead}>
        Mining and Refining refines materials; Engineering builds components. Where a material has
        more than one product, pick the recipe.
      </p>
      <Table<Recipe>
        caption="Recipes on the vessel"
        rowKey={(r) => r.id}
        rows={available}
        columns={[
          { key: 'name', header: 'Recipe', cell: (r) => r.name },
          {
            key: 'inputs',
            header: 'Takes',
            cell: (r) => r.inputs.map((i) => `${kg(i.kg)} ${i.name}`).join(', '),
          },
          { key: 'output', header: 'Makes', cell: (r) => `${kg(r.output.kg)} ${r.output.name}` },
          { key: 'time', header: 'Batch time', cell: (r) => minutes(r.time) },
          {
            key: 'department',
            header: 'Run by',
            cell: (r) => (r.kind === 'build-component' ? 'Engineering' : 'Mining and Refining'),
          },
          {
            key: 'run',
            header: 'Batches',
            cell: (r) => {
              const n = r.id in batches ? (batches[r.id] ?? null) : 1;
              return (
                <div className={styles.row}>
                  <NumberField
                    label={`Batches of ${r.name}`}
                    hint={`${String(r.batchesOnHand)} on hand`}
                    min={1}
                    max={part.mostBatches}
                    value={n}
                    onChange={(value) => setBatches({ ...batches, [r.id]: value })}
                    disabled={busy}
                  />
                  <Button
                    variant="ghost"
                    disabled={busy || n === null || r.batchesOnHand < n}
                    onClick={() =>
                      void run({
                        type: 'start-task',
                        kind: r.kind,
                        params: { recipe: r.id, batches: n ?? 1 },
                      })
                    }
                  >
                    {`Start: ${r.name}`}
                  </Button>
                </div>
              );
            },
          },
        ]}
      />
      {error !== undefined && (
        <p role="alert" className={styles.error}>
          {error}
        </p>
      )}
    </Panel>
  );
}
