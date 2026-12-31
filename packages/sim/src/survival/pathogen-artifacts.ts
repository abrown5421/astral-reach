// Pathogen Profiles and Treatment Protocols (AR-0170; 0078 98d): the pathogen puzzle's artifacts.
// A Pathogen Profile is a saved identification: an outbreak of that pathogen is known at once, and
// research into its infection type goes faster. A Treatment Protocol is the targeted treatment for
// it, needing fewer doses. Both are tradeable (copies, 0100 S6); receiving a profile identifies the
// receiver's outbreaks of that pathogen.

import { artifactsOf, makeArtifact } from '../artifacts/artifacts.js';
import {
  PathogenProfilePayloadSchema,
  TreatmentProtocolPayloadSchema,
  type PathogenProfilePayload,
  type TreatmentProtocolPayload,
} from '../artifacts/payloads.js';
import { artifactKind, createArtifactRegistry } from '../artifacts/registry.js';
import type { Artifact, ArtifactKind } from '../artifacts/schema.js';
import type { CommanderId, GalaxyState } from '../galaxy/index.js';
import type { InfectionType } from './pathogens.js';

export const PATHOGEN_PROFILE = 'pathogen-profile';
export const TREATMENT_PROTOCOL = 'treatment-protocol';

/** Marks a Commander's outbreaks of a pathogen identified. */
export function identifyOutbreaks(
  state: GalaxyState,
  commanderId: CommanderId,
  pathogenId: string,
): GalaxyState {
  if (!Object.hasOwn(state.outbreaks, commanderId)) return state;
  const own = state.outbreaks[commanderId];
  if (own === undefined || !own.list.some((o) => o.pathogenId === pathogenId)) return state;
  return {
    ...state,
    outbreaks: {
      ...state.outbreaks,
      [commanderId]: {
        ...own,
        list: own.list.map((o) =>
          o.pathogenId === pathogenId ? { ...o, lab: { ...o.lab, identified: true } } : o,
        ),
      },
    },
  };
}

const profileKind = artifactKind<PathogenProfilePayload>({
  kind: PATHOGEN_PROFILE,
  payload: PathogenProfilePayloadSchema,
  title: (p) => `Pathogen Profile: ${p.pathogenId} (${p.type})`,
  received: (state, owner, payload) => identifyOutbreaks(state, owner, payload.pathogenId),
});

const protocolKind = artifactKind<TreatmentProtocolPayload>({
  kind: TREATMENT_PROTOCOL,
  payload: TreatmentProtocolPayloadSchema,
  title: (p) => `Treatment Protocol: ${p.pathogenId} (${p.type})`,
});

export const SURVIVAL_ARTIFACT_KINDS = [profileKind, protocolKind] as const;
const registry = createArtifactRegistry(SURVIVAL_ARTIFACT_KINDS);

interface PathogenPayload {
  readonly pathogenId: string;
  readonly type: InfectionType;
}

function held(state: GalaxyState, owner: string, kind: ArtifactKind): PathogenPayload[] {
  return artifactsOf(state, owner)
    .filter((a: Artifact) => a.kind === kind)
    .map((a) => a.payload as PathogenPayload);
}

/** The pathogens a Commander holds a Pathogen Profile of, optionally of one infection type. */
export function profiledPathogens(
  state: GalaxyState,
  owner: string,
  type?: InfectionType,
): PathogenPayload[] {
  return held(state, owner, PATHOGEN_PROFILE).filter((p) => type === undefined || p.type === type);
}

export const holdsProfile = (state: GalaxyState, owner: string, pathogenId: string): boolean =>
  held(state, owner, PATHOGEN_PROFILE).some((p) => p.pathogenId === pathogenId);

export const holdsProtocol = (state: GalaxyState, owner: string, pathogenId: string): boolean =>
  held(state, owner, TREATMENT_PROTOCOL).some((p) => p.pathogenId === pathogenId);

/** Makes one of the two artifacts for a pathogen, unless its owner holds one already. */
function makeOnce(
  state: GalaxyState,
  owner: string,
  kind: typeof PATHOGEN_PROFILE | typeof TREATMENT_PROTOCOL,
  pathogen: PathogenPayload,
  activity: string,
  now: number,
): { readonly state: GalaxyState; readonly artifactId: string | null } {
  if (held(state, owner, kind).some((p) => p.pathogenId === pathogen.pathogenId)) {
    return { state, artifactId: null };
  }
  const made = makeArtifact(state, registry, {
    kind,
    owner,
    payload: { pathogenId: pathogen.pathogenId, type: pathogen.type },
    activity,
    now,
  });
  return { state: made.state, artifactId: made.artifact.id };
}

/** A Pathogen Profile, from a correct treatment trial. */
export const makeProfile = (
  state: GalaxyState,
  owner: string,
  pathogen: PathogenPayload,
  now: number,
) => makeOnce(state, owner, PATHOGEN_PROFILE, pathogen, 'treatment-trial', now);

/** A Treatment Protocol: an identified pathogen whose infection type's treatment is researched. */
export const makeProtocol = (
  state: GalaxyState,
  owner: string,
  pathogen: PathogenPayload,
  activity: string,
  now: number,
) => makeOnce(state, owner, TREATMENT_PROTOCOL, pathogen, activity, now);
