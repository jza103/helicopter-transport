// The autumn valley: its places and the shape of its ground.
import { makeWorld, useWorld, groundHeight, groundSlope, hash, noise, smooth } from './world.js';
export { WATER, groundHeight, groundSlope, treesNear } from './world.js';

export const BASE = { x: 10, z: 430, y: 4 };
export const RIDGE = { x: -300, z: -320, y: 125 };

// The fire burns on a lower slope by the river; the hiker waits on a small ledge.
export const FIRE = { x: 235, z: -85 };
export const HIKER = { x: 345, z: -1290, y: 95 };
export const LEDGE = { x: 345, z: -345, y: 86 }; // a small one on the slope above the fires, where a young goat gets stuck

// Through the Narrows, where the river cuts the mountains north of the valley, lies a lake with a lodge.
export const NARROWS = { from: 560, to: 1150 }; // m north of the middle of the map
export const LAKE = { x: 21, z: -1380, rx: 190, rz: 230 };
export const LODGE = { x: 200, z: -1190, y: 4 };
/** 0 in the middle of the lake, 1 at its shore, more on land. */
export const lakeShore = (x, z) => Math.hypot((x - LAKE.x) / LAKE.rx, (z - LAKE.z) / LAKE.rz);
// The lawn beside the lodge pad, where a patient on a rope is set down.
export const LAWN = { x: LODGE.x + 26, z: LODGE.z + 6, r: 10 };
const CLIFF = 1660; // m north, where the lake country ends

// Patients are handed over here, beside the ambulance.
export const AMBULANCE = { x: BASE.x + 28, z: BASE.z + 30, y: BASE.y, r: 7 };

// Across the river from base, a few seconds' flight away.
export const HOSPITAL = { x: 215, z: 440, y: 6 };

// A hillside clearing halfway to the ridge. The Mule lives here until the ridge is built.
export const MILL = { x: -150, z: 90, y: 60 };
/** Where the Mule waits at the sawmill until it is yours. */
export const MULE_SPOT = { x: MILL.x + 3, z: MILL.z - 13, yaw: 0.5 };

/** Beside the sawmill, two cranes lift whatever the pilot has rigged (yard.js). Each load lies in its own place, along the x axis. */
export const RIG_YARD = { x: MILL.x, z: MILL.z - 30, y: MILL.y, bays: { bench: [-9, 4.5], engine: [-1.7, 4.5], windows: [7, 4.5], girder: [-10.5, -4.5], beam: [-1.4, -4.5], pump: [10.5, -4.5] } };
export const CRANES = [-8.5, 8.5].map(x => ({ x: RIG_YARD.x + x, z: RIG_YARD.z - 12, y: MILL.y }));

/** The first load of the Mule, near enough to the pad there to hook up by hand. */
export const LUMBER = { x: MILL.x + 11.5, z: MILL.z - 4.5 };

// The workshop has its own pad beside the hangar.
export const WORKSHOP = { x: BASE.x, z: BASE.z + 31, y: BASE.y };

// A slot canyon runs east from the river to a camp in a wider bowl at its end.
const CANYON = { from: 250, to: 1130 };
export const canyonZ = x => 150 + 62 * Math.sin((x - 300) / 125);
const canyonFloor = x => 8 + Math.max(0, x - 250) * 0.045;
export const CAMP = { x: 1060, z: canyonZ(1060), y: canyonFloor(1060) };
/** 1 on the canyon floor, 0 outside its walls. */
export function inCanyon(x, z) {
  const along = smooth(CANYON.from, CANYON.from + 110, x) * (1 - smooth(CANYON.to, CANYON.to + 60, x));
  return along * (1 - smooth(30, 82, Math.abs(z - canyonZ(x))));
}

