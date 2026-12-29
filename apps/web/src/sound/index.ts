// Sound effects (AR-0394; 0122): one shared player for the whole client. Game code never reads
// anything here; screens only ask for cues to play.
import { CATALOG, CUE_IDS, type CueId } from './catalog';
import { SoundPlayer, browserEnvironment } from './player';

export {
  CATALOG,
  CATEGORIES,
  CATEGORY_LABEL,
  CUE_IDS,
  isCueId,
  resolveCue,
  type Category,
  type Cue,
  type CueId,
} from './catalog';
export {
  DEFAULT_SOUND_SETTINGS,
  gainFor,
  getSoundSettings,
  resetSoundSettings,
  updateSoundSettings,
  useSoundSettings,
  type SoundSettings,
} from './settings';
export { SoundPlayer, type SoundEnvironment } from './player';

let player: SoundPlayer | null = null;

function shared(): SoundPlayer | null {
  if (player === null && typeof window !== 'undefined' && 'AudioContext' in window) {
    player = new SoundPlayer(browserEnvironment());
  }
  return player;
}

/** Interface and Notifications cues load as soon as audio unlocks, so they fire without a delay. */
const PRELOAD: readonly CueId[] = CUE_IDS.filter((cue) => CATALOG[cue].category !== 'events');

/**
 * Unlock audio on the player's first click or key press (browsers block it until then), then
 * preload the common cues. Call once at start-up.
 */
export function installSoundUnlock(target: Window = window): void {
  const unlock = () => {
    const sound = shared();
    if (sound === null) return;
    sound.unlock();
    sound.preload(PRELOAD);
    target.removeEventListener('pointerdown', unlock, true);
    target.removeEventListener('keydown', unlock, true);
  };
  target.addEventListener('pointerdown', unlock, true);
  target.addEventListener('keydown', unlock, true);
}

/** Play a cue, or its fallback; nothing before audio unlocks. Never throws. */
export function playCue(cue: CueId): void {
  void shared()?.play(cue);
}

/** Play only the highest-priority cue of a group (many events at once). */
export function playBatch(cues: readonly (CueId | null)[]): void {
  void shared()?.playBatch(cues);
}

/** Replace the shared player (tests). */
export function setSoundPlayer(next: SoundPlayer | null): void {
  player = next;
}

/** The functions screens use to play sound. */
export function useSound(): {
  readonly playCue: typeof playCue;
  readonly playBatch: typeof playBatch;
} {
  return SOUND;
}

const SOUND = { playCue, playBatch } as const;
