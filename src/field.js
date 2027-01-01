// Jobs done from the air with nothing on the hook: night search, police chase and
// orchard frost watch. Each works on a Game through `g.field`; there is no rendering here.
import { TUNE as T } from './tuning.js';
import { downwash, lightOf } from './aircraft.js';
import { SEARCH, SEARCH2, ORCHARD, ROCKS, ROCKS2 } from './terrain.js';
import { groundHeight, groundSlope, clearTo, WATER } from './world.js';
import { GRID, streetX, streetZ } from './city.js';

import { saw } from './saw.js';
import { lineman } from './lineman.js';
import { ship } from './ship.js';
import { ski, blast, beacon } from './snow.js';
import { medicine, pour } from './rain.js';
import { courier, news } from './cityjobs.js';
import { herd, ice } from './northjobs.js';
import { scan, tapir, flood } from './junglejobs.js';
import { overboard } from './overboard.js';
import { homes, ramp, recover, wildfire } from './heavyjobs.js';
import { mopup, haul, housecall } from './followups.js';
import { evacuate, firetank, seeding, inspect } from './valleyjobs.js';
import { gullies, bends, satellite } from './joinedjobs.js';
import { capsized, liferaft, roughsea, saltspray } from './coastguard.js';
import { stowed } from './missions.js';
import { rigging } from './rigging.js';
import { yard } from './yard.js';
import { lesson } from './school.js';
import { teach } from './student.js';
import { practice } from './practice.js';
import { errand } from './errands.js';
import { flatbed, loading } from './truckjobs.js';
import { treetop } from './treetop.js';
import { goats } from './goats.js';

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const far = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const at = (x, z) => ({ x, z, y: groundHeight(x, z) });
const COMPASS = ['north', 'north-east', 'east', 'south-east', 'south', 'south-west', 'west', 'north-west'];
const towards = (a, b) => COMPASS[(Math.round(Math.atan2(b.x - a.x, a.z - b.z) / (Math.PI / 4)) + 8) % 8];

/** Where a light that has been locked points: it stays put beside the helicopter, and moves and turns with it. */
function locked(g) {
  const k = g.lampLock, h = g.heli; if (!k || !aimsLamp(g)) return null;
  const x = h.x + k.right * Math.cos(h.yaw) - k.ahead * Math.sin(h.yaw), z = h.z - k.right * Math.sin(h.yaw) - k.ahead * Math.cos(h.yaw);
  return { x, z, y: Math.max(WATER, groundHeight(x, z)) };
}
/* ---- Infrared ---- */
/** Infrared goggles, on or off. The light has its own switch, so both can be on. `worn` means the player put them on with a control of their own, and then nothing else takes them off. */
export function wearHeat(g, worn = false) { g.ir = !g.ir; g.goggles = g.ir && worn; }
/** The job no longer needs infrared. */
export function stowHeat(g) { if (!g.goggles) g.ir = false; }
export function heatLabel(g) { return g.ir ? 'Infrared off' : 'Infrared'; }
/** What aims the light: a hand in VR, or else the view. */
export const aimText = g => (g.sight?.screen ? 'Aim the light with the trigger and thumbstick on the collective, or by its handle.' : 'The light points at the middle of your view.');
/** Why the light does not reach what is below. `move` is what helps against the distance. */
export function tooDim(g, move = 'Move closer') { return g.lampOff ? 'Your searchlight is off. Switch it on.' : `Too far away for the light. ${move}.`; }
/** Locks the light on the spot it falls on now, or gives it back to the view. */
export function lockLamp(g) {
  if (g.lampLock) g.lampLock = null;
  else { const h = g.heli, l = lamp(g), dx = l.x - h.x, dz = l.z - h.z; g.lampLock = { right: dx * Math.cos(h.yaw) - dz * Math.sin(h.yaw), ahead: -dx * Math.sin(h.yaw) - dz * Math.cos(h.yaw) }; }
  g.emit('light', g.lampLock ? 'Light on' : 'Light off');
}
/** A lamp that the player aims, and can lock. A camera has no lock. */
export const canLock = g => aimsLamp(g) && !fieldOf(g).noLight;
/**
 * Where the searchlight falls. It shines from the helicopter at the middle of the view
 * (g.sight). Close in it is small and bright, far away wide and weak.
 * Outside a job that needs it for more, it follows whatever hangs below, so it lights the winch and the load.
 */
