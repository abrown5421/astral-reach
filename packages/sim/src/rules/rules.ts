// The game rules (AR-0020, moved here by AR-0042): which commands, timer kinds, view parts, event
// visibility rules, inline texts and dev actions are registered. The API plays by them, and the scenario runner
// builds state with them, so both always agree. Real game systems add theirs here as later epics
// land.
//
// The dev system (dev/) is registered only when `dev` is on: local and test builds with dev tools
// on (0051). Staging and production never accept a dev command or a dev action.

import {
  DEV_ACTIONS,
  DEV_COMMAND_DEFINITIONS,
  DEV_MEASURE_SOURCES,
  DEV_TASK_KINDS,
  DEV_TIMER_KINDS,
  DEV_VIEW_PARTS,
} from '../dev/index.js';
import type { ActionRegistry } from '../actions/index.js';
import {
  CIVILIZATIONS_PART,
  formSuccessorState,
  npcCivilizationNameTexts,
  retireCommand,
  withEndedCommanderGuard,
} from '../civilizations/index.js';
import { STARTING_PARTS, type StartingParts } from '../commanders/index.js';
import { defineCommandRegistry, type CommandRegistry } from '../commands/index.js';
import {
  buildComponentKind,
  fabricationViewPart,
  MATERIAL_INPUT,
  MATERIAL_INPUT_KIND,
  materialInputs,
  mineDepositKind,
  miningViewPart,
  refineMaterialKind,
  stockpilesViewPart,
} from '../materials/index.js';
import {
  analyzeResultsKind,
  refineryViewPart,
  runProcessKind,
  saveProcess,
  testBatchKind,
} from '../refining/index.js';
import {
  CRYO_COMMANDS,
  cryoTimerKinds,
  FOOD_COMMANDS,
  FOOD_TIMER_KINDS,
  HUNT_EXPOSURE_HOOKS,
  HUNT_INJURY_HOOKS,
  huntKind,
  INCIDENT_INJURY_HOOKS,
  INJURY_TIMER_KINDS,
  landedSurvival,
  OUTBREAK_TIMER_KINDS,
  manifestViewPart,
  NO_FOUNDING,
  NO_HUNT_HOOKS,
  REFINING_INJURY_HOOKS,
  STORES_INPUT,
  STORES_INPUT_KIND,
  surveySpeciesKind,
  treatInjuriesKind,
  treatOutbreakKind,
  buildResistanceKind,
  makeMedicalSuppliesKind,
  labTestKind,
  treatmentTrialKind,
  MEDICINE_INPUT,
  MEDICINE_INPUT_KIND,
  researchTreatmentKind,
} from '../survival/index.js';
import {
  CREW_COMMANDS,
  HEAD_COMMANDS,
  HEAD_TIMER_KINDS,
  CREW_TIMER_KINDS,
  defineTaskSystem,
  departmentsViewPart,
  raiseLevelCommand,
  raiseLevelKind,
  type DepartmentLevelHooks,
  taskCommands,
  taskTimerKinds,
  type TaskSystem,
} from '../departments/index.js';
import {
  atrocitiesPart,
  collapseTimerKinds,
  FAVOR_COMMANDS,
  FAVOR_TIMER_KINDS,
  FAVOR_VIEW_PART,
  favorYearTimerKinds,
  NO_NEEDS,
  peopleFavor,
  recoveryCommands,
} from '../favor/index.js';
import {
  MEASURE_PROVIDERS,
  closeMilestoneEvent,
  knownMilestonesPart,
  MILESTONE_EVENTS_PART,
  MILESTONE_LEVEL_HOOKS,
  milestoneEventTexts,
  milestonesViewPart,
  NO_DETECTION,
  withMilestoneCommandChecks,
  withMilestoneTimerChecks,
  withProviders,
  type MeasureProviders,
} from '../milestones/index.js';
import {
  lineContainmentKind,
  NUTRILLIUM_COMMANDS,
  NUTRILLIUM_INPUT,
  NUTRILLIUM_INPUT_KIND,
  nutrilliumTimerKinds,
  nutrilliumViewPart,
} from '../nutrillium/index.js';
import {
  JUMP_DRIVE_RANGE,
  jumpKind,
  refineResidualOreKind,
  RESIDUAL_ORE_INPUT,
  RESIDUAL_ORE_INPUT_KIND,
  jumpDriveViewPart,
  plotCourseKind,
  travelViewPart,
  upgradeJumpDriveKind,
  upgradeNeeds,
  VESSEL_LOCATION,
  type JumpDriveHooks,
} from '../travel/index.js';
import { galaxyNameTexts } from '../space/galaxy-name.js';
import { ARTIFACT_REGISTRY, artifactsViewPart } from '../artifacts/index.js';
import {
  knowledgeViewPart,
  nameBody,
  NO_SURVEY_HOOKS,
  afterCoreHit,
  chartAfterSurvey,
  coreSampleKind,
  signatureNoiseFactor,
  placeScanKind,
  starChartViewPart,
  surveyLevelKinds,
  systemSweepKind,
} from '../survey/index.js';
import { defineInlineTexts, type InlineTexts } from '../text/index.js';
import { neglectTimerKinds, NO_HOLDINGS } from '../neglect/index.js';
import { defineTimerKinds, type TimerKinds } from '../timers/index.js';
import {
  BASE_VIEW_PARTS,
  defineEventVisibility,
  defineViewParts,
  type EventVisibility,
  type ViewRegistry,
} from '../views/index.js';

