// The ground crew at each load: they wave the helicopter in, show with their arms which way to go, and hook the load up
// when the pilot presses the button. They stay clear of the hook and the skids, so they are never hurt.
// Works on a Game; there is no rendering here.
import { TUNE as T } from './tuning.js';
import { floorAt } from './maps.js';
import { gapTo, standable } from './foot.js';
import { hooksMiss } from './heavyjobs.js';
import { callOut } from './snow.js';

const far = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const SHARE = 30, ROAM = 40, ASIDE = 3.2; // m between loads that share a person, how far they go, and how far beside a load they stand
const LIFT = 4; // s they signal that the load may go up
const PACE = 2.4, FETCH = 16, GRAB = 1.1; // m/s, m from a load that they walk to pick a hook up, and m from which they take it

/** Nobody is there for a load that the pilot has to rig (`straps`) or hook up (`byHand`), or for one in the water or out on thin ice (`alone`). */
const served = c => !c.straps && !c.byHand && !c.floats && !c.alone;

/** A clear place beside a load to stand and be seen from, or null. */
function besideOf(g, c) {
  const first = (c.yaw ?? 0) + (c.long ? 0 : 0.6);
  for (let i = 0; i < 12; i++) {
    const a = first + (i % 2 ? Math.PI : 0) + Math.floor(i / 2) * Math.PI / 6, dx = Math.cos(a), dz = -Math.sin(a);
    let r = ASIDE; while (r < 16 && gapTo(c, { x: c.x + dx * r, z: c.z + dz * r }) < ASIDE - 0.9) r += 0.5;
    const p = { x: c.x + dx * r, z: c.z + dz * r }, y = floorAt(g, p.x, p.z, c.y + 1.5);
    if (Math.abs(y - c.y) < 2 && standable(g, p.x, p.z, y) && !g.cargo.some(o => o !== c && !o.delivered && gapTo(o, p) < 0.8)) return p;
  }
  return null;
}
function muster(g) {
  const out = []; if (g.drill) return out; // practice is flown alone
  for (const c of g.cargo) {
    if (!served(c) || c.delivered) continue;
    const m = out.find(m => far(m.home, c) < SHARE); if (m) { m.loads.push(c); continue; }
    const p = besideOf(g, c); if (p) out.push({ ...p, y: floorAt(g, p.x, p.z, c.y + 1.5), home: p, loads: [c], face: 0, pace: 0, sign: 'idle', lift: 0, told: false });
  }
  return out;
}

const waiting = (g, m) => {
  const from = far(g.heli, m) < 60 ? g.hook : m;
  return m.loads.filter(c => c !== g.carry && !c.delivered && !c.lost && c.onGround !== false && far(c, m.home) < ROAM).sort((a, b) => far(a, from) - far(b, from))[0] ?? null;
};
/** What their arms say to the pilot. */
function signFor(g, m, c) {
  const h = g.heli, b = g.hook;
  if (m.lift > 0 && !g.walk) return 'lift';
  if (!c || g.carry || g.walk || g.crashed || g.rig !== 'hook') return 'idle';
  if (m.hook) return 'fetch';
  if (g.hookable() === c) return 'ready';
  if (h.grounded || far(h, m) > T.crewSees) return 'idle';
  if (g.loadInReach() === c) return 'hold';
  if (far(b, c) > 45) return 'wave';
  if (hooksMiss(g, c)) return 'turn';
  if (g.marshals.some(o => o !== m && o.load && far(o.load, b) < far(c, b))) return 'wave'; // someone else has the nearer one
  return far(b, c) > T.hookReach * 0.8 ? 'come' : b.y > c.y + (c.tall ?? 1.2) ? 'down' : 'up';
}

