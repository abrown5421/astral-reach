// Accessible faces (AR-0155; 0073 75a, 75g): what's left to reach of a deposit. A deposit is far
// bigger than what can be mined at once; mining works down its accessible face. An unowned deposit
// is one shared stock: everyone mining it draws down the same face, and depletion is public.
//
// Only what's been taken is stored: the face left after the last extraction and when. A deposit
// with no entry is full. The face regrows from there (AR-0156, regrowth.ts). Residual-grade
// Nutrillium ore keeps its own stock (AR-0151), so mining it draws on the same ore the crude
// protocol does.

import type { GalaxyState } from '../galaxy/index.js';
import type { Deposit } from '../space/index.js';
import { bodyEntityPath } from '../survey/index.js';
import { residualOreAt, RESIDUAL_ORE_INPUT } from '../travel/index.js';
import { tuning } from '../tuning/index.js';
import type { DepositFace } from './face-schema.js';
import { regrownFace } from './regrowth.js';

const round3 = (n: number) => Math.round(n * 1000) / 1000;

/** Where a deposit is: the system and body it's on. */
export interface DepositSite {
  readonly systemId: string;
  readonly bodyId: string;
  readonly deposit: Deposit;
}

/** A deposit's key in the stored faces: its body's entity path and its ID. */
export function faceKey(systemId: string, bodyId: string, depositId: string): string {
  return `${bodyEntityPath(systemId, bodyId)}/deposit:${depositId}`;
}

const isResidual = (deposit: Deposit) => deposit.grade === 'residual';

/** The accessible face when full (kg). Residual ore's is its floor. */
export function fullFace(site: DepositSite): number {
  return isResidual(site.deposit) ? tuning.residualOre.floor.value : site.deposit.amount;
}

/** The accessible face left at a time (kg). */
export function faceAt(state: GalaxyState, site: DepositSite, at: number): number {
  if (isResidual(site.deposit)) return residualOreAt(state, site.systemId, at);
  const key = faceKey(site.systemId, site.bodyId, site.deposit.id);
  if (!Object.hasOwn(state.faces, key)) return site.deposit.amount;
  const stored = state.faces[key] as DepositFace;
  return regrownFace(state, site, fullFace(site), stored.kg, stored.asOf, at);
}

/** The state after `kg` is taken from a deposit's face at `at`. */
export function takeFromFace(
  state: GalaxyState,
  site: DepositSite,
  kg: number,
  at: number,
): GalaxyState {
  if (isResidual(site.deposit)) return RESIDUAL_ORE_INPUT.take(state, '', site.systemId, kg, at);
  const key = faceKey(site.systemId, site.bodyId, site.deposit.id);
  const left = round3(Math.max(0, faceAt(state, site, at) - kg));
  // Back to full, there's nothing to remember.
  const rest = Object.fromEntries(Object.entries(state.faces).filter(([k]) => k !== key));
  const faces = left >= fullFace(site) ? rest : { ...rest, [key]: { kg: left, asOf: at } };
  return { ...state, faces };
}
