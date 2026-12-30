// The deep jungle: a trading post on a brown river, a temple under the trees, three villages,
// and a gorge where a bridge is going up. The canopy closes over everything else.
import { makeWorld, smooth, hash, noise, landHeight, useWorld, CELL } from './world.js';

export const riverZ = x => 215 + 75 * Math.sin(x / 215) + 26 * Math.sin(x / 83 + 1);
export const creekX = z => 330 + 34 * Math.sin(z / 125) + 9 * Math.sin(z / 47);
export const FALLS = { z: -610 }; // the creek drops into its gorge here
const BRIDGE_Z = -260, RIM = 30;

export const POST = { x: -110, z: 55, y: 9 };
export const JUNGLE_SHOP = { x: POST.x - 36, z: POST.z + 4, y: POST.y };
export const TEMPLE = { x: -440, z: -390, y: 38, wide: 46, steps: 6, rise: 5.6 };
/** Where the scanner looks for ruins: five lines from west to east, over the forest beside the temple. */
export const SCAN = { x: -255, z: -350, long: 280, gap: 45, lines: 3 };
/** The hole in the canopy, at the foot of the temple stairs. */
export const DIG = { x: TEMPLE.x + 2, z: TEMPLE.z + 48, y: TEMPLE.y, r: 6, hole: 12 };

export const BRIDGE = { x: creekX(BRIDGE_Z), z: BRIDGE_Z, y: RIM };
export const YARD = { x: BRIDGE.x - 108, z: BRIDGE_Z + 6, y: RIM }; // the pad beside the site
export const CHUTE = { x: YARD.x + 27, z: YARD.z - 20, y: RIM, r: 3 };
export const FORMS = [-46, 0, 46].map((x, i) => ({ x: BRIDGE.x + x, z: BRIDGE_Z, top: RIM + 6, w: 5, name: ['the near pier', 'the middle pier', 'the far pier'][i] }));

/** A clearing in the forest where nobody lives, the stone jaguar that lies there, and where it goes. */
export const CLEARING = { x: -60, z: -230, y: 26, clear: 27 };
export const IDOL = { x: CLEARING.x + 5, z: CLEARING.z - 6, yaw: 0.7 };
export const PLINTH = { x: POST.x - 4, z: POST.z + 34, y: POST.y, r: 6 };

// Each village has an open place in the middle. `r` is the ring for a load or a landing.
export const VILLAGES = {
  fishers: { name: 'the fishing village', x: 570, z: riverZ(570) + 98, y: 8, r: 8, clear: 40 },
  school: { name: 'the school', x: -400, z: 500, y: 16, r: 8, clear: 34 },
  hills: { name: 'the hill farm', x: 770, z: -300, y: 64, r: 8, clear: 32 },
};
const { fishers, school, hills } = VILLAGES;

// After the flood: the village crossing over the creek has lost its middle, and new houses go up on high ground.
// A long load has to lie along `yaw`. Yaw 0 points north.
export const CROSSING = { name: 'the crossing', x: creekX(60), z: 60, y: 13, r: 3, yaw: Math.PI / 2, gap: 16 };
export const NEWTOWN = { x: 762, z: -222, y: 60 };
export const PLOTS = [[-12, -3, 0.4], [13, 7, -0.7]].map(([x, z, yaw], i) => ({ name: ['the first plot', 'the second plot'][i], x: NEWTOWN.x + x, z: NEWTOWN.z + z, y: NEWTOWN.y, r: 3, yaw }));

// Steep-sided hills of bare rock with trees on top: x, z, radius, height.
const DOMES = [[-690, -120, 120, 150], [-640, -610, 150, 175], [-180, -690, 120, 140], [40, -520, 95, 105], [620, -640, 150, 180], [930, -560, 130, 150], [1040, -60, 135, 165], [1010, 420, 110, 120], [130, 620, 120, 125], [-720, 330, 115, 120], [800, 690, 130, 135]];
const level = (p, inner, outer) => ({ x: p.x, z: p.z, y: p.y, inner, outer });
const flats = [level(POST, 52, 96), level(TEMPLE, 36, 100), level(DIG, 18, 60), level(YARD, 44, 78), level(CLEARING, 24, 60), level({ ...BRIDGE, x: BRIDGE.x + 62 }, 26, 60), level(fishers, 42, 80), level(school, 36, 72), level(hills, 34, 74), level({ ...CROSSING, y: CROSSING.y - 0.5 }, 48, 80), level(NEWTOWN, 36, 62)];

