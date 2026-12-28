// Loads that need straps: the pilot lands, gets out (foot.js), clips the straps on, picks how long each one is,
// and brings the line over. The straps decide how the load hangs. Works on a Game; there is no rendering here.
// Every step is one a hand could do (take, clip, pull tight, carry the hook), so VR can replace the buttons later.
import { TUNE as T } from './tuning.js';
import { floorAt } from './maps.js';
import { groundHeight } from './world.js';
import { canGetOut, lineOn } from './foot.js';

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
const PARTS = ['neck', 'belly', 'hips'], LENGTHS = Array.from({ length: Math.round((LONGEST - SHORTEST) / NOTCH) + 1 }, (_, i) => Math.round((SHORTEST + i * NOTCH) * 10) / 10);
const tiltOf = straps => { const c = { straps, lean: UP }; tie(c); return c.sling?.tilt ?? 90; };
/** The one change to a pair of straps that levels it best, in words. Worked out once for each way it is rigged. */
export function nextStep(c) {
  const key = c.straps.join(); if (c.step?.key === key) return c.step.text;
  const on = [0, 1, 2].filter(k => c.straps[2 * k] || c.straps[2 * k + 1]), odd = on.find(k => c.straps[2 * k] !== c.straps[2 * k + 1]);
  let text = '';
  if (odd !== undefined) text = c.straps[2 * odd] && c.straps[2 * odd + 1] ? `Make both straps on the ${PARTS[odd]} equally long.` : `Use a strap on each side of the ${PARTS[odd]}.`;
  else if (on.length < 2) text = 'Put two straps on the neck and two on the hips.';
  else if (!on.includes(0)) text = 'The cross is close behind the head, so two straps have to go on the neck.';
  else {
    let best = { tilt: Infinity };
    for (const k of on) for (const long of LENGTHS) { const s = [...c.straps]; s[2 * k] = s[2 * k + 1] = long; const tilt = tiltOf(s); if (tilt < best.tilt - 0.01) best = { tilt, k, long }; }
    text = `Try ${best.long.toFixed(1)} m on both sides of the ${PARTS[best.k]}.`;
  }
  c.step = { key, text }; return text;
}
/** Takes every strap off, for a load that fell out of them or starts over. */
export function strip(c) { c.straps = POINTS.map(() => 0); c.lean = { ...UP }; c.slip = 0; tie(c); }

/* ---- By hand ---- */
const REACH = 1.5; // m from a strap point
const load = g => g.cargo.find(c => c.straps);
/** Parked, or standing, beside a load that still has to be rigged by hand. */
export const besideRig = g => { const c = g.current?.kind === 'rigging' && load(g); return !!c && !c.delivered && !c.lost && c.onGround !== false && far(g.heli, c) < 30 && far(c, g.current.drop) > g.current.drop.r; };
const rigNow = g => canGetOut(g) && besideRig(g);

const reachable = g => {
  const w = g.walk, c = load(g); if (!c || c.lost || c.delivered) return null;
  let best = null; POINTS.forEach((p, i) => { const d = far(onLoad(c, p), w); if (d < REACH && d < (best?.d ?? 9)) best = { i, d }; });
  return best;
};
/** The strap point the pilot could work on right now, or -1. */
export const atPoint = g => (g.walk && !g.walk.hook ? reachable(g)?.i ?? -1 : -1);
export const pointName = i => `${POINTS[i].part}, ${POINTS[i].side}`;

/** What the straps at hand offer the pilot, if any are: d is how close, 0 to 1. */
export function strapWork(g) {
  const w = g.walk, p = reachable(g), c = load(g); if (!p) return null;
  if (w.hook) return strapsOn(c) ? { label: 'Clip the line on', ready: true, act: hookOn } : { label: 'Clip straps on first', act: g => g.emit('miss', 'There is nothing to hook on to yet. Put the hook down and clip the straps on first.') };
  return { d: p.d / REACH, ...(c.straps[p.i] ? { label: 'Take strap off', act: g => clip(g, p.i) } : strapsOn(c) < STRAPS ? { label: 'Clip a strap on', ready: true, act: g => clip(g, p.i) } : { label: 'No straps left', act: g => g.emit('miss', 'All four straps are in use. Take one off first.') }) };
}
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
function hookOn(g) { const c = load(g); lineOn(g, c, onLoad(c, c.sling.ring)); }

