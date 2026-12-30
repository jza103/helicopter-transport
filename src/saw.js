// Tree trimming beside a power line: a saw on a long stiff pole, wires that must not be
// touched, and a ground crew that keeps pace. Works on a Game; there is no rendering here.
import { TUNE as T } from './tuning.js';
import { hitWires } from './lineman.js';
import { POWER, LAKE_LINE, powerAt, alongPower, wireY, groundHeight } from './terrain.js';

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
export const BLADES = 9; // m, the lowest part of the pole
const REACH = 1.5, SAFE = 15, CREW = 25, SAME = 15; // m from a branch, to the crew, how far from the line they walk, and along a wire what counts as one cut
/** Meters off the line: where the trunks stand, and from where to where a branch can be cut. */
export const TRUNK = 12.5, CUTS = [3.2, 9.8], MIDDLE = 5.8;

/** Tall trees on both sides. Most of their branches hang within one length of blades, but every fourth tree takes two heights. */
export const newTrees = () => Array.from({ length: 16 }, (_, i) => {
  const side = i < 8 ? 1 : -1, n = i % 8, s = 16 + n * (POWER.length - 40) / 7 + (side < 0 ? 5 : 0), p = powerAt(s, side * TRUNK), b = powerAt(s, side * MIDDLE), low = groundHeight(b.x, b.z) + 6.8 + (i * 3 % 4) * 0.5;
  const limbs = Array.from({ length: i % 4 === 1 ? 4 : i % 3 ? 3 : 2 }, (_, k) => ({ y: low + k * 3.1, cut: false, done: 0 }));
  return { s, side, ...p, y: groundHeight(p.x, p.z), h: limbs.at(-1).y - groundHeight(p.x, p.z) + 4.5, bx: b.x, bz: b.z, limbs };
});
/** Which branches are down, for the save: one digit each. Older saves knew only one branch for each tree. */
export const cutsOf = f => f?.trees?.map(t => t.limbs.map(l => +l.cut).join(''));
export function restoreCuts(f, saved) { f?.trees?.forEach((t, i) => t.limbs.forEach((l, k) => { l.cut = typeof saved?.[i] === 'string' ? saved[i][k] === '1' : !!saved?.[i]; })); }

/** Where the player's saw has cut into the wires and nobody has mended them yet: [{ s, side }]. */
export const wireCuts = g => [].concat(g.fault ?? []);

/** Where the pole crosses the height of the wires, as distance along and off the line. */
function crossing(h, b, top) {
  const mid = alongPower((h.x + b.x) / 2, (h.z + b.z) / 2), y = wireY(mid.s), t = (h.y - y) / Math.max(0.1, h.y - (b.y + top));
  if (t <= 0 || t >= 1) return null;
  return alongPower(h.x + (b.x - h.x) * t, h.z + (b.z - h.z) * t);
}
const between = p => p.s > 0 && p.s < POWER.length;