export function lamp(g) {
  const h = g.heli, look = g.field?.look, low = ownLight(g) ? hanging(g) : null, s = g.field?.hold ?? look ?? low ?? locked(g) ?? g.sight ?? at(h.x - Math.sin(h.yaw) * 40, h.z - Math.cos(h.yaw) * 40);
  let { x, z } = s, { y } = look ?? low ?? (g.field?.hold ? {} : s);
  // With no way to steer the light by thumb, a crew member at the lamp helps out.
  if (g.crewLight && !(g.ir && fieldOf(g)?.noLight)) { const near = (g.field?.hold ? [] : g.field?.hot ?? []).filter(o => far(o, s) < 45).sort((a, b) => far(a, s) - far(b, s))[0]; if (near) { ({ x, z } = near); y = undefined; } else if (g.glint && !low) ({ x, y, z } = g.glint); }
  y ??= Math.max(WATER, groundHeight(x, z));
  const { wide, far: reach } = lightOf(g.craft), d = Math.hypot(x - h.x, y - h.y, z - h.z);
  return { x, y, z, d, r: 2 + d * Math.tan(wide * Math.PI / 360), power: g.lampOff && aimsLamp(g) ? 0 : clamp(1.25 - d / reach, 0, 1) };
}
// A building in between keeps the light off, even when the beam is wide.
const lights = (g, o, l) => l.power > 0 && far(o, l) < l.r + 0.8 && clearTo(g.heli, { x: o.x, y: groundHeight(o.x, o.z) + 1, z: o.z }) >= 1;

/** Walks about near home, slowly. */
function wander(o, speed, dt, roam = 14) {
  if ((o.turn = (o.turn ?? 0) - dt) < 0) { o.turn = 3 + Math.random() * 6; o.dir = far(o, o.home) > roam ? Math.atan2(o.home.x - o.x, o.home.z - o.z) : Math.random() * 6.283; o.pace = Math.random() < 0.35 ? 0 : speed; }
  const x = o.x + Math.sin(o.dir) * o.pace * dt, z = o.z + Math.cos(o.dir) * o.pace * dt, y = groundHeight(x, z);
  if (y > o.y + 1) { o.dir += Math.PI; return; } // around a rock, not over it
  Object.assign(o, { x, z, y });
}
const warm = (kind, p) => ({ kind, ...p, home: { x: p.x, z: p.z } });
function spot(from, least, most, apart = []) {
  for (let n = 0; n < 200; n++) {
    const a = Math.random() * 6.283, r = least + Math.random() * (most - least), p = at(from.x + Math.cos(a) * r, from.z + Math.sin(a) * r), s = groundSlope(p.x, p.z);
    if (p.y > WATER + 2 && Math.hypot(s.x, s.z) < 0.75 && apart.every(o => far(o, p) > 32)) return p;
  }
  return at(from.x, from.z);
}
const light = { lamp: true, button: g => wearHeat(g), label: heatLabel };
const share = f => (f.total > 0 ? 100 * f.lit / f.total : 100);

