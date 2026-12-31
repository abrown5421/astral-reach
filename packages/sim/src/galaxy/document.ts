import {
  HEAD_DEPARTURE_TIMER,
  headsOf,
  rollDeparture,
  withHeadTraits,
  type HeadRng,
} from '../departments/heads-build.js';
import { DEPARTMENTS_PART_ID, startingDepartments } from '../departments/starting.js';
import type { CommanderDepartments, CommanderDepartmentsV1 } from '../departments/schema.js';
import { startingFavor } from '../favor/part.js';
import { createRng } from '../rng/index.js';
import { childSeed, streamSeed } from '../seed/index.js';
import { defineDocumentType, migration } from '../storage/index.js';
import { compareTimers, type Timer } from '../timers/schema.js';
import {
  GalaxyStateSchema,
  GalaxyStateV1Schema,
  GalaxyStateV2Schema,
  GalaxyStateV3Schema,
  GalaxyStateV4Schema,
  GalaxyStateV5Schema,
  GalaxyStateV6Schema,
  GalaxyStateV7Schema,
  GalaxyStateV8Schema,
  GalaxyStateV9Schema,
  GalaxyStateV10Schema,
  GalaxyStateV11Schema,
  GalaxyStateV12Schema,
  GalaxyStateV13Schema,
  GalaxyStateV14Schema,
  GalaxyStateV15Schema,
  GalaxyStateV16Schema,
  GalaxyStateV17Schema,
  GalaxyStateV18Schema,
  GalaxyStateV19Schema,
  GalaxyStateV20Schema,
  GalaxyStateV21Schema,
  GalaxyStateV22Schema,
  GalaxyStateV23Schema,
  GalaxyStateV24Schema,
  GalaxyStateV25Schema,
  GalaxyStateV26Schema,
  GalaxyStateV27Schema,
  GalaxyStateV28Schema,
  GalaxyStateV29Schema,
  GalaxyStateV30Schema,
  GalaxyStateV31Schema,
  GalaxyStateV32Schema,
  GalaxyStateV33Schema,
  GalaxyStateV34Schema,
  GalaxyStateV35Schema,
  GalaxyStateV36Schema,
  GalaxyStateV37Schema,
  GalaxyStateV38Schema,
  GalaxyStateV39Schema,
} from './state.js';

