// The HUD's panels (AR-0056, AR-0057; 0045 81f). Each panel declares its ID (the URL part), its
// name, the interface stage it belongs to, the unlock key it needs (none for the starting panels),
// a line introducing it when it unlocks, and what it shows. The HUD lists the panels the Commander
// has unlocked in this order, numbered for the keyboard shortcuts. Real panels arrive with their
// epics. Names use glossary terms; the UI says "Panels" because "Module" means ship parts.
// Command Depths (AR-0381, 0119): a panel's `render` is its Focus; `overview` is what it shows at the
// Overview (a headline and anything needing attention); `details` are its Detail views.
import type { InterfaceStage } from '@astral-reach/sim';
import type { ReactNode } from 'react';
import type { LoadedView } from '../galaxy/view-api';
import { Panel } from '../ui';
import { InviteCodes } from '../galaxies/InviteCodes';
import { DepartmentsPanel, departmentsOverview } from '../departments/DepartmentsPanel';
import { FavorPanel, favorOverview } from '../favor/FavorPanel';
import { MilestonesPanel, milestonesOverview } from '../milestones/MilestonesPanel';
import { NutrilliumPanel, nutrilliumOverview } from '../nutrillium/NutrilliumPanel';
import { CargoPanel, cargoOverview } from '../refinery/CargoPanel';
import { RefineryPanel, refineryOverview } from '../refinery/RefineryPanel';
import { ManifestPanel, manifestOverview } from '../survival/ManifestPanel';
import { MedicalPanel, medicalOverview } from '../survival/MedicalPanel';
import { StarChartView, SystemPanel, systemOverview } from '../system/SystemPanel';
import { BridgePanel, bridgeOverview, GalaxyRecord } from './BridgePanel';

export interface PanelContext {
  readonly galaxyId: string;
  readonly loaded: LoadedView;
}

/** Something the Commander should see now; it always surfaces at the Overview (0119). */
export interface AttentionItem {
  readonly id: string;
  readonly tone: 'info' | 'warning' | 'danger';
  readonly text: string;
  /** The Detail view that handles it; omitted when the panel's Focus does. */
  readonly detail?: string;
}

/** What a panel shows at the Overview. */
export interface PanelOverview {
  readonly headline: ReactNode;
  readonly attention?: readonly AttentionItem[];
}

/** One task inside a panel, at the Detail depth. */
export interface DetailDefinition {
  readonly id: string;
  readonly name: string;
  readonly render: (context: PanelContext) => ReactNode;
}

export interface PanelDefinition {
  readonly id: string;
  readonly name: string;
  readonly stage: InterfaceStage;
  /** The unlock key the Commander needs; null for panels every Commander has from the start. */
  readonly unlock: string | null;
  /** Shown once, when the panel unlocks. */
  readonly intro: string;
  /** The panel's Focus. */
  readonly render: (context: PanelContext) => ReactNode;
  /** Its card at the Overview; without one, the card shows the panel's intro. */
  readonly overview?: (context: PanelContext) => PanelOverview;
  readonly details?: readonly DetailDefinition[];
}

/** The interface stages as the glossary names them, with a line introducing each. */
export const STAGES: Readonly<Record<InterfaceStage, { name: string; intro: string }>> = {
  vessel: {
    name: 'Vessel',
    intro: 'The ship itself: the Bridge, the system map, the departments and their tasks.',
  },
  'home-system': {
    name: 'Home System',
    intro: 'Your home world: its colony, Farming and the first structures.',
  },
  sector: {
    name: 'Sector',
    intro: 'Beyond the home world: the sector map, holdings, governors, supply routes and fleets.',
  },
  galactic: {
    name: 'Galactic',
    intro: 'The whole galaxy: its map, policies, diplomacy and large-scale logistics.',
  },
};

