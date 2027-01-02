// The training airfield of the pilot license course (license.js): flat, open and marked out, so that every maneuver has
// something to line up with. North is towards -z. Drawn by airfieldview.js.
import { makeWorld, useWorld, world, smooth, noise } from './world.js';

/** Height of the field itself, m. */
export const FIELD_Y = 10;
export const RUNWAY = { x: 0, from: 340, to: -340, wide: 24 };
export const SCHOOL_PAD = { x: 60, z: 300 };
export const HOVER_SPOT = { x: 60, z: 210 };
export const FAR_PAD = { x: 60, z: -90 };
export const STEEP_SPOT = { x: 140, z: -60 };
export const TALL_SPOT = { x: 140, z: 200 }; // for the maximum performance takeoff, with trees right ahead
export const CLEARING = { x: 260, z: 60, r: 24 };
export const PINNACLE = { x: 270, z: -220, w: 18, up: 25 };
export const MAST = { x: 450, z: 450 }; // what the turns go around
export const ROAD_Z = -640; // runs east and west, for the S-turns

const shape = (x, z) => {
  // Flat where anything is flown, with low hills far off so that the horizon has something on it.
  const out = Math.max(smooth(750, 1050, Math.abs(x + 150)), smooth(1150, 1400, Math.abs(z)));
  return FIELD_Y + out * (30 + 55 * noise(x / 210, z / 210));
};
const before = world();
export const AIRFIELD = makeWorld({ west: -1200, north: -1400, cols: 210, rows: 280, shape, solids: [{ x: PINNACLE.x, z: PINNACLE.z, w: PINNACLE.w, d: PINNACLE.w, top: FIELD_Y + PINNACLE.up, name: 'the pinnacle' }] });
const tree = (x, z, h) => AIRFIELD.trees.push([x, z, h, FIELD_Y]);
for (let i = 0; i < 64; i++) { const a = i * 2.39996, r = CLEARING.r + 3 + (i % 3) * 6; tree(CLEARING.x + Math.sin(a) * r, CLEARING.z + Math.cos(a) * r, 11 + (i % 5)); }
for (let x = -24; x <= 24; x += 6) tree(TALL_SPOT.x + x, TALL_SPOT.z - 50 - (x % 12 ? 4 : 0), 13);
if (before) useWorld(before);
