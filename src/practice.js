// The practice area: drills to fly again and again, and a coach who watches the controls and says what to do better.
// A drill runs in a game of its own, so the flight it interrupts waits exactly as it was. Works on a Game; no rendering here.
import { TUNE as T } from './tuning.js';
import { newHeli, massOf, powerNeeded } from './flight.js';
import { specOf } from './aircraft.js';
import { LOADS } from './jobs.js';
import { BASE, groundHeight } from './terrain.js';
import { floorAt } from './maps.js';
import { useWorld } from './world.js';
import { rigLine } from './missions.js';
import { fly, towards } from './student.js';
import { COURSE, COURSE_RULES } from './license.js';

const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), { abs, hypot, max, min, round, sin, cos } = Math;
const off = (a, b) => Math.atan2(sin(a - b), cos(a - b)); // the short way round, in radians
const DEG = 180 / Math.PI, far = (a, b) => hypot(a.x - b.x, a.z - b.z), pace = h => hypot(h.vx, h.vz);
const m = v => `${v.toFixed(1)} m`, size = v => `${+v.toFixed(1)} m`, whole = v => `${round(v)} m`, kmh = v => `${round(v * 3.6)} km/h`;
/** A place or a speed as the pilot sees it: how much of it is ahead and how much to the right. */
export const fromNose = (h, x, z) => ({ ahead: -x * sin(h.yaw) - z * cos(h.yaw), right: x * cos(h.yaw) - z * sin(h.yaw) });
const toward = (h, p) => fromNose(h, p.x - h.x, p.z - h.z);
/** “2.1 m ahead and 1.4 m left”. What is hardly off at all is left out. */
function where(o, least = 0.4) {
  const a = abs(o.ahead) > least && `${m(abs(o.ahead))} ${o.ahead > 0 ? 'ahead' : 'behind'}`, r = abs(o.right) > least && `${m(abs(o.right))} ${o.right > 0 ? 'right' : 'left'}`;
  return [a, r].filter(Boolean).join(' and ') || 'right below';
}
/** The same for two small readouts, which hold one distance each. */
const split = o => { const [a, r] = [[o.ahead, 'ahead', 'behind'], [o.right, 'right', 'left']].map(([v, to, back]) => `${m(abs(v))}${abs(v) < 0.05 ? '' : ' ' + (v > 0 ? to : back)}`); return { text: a, extra: ['To the side', r] }; };
const SIDES = o => (abs(o.ahead) > abs(o.right) ? (o.ahead > 0 ? ['forward', 'back'] : ['backwards', 'forward']) : o.right > 0 ? ['right', 'left'] : ['left', 'right']);

/* ---- What the controls say ----
 * The coach keeps ten notes a second: where the helicopter was, how it moved, and where the controls were.
 */
const EVERY = 0.1, RECENT = 99; // s, and how many notes back the coach looks when asked in the middle of a try
/** How often a control went one way and then back, by at least `least`, and how far on average. */
export function swings(list, least) {
  let low = list[0], high = list[0], way = 0, n = 0, sum = 0;
  for (const v of list) {
    if (way >= 0) { if (v > high) high = v; else if (high - v > least) { if (way) { n++; sum += high - low; } way = -1; low = v; } }
    if (way <= 0) { if (v < low) low = v; else if (v - low > least) { if (way) { n++; sum += high - low; } way = 1; high = v; } }
  }
  return { n, size: n ? sum / n : 0 };
}
const mean = list => list.reduce((a, b) => a + b, 0) / Math.max(1, list.length);
const most = (list, key) => max(0, ...list.map(key));
function note(g, f, at) {
  const h = g.heli, c = f.in, v = fromNose(h, h.vx, h.vz), to = toward(h, at), b = g.carry ?? g.hook;
  const l = { t: f.t, fwd: c.fwd, right: c.right, yaw: c.yaw, lever: c.lever, x: h.x, z: h.z, y: h.y, high: h.y - groundHeight(at.x, at.z), ahead: to.ahead, side: to.right, va: v.ahead, vr: v.right, vy: h.vy, nose: h.yaw, up: h.pitch * DEG, d: far(h, at), v: pace(h), vrs: h.vrs, hook: far(b, at), hang: swing(g), taut: !!g.lineTaut && !!g.carry };
  f.log.push(l); f.recent = [...(f.recent ?? []).slice(-RECENT), l];
}
/** What is worth saying about the stick: too busy, or held against something that a trim would hold. `rests` is false for a stick that stays by itself (`g.stickStays`). */
function stickTips(log, tips, rests = false) {
  const secs = max(1, log.length * EVERY), a = swings(log.map(l => l.fwd), 0.22), b = swings(log.map(l => l.right), 0.22), busy = a.n + b.n, size = (a.n * a.size + b.n * b.size) / max(1, busy);
  if (busy / secs > 0.45) tips.push([15 + 25 * min(2, busy / secs) + 20 * size, `You moved the stick back and forth ${busy} times, by ${round(size * 50)}% of its travel. Each push goes on working for a moment after you make it. Push a little, take half of it back at once, and wait to see what it did.`]);
  const fwd = mean(log.map(l => l.fwd)), right = mean(log.map(l => l.right)), held = hypot(fwd, right);
  if (rests && held > 0.13 && held < 0.6) tips.push([12 + 50 * held, `You had to hold the stick ${abs(fwd) > abs(right) ? (fwd > 0 ? 'forward' : 'back') : right > 0 ? 'right' : 'left'} all the time, about ${round(held * 100)}%. Hold that lean and set the trim. Then your hand rests in the middle and small corrections get easier.`]);
  return busy / secs;
}

/* ---- The drills ----
 * `levels` is how each one gets harder. `set` puts everything in its place, `step` says when a try is over, `review` turns the
 * notes into points lost and things to say, the heaviest first. `live` is what the coach says while you fly, and `want` is how
 * the coach flies it: a speed over the ground, a climb and a heading for the steady hands in student.js.
 */
