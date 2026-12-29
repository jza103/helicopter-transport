// Tree trimming beside a power line: a saw on a long stiff pole, wires that must not be
// touched, and a ground crew that keeps pace. Works on a Game; there is no rendering here.
import { TUNE as T } from './tuning.js';
import { hitWires } from './lineman.js';
import { POWER, LAKE_LINE, powerAt, alongPower, wireY, groundHeight } from './terrain.js';

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
export const BLADES = 6; // m, the lowest part of the pole
const REACH = 1.7, TREE = 8.5, BRANCH = 4.3, SAFE = 15, CREW = 25;

export const newTrees = () => Array.from({ length: 16 }, (_, i) => {
  const side = i < 8 ? 1 : -1, n = i % 8, s = 16 + n * (POWER.length - 40) / 7 + (side < 0 ? 5 : 0), p = powerAt(s, side * TREE), b = powerAt(s, side * BRANCH);
  return { s, side, ...p, y: groundHeight(p.x, p.z), h: 10.5 + (i * 7 % 5) * 0.5, bx: b.x, bz: b.z, by: groundHeight(b.x, b.z) + 5 + (i * 3 % 4) * 1.1, cut: false, done: 0 };
});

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
  g.zap = 3; g.run.wires++;
  if (g.rig === 'saw') {
    // The blades leave a cut in the wire, and somebody has to mend it.
    const known = g.fault || g.openAll || g.did('lineman');
    g.fault = { s: c.s, side: c.off < 0 ? -1 : 1 };
    return loseSaw(g, `The pole touched a wire, and the saw is gone. Fit a new one on a pad.${known ? '' : ' The wire is damaged too, so there is a new job: Repair a live power line.'}`);
  }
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
export function loseSaw(g, text) {
  const f = g.field;
  g.rig = 'none'; g.run.lost++; if (f?.trees) { f.on = false; f.snag = null; }
  g.emit('saw-lost', text);
}

const next = (g, f) => {
  const here = alongPower(g.heli.x, g.heli.z), cost = t => Math.abs(t.s - here.s) + (t.side === (here.off < 0 ? -1 : 1) ? 0 : 70);
  return f.trees.filter(t => !t.cut).sort((a, b) => cost(a) - cost(b))[0];
};
const left = f => f.trees.filter(t => !t.cut).length;
export const aligned = h => Math.abs(-Math.sin(h.yaw) * POWER.ux - Math.cos(h.yaw) * POWER.uz) > Math.cos(40 * Math.PI / 180);