const GAME_PANELS: readonly PanelDefinition[] = [
  {
    id: 'bridge',
    name: 'Bridge',
    stage: 'vessel',
    unlock: null,
    intro: 'The command center of the expedition.',
    render: (context) => <BridgePanel {...context} />,
    overview: bridgeOverview,
    details: [
      {
        id: 'galaxy-record',
        name: 'Galaxy record',
        render: (context) => <GalaxyRecord {...context} />,
      },
      {
        id: 'invite-codes',
        name: 'Invite codes',
        render: ({ galaxyId }) => <InviteCodes galaxyId={galaxyId} />,
      },
    ],
  },
  {
    id: 'system',
    name: 'System',
    stage: 'vessel',
    unlock: null,
    intro:
      'The system map: the star, the bodies you know, their orbits and your vessel. Sweep the system and survey its bodies from here.',
    render: (context) => <SystemPanel {...context} />,
    overview: systemOverview,
    details: [
      {
        id: 'star-chart',
        name: 'Local Star Chart',
        render: (context) => <StarChartView {...context} />,
      },
    ],
  },
  {
    id: 'departments',
    name: 'Departments',
    stage: 'vessel',
    unlock: null,
    intro: "The vessel's crew stations: their heads, crew, levels and tasks.",
    render: (context) => <DepartmentsPanel {...context} />,
    overview: departmentsOverview,
  },
  {
    id: 'milestones',
    name: 'Milestones',
    stage: 'vessel',
    unlock: null,
    intro:
      'Where the civilization stands on the ladder of 21 milestones, and what the next one needs.',
    render: (context) => <MilestonesPanel {...context} />,
    overview: milestonesOverview,
  },
  {
    id: 'favor',
    name: 'Favor',
    stage: 'vessel',
    unlock: null,
    intro:
      'Who your people are, how they feel about your rule and why, and what to do when trouble comes.',
    render: (context) => <FavorPanel {...context} />,
    overview: favorOverview,
  },
  {
    id: 'nutrillium',
    name: 'Nutrillium',
    stage: 'vessel',
    unlock: null,
    intro:
      'The Nutrillium aboard: each behavior, containment and what spills past it, venting, and the boosts.',
    render: (context) => <NutrilliumPanel {...context} />,
    overview: nutrilliumOverview,
  },
  {
    id: 'refinery',
    name: 'Refinery',
    stage: 'vessel',
    unlock: null,
    intro:
      'The refinery board: set the dials, run test batches, read the spectrum, save Processes and run them.',
    render: (context) => <RefineryPanel {...context} />,
    overview: refineryOverview,
  },
  {
    id: 'cargo',
    name: 'Cargo',
    stage: 'vessel',
    unlock: null,
    intro:
      'The cargo hold by category, and the recipes that refine materials and build components.',
    render: (context) => <CargoPanel {...context} />,
    overview: cargoOverview,
  },
  {
    id: 'manifest',
    name: 'Manifest',
    stage: 'vessel',
    unlock: null,
    intro:
      'The ship stores, the food and NT-7 clocks, the crew and passengers: wake them, return them to cryo, ration.',
    render: (context) => <ManifestPanel {...context} />,
    overview: manifestOverview,
  },
  {
    id: 'medical',
    name: 'Medical',
    stage: 'vessel',
    unlock: null,
    intro:
      'Injuries and outbreaks among the crew, treatment research, resistance, medical supplies and the Lab Board.',
    render: (context) => <MedicalPanel {...context} />,
    overview: medicalOverview,
  },
];

/**
 * A stand-in panel for trying unlocks before milestones exist: development builds only, unlocked
 * with the `grant-dev-unlock` dev action (`dev-panel`).
 */
const DEV_PANELS: readonly PanelDefinition[] = [
  {
    id: 'dev-panel',
    name: 'Dev panel',
    stage: 'vessel',
    unlock: 'dev-panel',
    intro: 'A stand-in panel for trying unlocks (development builds only).',
    render: () => (
      <Panel title="Dev panel (development builds only)">
        <p>Unlocked with the grant-dev-unlock dev action.</p>
      </Panel>
    ),
  },
];

export const PANELS: readonly PanelDefinition[] = import.meta.env.DEV
  ? [...GAME_PANELS, ...DEV_PANELS]
  : GAME_PANELS;

export function panelById(
  id: string,
  panels: readonly PanelDefinition[] = PANELS,
): PanelDefinition | undefined {
  return panels.find((panel) => panel.id === id);
}

/** Attention items first by how serious they are. */
export const TONE_ORDER: Readonly<Record<AttentionItem['tone'], number>> = {
  danger: 0,
  warning: 1,
  info: 2,
};