// Two people are out there. The first one tells where the second went.
const PARTIES = [
  { area: SEARCH, rocks: ROCKS, brief: 'Someone is lost on the hills east of the river. Infrared shows anything warm, but not through rock.' },
  { area: SEARCH2, rocks: ROCKS2, brief: 'Her brother set off north along the river for help, and never reached the lodge. Search the hills up the river, short of the gorge.' },
];
const search = {
  ...light, dark: () => 1,
  start() { return { ...this.party(0), lit: 0, total: 0 }; },
  party(n) {
    const { area, rocks } = PARTIES[n];
    // Out of the wind behind one of the rocks, so they only show from above or from the far side. A deer likes such a place too.
    const [one, two] = [...rocks].sort(() => Math.random() - 0.5), hiker = warm('hiker', at(one.lee.x, one.lee.z)), hot = [hiker, warm('deer', at(two.lee.x, two.lee.z))];
    for (let i = 0; i < 5; i++) hot.push(warm(i < 3 ? 'deer' : 'embers', spot(area, 15, area.r - 5, [...hot, ...rocks])));
    return { n, area, hot, hiker, found: false, seen: 0, team: 0, whistle: 75, checked: 0 };
  },
  step(g, f, dt) {
    const l = (f.lamp = lamp(g)), k = f.hiker;
    for (const o of f.hot) if (o.kind === 'deer') wander(o, 0.9, dt, 18); else if (o === k && !f.found) wander(o, 0.3, dt, 1.2);
    f.on = lights(g, k, l);
    if (f.found) {
      f.total += dt; if (f.on) f.lit += dt;
      // The ground team walks to the light, and stumbles along without it.
      f.team = Math.min(1, f.team + dt / T.teamTime * (f.on ? 1 : 0.35));
      if (f.team >= 1 && !f.n) { Object.assign(f, this.party(1)); g.emit('delivered', 'She is safe, but her brother set off north for help hours ago, and never arrived. Go and find him, up the river.'); }
      return;
    }
    // Nobody can tell what a warm shape is in passing. The light has to rest on it, whatever it is.
    for (const o of f.hot) if (!o.known) o.held = clamp((o.held ?? 0) + (lights(g, o, l) ? dt : -dt), 0, T.spotHold);
    const o = f.hot.filter(o => !o.known && o.held > 0).sort((a, b) => b.held - a.held)[0];
    f.seen = o ? o.held / T.spotHold : 0;
    if (f.seen >= 1) {
      o.known = true; f.seen = 0;
      if (o === k) { f.found = true; f.teamFrom = spot(k, 55, 75); return g.emit('delivered', f.n ? 'That is her brother! Keep the light on him so the ground team can find the way.' : 'That is the hiker! Keep the light on them so the ground team can find the way.'); }
      f.checked++;
      g.emit('miss', (o.kind === 'deer' ? 'Only a deer.' : 'An old campfire, still warm.') + (f.checked === 2 ? ' The hiker will be out of the wind. Look behind the rocks.' : ' Keep looking.'));
    }
    if (far(g.heli, f.area) < f.area.r + 60 && (f.whistle -= dt) < 0) { f.whistle = 60; if (far(g.heli, k) > 30) g.emit('hint', `The ground team hears a whistle, ${towards(g.heli, k)} of you.`); }
  },
  done: (g, f) => f.n === PARTIES.length - 1 && f.team >= 1,
  care: (g, f) => share(f),
  result: (g, f) => `Both are safe. Light on them ${Math.round(share(f))}% of the time.`,
  target: (g, f) => (f.found ? { ...f.hiker, label: 'Hold the light here' } : far(g.heli, f.area) > f.area.r + 40 ? { x: f.area.x, z: f.area.z, y: groundHeight(f.area.x, f.area.z) + 10, label: 'Search area' } : null),
  brief(g, f) {
    if (f.found) return f.on ? `Hold it there. The ground team is ${Math.ceil(70 * (1 - f.team))} m away.` : f.lamp?.power > 0 ? 'The light slipped off. Bring it back to the hiker.' : tooDim(g);
    if (far(g.heli, f.area) > f.area.r + 40) return PARTIES[f.n].brief;
    if (g.ir && !f.seen) return 'Warm things glow white. Rest the light on one to see what it is.';
    return f.seen > 0.05 ? 'Something is there. Hold the light on it until you can tell what it is.' : `${aimText(g)} Rest it on anything warm. Rocks hide whoever sits behind them.`;
  },
  gauge: (g, f) => (f.found ? { name: 'Time lit', text: Math.round(share(f)) + '%', bad: !f.on, extra: ['Right now', f.on ? 'lit' : 'not lit'] } : null),
  dwell: (g, f) => (f.found ? 0 : f.seen),
};

