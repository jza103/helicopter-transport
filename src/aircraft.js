// The fleet. `forceTrim` has a spring on the cyclic (see `force` in cockpit.js). `after` is how many finished jobs, on any map, bring it. Each helicopter is a set of multipliers on tuning.js, so the sliders
// on the Tune screen shift all of them together.
import { TUNE } from './tuning.js';

export const AIRCRAFT = {
  small: {
    name: 'Wren', kind: 'Light', after: 0, seats: 3, lift: 250, hoist: false, loud: 1, blow: 0.7, beam: { wide: 0.65, far: 1.6 },
    about: 'Nimble, light and quiet. The right one near animals and tourists, on thin ice and on roofs. Lumber is more than it should carry, and wind throws it around. Its light is a narrow beam that reaches far.',
    k: { emptyMass: 0.5, fuelMax: 0.47, rotorRadius: 0.8, fullThrust: 0.5, heaveDamping: 0.48, tiltResponse: 1.2, tiltDamping: 1.1, yawRate: 1.15, linearDrag: 0.75, flatPlateArea: 0.65, enginePower: 0.45, profilePower: 0.5, bucketSize: 0.3, fillRate: 0.5 },
    look: { scale: 0.8, body: 0xe0a526, blades: 2 },
  },
  medium: {
    name: 'Mule', kind: 'Utility', after: 6, seats: 6, lift: 900, hoist: true, forceTrim: true, loud: 1.35, blow: 1, beam: { wide: 2, far: 0.85 }, floats: true,
    about: 'The all-rounder. Lifts lumber, fuel, a full water bucket and the rescue basket. Louder than the Wren. Its light is a wide flood for open water and winch work. It can wear floats, to land on water.', arrives: 'You have earned a bigger helicopter: the sawmill crew in the autumn valley lends you their Mule. Land on the sawmill pad to fly it.',
    k: {}, look: { scale: 1, body: 0xd9412b, blades: 3 },
  },
  heavy: {
    name: 'Atlas', kind: 'Heavy', after: 20, seats: 12, lift: 2300, hoist: true, forceTrim: true, loud: 1.9, blow: 1.5, beam: { wide: 1.5, far: 1 },
    about: 'Lifts more than twice as much as the Mule. Slow to answer the controls, thirsty and very loud, and its downwash reaches far.', arrives: 'The Atlas heavy lifter has arrived in the hangar.',
    k: { emptyMass: 2.2, fuelMax: 2, rotorRadius: 1.45, fullThrust: 2.7, heaveDamping: 2.4, tiltResponse: 0.78, tiltDamping: 0.9, yawRate: 0.72, linearDrag: 1.5, flatPlateArea: 1.9, enginePower: 2.45, profilePower: 2.2, bucketSize: 2.2, fillRate: 2 },
    look: { scale: 1.42, body: 0x3c7a86, blades: 5 },
  },
  // Two rotors that turn opposite ways, so there is no torque to hold and no tail rotor. `rotorRadius` is that of
  // one rotor with the area of both. `rotors` says where the two really are: m before and behind the middle, and how wide.
  tandem: {
    name: 'Bison', kind: 'Cargo giant', after: 28, seats: 25, lift: 5000, hoist: true, forceTrim: true, loud: 2.4, blow: 2, beam: { wide: 1.5, far: 1 }, hooks: 2, ramp: true, wheels: true, rotors: { apart: 6, radius: 7.5 },
    about: 'Two big rotors that turn opposite ways, so the nose does not swing when you pull power. Lifts twice as much as the Atlas, holds long loads on two hooks, and has a ramp at the back. Slow to turn, and its downwash is a storm.', arrives: 'The Bison, a giant with two rotors, has landed at the hangar. New jobs need its two hooks and its rear ramp.',
    k: { emptyMass: 4.2, fuelMax: 3.3, rotorRadius: 2, rotorHeight: 1.6, fullThrust: 4.7, heaveDamping: 4.6, tiltResponse: 0.66, tiltDamping: 0.85, yawRate: 0.5, yawQuick: 0.4, linearDrag: 2.6, flatPlateArea: 3.4, enginePower: 5.1, profilePower: 4.4, torqueYaw: 0, tailSlip: 0, translatingDrift: 0, tailFin: 0.4, weathervane: 0.4, pullLurch: 0.3, liftRoll: 0.5, bucketSize: 4.3, fillRate: 4 },
    look: { scale: 1.9, body: 0x5a6ea3, blades: 3, winch: 1, mirror: 2.35 },
  },
};

// `loud` counts from the Wren and `blow`, the reach of the downwash, from the Mule, because the jobs
// that care about each were tuned in those. The slider stretches or shrinks the differences.
const scaled = k => Math.max(0.2, 1 + (k - 1) * TUNE.sizeMatters);
export const loudness = craft => scaled(AIRCRAFT[craft].loud);
export const downwash = craft => scaled(AIRCRAFT[craft].blow);

/** The light under the nose: degrees across and meters of reach. `beam` counts from the sliders, and another slider makes the helicopters more or less alike. */
export const lightOf = craft => { const b = AIRCRAFT[craft].beam, k = v => Math.max(0.2, 1 + (v - 1) * TUNE.lampDiffer); return { wide: TUNE.lampWidth * k(b.wide), far: TUNE.lampRange * k(b.far) }; };

const cache = {};
/** The tuning numbers for one helicopter. */
export function specOf(craft) {
  const c = (cache[craft] ??= Object.create(TUNE)), k = AIRCRAFT[craft].k;
  for (const n in k) c[n] = TUNE[n] * k[n];
  return c;
}
