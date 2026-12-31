// The Nutrillium panel (AR-0152; 0017, 0060 40d): the stock of each behavior, containment and what
// spills past it, venting and the standing vent order, and the boosts. Every number comes from the
// `nutrillium` view part; venting and the vent order are commands (architecture rule 3).
import { NutrilliumPartSchema, type NutrilliumPart, type VentOrder } from '@astral-reach/sim';
import type { LoadedView } from '../galaxy/view-api';
import type { AttentionItem, PanelContext, PanelOverview } from '../hud/panels';
import { useSystemCommand } from '../system/use-command';
import { Button, Panel, Select, Table } from '../ui';
import { formatGameDuration, formatNumber } from '../widgets';

type Stock = NutrilliumPart['behaviors'][number];
type Boost = NutrilliumPart['boosts'][number];

export function nutrilliumPart(loaded: LoadedView): NutrilliumPart | null {
  const parsed = NutrilliumPartSchema.safeParse(loaded.view.parts['nutrillium']);
  return parsed.success ? parsed.data : null;
}

const kg = (n: number) => `${formatNumber(Math.round(n * 1000) / 1000)} kg`;

export const VENT_ORDER_LABELS: Readonly<Record<VentOrder, string>> = {
  keep: 'Keep everything',
  'vent-overflow': 'Vent what would not fit containment',
  'vent-all': 'Vent every unstable byproduct',
};

/** The Overview card: how much is held, and a warning when stock sits outside containment. */
export function nutrilliumOverview({ loaded }: PanelContext): PanelOverview {
  const part = nutrilliumPart(loaded);
  if (part === null) return { headline: 'No Nutrillium readings.' };
  const held = part.behaviors.reduce((sum, b) => sum + b.amount, 0);
  const attention: AttentionItem[] = [];
  if (part.overCapacity > 0) {
    attention.push({
      id: 'over-capacity',
      tone: 'warning',
      text: `${kg(part.overCapacity)} of unstable Nutrillium is outside containment: it is decaying and risks an incident. Vent it or line containment.`,
    });
  }
  return {
    headline: `${kg(held)} held; containment ${kg(part.used)} of ${kg(part.capacity)}.`,
    attention,
  };
}

export function NutrilliumPanel({ galaxyId, loaded }: PanelContext) {
  const part = nutrilliumPart(loaded);
  const { run, busy, error } = useSystemCommand(galaxyId);
  if (part === null) {
    return (
      <Panel title="Nutrillium">
        <p>No Nutrillium readings.</p>
      </Panel>
    );
  }
  return (
    <>
      <Panel title="Nutrillium">
        <p>
          Containment: {kg(part.used)} of {kg(part.capacity)} in use.
          {part.overCapacity > 0
            ? ` ${kg(part.overCapacity)} is outside it, decaying and risking an incident.`
            : ''}
        </p>
        <Table<Stock>
          caption="Stock by behavior"
          rowKey={(row) => row.id}
          rows={part.behaviors}
          columns={[
            {
              key: 'name',
              header: 'Behavior',
              cell: (row) => `NT-${String(row.number)} (${row.name})`,
            },
            { key: 'amount', header: 'Held', numeric: true, cell: (row) => kg(row.amount) },
            {
              key: 'contained',
              header: 'Contained',
              numeric: true,
              cell: (row) => (row.unstable ? kg(row.contained) : 'Stable'),
            },
            {
              key: 'outside',
              header: 'Outside',
              numeric: true,
              cell: (row) => (row.unstable ? kg(row.uncontained) : '—'),
            },
            {
              key: 'half-life',
              header: 'Half-life outside',
              cell: (row) =>
                row.halfLife === null ? 'Never decays' : formatGameDuration(row.halfLife),
            },
            {
              key: 'vent',
              header: 'Vent',
              cell: (row) =>
                row.unstable && row.amount > 0 ? (
                  <Button
                    variant="ghost"
                    disabled={busy}
                    onClick={() => void run({ type: 'vent-nutrillium', behavior: row.id })}
                  >
                    Vent all {row.name}
                  </Button>
                ) : null,
            },
          ]}
        />
        <Select
          label="Vent order"
          hint="What happens to unstable byproducts as they arrive."
          value={part.ventOrder}
          disabled={busy}
          onChange={(order) => void run({ type: 'set-vent-order', order })}
          options={(Object.keys(VENT_ORDER_LABELS) as VentOrder[]).map((value) => ({
            value,
            label: VENT_ORDER_LABELS[value],
          }))}
        />
        {error !== undefined ? <p role="alert">{error}</p> : null}
      </Panel>
      <Panel title="Boosts">
        <Table<Boost>
          caption="Boosts"
          rowKey={(row) => row.id}
          rows={part.boosts}
          columns={[
            { key: 'name', header: 'Boost', cell: (row) => row.name },
            {
              key: 'uses',
              header: 'Uses',
              cell: (row) => `${kg(row.amount)} ${row.behavior.toUpperCase()}`,
            },
            { key: 'effect', header: 'Effect', cell: (row) => row.effect },
            { key: 'risk', header: 'Risk', cell: (row) => row.risk ?? 'None' },
            {
              key: 'ready',
              header: 'Ready',
              cell: (row) =>
                row.taskKinds.length === 0
                  ? `Arrives with ${row.epic}`
                  : row.affordable
                    ? 'Ready'
                    : 'Not enough stock',
            },
          ]}
        />
      </Panel>
    </>
  );
}