/** The hook was laid on the ground from the air, with line to spare and near enough to a load for someone to bring it over. A pilot who has landed can do it by hand. */
function layingAbout(g, c) {
  const h = g.heli, b = g.hook;
  return !!c && g.rig === 'hook' && !g.carry && !h.grounded && !g.crashed && !hooksMiss(g, c) && far(b, c) < FETCH && slackOf(g, b) > 0.6;
}
const slackOf = (g, p) => g.line - Math.hypot(g.heli.x - p.x, g.heli.y + 0.3 - p.y, g.heli.z - p.z);
/** They walk to a hook that lies on the ground, carry it to the load and clip it on. Pulling the line tight takes it out of their hand. */
function fetch(g, m, c, dt) {
  const b = g.hook, top = c && { x: c.x, y: c.y + (c.tall ?? 1.2), z: c.z };
  if (!layingAbout(g, c) || (!m.hook && (!b.onGround || Math.hypot(b.vx, b.vz) > 0.4 || g.hookable() === c || g.marshals.some(o => o !== m && o.hook)))) { m.hook = null; return false; }
  if (!m.hook) { m.hook = 'go'; g.emit('hint', 'Ground crew: “We see your hook. Keep the line slack, we will bring it to the load.”'); }
  const to = m.hook === 'go' ? b : c, d = far(m, to), go = Math.min(d, PACE * 1.3 * dt);
  m.x += (to.x - m.x) / (d || 1) * go; m.z += (to.z - m.z) / (d || 1) * go; m.pace = PACE; m.y = floorAt(g, m.x, m.z, m.y + 0.5); m.face = Math.atan2(m.x - to.x, m.z - to.z);
  if (m.hook === 'go') { if (d < GRAB) m.hook = 'carry'; return true; }
  // Not even with the line stretched out would it reach.
  if (Math.hypot(g.heli.x - top.x, g.heli.y + 0.3 - top.y, g.heli.z - top.z) > g.line + 1.5 && gapTo(c, m) < 1.5) { m.hook = null; g.emit('miss', 'Ground crew: “Your line is too short from there. Come a little closer.”'); return false; }
  Object.assign(b, { x: m.x, y: m.y + 0.9, z: m.z, vx: 0, vy: 0, vz: 0 });
  if (gapTo(c, m) < 0.9) { m.hook = null; g.attach(c); }
  return true;
}

export function stepMarshals(g, dt) {
  if (g.mustered !== g.cargo) { g.mustered = g.cargo; g.marshals = muster(g); }
  for (const m of g.marshals) {
    if (g.carry && g.carry !== m.last && m.loads.includes(g.carry)) m.lift = LIFT;
    m.last = g.carry; m.lift = !g.carry ? 0 : g.walk ? m.lift : Math.max(0, m.lift - dt); // hooked up by hand, they wait until the pilot is back in
    const c = (m.load = waiting(g, m)), h = g.heli, b = g.carry ?? g.hook;
    m.sign = signFor(g, m, c);
    if (!m.told && !['idle', 'lift'].includes(m.sign)) { m.told = true; g.emit('hint', `Ground crew: “Bring your hook to us. We will hook up the ${c.name} for you.”`); }
    m.pace = 0; if (fetch(g, m, c, dt)) continue;
    // To the load that is next, but out of the way of the hook, the skids and a load that moves.
    if (c && (m.for !== c || far(m.at, c) > 1)) { m.for = c; m.at = { x: c.x, z: c.z }; m.post = besideOf(g, c) ?? m.post ?? m.home; }
    const to = m.post ?? m.home, d = far(m, to), was = { x: m.x, z: m.z };
    m.pace = 0;
    if (d > 0.15) { const go = Math.min(d, PACE * dt); m.x += (to.x - m.x) / d * go; m.z += (to.z - m.z) / d * go; m.pace = PACE; }
    const away = (p, r) => { const n = far(m, p); if (n < r) { const k = Math.min(r - n, 4 * dt) / (n || 1); m.x += (m.x - p.x) * k; m.z += ((m.z - p.z) || 0.01) * k; } };
    if (g.rig !== 'none' && b.y - m.y < 2.4) away(b, g.carry ? 2.6 : 1.3);
    if (h.y - m.y < 3) away(h, 2.6 * g.spec.rotorRadius / T.rotorRadius);
    for (const o of m.loads) if (o !== g.carry && !o.delivered && !o.lost && gapTo(o, m) < 0.4) away(o, 1.6 + (o.long ?? 0) / 2);
    if (floorAt(g, m.x, m.z, m.y + 0.5) < m.y - 1.2) Object.assign(m, was); // not over an edge
    m.y = floorAt(g, m.x, m.z, m.y + 0.5);
    m.face = far(h, m) < 200 ? Math.atan2(m.x - h.x, m.z - h.z) : m.pace ? Math.atan2(m.x - to.x, m.z - to.z) : m.face;
  }
}

/** The same in words, for the line under the job's name, or '' when they have nothing to say. */
export function crewSays(g) {
  const m = g.marshals.find(m => !['idle', 'wave'].includes(m.sign)); if (!m) return '';
  const c = m.load, h = g.heli, b = g.hook, off = c && Math.max(1, Math.round(far(b, c)));
  if (m.sign === 'come') return `Crew: “${off} m ${callOut({ x: b.x, z: b.z, yaw: h.yaw }, c)}. We will hook it up.”`;
  const down = c && Math.max(1, Math.round(Math.abs(b.y - c.y - (c.tall ?? 1.2))));
  return { down: `Crew: “Right above us. Down ${down} m.”`, up: `Crew: “Too low. Up ${down} m.”`, hold: 'Crew: “Too fast to hook up. Hold it still.”', turn: `Crew: “${c ? hooksMiss(g, c) : ''}.”`, fetch: 'Crew: “Keep the line slack. We are bringing your hook to the load.”', ready: 'Crew: “We have your hook.” Press Hook up.', lift: 'Crew: “It is on. Lift it straight up.”' }[m.sign];
}