export const PAD = { x: BASE.x, z: BASE.z }, SPOT = { x: BASE.x, z: BASE.z - 30 };
const HOVER = { high: 5, time: 20, shown: 10 }; // m, s, and s when the coach shows how to get back into one
/** What the pilot lines up in a hover, m ahead: a ball in front of a board. */
export const BOARD = { ball: 16, far: 30, high: HOVER.high }, DOTS = HOVER.time / EVERY + 5;
const STOP = { high: 10, tall: 4, hold: 2, brake: 0.85 }; // m, m either way, s, m/s² that is easy to hold
const MIRROR = { top: 1.2, over: 2.5, hold: 3 };
const LIFT = { clear: 1.5, time: 4, calm: 6 }; // m off the ground, s, degrees
/** The speed that still leaves room to stop gently, this far from the mark. */
export const easySpeed = d => Math.sqrt(2 * STOP.brake * max(0, d - 4)) + min(1.2, d * 0.15);
/** The same for a level of the drill, which never asks for more than the speed it starts with. */
export const rightSpeed = (level, d) => min(level.speed, easySpeed(d));
/** The angle of the sling line from straight down, in degrees. */
const swing = g => { const b = g.carry ?? g.hook; return Math.atan2(far(g.heli, b), max(1, g.heli.y + 0.3 - b.y - (g.carry?.tall ?? 0))) * DEG; };
/** How much of the sling line is still loose, for the readouts. */
export const lineText = g => (g.lineLeft > 0.05 ? `${m(g.lineLeft)} loose` : 'tight');
const floor = p => groundHeight(p.x, p.z);
const heightTo = (h, y, down = 1.5, up = 1.5) => clamp((y - h.y) * 0.5, -down, up);

const hover = {
  name: 'Hold a hover', rig: 'none',
  about: 'Stay over the ring at 5 m for 20 seconds. From the pilot’s seat, keep the yellow ball in the middle of the board ahead. If it moves off, follow it.',
  levels: [{ r: 6 }, { r: 4.5 }, { r: 3.2 }, { r: 2.2 }], tell: l => `a ring ${size(l.r * 2)} wide`,
  from: () => ({ ...SPOT, up: HOVER.high, yaw: 0 }), at: () => SPOT,
  step(g, f) { f.begun ||= far(g.heli, SPOT) < f.level.r && pace(g.heli) < 2.5; if (!f.begun) { f.t = 0; f.log = []; } return f.t >= (f.help ? HOVER.shown : HOVER.time); },
  review(g, f) {
    const { log, level } = f, tips = [], well = [], r = level.r, secs = log.length * EVERY;
    const inside = log.filter(l => l.d < r).length / max(1, log.length), d = mean(log.map(l => l.d)), high = log.map(l => l.high - HOVER.high), miss = mean(high.map(abs)), ahead = mean(log.map(l => -l.ahead)), side = mean(log.map(l => -l.side)), quick = most(log, l => l.v), nose = most(log, l => abs(off(l.nose, log[0].nose))) * DEG;
    const lost = 60 * (1 - inside) + 25 * clamp(d / r - 0.35, 0, 1) + 14 * max(0, miss - 0.6) + 0.5 * max(0, nose - 10) + 6 * max(0, mean(log.map(l => l.v)) - 0.6);
    const busy = stickTips(log, tips, !g.stickStays);
    if (quick > 2.2 && busy < 0.45) tips.push([14 * quick, `You let the drift grow to ${kmh(quick)} before you answered. Look far ahead, not at the ring. When something far off starts to slide, lean against it at once, and only a little.`]);
    if (hypot(ahead, side) > 0.45 * r) tips.push([20 + 20 * hypot(ahead, side) / r, `On average you were ${where({ ahead, right: side })} of the middle. Stop the drift first. Then give one tiny push back towards the middle, and stop again.`.replace('right below', 'a little off')]);
    const lever = swings(log.map(l => l.lever), 0.06), err = mean(high);
    if (lever.n / secs > 0.3) tips.push([20 + 20 * lever.n / secs, `The collective went up and down ${lever.n} times. Height answers a second or two late, so move it by a finger’s width and leave it there.`]);
    else if (miss > 1) tips.push([14 * miss, abs(err) > 0.8 ? `You were about ${m(abs(err))} too ${err > 0 ? 'high' : 'low'}. From the pilot’s seat the ball is then ${err > 0 ? 'below' : 'above'} the middle of the board. ${err > 0 ? 'Lower' : 'Raise'} the collective a touch as soon as you see that.` : `Your height went up and down by ${m(miss)}. Every lean costs a little lift, so add a touch of collective with each bigger correction.`]);
    if (nose > 14) tips.push([nose, `The nose swung ${round(nose)}°. Then every lean sends you somewhere new. Hold the nose still with the pedals first, and the drift gets easier to read.`]);
    if (miss < 0.7) well.push(`height within ${m(max(0.1, miss))}`); if (nose < 8) well.push('the nose stayed still'); if (busy < 0.25) well.push('a quiet hand on the stick');
    return { lost, tips, well, text: `Inside the ring ${round(inside * 100)}% of the time` };
  },
  sofar: (g, f) => hover.review(g, { ...f, log: f.recent ?? [] }),
  how: ['Look far ahead, at the board and the hills, not down at the ring. Far away you see a drift sooner.', 'When something far off starts to slide, lean against it at once, and only a little.', 'Take half of that lean back right away. A push goes on working for a moment after you make it.', 'Wait a second and see what it did. Then the next small push.', 'Height: move the collective by a finger’s width and leave it there. The answer comes a second or two later.', 'Keep the nose still with the pedals. More collective turns it to the right, so add a little left pedal. With the tail rotor assist on, that is done for you.', 'If you have to hold the stick off the middle all the time, hold that lean and set the trim.'],
  signs: ['Ball below the middle of the board: you are too high. Above it: too low.', 'Ball off to one side: move that way.', 'You sway from side to side: you push too long. Smaller moves, and wait after each.'],
  live(g, f) {
    const h = g.heli, o = toward(h, SPOT), v = fromNose(h, h.vx, h.vz), fast = pace(h), up = h.y - floor(SPOT) - HOVER.high, c = f.in, against = -(c.fwd * v.ahead + c.right * v.right) / max(0.1, fast);
    if (h.grounded) return 'Raise the collective slowly and lift off to 5 m.';
    if (fast > 1 && against > 0.12 && f.was > fast + 0.15) return 'It is slowing down. Take the lean out now, before it stops.';
    if (fast > 1.1) { const [to, lean] = SIDES(v); return `Drifting ${to}. Lean ${lean} a little, then let go again.`; }
    if (abs(up) > 1.3) return up > 0 ? 'Too high. Lower the collective by a finger’s width, and wait.' : 'Too low. Raise the collective by a finger’s width, and wait.';
    if (f.busy > 4) return 'Your hand is busy. Smaller moves, and wait a second after each one.';
    if (hypot(o.ahead, o.right) > f.level.r * 0.6) return `The middle is ${where(o)}. One tiny push that way, then stop it.`;
    return 'Good. Look far ahead, and keep a soft hand.';
  },
  gauge: (g, f) => ({ name: 'Off center', text: m(far(g.heli, SPOT)), bad: far(g.heli, SPOT) > f.level.r, extra: ['Time', `${min(HOVER.time, Math.floor(f.t))} of ${HOVER.time} s`] }),
  target: () => ({ ...SPOT, y: floor(SPOT) + HOVER.high, label: 'Hover here at 5 m' }), zone: f => ({ ...SPOT, r: f.level.r }),
  want: g => ({ ...towards(g.heli, SPOT, 2), climb: heightTo(g.heli, floor(SPOT) + HOVER.high), yaw: 0 }),
};