// Streets: whoever flees is always on a line between two crossings, at `at` meters from the
// last one, and has already picked where to turn next.
const WAYS = [[0, -1], [1, 0], [0, 1], [-1, 0]]; // north, east, south, west
const open = (i, j, w) => { const a = i + WAYS[w][0], b = j + WAYS[w][1]; return a >= 0 && a <= GRID.cols && b >= 0 && b <= GRID.rows; };
/** Where to go at the next crossing. Mostly straight on, never straight back. */
function choose(o) {
  const i = o.i + WAYS[o.way][0], j = o.j + WAYS[o.way][1], ways = [o.way, o.way, (o.way + 1) % 4, (o.way + 3) % 4].filter(w => open(i, j, w));
  o.next = ways[Math.floor(Math.random() * ways.length)];
}
function follow(o, move) {
  o.at += move;
  while (o.at >= GRID.gap) { o.at -= GRID.gap; o.i += WAYS[o.way][0]; o.j += WAYS[o.way][1]; o.way = o.next; choose(o); }
  const [dx, dz] = WAYS[o.way];
  o.x = streetX(o.i) + dx * o.at; o.z = streetZ(o.j) + dz * o.at; o.y = groundHeight(o.x, o.z);
  const want = Math.atan2(-dx, -dz), off = Math.atan2(Math.sin(want - o.yaw), Math.cos(want - o.yaw));
  o.yaw += clamp(off, -0.35 * move, 0.35 * move);
}
/** The spot this many meters back along the way the car came. */
export function trailing(f, gap) {
  const t = f.trail, n = t.length - 1 - gap / TRAIL, i = Math.max(0, Math.floor(n)), a = t[i], b = t[Math.min(t.length - 1, i + 1)], k = clamp(n - i, 0, 1);
  return { x: a.x + (b.x - a.x) * k, z: a.z + (b.z - a.z) * k, yaw: a.yaw + Math.atan2(Math.sin(b.yaw - a.yaw), Math.cos(b.yaw - a.yaw)) * k };
}
const TRAIL = 2; // m between remembered spots

