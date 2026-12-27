// The valley as a height grid. Rendering and physics share the same triangles,
// so the skids touch exactly what the player sees.
const STEP = 10;
export const WEST = -850, NORTH = -850;
export const COLS = 215, ROWS = 170; // the canyon country lies east of the valley
export const WATER = -2.5;

export const BASE = { x: 10, z: 430, y: 4 };
export const RIDGE = { x: -300, z: -320, y: 125 };

// The fire burns on a lower slope by the river; the hiker waits on a small ledge.
export const FIRE = { x: 235, z: -85 };
export const HIKER = { x: 345, z: -345, y: 86 };

// Patients are handed over here, beside the ambulance.
export const AMBULANCE = { x: BASE.x + 28, z: BASE.z + 30, y: BASE.y, r: 7 };

// Across the river from base, a few seconds' flight away.
export const HOSPITAL = { x: 215, z: 440, y: 6 };

// A hillside clearing halfway to the ridge. The Mule lives here until the ridge is built.
export const MILL = { x: -150, z: 90, y: 60 };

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
export const SEARCH = { x: 300, z: -210, r: 100 };
export const FARM = { x: -95, z: -190, y: 18 };
export const LOADING = { x: FARM.x + 34, z: FARM.z + 8, r: 9 }; // beside the truck
export const ORCHARD = { x: 5, z: 250, y: 9 };

// A power line on the slopes southwest of base, on ground cleared for it.
// Positions beside it are given as s, meters along, and off, meters to one side.
export const POWER = { a: { x: -105, z: 385 }, b: { x: -175, z: 705 }, wires: [-1.5, 0, 1.5], height: 13, clear: 15 };
POWER.length = Math.hypot(POWER.b.x - POWER.a.x, POWER.b.z - POWER.a.z);
POWER.ux = (POWER.b.x - POWER.a.x) / POWER.length; POWER.uz = (POWER.b.z - POWER.a.z) / POWER.length;
export const powerAt = (s, off) => ({ x: POWER.a.x + POWER.ux * s - POWER.uz * off, z: POWER.a.z + POWER.uz * s + POWER.ux * off });
export const alongPower = (x, z) => ({ s: (x - POWER.a.x) * POWER.ux + (z - POWER.a.z) * POWER.uz, off: -(x - POWER.a.x) * POWER.uz + (z - POWER.a.z) * POWER.ux });
const powerFloor = s => { const u = Math.min(1.1, Math.max(-0.1, s / POWER.length)); return 50 - 42 * u + 64 * u * u; };

// Things worth a photo on a tour. r and h are the solid part, for collisions.
export const LANDMARKS = {
  tower: { name: 'the lookout tower', x: 190, z: 62, r: 2.5, h: 21 },
  spires: { name: 'the twin spires', x: 98, z: -452, r: 7, h: 34 },
  arch: { name: 'the stone arch', x: 505, z: 92, r: 9, h: 20 },
};

const flats = [
  { ...BASE, inner: 48, outer: 95 },
  { ...RIDGE, inner: 24, outer: 62 },
  { ...HIKER, inner: 5, outer: 30 },
  { ...CAMP, inner: 30, outer: 72 },
  { ...HOSPITAL, inner: 32, outer: 60 },
  { ...MILL, inner: 44, outer: 90 },
  { ...FARM, inner: 48, outer: 95 },
  { ...ORCHARD, inner: 52, outer: 90 },
];

