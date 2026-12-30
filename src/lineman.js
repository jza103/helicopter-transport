// Live-line work: a lineman on a platform across the skids mends a power line while it is live.
// The pilot holds them within reach of the wire. Works on a Game; there is no rendering here.
import { TUNE as T } from './tuning.js';
import { AIRCRAFT } from './aircraft.js';
import { turned } from './slingview.js';
import { POWER, powerAt, alongPower, wireY } from './terrain.js';

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const STRAP_IN = 3, SHOCK = 2; // s to climb on, and to recover after the bond broke
export const LINEMAN = 170; // kg with platform and tools
/** Where the hands are, seen from the helicopter in its own size: to the right, up, and towards the tail. */
export const HANDS = [2.4, 1, -0.3];
const size = g => AIRCRAFT[g.craft].look.scale;
export const hands = g => { const h = g.heli, o = turned(h, ...HANDS.map(v => v * size(g))); return { x: h.x + o.x, y: h.y + o.y, z: h.z + o.z }; };
/** The heading that puts the wires on the right, from this side of the line. */
export const facing = side => Math.atan2(side * POWER.ux, side * POWER.uz);
const OUT = POWER.wires.at(-1);

// Out along one side and home along the other, always flying nose first.
const FAULTS = [[35, -1, 'loose clamp', 0.8], [118, -1, 'cracked splice', 1], [288, 1, 'broken strands', 1.2], [206, 1, 'worn sleeve', 1]];
/** The places to mend. Each cut from the player's own saw takes the place of the nearest one on that side. */
export function newFaults(hit) {
  const all = FAULTS.map(([s, side, name, long]) => ({ s, side, name, long })), gap = POWER.length / 6;
  for (const cut of [].concat(hit ?? [])) {
    // Clear of the poles, so there is room for the platform.
    const pole = Math.round(cut.s / gap) * gap, from = cut.s - pole, s = clamp(Math.abs(from) < 6 ? pole + (from < 0 ? -6 : 6) : cut.s, 8, POWER.length - 8), here = all.filter(o => o.side === cut.side);
    // Two cuts close together are one place to mend, and there are never more than two on a side.
    if (here.some(o => o.saw && Math.abs(o.s - s) < 26)) continue;
    const near = here.filter(o => !o.saw).sort((a, b) => Math.abs(a.s - s) - Math.abs(b.s - s))[0];
    if (near) Object.assign(near, { s, name: 'saw cut', long: 1.2, saw: true });
  }
  return all.map(o => ({ ...o, ...powerAt(o.s, o.side * OUT), y: wireY(o.s), work: 0, done: false }));
}

/** What touches a wire right now: 'rotor', 'tail', 'body' or nothing. Measured on the real outline, because this job is flown with the wire under the rotor. */
export function touching(g) {
  const h = g.heli, k = size(g), here = alongPower(h.x, h.z), R = g.spec.rotorRadius;
  if (Math.abs(here.off) > R + 5 || here.s < -15 || here.s > POWER.length + 15) return null;
  const right = turned(h, 1, 0, 0), up = turned(h, 0, 1, 0), aft = turned(h, 0, 0, 1);
  let hit = null;
  for (let s = Math.max(0, here.s - 10); s <= Math.min(POWER.length, here.s + 10); s += 0.5) for (const w of POWER.wires) {
    const p = powerAt(s, w), d = { x: p.x - h.x, y: wireY(s) - h.y, z: p.z - h.z }, on = a => d.x * a.x + d.y * a.y + d.z * a.z;
    const x = Math.abs(on(right)), y = on(up), z = on(aft);
    if (Math.abs(y - 3.3 * k) < 0.35 && Math.hypot(x, z) < R) return 'rotor';
    if (x < 0.5 * k && y > 1.5 * k && y < 3.5 * k && z >= 1.8 * k && z < 7.4 * k) return 'tail';
    if (x < 1.15 * k && y > 0 && y < 3 * k && z > -2.7 * k && z < 1.8 * k) hit = 'body';
  }
  return hit;
}
/** Wires on this job: the rotor and tail never survive them, a gentle bump of the skids does. */
export function hitWires(g) {
  const h = g.heli, what = g.zap ? null : touching(g);
  if (!what) return;
  g.run.wires++;
  if (what !== 'body' || Math.hypot(h.vx, h.vy, h.vz) > 2.5) return g.crash(what === 'body' ? 'You flew into the power line.' : `The ${what === 'tail' ? 'tail' : 'main'} rotor hit a wire.`);
  const p = alongPower(h.x, h.z), side = p.off < 0 ? -1 : 1;
  h.vx = -POWER.uz * side * 1.5; h.vz = POWER.ux * side * 1.5; g.zap = 1.5;
  g.hurt(12, 'The skids bumped a wire');
}

