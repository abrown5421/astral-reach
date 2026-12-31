// How an event reads in the feed (AR-0056) and how it sounds (AR-0398). Systems add their kinds here
// as they arrive, and each kind must name its cue: choose it from 0122's cue table (the "Plays when"
// column), or `null` for a silent kind. The type makes `cue` required, so a kind can't skip the
// choice. Any other kind gets a plain fallback built from its name, silent, so nothing is hidden.
import {
  DEPARTMENT_NAMES,
  FAVOR_TIERS,
  type DepartmentId,
  type FavorTier,
  type GameEvent,
} from '@astral-reach/sim';
import { favorHolderName, favorTierName } from '../favor/names';
import type { CueId } from '../sound';
import type { Tone } from '../ui';

export interface EventText {
  readonly text: string;
  readonly tone: Tone;
  /** The cue the event plays when the client first learns of it; null for silent. */
  readonly cue: CueId | null;
}

export type DescribeEvent = (data: Record<string, unknown>) => EventText;

const str = (value: unknown) => (typeof value === 'string' ? value : '');
const num = (value: unknown) => (typeof value === 'number' ? String(value) : '?');
/** A department's glossary name from its ID ("mining-and-refining" → "Mining and Refining"). */
const dept = (value: unknown) =>
  typeof value === 'string' && Object.hasOwn(DEPARTMENT_NAMES, value)
    ? DEPARTMENT_NAMES[value as DepartmentId]
    : 'A department';
/** A task's name as its event carries it, or its kind's words. */
const taskName = (d: Record<string, unknown>) =>
  str(d['name']) || fallback(str(d['kind']) || 'a-task');