// Where the night search happens, and the fields that jobs work on.
export const SEARCH = { x: 305, z: -205, r: 125 };
// Small groups of rocks on those hills. Someone who is cold sits on the far side of one, out of the wind from the valley.
export const ROCKS = [[290, -268], [345, -242], [372, -190], [262, -128], [312, -148]].map(([x, z]) => ({ x, z, lee: { x: x + 0.5, z: z - 4.6 } }));
// The same again further up the river, short of the Narrows, so the second search is not a long flight of its own.
export const SEARCH2 = { x: 225, z: -515, r: 90 };
export const ROCKS2 = [[200, -550], [255, -525], [190, -480], [265, -470]].map(([x, z]) => ({ x, z, lee: { x: x + 0.5, z: z - 4.6 } }));
export const FARM = { x: -95, z: -190, y: 18 };
export const LOADING = { x: FARM.x + 34, z: FARM.z + 8, r: 9 }; // beside the truck
// Goats live in the meadow west of the river. Places there are given as s, meters past the gate into the pen, and w, meters to the right of it.
export const RANCH = { x: -27.3, z: -60.1, ux: -0.2936, uz: -0.9559, deep: 28, wide: 14, gate: 3, wing: [-15, 13] };
export const ranchAt = (s, w) => ({ x: RANCH.x + RANCH.ux * s - RANCH.uz * w, z: RANCH.z + RANCH.uz * s + RANCH.ux * w });
export const inRanch = (x, z) => ({ s: (x - RANCH.x) * RANCH.ux + (z - RANCH.z) * RANCH.uz, w: -(x - RANCH.x) * RANCH.uz + (z - RANCH.z) * RANCH.ux });
export const SHED = { ...ranchAt(24.5, -9), r: 3.6, h: 2.7, name: 'the goat shed' };
// A wildfire burns along the hillside east of the river, in a long line.
export const FRONT = Array.from({ length: 14 }, (_, i) => ({ x: 215 + i * 11 + 8 * Math.sin(i * 0.7), z: -275 + i * 10 }));
// Level places on and below that hillside where a light helicopter can land afterwards.
export const BURNT = [{ x: 211, z: -282 }, { x: 203, z: -250 }, { x: 285, z: -219 }, { x: 220, z: -180 }, { x: 246, z: -148 }];
// The second round of fires: where campers are brought to, the fire below the summit with its water tank, and the seed truck.
export const BUS = { x: 185, z: 125, r: 9 };
export const HIGHFIRE = { x: -396, z: -330 };
export const TANK_SPOT = { x: RIDGE.x + 4, z: RIDGE.z - 21, r: 5 };
export const SEEDS = { x: 122, z: -200, r: 7 };
export const ORCHARD = { x: 5, z: 250, y: 9 };

// A power line on the slopes southwest of base, on ground cleared for it.
// Positions beside it are given as s, meters along, and off, meters to one side.
export const POWER = { a: { x: -105, z: 385 }, b: { x: -175, z: 705 }, wires: [-1.5, 0, 1.5], height: 13, clear: 15 };
POWER.length = Math.hypot(POWER.b.x - POWER.a.x, POWER.b.z - POWER.a.z);
POWER.ux = (POWER.b.x - POWER.a.x) / POWER.length; POWER.uz = (POWER.b.z - POWER.a.z) / POWER.length;
export const powerAt = (s, off) => ({ x: POWER.a.x + POWER.ux * s - POWER.uz * off, z: POWER.a.z + POWER.uz * s + POWER.ux * off });
export const alongPower = (x, z) => ({ s: (x - POWER.a.x) * POWER.ux + (z - POWER.a.z) * POWER.uz, off: -(x - POWER.a.x) * POWER.uz + (z - POWER.a.z) * POWER.ux });
// A second line, along the shore from the little power station under the waterfall to the lodge.
export const LAKE_LINE = { a: { x: 240, z: -1290 }, b: { x: 190, z: -1640 }, wires: [-1.5, 0, 1.5], height: 13 };
{
  const { a, b } = LAKE_LINE, length = Math.hypot(b.x - a.x, b.z - a.z), ux = (b.x - a.x) / length, uz = (b.z - a.z) / length;
  Object.assign(LAKE_LINE, { length, ux, uz, at: (s, off) => ({ x: a.x + ux * s - uz * off, z: a.z + uz * s + ux * off }), along: (x, z) => ({ s: (x - a.x) * ux + (z - a.z) * uz, off: -(x - a.x) * uz + (z - a.z) * ux }) });
}
const powerFloor = s => { const u = Math.min(1.1, Math.max(-0.1, s / POWER.length)); return 50 - 42 * u + 64 * u * u; };

// Things worth a photo on a tour. r and h are the solid part, for collisions.
export const LANDMARKS = {
  tower: { name: 'the lookout tower', x: 190, z: 62, r: 2.5, h: 21 },
  spires: { name: 'the twin spires', x: 98, z: -452, r: 7, h: 34 },
  arch: { name: 'the stone arch', x: 505, z: 92, r: 9, h: 20 },
};

const flats = [
  { ...LODGE, inner: 44, outer: 88 },
  { ...BASE, inner: 48, outer: 95 },
  { ...RIDGE, inner: 24, outer: 62 },
  { ...HIKER, inner: 5, outer: 30 },
  { ...LEDGE, inner: 5, outer: 30 },
  { ...CAMP, inner: 30, outer: 72 },
  { ...HOSPITAL, inner: 32, outer: 60 },
  { ...MILL, inner: 44, outer: 90 },
  { ...FARM, inner: 48, outer: 95 },
  { ...ORCHARD, inner: 52, outer: 90 },
];

export const riverX = z => 80 + 60 * Math.sin(z / 180);
/** The waterfall that feeds the lake, down the cliff at its north end. */
export const FALLS = { x: riverX(-CLIFF - 18), z: -CLIFF - 18, h: 70 };
// The valley road follows the river on its east bank.
export const ROAD = { to: 545, width: 7 };
export const roadX = z => riverX(z) + 38;