function raw(x, z) {
  const north = smooth(40, 420, -z);
  let h = 8 + 7 * noise(x / 90, z / 90) + north * (20 + 46 * noise(x / 170 + 3, z / 170)) + smooth(330, 640, z) * 34 * noise(x / 130, z / 130 + 8) + (noise(x / 34, z / 34) - 0.5) * 5;
  h += smooth(600, 850, -x) * 90 + smooth(1080, 1300, x) * 110 + smooth(620, 850, Math.abs(z)) * 90;
  for (const [a, b, r, high] of DOMES) {
    const d = Math.hypot(x - a, z - b) * (0.86 + 0.3 * noise(x / 45 + a, z / 45));
    if (d < r) h += high * (1 - smooth(r * 0.45, r, d)) * (0.9 + 0.2 * noise(x / 30, z / 30 + b));
  }
  return h;
}
function shape(x, z) {
  let h = raw(x, z);
  for (const f of flats) h += (f.y - h) * (1 - smooth(f.inner, f.outer, Math.hypot(x - f.x, z - f.z)));
  const river = 1 - smooth(34, 66, Math.abs(z - riverZ(x)));
  h += (-7 - h) * river;
  // The creek has cut a gorge, from the waterfall down to the river.
  if (z < riverZ(x) && z > FALLS.z) h += (-6 - h) * (1 - smooth(13, 34, Math.abs(x - creekX(z))));
  return h;
}

const at = (p, x, z, w, d, high, kind, tone, name) => ({ x: p.x + x, z: p.z + z, w, d, top: p.y + high, kind, tone, name });
const hut = (p, x, z, w = 9, d = 8, tone = 0) => at(p, x, z, w, d, 6.2, 'hut', tone, 'a hut');
const huts = [
  hut(fishers, -25, -8, 9, 8, 1), hut(fishers, -23, 13, 9, 9, 0), hut(fishers, 24, 14, 10, 8, 2), hut(fishers, 26, -7, 8, 9, 0), hut(fishers, 2, 28, 11, 8, 1),
  { ...at(school, -21, -4, 9, 24, 6.5, 'school', 0, 'the school') }, hut(school, 20, -14, 8, 8, 1), hut(school, 21, 9, 8, 9, 2),
  hut(hills, -20, 9, 9, 8, 0), hut(hills, 19, 13, 9, 9, 2), hut(hills, 4, -22, 10, 7, 1),
];
const post = [at(POST, -30, -20, 13, 20, 7.5, 'store', 0, 'the trading post'), hut(POST, 6, -38, 10, 8, 1), hut(POST, 38, -26, 9, 9, 2)];
const temple = Array.from({ length: TEMPLE.steps }, (_, i) => { const w = TEMPLE.wide - i * 7; return at(TEMPLE, 0, 0, w, w, TEMPLE.rise * (i + 1), 'step', i, 'the temple'); });
temple.push(at(TEMPLE, 0, 0, 8, 8, TEMPLE.rise * TEMPLE.steps + 5, 'shrine', 0, 'the temple'));
const site = [at(CHUTE, 0, -8, 5, 5, 9.5, 'mixer', 0, 'the concrete mixer'), hut(YARD, -26, -10, 10, 7, 2)];
const stubs = [-1, 1].map(s => ({ x: CROSSING.x + s * (CROSSING.gap / 2 + 14), z: CROSSING.z, w: 28, d: 5, top: CROSSING.y, kind: 'stub', name: 'the broken bridge' }));
const piers = FORMS.map(f => ({ x: f.x, z: f.z, w: f.w, d: f.w, top: f.top, kind: 'pier', name: 'the formwork' }));

// Places that belong to no job (findlist.js): a hole in the leaves, a carved wall in the gorge, a tight clearing and a bare hilltop.
export const IDOL_HOLE = { x: -350, z: -240 };
export const FACE = { x: creekX(-470), z: -470, y: 18 };
export const MAIL_PLANE = { x: 560, z: -10 };
export const TABLETOP = { x: 33, z: -563, w: 14, d: 14, top: raw(33, -563) + 3, kind: 'table', name: 'the stone table' };
/** The stone seat on top of it. It faces north, over the forest. */
export const THRONE = { x: TABLETOP.x + 5.6, z: TABLETOP.z + 5.2, y: TABLETOP.top, find: 'tabletop', r: 1 };

// The creek runs out over a lip of rock and falls clear of the cliff. Behind the water is a dry ledge with a roof.
// The water covers the only opening from wall to wall, so nothing gives the room away.
export const LEDGE = { x: creekX(FALLS.z), z: -595.5, y: 44, w: 19, d: 23, water: -583 };
const rock = (x, z, w, d, top, bottom) => ({ x: LEDGE.x + x, z: LEDGE.z + z, w, d, top, ...(bottom && { bottom }) });
export const FALLS_ROCK = [rock(0, 0, 66, LEDGE.d, LEDGE.y), rock(0, 0, 66, LEDGE.d, 71, LEDGE.y + 15), ...[-1, 1].map(s => rock(s * (LEDGE.w + 23.5) / 2, 0, 23.5, LEDGE.d, 70, LEDGE.y - 1)), rock(0, -11.5, 66, 2, 70, LEDGE.y - 1)].map(s => ({ ...s, kind: 'lip', name: 'the rock' }));