const chase = {
  ...light, dark: () => 1,
  start() {
    const car = { kind: 'car', i: 7, j: 6, way: 3, at: 20, yaw: Math.PI / 2, speed: 5, swing: 0 }; choose(car); follow(car, 0);
    // The patrol cars come from further back along the same street.
    const trail = Array.from({ length: 90 }, (_, n) => ({ x: car.x + (89 - n) * TRAIL, z: car.z, yaw: car.yaw }));
    return { car, trail, hot: [], phase: 'wait', near: 0, lit: 0, total: 0, gone: 0 };
  },
  step(g, f, dt) {
    const c = f.car, o = f.runner ?? c, l = (f.lamp = lamp(g));
    f.hot = f.runner ? [f.runner, { ...c, kind: 'car' }] : [c];
    f.on = lights(g, o, l);
    if (f.phase === 'wait' && (f.on || far(g.heli, c) < 120)) { f.phase = 'drive'; g.emit('delivered', 'There is the car. Keep the light on it while the patrol cars catch up.'); }
    if (f.phase !== 'wait') { f.total += dt; if (f.on) f.lit += dt; }
    if (f.on) { f.gone = 0; f.last = { x: o.x, y: o.y, z: o.z }; } else f.gone += dt;
    const lost = f.gone > 4;
    if (f.phase !== 'foot') this.drive(f, c, lost, dt); else this.run(f, f.runner, lost, dt);
    if (f.phase === 'wait') return;
    f.near = clamp(f.near + (f.on ? dt / T.chaseTime : lost ? -dt / (T.chaseTime * 3) : 0), f.phase === 'foot' ? 0.7 : 0, 1);
    if (f.near >= 0.7 && f.phase === 'drive') f.phase = 'stop';
    if (f.phase === 'stop' && c.speed < 0.5) { f.phase = 'foot'; f.runner = { kind: 'runner', i: c.i, j: c.j, way: c.way, next: c.next, at: c.at, yaw: c.yaw, turn: 4 }; follow(f.runner, 3); f.gone = 0; f.last = { x: c.x, y: c.y, z: c.z }; g.emit('delivered', 'The driver is out and running. Stay on them.'); }
  },
  drive(f, c, lost, dt) {
    // Brakes for a turn, and slows down when the driver thinks nobody is watching.
    const corner = c.next !== c.way && GRID.gap - c.at < 24, fast = f.phase === 'wait' ? 5 : lost ? T.carSpeed * 0.4 : T.carSpeed * (0.9 + 0.2 * Math.sin((c.swing += dt * 0.7)));
    const want = f.phase === 'stop' ? 0 : corner ? Math.min(fast, 8) : fast;
    c.speed += clamp(want - c.speed, -9 * dt, 4 * dt);
    follow(c, c.speed * dt);
    const last = f.trail.at(-1);
    if (far(last, c) >= TRAIL) { f.trail.push({ x: c.x, z: c.z, yaw: c.yaw }); if (f.trail.length > 120) f.trail.shift(); }
  },
  run(f, r, lost, dt) {
    // Doubles back now and then, but never far from the car.
    if ((r.turn -= dt) < 0) { r.turn = 4 + Math.random() * 6; const back = (r.way + 2) % 4, ahead = { x: r.x + WAYS[r.way][0] * 10, z: r.z + WAYS[r.way][1] * 10 }; if (r.at > 1 && (far(ahead, f.car) > 90 || Math.random() < 0.3)) { r.i += WAYS[r.way][0]; r.j += WAYS[r.way][1]; r.at = GRID.gap - r.at; r.way = back; choose(r); } }
    follow(r, (lost ? 1.2 : 4.2) * dt);
  },
  done: (g, f) => f.near >= 1,
  care: (g, f) => share(f),
  result: (g, f) => `Light on the suspect ${Math.round(share(f))}% of the time.`,
  target(g, f) {
    if (f.phase === 'wait') return { x: f.car.x, y: f.car.y, z: f.car.z, label: 'Suspect car' };
    if (f.gone > 3 && f.last) return { ...f.last, label: 'Last seen here' };
    const o = f.runner ?? f.car; return { x: o.x, y: o.y, z: o.z, label: f.runner ? 'Suspect' : 'Suspect car' };
  },
  brief(g, f) {
    if (f.phase === 'wait') return 'A stolen car is on the city streets. Get above it and put the light on it.';
    if (f.gone > 3) return 'Lost them. Search from where they were last seen. Infrared helps.';
    if (!f.on) {
      const o = f.runner ?? f.car;
      if (clearTo(g.heli, { x: o.x, y: groundHeight(o.x, o.z) + 1, z: o.z }) < 1) return 'A building is in the way. Climb, or get above the street.';
      return f.lamp?.power > 0 ? (g.sight?.screen ? 'Put the light on the suspect.' : 'Put the middle of your view on the suspect.') : tooDim(g);
    }
    if (f.runner) return 'Good. The officers are closing in on foot.';
    const turn = f.car.next !== f.car.way && GRID.gap - f.car.at < 40;
    return turn ? `It is braking for a turn to the ${['north', 'east', 'south', 'west'][f.car.next]}.` : 'Good. Match its speed, and be ready for a turn at the next corner.';
  },
  gauge: (g, f) => (f.phase === 'wait' ? null : { name: 'Time lit', text: Math.round(share(f)) + '%', bad: !f.on, extra: ['Right now', f.on ? 'lit' : 'not lit'] }),
};