/* ---- The job ---- */
const PATIENCE = 40; // s of trying on the ground before the hint names a strap and a length
export const LEVEL = { silver: 12, gold: 5 }; // degrees it may hang off level for a medal
const lift = (g, c) => g.carry === c && !c.onGround;
export const rigging = {
  dark: () => 0,
  start(g) { for (const c of g.cargo) { strip(c); c.chalk = true; } return { stuck: 0, lifts: 0 }; },
  step(g, f, dt) {
    const c = load(g); if (c.delivered) return;
    // Someone who keeps trying gets told more and more.
    if (g.walk && strapsOn(c) >= 3 && c.sling.tilt > LEVEL.gold) f.stuck += dt;
    // One end leaves the ground before the other, so the lean starts while the line is still taking the weight.
    const share = g.carry === c ? clamp((g.tension ?? 0) / (c.mass * T.gravity), 0, 1) : 0, how = !c.sling || g.carry !== c ? 0 : c.onGround ? clamp((share - 0.5) * 2, 0, 1) * 0.35 : 1;
    const want = c.sling?.up ?? UP, k = Math.min(1, (how ? 2 : 5) * dt), l = c.lean;
    for (const a of ['x', 'y', 'z']) l[a] += (UP[a] + (want[a] - UP[a]) * how - l[a]) * k;
    const n = Math.hypot(l.x, l.y, l.z); for (const a of ['x', 'y', 'z']) l[a] /= n;
    if (c.sling) c.tall = dot(c.sling.ring, l) - lowest(l);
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
    if (!w) return lift(g, c) || (g.carry === c && c.sling && !rigNow(g)) ? { ...g.current.drop, y: groundHeight(g.current.drop.x, g.current.drop.z), label: 'Set it down here' } : { ...at, label: rigNow(g) ? `The ${c.name}` : `Land beside the ${c.name}` };
    const n = strapsOn(c), goal = w.hook ? { ...at, label: 'Clip the line to the ring' } : g.carry === c ? { x: h.x, y: h.y + 1, z: h.z, label: 'Get back in' } : n < STRAPS ? { ...at, label: `Clip straps on, ${n} of ${STRAPS}` } : { x: g.hook.x, y: g.hook.y, z: g.hook.z, label: 'Take the hook' };
    return far(goal, w) > 3.5 ? goal : null;
  },
  brief(g, f) {
    const c = load(g), w = g.walk, n = strapsOn(c), bad = c.sling && n >= 3 && c.sling.tilt > LEVEL.gold, help = f => `${advice(c)}${f.stuck > PATIENCE ? ' ' + nextStep(c) : ''}`;
    if (c.lost) return 'The researchers are gluing it back together.';
    if (w) {
      if (w.hook) return reachable(g) ? (n ? 'Clip the line to the ring.' : 'No straps are on yet. Put the hook down and clip them on first.') : `Bring the hook to the ${c.name}. The line is ${Math.round(g.line)} m long.`;
      if (g.carry === c) return bad ? `It would hang ${hangs(c)}. ${help(f)}` : 'The line is on. Walk back to the helicopter and get in.';
      if (bad) return `Now it would hang ${hangs(c)}. ${help(f)}`;
      if (!n) return 'The chalk cross on its side marks the point where it balances, close behind the solid head. Clip two straps on in front of the cross and two behind it.';
      if (n < STRAPS) return `${n} of ${STRAPS} straps on. The ring where they meet has to end up right above the chalk cross.`;
      return `It would hang ${hangs(c)}. Good. Now fetch the hook at the end of the line.`;
    }
    if (g.carry === c && !c.onGround) {
      if (c.slip > 0) return `${strapsOn(c) < 3 ? 'With so few straps it spins and slips.' : `It hangs ${hangs(c)} and is sliding out of its straps!`} Set it down gently and rig it again.`;
      if (c.sling.steep < T.flatStrap) return 'The straps are too short. They pull in from the sides and crush the stone. Set it down and make them longer.';
      if (bad) return `It hangs ${hangs(c)}. It will hold like this, but for ${c.sling.tilt > LEVEL.silver ? 'silver or gold' : 'gold'} set it down and change the straps.`;
      return 'It hangs level. Fly it to the trading post, and set it down gently in the ring.';
    }
    if (rigNow(g)) return g.carry === c ? 'Get out to change the straps, or lift gently and see how it hangs.' : 'Nobody is here to help. Get out and rig it yourself.';
    if (g.carry === c) return far(c, g.current.drop) < g.current.drop.r ? 'It is standing in the ring. Release the line.' : 'Lift gently. One end comes up first if it is not balanced.';
    return far(g.heli, c) < 60 ? `Land beside the ${c.name}, within ${Math.round(g.line) - 2} m, so that the line reaches.` : g.current.brief;
  },
  gauge(g) {
    const c = load(g), i = atPoint(g), would = strapsOn(c) > 2 && c.sling ? ['Would hang', hangs(c)] : null;
    if (i >= 0) return { name: `Strap, ${pointName(i)}`, text: c.straps[i] ? `${c.straps[i].toFixed(1)} m` : 'None', extra: would ?? ['Straps on', `${strapsOn(c)} of ${STRAPS}`] };
    if (g.walk) return { name: 'Straps on', text: `${strapsOn(c)} of ${STRAPS}`, ...(would && { extra: would }) };
    if (!lift(g, c)) return null;
    return { name: 'Hangs', text: c.sling.tilt < 1 ? 'Level' : `${Math.round(c.sling.tilt)}° off`, bad: c.sling.tilt > LEVEL.silver, extra: ['Straps hold', `${Math.round(100 * (1 - c.slip))}%`] };
  },
};
