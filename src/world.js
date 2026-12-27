// The ground every map is made of: a height grid, trees and solid boxes. Drawing and rules
// share the same triangles, so the skids touch exactly what the player sees.
// One map is in use at a time. A Game switches to its own map before it does anything.
export const CELL = 10, WATER = -2.5;

export const smooth = (a, b, v) => {
  const t = Math.min(1, Math.max(0, (v - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
export const hash = (x, z) => {
  const s = Math.sin(x * 127.1 + z * 311.7) * 43758.5453;
  return s - Math.floor(s);
};
export function noise(x, z) {
  const xi = Math.floor(x), zi = Math.floor(z);
  const u = smooth(0, 1, x - xi), v = smooth(0, 1, z - zi);
  const a = hash(xi, zi), b = hash(xi + 1, zi), c = hash(xi, zi + 1), d = hash(xi + 1, zi + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}

/**
 * shape(x, z) gives the height of the bare ground. Trees are [x, z, height, ground], with the
 * width of the crown added for jungle trees, and may be added later. A solid is a box { x, z, w, d, top, bottom, name }: you can land on it, hit its
 * sides, and fly under it when it has a bottom.
 */
export function makeWorld({ west = -850, north = -850, cols, rows, shape, solids = [], breeze = null }) {
  const grid = new Float32Array((cols + 1) * (rows + 1));
  for (let j = 0; j <= rows; j++) for (let i = 0; i <= cols; i++) grid[j * (cols + 1) + i] = shape(west + i * CELL, north + j * CELL);
  const boxes = new Map();
  for (const s of solids) for (const k of cellsOver(s)) boxes.has(k) ? boxes.get(k).push(s) : boxes.set(k, [s]);
  return { west, north, cols, rows, grid, trees: [], solids, boxes, breeze, sorted: null };
}

const BLOCK = 40, EDGE = 12; // m, and how far around a box it is still found
const key = (x, z) => Math.floor(x / BLOCK) * 4096 + Math.floor(z / BLOCK);
function cellsOver(s) {
  const out = [];
  for (let a = Math.floor((s.x - s.w / 2 - EDGE) / BLOCK); a <= Math.floor((s.x + s.w / 2 + EDGE) / BLOCK); a++)
    for (let b = Math.floor((s.z - s.d / 2 - EDGE) / BLOCK); b <= Math.floor((s.z + s.d / 2 + EDGE) / BLOCK); b++) out.push(a * 4096 + b);
  return out;
}

let now = null;
export const useWorld = w => { now = w; };
export const world = () => now;

const at = (i, j) => now.grid[j * (now.cols + 1) + i];
/** The bare ground, without buildings. */
export function landHeight(x, z) {
  const gx = Math.min(now.cols - 1e-6, Math.max(0, (x - now.west) / CELL));
  const gz = Math.min(now.rows - 1e-6, Math.max(0, (z - now.north) / CELL));
  const i = Math.floor(gx), j = Math.floor(gz), u = gx - i, v = gz - j;
  const a = at(i, j), b = at(i + 1, j), c = at(i, j + 1), d = at(i + 1, j + 1);
  return u + v <= 1 ? a + (b - a) * u + (c - a) * v : d + (c - d) * (1 - u) + (b - d) * (1 - v);
}

const NONE = [];
export const solidsNear = (x, z) => now.boxes.get(key(x, z)) ?? NONE;
export const over = (s, x, z) => Math.abs(x - s.x) <= s.w / 2 && Math.abs(z - s.z) <= s.d / 2;
const STEP_UP = 1.5; // m below a roof that still counts as landing on it
/** Whether something at height y is on top of a box, rather than beside, inside or under it. */
export const onTop = (s, y) => y > s.top - STEP_UP;

/** The highest surface here, roofs and decks included. With y, only what lies under that height. */
export function groundHeight(x, z, y = Infinity) {
  let h = landHeight(x, z);
  if (now.solids.length) for (const s of solidsNear(x, z)) if (s.top > h && over(s, x, z) && onTop(s, y)) h = s.top;
  return h;
}

/** Roofs and decks are flat. */
export function groundSlope(x, z, y = Infinity) {
  if (now.solids.length) for (const s of solidsNear(x, z)) if (over(s, x, z) && onTop(s, y) && s.top > landHeight(x, z)) return { x: 0, z: 0 };
  const e = 2;
  return {
    x: (landHeight(x + e, z) - landHeight(x - e, z)) / (2 * e),
    z: (landHeight(x, z + e) - landHeight(x, z - e)) / (2 * e),
  };
}

/** How much of the way from a to b is free of buildings: 1 when nothing is in between. */
export function clearTo(a, b, extra = NONE) {
  let free = 1;
  const dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z;
  const test = s => {
    let t0 = 0, t1 = free;
    for (const [p, d, lo, hi] of [[a.x, dx, s.x - s.w / 2, s.x + s.w / 2], [a.z, dz, s.z - s.d / 2, s.z + s.d / 2], [a.y, dy, s.bottom ?? -99, s.top]]) {
      if (Math.abs(d) < 1e-6) { if (p < lo || p > hi) return; continue; }
      const u = (lo - p) / d, v = (hi - p) / d;
      t0 = Math.max(t0, Math.min(u, v)); t1 = Math.min(t1, Math.max(u, v));
      if (t0 >= t1) return;
    }
    free = t0;
  };
  for (const s of now.solids) test(s);
  for (const s of extra) test(s);
  return free;
}

/**
 * How far a tree reaches out from its middle at height y. A fir is a thin pole to a rotor.
 * A jungle tree (one with a crown) is a bare trunk below and a wide dome above.
 */
export function treeReach([, , height, ground, crown], y, thin = 0.8) {
  const k = (y - ground) / height;
  if (!crown) return thin;
  if (k > 1) return 0;
  return k < CROWN ? 0.6 : Math.max(0.6, crown * Math.sqrt(1 - ((k - 0.72) / 0.28) ** 2));
}
export const CROWN = 0.5; // share of a jungle tree's height where its crown begins

export function* treesNear(x, z) {
  const b = (now.sorted ??= sortTrees(now.trees));
  for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) yield* b.get(key(x + i * BLOCK, z + j * BLOCK)) ?? NONE;
}
/** The crowns around here as boxes, for keeping the camera out of the leaves. */
export function crownsNear(x, z) {
  const out = [];
  if (now.trees[0]?.[4]) for (const [a, b, h, y, r] of treesNear(x, z)) if (Math.hypot(a - x, b - z) < 38 + r) out.push({ x: a, z: b, w: r * 1.6, d: r * 1.6, bottom: y + h * CROWN, top: y + h * 0.94 });
  return out;
}
function sortTrees(trees) {
  const out = new Map();
  for (const t of trees) { const k = key(t[0], t[1]); out.has(k) ? out.get(k).push(t) : out.set(k, [t]); }
  return out;
}
