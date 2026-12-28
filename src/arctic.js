// The frozen north: a ski village by the sea, a mountain with a half-built lift, a steep
// snowy ridge, and an ice station out on the pack ice.
import { makeWorld, smooth, hash, noise } from './world.js';

const ICE = 0.5, LEAD = -9; // the pack ice is flat, and open leads run through it
export const VILLAGE = { x: 0, z: 430, y: 12 };
export const SNOW_SHOP = { x: VILLAGE.x, z: VILLAGE.z + 31, y: VILLAGE.y };
// A patient on a rope is set down here, outside the clinic. One in the cabin lands on the pad.
export const CLINIC = { x: VILLAGE.x + 28, z: VILLAGE.z + 28, y: VILLAGE.y, r: 7 };
export const STATION = { x: 900, z: -170, y: 2 };
export const STATION_DROP = { x: STATION.x + 2, z: STATION.z + 30, r: 7 };

// The ridge runs west to east. Its south face is steep and loaded with snow.
const RIDGE = { from: -330, to: 270, z: -600, high: 215, wide: 390 };
export const crestZ = x => RIDGE.z + 14 * Math.sin(x / 60);
const PEAK = { x: -400, z: -130, high: 185, wide: 520 };
const shoreX = z => 345 + 45 * Math.sin(z / 170) + 18 * Math.sin(z / 61 + 2);
export const leadX = z => 575 + 55 * Math.sin(z / 130);
const crossZ = x => 130 + 45 * Math.sin(x / 110);

function raw(x, z) {
  const range = RIDGE.high * (smooth(RIDGE.from - 130, RIDGE.from + 30, x) * (1 - smooth(RIDGE.to - 40, RIDGE.to + 90, x))) * (1 + 0.05 * Math.sin(x / 47)) * Math.max(0, 1 - Math.abs(z - crestZ(x)) / RIDGE.wide) ** 1.3;
  const peak = PEAK.high * (1 - smooth(0, PEAK.wide, Math.hypot(x - PEAK.x, z - PEAK.z)));
  const high = Math.cbrt(range ** 3 + peak ** 3);
  let h = 12 + high + (noise(x / 95, z / 95) - 0.5) * 16 + (noise(x / 38 + 5, z / 38) - 0.5) * 7 * smooth(5, 60, high);
  h += smooth(600, 850, -x) * 130 + smooth(610, 850, z) * 120;
  return h;
}
const level = (x, z, inner, outer, y = raw(x, z)) => ({ x, z, y, inner, outer });

// The lift climbs from beside the village towards the peak. Each tower stands on its own footing.
export const LIFT = { from: { x: -105, z: 215 }, to: { x: -305, z: -65 } };
const along = k => ({ x: LIFT.from.x + (LIFT.to.x - LIFT.from.x) * k, z: LIFT.from.z + (LIFT.to.z - LIFT.from.z) * k });
export const FOOTINGS = [0.25, 0.5, 0.75].map(k => ({ ...along(k), r: 2 }));

// The rope lies in one wheel on each tower, on the side where the chairs go up, and starts and ends beside the stations.
const long = Math.hypot(LIFT.to.x - LIFT.from.x, LIFT.to.z - LIFT.from.z), ux = (LIFT.to.x - LIFT.from.x) / long, uz = (LIFT.to.z - LIFT.from.z) / long;
const beside = p => ({ x: p.x - uz * 2.6, z: p.z + ux * 2.6 });
export const WHEELS = FOOTINGS.map(p => ({ ...beside(p), pole: { x: p.x, z: p.z } }));
export const ROPE_FROM = beside(LIFT.from);
export const ROPE_START = { x: ROPE_FROM.x + ux * 10, z: ROPE_FROM.z + uz * 10 };
export const ROPE_END = { x: LIFT.to.x - ux * 11, z: LIFT.to.z - uz * 11, r: 3 };

// Skiers step off on the steep side of the ridge and are met on the snowfield below.
export const SKI_TOP = { x: -170, z: crestZ(-170) + 13, r: 5 };
export const SKI_END = { x: -150, z: -215, r: 9 };
// Wind has piled snow up just below the crest, above the road and the hamlet.
export const CORNICES = [-35, 40, 115, 190].map(x => ({ x, z: crestZ(x) + 22 }));
export const HAMLET = { x: 80, z: -95 };
export const DEBRIS = { x: 45, z: -245, r: 60 };

// A refuge on the crest, with a stone ledge in front that is far too narrow to land on.
const TOP = { x: -100, z: crestZ(-100) };
export const REFUGE = { ...TOP, y: raw(TOP.x, TOP.z) + 2.5, w: 26, d: 5.4 };