const left = f => f.spots.filter(s => !s.done).length;
const share = f => (f.total > 0 ? 100 * f.steady / f.total : 100);
/** From the hands to the wire, as the pilot sees it, and how much of the reach that takes. */
function reachFor(g, o) {
  const p = hands(g), h = g.heli, dx = o.x - p.x, dz = o.z - p.z, s = Math.sin(h.yaw), c = Math.cos(h.yaw);
  const e = { right: dx * c - dz * s, up: o.y - p.y, ahead: -dx * s - dz * c };
  // The lineman can lean along the wire more easily than away from it.
  return { ...e, d: Math.hypot(e.right, e.up, e.ahead * 0.6) };
}
/** With thumbs on glass there is no fine stick, so the arms are a little longer. */
const arms = g => (g.crewLight ? 1.35 : 1);
const meters = v => `${v < 2 ? Math.max(0.5, Math.round(v * 2) / 2) : Math.round(v)} m`;
/** How far to go and which way, in words. */
export function call(e) {
  const all = [[Math.abs(e.right), e.right > 0 ? 'right' : 'left'], [Math.abs(e.up), e.up > 0 ? 'up' : 'down'], [Math.abs(e.ahead) * 0.6, e.ahead > 0 ? 'forward' : 'back', Math.abs(e.ahead)]].sort((a, b) => b[0] - a[0]);
  return all.slice(0, all[1][0] > 0.6 ? 2 : 1).map(([d, way, real]) => `${meters(real ?? d)} ${way}`).join(', ');
}
const turnedWrong = (g, o) => Math.cos(g.heli.yaw - facing(o.side)) < 0.8;
const sideOf = p => (p.off < 0 ? -1 : 1);
const away = g => { const p = alongPower(g.heli.x, g.heli.z); return Math.hypot(Math.abs(p.off), Math.max(0, -p.s, p.s - POWER.length)); };
const CLEAR = 13; // m from the line

/** Close enough for the lineman to talk about starting. */
const inReach = (g, f) => !!f.reach && f.reach.d < T.bondLength * arms(g);

