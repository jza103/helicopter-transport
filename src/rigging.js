// Loads with no crew beside them: the pilot lands, gets out, clips the straps on, picks how long each one is,
// and brings the line over. The straps decide how the load hangs. Works on a Game; there is no rendering here.
// Every step is one a hand could do (take, clip, pull tight, carry the hook), so VR can replace the buttons later.
import { TUNE as T } from './tuning.js';
import { AIRCRAFT } from './aircraft.js';
import { floorAt, walls } from './maps.js';
import { groundHeight, groundSlope, treesNear, WATER } from './world.js';

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const far = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const dot = (a, b) => a.x * b.x + a.y * b.y + a.z * b.z;
const DEG = 180 / Math.PI;

/* ---- The load and its straps ---- */
// Measured from the point the load balances on, in meters: x to its right, z towards its tail. The head is
// solid stone and the body is hollow, so that point is close behind the head.
export const BALANCE = { x: 0, y: 0.75, z: 0 };
export const BODY = { half: 0.5, head: -1.15, tail: 2.1, high: 1.5 };
export const POINTS = [['neck', -0.3], ['belly', 0.85], ['hips', 1.75]].flatMap(([part, z]) => [-1, 1].map(s => ({ part, side: s < 0 ? 'left' : 'right', x: s * BODY.half, y: 0.95, z })));
export const STRAPS = 4, NOTCH = 0.2, SHORTEST = 1.8, LONGEST = 3.2; // how many, and m
const FIRST = 2.4; // m, a strap as it comes out of the bag
const CORNERS = [-1, 1].flatMap(s => [BODY.head, BODY.tail].flatMap(z => [0, BODY.high].map(y => ({ x: s * BODY.half, y, z }))));
const UP = { x: 0, y: 1, z: 0 };

export const strapsOn = c => c.straps.filter(Boolean).length;
/**
 * Where the ring that joins the straps ends up, seen from the load. A hanging load sinks as far below the ring
 * as its straps allow, so this is the point furthest from the balance point that every strap still reaches.
 */
export function ringOf(straps) {
  const on = POINTS.map((p, i) => ({ p, long: straps[i] })).filter(o => o.long);
  if (!on.length) return null;
  const r = { x: 0, y: 5, z: 0 };
  const reach = () => { for (const { p, long } of on) { const d = Math.hypot(r.x - p.x, r.y - p.y, r.z - p.z); if (d > long) for (const k of ['x', 'y', 'z']) r[k] = p[k] + (r[k] - p[k]) * long / d; } };
  for (let push = 0.4; push > 1e-4; push *= 0.97) {
    const d = Math.hypot(r.x - BALANCE.x, r.y - BALANCE.y, r.z - BALANCE.z) || 1;
    for (const k of ['x', 'y', 'z']) r[k] += (r[k] - BALANCE[k]) / d * push;
    for (let i = 0; i < 6; i++) reach();
  }
  return r;
}
/** Works out how the load will hang. Call it whenever a strap changes. */
export function tie(c) {
  const ring = ringOf(c.straps);
  c.sling = null;
  if (!ring) { c.tall = BODY.high; return; }
  const d = Math.hypot(ring.x - BALANCE.x, ring.y - BALANCE.y, ring.z - BALANCE.z), up = { x: (ring.x - BALANCE.x) / d, y: (ring.y - BALANCE.y) / d, z: (ring.z - BALANCE.z) / d };
  // How steeply the straps pull. A flat one squeezes the load.
  const steep = POINTS.map((p, i) => ({ long: c.straps[i], pull: { x: ring.x - p.x, y: ring.y - p.y, z: ring.z - p.z } })).filter(o => o.long && Math.hypot(o.pull.x, o.pull.y, o.pull.z) > o.long - 0.05)
    .map(o => Math.asin(clamp(dot(o.pull, up) / o.long, -1, 1)) * DEG);
  c.sling = { ring, up, tilt: Math.acos(clamp(up.y, -1, 1)) * DEG, steep: Math.min(...steep, 90) };
  c.tall = dot(ring, c.lean) - lowest(c.lean);
}
const lowest = up => Math.min(...CORNERS.map(p => dot(p, up)));
/** Turns a direction of the load upright: the shortest turn that takes `up` straight up. */
function level(v, up) {
  // Rodrigues, about the axis up x Y = (-up.z, 0, up.x).
  const k = 1 / (1 + Math.max(-0.99, up.y)), ax = -up.z, az = up.x, d = ax * v.x + az * v.z;
  return { x: v.x * up.y - az * v.y + ax * d * k, y: v.y * up.y + az * v.x - ax * v.z, z: v.z * up.y + ax * v.y + az * d * k };
}
/** A point on the load, in the world. The balance point always stays above the load's own x and z. */
export function onLoad(c, p) {
  const v = level({ x: p.x - BALANCE.x, y: p.y, z: p.z - BALANCE.z }, c.lean), b = level({ x: 0, y: BALANCE.y, z: 0 }, c.lean), s = Math.sin(c.yaw), k = Math.cos(c.yaw);
  const x = v.x - b.x, z = v.z - b.z;
  return { x: c.x + x * k + z * s, y: c.y + v.y - lowest(c.lean), z: c.z - x * s + z * k };
}
/** Which way it hangs, in words. */
export function hangs(c) {
  const { up, tilt } = c.sling, n = Math.round(tilt);
  return n < 1 ? 'level' : Math.abs(up.z) >= Math.abs(up.x) ? `${n}° ${up.z > 0 ? 'head down' : 'tail down'}` : `${n}° down on its ${up.x > 0 ? 'left' : 'right'} side`;
}
/** What to change so that it hangs better. */
function advice(c) {
  const { up } = c.sling;
  if (strapsOn(c) < 3) return 'It needs more straps.';
  if (Math.abs(up.x) > Math.abs(up.z)) return 'Make the straps on both sides equally long.';
  return up.z > 0 ? 'The ring has to be nearer the head: shorten the straps there, or lengthen the ones behind.' : 'The ring is too close to the head: lengthen the straps there, or shorten the ones behind.';
}
/** Takes every strap off, for a load that fell out of them or starts over. */
export function strip(c) { c.straps = POINTS.map(() => 0); c.lean = { ...UP }; c.slip = 0; tie(c); }