const KINDS: Readonly<Record<string, DescribeEvent>> = {
  'dev-note-added': (d) => ({
    text: `Dev note added: ${str(d['text'])}`,
    tone: 'info',
    cue: null,
  }),
  'dev-timer-scheduled': (d) => ({
    text: `Dev timer set: ${str(d['label'])}`,
    tone: 'info',
    cue: null,
  }),
  'dev-timer-fired': (d) => ({
    text: `Dev timer done: ${str(d['label'])}`,
    tone: 'success',
    cue: 'notify-timer-complete',
  }),
  'commander-ownerless': () => ({
    text: 'A Commander left their post.',
    tone: 'warning',
    cue: 'notify-warning',
  }),
  // Neglect decay (AR-0097): an outer holding was lost while the Commander was away.
  'neglect-decay': () => ({
    text: 'An outer holding was lost to neglect.',
    tone: 'warning',
    cue: 'notify-warning',
  }),
  // Departments (AR-0102 – AR-0107). Tasks name themselves; the department leads.
  'task-started': (d) => ({
    text: `${dept(d['lead'])}: ${taskName(d)} started.`,
    tone: 'info',
    // 0122: an orbital scan starting has its own cue.
    cue: d['kind'] === 'orbital-scan' ? 'explore-scan' : null,
  }),
  'task-queued': (d) => ({
    text: `${dept(d['lead'])}: ${taskName(d)} queued (${num(d['position'])} in line).`,
    tone: 'info',
    cue: null,
  }),
  'task-completed': (d) => ({
    text: [`${dept(d['lead'])}: ${taskName(d)} done.`, ...readoutLines(d['readouts'])].join(' '),
    tone: 'success',
    // 0122: a ground survey's landing has its own cue.
    cue: d['kind'] === 'ground-survey' ? 'explore-survey-landing' : 'notify-timer-complete',
  }),
  // Surveying (AR-0133 – AR-0141): finds, the naming right and names.
  'survey-find': (d) => ({
    text: str(d['line']) || 'The survey found something.',
    tone: d['kind'] === 'ul-attack' ? 'warning' : 'info',
    cue: d['kind'] === 'ul-attack' ? 'notify-warning' : 'explore-discovery',
  }),
  'naming-right-earned': (d) => ({
    text: `You surveyed ${str(d['designation'])} first, so you may name it.`,
    tone: 'info',
    cue: null,
  }),
  'body-named': (d) => ({
    text: `${str(d['designation'])} is now named ${str(d['name'])}.`,
    tone: 'success',
    cue: null,
  }),
  'task-cancelled': (d) => ({
    text: `${dept(d['lead'])}: ${taskName(d)} cancelled. Its inputs came back.`,
    tone: 'info',
    cue: null,
  }),
  'task-skipped': (d) => ({
    text: `${dept(d['lead'])}: ${taskName(d)} couldn't start. ${str(d['reason'])}`,
    tone: 'warning',
    cue: 'notify-warning',
  }),
  'task-removed': (d) => ({
    text: `${dept(d['lead'])}: ${taskName(d)} removed from the queue.`,
    tone: 'info',
    cue: null,
  }),
  'queue-reordered': (d) => ({
    text: `${dept(d['department'])}: queue reordered.`,
    tone: 'info',
    cue: null,
  }),
  'crew-transfer-started': (d) => ({
    text: `${num(d['count'])} crew left ${dept(d['from'])} for ${dept(d['to'])}.`,
    tone: 'info',
    cue: null,
  }),
  'crew-transfer-arrived': (d) => ({
    text: `${num(d['count'])} crew reached ${dept(d['to'])}.`,
    tone: 'info',
    cue: 'notify-general',
  }),
  'head-retired': (d) => ({
    text: `The head of ${dept(d['department'])} retired at ${num(d['age'])}. A Deputy runs it until you choose a new head.`,
    tone: 'warning',
    cue: 'notify-warning',
  }),
  'head-died': (d) => ({
    text: `The head of ${dept(d['department'])} died at ${num(d['age'])}. A Deputy runs it until you choose a new head.`,
    tone: 'warning',
    cue: 'notify-warning',
  }),
  'head-appointed': (d) => ({
    text: `A new head of ${dept(d['department'])} takes charge.`,
    tone: 'success',
    cue: null,
  }),
  'department-level-raised': (d) => ({
    text: `${dept(d['department'])} reached level ${num(d['level'])}.`,
    tone: 'success',
    cue: 'industry-build-complete',
  }),
  'favor-tier-changed': (d) => {
    const up = rises(d);
    const holder = favorHolderName(str(d['holderId']), str(d['holderKind']));
    return {
      text: `Favor with ${holder} ${up ? 'rose' : 'fell'} to ${favorTierName(str(d['to']))}.`,
      tone: up ? 'success' : 'warning',
      cue: up ? 'diplomacy-favor-up' : 'diplomacy-favor-down',
    };
  },
  'faction-emerged': (d) => {
    const name = favorHolderName(str(d['holderId']), 'internal-faction');
    return {
      text: `A new faction formed among your people: ${name}.`,
      tone: 'info',
      cue: 'notify-general',
    };
  },
  'favor-held-back': () => ({
    text: 'While you were away, your people’s favor stopped falling short of rebellion.',
    tone: 'info',
    cue: null,
  }),
  'collapse-stage-changed': (d) => collapseStageText(d['to']),
  'final-warning': () => ({
    text: 'Final Warning: your people will overthrow you within a day unless you win back their favor. Recovery actions are open.',
    tone: 'danger',
    cue: 'notify-critical',
  }),
  'collapse-crisis-extended': () => ({
    text: 'The Collapse Crisis goes on. You still have time to win your people back.',
    tone: 'danger',
    cue: 'notify-warning',
  }),
  'collapse-crisis-closed': () => ({
    text: 'Your people stepped back from the brink: the Collapse Crisis is over.',
    tone: 'success',
    cue: 'diplomacy-favor-up',
  }),
  'civilization-fallen': () => ({
    text: 'Your people have overthrown you. Rebels hold the home world, and your rule is over.',
    tone: 'danger',
    cue: 'notify-critical',
  }),
  'concessions-granted': (d) => ({
    text: `You granted ${favorHolderName(str(d['holderId']), 'internal-faction')} autonomy. They are calmer, and your output pays for it.`,
    tone: 'info',
    cue: 'diplomacy-favor-up',
  }),
  'amnesty-granted': () => ({
    text: 'You pardoned the rebels. The Guard resents it.',
    tone: 'info',
    cue: 'diplomacy-favor-up',
  }),
  'relief-sent': (d) => ({
    text: `Relief went out: ${num(d['amount'])} handed to your people.`,
    tone: 'info',
    cue: 'diplomacy-favor-up',
  }),
  'commander-abdicated': () => ({
    text: 'You stepped down. Your successor takes up the command, and your people step back from the brink.',
    tone: 'warning',
    cue: 'notify-critical',
  }),
  'breakaway-formed': () => ({
    text: 'Rebel holdings broke away from your civilization and formed their own. They are Hostile toward you.',
    tone: 'danger',
    cue: 'notify-critical',
  }),
  'breakaway-ended': (d) => ({
    text:
      d['by'] === 'conquest'
        ? 'You took back the Breakaway by force. Its people are a conquered people now.'
        : 'The Breakaway rejoined your civilization by treaty. Its people are a conquered people now.',
    tone: 'info',
    cue: 'notify-general',
  }),
  'command-retired': (d) => {
    const heir = typeof d['heir'] === 'string' ? favorHolderName(d['heir']) : 'your people';
    const name = heir.charAt(0).toUpperCase() + heir.slice(1);
    return {
      text: `You retired from command. ${name} inherited your civilization, which lives on as an Heir State: your legacy in the galaxy. Begin a new expedition whenever you like.`,
      tone: 'success',
      cue: 'notify-general',
    };
  },
  'successor-state-formed': () => ({
    text: 'The rebels rebranded your civilization. It lives on as a Successor State. Begin a new expedition to play again.',
    tone: 'danger',
    cue: 'notify-critical',
  }),
  'underground-formed': () => ({
    text: 'The A.R.I. Loyalists have gone underground. Win them over, suppress them, or purge them.',
    tone: 'warning',
    cue: 'notify-warning',
  }),
  'underground-suppressed': () => ({
    text: 'The underground is suppressed. Its sabotage stops, and your rule grows harsher.',
    tone: 'warning',
    cue: null,
  }),
  'underground-purged': () => ({
    text: 'The underground is purged. No loyalist will sabotage you again, and A.R.I. answers with force.',
    tone: 'danger',
    cue: 'notify-critical',
  }),
  'underground-won-over': () => ({
    text: 'The underground has been won over. The Loyalists return to your people in peace.',
    tone: 'success',
    cue: 'diplomacy-favor-up',
  }),
  'conquered-integrated': () => ({
    text: 'A conquered people has joined your civilization as one of your own.',
    tone: 'success',
    cue: 'diplomacy-favor-up',
  }),
  'atrocity-committed': (d) => ({
    text:
      d['count'] === 2
        ? 'You committed two Atrocities. Everyone who learns of them will remember.'
        : 'You committed an Atrocity. Everyone who learns of it will remember.',
    tone: 'danger',
    cue: 'notify-critical',
  }),
  'faction-severe-event': (d) => ({
    text: severeEventText(
      str(d['severe']),
      favorHolderName(str(d['holderId']), 'internal-faction'),
    ),
    tone: 'danger',
    cue: 'notify-warning',
  }),
  'combined-favor-tier-changed': (d) => {
    const up = rises(d);
    return {
      text: `Your people’s favor ${up ? 'rose' : 'fell'} to ${favorTierName(str(d['to']))}.`,
      tone: up ? 'success' : 'warning',
      cue: up ? 'diplomacy-favor-up' : 'diplomacy-favor-down',
    };
  },
};