// The orchard is a grid of blocks, each with its own temperature.
const ROWS = 5, COLS = 6, BLOCK = 14, FROST = -1; // °C where blossom starts to die
const saved = f => 100 * (1 - f.blocks.reduce((n, b) => n + b.hurt, 0) / f.blocks.length);
export const wash = g => {
  const h = g.heli, high = h.y - groundHeight(h.x, h.z), v = Math.hypot(h.vx, h.vz);
  return { reach: 15 + 5 * h.lever + T.rotorRadius * (g.spec.rotorRadius / T.rotorRadius - 1), high, strength: h.grounded ? 0 : downwash(g.craft) * smooth(5, 11, high) * inLayer(g.field, high) / (1 + (v / 9) ** 2) };
};
// On a still night the ground chills the air next to it, and a layer of warmer air floats above.
// Its height differs each time and shifts while you work, so the thermometer is the only guide.
const HEART = 6; // °C in the middle of the layer
const layerSpan = () => [Math.min(T.layerLow, T.layerHigh), Math.max(T.layerLow, T.layerHigh)];
/** 1 in the middle of the warm layer, 0 outside it. */
const inLayer = (f, high) => 1 - smooth(0.2, 1, Math.abs(high - f.layer.mid) / T.layerThick);
/** Outside air in °C. It always gets warmer towards the layer, from below and from above. */
export const airTemp = (f, high) => {
  const m = f.layer.mid, rest = high < m ? -3 + 3 * high / m : 2 - 0.06 * (high - m), k = inLayer(f, high);
  return rest + (HEART - rest) * k;
};
function driftLayer(l, dt) {
  const [low, high] = layerSpan();
  if ((l.wait -= dt) < 0) {
    l.wait = 45 + Math.random() * 20;
    // Far enough to notice, so go towards the roomier side.
    const up = l.mid < (low + high) / 2, room = up ? high - l.mid : l.mid - low;
    l.goal = l.mid + (up ? 1 : -1) * room * (0.6 + 0.4 * Math.random());
  }
  l.mid += clamp(l.goal - l.mid, -T.layerDrift * dt, T.layerDrift * dt);
}
const airNow = (g, f) => {
  const high = wash(g).high, now = airTemp(f, high), good = inLayer(f, high) >= 0.5, moving = Math.abs(g.heli.vy) > 0.5, warmer = airTemp(f, high + Math.sign(g.heli.vy)) > now;
  return { text: now.toFixed(1) + ' °C', good, share: clamp((now + 3) / (HEART + 3), 0, 1), say: good ? 'Warm. Hold this height' : !moving ? 'Too cold. Climb or descend' : warmer ? 'Getting warmer' : 'Getting colder' };
};
const newLayer = () => { const [low, high] = layerSpan(), mid = low + Math.random() * (high - low); return { mid, goal: mid, wait: 45 + Math.random() * 20 }; };
const frost = {
  dark: (g, f) => 0.85 * (1 - smooth(0.55, 1, f.time / T.frostTime)),
  start: () => ({ time: 0, layer: newLayer(), blocks: Array.from({ length: ROWS * COLS }, (_, i) => ({ ...at(ORCHARD.x + (i % COLS - (COLS - 1) / 2) * BLOCK, ORCHARD.z + (Math.floor(i / COLS) - (ROWS - 1) / 2) * BLOCK), temp: 0.6 + Math.random() * 0.8, hurt: 0 })) }),
  step(g, f, dt) {
    if (!f.begun) { if (far(g.heli, ORCHARD) < 75 && g.heli.agl < 70) { f.begun = true; g.emit('delivered', 'The cold is settling. Find the warm air above and push it down until sunrise.'); } return; }
    f.time += dt; driftLayer(f.layer, dt);
    const w = wash(g), h = g.heli;
    if (inLayer(f, w.high) > 0.6) f.goodAt = w.high; // the last height that worked, to tell when the layer has left it
    f.low = w.high < 6 * downwash(g.craft) && !h.grounded; f.helping = false;
    for (const b of f.blocks) {
      const d = far(b, h), k = clamp(1.15 - d / w.reach, 0, 1) * w.strength;
      if (k > 0.15) f.helping = true;
      // The warmth fades within minutes, faster in the cold that pools at the low end.
      b.temp = clamp(b.temp + (k * T.washWarm - T.frostChill) * dt, -5, 3);
      if (b.temp < FROST) b.hurt = Math.min(1, b.hurt + (FROST - b.temp) * 0.03 * dt);
      if (f.low && d < 11) b.hurt = Math.min(1, b.hurt + 0.05 * dt);
    }
  },
  done: (g, f) => f.time >= T.frostTime,
  care: (g, f) => saved(f),
  result: (g, f) => `${Math.round(saved(f))}% of the blossom saved.`,
  target(g, f) {
    if (!f.begun) return { x: ORCHARD.x, z: ORCHARD.z, y: ORCHARD.y + 10, label: 'Orchard' };
    const b = f.blocks.reduce((a, b) => (b.temp < a.temp ? b : a));
    return { x: b.x, y: b.y + 3, z: b.z, label: `Coldest, ${b.temp.toFixed(1)} °C` };
  },
  brief(g, f) {
    if (!f.begun) return 'Frost is coming to the orchard. A layer of warmer air floats somewhere above the trees. Find it and push it down.';
    const w = wash(g);
    if (f.low) return 'Too low. Your wash is knocking the blossom off.';
    if (inLayer(f, w.high) < 0.5) {
      if (f.goodAt !== undefined && Math.abs(w.high - f.goodAt) < 2.5) return 'The warm layer has moved. Climb or descend to find it.';
      if (Math.abs(g.heli.vy) < 0.7) return 'Too cold to help here. Climb or descend and watch the air temp.';
      return airTemp(f, w.high + Math.sign(g.heli.vy)) > airTemp(f, w.high) ? 'Getting warmer. Keep going.' : 'Getting colder. The warm layer is the other way.';
    }
    if (Math.hypot(g.heli.vx, g.heli.vz) > 9) return 'Too fast to warm anything. Slow down to about 20 km/h.';
    return f.helping ? 'Warm air. Hold this height and move on to the blue trees.' : 'Warm air. Now fly over the blue trees, the coldest.';
  },
  gauge: (g, f) => (f.begun ? { name: 'Blossom', text: Math.round(saved(f)) + '%', bad: f.blocks.some(b => b.temp < FROST), extra: ['Sunrise', Math.max(0, Math.ceil(T.frostTime - f.time)) + ' s'], air: airNow(g, f) } : null),
};