const flats = [
  level(VILLAGE.x, VILLAGE.z, 62, 120, VILLAGE.y),
  level(LIFT.from.x, LIFT.from.z, 12, 34), level(LIFT.to.x, LIFT.to.z, 14, 40), ...FOOTINGS.map(f => level(f.x, f.z, 9, 27)),
  level(SKI_END.x, SKI_END.z, 18, 50), level(HAMLET.x, HAMLET.z, 42, 80),
];
function shape(x, z) {
  let h = raw(x, z);
  for (const f of flats) h += (f.y - h) * (1 - smooth(f.inner, f.outer, Math.hypot(x - f.x, z - f.z)));
  const sea = smooth(-50, 25, x - shoreX(z));
  if (!sea) return h;
  // Pack ice, with low ridges where the floes grind together, and dark open water between them.
  const camp = 1 - smooth(45, 80, Math.hypot(x - STATION.x, z - STATION.z));
  let ice = ICE + 3.2 * smooth(0.76, 0.9, noise(x / 42, z / 42)) * (1 - camp) + (STATION.y - ICE) * camp;
  if (sea === 1 && (Math.abs(x - leadX(z)) < 20 || (x > leadX(z) && Math.abs(z - crossZ(x)) < 15))) ice = LEAD;
  return h + (ice - h) * sea;
}

const cabin = (x, z, w, d, high, tone) => ({ x: VILLAGE.x + x, z: VILLAGE.z + z, w, d, top: VILLAGE.y + high, kind: 'cabin', tone, name: 'a cabin' });
const houses = [
  cabin(-29, 4, 14, 16, 7, 0), cabin(-46, -28, 10, 13, 7, 1), cabin(-26, -40, 12, 10, 7.5, 2), cabin(-52, 26, 11, 11, 7, 3), cabin(-30, 44, 13, 10, 7, 1),
  cabin(2, 58, 12, 10, 7, 2), cabin(52, 4, 10, 14, 7.5, 3), cabin(50, -26, 12, 10, 7, 0),
  { ...cabin(46, 38, 12, 20, 6.5, 0), kind: 'clinic', name: 'the clinic' },
];
export const CHURCH = { x: VILLAGE.x + 22, z: VILLAGE.z - 52 };
const church = [{ ...cabin(22, -52, 9, 16, 8, 0), kind: 'church', name: 'the church' }, { ...cabin(22, -41, 5, 5, 21, 0), kind: 'steeple', name: 'the church' }];
const hamletY = flats.at(-1).y;
const farms = [[-22, -8, 1], [-4, 14, 0], [18, -12, 3], [27, 13, 2]].map(([x, z, tone]) => ({ x: HAMLET.x + x, z: HAMLET.z + z, w: 11, d: 9, top: hamletY + 7, kind: 'cabin', tone, name: 'a cabin' }));
const stops = [[LIFT.from, 1], [LIFT.to, 6]].map(([p, i]) => ({ x: p.x, z: p.z, w: 9, d: 9, top: (i === 1 ? flats[1].y : flats[2].y) + 8, kind: 'lift', name: 'the lift station' }));
const at = (x, z, w, d, top, kind, bottom) => ({ x: STATION.x + x, z: STATION.z + z, w, d, top: STATION.y + top, ...(bottom && { bottom: STATION.y + bottom }), kind, name: 'the station' });
const station = [at(-30, -8, 11, 26, 7.5, 'lab', 1.6), at(-30, 18, 11, 12, 7.5, 'lab', 1.6), at(26, -24, 13, 13, 9, 'dome'), at(-8, -36, 1.4, 1.4, 34, 'mast')];
const refuge = [{ x: REFUGE.x, z: REFUGE.z, w: REFUGE.w, d: REFUGE.d, top: REFUGE.y, kind: 'ledge', name: 'the ledge' }, { x: REFUGE.x - 17.5, z: REFUGE.z, w: 9, d: 7, top: REFUGE.y + 4.5, kind: 'refuge', name: 'the refuge' }];
// An icebreaker waits in the lead for spring.
export const BREAKER = { x: leadX(-20), z: -20, y: 6 };
const ship = [{ x: BREAKER.x, z: BREAKER.z, w: 20, d: 84, top: BREAKER.y }, { x: BREAKER.x, z: BREAKER.z + 14, w: 17, d: 18, top: BREAKER.y + 15 }].map(s => ({ ...s, kind: 'ship', name: 'the icebreaker' }));

