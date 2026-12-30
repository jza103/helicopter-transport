// Loads that need straps: the pilot lands, gets out (foot.js), clips the straps on, picks how long each one is,
// and brings the line over. The straps decide how the load hangs. In the rigging yard (yard.js) a crane lifts it instead.
// Works on a Game; there is no rendering here. In VR the hands do each step themselves: `g.walk.at` is the strap place they touch.
import { TUNE as T } from './tuning.js';
import { floorAt } from './maps.js';
import { groundHeight } from './world.js';
import { canGetOut, lineOn } from './foot.js';
import { inYard } from './yard.js';

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const far = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const dot = (a, b) => a.x * b.x + a.y * b.y + a.z * b.z;
const DEG = 180 / Math.PI;

/* ---- The load and its straps ---- */
// Measured from the point the load balances on, in meters: x to its right, z towards its far end. `balance` is how high that
// point is, `body` the box around the load, and `parts` the places that take a strap on each side: name, z, and height.
const shape = (ends, balance, body, half, parts, more) => ({
  ends, balance: { x: 0, y: balance, z: 0 }, body, parts: parts.map(p => p[0]), points: parts.flatMap(([part, z, y]) => [-1, 1].map(s => ({ part, side: s < 0 ? 'left' : 'right', x: s * half, y, z }))), hooks: 1, ...more,
});
export const SHAPES = {
  // The head is solid stone and the body is hollow, so it balances close behind the head.
  idol: shape(['head', 'tail'], 0.75, { half: 0.5, head: -1.15, tail: 2.1, high: 1.5 }, 0.5, [['neck', -0.3, 0.95], ['belly', 0.85, 0.95], ['hips', 1.75, 0.95]]),
  // The loads of the rigging yard.
  bench: shape(['red end', 'blue end'], 0.65, { half: 0.7, head: -1.2, tail: 1.2, high: 1.2 }, 0.7, [['red end', -1, 1], ['blue end', 1, 1]], { chalk: 1.22 }),
  engine: shape(['flywheel', 'radiator'], 0.7, { half: 0.6, head: -0.95, tail: 2.45, high: 1.45 }, 0.6, [['flywheel', -0.6, 0.9], ['radiator', 2.1, 0.9]], { chalk: 1.47 }),
  windows: shape(['red end', 'blue end'], 0.8, { half: 0.5, head: -2.1, tail: 2.1, high: 1.6 }, 0.5, [['red end', -1.9, 1.3], ['blue end', 1.9, 1.3]], { chalk: 1.62 }),
  // It takes a hook near each end. The winch makes one end heavy, and the straps clip on higher there.
  // Two hooks on a load that balances in its middle, to learn them on.
  girder: shape(['red end', 'blue end'], 0.45, { half: 0.4, head: -3, tail: 3, high: 0.9 }, 0.4, [['red end', -2.6, 0.8], ['red joint', -1.2, 0.8], ['blue joint', 1.2, 0.8], ['blue end', 2.6, 0.8]], { hooks: 2, chalk: 0.86 }),
  // The bonus load: three places, and nobody says where it balances.
  pump: shape(['motor', 'hose reel'], 0.6, { half: 0.55, head: -0.95, tail: 2.25, high: 1.3 }, 0.55, [['motor', -0.5, 0.9], ['tank', 0.9, 0.9], ['hose reel', 1.9, 0.9]], { chalk: 1.32 }),
  beam: shape(['winch', 'thin end'], 0.6, { half: 0.45, head: -3.6, tail: 6.4, high: 1.6 }, 0.45, [['winch', -3.2, 1.5], ['first joint', -1.4, 0.7], ['middle', 0.8, 0.7], ['last joint', 3.4, 0.7], ['thin end', 5.8, 0.7]], { hooks: 2, chalk: 0.93 }),
};
export const shapeOf = c => SHAPES[c.kind] ?? SHAPES.idol;
export const { points: POINTS } = SHAPES.idol;
export const STRAPS = 4, NOTCH = 0.2, SHORTEST = 1.8, LONGEST = 3.2; // how many, and m
const FIRST = 2.4; // m, a strap as it comes out of the bag
/** The two cranes of the yard, as they are painted. The first takes the place nearer the first end of a load. */
export const CRANE_NAMES = ['red', 'blue'];
/** Which crane pulls on the straps at place `k` of a load with two hooks. Cranes cannot cross, so with two places it follows their order. */
export function craneOf(c, k) {
  const o = shapeOf(c), used = usedParts(c);
  return used.length > 1 ? Math.min(1, used.indexOf(k)) : o.points[2 * k].z < (o.body.head + o.body.tail) / 2 ? 0 : 1;
}
const cornersOf = ({ body: b }) => (b.corners ??= [-1, 1].flatMap(s => [b.head, b.tail].flatMap(z => [0, b.high].map(y => ({ x: s * b.half, y, z })))));
const UP = { x: 0, y: 1, z: 0 };