export const saw = {
  dark: () => 0,
  start: () => ({ trees: newTrees(), on: false, spin: 0, snag: null, chips: 0 }),
  label: (g, f) => (f.snag ? 'Drop the saw' : f.on ? 'Stop blades' : 'Start blades'),
  ready: (g, f) => !!f.snag || !f.on && Math.abs(alongPower(g.heli.x, g.heli.z).off) < 40,
  button(g, f = g.field) {
    if (f.snag) return loseSaw(g, 'Saw released. You are free, but you need a new one from a pad.');
    if (!f.on && g.hook.onGround) return g.emit('miss', 'Lift the saw clear of the ground before you start the blades.');
    f.on = !f.on; g.emit(f.on ? 'blades-on' : 'blades-off', f.on ? 'Blades running' : 'Blades stopped');
  },
  step(g, f, dt) {
    f.spin += ((f.on ? 1 : 0) - f.spin) * Math.min(1, 1.5 * dt); f.chips = Math.max(0, f.chips - dt);
    const t = next(g, f), b = g.hook, p = alongPower(b.x, b.z);
    if (t) follow(g, t, p);
    f.near = null;
    if (g.rig !== 'saw' || g.heli.grounded) { f.on = false; f.snag = null; return; }

    if (f.on && !f.snag) {
      const risk = g.crew.some(c => Math.hypot(c.x - b.x, c.z - b.z) < SAFE);
      if (risk) { f.on = false; g.run.risk++; return g.emit('hurt', 'The saw came too close to the ground crew, so the blades stopped. Move away before you start them again.'); }
    }
    if (f.snag) {
      const k = f.snag, dx = b.x - k.x, dy = b.y - k.y, dz = b.z - k.z;
      // The limb holds the blades like a stiff spring. Up, or back the way you came, slips them out.
      b.vx += (-4 * dx - 3 * b.vx) * dt; b.vy += (-2 * dy - 2 * b.vy) * dt; b.vz += (-4 * dz - 3 * b.vz) * dt;
      if (Math.hypot(dx, dy, dz) > 6) return loseSaw(g, 'The limb tore the saw off the pole. Fit a new one on a pad.');
      if (dy > 0.9 || dx * k.dx + dz * k.dz < -0.8) { f.snag = null; f.free = 2.5; g.emit('delivered', 'The saw is free. Take the next cut more slowly.'); }
      return;
    }
    f.free = Math.max(0, (f.free ?? 0) - dt);
    const pace = Math.hypot(b.vx, b.vz), straight = aligned(g.heli);
    for (const o of f.trees) {
      if (Math.abs(o.s - p.s) > 6) continue;
      const low = b.y, tall = b.y + BLADES;
      if (!o.cut && Math.hypot(b.x - o.bx, b.z - o.bz) < REACH && o.by > low - 0.3 && o.by < tall) {
        f.near = o;
        if (!f.on || f.spin < 0.5 || !straight || f.free) continue;
        if (pace > T.sawSnag) { f.snag = { x: b.x, y: b.y, z: b.z, dx: b.vx / pace, dz: b.vz / pace }; g.run.snags++; return g.emit('snag', 'The saw is stuck in a limb. Ease back and climb to free it.'); }
        f.chips = 0.3; o.done += dt * (pace < T.sawSnag * 0.67 ? 2.6 : 1.6);
        if (o.done >= 1) { o.cut = true; o.fell = g.time; const n = left(f); if (n) g.emit('cut', n % 4 ? '' : `${n} trees to go.`); }
      }
      // Blades in the crown behind the marked branch cost a healthy tree.
      if (f.on && !o.harmed && low < o.y + o.h - 1 && Math.hypot(b.x - o.x, b.z - o.z) < 1.9) { o.harmed = true; g.run.healthy++; g.emit('miss', 'Too deep. That cut into the healthy tree.'); }
    }
  },
  done: (g, f) => !left(f),
  care: () => null,
  result: g => (g.run.snags + g.run.lost + g.run.healthy ? `Snags: ${g.run.snags}. Saws lost: ${g.run.lost}. Healthy trees cut: ${g.run.healthy}.` : 'Every branch cut cleanly.'),
  target(g, f) {
    const t = next(g, f);
    return t && { x: t.bx, y: t.by, z: t.bz, label: `Trim here, ${left(f)} left` };
  },
  brief(g, f) {
    const h = g.heli, p = alongPower(h.x, h.z), t = next(g, f);
    if (f.snag) return 'Stuck. Ease back the way you came and climb. If it will not come free, drop the saw.';
    if (h.grounded || g.hook.onGround) return 'Climb slowly and ease forward over the saw, until it lifts off and hangs straight below you.';
    if (Math.abs(p.off) > 45 || p.s < -40 || p.s > POWER.length + 40) return 'Fly to the power line southwest of base, with the pole well clear of everything.';
    if (!f.on) return 'Start the blades, and line your nose up with the wires.';
    if (!aligned(h)) return 'The blades cut only when your nose points along the wires.';
    if (f.near && Math.hypot(g.hook.vx, g.hook.vz) > T.sawSnag * 0.8) return 'Slow down, or the saw will stick.';
    if (f.near) return 'Cutting. Hold it there.';
    if (t && Math.abs(g.hook.x - t.bx) + Math.abs(g.hook.z - t.bz) < 8) { if (g.hook.y > t.by) return 'Lower the saw to the marked branch.'; if (g.hook.y + BLADES < t.by) return 'Raise the saw to the marked branch.'; }
    return 'Bring the blades through the orange branches.';
  },
  gauge: (g, f) => ({ name: 'Trimmed', text: `${f.trees.length - left(f)}/${f.trees.length}`, bad: !!f.snag, extra: g.rig === 'saw' && !g.heli.grounded ? ['Saw speed', Math.round(Math.hypot(g.hook.vx, g.hook.vz) * 3.6) + ' km/h'] : undefined }),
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
