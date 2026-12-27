// The Commander's interface in the HUD (AR-0057): their interface stage and unlocks, from the
// view's `interface` part, merged with what this browser has already shown them.
// - Unlocked panels never disappear: the HUD shows everything it has ever seen unlocked for this
//   Commander, even if a later view leaves it out.
// - A newly reached stage or newly unlocked panel is announced once; dismissing the notice
//   remembers it. The memory lives in localStorage, so another browser announces it again.
import {
  InterfacePartSchema,
  laterStage,
  stageReached,
  STARTING_INTERFACE,
  type InterfacePart,
  type InterfaceStage,
} from '@astral-reach/sim';
import { useEffect, useMemo, useState } from 'react';
import type { LoadedView } from '../galaxy/view-api';
import { PANELS, type PanelDefinition } from './panels';

const storageKey = (galaxyId: string, commanderId: string) =>
  `astral-reach:interface:${galaxyId}:${commanderId}`;

function recall(key: string): InterfacePart {
  try {
    const raw = localStorage.getItem(key);
    const parsed = raw === null ? null : InterfacePartSchema.safeParse(JSON.parse(raw));
    return parsed?.success === true ? parsed.data : STARTING_INTERFACE;
  } catch {
    return STARTING_INTERFACE;
  }
}

function remember(key: string, value: InterfacePart): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Storage is full or blocked: the HUD still works, and may announce an unlock again.
  }
}

/** Both interfaces at once: the later stage and every unlock key from either. */
export function mergeInterfaces(a: InterfacePart, b: InterfacePart): InterfacePart {
  return {
    stage: laterStage(a.stage, b.stage),
    unlocks: [...new Set([...a.unlocks, ...b.unlocks])],
  };
}

/** Whether a panel shows for an interface: its stage reached and its unlock key held. */
export function panelVisible(panel: PanelDefinition, ui: InterfacePart): boolean {
  return (
    stageReached(ui.stage, panel.stage) &&
    (panel.unlock === null || ui.unlocks.includes(panel.unlock))
  );
}

export interface Announcement {
  /** The stage newly reached, if any. */
  readonly stage: InterfaceStage | null;
  /** Panels that show now and didn't before. */
  readonly panels: readonly PanelDefinition[];
}

export interface HudInterface {
  readonly stage: InterfaceStage;
  readonly panels: readonly PanelDefinition[];
  /** What to announce, or null when there's nothing new. */
  readonly announcement: Announcement | null;
  /** The player has seen the announcement: remember it so it isn't shown again. */
  readonly acknowledge: () => void;
}

export function useHudInterface(
  galaxyId: string,
  loaded: LoadedView,
  panels: readonly PanelDefinition[] = PANELS,
): HudInterface {
  const key = storageKey(galaxyId, loaded.view.commanderId);
  const part = InterfacePartSchema.safeParse(loaded.view.parts['interface']);
  const current = part.success ? part.data : STARTING_INTERFACE;
  const [seen, setSeen] = useState(() => ({ key, value: recall(key) }));
  const remembered = seen.key === key ? seen.value : recall(key);
  const known = mergeInterfaces(remembered, current);
  const knownJson = JSON.stringify(known);
  const changed = knownJson !== JSON.stringify(remembered);

  const stage = known.stage === remembered.stage ? null : known.stage;
  const fresh = panels.filter((p) => panelVisible(p, known) && !panelVisible(p, remembered));
  const announcement = stage === null && fresh.length === 0 ? null : { stage, panels: fresh };

  // Unlock keys with no panel yet are remembered quietly.
  const quiet = announcement === null && changed;
  useEffect(() => {
    if (quiet) remember(key, JSON.parse(knownJson) as InterfacePart);
  }, [quiet, key, knownJson]);

  // The same list while nothing changes, so the HUD's keyboard handler isn't rebuilt each render.
  const visible = useMemo(
    () => panels.filter((p) => panelVisible(p, JSON.parse(knownJson) as InterfacePart)),
    [panels, knownJson],
  );
  return {
    stage: known.stage,
    panels: visible,
    announcement,
    acknowledge: () => {
      remember(key, known);
      setSeen({ key, value: known });
    },
  };
}