/** A move between collapse stages (AR-0126), by the stage reached (null: out of them). */
function collapseStageText(to: unknown): EventText {
  switch (to) {
    case 'unrest':
      return {
        text: 'Unrest: your people are unhappy, and output is falling. See who is angry, and why.',
        tone: 'warning',
        cue: 'notify-warning',
      };
    case 'rebellion':
      return {
        text: 'Rebellion: your people are turning. Your outer holdings are rising against you.',
        tone: 'danger',
        cue: 'notify-critical',
      };
    case 'crisis':
      return {
        text: 'Collapse Crisis: rebels are on the home world. Win your people back, or your rule will end.',
        tone: 'danger',
        cue: 'notify-critical',
      };
    default:
      return {
        text: 'The unrest has passed: your people are settling down.',
        tone: 'success',
        cue: 'diplomacy-favor-up',
      };
  }
}

/** A Hated faction's severe event (AR-0122), naming the faction ("the Guilds"). */
function severeEventText(severe: string, name: string): string {
  const Name = name.charAt(0).toUpperCase() + name.slice(1);
  switch (severe) {
    case 'mutiny':
      return `${Name} are close to mutiny.`;
    case 'strike':
      return `${Name} have gone on strike.`;
    case 'desertion':
      return `Soldiers of ${name} are deserting.`;
    case 'uprising':
      return `${Name} rose up against your rule.`;
    case 'sabotage':
      return `${Name} sabotaged your work.`;
    case 'protest':
      return `${Name} are protesting in the streets.`;
    default:
      return `${Name} are causing serious trouble.`;
  }
}

