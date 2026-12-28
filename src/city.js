// The harbor city: a street grid, the loading dock on its quay, and an oil rig out at sea.
import { makeWorld, smooth, hash, noise, WATER } from './world.js';

export const HELIPORT = { x: 130, z: 250, y: 4 };
export const CITY_SHOP = { x: HELIPORT.x, z: HELIPORT.z + 31, y: HELIPORT.y };
// The empty apron south of the workshop, where lost aircraft are set on stands. A long load lies along `yaw`.
export const STANDS = [[-14, 8, 0.5, 'the plane’s cradle'], [18, -14, -0.4, 'the helicopter stand']].map(([x, z, yaw, name]) => ({ name, x: HELIPORT.x + 12 + x, z: HELIPORT.z + 95 + z, y: HELIPORT.y, r: 3, yaw }));
export const DITCHED = { x: 480, z: 130, yaw: 0.9 };
export const DOCK = { x: 135, z: 25, y: 4 };
export const SHORE = 190;
const STREET = 4, SEABED = -14; // the quay runs north to south, the sea lies east of it

// Streets every 80 m both ways, numbered from the northwest corner.
export const GRID = { x: -560, z: -400, gap: 80, cols: 8, rows: 10, width: 18 };
export const streetX = i => GRID.x + i * GRID.gap;
export const streetZ = j => GRID.z + j * GRID.gap;

// The rig: a work deck, a landing deck above the cabins, a drilling tower and a crane.
export const RIG = { x: 868, z: -60, y: 34 }; // middle of the landing deck
export const RIG_DROP = { x: 916, z: -46, y: 24, r: 7 };
const rig = [
  { x: 900, z: -60, w: 64, d: 46, top: 24, bottom: 18, kind: 'deck' },
  { x: 874, z: -60, w: 14, d: 30, top: 30.5, bottom: 18, kind: 'cabins' },
  { x: RIG.x, z: RIG.z, w: 26, d: 26, top: RIG.y, bottom: 30.5, kind: 'landing' },
  { x: 902, z: -72, w: 9, d: 9, top: 66, bottom: 24, kind: 'tower' },
  { x: 926, z: -76, w: 4, d: 4, top: 44, bottom: 24, kind: 'crane' },
  ...[[876, -76], [876, -44], [924, -76], [924, -44]].map(([x, z]) => ({ x, z, w: 5, d: 5, top: 18, kind: 'leg' })),
].map(s => ({ ...s, name: 'the rig' }));

// The tallest roof in town is where the air units go.
export const HIGHRISE = { x: -200, z: -40, y: 72, w: 42 };
// Roofs with a landing pad, a little off the middle of town and each at its own height.
export const ROOFS = [
  { name: 'the blood bank', x: 40, z: 120 }, { name: 'the city hospital', x: -120, z: -120 }, { name: 'the heart clinic', x: -360, z: 200 }, { name: 'the children’s hospital', x: 40, z: 360 },
].map(r => ({ ...r, r: 7 }));
/** The warehouse on the dock that burns on the evening news. */
export const BLAZE = { x: 108, z: -70, y: 14 };
const PARKS = ['1,2', '5,7', '6,1', '3,6'];
const blockAt = (i, j) => ({ x: streetX(i) + GRID.gap / 2, z: streetZ(j) + GRID.gap / 2 });
export const parks = PARKS.map(p => blockAt(...p.split(',').map(Number)));
function buildings() {
  const out = [];
  for (let i = 0; i < GRID.cols; i++) for (let j = 0; j < GRID.rows; j++) {
    const c = blockAt(i, j), n = hash(i + 3, j + 7);
    if (PARKS.includes(`${i},${j}`)) continue;
    if (c.x === HIGHRISE.x && c.z === HIGHRISE.z) { out.push({ ...c, w: HIGHRISE.w, d: HIGHRISE.w, top: HIGHRISE.y, tone: 5 }); continue; }
    // Tall downtown, low at the edges.
    const core = 1 - smooth(60, 300, Math.hypot(c.x - HIGHRISE.x, c.z - HIGHRISE.z));
    const tall = k => STREET + 9 + 12 * hash(i * 9 + k, j) + core * (12 + 30 * hash(j + k, i * 5));
    if (n < 0.35) out.push({ ...c, w: 50, d: 46, top: tall(1), tone: Math.floor(n * 90) % 5 });
    else for (const [a, b] of n < 0.6 ? [[-16, 0], [16, 0]] : [[-16, -16], [16, -16], [-16, 16], [16, 16]]) out.push({ x: c.x + a, z: c.z + b, w: 25, d: n < 0.6 ? 54 : 25, top: tall(a + b + 40), tone: Math.floor(hash(a + i, b + j) * 5) });
  }
  return out.map(s => ({ ...s, kind: 'building', name: 'a building' }));
}
// Two cranes reach over the freighter that is tied up at the quay.
const crane = z => [
  { x: 178, z, w: 7, d: 12, top: 40, kind: 'gantry' }, { x: 203, z, w: 74, d: 5, top: 44, bottom: 40, kind: 'boom' },
].map(s => ({ ...s, name: 'a dock crane' }));
export const CRANE_TIP = { x: 230, z: 15, y: 44 }; // the end of a crane's arm, high over the water
export const FREIGHTER = { x: 213, z: -20 };
/** A freighter pointing north: a long flat deck, with the bridge near the stern. */
export const shipBoxes = (x, z, y) => [
  { x, z, w: 22, d: 130, top: y, kind: 'hull' }, { x, z: z + 48, w: 18, d: 14, top: y + 15, kind: 'bridge' }, { x, z: z - 58, w: 2, d: 2, top: y + 11, kind: 'mast' },
].map(s => ({ ...s, name: 'the ship' }));
const dock = [
  ...crane(-75), ...crane(15), ...shipBoxes(FREIGHTER.x, FREIGHTER.z, 6),
  { x: 108, z: -70, w: 24, d: 60, top: 14, kind: 'shed' }, { x: 108, z: 105, w: 24, d: 46, top: 14, kind: 'shed' }, { x: HELIPORT.x - 28, z: HELIPORT.z + 4, w: 14, d: 18, top: 13, kind: 'hangar' },
  ...[-118, -100, -52, -34].flatMap((z, i) => [0, 1].map(k => ({ x: 145 + k * 14, z, w: 12.2, d: 7.4, top: STREET + 2.6 * (1 + (i + k) % 3), kind: 'containers', tone: i + k }))),
].map(s => ({ name: s.kind === 'containers' ? 'a container stack' : 'a warehouse', ...s }));