const stop = {
  name: 'Slow down to a hover', rig: 'none', fresh: true,
  about: 'You come in fast and have to stop over the pad at 10 m. Signs along the way say how fast you should be when you pass them.',
  levels: [{ speed: 50 / 3.6, r: 9, from: 220 }, { speed: 70 / 3.6, r: 7.5, from: 300 }, { speed: 90 / 3.6, r: 6, from: 370 }, { speed: 110 / 3.6, r: 5, from: 400 }], tell: l => `in at ${kmh(l.speed)}, a ring ${size(l.r * 2)} wide`,
  from: l => ({ x: PAD.x, z: PAD.z - l.from, y: BASE.y + 28, yaw: Math.PI, speed: l.speed }), at: () => PAD,
  step(g, f, dt) {
    const h = g.heli; f.ok = far(h, PAD) < f.level.r && abs(h.y - BASE.y - STOP.high) < STOP.tall && pace(h) < 1.5 && !h.grounded;
    f.held = f.ok ? (f.held ?? 0) + dt : 0; return f.held > STOP.hold || f.t > 120;
  },
  review(g, f) {
    const { log, level } = f, tips = [], well = [], way = l => PAD.z - l.z; // m still to go along the approach
    const past = most(log, l => -way(l)), steep = most(log, l => l.up), back = most(log, l => (l.t > 3 ? -l.va : 0)), vrs = most(log, l => l.vrs);
    const hot = log.filter(l => way(l) > 15).map(l => ({ ...l, over: l.v - rightSpeed(level, way(l)) })).sort((a, b) => b.over - a.over)[0];
    let low = Infinity, rise = 0; for (const l of log) if (way(l) < level.from - 20) { rise = max(rise, l.high - low); low = min(low, l.high); } // climbed again after coming down
    const sank = max(0, STOP.high - STOP.tall - min(...log.map(l => l.high))), slow = log.find(l => l.v < 3.2), creep = slow ? max(0, way(slow) - level.r) : 0, par = level.from / level.speed + 20, late = max(0, f.t - par);
    const lost = 2.2 * max(0, past - level.r / 2) + 2 * max(0, rise - 3) + 5 * sank + 1.2 * late + 1.5 * max(0, steep - 15) + 40 * vrs + (f.t > 120 ? 30 : 0);
    if (hot?.over > 3.5) tips.push([12 * hot.over, `You were still doing ${kmh(hot.v)} with ${whole(way(hot))} to go, where ${kmh(rightSpeed(level, way(hot)))} leaves room to stop. Bring the nose up a little, much earlier, and keep it there.`]);
    if (past > level.r) tips.push([20 + 1.5 * past, `You slid ${whole(past)} past the middle. Level the nose while you still move at walking pace. The last bit of speed needs one short push back, and nothing more.`]);
    if (rise > 4) tips.push([10 + 5 * rise, `You climbed ${whole(rise)} while slowing down. With the nose up the rotor pulls you up too. Lower the collective at the same time as the nose comes up.`]);
    if (sank > 0.5) tips.push([30 + 10 * sank, `You sank to ${whole(STOP.high - STOP.tall - sank)}. Below about 35 km/h the extra lift from speed is gone. Raise the collective as you get that slow, before it sinks.`]);
    if (vrs > 0.15) tips.push([90, 'You sank into your own downwash. Be at the right height before you get slow, and never come down steeply without speed.']);
    if (steep > 17) tips.push([2.5 * steep, `The nose went up to ${round(steep)}°. Half of that is enough when you start earlier, and you keep the pad in sight.`]);
    if (back > 1.3) tips.push([16 * back, `You held the nose up until you flew backwards at ${kmh(back)}. Take the lean out just before it stops.`]);
    if (creep > 35) tips.push([10 + 0.5 * creep, `You were nearly standing still with ${whole(creep)} to go. Let the speed shrink with the distance, so that both run out together.`]);
    stickTips(log.filter(l => l.d < 40), tips);
    if (past < level.r * 0.6) well.push('no sliding past'); if (rise < 2.5) well.push('no climbing while you slowed'); if (!(hot?.over > 2)) well.push('you began to slow in time');
    return { lost, tips, well, text: `Stopped after ${round(f.t)} s` };
  },
  how: ['Start early. Ease the stick back a little and keep the nose there. A small lean for a long time beats a big one late.', 'Lower the collective at the same time. With the nose up the rotor lifts you as well as slowing you, so you would climb.', 'Come down as you slow, and be near hover height before you are slow. Sinking steeply without speed puts you into your own downwash.', 'Below about 35 km/h, raise the collective. The extra lift from speed fades, and you sink unless the power is there first.', 'More collective turns the nose to the right, so add left pedal with it. With the tail rotor assist on, that is done for you.', 'Level the nose at walking pace, before you stand still. Held up any longer, it makes you fly backward.', 'Then hover: look far ahead, with small pushes only.'],
  signs: ['“Right speed here” is the fastest speed that still leaves room to stop gently. The signs along the way say the same.', 'You climb while slowing down: the collective is too high for that nose.', 'You sink at the end: the collective came up too late.', 'You slide past the pad: the nose came up too late. Begin sooner, not harder.'],
  live(g, f) {
    const h = g.heli, d = PAD.z - h.z, v = pace(h), easy = rightSpeed(f.level, d), up = h.y - BASE.y - STOP.high;
    if (f.ok) return 'There. Hold it a moment.';
    if (h.vrs > 0.1) return 'Sinking into your own downwash. Nose forward, and fly out of it.';
    if (d > 15) {
      if (v < 13 && h.vy < -1.6 && up < 14) return 'The extra lift from speed is going. Raise the collective now.';
      if (h.pitch > 0.06 && h.vy > 1.2) return 'You are climbing. Nose up needs less collective: lower it a little.';
      if (v > easy + 2.5) return `Too fast for ${whole(d)} to go. Nose up a little and keep it there.`;
      if (v < easy - 5 && d > 40) return `You can keep more speed for now. ${kmh(easy)} is right here.`;
      if (up > 4 + d * 0.13) return 'Good speed. Come down a little as you go, to 10 m.';
      return v < 8 ? 'Good. Let speed and distance run out together.' : 'Good speed. Keep the nose where it is.';
    }
    if (v > 1.5) { const o = fromNose(h, h.vx, h.vz), [to, lean] = SIDES(o); return d < -f.level.r ? `Past it. Lean ${lean} until it stops, then come back slowly.` : f.was > v + 0.15 ? 'Nearly stopped. Level out before it stands still.' : `Still moving ${to}. Lean ${lean} a little, then let go.`; }
    if (abs(up) > STOP.tall - 1) return up > 0 ? 'Right place, too high. Lower the collective gently.' : 'Too low. Raise the collective.';
    return `The pad is ${where(toward(h, PAD))}. Move over at walking pace.`;
  },
  gauge(g, f) { const d = PAD.z - g.heli.z, v = pace(g.heli), easy = rightSpeed(f.level, d); return { name: 'Right speed here', text: kmh(easy), bad: v > easy + 2.5, extra: ['To go', whole(max(0, far(g.heli, PAD)))] }; },
  target: () => ({ ...PAD, y: BASE.y + STOP.high, label: 'Stop here at 10 m' }), zone: f => ({ ...PAD, r: f.level.r }),
  want(g) {
    const h = g.heli, d = far(h, PAD), v = min(g.field.level.speed, easySpeed(d) * 0.9), dx = PAD.x - h.x, dz = PAD.z - h.z;
    return { ...(d > 12 ? { vx: dx / d * v, vz: dz / d * v } : towards(h, PAD, 2.5)), climb: heightTo(h, BASE.y + STOP.high + clamp((d - 20) * 0.1, 0, 18), 2.5), yaw: Math.PI };
  },
};