function shape(x, z) {
  const d = Math.abs(x - riverX(z));
  let h = 3 + smooth(70, 620, d) * 230;
  h += (noise(x / 150, z / 150) - 0.5) * 70 * smooth(60, 300, d);
  h += (noise(x / 45 + 9, z / 45) - 0.5) * 18 * smooth(40, 200, d);
  if (z > 0) h += smooth(560, 850, z) * 150;
  else {
    // The mountains close the valley off in the north too, but the river keeps its way through them.
    h += 150 * smooth(NARROWS.from, 850, -z) * (1 - smooth(900, NARROWS.to, -z)) * smooth(16, 85, d);
    h += (3.5 - h) * (1 - smooth(1.05, 1.45, lakeShore(x, z)));
    h += 75 * smooth(CLIFF, CLIFF + 35, -z) + 110 * smooth(CLIFF + 35, CLIFF + 270, -z);
  }
  h -= 10 * (1 - smooth(14, 34, d)) * (1 - smooth(CLIFF - 5, CLIFF + 25, -z));
  const wet = 1 - smooth(0.86, 1, lakeShore(x, z)); if (wet) h += (-9 - h) * wet;
  const cut = inCanyon(x, z), floor = canyonFloor(x);
  if (cut > 0 && h > floor) {
    // Ledges in the walls, like layered sandstone.
    const step = cut * 5, ledge = Math.floor(step) + smooth(0.15, 0.7, step % 1);
    h += (floor - h) * Math.min(1, ledge / 5);
  }
  const line = alongPower(x, z), past = Math.max(0, -line.s, line.s - POWER.length), clearing = 1 - smooth(POWER.clear, 60, Math.hypot(line.off, past));
  if (clearing > 0) h += (powerFloor(line.s) - h) * clearing;
  for (const f of flats) {
    const k = 1 - smooth(f.inner, f.outer, Math.hypot(x - f.x, z - f.z));
    h += (f.y - h) * k;
  }
  return h;
}

// Wide enough for the canyon country east of the valley.
// A needle of rock on the rim north of the canyon, with a flat top just big enough for a small helicopter.
export const NEEDLE = { x: 900, z: -60, w: 10, d: 10, up: 34, kind: 'needle', name: 'the needle' };
NEEDLE.top = shape(NEEDLE.x, NEEDLE.z) + NEEDLE.up;
export const BOULDERS = [...ROCKS, ...ROCKS2].flatMap(({ x, z }) => [[0, 0, 8, 4.4, 5.5], [5.4, -1.2, 4.2, 5, 3.6], [-5.2, -0.9, 3.4, 4, 2.6]].map(([dx, dz, w, d, up]) => ({ x: x + dx, z: z + dz, w, d, up, top: shape(x + dx, z + dz) + up, kind: 'rock', name: 'the rocks' })));
// A rock on the western rim, split in two. The gap has a level floor, wide enough for a small helicopter between the halves.
export const SPLIT = { x: -480, z: 450 };
const splitTop = shape(SPLIT.x, SPLIT.z) + 5, half = side => ({ x: SPLIT.x + side * 10.5, z: SPLIT.z, w: 7, d: 25, top: splitTop + 15 + side * 2, kind: 'split', name: 'the split rock' });
export const SPLIT_ROCK = [{ x: SPLIT.x, z: SPLIT.z, w: 15, d: 28, top: splitTop, kind: 'split', name: 'the split rock' }, half(-1), half(1)];
// Eight hollows in a ring on a high snowfield, counted clockwise from the tall stone at its head, which stands in the north.
export const RING = { x: 850, z: -450, r: 14 };
export const HOLLOWS = Array.from({ length: 8 }, (_, i) => ({ x: RING.x + Math.sin(i * Math.PI / 4) * RING.r, z: RING.z - Math.cos(i * Math.PI / 4) * RING.r }));
export const HEADSTONE = { x: RING.x, z: RING.z - 21, r: 1, h: 6.5, name: 'the tall stone' };
export const VALLEY = makeWorld({ north: -1950, cols: 215, rows: 280, shape, solids: [NEEDLE, ...BOULDERS, ...SPLIT_ROCK] });
useWorld(VALLEY); // what follows measures the ground

const SPANS = 6;
export const POLES = Array.from({ length: SPANS + 1 }, (_, i) => { const p = powerAt(i * POWER.length / SPANS, 0); return { ...p, y: groundHeight(p.x, p.z) }; });
POWER.poles = POLES;
const sag = (line, s) => {
  const n = Math.min(SPANS - 1e-6, Math.max(0, s / line.length * SPANS)), i = Math.floor(n), u = n - i, [p, q] = [line.poles[i], line.poles[i + 1]];
  return p.y + (q.y - p.y) * u + line.height - 4 * u * (1 - u);
};
/** Height of the wires at s meters along, sagging between the poles. */
export const wireY = s => sag(POWER, s);