export const FIELD = { search, chase, frost, saw, lineman, ship, ski, blast, beacon, medicine, pour, courier, news, overboard, herd, ice, scan, tapir, flood, homes, ramp, recover, wildfire, mopup, haul, housecall, errand, evacuate, firetank, seeding, inspect, gullies, bends, satellite, capsized, liferaft, roughsea, saltspray, rigging, yard, lesson, teach, practice, flatbed, loading, treetop, goats };
/** The rules of the current job, when it is one of these. */
export const fieldOf = g => FIELD[g.current?.kind] ?? null;
/** True while the player aims the searchlight with the view. Once someone is found, the crew can hold it. */
export const aimsLamp = g => { const o = fieldOf(g); return !!o?.lamp && (o.searching?.(g.field) ?? true); };
/** The searchlight is lit: aimed by the player, or held on someone. */
/** Whether the main button turns infrared on and off right now. */
export const seesHeat = g => !g.crashed && !g.walk && !!g.toolOn && /^Infrared/.test(g.buttonLabel);
export const lampLit = g => (aimsLamp(g) && !fieldOf(g).noLight && !g.lampOff) || !!g.field?.hold || ownLight(g);
/** 0 in daylight, 1 at night. A job with a time of day of its own keeps it, the others go by the player's choice. */
export const darkness = g => { const f = fieldOf(g); return f && (f.lamp || g.inLesson || g.current.kind === 'frost') ? f.dark(g, g.field) : g.options.night ? 1 : 0; };
/** The player can switch the helicopter's own light on: it is dark, and the job in hand does not work the lamp itself. */
export const canLight = g => !g.inLesson && !fieldOf(g)?.lamp && !fieldOf(g)?.camera && darkness(g) > 0.3;
const ownLight = g => g.light && !g.heli.grounded && canLight(g);
/** What the own light shines on by itself: a load, or a basket that is out. */
const hanging = g => { const b = g.carry ?? (['hoist', 'rope'].includes(g.rig) && !stowed(g) ? g.hook : null); return b && { x: b.x, y: b.y, z: b.z }; };
/** The view aims the helicopter's own light. */
export const aimsLight = g => ownLight(g) && !hanging(g);