/** The wires are solid for everybody, whatever the job. */
export function stepWires(g, dt) {
  if (g.map !== 'valley') return;
  g.zap = Math.max(0, (g.zap ?? 0) - dt);
  if (g.current?.kind === 'lineman') return hitWires(g);
  const h = g.heli, p = alongPower(h.x, h.z); lakeWires(g); if (g.crashed) return;
  if (p.s < -30 || p.s > POWER.length + 30 || Math.abs(p.off) > 40 || h.grounded) return;
  const y = wireY(p.s), wide = POWER.wires.at(-1) + g.spec.rotorRadius * 0.9;
  if (between(p) && Math.abs(p.off) < wide && h.y < y + 0.6 && h.y + 3.4 > y - 0.4) return g.crash('You flew into the power line.');
  if (g.rig === 'none' || g.zap || (g.rig === 'hoist' && g.winch < 2)) return;
  const c = crossing(h, g.carry ?? g.hook, g.carry ? 1.2 : 0);
  if (!c || !between(c) || !POWER.wires.some(w => Math.abs(c.off - w) < 0.32)) return;
  if (g.rig === 'saw') return nick(g, c);
  g.zap = 3; g.run.wires++;
  if (g.carry) { const name = g.carry.name; g.letGo(); g.emit('miss', `The sling caught a wire and dropped the ${name}.`); }
  g.hurt(12, 'The line caught a power wire');
}
/** The line at the lake is solid too, for the helicopter and for whatever hangs below it. */
function lakeWires(g) {
  const h = g.heli, L = LAKE_LINE, p = L.along(h.x, h.z);
  if (h.grounded || p.s < 0 || p.s > L.length || Math.abs(p.off) > 40) return;
  const y = L.y(p.s);
  if (Math.abs(p.off) < L.wires.at(-1) + g.spec.rotorRadius * 0.9 && h.y < y + 0.6 && h.y + 3.4 > y - 0.4) return g.crash('You flew into the power line.');
  if (g.rig === 'none' || g.zap || (g.rig === 'hoist' && g.winch < 2)) return;
  const b = g.carry ?? g.hook, low = L.along(b.x, b.z), k = (h.y - y) / Math.max(0.1, h.y - b.y - (g.carry ? 1.2 : 0));
  if (k < 0 || k > 1 || !L.wires.some(w => Math.abs(p.off + (low.off - p.off) * k - w) < 0.32)) return;
  g.zap = 3; g.run.wires++;
  if (g.carry) { const { name } = g.carry; g.letGo(); g.emit('miss', `The sling caught a wire and dropped the ${name}.`); }
  g.hurt(12, 'The line caught a power wire');
}
/** The blades leave a cut in the wire, and somebody has to mend it. The saw flies on. Staying at one place counts once. */
function nick(g, c) {
  const f = g.field, side = c.off < 0 ? -1 : 1, here = f?.nicks ?? [];
  g.zap = 1.5; g.zapAt = { ...powerAt(c.s, c.off), y: wireY(c.s) };
  if (here.some(s => Math.abs(s - c.s) < SAME)) return;
  if (f) f.nicks = [...here, c.s];
  g.run.wires++;
  const told = isCut(g);
  if (!wireCuts(g).some(o => o.side === side && Math.abs(o.s - c.s) < SAME)) g.fault = [...wireCuts(g), { s: c.s, side }];
  if (g.did('lineman')) g.calls.rung = g.calls.rung.filter(id => id !== 'lineman'); // they call again
  g.emit('wire-cut', `The saw cut into a wire. Keep going: the saw is fine, but somebody has to mend that wire.${told ? '' : ' That is a job for later: Repair a live power line.'}`);
}
const isCut = g => wireCuts(g).length > 0;

const open = t => t.limbs.filter(l => !l.cut);
const next = (g, f) => {
  const here = alongPower(g.heli.x, g.heli.z), cost = t => Math.abs(t.s - here.s) + (t.side === (here.off < 0 ? -1 : 1) ? 0 : 70);
  return f.trees.filter(t => open(t).length).sort((a, b) => cost(a) - cost(b))[0];
};
const count = f => f.trees.reduce((n, t) => n + t.limbs.length, 0), left = f => f.trees.reduce((n, t) => n + open(t).length, 0);
/** The pole at some height: it leans, so its tip alone does not say where the blades are. */
function poleAt(g, y) {
  const b = g.hook, h = g.heli, k = clamp((y - b.y) / Math.max(1, h.y - b.y), 0, 1);
  return { x: b.x + (h.x - b.x) * k, y, z: b.z + (h.z - b.z) * k };
}
/** How high the blades reach. */
const top = g => { const b = g.hook, h = g.heli; return b.y + BLADES * Math.max(0, h.y - b.y) / (Math.hypot(h.x - b.x, h.y - b.y, h.z - b.z) || 1); };