/** The gorge funnels the wind a little. */
const breeze = (x, z) => { const slot = z < 60 && z > FALLS.z ? 1 - smooth(25, 60, Math.abs(x - creekX(z))) : 0; return { faster: 1 + 0.15 * slot, rough: 0.1 * slot - 0.05 }; };
export const JUNGLE = makeWorld({ cols: 215, rows: 170, shape, solids: [...post, ...huts, ...temple, ...site, ...piers, ...stubs, TABLETOP, ...FALLS_ROCK], breeze });

// Trees here are [x, z, height, ground, crown]: bare trunks under wide crowns (see treeReach).
useWorld(JUNGLE);
const near = (p, x, z) => Math.hypot(p.x - x, p.z - z);
const clearings = [[IDOL_HOLE, 4.5], [MAIL_PLANE, 9.5], [TABLETOP, 34], [CLEARING, CLEARING.clear], [CROSSING, 40], [NEWTOWN, 42], [POST, 58], [{ x: POST.x + 10, z: POST.z + 70 }, 50], [YARD, 48], [{ x: CHUTE.x + 14, z: CHUTE.z }, 30], ...Object.values(VILLAGES).map(v => [v, v.clear])];
const grow = (x, z, h, crown) => JUNGLE.trees.push([x, z, h, landHeight(x, z), crown]);
const slope = (x, z) => Math.hypot(landHeight(x + 5, z) - landHeight(x - 5, z), landHeight(x, z + 5) - landHeight(x, z - 5)) / 10;
// A ring of tall trees leaves just enough room over the dig.
for (let i = 0; i < 9; i++) { const a = i * 0.698 + 0.35, crown = 8.2 + hash(i, 5) * 1.6, r = DIG.hole + crown + hash(i, 6) * 1.5; const x = DIG.x + Math.cos(a) * r, z = DIG.z + Math.sin(a) * r; if (Math.max(Math.abs(x - TEMPLE.x), Math.abs(z - TEMPLE.z)) > TEMPLE.wide / 2 + 3) grow(x, z, 27 + hash(i, 7) * 4, crown); }
const ring = JUNGLE.trees.length;
const GAP = 16;
for (let j = 0; j < 1690 / GAP; j++) for (let i = 0; i < 2140 / GAP; i++) {
  const x = JUNGLE.west + 5 + (i + 0.15 + 0.7 * hash(i, j)) * GAP, z = JUNGLE.north + 5 + (j + 0.15 + 0.7 * hash(j + 40, i)) * GAP, y = landHeight(x, z), big = hash(i + 9, j + 3);
  const crown = 7.5 + 3 * big, h = big > 0.95 ? 37 + 5 * hash(j, i) : 21 + 9 * hash(i + 2, j);
  if (y < 1.5 || slope(x, z) > 1.15) continue;
  if (Math.abs(x - creekX(z)) < 44 && Math.abs(z - BRIDGE.z) < 34 || Math.abs(z - BRIDGE.z) < 26 && x > YARD.x && x < BRIDGE.x + 78) continue;
  if (clearings.some(([p, r]) => near(p, x, z) < r + crown * 0.8) || near(DIG, x, z) < DIG.hole + crown + 1) continue;
  if (Math.max(Math.abs(x - TEMPLE.x), Math.abs(z - TEMPLE.z)) < TEMPLE.wide / 2 + 4) continue;
  if (JUNGLE.trees.slice(0, ring).some(t => Math.hypot(t[0] - x, t[1] - z) < 9)) continue;
  grow(x, z, h, crown);
}
/** Palms are ordinary trees with a small crown. */
export const PALM = 3.2;
for (const [p, n, r] of [[POST, 12, 50], [fishers, 12, 36], [school, 7, 31], [hills, 6, 29], [YARD, 5, 42]]) for (let i = 0; i < n; i++) {
  const a = i / n * 6.283 + hash(i, r), x = p.x + Math.cos(a) * r, z = p.z + Math.sin(a) * r;
  if (landHeight(x, z) > 0.5 && !JUNGLE.solids.some(s => Math.abs(s.x - x) < s.w / 2 + 3 && Math.abs(s.z - z) < s.d / 2 + 3) && !FORMS.some(f => Math.abs(f.z - z) < 15 && x > YARD.x + 20)) grow(x, z, 9 + 4 * hash(n, i), PALM);
}