const smooth = (a, b, v) => {
  const t = Math.min(1, Math.max(0, (v - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
const hash = (x, z) => {
  const s = Math.sin(x * 127.1 + z * 311.7) * 43758.5453;
  return s - Math.floor(s);
};
function noise(x, z) {
  const xi = Math.floor(x), zi = Math.floor(z);
  const u = smooth(0, 1, x - xi), v = smooth(0, 1, z - zi);
  const a = hash(xi, zi), b = hash(xi + 1, zi), c = hash(xi, zi + 1), d = hash(xi + 1, zi + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}

export const riverX = z => 80 + 60 * Math.sin(z / 180);
// The valley road follows the river on its east bank.
export const ROAD = { to: 545, width: 7 };
export const roadX = z => riverX(z) + 38;

function shape(x, z) {
  const d = Math.abs(x - riverX(z));
  let h = 3 + smooth(70, 620, d) * 230;
  h += (noise(x / 150, z / 150) - 0.5) * 70 * smooth(60, 300, d);
  h += (noise(x / 45 + 9, z / 45) - 0.5) * 18 * smooth(40, 200, d);
  h += smooth(560, 850, Math.abs(z)) * 150;
  h -= 10 * (1 - smooth(14, 34, d));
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

const grid = new Float32Array((COLS + 1) * (ROWS + 1));
export const gridX = i => WEST + i * STEP;
export const gridZ = j => NORTH + j * STEP;
for (let j = 0; j <= ROWS; j++)
  for (let i = 0; i <= COLS; i++)
    grid[j * (COLS + 1) + i] = shape(gridX(i), gridZ(j));

export const gridHeight = (i, j) => grid[j * (COLS + 1) + i];

export function groundHeight(x, z) {
  const gx = Math.min(COLS - 1e-6, Math.max(0, (x - WEST) / STEP));
  const gz = Math.min(ROWS - 1e-6, Math.max(0, (z - NORTH) / STEP));
  const i = Math.floor(gx), j = Math.floor(gz), u = gx - i, v = gz - j;
  const a = gridHeight(i, j), b = gridHeight(i + 1, j), c = gridHeight(i, j + 1), d = gridHeight(i + 1, j + 1);
  return u + v <= 1 ? a + (b - a) * u + (c - a) * v : d + (c - d) * (1 - u) + (b - d) * (1 - v);
}

export function groundSlope(x, z) {
  const e = 2;
  return {
    x: (groundHeight(x + e, z) - groundHeight(x - e, z)) / (2 * e),
    z: (groundHeight(x, z + e) - groundHeight(x, z - e)) / (2 * e),
  };
}

const SPANS = 6;
export const POLES = Array.from({ length: SPANS + 1 }, (_, i) => { const p = powerAt(i * POWER.length / SPANS, 0); return { ...p, y: groundHeight(p.x, p.z) }; });
/** Height of the wires at s meters along, sagging between the poles. */
export function wireY(s) {
  const n = Math.min(SPANS - 1e-6, Math.max(0, s / POWER.length * SPANS)), i = Math.floor(n), u = n - i;
  return POLES[i].y + (POLES[i + 1].y - POLES[i].y) * u + POWER.height - 4 * u * (1 - u);
}

// Trees: [x, z, height, ground]
export const trees = [];
for (let n = 0; n < 5200 && trees.length < 1300; n++) {
  const x = (hash(n, 1) - 0.5) * 1500, z = (hash(n, 2) - 0.5) * 1500;
  if (Math.abs(x - riverX(z)) < 42 || noise(x / 90 + 40, z / 90) < 0.47 || inCanyon(x, z) > 0) continue;
  if (Object.values(LANDMARKS).some(l => Math.hypot(x - l.x, z - l.z) < l.r + 16)) continue;
  const line = alongPower(x, z); if (Math.abs(line.off) < 34 && line.s > -30 && line.s < POWER.length + 30) continue;
  if (flats.some(f => Math.hypot(x - f.x, z - f.z) < f.inner + 14)) continue;
  const y = groundHeight(x, z), s = groundSlope(x, z);
  if (y > 190 || Math.hypot(s.x, s.z) > 0.95) continue;
  trees.push([x, z, 7 + hash(n, 3) * 8, y]);
}

const buckets = new Map();
const key = (x, z) => Math.floor(x / 40) + ',' + Math.floor(z / 40);
for (const t of trees) {
  const k = key(t[0], t[1]);
  buckets.has(k) ? buckets.get(k).push(t) : buckets.set(k, [t]);
}
export function* treesNear(x, z) {
  for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) yield* buckets.get(key(x + a * 40, z + b * 40)) ?? [];
}