export const strapsOn = c => c.straps.filter(Boolean).length;
/**
 * Where the ring that joins the straps ends up, seen from the load. A hanging load sinks as far below the ring
 * as its straps allow, so this is the point furthest from the balance point that every strap still reaches.
 */
export function ringOf(straps, { points, balance: BALANCE } = SHAPES.idol) {
  const on = points.map((p, i) => ({ p, long: straps[i] })).filter(o => o.long);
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
/** The ring of a hook that has only the straps of one place, `k`: it swings freely towards the ends. */
function ringAt(straps, { points }, k) {
  const [a, b] = [straps[2 * k], straps[2 * k + 1]], p = points[2 * k], half = Math.abs(p.x);
  if (!a || !b) return { x: a ? -half : half, y: p.y + (a || b), z: p.z };
  const x = clamp((a * a - b * b) / (4 * half), -half, half);
  return { x, y: p.y + Math.sqrt(Math.max(0.01, a * a - (x + half) ** 2)), z: p.z };
}
/** The places that have a strap, from the front. */
export const usedParts = c => shapeOf(c).parts.map((_, k) => k).filter(k => c.straps[2 * k] || c.straps[2 * k + 1]);
/** Works out how the load will hang. Call it whenever a strap changes. */
export function tie(c) {
  const o = shapeOf(c), { points, balance: B } = o, used = usedParts(c); c.sling = null;
  if (!used.length) { c.tall = o.body.high; return; }
  let rings, up, shares = [1], tips = false;
  if (o.hooks > 1 && used.length > 1) {
    // Two hooks at the same height: the load turns until the balance point is right below the line between them.
    const [a, b] = (rings = [ringAt(c.straps, o, used[0]), ringAt(c.straps, o, used.at(-1))]), d = { x: b.x - a.x, y: b.y - a.y, z: b.z - a.z };
    const t = ((B.x - a.x) * d.x + (B.y - a.y) * d.y + (B.z - a.z) * d.z) / dot(d, d), p = { x: a.x + d.x * t, y: a.y + d.y * t, z: a.z + d.z * t }, n = Math.hypot(p.x - B.x, p.y - B.y, p.z - B.z);
    up = { x: (p.x - B.x) / n, y: (p.y - B.y) / n, z: (p.z - B.z) / n }; shares = [1 - t, t]; tips = t < 0.03 || t > 0.97;
  } else {
    const r = ringOf(c.straps, o), d = Math.hypot(r.x - B.x, r.y - B.y, r.z - B.z); rings = [r]; up = { x: (r.x - B.x) / d, y: (r.y - B.y) / d, z: (r.z - B.z) / d };
  }
  // How steeply each tight strap pulls, and how hard, as a share of the weight. A flat one squeezes the load.
  const ringFor = i => (rings.length < 2 ? rings[0] : i >> 1 === used[0] ? rings[0] : i >> 1 === used.at(-1) ? rings[1] : null);
  const taut = points.map((p, i) => { const long = c.straps[i], r = long && ringFor(i); if (!r) return null; const pull = { x: r.x - p.x, y: r.y - p.y, z: r.z - p.z }; return Math.hypot(pull.x, pull.y, pull.z) > long - 0.05 ? { angle: Math.asin(clamp(dot(pull, up) / long, -1, 1)) * DEG, hook: rings.indexOf(r) } : null; });
  const many = rings.map((_, k) => taut.filter(q => q?.hook === k).length), pulls = taut.filter(Boolean).map(q => shares[q.hook] / many[q.hook] / Math.max(0.1, Math.sin(q.angle / DEG)));
  c.sling = { ring: rings[0], rings, shares, tips, up, tilt: Math.acos(clamp(up.y, -1, 1)) * DEG, steep: Math.min(...taut.filter(Boolean).map(q => q.angle), 90), pull: Math.max(...pulls, 0), taut: taut.map(Boolean) };
  c.tall = dot(rings[0], c.lean) - lowest(c.lean, o);
}
const lowest = (up, o) => Math.min(...cornersOf(o).map(p => dot(p, up)));
/** Turns a direction of the load upright: the shortest turn that takes `up` straight up. */
function level(v, up) {
  // Rodrigues, about the axis up x Y = (-up.z, 0, up.x).
  const k = 1 / (1 + Math.max(-0.99, up.y)), ax = -up.z, az = up.x, d = ax * v.x + az * v.z;
  return { x: v.x * up.y - az * v.y + ax * d * k, y: v.y * up.y + az * v.x - ax * v.z, z: v.z * up.y + ax * v.y + az * d * k };
}
/** A point on the load, in the world. The balance point always stays above the load's own x and z. */
export function onLoad(c, p) {
  const o = shapeOf(c), BALANCE = o.balance, v = level({ x: p.x - BALANCE.x, y: p.y, z: p.z - BALANCE.z }, c.lean), b = level({ x: 0, y: BALANCE.y, z: 0 }, c.lean), s = Math.sin(c.yaw), k = Math.cos(c.yaw);
  const x = v.x - b.x, z = v.z - b.z;
  return { x: c.x + x * k + z * s, y: c.y + v.y - lowest(c.lean, o), z: c.z - x * s + z * k };
}
/** Which way it hangs, in words. */
export function hangs(c) {
  const { up, tilt } = c.sling, n = Math.round(tilt), [front, back] = shapeOf(c).ends;
  return n < 1 ? 'level' : Math.abs(up.z) >= Math.abs(up.x) ? `${n}° ${up.z > 0 ? front : back} down` : `${n}° down on its ${up.x > 0 ? 'left' : 'right'} side`;
}
/** What to change so that it hangs better. */
export function advice(c) {
  const { up } = c.sling, [front] = shapeOf(c).ends;
  if (strapsOn(c) < 3) return 'It needs more straps.';
  if (Math.abs(up.x) > Math.abs(up.z)) return 'Make the straps on both sides equally long.';
  return up.z > 0 ? `The ring has to be nearer the ${front}: shorten the straps there, or lengthen the ones behind.` : `The ring is too close to the ${front}: lengthen the straps there, or shorten the ones behind.`;
}
const LENGTHS = Array.from({ length: Math.round((LONGEST - SHORTEST) / NOTCH) + 1 }, (_, i) => Math.round((SHORTEST + i * NOTCH) * 10) / 10);
const tiltOf = (kind, straps) => { const c = { kind, straps, lean: UP }; tie(c); return c.sling?.tilt ?? 90; };
/** The one change to a pair of straps that levels it best, in words. Worked out once for each way it is rigged. */
export function nextStep(c) {
  const key = c.straps.join(); if (c.step?.key === key) return c.step.text;
  const PARTS = shapeOf(c).parts, on = usedParts(c), odd = on.find(k => c.straps[2 * k] !== c.straps[2 * k + 1]);
  let text = '';
  if (odd !== undefined) text = c.straps[2 * odd] && c.straps[2 * odd + 1] ? `Make both straps on the ${PARTS[odd]} equally long.` : `Use a strap on each side of the ${PARTS[odd]}.`;
  else if (on.length < 2) text = `Put two straps on the ${PARTS[0]} and two on the ${PARTS.at(-1)}.`;
  else if ((c.kind === 'beam' || c.kind === 'idol') && !on.includes(0)) text = `The balance point is close to the ${PARTS[0]}, so two straps have to go there.`;
  else {
    let best = { tilt: Infinity };
    for (const k of on) for (const long of LENGTHS) { const s = [...c.straps]; s[2 * k] = s[2 * k + 1] = long; const tilt = tiltOf(c.kind, s); if (tilt < best.tilt - 0.01) best = { tilt, k, long }; }
    text = `Try ${best.long.toFixed(1)} m on both sides of the ${PARTS[best.k]}.`;
  }
  c.step = { key, text }; return text;
}
/** Takes every strap off, for a load that fell out of them or starts over. */
export function strip(c) { c.straps = shapeOf(c).points.map(() => 0); c.lean = { ...UP }; c.slip = 0; tie(c); }

/* ---- By hand ---- */
const REACH = 1.5; // m from a strap point
/** The load with straps that the pilot works on: the one the yard has in hand, or the only one there is. */
export const load = g => (g.current?.kind === 'yard' ? g.field.c : g.cargo.find(c => c.straps));
/** Parked, or standing, beside a load that still has to be rigged by hand. */
export const besideRig = g => { if (inYard(g)) return true; const c = g.current?.kind === 'rigging' && load(g); return !!c && !c.delivered && !c.lost && c.onGround !== false && far(g.heli, c) < 30 && far(c, g.current.drop) > g.current.drop.r; };
const rigNow = g => canGetOut(g) && besideRig(g);

const reachable = g => {
  const w = g.walk, c = load(g); if (!c || c.lost || c.delivered || c.held) return null;
  if (w.at >= 0 && w.at < c.straps.length) return { i: w.at, d: 0 };
  let best = null; shapeOf(c).points.forEach((p, i) => { const d = far(onLoad(c, p), w); if (d < REACH && d < (best?.d ?? 9)) best = { i, d }; });
  return best;
};
/** The strap point the pilot could work on right now, or -1. */
export const atPoint = g => (g.walk && !g.walk.hook ? reachable(g)?.i ?? -1 : -1);
export const pointName = (c, i) => { const p = shapeOf(c).points[i]; return `${p.part}, ${p.side}`; };
/** How long the strap at hand is, or 0. */
export const strapAtHand = g => { const i = atPoint(g); return i < 0 ? 0 : load(g).straps[i]; };

/** What the straps at hand offer the pilot, if any are: d is how close, 0 to 1. */
export function strapWork(g) {
  const w = g.walk, p = reachable(g), c = load(g); if (!p) return null;
  if (w.hook) return strapsOn(c) ? { label: 'Clip the line on', ready: true, act: hookOn } : { label: 'Clip straps on first', act: g => g.emit('miss', 'There is nothing to hook on to yet. Put the hook down and clip the straps on first.') };
  return { d: p.d / REACH, ...(c.straps[p.i] ? { label: 'Take strap off', act: g => clip(g, p.i) } : taken(c, p.i) ? { label: 'Both cranes are taken', act: g => g.emit('miss', 'Each crane has its place already, and a third one would hang slack. Take the straps off one of the two places first.') } : strapsOn(c) < STRAPS ? { label: 'Clip a strap on', ready: true, act: g => clip(g, p.i) } : { label: 'No straps left', act: g => g.emit('miss', 'All four straps are in use. Take one off first.') }) };
}
/** A place that neither crane could serve. */
const taken = (c, i) => shapeOf(c).hooks > 1 && usedParts(c).length > 1 && !usedParts(c).includes(i >> 1);
function clip(g, i) {
  const c = load(g), twin = i ^ 1, fresh = !usedParts(c).includes(i >> 1);
  if (c.straps[i]) c.straps[i] = 0;
  else c.straps[i] = c.straps[twin] || FIRST; // the same length as its partner across, to save some steps
  tie(c);
  const crane = c.straps[i] && fresh && shapeOf(c).hooks > 1 ? `The ${CRANE_NAMES[craneOf(c, i >> 1)]} crane takes the straps at the ${shapeOf(c).parts[i >> 1]}.` : '';
  g.emit(c.straps[i] ? 'attach' : 'release', crane);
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
    if (c.sling) c.tall = dot(c.sling.ring, l) - lowest(l, shapeOf(c));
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
    if (i >= 0) return { name: `Strap, ${pointName(c, i)}`, text: c.straps[i] ? `${c.straps[i].toFixed(1)} m` : 'None', extra: would ?? ['Straps on', `${strapsOn(c)} of ${STRAPS}`] };
    if (g.walk) return { name: 'Straps on', text: `${strapsOn(c)} of ${STRAPS}`, ...(would && { extra: would }) };
    if (!lift(g, c)) return null;
    return { name: 'Hangs', text: c.sling.tilt < 1 ? 'Level' : `${Math.round(c.sling.tilt)}° off`, bad: c.sling.tilt > LEVEL.silver, extra: ['Straps hold', `${Math.round(100 * (1 - c.slip))}%`] };
  },
};
