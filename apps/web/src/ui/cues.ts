// Interface cues for the base UI parts (AR-0397; 0122). Every part that makes a sound takes a
// `cue` prop to change it, or `cue={null}` to silence it for a control whose answer plays its own
// sound (a command's submit button, a sample button).
import { useEffect, useRef } from 'react';
import { playCue, type CueId } from '../sound';

/** A part's cue: a cue to play instead of its own, or null for none. */
export type CueProp = CueId | null | undefined;

/** A panel's cues for opening and closing; null for either is silent. */
export interface PanelCues {
  readonly open: CueId | null;
  readonly close: CueId | null;
}

export const PANEL_CUES: PanelCues = { open: 'ui-panel-open', close: 'ui-panel-close' };

/** Play a part's cue: its own when `cue` is undefined, nothing when null. */
export function playPartCue(cue: CueProp, own: CueId): void {
  if (cue === null) return;
  playCue(cue ?? own);
}

/**
 * Play a panel's open cue when `open` turns true and its close cue when it turns false. A panel
 * that starts closed plays nothing. The previous state lives in a ref, so React's development
 * double-run of effects can't play a cue twice.
 */
export function usePanelCues(open: boolean, cues: PanelCues | null = PANEL_CUES): void {
  const wasOpen = useRef(false);
  const openCue = cues?.open ?? null;
  const closeCue = cues?.close ?? null;
  useEffect(() => {
    if (open === wasOpen.current) return;
    wasOpen.current = open;
    const cue = open ? openCue : closeCue;
    if (cue !== null) playCue(cue);
  }, [open, openCue, closeCue]);
}
