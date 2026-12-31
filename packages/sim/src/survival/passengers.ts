// Reading and writing a Commander's passengers (AR-0165). A Commander with no entry has every
// starting passenger asleep and no standing wake order.

import type { CommanderId, GalaxyState } from '../galaxy/index.js';
import { tuning } from '../tuning/index.js';
import type { CommanderPassengers } from './passengers-schema.js';

/** A Commander's passengers (everyone asleep if nothing is stored yet). */
export function passengersOf(state: GalaxyState, commanderId: CommanderId): CommanderPassengers {
  return (
    state.passengers[commanderId] ?? {
      cryo: tuning.survival.passengers.value,
      awake: 0,
      wakeOrder: 0,
    }
  );
}

/** The state with the Commander's passengers replaced. */
export function withPassengers(
  state: GalaxyState,
  commanderId: CommanderId,
  passengers: CommanderPassengers,
): GalaxyState {
  return { ...state, passengers: { ...state.passengers, [commanderId]: passengers } };
}