export const lineman = {
  dark: () => 0,
  start: (g, spots = newFaults(g.fault)) => ({ phase: 'board', held: 0, spots, at: spots[0], clipped: false, near: false, steady: 0, total: 0 }),
  // The lineman waits for the pilot's word, so there is time to settle down first. Letting go before a gust costs
  // nothing. Being torn off does.
  tool: (g, f) => f.phase === 'fly' && (f.clipped || inReach(g, f)),
  label: (g, f) => (f.clipped ? 'Unclip' : 'Ready'),
  ready: (g, f) => !f.clipped && f.near && f.held >= 0,
  button(g, f = g.field) {
    if (f.clipped) { Object.assign(f, { clipped: false, held: 0 }); return g.emit('unclip', 'Unclipped. You are free to move.'); }
    if (f.held < 0) return g.emit('miss', 'Lineman: “Give me a second.”');
    if (!f.near) return g.emit('miss', `Lineman: “I cannot reach it yet. ${call(f.reach)}.”`);
    f.clipped = true; f.held = 0;
    g.emit('bond', f.told ? '' : (f.told = 'Clipped on. You and the wire now carry the same voltage. Hold still while the lineman works.'));
  },
  step(g, f, dt) {
    const h = g.heli;
    // After a crash the lineman climbs on again. What is mended stays mended.
    if (f.phase === 'fly' && !h.cabin) Object.assign(f, { phase: 'board', held: 0, clipped: false, near: false, reach: null });
    if (f.phase === 'board') {
      f.held = g.pad?.fuel(g) && h.lever < 0.25 && g.rig === 'none' && !AIRCRAFT[g.craft].wheels ? f.held + dt : 0;
      if (f.held < STRAP_IN) return;
      Object.assign(f, { phase: 'fly', held: 0 }); h.cabin = LINEMAN;
      return g.emit('attach', 'The lineman is strapped in on the right-hand side. Fly to the power line.');
    }
    if (f.phase !== 'fly') return;
    if (!f.clipped) {
      // Everything on this side first, then the far end of the other side, to work the way back.
      const here = alongPower(h.x, h.z), side = sideOf(here), cost = o => (o.side === side ? Math.abs(o.s - here.s) - (o === f.at ? 8 : 0) : 1000 + side * o.s);
      f.at = f.spots.filter(o => !o.done).sort((a, b) => cost(a) - cost(b))[0];
    }
    const o = f.at, e = (f.reach = reachFor(g, o)), long = T.bondLength * arms(g);
    f.near = e.d < Math.min(T.lineReach * arms(g), long);
    if (!f.clipped) {
      f.held = Math.min(0, f.held + dt);
      return;
    }
    f.total += dt;
    if (e.d > long) {
      Object.assign(f, { clipped: false, held: -SHOCK }); g.run.bonds++;
      return g.emit('bond-broke', 'You drifted too far and tore the bonding clamp off the wire. The lineman is fine. Come back in.');
    }
    if (!f.near) return;
    f.steady += dt;
    const need = T.lineWork * o.long, was = Math.floor(o.work / need * 4);
    o.work += dt;
    if (o.work < need) { if (Math.floor(o.work / need * 4) > was) g.emit('click-off', ''); return; }
    o.done = true; f.clipped = false; f.near = false;
    const n = left(f);
    if (!n) f.phase = 'clear';
    g.emit('delivered', n ? `The ${o.name} is mended and you are unclipped. ${n} more to go.` : 'All mended and unclipped. Slide away from the line.');
  },
  zone: (g, f) => (f.phase === 'board' ? { ...g.home, r: 9 } : null),
  done: (g, f) => f.phase === 'clear' && (away(g) > CLEAR || g.heli.y > wireY(alongPower(g.heli.x, g.heli.z).s) + CLEAR),
  care: (g, f) => share(f),
  result(g, f) { g.heli.cabin = 0; g.fault = null; const n = g.run.wires; return `${n ? `Wire touched ${n > 1 ? `${n} times` : 'once'}. ` : ''}${g.run.bonds ? `Bond broken ${g.run.bonds > 1 ? `${g.run.bonds} times` : 'once'}` : 'The bond never broke'}. Within reach ${Math.round(share(f))}% of the time.`; },
  target(g, f) {
    if (f.phase === 'board') return { ...g.home, label: 'Pick up the lineman' };
    if (f.phase === 'clear') return null;
    const o = f.at;
    return { x: o.x, y: o.y, z: o.z, label: `Mend the ${o.name}` };
  },
  brief(g, f) {
    if (f.phase === 'clear') return 'Slide away from the line, slowly.';
    if (f.phase === 'board') {
      if (AIRCRAFT[g.craft].wheels) return `The ${AIRCRAFT[g.craft].name} has wheels, so the lineman has no skid to stand on. Switch to another helicopter on the pad.`;
      if (f.held > 0) return 'Stay down while the lineman straps in.';
      if (g.rig !== 'none') return 'Take the line off first. The lineman sits where it would swing.';
      return `${f.spots.some(o => o.saw) ? 'Your saw has cut into the power line' : 'A storm has damaged the power line'}, and the town cannot do without it. Land on a pad with a fuel crew to pick up the lineman.`;
    }
    const o = f.at, e = f.reach;
    if (away(g) < 60 && f.spots.some(s => s.done) && Math.hypot(e.right, e.ahead) > 28) return o.side === sideOf(alongPower(g.heli.x, g.heli.z)) ? 'Slide away from the wire, then follow the line to the next spot.' : 'The rest is on the other side. Climb over the line and turn around, so the wires are on your right again.';
    if (!e || Math.hypot(e.right, e.ahead) > 28) return 'Fly to the power line southwest of base. The lineman works on your right, while the power is on.';
    if (f.clipped) {
      if (!f.near) return `Lineman: “Out of reach! ${call(e)}.”`;
      return e.d > T.lineReach * arms(g) * 0.65 ? `Lineman: “Working. Drifting, ${call(e)}.”` : 'Lineman: “Working. Hold it right there.”';
    }
    if (f.held < 0) return 'The clamp is off. Settle down, then come back in.';
    if (turnedWrong(g, o)) return 'Turn until the nose points along the line and the wires are on your right.';
    if (f.near) return 'Lineman: “I can reach it. Settle down, and press Ready when you are steady.”';
    return `Lineman: “${call(e)}.”${e.d < 8 ? '' : ' Keep the wire level with the cabin floor, below your rotor.'}`;
  },
  gauge(g, f) {
    if (f.phase !== 'fly') return null;
    const o = f.at, e = f.reach;
    return { name: 'Mended', text: `${f.spots.length - left(f)}/${f.spots.length}`, bad: f.clipped && !f.near, extra: f.clipped ? ['Repair', `${Math.floor(100 * o.work / (T.lineWork * o.long))}%`] : e && e.d < 30 ? ['To the wire', `${e.d.toFixed(1)} m`] : undefined };
  },
};