/** Whether a tier change goes up. */
function rises(d: Record<string, unknown>): boolean {
  return FAVOR_TIERS.indexOf(d['to'] as FavorTier) > FAVOR_TIERS.indexOf(d['from'] as FavorTier);
}

/** `dev-note-added` → "Dev note added". */
/**
 * What a finished task's readouts say, in plain sentences: a System Sweep's finds, a survey's hint
 * for the next level, a Core Sample's line, a hunt's take and a Species Survey's findings (AR-0171).
 * Readouts of other kinds add nothing.
 */
export function readoutLines(readouts: unknown): string[] {
  if (typeof readouts !== 'object' || readouts === null) return [];
  const r = readouts as Record<string, unknown>;
  const lines: string[] = [];
  if (Array.isArray(r['found'])) {
    const found = r['found']
      .map((f: unknown) =>
        typeof f === 'object' && f !== null
          ? str((f as Record<string, unknown>)['designation'])
          : '',
      )
      .filter((name) => name !== '');
    lines.push(found.length === 0 ? 'Nothing new found.' : `Found ${found.join(', ')}.`);
    if (r['moreMayRemain'] === true) lines.push('More may remain.');
  }
  if (typeof r['hint'] === 'string') lines.push(r['hint']);
  if (typeof r['line'] === 'string') lines.push(r['line']);
  if (typeof r['problem'] === 'string') lines.push(r['problem']);
  if (typeof r['kills'] === 'number' && typeof r['foodKg'] === 'number') {
    const harvest = typeof r['harvestKg'] === 'number' && r['harvestKg'] > 0;
    lines.push(
      `${String(r['kills'])} taken: ${String(Math.round(r['foodKg']))} kg of food${harvest ? `, ${String(Math.round(r['harvestKg'] as number))} kg of Fauna Harvest` : ''}.`,
    );
    if (typeof r['poisoned'] === 'number' && r['poisoned'] > 0) {
      lines.push(`${String(r['poisoned'])} poisoned by the meat.`);
    }
    if (typeof r['wounded'] === 'number' && r['wounded'] > 0) {
      lines.push(`${String(r['wounded'])} wounded by the prey.`);
    }
  }
  if (typeof r['nutrition'] === 'number' && typeof r['similarity'] === 'number') {
    lines.push(
      r['edible'] === true
        ? `Nutrition ${String(r['nutrition'])}${r['toxic'] === true ? ', but toxic' : ', safe to eat'}.`
        : 'Not edible: its chemistry is too far from ours.',
    );
  }
  return lines;
}

function fallback(kind: string): string {
  const words = kind.split('-').join(' ');
  return words.charAt(0).toUpperCase() + words.slice(1);
}

export function eventText(event: GameEvent): EventText {
  const describe = KINDS[event.kind];
  const data =
    typeof event.data === 'object' && event.data !== null
      ? (event.data as Record<string, unknown>)
      : {};
  return describe !== undefined
    ? describe(data)
    : { text: fallback(event.kind), tone: 'info', cue: null };
}

/** The cues of events that arrived together; the player plays only the highest-priority one. */
export function eventCues(events: readonly GameEvent[]): (CueId | null)[] {
  return events.map((event) => eventText(event).cue);
}