// Sea lane for ships on their way in, and the light that marks it.
export const LANE = { x: 520, from: 600, to: -480 };
export const LIGHTHOUSE = { x: 330, z: -560, y: 6, top: 40 };
export const WRECK = { x: LIGHTHOUSE.x + 2, z: LIGHTHOUSE.z + 15, yaw: Math.PI / 2 }; // on the rocks below it
const light = [{ x: LIGHTHOUSE.x, z: LIGHTHOUSE.z, w: 7, d: 7, top: LIGHTHOUSE.top, kind: 'light', name: 'the lighthouse' }];

// A bare rock in the open sea with a flat top.
export const STACK = { x: 640, z: -560, w: 13, d: 13, top: 24, kind: 'stack', name: 'the rock' };

// A floating pontoon beside the heliport, and the sheltered water in front of it where a helicopter on floats can slide in.
export const PONTOON = { x: 214, z: 250, w: 9, d: 34, top: WATER + 0.6, kind: 'pontoon', name: 'the pontoon' };
export const SLIP = { x: 285, z: 250, r: 45 };

function shape(x, z) {
  // Hills rise behind the town; everything the player works on is level.
  let h = STREET + smooth(620, 850, -x) * 150 + smooth(560, 850, Math.abs(z)) * 90 * (1 - smooth(-100, 150, x));
  if (h > STREET + 1) h += (noise(x / 70, z / 70) - 0.5) * 40 * smooth(4, 40, h);
  if (x > SHORE) h = SEABED;
  const isle = 1 - smooth(16, 46, Math.hypot(x - LIGHTHOUSE.x, z - LIGHTHOUSE.z));
  return h + (LIGHTHOUSE.y - h) * isle;
}

export const towers = buildings();
for (const r of ROOFS) r.y = towers.find(s => s.x === r.x && s.z === r.z).top;
const TALL = towers.filter(s => s.top > 34);
/** What the sea and the buildings do to the wind here: how much faster, and how much rougher. */
function breeze(x, z, y) {
  const sea = smooth(SHORE, SHORE + 220, x);
  let streets = 0, edge = 0;
  for (const s of TALL) {
    const d = Math.hypot(Math.max(0, Math.abs(x - s.x) - s.w / 2), Math.max(0, Math.abs(z - s.z) - s.d / 2)), near = 1 - smooth(5, 55, d);
    if (!near) continue;
    const below = 1 - smooth(s.top - 12, s.top + 10, y);
    streets = Math.max(streets, near * below); edge = Math.max(edge, near * (1 - below) * (1 - smooth(s.top + 15, s.top + 45, y)));
  }
  return { faster: (1 + 0.3 * sea) * (1 - 0.35 * streets) * (1 + 0.15 * edge), rough: 0.45 * streets + 0.25 * edge - 0.1 * sea };
}
export const CITY = makeWorld({ cols: 215, rows: 170, shape, solids: [...towers, ...dock, ...rig, ...light, STACK, PONTOON], breeze });

const plant = (x, z, tall, y) => CITY.trees.push([x, z, tall, y]);
for (const [n, p] of parks.entries()) for (let k = 0; k < 14; k++) plant(p.x + (hash(k, n) - 0.5) * 56, p.z + (hash(n, k + 20) - 0.5) * 56, 6 + hash(k, k) * 4, STREET);
for (let n = 0; n < 900; n++) {
  const x = -840 + hash(n, 1) * 210, z = (hash(n, 2) - 0.5) * 1500;
  const i = Math.round((x - CITY.west) / 10), j = Math.round((z - CITY.north) / 10);
  if (i < 0 || noise(x / 60, z / 60) < 0.45) continue;
  // Trees stand on grid corners' height, close enough on these gentle hills.
  plant(CITY.west + i * 10, CITY.north + j * 10, 7 + hash(n, 3) * 6, CITY.grid[j * (CITY.cols + 1) + i]);
}
