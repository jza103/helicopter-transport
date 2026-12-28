// The fleet. `after` is how many finished jobs, on any map, bring it. Each helicopter is a set of multipliers on tuning.js, so the sliders
// on the Tune screen shift all of them together.
import { TUNE } from './tuning.js';

export const AIRCRAFT = {
  small: {
    name: 'Wren', kind: 'Light', after: 0, seats: 3, lift: 250, hoist: false,
    about: 'Nimble and cheap to run. Fine for light crates, tourists and a patient on a rescue rope. Lumber is more than it should carry, and wind throws it around.',
    k: { emptyMass: 0.5, fuelMax: 0.47, rotorRadius: 0.8, fullThrust: 0.5, heaveDamping: 0.48, tiltResponse: 1.2, tiltDamping: 1.1, yawRate: 1.15, linearDrag: 0.75, flatPlateArea: 0.65, enginePower: 0.45, profilePower: 0.5, bucketSize: 0.3, fillRate: 0.5 },
    look: { scale: 0.8, body: 0xe0a526, blades: 2 },
  },
  medium: {
    name: 'Mule', kind: 'Utility', after: 6, seats: 6, lift: 900, hoist: true,
    about: 'The all-rounder. Lifts lumber, fuel, a full water bucket and the rescue basket.', arrives: 'You have earned a bigger helicopter: the sawmill crew in the autumn valley lends you their Mule. Land on the sawmill pad to fly it.',
    k: {}, look: { scale: 1, body: 0xd9412b, blades: 3 },
  },
  heavy: {
    name: 'Atlas', kind: 'Heavy', after: 20, seats: 12, lift: 2300, hoist: true,
    about: 'Lifts more than twice as much as the Mule. Slow to answer the controls, thirsty, and needs room.', arrives: 'The Atlas heavy lifter has arrived in the hangar.',
    k: { emptyMass: 2.2, fuelMax: 2, rotorRadius: 1.45, fullThrust: 2.7, heaveDamping: 2.4, tiltResponse: 0.78, tiltDamping: 0.9, yawRate: 0.72, linearDrag: 1.5, flatPlateArea: 1.9, enginePower: 2.45, profilePower: 2.2, bucketSize: 2.2, fillRate: 2 },
    look: { scale: 1.42, body: 0x3c7a86, blades: 5 },
  },
};

const cache = {};
/** The tuning numbers for one helicopter. */
export function specOf(craft) {
  const c = (cache[craft] ??= Object.create(TUNE)), k = AIRCRAFT[craft].k;
  for (const n in k) c[n] = TUNE[n] * k[n];
  return c;
}
