// The valley as a height grid. Rendering and physics share the same triangles,
// so the skids touch exactly what the player sees.
export const SIZE = 1700;
export const CELLS = 170;
const STEP = SIZE / CELLS;
export const WATER = -2.5;

export const BASE = { x: 10, z: 430, y: 4 };
export const RIDGE = { x: -300, z: -320, y: 125 };

// The fire burns on a lower slope by the river; the hiker waits on a small ledge.
export const FIRE = { x: 235, z: -85 };
export const HIKER = { x: 345, z: -345, y: 86 };

const flats = [
  { ...BASE, inner: 48, outer: 95 },
  { ...RIDGE, inner: 24, outer: 62 },
  { ...HIKER, inner: 5, outer: 30 },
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

function shape(x, z) {
  const d = Math.abs(x - riverX(z));
  let h = 3 + smooth(70, 620, d) * 230;
  h += (noise(x / 150, z / 150) - 0.5) * 70 * smooth(60, 300, d);
  h += (noise(x / 45 + 9, z / 45) - 0.5) * 18 * smooth(40, 200, d);
  h += smooth(560, 850, Math.abs(z)) * 150;
  h -= 10 * (1 - smooth(14, 34, d));
  for (const f of flats) {
    const k = 1 - smooth(f.inner, f.outer, Math.hypot(x - f.x, z - f.z));
    h += (f.y - h) * k;
  }
  return h;
}

const grid = new Float32Array((CELLS + 1) ** 2);
for (let j = 0; j <= CELLS; j++)
  for (let i = 0; i <= CELLS; i++)
    grid[j * (CELLS + 1) + i] = shape(i * STEP - SIZE / 2, j * STEP - SIZE / 2);

export const gridHeight = (i, j) => grid[j * (CELLS + 1) + i];
export const gridPos = i => i * STEP - SIZE / 2;

export function groundHeight(x, z) {
  const gx = Math.min(CELLS - 1e-6, Math.max(0, (x + SIZE / 2) / STEP));
  const gz = Math.min(CELLS - 1e-6, Math.max(0, (z + SIZE / 2) / STEP));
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

// Trees: [x, z, height, ground]
export const trees = [];
for (let n = 0; n < 5200 && trees.length < 1300; n++) {
  const x = (hash(n, 1) - 0.5) * 1500, z = (hash(n, 2) - 0.5) * 1500;
  if (Math.abs(x - riverX(z)) < 42 || noise(x / 90 + 40, z / 90) < 0.47) continue;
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