/* ---- On foot ---- */
const REACH = 1.5, GRIP = 2; // m from a strap point, and from the hook
const IDLE = { fwd: 0, right: 0, yaw: 0, lever: 0 };
const size = g => AIRCRAFT[g.craft].look.scale;
const load = g => g.cargo[0];
/** Close enough to the load to be worth getting out, and it is not where it belongs yet. */
export const canGetOut = g => {
  const c = g.current?.kind === 'rigging' && load(g), h = g.heli;
  return !!c && !g.walk && !g.crashed && h.grounded && h.lever < 0.25 && !c.delivered && !c.lost && c.onGround !== false && far(h, c) < 30 && far(c, g.current.drop) > g.current.drop.r;
};
export function getOut(g) {
  const h = g.heli, c = load(g), out = 2.3 * size(g);
  g.walk = { x: h.x + Math.cos(h.yaw) * out, z: h.z - Math.sin(h.yaw) * out, face: Math.atan2(h.x - c.x, h.z - c.z), pace: 0, hook: false };
  g.walk.y = floorAt(g, g.walk.x, g.walk.z, h.y + 2);
  g.emit('out', '');
}
function getIn(g) { g.walk = null; g.emit('in', g.carry ? 'The line is on. Lift slowly, and see how it hangs.' : ''); }

const reachable = g => {
  const w = g.walk, c = load(g); if (c.lost || c.delivered) return null;
  let best = null; POINTS.forEach((p, i) => { const d = far(onLoad(c, p), w); if (d < REACH && d < (best?.d ?? 9)) best = { i, d }; });
  return best;
};
/** The strap point the pilot could work on right now, or -1. */
export const atPoint = g => (g.walk && !g.walk.hook ? reachable(g)?.i ?? -1 : -1);
export const pointName = i => `${POINTS[i].part}, ${POINTS[i].side}`;