/** Somewhere for the next crate, a short way from the last one and never far from the middle. */
function nextPlace(from, level) {
  for (let i = 0; i < 60; i++) { const a = Math.random() * 6.283, r = level.apart * (0.85 + 0.3 * Math.random()), p = { x: from.x + sin(a) * r, z: from.z + cos(a) * r }; if (far(p, SPOT) < 15) return p; }
  return { ...SPOT };
}
const crate = (p, mass) => ({ kind: 'crate', name: 'training weight', mass, ...LOADS.normal, home: { ...p }, ...p, y: floor(p), vx: 0, vy: 0, vz: 0, yaw: 0, yawV: 0, tall: MIRROR.top, delivered: false, health: 100, lost: 0, onGround: true });
/** How high a helicopter hovers with the hook this far above the top of the crate. */
const closer = (h, p, top) => { const d = far(h, p) || 1, v = min(top, d * 0.16 + min(0.2, d * 0.4)); return { vx: (p.x - h.x) / d * v, vz: (p.z - h.z) / d * v }; };
const hookAt = (g, c, over) => c.y + MIRROR.top + rigLine(g) + over - 0.3;
const mirror = {
  name: 'Line up with the mirror', rig: 'hook',
  about: 'Bring the empty hook over a crate and hold it there, by looking in the mirror. Then the next crate. From the second level on, no numbers tell you where it is.',
  levels: [{ r: 1.8, apart: 7, tell: true }, { r: 1.5, apart: 9 }, { r: 1.2, apart: 11 }, { r: 1, apart: 12 }], tell: l => `hook within ${size(l.r)}${l.tell ? ', with numbers' : ', by the mirror alone'}`,
  from: () => ({ ...SPOT, up: T.lineLength + MIRROR.top + 1, yaw: 0 }), at: f => f.place,
  set(g, f) { f.place = nextPlace(f.place ?? SPOT, f.level); g.cargo = [crate(f.place, 200)]; Object.assign(f, { held: 0, passes: 0, over: false }); },
  step(g, f, dt) {
    const c = g.cargo[0], k = g.hook, d = far(k, c), over = k.y - c.y - MIRROR.top, near = d < f.level.r + 0.4;
    if (near && !f.over) f.over = true; else if (f.over && d > f.level.r + 1.3) { f.over = false; f.passes++; }
    f.ok = d < f.level.r && over > -0.1 && over < MIRROR.over && hypot(k.vx, k.vz) < 1.2; f.held = f.ok ? f.held + dt : max(0, f.held - dt); return f.held > MIRROR.hold;
  },
  review(g, f) {
    const { log } = f, tips = [], well = [], quick = log.filter(l => l.hook < 4), v = most(quick, l => l.v), high = mean(quick.map(l => l.high)) - T.lineLength - MIRROR.top, par = 16 + f.level.apart;
    // Flying away from the crate when it is not even close: the picture in the mirror was read the wrong way round.
    const out = log.filter(l => l.hook > 2.5 && l.t > 1), wrong = out.filter(l => (l.va * l.ahead + l.vr * l.side) / l.d < -0.4).length / max(1, out.length);
    const lost = max(0, f.t - par) + 9 * f.passes + 6 * max(0, v - 1.6);
    if (wrong > 0.25 && out.length > 20) tips.push([70, 'You flew away from the crate for a good while. In the mirror, down is ahead of you and up is behind you. Left and right are as you see them.']);
    if (f.passes) tips.push([18 + 12 * f.passes, `The hook crossed the crate ${f.passes === 1 ? 'once' : `${f.passes} times`} before it stayed. It hangs on a long line and follows you late. Stop a little short, wait until it hangs still, then do the last meter at walking pace.`]);
    if (v > 2) tips.push([12 * v, `You came over the crate at ${kmh(v)}. Anything faster than a slow walk makes the hook swing past it. Slow down earlier, and let the crate come to the hook.`]);
    if (high > MIRROR.over + 0.5) tips.push([10 + 4 * high, `The hook was about ${m(high)} above the crate. Come down until it is a meter over it. Then hook and crate are close together in the mirror, and you see at once which way it is off.`]);
    stickTips(log, tips); if (f.t > par + 8 && !tips.length) tips.push([10, 'Precise, but slow. Make one clear move towards the crate, and stop it above. Several tiny ones take longer.']);
    if (!f.passes) well.push('the hook stopped over the crate the first time'); if (v < 1.5) well.push('you came in slowly'); if (f.t < par) well.push(`only ${round(f.t)} s`);
    return { lost, tips, well, text: `Lined up after ${round(f.t)} s` };
  },
  how: ['Come near with your eyes outside: fly slowly toward the red light until the crate shows in the mirror.', 'Find two things in the mirror, the hook and the crate. You fly the hook, not the helicopter.', 'Down in the mirror is ahead of you and up is behind you. Left and right are as you see them.', 'Make one small move toward the crate, at walking pace, and take the lean out again. The hook follows late, on its long line.', 'Start to stop a few meters before it. Wait until the hook hangs still, then do the last meter.', 'Come down until the hook is about a meter above the crate. Close together, you see at once which way it is off.', 'Hold it there. Look ahead to keep the hover, and only glance at the mirror.'],
  signs: ['The crate moves away in the mirror: you read it the wrong way round. Down is ahead.', 'The hook swings past the crate: you came too fast. Wait, and let it settle before you move again.', 'The crate is not in the mirror: aim the mirror, or look outside again. In VR the blue knob on the panel turns it.'],
  live(g, f) {
    const h = g.heli, c = g.cargo[0], k = g.hook, o = fromNose(h, c.x - k.x, c.z - k.z), d = hypot(o.ahead, o.right), over = k.y - c.y - MIRROR.top, v = pace(h), hangs = swing(g);
    if (f.ok) return 'That is it. Hold it there.';
    if (over < 0.1) return 'The hook is lying down. Climb a little.';
    if (d < 4 && hangs > 9) return 'Wait. Let the hook hang still before you move again.';
    if (v > 1.2 + d * 0.16) return 'Too fast. Slow down now, or the hook swings past it.';
    if (over > MIRROR.over) return 'Come down until the hook is about a meter above the crate.';
    if (d > 6) return 'Fly slowly toward the red light until you see the crate in the mirror.';
    if (d > f.level.r) return f.level.tell ? `Crate: ${where(o)}. Find it in the mirror, and move that way at walking pace.` : 'Find the hook and the crate in the mirror. Down is ahead, up is behind, left and right as you see them.';
    return 'Above it. Stop here.';
  },
  gauge(g, f) { const h = g.heli, c = g.cargo[0], k = g.hook, over = k.y - c.y - MIRROR.top; return { name: 'Crate', text: 'see the mirror', bad: false, extra: ['Hook above it', m(max(0, over))], ...(f.level.tell && split(fromNose(h, c.x - k.x, c.z - k.z))) }; },
  target: f => ({ ...f.place, y: floor(f.place) + 2, label: 'Hook over this crate' }), zone: f => ({ ...f.place, r: f.level.r }),
  // The hook hangs a little to one side in the wind, so aim with the hook and not with yourself.
  want(g, f) { const h = g.heli, c = g.cargo[0], k = g.hook, e = (f.trail ??= { x: 0, z: 0 }); e.x += (h.x - k.x - e.x) * 0.004; e.z += (h.z - k.z - e.z) * 0.004; return { ...closer(h, { x: c.x + e.x, z: c.z + e.z }, 1.6), climb: heightTo(g.heli, hookAt(g, c, 1.1)), yaw: 0, most: 0.2 }; },
};

