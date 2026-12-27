// The HUD's panels (AR-0056). Each panel declares its ID (the URL part), its name, and what it
// shows; the HUD lists them in this order, numbered for the keyboard shortcuts. Real panels arrive
// with their epics; AR-0057 adds interface stages and unlocks. Names use glossary terms.
import type { ReactNode } from 'react';
import type { LoadedView } from '../galaxy/view-api';
import { BridgePanel } from './BridgePanel';

export interface PanelContext {
  readonly galaxyId: string;
  readonly loaded: LoadedView;
}

export interface PanelDefinition {
  readonly id: string;
  readonly name: string;
  readonly render: (context: PanelContext) => ReactNode;
}

export const PANELS: readonly PanelDefinition[] = [
  { id: 'bridge', name: 'Bridge', render: (context) => <BridgePanel {...context} /> },
];

export const DEFAULT_PANEL = 'bridge';

export function panelById(id: string | undefined): PanelDefinition | undefined {
  return PANELS.find((panel) => panel.id === (id ?? DEFAULT_PANEL));
}