/** What the button does for a pilot on foot: whatever is closest at hand. */
function atHand(g) {
  const w = g.walk, c = load(g);
  if (w.hook) return reachable(g) ? (strapsOn(c) ? { label: 'Clip the line on', ready: true, act: hookOn } : { label: 'Clip straps on first', act: g => g.emit('miss', 'There is nothing to hook on to yet. Put the hook down and clip the straps on first.') }) : { label: 'Put the hook down', act: g => { w.hook = false; g.emit('release', ''); } };
  const all = [], p = reachable(g);
  if (p) all.push({ d: p.d / REACH, ...(c.straps[p.i] ? { label: 'Take strap off', act: g => clip(g, p.i) } : strapsOn(c) < STRAPS ? { label: 'Clip a strap on', ready: true, act: g => clip(g, p.i) } : { label: 'No straps left', act: g => g.emit('miss', 'All four straps are in use. Take one off first.') }) });
  if (!g.carry && far(g.hook, w) < GRIP) all.push({ d: far(g.hook, w) / GRIP, label: 'Take the hook', ready: strapsOn(c) > 2, act: g => { w.hook = true; g.emit('attach', ''); } });
  const door = 3.4 * size(g); if (far(g.heli, w) < door) all.push({ d: far(g.heli, w) / door, label: 'Get in', ready: g.carry === c, act: getIn });
  return all.sort((a, b) => a.d - b.d)[0] ?? null;
}
export const footLabel = g => atHand(g)?.label ?? '';
export const footReady = g => !!atHand(g)?.ready;
export const footButton = g => atHand(g)?.act(g);

function clip(g, i) {
  const c = load(g), twin = i ^ 1;
  if (c.straps[i]) c.straps[i] = 0;
  else c.straps[i] = c.straps[twin] || FIRST; // the same length as its partner across, to save some steps
  tie(c);
  g.emit(c.straps[i] ? 'attach' : 'release', '');
  if (g.carry === c && !strapsOn(c)) { g.letGo(); g.emit('release', 'With the last strap off, the line comes loose too.'); }
}
/** One notch longer or shorter, on the strap at hand. */
export function pullStrap(g, way) {
  const i = atPoint(g), c = load(g);
  if (i < 0 || !c.straps[i]) return;
  const long = Math.round(clamp(c.straps[i] + way * NOTCH, SHORTEST, LONGEST) * 10) / 10;
  if (long === c.straps[i]) return g.emit('miss', way > 0 ? 'That is as long as this strap gets.' : 'That is as short as this strap gets.');
  c.straps[i] = long; tie(c); g.emit('click-off', '');
}
function hookOn(g) {
  const c = load(g), h = g.heli, ring = onLoad(c, c.sling.ring);
  g.walk.hook = false; g.carry = c; c.grace = T.pickupGrace; c.vx = c.vy = c.vz = 0;
  g.slack = Math.max(0, Math.hypot(h.x - ring.x, h.y + 0.3 - ring.y, h.z - ring.z) - g.line);
  g.emit('attach', `The line is on. ${g.weigh(c)}`);
}

/** Moves the pilot about. The helicopter idles on the ground meanwhile, so this returns what its controls read. */
export function stepWalk(g, input, dt) {
  const w = g.walk, h = g.heli, look = input.heading ?? w.face, m = Math.hypot(input.fwd, input.right), k = m > 1 ? 1 / m : 1, s = Math.sin(look), c = Math.cos(look);
  const vx = (-s * input.fwd + c * input.right) * k * T.walkPace, vz = (-c * input.fwd - s * input.right) * k * T.walkPace, v = Math.hypot(vx, vz);
  w.pace = v / T.walkPace;
  if (v > 0.2) { const want = Math.atan2(-vx, -vz); w.face += Math.atan2(Math.sin(want - w.face), Math.cos(want - w.face)) * Math.min(1, 12 * dt); }
  const from = { x: w.x, z: w.z };
  w.x += vx * dt; w.z += vz * dt;
  const steep = groundSlope(w.x, w.z, w.y + 0.5);
  if (groundHeight(w.x, w.z, w.y + 0.5) < WATER + 0.3 || Math.hypot(steep.x, steep.z) > 0.8) Object.assign(w, from);
  // Around trunks, walls, the cabin and the load, not through them.
  const out = (x, z, r) => { const d = Math.hypot(w.x - x, w.z - z) || 0.01; if (d < r) { w.x = x + (w.x - x) / d * r; w.z = z + (w.z - z) / d * r; } };
  for (const t of treesNear(w.x, w.z)) out(t[0], t[1], 1);
  out(h.x, h.z, 1.5 * size(g)); aroundLoad(g, w);
  for (const o of walls(g, w.x, w.z, w.y, 0.4, 1.8)) { w.x += o.nx * T.walkPace * dt; w.z += o.nz * T.walkPace * dt; }
  // The line only reaches so far, and nobody wanders off into the forest.
  const leash = w.hook ? g.line - 0.5 : 45, d = far(w, h);
  if (d > leash) { w.x = h.x + (w.x - h.x) / d * leash; w.z = h.z + (w.z - h.z) / d * leash; if (w.hook && (w.told ?? -99) < g.time - 6) { w.told = g.time; g.emit('miss', `The line is only ${Math.round(g.line)} m long. Put the hook down and land closer to the load.`); } }
  w.y = floorAt(g, w.x, w.z, w.y + 0.5);
  return IDLE;
}
function aroundLoad(g, w) {
  const c = load(g); if (!c || c.lost) return;
  const s = Math.sin(c.yaw), k = Math.cos(c.yaw), dx = w.x - c.x, dz = w.z - c.z, gap = 0.4;
  const x = dx * k - dz * s, z = dx * s + dz * k, right = BODY.half + gap - Math.abs(x), a = z - (BODY.head - gap), b = BODY.tail + gap - z;
  if (right <= 0 || a <= 0 || b <= 0) return;
  let nx = x, nz = z;
  if (right < Math.min(a, b)) nx = (Math.sign(x) || 1) * (BODY.half + gap); else nz = a < b ? BODY.head - gap : BODY.tail + gap;
  w.x = c.x + nx * k + nz * s; w.z = c.z - nx * s + nz * k;
}