const lift = {
  name: 'Lift a load without a swing', rig: 'hook', fresh: true,
  about: 'The load is hooked up, but it lies off to one side and the line is loose. Get right above it first, then lift it straight up so that it hangs still.',
  levels: [{ off: 4, tell: true }, { off: 5.5 }, { off: 7 }, { off: 8 }], tell: l => `the load ${size(l.off)} off to the side${l.tell ? ', with numbers' : ', by the mirror alone'}`,
  from(l, f) { const a = (f.side = Math.random() * 6.283); return { x: SPOT.x + sin(a) * l.off, z: SPOT.z + cos(a) * l.off, up: MIRROR.top + T.lineLength * 0.74, yaw: 0 }; }, at: () => SPOT,
  set(g, f) {
    const c = crate(SPOT, max(150, round(g.canLift() * 0.055) * 10)); g.cargo = [c]; g.carry = c; g.slack = 0; c.grace = T.pickupGrace;
    Object.assign(g.hook, { x: c.x, y: c.y + c.tall, z: c.z, vx: 0, vy: 0, vz: 0 }); Object.assign(f, { off: null, peak: 0, calm: 0, drag: 0, tight: null, lifted: 0 });
  },
  step(g, f, dt) {
    const c = g.carry, h = g.heli; if (!c) return true;
    const up = c.y - floor(c), o = fromNose(h, c.x - h.x, c.z - h.z), pull = g.lineTaut && g.tension > 0.15 * c.mass * T.gravity;
    if (pull && !f.tight) f.tight = { ...o, vy: h.vy, v: pace(h), t: f.t };
    if (!f.off) { f.drag = max(f.drag, far(c, SPOT)); if (up > 0.3) f.off = { ...o, angle: swing(g), vy: h.vy, v: pace(h), t: f.t }; return f.t > 120; }
    if (up < 0.05) { f.touched = true; f.calm = 0; return f.t > 120; }
    // The line stretches and the load bobs as it comes free, so the swing counts from a moment later.
    f.lifted += dt; if (f.lifted > 0.5) f.peak = max(f.peak, swing(g));
    f.calm = up > LIFT.clear && swing(g) < LIFT.calm ? f.calm + dt : 0; return (f.lifted > LIFT.time && f.calm > 2) || f.lifted > 25;
  },
  review(g, f) {
    const tips = [], well = [], { off: o, tight, peak } = f; if (!o) return { lost: 100, tips: [[50, 'The load never left the ground. Get above it, then climb slowly until the line is tight, and add a little more collective.']], well, text: 'Not lifted' };
    const d = hypot(o.ahead, o.right), lost = 4 * max(0, d - 0.8) + 2.2 * max(0, peak - 4) + 8 * max(0, tight.vy - 1) + 6 * max(0, f.drag - 1.5) + (f.touched ? 8 : 0);
    if (d > 1.3) tips.push([30 + 12 * d, `The load was ${where(o)} when it left the ground, so it swung out from there. Stay low, where the line is loose. Move over until the load is right below you in the mirror, stop, and only then climb.`]);
    if (f.drag > 1.8) tips.push([10 + 10 * f.drag, `You dragged the load ${m(f.drag)} over the ground. The line went tight while it was still off to the side. Lower the collective a little at the first pull, and move over it.`]);
    if (tight.vy > 1) tips.push([25 * tight.vy, `You were climbing at ${tight.vy.toFixed(1)} m/s when the line went tight, and that yanks the load up. Climb slower than half a meter a second, feel the line take the weight, then add collective.`]);
    if (o.v > 0.9) tips.push([25 * o.v, `You were still moving at ${kmh(o.v)} as it came up, and the load keeps that as a swing. Stand still first.`]);
    const after = f.log.filter(l => l.t > o.t), busy = swings(after.map(l => l.fwd), 0.2).n + swings(after.map(l => l.right), 0.2).n;
    if (peak > 10 && busy > 4) tips.push([30 + peak, `You chased the swing with ${busy} stick moves, and that feeds it. As the load swings out, move over it once, and then hold still.`]);
    else if (peak > 10 && d < 1.3) tips.push([peak, 'It went up straight and then swung because you moved off. Let it hang for a few seconds before you go anywhere.']);
    if (d < 0.9) well.push('you were right above it'); if (tight.vy < 0.7) well.push('the line went tight gently'); if (peak < 5) well.push('it hangs still');
    return { lost, tips, well, text: `Largest swing ${round(peak)}°` };
  },
  /** Before the load is off the ground there is nothing to grade yet, but there is enough to see. */
  sofar(g, f) {
    if (f.off) return lift.review(g, f);
    const { log } = f, tips = [], well = [], pulled = log.filter(l => l.taut && l.d > 1.3), worst = pulled.sort((a, b) => b.d - a.d)[0], near = log.filter(l => l.d < 1.5), fast = most(near, l => l.v), last = log.at(-1);
    if (worst) tips.push([40 + 10 * worst.d, `The line went tight while you were ${m(worst.d)} away from the load. Then it drags, and swings out as it lifts. Lower the collective a little, so that the line is loose, and move over the load first.`]);
    if (fast > 1.6) tips.push([20 * fast, `You crossed over the load at ${kmh(fast)}. Start to stop a few meters before it, and arrive at walking pace.`]);
    if (last && last.d < 1.3 && last.vy > 1) tips.push([30 * last.vy, `You are climbing at ${last.vy.toFixed(1)} m/s with the line nearly tight. Slow down to less than half a meter a second, or it yanks the load up.`]);
    if (last && last.d > 1.3 && last.t > 15) tips.push([20, `You are still ${m(last.d)} away from it after ${round(last.t)} s. Make one clear move toward the load and stop above it. Do not climb before that.`]);
    stickTips(f.recent ?? [], tips); if (!worst) well.push('the line stayed loose while you were off to the side');
    return { lost: 0, tips, well, text: '' };
  },
  how: ['The load lies off to the side and the line is loose. Stay low, so that it stays loose.', 'Find the load in the mirror. Down in the mirror is ahead of you, up is behind you.', 'Move over it at walking pace, and start to stop before you are there.', 'Right above it, stand still first.', 'Now climb slowly, less than half a meter a second. The readout says how much loose line is left. As the line takes the weight, the controller buzzes.', 'The line is tight and straight: add a little more collective, slowly, and go straight up.', 'Once it is off the ground, hold still for a few seconds and let it settle.'],
  signs: ['The line is tight and slants: stop climbing, lower the collective a little, and move over the load.', 'The load drags over the ground: the same.', 'It swings: move over it once, as it swings out, and then hold still. Chasing every swing makes it bigger.'],
  live(g, f) {
    const h = g.heli, c = g.carry; if (!c) return ''; const o = fromNose(h, c.x - h.x, c.z - h.z), d = hypot(o.ahead, o.right), v = pace(h), tight = g.lineTaut && g.tension > 0.1 * c.mass * T.gravity;
    const way = f.level.tell ? `The load is ${where(o)}.` : 'Find the load in the mirror.';
    if (!f.off) {
      if (tight && d > 1.3) return `Stop climbing. The line pulls sideways. Lower the collective a little, then move over the load. ${f.level.tell ? way : ''}`.trim();
      if (d > 1.3) return v > 1.2 + d * 0.2 ? 'Slowly. Start to stop before you are there.' : `${way} Stay low, so the line is loose, and move over it.`;
      if (v > 0.8) return 'Nearly above it. Stop first.';
      if (!tight) return h.vy > 0.9 ? 'Right above. Climb slower, so that the line goes tight gently.' : `Right above it. Now climb slowly until the line is tight${g.lineLeft > 0.05 ? `: ${m(g.lineLeft)} to go` : ''}.`;
      return 'The line is tight and straight. A little more collective, slowly.';
    }
    if (swing(g) > 9) return 'It swings. Move over it once as it swings out, then hold still.';
    return c.y - floor(c) < LIFT.clear ? 'It is off the ground. Keep climbing slowly, straight up.' : 'Hold still and let it settle.';
  },
  gauge(g, f) { const h = g.heli, c = g.carry; if (!c) return null; return { name: 'Load', text: f.off ? 'off the ground' : 'see the mirror', bad: !f.off && g.lineTaut && far(c, h) > 1.3, extra: f.off ? ['Swing', `${round(swing(g))}°`] : ['Line', lineText(g)], ...(f.level.tell && !f.off && split(fromNose(h, c.x - h.x, c.z - h.z))) }; },
  target: () => ({ ...SPOT, y: floor(SPOT) + 2, label: 'Get above the load' }), zone: () => ({ ...SPOT, r: 1.3 }),
  want(g, f) {
    const h = g.heli, c = g.carry ?? g.cargo[0], d = far(h, c), above = f.above ||= d < 0.5 && pace(h) < 0.35, tight = g.lineTaut;
    return { ...closer(h, c, 1.4), climb: !above ? heightTo(h, floor(SPOT) + MIRROR.top + T.lineLength * 0.74) : c.y - floor(c) > 2.5 ? 0 : tight ? 0.35 : 0.5, yaw: 0, most: 0.2, load: tight ? c.mass : 0 };
  },
};