// The reindeer graze east of the road; their winter pen is by the village.
export const HERD = { x: 235, z: 60, r: 22 };
export const PEN = { x: 62, z: 318, r: 17 };
// Young ice over old leads. `bears` is the share of a helicopter's weight each place can carry.
/** `bears` is how many kilograms the ice carries. */
// A hurt skier on a rib of rock, with loaded snow above the gullies on both sides.
export const RIB = { x: 78, z: -375 };
// Where a satellite may have come down. The ice there carries only part of any helicopter.
export const FALLEN = [{ x: 700, z: -262 }, { x: 762, z: -62 }, { x: 684, z: -152 }];
export const THIN = [{ x: 460, z: 300, bears: 440 }, { x: 685, z: 50, bears: 350 }, { x: 465, z: -255, bears: 270 }].map(p => ({ ...p, r: 6 }));

/** The open ice has nothing to slow the wind down. */
const breeze = (x, z) => { const sea = smooth(0, 160, x - shoreX(z)); return { faster: 1 + 0.2 * sea, rough: -0.08 * sea }; };
// Flat rock on the very top of the mountain, and a block of old, clear ice frozen into the pack.
export const CAIRN = { x: -390, z: -120, w: 12, d: 12, top: raw(-390, -120) + 1.6, kind: 'cairn', name: 'the summit' };
export const BERG = { x: 830, z: 320, w: 14, d: 9, top: ICE + 10, kind: 'berg', name: 'the ice block' };
// A stranded iceberg with a cave in it, open to the south and just big enough to fly into.
export const CAVE = { x: 1040, z: 480, y: ICE + 1.5, wide: 20, deep: 26, high: 14 };
const berg = (x, z, w, d, top, bottom) => ({ x: CAVE.x + x, z: CAVE.z + z, w, d, top: CAVE.y + top, ...(bottom && { bottom: CAVE.y + bottom }), kind: 'cave', name: 'the iceberg' });
export const CAVE_ICE = [berg(0, 0, CAVE.wide, CAVE.deep, 0), berg(-13, 0, 6, CAVE.deep, CAVE.high + 1), berg(13, 0, 6, CAVE.deep, CAVE.high + 1), berg(0, -16, 32, 6, CAVE.high + 1), berg(0, -3, 32, 32, CAVE.high + 8, CAVE.high)];
export const ARCTIC = makeWorld({ cols: 215, rows: 170, shape, solids: [...houses, ...church, ...farms, ...stops, ...station, ...ship, ...refuge, CAIRN, BERG, ...CAVE_ICE], breeze });
const near = (p, q, r) => Math.hypot(p.x - q.x, p.z - q.z) < r;

const packed = [VILLAGE, SNOW_SHOP, STATION, CLINIC];
/** How much loose snow lies here for a rotor to blow up, 0 to 1. */
export function looseSnow(x, z) {
  const p = { x, z };
  if (near(p, CAVE, 24)) return 0.08; // bare ice
  if (near(p, REFUGE, 30)) return 0.12; // the wind keeps the crest almost bare
  if (packed.some(o => near(p, o, 14))) return 0.15;
  if (near(p, VILLAGE, 60)) return 0.35;
  const sea = smooth(-20, 25, x - shoreX(z));
  return 1 - 0.5 * sea;
}

for (let n = 0; n < 4200 && ARCTIC.trees.length < 900; n++) {
  const x = -800 + hash(n, 1) * 1130, z = -780 + hash(n, 2) * 1560, i = Math.round((x - ARCTIC.west) / 10), j = Math.round((z - ARCTIC.north) / 10);
  const X = ARCTIC.west + i * 10, Z = ARCTIC.north + j * 10, p = { x: X, z: Z }, y = ARCTIC.grid[j * (ARCTIC.cols + 1) + i];
  if (noise(X / 80 + 7, Z / 80) < 0.46 || y > 92 || X > shoreX(Z) - 60) continue;
  // The faces below the ridge are swept clean by slides, and the runs are kept open.
  if (X > -230 && X < 290 && Z < -150 && Z > -700) continue;
  const t = Math.min(1, Math.max(0, ((X - LIFT.from.x) * (LIFT.to.x - LIFT.from.x) + (Z - LIFT.from.z) * (LIFT.to.z - LIFT.from.z)) / 118400)), line = along(t);
  if (near(p, line, 34) || near(p, VILLAGE, 88) || near(p, HAMLET, 58) || near(p, PEN, 40) || ARCTIC.trees.some(o => o[0] === X && o[1] === Z)) continue;
  ARCTIC.trees.push([X, Z, 7 + hash(n, 3) * 7, y]);
}