/* ---- The job ---- */
export const LEVEL = { silver: 12, gold: 5 }; // degrees it may hang off level for a medal
const lift = (g, c) => g.carry === c && !c.onGround;
export const rigging = {
  onFoot: true, dark: () => 0,
  start(g) { for (const c of g.cargo) strip(c); return {}; },
  step(g, f, dt) {
    const c = load(g); if (c.delivered) return;
    // One end leaves the ground before the other, so the lean starts while the line is still taking the weight.
    const share = g.carry === c ? clamp((g.tension ?? 0) / (c.mass * T.gravity), 0, 1) : 0, how = !c.sling || g.carry !== c ? 0 : c.onGround ? clamp((share - 0.5) * 2, 0, 1) * 0.35 : 1;
    const want = c.sling?.up ?? UP, k = Math.min(1, (how ? 2 : 5) * dt), l = c.lean;
    for (const a of ['x', 'y', 'z']) l[a] += (UP[a] + (want[a] - UP[a]) * how - l[a]) * k;
    const n = Math.hypot(l.x, l.y, l.z); for (const a of ['x', 'y', 'z']) l[a] /= n;
    if (c.sling) c.tall = dot(c.sling.ring, l) - lowest(l);
    if (g.walk?.hook) Object.assign(g.hook, { x: g.walk.x - Math.sin(g.walk.face) * 0.5, y: g.walk.y + 0.9, z: g.walk.z - Math.cos(g.walk.face) * 0.5, vx: 0, vy: 0, vz: 0 });
    const up = lift(g, c), few = strapsOn(c) < 3;
    c.yawV = up && few ? Math.min(2.5, c.yawV + 0.5 * dt) : c.yawV * Math.exp(-(c.onGround ? 6 : 0.7) * dt); c.yaw += c.yawV * dt;
    if (up) {
      const { tilt, steep } = c.sling;
      if (c.y - floorAt(g, c.x, c.z, c.y) > 0.5) { c.chalk = true; g.run.tilt = tilt; }
      const slide = Math.max(tilt > T.slipTilt ? 0.6 + (tilt - T.slipTilt) / 20 : 0, few ? 0.5 : 0);
      c.slip = clamp(c.slip + (slide || -1) / T.slipTime * dt, 0, 1);
      if (c.slip >= 1) { g.letGo(); strip(c); g.emit('missed', 'It slid out of its straps. Land beside it and rig it again.'); return; }
      if (steep < T.flatStrap) { c.health = Math.max(1, c.health - (T.flatStrap - steep) * 0.15 * dt); g.run.worst = Math.min(g.run.worst, c.health); }
    } else if (c.onGround) c.slip = 0;
    if (c.onGround && !g.carry && far(c, g.current.drop) < g.current.drop.r && Math.hypot(c.vx, c.vz) < 0.4) c.delivered = true;
  },
  zone: g => (g.carry && far(g.carry, g.heli) < 30 && !g.walk ? g.current.drop : null),
  done: g => load(g).delivered,
  care: () => null,
  result: g => { const c = load(g); return `It hung ${c.sling ? hangs(c) : 'level'} and arrived ${c.health > 99.4 ? 'without a scratch' : `at ${Math.floor(c.health)}%`}.`; },
  target(g) {
    const c = load(g), w = g.walk, h = g.heli; if (c.lost || (lift(g, c) && c.slip > 0)) return null;
    const at = { x: c.x, z: c.z, y: c.y + 1.2 };
    if (!w) return lift(g, c) || (g.carry === c && c.sling && !canGetOut(g)) ? { ...g.current.drop, y: groundHeight(g.current.drop.x, g.current.drop.z), label: 'Set it down here' } : { ...at, label: canGetOut(g) ? `The ${c.name}` : `Land beside the ${c.name}` };
    const n = strapsOn(c), goal = w.hook ? { ...at, label: 'Clip the line to the ring' } : g.carry === c ? { x: h.x, y: h.y + 1, z: h.z, label: 'Get back in' } : n < STRAPS ? { ...at, label: `Clip straps on, ${n} of ${STRAPS}` } : { x: g.hook.x, y: g.hook.y, z: g.hook.z, label: 'Take the hook' };
    return far(goal, w) > 3.5 ? goal : null;
  },
  brief(g) {
    const c = load(g), w = g.walk, n = strapsOn(c), bad = c.sling && c.chalk && c.sling.tilt > LEVEL.gold;
    if (c.lost) return 'The researchers are gluing it back together.';
    if (w) {
      if (w.hook) return reachable(g) ? (n ? 'Clip the line to the ring.' : 'No straps are on yet. Put the hook down and clip them on first.') : `Bring the hook to the ${c.name}. The line is ${Math.round(g.line)} m long.`;
      if (g.carry === c) return bad ? `It hung ${hangs(c)}. ${advice(c)}` : 'The line is on. Walk back to the helicopter and get in.';
      if (bad) return `Now it would hang ${hangs(c)}. ${advice(c)}`;
      if (!n) return 'The head is solid stone, the body is hollow. Walk up to it and clip a strap on. You have four.';
      if (n < STRAPS) return `${n} of ${STRAPS} straps on. The ring where they meet has to be right above the point where the ${c.name} balances.`;
      return `All four are on. Make them longer or shorter if you like, then fetch the hook at the end of the line.`;
    }
    if (g.carry === c && !c.onGround) {
      if (c.slip > 0) return `${strapsOn(c) < 3 ? 'With so few straps it spins and slips.' : `It hangs ${hangs(c)} and is sliding out of its straps!`} Set it down gently and rig it again.`;
      if (c.sling.steep < T.flatStrap) return 'The straps are too short. They pull in from the sides and crush the stone. Set it down and make them longer.';
      if (bad) return `It hangs ${hangs(c)}. It will hold like this, but for ${c.sling.tilt > LEVEL.silver ? 'silver or gold' : 'gold'} set it down and change the straps.`;
      return 'It hangs level. Fly it to the trading post, and set it down gently in the ring.';
    }
    if (canGetOut(g)) return g.carry === c ? 'Get out to change the straps, or lift gently and see how it hangs.' : 'Nobody is here to help. Get out and rig it yourself.';
    if (g.carry === c) return far(c, g.current.drop) < g.current.drop.r ? 'It is standing in the ring. Release the line.' : 'Lift gently. One end comes up first if it is not balanced.';
    return far(g.heli, c) < 60 ? `Land beside the ${c.name}, within ${Math.round(g.line) - 2} m, so that the line reaches.` : g.current.brief;
  },
  gauge(g) {
    const c = load(g), i = atPoint(g);
    if (i >= 0) return { name: `Strap, ${pointName(i)}`, text: c.straps[i] ? `${c.straps[i].toFixed(1)} m` : 'None', extra: ['Straps on', `${strapsOn(c)} of ${STRAPS}`] };
    if (g.walk) return { name: 'Straps on', text: `${strapsOn(c)} of ${STRAPS}` };
    if (!lift(g, c)) return null;
    return { name: 'Hangs', text: c.sling.tilt < 1 ? 'Level' : `${Math.round(c.sling.tilt)}° off`, bad: c.sling.tilt > LEVEL.silver, extra: ['Straps hold', `${Math.round(100 * (1 - c.slip))}%`] };
  },
};