const OWN = { drillHover: hover, drillStop: stop, drillMirror: mirror, drillLift: lift }, RULES = { ...OWN, ...COURSE_RULES };
/** What a game shows as its job while a drill is flown. Drills are no jobs: they have no medal and open nothing. */
export const DRILLS = Object.entries(OWN).map(([id, r]) => ({ id, kind: 'practice', map: 'valley', title: r.name, about: r.about, needs: [], medal: {}, rig: r.rig }));
export const LAST = 5; // scores that are remembered
const blank = () => ({ level: 0, tries: 0, best: 0, last: [] });
export const recordOf = (g, id) => ({ ...blank(), ...g.drills[id] });
export const levelsOf = id => RULES[id].levels.length;
export const levelText = (id, n) => RULES[id].tell(RULES[id].levels[n]);
/** Level 1 again, for another helicopter or after a long break. What was flown stays. */
export function easiest(g, id) { g.drills[id] = { ...recordOf(g, id), level: 0, low: 0 }; }

const PASS = 80, POOR = 45, REST = 10; // points for the next level, points that bring an easier one back the second time, and s to read what the coach says
/** A full, undamaged helicopter where the drill starts. It hangs in the air until the player moves a control. */
function prepare(g) {
  const id = g.drill.id, R = RULES[id], was = g.field ?? {}, f = (g.field = { level: R.levels[levelOf(g, id)], log: [], t: 0, in: was.in ?? { fwd: 0, right: 0, yaw: 0, lever: 0 }, last: (was.crashes ?? g.crashes) === g.crashes ? was.last ?? null : afterCrash(g, was), crashes: g.crashes, tries: was.tries ?? 0, demo: !!was.demo && !was.help, mind: { x: 0, z: 0, cap: 1 } });
  useWorld(g.place.world);
  const a = R.from(f.level, f), S = specOf(g.craft), v = a.speed ?? 0, ground = a.ground ? floorAt(g, a.x, a.z, 999) : groundHeight(a.x, a.z);
  g.rig = R.rig; g.carry = null; g.cargo = []; g.slack = 0; g.lineTaut = false; g.tension = 0; g.held = !f.demo; g.pad = null;
  const h = (g.heli = Object.assign(newHeli(a.x, a.y ?? ground + a.up, a.z, a.yaw, g.craft), { grounded: !!a.ground, vx: -sin(a.yaw) * v, vz: -cos(a.yaw) * v, air: g.place.air ?? 1 }));
  Object.assign(g.hook, { x: h.x, y: h.y + 0.25 - rigLine(g), z: h.z, vx: h.vx, vy: 0, vz: h.vz }); R.set?.(g, f);
  const mass = massOf(h) + (R.rig === 'hook' && !g.carry ? T.hookMass : 0);
  h.lever = h.blade = a.ground ? 0 : mass * T.gravity / S.fullThrust / (v ? 1 + T.translationalLift : 1); f.in.lever = h.lever;
  h.agl = h.y - ground; h.torque = 0.6; h.power = powerNeeded(mass * T.gravity, v, 0, h.agl, S);
  // Long enough to read what the coach said, and to bring the controls back to the middle.
  g.wait = f.last ? 2 : 0.6;
}
export const setDrill = prepare;
/** Which level is flown. The license course has the one the player picked for all of it. */
const levelOf = (g, id) => (RULES[id].course ? (g.drills.wide ? 1 : 0) : recordOf(g, id).level);