export const trees = VALLEY.trees;
for (let n = 0; n < 5200 && trees.length < 1300; n++) {
  const x = (hash(n, 1) - 0.5) * 1500, z = (hash(n, 2) - 0.5) * 1500;
  if (Math.abs(x - riverX(z)) < 42 || noise(x / 90 + 40, z / 90) < 0.47 || inCanyon(x, z) > 0) continue;
  if (Object.values(LANDMARKS).some(l => Math.hypot(x - l.x, z - l.z) < l.r + 16)) continue;
  if (ROCKS.some(r => Math.hypot(x - r.x, z - r.z) < 15)) continue;
  const line = alongPower(x, z); if (Math.abs(line.off) < 34 && line.s > -30 && line.s < POWER.length + 30) continue;
  if (flats.some(f => Math.hypot(x - f.x, z - f.z) < f.inner + 14)) continue;
  const y = groundHeight(x, z), s = groundSlope(x, z);
  if (y > 190 || Math.hypot(s.x, s.z) > 0.95) continue;
  trees.push([x, z, 7 + hash(n, 3) * 8, y]);
}

// Loggers work on the steep slope above the sawmill. Tall firs still stand between the felled
// logs, which lie with one end at these places and point downhill.
export const CUT = { x: -310, z: 45, y: groundHeight(-310, 45) };
const fall = groundSlope(CUT.x, CUT.z), steep = Math.hypot(fall.x, fall.z), DOWN = { x: -fall.x / steep, z: -fall.z / steep };
/** A place on the cut: meters downhill and meters across the slope from its middle. */
export const onCut = (down, across) => ({ x: CUT.x + DOWN.x * down - DOWN.z * across, z: CUT.z + DOWN.z * down + DOWN.x * across });
export const LOGS = [[23, 0], [10, -18], [-23, -16], [-7, -3], [3, 14], [-16, 14]].map(p => onCut(...p));
export const LOG_YARD = { x: MILL.x + 22, z: MILL.z + 30, r: 8 }; // by the trucks at the sawmill
export const LOG_TRUCKS = [36, 42].map(x => ({ x: MILL.x + x, z: MILL.z + 12, y: groundHeight(MILL.x + x, MILL.z + 12) }));
for (let n = 0, put = 0; n < 400 && put < 22; n++) {
  const { x, z } = onCut((hash(n, 5) - 0.5) * 88, (hash(n, 6) - 0.5) * 76);
  if (LOGS.some(l => Math.hypot(x - l.x, z - l.z) < 7.5 || Math.hypot(x - l.x - DOWN.x * 8, z - l.z - DOWN.z * 8) < 6) || trees.some(t => Math.hypot(x - t[0], z - t[1]) < 7)) continue;
  trees.push([x, z, 12 + hash(n, 7) * 5, groundHeight(x, z)]); put++;
}

LAKE_LINE.poles = Array.from({ length: SPANS + 1 }, (_, i) => { const p = LAKE_LINE.at(i * LAKE_LINE.length / SPANS, 0); return { ...p, y: groundHeight(p.x, p.z) }; });
LAKE_LINE.y = s => sag(LAKE_LINE, s);

// No tree of the old forest stands against the rocks of the second search.
for (let i = trees.length - 1; i >= 0; i--) if (ROCKS2.some(r => Math.hypot(trees[i][0] - r.x, trees[i][1] - r.z) < 15)) trees.splice(i, 1);

// The forest around the lake comes last, so that every tree of the old valley stays where it was.
for (let n = 0, put = 0; n < 4200 && put < 750; n++) {
  const x = (hash(n, 11) - 0.5) * 1500, z = -850 - hash(n, 12) * 1000, line = LAKE_LINE.along(x, z);
  if (Math.abs(x - riverX(z)) < 42 || noise(x / 90 + 40, z / 90) < 0.42 || lakeShore(x, z) < 1.12) continue;
  if (ROCKS2.some(r => Math.hypot(x - r.x, z - r.z) < 15) || Math.hypot(x - LODGE.x, z - LODGE.z) < 58 || Math.hypot(x - HIKER.x, z - HIKER.z) < 19 || Math.hypot(x - FALLS.x, z - FALLS.z) < 60) continue;
  if (Math.abs(line.off) < 24 && line.s > -20 && line.s < LAKE_LINE.length + 20) continue;
  const y = groundHeight(x, z), s = groundSlope(x, z);
  if (y > 190 || Math.hypot(s.x, s.z) > 0.95) continue;
  trees.push([x, z, 7 + hash(n, 13) * 8, y]); put++;
}