/** The galaxy document type and its migrations. */
export const GALAXY_DOCUMENT = defineDocumentType({
  name: 'galaxy',
  currentVersion: 39,
  current: GalaxyStateSchema,
  versions: {
    1: GalaxyStateV1Schema,
    2: GalaxyStateV2Schema,
    3: GalaxyStateV3Schema,
    4: GalaxyStateV4Schema,
    5: GalaxyStateV5Schema,
    6: GalaxyStateV6Schema,
    7: GalaxyStateV7Schema,
    8: GalaxyStateV8Schema,
    9: GalaxyStateV9Schema,
    10: GalaxyStateV10Schema,
    11: GalaxyStateV11Schema,
    12: GalaxyStateV12Schema,
    13: GalaxyStateV13Schema,
    14: GalaxyStateV14Schema,
    15: GalaxyStateV15Schema,
    16: GalaxyStateV16Schema,
    17: GalaxyStateV17Schema,
    18: GalaxyStateV18Schema,
    19: GalaxyStateV19Schema,
    20: GalaxyStateV20Schema,
    21: GalaxyStateV21Schema,
    22: GalaxyStateV22Schema,
    23: GalaxyStateV23Schema,
    24: GalaxyStateV24Schema,
    25: GalaxyStateV25Schema,
    26: GalaxyStateV26Schema,
    27: GalaxyStateV27Schema,
    28: GalaxyStateV28Schema,
    29: GalaxyStateV29Schema,
    30: GalaxyStateV30Schema,
    31: GalaxyStateV31Schema,
    32: GalaxyStateV32Schema,
    33: GalaxyStateV33Schema,
    34: GalaxyStateV34Schema,
    35: GalaxyStateV35Schema,
    36: GalaxyStateV36Schema,
    37: GalaxyStateV37Schema,
    38: GalaxyStateV38Schema,
    39: GalaxyStateV39Schema,
  },
  migrations: {
    // 1 → 2 (AR-0037): Commanders gain an optional `ownerlessSince`; every existing one is owned.
    1: migration(GalaxyStateV1Schema, GalaxyStateV2Schema, (doc) => ({
      ...doc,
      schemaVersion: 2 as const,
    })),
    // 2 → 3 (AR-0063): the galaxy pins its template version (0093). Every galaxy before it has
    // only ever had template version 1.
    2: migration(GalaxyStateV2Schema, GalaxyStateV3Schema, (doc) => ({
      ...doc,
      schemaVersion: 3 as const,
      templateVersion: 1,
    })),
    // 3 → 4 (AR-0091): the galaxy records its enrollment. Every galaxy before it was made by dev
    // tools, scenarios or tests, which place their Commanders directly: closed from the start.
    3: migration(GalaxyStateV3Schema, GalaxyStateV4Schema, (doc) => ({
      ...doc,
      schemaVersion: 4 as const,
      enrollment: {
        status: 'closed' as const,
        windowEndsAt: doc.createdAt,
        closedAt: doc.createdAt,
      },
    })),
    // 4 → 5 (AR-0092): Commanders record their status and their activity and visit times. Their
    // status follows `ownerlessSince`; with no record of either time, both start at the galaxy's
    // latest time, so nobody decays for a past nobody tracked.
    4: migration(GalaxyStateV4Schema, GalaxyStateV5Schema, (doc) => ({
      ...doc,
      schemaVersion: 5 as const,
      commanders: Object.fromEntries(
        Object.entries(doc.commanders).map(([id, commander]) => [
          id,
          {
            ...commander,
            status:
              commander.ownerlessSince === undefined ? ('active' as const) : ('ownerless' as const),
            lastActivityAt: doc.advancedTo,
            lastVisitAt: doc.advancedTo,
          },
        ]),
      ),
    })),
    // 5 → 6 (AR-0098): Commanders' recent events are kept for the "while you were away" report.
    // Nothing was kept before, so every log starts empty.
    5: migration(GalaxyStateV5Schema, GalaxyStateV6Schema, (doc) => ({
      ...doc,
      schemaVersion: 6 as const,
      eventLogs: {},
    })),
    // 6 → 7 (AR-0101): Commanders gain their departments. Each existing Commander gets what a new
    // one gets: the departments starting part's stream from the Commander's seed (generator
    // version 1's derivation, the only version so far), built at the time they joined.
    6: migration(GalaxyStateV6Schema, GalaxyStateV7Schema, (doc) => {
      let sequence = doc.sequence;
      const departments: Record<string, CommanderDepartmentsV1> = {};
      for (const [id, commander] of Object.entries(doc.commanders)) {
        const rng = createRng(
          childSeed(streamSeed(doc.seed, 'commander', id), DEPARTMENTS_PART_ID),
        );
        departments[id] = startingDepartments(rng, commander.joinedAt, () => `head-${sequence++}`);
      }
      return { ...doc, schemaVersion: 7 as const, sequence, departments };
    }),
    // 7 → 8 (AR-0102): department tasks. Nothing ran before, so nobody has any.
    7: migration(GalaxyStateV7Schema, GalaxyStateV8Schema, (doc) => ({
      ...doc,
      schemaVersion: 8 as const,
      tasks: {},
    })),
    // 8 → 9 (AR-0106): heads gain their seeded traits, and each head's departure is scheduled, as
    // for a new Commander (generator version 1's streams, the only version so far). A departure that
    // falls before the galaxy's latest time resolves on its next advance.
    8: migration(GalaxyStateV8Schema, GalaxyStateV9Schema, (doc) => {
      const rngFor: HeadRng = (headId, purpose) =>
        createRng(childSeed(streamSeed(doc.seed, 'head', headId), purpose));
      let sequence = doc.sequence;
      const timers: Timer[] = [...doc.timers];
      const departments: Record<string, CommanderDepartments> = {};
      for (const [commanderId, own] of Object.entries(doc.departments)) {
        const upgraded = withHeadTraits(own, rngFor);
        departments[commanderId] = upgraded;
        for (const { department, head } of headsOf(upgraded)) {
          const departure = rollDeparture(
            rngFor(head.id, 'departure'),
            head.bornAt,
            head.appointedAt,
          );
          timers.push({
            id: `timer-${sequence}`,
            kind: HEAD_DEPARTURE_TIMER,
            startedAt: doc.advancedTo,
            duration: Math.max(0, departure.at - doc.advancedTo),
            payload: { department, headId: head.id, cause: departure.cause },
            owner: commanderId,
            sequence,
          });
          sequence++;
        }
      }
      timers.sort(compareTimers);
      return { ...doc, schemaVersion: 9 as const, sequence, departments, timers };
    }),
    // 9 → 10 (AR-0112): awarded milestones. Every Commander so far has started, so each has
    // Expedition, awarded when they joined; nothing else could be met before milestones existed.
    9: migration(GalaxyStateV9Schema, GalaxyStateV10Schema, (doc) => ({
      ...doc,
      schemaVersion: 10 as const,
      milestones: Object.fromEntries(
        Object.values(doc.commanders).map((c) => [
          c.id,
          { awarded: [{ number: 1, at: c.joinedAt }] },
        ]),
      ),
    })),
    // 10 → 11 (AR-0115): the milestone event queue. No milestone event has been shown yet, so
    // every award waits to be seen, from Expedition on.
    10: migration(GalaxyStateV10Schema, GalaxyStateV11Schema, (doc) => ({
      ...doc,
      schemaVersion: 11 as const,
      milestones: Object.fromEntries(
        Object.entries(doc.milestones).map(([id, m]) => [id, { awarded: m.awarded, closed: 0 }]),
      ),
    })),
    // 11 → 12 (AR-0118): favor. Each Commander gets what a new one gets, set when they joined:
    // A.R.I. at 75, the Crew and the A.R.I. Loyalists at 60. Nothing has changed favor yet.
    11: migration(GalaxyStateV11Schema, GalaxyStateV12Schema, (doc) => ({
      ...doc,
      schemaVersion: 12 as const,
      favor: Object.fromEntries(
        Object.values(doc.commanders).map((c) => [c.id, startingFavor(c.joinedAt)]),
      ),
    })),
    // 12 → 13 (AR-0119): favor records gain optional rest shifts and A.R.I.'s defection mark.
    // Nobody has either yet, so every record carries over as it is.
    12: migration(GalaxyStateV12Schema, GalaxyStateV13Schema, (doc) => ({
      ...doc,
      schemaVersion: 13 as const,
    })),
    // 13 → 14 (AR-0122): faction records gain the optional time of their last severe event. None
    // has happened yet, so every record carries over as it is.
    13: migration(GalaxyStateV13Schema, GalaxyStateV14Schema, (doc) => ({
      ...doc,
      schemaVersion: 14 as const,
    })),
    // 14 → 15 (AR-0124): a Commander's favor gains an optional list of Atrocities. None has been
    // committed yet, so every Commander's favor carries over as it is.
    14: migration(GalaxyStateV14Schema, GalaxyStateV15Schema, (doc) => ({
      ...doc,
      schemaVersion: 15 as const,
    })),
    // 15 → 16 (AR-0123): faction records gain their optional time at Friendly or better, a
    // Commander's favor the optional underground and time of a purge. None exists yet, so favor
    // carries over as it is.
    15: migration(GalaxyStateV15Schema, GalaxyStateV16Schema, (doc) => ({
      ...doc,
      schemaVersion: 16 as const,
    })),
    // 16 → 17 (AR-0125): Commanders gain an optional time of their last return. Until a
    // Commander comes back after being away it means since they joined, so nothing changes.
    16: migration(GalaxyStateV16Schema, GalaxyStateV17Schema, (doc) => ({
      ...doc,
      schemaVersion: 17 as const,
    })),
    // 17 → 18 (AR-0126): a Commander's favor gains an optional collapse record. No stage has been
    // tracked yet; the next favor change sets it, so favor carries over as it is.
    17: migration(GalaxyStateV17Schema, GalaxyStateV18Schema, (doc) => ({
      ...doc,
      schemaVersion: 18 as const,
    })),
    // 18 → 19 (AR-0127): a Commander's favor gains an optional record of recovery actions. None
    // has been taken yet, so favor carries over as it is.
    18: migration(GalaxyStateV18Schema, GalaxyStateV19Schema, (doc) => ({
      ...doc,
      schemaVersion: 19 as const,
    })),
    // 19 → 20 (AR-0128): galaxies gain their NPC civilizations from Commanders and their history.
    // No civilization has fallen, retired or broken away yet, so both start empty.
    19: migration(GalaxyStateV19Schema, GalaxyStateV20Schema, (doc) => ({
      ...doc,
      schemaVersion: 20 as const,
      civilizations: {},
      history: [],
    })),
    // 20 → 21 (AR-0132): galaxies gain each Commander's knowledge. Nobody has found or surveyed
    // anything yet; what arrival shows is worked out when read, so it starts empty.
    20: migration(GalaxyStateV20Schema, GalaxyStateV21Schema, (doc) => ({
      ...doc,
      schemaVersion: 21 as const,
      knowledge: {},
    })),
    // 21 → 22 (AR-0137): galaxies gain artifacts. None has been made yet, so they start empty.
    21: migration(GalaxyStateV21Schema, GalaxyStateV22Schema, (doc) => ({
      ...doc,
      schemaVersion: 22 as const,
      artifacts: {},
    })),
    // 22 → 23 (AR-0138): galaxies gain scan results. No scan has been placed yet.
    22: migration(GalaxyStateV22Schema, GalaxyStateV23Schema, (doc) => ({
      ...doc,
      schemaVersion: 23 as const,
      scans: {},
    })),
    // 23 → 24 (AR-0139): scan boards keep their Core Samples. None has been taken yet.
    23: migration(GalaxyStateV23Schema, GalaxyStateV24Schema, (doc) => ({
      ...doc,
      schemaVersion: 24 as const,
      scans: Object.fromEntries(
        Object.entries(doc.scans).map(([commanderId, boards]) => [
          commanderId,
          Object.fromEntries(
            Object.entries(boards).map(([key, board]) => [key, { ...board, samples: [] }]),
          ),
        ]),
      ),
    })),
    // 24 → 25 (AR-0146): galaxies gain each Commander's Nutrillium. Commanders already there keep
    // their starting stock, rolled from their seed when read, so it starts empty.
    24: migration(GalaxyStateV24Schema, GalaxyStateV25Schema, (doc) => ({
      ...doc,
      schemaVersion: 25 as const,
      nutrillium: {},
    })),
    // 25 → 26 (AR-0148): galaxies gain each Commander's vessel. Every vessel so far is where it
    // arrived (there was no travel), which is what no entry means, so it starts empty.
    25: migration(GalaxyStateV25Schema, GalaxyStateV26Schema, (doc) => ({
      ...doc,
      schemaVersion: 26 as const,
      vessels: {},
    })),
    // 26 → 27 (AR-0149): galaxies gain each Commander's jump drive. Every drive so far is as it
    // arrived (nothing repaired or upgraded it), which is what no entry means, so it starts empty.
    26: migration(GalaxyStateV26Schema, GalaxyStateV27Schema, (doc) => ({
      ...doc,
      schemaVersion: 27 as const,
      jumpDrives: {},
    })),
    // 27 → 28 (AR-0151): galaxies gain residual ore taken from systems. None was taken before, so
    // every system is at its floor, which is what no entry means.
    27: migration(GalaxyStateV27Schema, GalaxyStateV28Schema, (doc) => ({
      ...doc,
      schemaVersion: 28 as const,
      residualOre: {},
    })),
    // 28 → 29 (AR-0154): Commanders gain stockpiles. Nothing could be stored before, so every
    // Commander starts with none, which is what no entry means.
    28: migration(GalaxyStateV28Schema, GalaxyStateV29Schema, (doc) => ({
      ...doc,
      schemaVersion: 29 as const,
      stockpiles: {},
    })),
    // 29 → 30 (AR-0155): galaxies gain deposits' faces. Nothing could be mined before, so every
    // deposit is full, which is what no entry means.
    29: migration(GalaxyStateV29Schema, GalaxyStateV30Schema, (doc) => ({
      ...doc,
      schemaVersion: 30 as const,
      faces: {},
    })),
    // 30 → 31 (AR-0158): Commanders gain refinery records. No one could refine before, so every
    // Commander has none, which is what no entry means.
    30: migration(GalaxyStateV30Schema, GalaxyStateV31Schema, (doc) => ({
      ...doc,
      schemaVersion: 31 as const,
      refinery: {},
    })),
    // 31 → 32 (AR-0163): Commanders gain ship stores. No entry means the stores their manifest
    // rolled, as of when they joined (storesOf), so every Commander starts with none stored.
    31: migration(GalaxyStateV31Schema, GalaxyStateV32Schema, (doc) => ({
      ...doc,
      schemaVersion: 32 as const,
      stores: {},
    })),
    // 32 → 33 (AR-0164): ship stores gain the rationing policy, off (no one could ration before).
    32: migration(GalaxyStateV32Schema, GalaxyStateV33Schema, (doc) => ({
      ...doc,
      schemaVersion: 33 as const,
      stores: Object.fromEntries(
        Object.entries(doc.stores).map(([id, stores]) => [id, { ...stores, rationing: false }]),
      ),
    })),
    // 33 → 34 (AR-0165): Commanders gain passenger records. No entry means every passenger asleep,
    // which is how every Commander still was (no one could wake them before).
    33: migration(GalaxyStateV33Schema, GalaxyStateV34Schema, (doc) => ({
      ...doc,
      schemaVersion: 34 as const,
      passengers: {},
    })),
    // 34 → 35 (AR-0166): Commanders gain hunting knowledge. No entry means no species known, which
    // is how every Commander still was (no one could hunt or survey a species before).
    34: migration(GalaxyStateV34Schema, GalaxyStateV35Schema, (doc) => ({
      ...doc,
      schemaVersion: 35 as const,
      hunting: {},
    })),
    // 35 → 36 (AR-0167): Commanders gain injury records. No entry means no one injured, which is
    // how every Commander still was (injuries did nothing before).
    35: migration(GalaxyStateV35Schema, GalaxyStateV36Schema, (doc) => ({
      ...doc,
      schemaVersion: 36 as const,
      injuries: {},
    })),
    // 36 → 37 (AR-0168): Commanders gain outbreak records. No entry means no outbreaks, which is
    // how every Commander still was (no one could fall sick before).
    36: migration(GalaxyStateV36Schema, GalaxyStateV37Schema, (doc) => ({
      ...doc,
      schemaVersion: 37 as const,
      outbreaks: {},
    })),
    // 37 → 38 (AR-0169): Commanders gain medicine records. No entry means nothing researched or
    // resisted, which is how every Commander still was.
    37: migration(GalaxyStateV37Schema, GalaxyStateV38Schema, (doc) => ({
      ...doc,
      schemaVersion: 38 as const,
      medicine: {},
    })),
    // 38 → 39 (AR-0170): outbreaks gain what the lab knows. Nothing yet: no lab test had run and no
    // pathogen had been named.
    38: migration(GalaxyStateV38Schema, GalaxyStateV39Schema, (doc) => ({
      ...doc,
      schemaVersion: 39 as const,
      outbreaks: Object.fromEntries(
        Object.entries(doc.outbreaks).map(([id, own]) => [
          id,
          {
            ...own,
            list: own.list.map((o) => ({
              ...o,
              lab: { results: {}, ruledOut: [], identified: false },
            })),
          },
        ]),
      ),
    })),
  },
});