/** Points from the notes, with what to say about them: one thing that went well, then the two that cost the most. */
export function grade(r) {
  const score = r.exact ? r.score : round(clamp(100 - r.lost * T.schoolStrict, 0, 100)), tips = r.tips.filter(t => score < 90 || t[0] > 35).sort((a, b) => b[0] - a[0]).slice(0, score < 90 ? 2 : 1).map(t => t[1]);
  return { score, text: r.text, good: r.well.slice(0, 2).join(' and '), tips };
}
function finish(g, f) {
  const id = g.drill.id, R = RULES[id], r = grade(R.review(g, f));
  f.rest = REST; f.tries++; f.last = r;
  const k = recordOf(g, id), was = k.level; k.tries++; k.best = max(k.best, r.score); k.last = [...k.last, r.score].slice(-LAST); k.low = r.score < POOR ? (k.low ?? 0) + 1 : 0;
  if (R.course) { if (r.score >= PASS) k.passed = max(k.passed ?? 0, f.level.wide ? 1 : 2); k.level = 0; }
  else if (r.score >= PASS && k.level < R.levels.length - 1) k.level++; else if (k.low > 1 && k.level) { k.level--; k.low = 0; }
  g.drills[id] = k; r.next = R.course ? (r.score < PASS ? '' : f.level.wide ? 'Passed with the wider limits. Now try the checkride limits.' : 'Passed, to checkride limits.') : k.level > was ? `Next level: ${R.tell(R.levels[k.level])}.` : k.level < was ? `A little easier next: ${R.tell(R.levels[k.level])}.` : '';
  g.emit('good', ''); g.emit('drill', ''); g.emit('lesson', said(r));
}
const points = r => (r.crash ? 'Crashed.' : `${r.score} points.`);
const upper = t => t[0].toUpperCase() + t.slice(1);
const said = r => [`${r.score} points. ${r.text}.`, r.good && `Good: ${r.good}.`, ...r.tips, r.next].filter(Boolean).join(' ');
/** The next try, where the helicopter is now or from the start again. */
function again(g, f) {
  const R = RULES[g.drill.id]; if (R.fresh) return prepare(g);
  Object.assign(f, { level: R.levels[levelOf(g, g.drill.id)], log: [], t: 0, rest: undefined, begun: false, spoke: null, recent: [], on: false, helped: false }); R.set?.(g, f);
  if (g.heli.fuel < 0.4 * g.spec.fuelMax) g.heli.fuel = 0.9 * g.spec.fuelMax;
}

/* ---- Asking the coach ---- */
/** What goes wrong in the try so far, the heaviest first: { now, tips, good }. `now` is the one thing to do next. */
export function wrongs(g) {
  const f = g.field, R = RULES[g.drill.id], over = f.rest !== undefined || (g.held && !f.on);
  if (over) return { over, now: '', tips: f.last?.tips ?? [], good: f.last?.good ?? '', last: f.last };
  if (!(f.recent?.length > 15)) return { now: upper(R.live(g, f)), tips: [], good: '', early: true };
  const r = (R.sofar ?? R.review)(g, f), tips = r.tips.filter(t => t[0] > 10).sort((a, b) => b[0] - a[0]).slice(0, 3).map(t => t[1]);
  return { now: upper(R.live(g, f)), tips, good: tips.length ? '' : r.well.filter(w => !/^only|sliding/.test(w)).slice(0, 2).join(' and ') }; // what only counts at the end is no praise yet
}
/** After a crash there are no points, but what led to it is worth the most. */
function afterCrash(g, was) {
  const last = was.log?.at(-1); if (was.demo && was.help) return { crash: true, tips: ['That was too low and too fast for the coach to save it. Ask a little sooner, while there is height left.'], good: '', next: '' };
  if (was.demo || was.rest !== undefined || !last) return null;
  const R = RULES[g.drill.id], tips = (R.sofar ?? R.review)(g, was).tips.sort((a, b) => b[0] - a[0]).slice(0, 2).map(t => t[1]);
  if (last.vy < -2.5) tips.unshift(`You came down at ${(-last.vy).toFixed(1)} m/s. Raise the collective while there is still height left, because the answer takes a second or two.`);
  return tips.length ? { crash: true, tips: tips.slice(0, 2), good: '', next: '' } : null;
}
/** The player asked the coach something and flies on. It waits in the air until a control moves. */
export function flyOn(g) { const f = g.field; if (g.crashed || f.demo || f.rest !== undefined || (g.held && !f.on)) return; f.on = true; g.held = true; g.wait = 0.8; }
/** Whether the coach can take over from here. */
export const canCorrect = g => !!g.drill && !g.crashed && g.field.rest === undefined && !g.field.demo && !(g.held && !g.field.on);
/** The coach takes the controls right where the helicopter is, puts it right and finishes the drill. That try has no points. */
export function correct(g) {
  if (!canCorrect(g)) return false;
  Object.assign(g.field, { demo: true, help: true, last: null, t: 0, held: 0, mind: { x: 0, z: 0, cap: 1 }, does: null, spoke: null, above: false, trail: null, log: g.field.recent ?? [] }); g.held = false; g.wait = 0;
  g.emit('coach', 'The coach has the controls. Press the button to take them back.'); return true;
}
/** The coach flies the drill from the start. */
export function show(g) { g.field.demo = true; g.field.help = false; g.field.last = null; prepare(g); g.emit('respawn', 'Watch the controls. Press the button when you want to fly.'); }
export function restart(g) { g.field.demo = false; prepare(g); g.emit('respawn', ''); }

