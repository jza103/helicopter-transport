// The last step of Ada's trail: three carved stones to fly into the right hollows of a ring. No rendering here.
// `g.stones` holds the hollow each stone lies in, 0 to 7 clockwise from the tall stone, or null while it lies beside the ring.
import { HOLLOWS, RING } from './terrain.js';

const far = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const CATCH = 2.6; // m from the middle of a hollow in which a stone slides in
/** The stones as loads. They are solid rock, so nothing harms them, and nobody stands beside them to help. */
export const STONES = [['sun', 3], ['deer', 6], ['hand', 2]].map(([mark, goal], i) => ({
  name: `${mark} stone`, kind: 'skystone', mark, goal, mass: 130, tall: 1.5, tough: 0, alone: true, x: RING.x - 9 + i * 9, z: RING.z + 27, yaw: 0,
}));
export const noStones = () => STONES.map(() => null);
/** Where each stone lies, for whoever draws them while they are no loads. */
export const stonesAt = g => STONES.map((s, i) => (g.finds.includes('skyring') ? HOLLOWS[s.goal] : HOLLOWS[g.stones[i]] ?? s));
/** The loads of a free flight on this map. */
export const freeLoads = g => (g.free && g.map === 'valley' && !g.finds.includes('skyring') ? STONES : []);
export const atHome = (g, c, i) => (c.kind === 'skystone' && g.stones[i] !== null ? { ...HOLLOWS[g.stones[i]] } : {});

/** Settles stones into hollows. True while all three lie where they belong. */
export function stepRing(g) {
  const all = g.cargo; if (all[0]?.kind !== 'skystone') return false;
  all.forEach((c, i) => {
    const slot = g.stones[i];
    if (slot !== null) { if (c === g.carry || far(c, HOLLOWS[slot]) > CATCH) { g.stones[i] = null; g.wrong = false; } return; }
    if (c === g.carry || !c.onGround || Math.hypot(c.vx, c.vz) > 0.6) return;
    const to = HOLLOWS.findIndex((p, k) => far(p, c) < CATCH && !g.stones.includes(k));
    if (to < 0) return;
    g.stones[i] = to; Object.assign(c, HOLLOWS[to], { vx: 0, vz: 0 }); g.emit('settle', `The ${c.name} drops into the hollow with a deep thud.`);
  });
  if (g.stones.includes(null)) return false;
  if (STONES.every((s, i) => g.stones[i] === s.goal)) return true;
  if (!g.wrong) { g.wrong = true; g.emit('miss', 'The ground hums, and stops. All three stones lie in a hollow, but not each in its own.'); }
  return false;
}
export function ringBrief(g) {
  const n = g.stones.filter(s => s !== null).length;
  if (g.carry?.kind === 'skystone') return `Set the ${g.carry.name} down in the hollow where it belongs, and release it.`;
  if (g.rig !== 'hook') return 'Three carved stones lie beside a ring of eight hollows. You need the cargo hook to move them. Land on a pad with a fuel crew and fit it in the Hangar.';
  if (n === 3) return 'Every stone lies in a hollow, but nothing happens. Look at the pages in the notebook again.';
  return `Three carved stones and eight hollows. ${n} of 3 stones are in place. The notebook shows where they belong.`;
}