export interface GameRules {
  readonly commands: CommandRegistry;
  readonly timerKinds: TimerKinds;
  readonly views: ViewRegistry;
  readonly eventVisibility: EventVisibility;
  /** The short texts each view includes (AR-0066); the API resolves them with the view. */
  readonly inlineTexts: InlineTexts;
  /** Dev actions (AR-0041): only with dev tools on; never part of `commands`. */
  readonly devActions: ActionRegistry | undefined;
  /** What a new Commander starts with (AR-0092), part by part. */
  readonly startingParts: StartingParts;
  /** The department task kinds and the input kinds they use (AR-0102). */
  readonly tasks: TaskSystem;
  /** What raising a department's level needs (AR-0107): milestones (E11) and structures (E15, E21). */
  readonly levels: DepartmentLevelHooks;
  /** Where the civilization measures get their facts (AR-0111); milestones read them (AR-0112). */
  readonly measures: MeasureProviders;
}

/** Jump drive upgrades take their materials from the cargo hold (AR-0154). */
const MATERIAL_DRIVE_HOOKS: JumpDriveHooks = Object.freeze({
  materials: (stage: number) => materialInputs(upgradeNeeds(stage).materials),
});

/** The rules the game plays by; with `dev`, the dev commands, timers, view parts and actions too. */
export function gameRules(options: { readonly dev: boolean }): GameRules {
  const { dev } = options;
  // Milestones cap department levels (AR-0113); in dev, `grant-dev-milestone` reaches a cap.
  const levels = MILESTONE_LEVEL_HOOKS;
  // Where the vessel is (AR-0148): the system it's in and the body it orbits.
  const location = VESSEL_LOCATION;
  // Real task kinds arrive with their epics; the dev drills stand in until then (local and test).
  const tasks = defineTaskSystem({
    kinds: [
      raiseLevelKind(levels),
      // Surveying (E13): the System Sweep finds moons, belts and small bodies (AR-0133).
      systemSweepKind(location),
      // The three survey levels (AR-0134); landing parties come back unharmed until E16.
      ...surveyLevelKinds(location, {
        ...NO_SURVEY_HOOKS,
        // Hazardous worlds can hurt a landing party (AR-0167); life can make it sick (AR-0168).
        landed: landedSurvival,
        surveyed: chartAfterSurvey(location),
      }),
      // The scan-point puzzle during detailed and ground surveys (AR-0138).
      placeScanKind(location, signatureNoiseFactor),
      // The puzzle's check on the ground (AR-0139).
      coreSampleKind(location, { struck: afterCoreHit(location) }),
      // Containment Lining with Anchor (AR-0147).
      lineContainmentKind(),
      // Courses within a system, on NT-8 or the Conventional Thrusters (AR-0148).
      plotCourseKind(location),
      // Jump drive stages (AR-0149), taking their materials from the cargo hold (AR-0154).
      upgradeJumpDriveKind(MATERIAL_DRIVE_HOOKS),
      // Jumps between systems on NT-9 (AR-0150).
      jumpKind(),
      // The crude protocol on residual ore: the stranding way out until mining (AR-0151, E15).
      refineResidualOreKind(),
      // Mining known deposits from orbit into the cargo hold (AR-0155).
      mineDepositKind(location),
      // Refining test batches and Science's analysis (AR-0158); injuries wait for E16.
      testBatchKind(REFINING_INJURY_HOOKS),
      analyzeResultsKind(),
      // Production runs of Processes and the Standard Protocols (AR-0159).
      runProcessKind(REFINING_INJURY_HOOKS),
      // Recipes: refining materials and building components (AR-0160).
      refineMaterialKind(),
      buildComponentKind(),
      // Hunting and Science's species surveys (AR-0166); injuries and disease wait for E16.
      huntKind(location, { ...NO_HUNT_HOOKS, ...HUNT_INJURY_HOOKS, ...HUNT_EXPOSURE_HOOKS }),
      // Medical treats injuries with Medpacs (AR-0167).
      treatInjuriesKind(),
      // Medpacs against outbreaks (AR-0168).
      treatOutbreakKind(),
      // Treatment research, resistance and medical supplies (AR-0169).
      researchTreatmentKind(),
      buildResistanceKind(),
      makeMedicalSuppliesKind(),
      // The pathogen puzzle: lab tests and the treatment trial that names it (AR-0170).
      labTestKind(),
      treatmentTrialKind(),
      surveySpeciesKind(location),
      ...(dev ? DEV_TASK_KINDS : []),
    ],
    // Tasks take NT by behavior (AR-0146), a system's residual ore (AR-0151) and materials from
    // the cargo hold (AR-0154).
    inputs: {
      [NUTRILLIUM_INPUT_KIND]: NUTRILLIUM_INPUT,
      [MATERIAL_INPUT_KIND]: MATERIAL_INPUT,
      [RESIDUAL_ORE_INPUT_KIND]: RESIDUAL_ORE_INPUT,
      // Medpacs from the ship stores (AR-0167).
      [STORES_INPUT_KIND]: STORES_INPUT,
      // Treatment doses in stock (AR-0169).
      [MEDICINE_INPUT_KIND]: MEDICINE_INPUT,
    },
  });
  // Systems that later epics build register their measure sources here; dev tools add stand-in
  // facts (AR-0117) so milestones can be earned before those systems exist.
  const measures = dev ? withProviders(MEASURE_PROVIDERS, DEV_MEASURE_SOURCES) : MEASURE_PROVIDERS;
  return Object.freeze({
    // Every command and every resolved timer checks milestones afterwards (AR-0112). A Commander
    // whose game is over (fallen or retired, AR-0128) sends none.
    commands: withEndedCommanderGuard(
      withMilestoneCommandChecks(
        defineCommandRegistry([
          ...taskCommands(tasks),
          ...CREW_COMMANDS,
          ...HEAD_COMMANDS,
          raiseLevelCommand(tasks),
          closeMilestoneEvent,
          ...FAVOR_COMMANDS,
          // Relief hands out what the task system counts (materials, food, …: E15, E21).
          ...recoveryCommands(tasks.inputs),
          // Surveying (E13): the first surveyor names a body (AR-0141).
          nameBody,
          // Nutrillium (E14): venting and the vent order (AR-0146).
          ...NUTRILLIUM_COMMANDS,
          // Refining (E15): saving test-batched settings as a Process (AR-0159).
          saveProcess,
          // Survival (E16): rationing (AR-0164).
          ...FOOD_COMMANDS,
          // Cryostasis: waking, returning, the standing wake order (AR-0165).
          ...CRYO_COMMANDS,
          retireCommand,
          ...(dev ? DEV_COMMAND_DEFINITIONS : []),
        ]),
        measures,
      ),
    ),
    // Neglect decay (AR-0097) loses nothing until holdings (E21) fill in the hook.
    timerKinds: withMilestoneTimerChecks(
      defineTimerKinds({
        ...neglectTimerKinds(NO_HOLDINGS),
        ...taskTimerKinds(tasks),
        ...CREW_TIMER_KINDS,
        ...HEAD_TIMER_KINDS,
        ...FAVOR_TIMER_KINDS,
        // Prosperity measures nothing until needs (E20, E21) fill in the hook.
        ...favorYearTimerKinds(NO_NEEDS),
        // A fall makes the civilization a Successor State (AR-0128).
        ...collapseTimerKinds(peopleFavor, formSuccessorState),
        // Containment incidents (AR-0146), which injure Engineering crew (AR-0167).
        ...nutrilliumTimerKinds(INCIDENT_INJURY_HOOKS),
        // Injuries heal, worsen or kill (AR-0167).
        ...INJURY_TIMER_KINDS,
        // Outbreaks rise, hold or clear (AR-0168).
        ...OUTBREAK_TIMER_KINDS,
        // The food clock, starvation and rationing (AR-0164).
        ...FOOD_TIMER_KINDS,
        // The cryo bay's NT-7 upkeep; sleepers grow restless after founding (E20).
        ...cryoTimerKinds(NO_FOUNDING),
        ...(dev ? DEV_TIMER_KINDS : {}),
      }),
      measures,
    ),
    views: defineViewParts({
      ...BASE_VIEW_PARTS,
      departments: departmentsViewPart(tasks, levels),
      // Other Commanders' milestones, for those the viewer detected (AR-0114): none until E24.
      knownMilestones: knownMilestonesPart(NO_DETECTION),
      // Other Commanders' Atrocities, for those the viewer detected (AR-0124): none until E24.
      atrocities: atrocitiesPart(NO_DETECTION),
      // The open milestone events, shown one at a time (AR-0115).
      milestoneEvents: MILESTONE_EVENTS_PART,
      // Where the Commander stands, what comes next and the ladder of 21 (AR-0116).
      milestones: milestonesViewPart(measures),
      // The Commander's favor with each holder, their people's combined favor and the log (AR-0118).
      favor: FAVOR_VIEW_PART,
      // NPC civilizations from Commanders and the galaxy's history (AR-0128).
      civilizations: CIVILIZATIONS_PART,
      // What the Commander knows of the systems they've seen: only the facts they've found (AR-0132).
      knowledge: knowledgeViewPart(location),
      // The local star chart from milestone 2 (AR-0142); jump range is a stand-in until E14.
      starChart: starChartViewPart(location, JUMP_DRIVE_RANGE),
      // The civilization's artifacts: saved, tradeable knowledge (AR-0137).
      artifacts: artifactsViewPart(ARTIFACT_REGISTRY),
      // Nutrillium stock, containment and the vent order (AR-0146).
      nutrillium: nutrilliumViewPart,
      // Where the vessel is and the trips it could make (AR-0148).
      travel: travelViewPart(location),
      // The jump drive: stage, range, damaged parts, the next stage (AR-0149).
      jumpDrive: jumpDriveViewPart,
      // The cargo hold: materials aboard, capacity and what's free (AR-0154).
      stockpiles: stockpilesViewPart,
      // The deposits on the body the vessel orbits and what a batch would bring in (AR-0155).
      mining: miningViewPart(location),
      // The refinery: settings, ore by grade, recent test batches (AR-0158).
      refinery: refineryViewPart,
      // Recipes for refined materials and components, with what the hold covers (AR-0160).
      fabrication: fabricationViewPart,
      // The starting manifest and the ship stores (AR-0163).
      manifest: manifestViewPart,
      ...(dev ? DEV_VIEW_PARTS : {}),
    }),
    eventVisibility: defineEventVisibility({}),
    inlineTexts: defineInlineTexts([
      galaxyNameTexts,
      milestoneEventTexts,
      npcCivilizationNameTexts,
    ]),
    devActions: dev ? DEV_ACTIONS : undefined,
    startingParts: STARTING_PARTS,
    tasks,
    levels,
    measures,
  });
}