export const saw = {
  dark: () => 0,
  start: () => ({ trees: newTrees(), on: false, spin: 0, chips: 0, bites: [], nicks: [] }),
  label: (g, f) => (f.on ? 'Stop blades' : 'Start blades'),
  ready: (g, f) => !f.on && Math.abs(alongPower(g.heli.x, g.heli.z).off) < 40,
  button(g, f = g.field) {
    if (!f.on && g.hook.onGround) return g.emit('miss', 'Lift the saw clear of the ground before you start the blades.');
    f.on = !f.on; g.emit(f.on ? 'blades-on' : 'blades-off', f.on ? 'Blades running' : 'Blades stopped');
  },
  step(g, f, dt) {
    f.spin += ((f.on ? 1 : 0) - f.spin) * Math.min(1, 1.5 * dt); f.chips = Math.max(0, f.chips - dt);
    const t = next(g, f), b = g.hook, p = alongPower(b.x, b.z);
    if (t) follow(g, t, p);
    f.near = false; f.bites = [];
    if (g.rig !== 'saw' || g.heli.grounded) { f.on = false; return; }

    if (f.on && g.crew.some(c => Math.hypot(c.x - b.x, c.z - b.z) < SAFE)) { f.on = false; g.run.risk++; return g.emit('hurt', 'The saw came too close to the ground crew, so the blades stopped. Move away before you start them again.'); }
    const high = top(g);
    for (const o of f.trees) {
      if (Math.abs(o.s - p.s) > 8) continue;
      for (const l of o.limbs) {
        if (l.cut || l.y < b.y - 0.4 || l.y > high + 0.4) continue;
        const at = poleAt(g, l.y), q = alongPower(at.x, at.z), out = q.off * o.side;
        if (Math.abs(q.s - o.s) > REACH || out < CUTS[0] || out > CUTS[1]) continue;
        f.near = true;
        if (!f.on || f.spin < 0.5) continue;
        // Any speed cuts. A blade that rushes through only leaves a notch, and the next pass goes on from there.
        f.chips = 0.3; f.bites.push(at); l.done += dt / T.sawTime;
        if (l.done < 1) continue;
        l.cut = true; l.fell = g.time;
        const n = f.trees.filter(t => open(t).length).length;
        g.emit('cut', open(o).length || !n || n % 4 ? '' : `${n} trees to go.`);
      }
      // Blades in the crown behind the branches cost a healthy tree.
      if (!f.on || o.harmed) continue;
      for (let y = Math.max(b.y, o.y); y < Math.min(high, o.y + o.h - 1); y += 1.5) { const at = poleAt(g, y); if (Math.hypot(at.x - o.x, at.z - o.z) < 1.8) { o.harmed = true; g.run.healthy++; g.emit('miss', 'Too deep. That cut into the healthy tree.'); break; } }
    }
  },
  done: (g, f) => !left(f),
  care: () => null,
  result: g => (g.run.wires + g.run.healthy ? `Wires cut: ${g.run.wires}. Healthy trees cut: ${g.run.healthy}.${isCut(g) ? ' The line needs a repair now.' : ''}` : 'Every branch cut cleanly.'),
  target(g, f) {
    const t = next(g, f), all = t && open(t), n = left(f);
    return t && { x: t.bx, y: (all[0].y + all.at(-1).y) / 2, z: t.bz, label: `Trim here, ${n} ${n === 1 ? 'branch' : 'branches'} left` };
  },
  brief(g, f) {
    const h = g.heli, b = g.hook, p = alongPower(h.x, h.z), t = next(g, f);
    if (h.grounded || b.onGround) return 'Climb slowly and ease forward over the saw, until it lifts off and hangs straight below you.';
    if (Math.abs(p.off) > 45 || p.s < -40 || p.s > POWER.length + 40) return 'Fly to the power line southwest of base, with the pole well clear of everything.';
    if (!f.on) return f.near ? 'The blades are standing still. Start them.' : 'Start the blades, and fly along the wires.';
    if (f.near) return 'Cutting. Hold it there.';
    if (t && Math.hypot(b.x - t.bx, b.z - t.bz) < 9) {
      const all = open(t), high = top(g);
      if (!all.some(l => l.y > b.y - 0.4 && l.y < high + 0.4)) return b.y > all[0].y ? 'Lower the saw to the orange branches.' : 'Raise the saw to the orange branches.';
    }
    return 'Bring the blades through the orange branches. The whole lower half of the pole cuts.';
  },
  gauge: (g, f) => ({ name: 'Branches', text: `${count(f) - left(f)}/${count(f)}`, bad: false, extra: g.rig === 'saw' && !g.heli.grounded ? ['Saw speed', Math.round(Math.hypot(g.hook.vx, g.hook.vz) * 3.6) + ' km/h'] : undefined }),
};

// The crew walks level with the saw on the other side of the wires. When the work changes
// sides they first drop back a long way, then cross behind it.
function follow(g, t, p) {
  const s = clamp(p.s, 0, POWER.length);
  g.crew.forEach((c, i) => {
    const me = alongPower(c.x, c.z), mine = me.off < 0 ? -1 : 1;
    let to;
    if (mine !== t.side) to = { s: s - 4 * i, off: mine * CREW };
    else if (Math.abs(me.s - s) < 38 && Math.abs(p.off) < 60 && Math.abs(me.off) > 14) to = { s: s + (s > POWER.length / 2 ? -45 : 45), off: mine * CREW };
    else to = { s: me.s, off: -mine * CREW };
    c.home = powerAt(to.s, to.off); c.brisk = 2.6;
  });
}