/** The button: watch the coach while nothing has begun, ask in the middle of a try, or take the controls back. */
export const drillLabel = g => (g.field?.demo ? 'My turn' : g.held && !g.field?.on ? 'Show me' : 'Ask the coach');
export function drillButton(g) {
  const f = g.field;
  if (!f.demo) return g.held && !f.on ? show(g) : g.emit('ask', '');
  if (!f.help) return restart(g);
  // Taken back in the air, where the coach has brought it. It waits for a control, and the try goes on without points.
  Object.assign(f, { demo: false, help: false, helped: true, hands: null, on: true, t: 0, log: [], spoke: null }); g.held = true; g.wait = 0.8; g.emit('hands', 'You have the controls. Move any control to go on.');
}
/** What the coach says while you fly. It stays for a moment, so that it can be read, unless something else gets urgent. */
function speak(g, f, dt) {
  const text = RULES[g.drill.id].live(g, f), kind = text.replace(/[\d.]+/g, ''); f.was = (f.was ?? 0) + (pace(g.heli) - (f.was ?? 0)) * min(1, 2.5 * dt);
  f.stays = (f.stays ?? 0) - dt; if (kind === f.kind) { f.spoke = f.fresh > 0 ? f.spoke : text; f.fresh = f.fresh > 0 ? f.fresh - dt : 0.5; } else if (f.stays <= 0 || !f.spoke) { f.kind = kind; f.spoke = text; f.stays = 1.6; }
}

/** What the coach's hands do, in words, because small moves are easy to miss. */
function tellHands(f, dt) {
  const c = f.hands, a = (f.slow ??= { fwd: c.fwd, right: c.right, lever: c.lever }), k = min(1, 3 * dt), rise = c.lever - a.lever;
  a.fwd += (c.fwd - a.fwd) * k; a.right += (c.right - a.right) * k; a.lever += rise * min(1, 1.2 * dt);
  if ((f.tells = (f.tells ?? 0) - dt) > 0 && f.does) return;
  const along = abs(a.fwd) > abs(a.right), lean = along ? a.fwd : a.right, stick = abs(lean) < 0.06 ? '' : `stick ${abs(lean) < 0.25 ? 'a little ' : ''}${along ? (lean > 0 ? 'forward' : 'back') : lean > 0 ? 'right' : 'left'}`, lever = abs(rise) < 0.012 ? '' : `collective ${rise > 0 ? 'up' : 'down'}`;
  f.does = upper([stick, lever].filter(Boolean).join(', ') || 'hands still'); f.tells = 0.9;
}

/** Has the shape that field.js expects. */
export const practice = {
  start: () => ({ log: [], t: 0, in: { fwd: 0, right: 0, yaw: 0, lever: 0 } }),
  hands(g, f, input, dt) {
    f.hands = f.demo ? fly(g, coachWants(g), f.mind, dt, input.assist) : null;
    if (f.hands) { f.hands.assist = input.assist; tellHands(f, dt); } const c = f.hands ?? input; f.in = { fwd: c.fwd, right: c.right, yaw: c.yaw, lever: c.lever }; return c;
  },
  step(g, f, dt) {
    const R = RULES[g.drill.id];
    if (f.rest !== undefined) { f.rest -= dt; if (f.rest <= 0) again(g, f); return; }
    f.t += dt; speak(g, f, dt); if (f.t - (f.log.at(-1)?.t ?? -1) >= EVERY) { note(g, f, R.at(f)); const few = f.log.slice(-50); f.busy = swings(few.map(l => l.fwd), 0.25).n + swings(few.map(l => l.right), 0.25).n; }
    if (far(g.heli, R.at(f)) > (R.leash ?? 480) || (!R.fresh && far(g.heli, SPOT) > 90)) { f.last = null; prepare(g); return g.emit('respawn', 'Too far away. From the start.'); }
    if (!R.step(g, f, dt)) return;
    // The coach shows it once, and then it is the player's turn.
    if (f.demo) { f.demo = false; f.last = null; f.help = false; prepare(g); return g.emit('respawn', 'Now you. Move any control to start.'); }
    // With the coach's help there are no points, but the words still count.
    if (f.on && f.helped) { f.last = null; prepare(g); return g.emit('respawn', 'Well flown together. Now all of it alone.'); }
    finish(g, f);
  },
  dark: () => 0, done: () => false, care: (g, f) => f.last?.score ?? 100, result: () => '',
  target: (g, f) => RULES[g.drill.id].target(f), zone: (g, f) => RULES[g.drill.id].zone(f),
  brief(g, f) {
    const R = RULES[g.drill.id], n = levelOf(g, g.drill.id) + 1;
    // The message has all of it. Here is only what to do about it.
    if (f.rest !== undefined || (g.held && !f.on && f.last)) {
      // In the air it comes in two parts: what happened, then what to do. Short lines are large on the cockpit's strip.
      const r = f.last, tip = r.tips[0], cut = tip && f.rest !== undefined ? tip.search(/(?<=[a-z%°]\.) /) : -1;
      if (cut > 0) return f.rest > REST - 4 ? `${points(r)} ${tip.slice(0, cut)}` : `${tip.slice(cut + 1)} ${r.next}`.trim();
      return `${points(r)} ${r.tips[0] ?? (r.good ? `Good: ${r.good}.` : '')} ${r.next}`.trim(); }
    if (g.held && f.on) return f.spoke ?? upper(R.live(g, f));
    if (g.held) return R.course ? `${R.about} Judged to ${R.tell(f.level)}.` : `Level ${n} of ${R.levels.length}: ${R.tell(f.level)}. ${R.about}`;
    return `${f.demo ? `Coach: ${f.does?.toLowerCase() ?? 'hands on'}. ` : ''}${f.spoke ?? upper(R.live(g, f))}`;
  },
  gauge: (g, f) => RULES[g.drill.id].gauge(g, f),
  /** Whether the mirror is what this drill is about. */
  mirror: g => RULES[g.drill.id].rig === 'hook',
};
/** How the coach would fly this moment. */
export const coachWants = g => {
  const h = g.heli, w = RULES[g.drill.id].want(g, g.field);
  // Out of its own downwash first: forward into clean air.
  if (h.vrs > 0.15) return { vx: -sin(h.yaw) * 7, vz: -cos(h.yaw) * 7, climb: 0, yaw: h.yaw };
  return w;
};
/** How a drill is flown, to read in peace: the steps, and what can be seen when it goes wrong. */
export const techniqueOf = id => ({ title: RULES[id].name, steps: RULES[id].how, signs: RULES[id].signs });
