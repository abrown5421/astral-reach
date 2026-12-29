// The Sound Cue catalog (AR-0394; 0122, 0124): every sound the client can play, by name. A cue's name
// is its file name without `.mp3`. Sound is presentation only: no rule reads a cue, a setting or
// whether one played (0122).

/** Every cue, in 0122's order. */
export const CUE_IDS = [
  'ui-click',
  'ui-toggle',
  'ui-panel-open',
  'ui-panel-close',
  'ui-confirm',
  'ui-error',
  'notify-general',
  'notify-timer-complete',
  'notify-warning',
  'notify-critical',
  'notify-hail',
  'notify-chat-message',
  'notify-distress-beacon',
  'notify-first-contact',
  'travel-plot-course',
  'travel-jump-charge',
  'travel-jump',
  'travel-jump-cancel',
  'travel-arrive',
  'travel-in-system-burn',
  'explore-scan',
  'explore-survey-landing',
  'explore-discovery',
  'puzzle-test-run',
  'puzzle-improved',
  'puzzle-solved',
  'industry-build-start',
  'industry-build-complete',
  'industry-mining',
  'industry-refining',
  'industry-fabricate',
  'industry-delivery',
  'colony-founded',
  'colony-terraform-step',
  'diplomacy-treaty-signed',
  'diplomacy-war-declared',
  'diplomacy-favor-up',
  'diplomacy-favor-down',
  'combat-alert',
  'combat-weapons-fire',
  'combat-hit',
  'combat-decision',
  'combat-victory',
  'combat-defeat',
  'ari-transmission',
  'ari-enforcement',
  'progress-milestone',
  'progress-unlock',
  'progress-succession',
  'vessel-damage',
] as const;

export type CueId = (typeof CUE_IDS)[number];

/** The three categories, each with its own volume (0122). */
export const CATEGORIES = ['interface', 'notifications', 'events'] as const;
export type Category = (typeof CATEGORIES)[number];

export const CATEGORY_LABEL: Readonly<Record<Category, string>> = {
  interface: 'Interface',
  notifications: 'Notifications',
  events: 'Events',
};

export interface Cue {
  readonly category: Category;
  /** The cue's own volume, 0 to 1, before the category and master volumes. */
  readonly volume: number;
  /** Higher plays first in a batch and takes a busy slot from a lower one (0122). */
  readonly priority: number;
  /** Whether `/sounds/<cue>.mp3` exists. A cue without a file plays its fallback, or nothing. */
  readonly file: boolean;
  readonly fallback?: CueId;
  /** The longest it plays, in seconds, fading out over the last quarter-second (0124). */
  readonly maxSeconds: number;
}

/** Length caps by category (0124); the biggest moments get longer. */
const CAP: Readonly<Record<Category, number>> = { interface: 0.8, notifications: 2.5, events: 4 };
const LONG_MOMENT = 6;

function cue(
  category: Category,
  priority: number,
  options: { volume?: number; file?: boolean; fallback?: CueId; maxSeconds?: number } = {},
): Cue {
  return {
    category,
    priority,
    volume: options.volume ?? (category === 'interface' ? 0.7 : 0.85),
    file: options.file ?? true,
    maxSeconds: options.maxSeconds ?? CAP[category],
    ...(options.fallback !== undefined && { fallback: options.fallback }),
  };
}

const ui = (priority = 1, options?: Parameters<typeof cue>[2]) =>
  cue('interface', priority, options);
const notify = (priority: number, options?: Parameters<typeof cue>[2]) =>
  cue('notifications', priority, options);
const event = (priority: number, options?: Parameters<typeof cue>[2]) =>
  cue('events', priority, options);

/** The catalog: 0122's table, with 0124's length caps. */
export const CATALOG: Readonly<Record<CueId, Cue>> = {
  // The click plays on almost every press, so it sits below the other cues (AR-0397).
  'ui-click': ui(1, { volume: 0.45 }),
  'ui-toggle': ui(1, { volume: 0.55 }),
  'ui-panel-open': ui(1, { volume: 0.6 }),
  'ui-panel-close': ui(1, { volume: 0.6 }),
  'ui-confirm': ui(2),
  'ui-error': ui(2),
  'notify-general': notify(2),
  'notify-timer-complete': notify(2),
  'notify-warning': notify(3),
  'notify-critical': notify(5),
  'notify-hail': notify(4),
  'notify-chat-message': notify(3),
  'notify-distress-beacon': notify(4),
  'notify-first-contact': notify(4),
  'travel-plot-course': event(2, { file: false, fallback: 'ui-confirm' }),
  'travel-jump-charge': event(3),
  'travel-jump': event(3),
  'travel-jump-cancel': event(2, { file: false, fallback: 'ui-panel-close' }),
  'travel-arrive': event(3),
  'travel-in-system-burn': event(2),
  'explore-scan': event(2),
  'explore-survey-landing': event(2),
  'explore-discovery': event(3),
  'puzzle-test-run': event(2),
  'puzzle-improved': event(3),
  'puzzle-solved': event(3),
  'industry-build-start': event(2),
  'industry-build-complete': event(3),
  'industry-mining': event(2),
  'industry-refining': event(2),
  'industry-fabricate': event(2),
  'industry-delivery': event(2),
  'colony-founded': event(4, { maxSeconds: LONG_MOMENT }),
  'colony-terraform-step': event(3),
  'diplomacy-treaty-signed': event(3),
  'diplomacy-war-declared': event(4, { fallback: 'notify-critical' }),
  'diplomacy-favor-up': event(2, { fallback: 'notify-general' }),
  'diplomacy-favor-down': event(3, { fallback: 'notify-warning' }),
  'combat-alert': event(4, { fallback: 'notify-critical' }),
  'combat-weapons-fire': event(2),
  'combat-hit': event(3, { fallback: 'vessel-damage' }),
  'combat-decision': event(4, { fallback: 'notify-warning' }),
  'combat-victory': event(3, { fallback: 'progress-unlock' }),
  'combat-defeat': event(3, { fallback: 'notify-warning' }),
  'ari-transmission': event(3, { fallback: 'notify-general' }),
  'ari-enforcement': event(3, { fallback: 'notify-warning' }),
  'progress-milestone': event(4, { maxSeconds: LONG_MOMENT }),
  'progress-unlock': event(3),
  'progress-succession': event(4, { maxSeconds: LONG_MOMENT }),
  'vessel-damage': event(3),
};

/**
 * The cue that actually plays: the cue itself if its file exists, else the first fallback down its
 * chain that has one, else null (silence).
 */
export function resolveCue(id: CueId): CueId | null {
  const seen = new Set<CueId>();
  let current: CueId | undefined = id;
  while (current !== undefined && !seen.has(current)) {
    seen.add(current);
    const entry: Cue = CATALOG[current];
    if (entry.file) return current;
    current = entry.fallback;
  }
  return null;
}

export function isCueId(value: string): value is CueId {
  return (CUE_IDS as readonly string[]).includes(value);
}
