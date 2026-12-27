// Flight school: ten graded lessons in a borrowed Mule. Each lesson says where it starts,
// what it watches and how that turns into a score. Works on a Game; no rendering here.
import { TUNE as T } from './tuning.js';
import { newHeli, massOf, powerNeeded } from './flight.js';
import { specOf } from './aircraft.js';
import { LOADS } from './jobs.js';
import { BASE, groundHeight, groundSlope } from './terrain.js';

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const DEG = 180 / Math.PI, CRAFT = 'medium';
const off = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b)); // the short way round, in radians
const far = (h, p) => Math.hypot(h.x - p.x, h.z - p.z);
const pace = h => Math.hypot(h.vx, h.vz);
const pad = { x: BASE.x, z: BASE.z, r: 9 };
const spotOn = (p, label, up = 0) => ({ x: p.x, z: p.z, y: groundHeight(p.x, p.z) + up, label });

/** 100 up to `good`, falling evenly to 0 at `bad`. The strictness slider pulls `bad` closer. */
const grade = (v, good, bad) => 100 * clamp(1 - (v - good) / ((bad - good) / T.schoolStrict), 0, 1);
/** Grades the worst moment so far, or the average over the time watched. */
const worst = (f, name, v, good, bad) => { f.high[name] = Math.max(f.high[name] ?? 0, v); f.parts[name] = grade(f.high[name], good, bad); };
const steady = (f, name, v, dt, good, bad) => { const m = (f.mean[name] ??= { sum: 0, time: 0 }); m.sum += v * dt; m.time += dt; f.parts[name] = grade(m.sum / m.time, good, bad); };
const total = (g, f) => { const w = LESSONS[g.current.id].weigh; let sum = 0, all = 0; for (const k in w) { sum += w[k] * (f.parts[k] ?? 100); all += w[k]; } return sum / all; };

/** Speed into the ground at the last moment in the air. True on the step of a touchdown. */
function touched(g, f) {
  const h = g.heli;
  if (h.grounded) { const now = !!f.up; f.up = false; return now; }
  const slope = groundSlope(h.x, h.z);
  f.up = true; f.sink = Math.max(0, h.vx * slope.x + h.vz * slope.z - h.vy); f.slide = pace(h);
  return false;
}
/** Remembers every touchdown, and says when the helicopter is parked. */
function landing(g, f, dt, at) {
  const h = g.heli;
  if (touched(g, f)) { worst(f, 'Touchdown', f.sink, 0.8, 3); worst(f, 'Sliding', f.slide, 0.6, 4); }
  if (!h.grounded) { f.parked = 0; return false; }
  if (at && far(h, at) > at.r) return false;
  f.parked = h.lever < 0.3 && pace(h) < 0.5 ? (f.parked ?? 0) + dt : 0;
  if (f.parked < 1) return false;
  if (at) f.parts.Center = grade(far(h, at), 2, 9);
  return true;
}
const touchedDown = h => (h.grounded ? 'Lower the collective all the way.' : '');
const m = v => v.toFixed(1) + ' m', s = v => Math.floor(v) + ' s';
const side = (v, a, b, unit) => `${Math.abs(v).toFixed(0)}${unit}${Math.abs(v) < 0.5 ? '' : ` ${v < 0 ? a : b}`}`;

const HOVER = 5; // m, hover height
const SPOTS = [[0, -30], [-24, -38], [20, -44]].map(([x, z]) => ({ x: BASE.x + x, z: BASE.z + z, r: 5 }));
const HOLD = { lift: 5, spot: 6, land: 3, calm: 4 }; // s
const LEVEL = { height: 230, speed: 25, leg: 12 };
const CLEAR = 15; // m to climb in the takeoff lesson

/** The angle of the sling line from straight down, in degrees. */
const swing = g => Math.atan2(far(g.heli, g.carry), g.heli.y + 0.3 - g.carry.y - 1.2) * DEG;

export const LESSONS = {
  liftoff: {
    weigh: { Drift: 1, Heading: 1, Climb: 1 }, from: { x: BASE.x, z: BASE.z, yaw: 0 },
    step(g, f, dt) {
      const h = g.heli;
      if (h.grounded) { f.held = 0; return false; }
      worst(f, 'Drift', far(h, pad), 2, 9); worst(f, 'Heading', Math.abs(off(h.yaw, 0)) * DEG, 8, 45); worst(f, 'Climb', Math.abs(h.vy), 1.5, 4);
      f.held = Math.abs(h.agl - HOVER) < 1.8 ? (f.held ?? 0) + dt : Math.max(0, (f.held ?? 0) - dt);
      return f.held >= HOLD.lift;
    },
    target: () => spotOn(pad, 'Hover here', HOVER), zone: () => pad,
    brief: (g, f) => (g.heli.grounded ? 'Add collective slowly, lift off and rise to 5 m. Keep the nose where it is.' : f.held > 0 && Math.abs(g.heli.agl - HOVER) < 1.8 ? `Hold it there, ${Math.ceil(HOLD.lift - f.held)} s.` : g.heli.agl > HOVER ? 'A little high. Come down to 5 m.' : 'Keep rising gently to 5 m.'),
    gauge: (g, f) => ({ name: 'Drift', text: m(far(g.heli, pad)), bad: f.parts.Drift < 60, extra: ['Nose', side(-off(g.heli.yaw, 0) * DEG, 'left', 'right', '°')] }),
  },
  spots: {
    weigh: { Position: 2, Height: 1, Heading: 1 }, from: { x: BASE.x, z: BASE.z, yaw: 0 },
    step(g, f, dt) {
      const h = g.heli, p = SPOTS[(f.n ??= 0)], d = far(h, p);
      if (h.grounded) return false;
      f.inside = d < p.r && Math.abs(h.agl - HOVER) < 3 && pace(h) < 3;
      if (h.agl > 2) steady(f, 'Heading', Math.abs(off(h.yaw, 0)) * DEG, dt, 6, 40);
      // The way in from the edge of the ring does not count yet.
      f.settle = f.inside ? (f.settle ?? 0) + dt : 0;
      if (f.settle < 1.5) return false;
      steady(f, 'Position', d, dt, 1.5, 5.5); steady(f, 'Height', Math.abs(h.agl - HOVER), dt, 0.7, 3);
      if ((f.held = (f.held ?? 0) + dt) < HOLD.spot) return false;
      f.held = f.settle = 0; f.inside = false;
      if (++f.n === SPOTS.length) { f.n--; return true; }
      g.emit('delivered', `Good. On to spot ${f.n + 1}, and keep the nose pointing the same way.`);
      return false;
    },
    target: (g, f) => spotOn(SPOTS[f.n ?? 0], `Spot ${(f.n ?? 0) + 1} of ${SPOTS.length}`, HOVER), zone: (g, f) => SPOTS[f.n ?? 0],
    brief: (g, f) => (g.heli.grounded ? 'Lift off to 5 m and slide to the ring. Keep the nose still.' : f.inside ? `Hold it over the middle, ${Math.ceil(HOLD.spot - (f.held ?? 0))} s.` : Math.abs(g.heli.agl - HOVER) > 3 ? 'Get back to a height of 5 m.' : 'Slide over to the ring and stop above the middle.'),
    gauge: (g, f) => ({ name: 'Off center', text: m(far(g.heli, SPOTS[f.n ?? 0])), bad: !!f.inside && far(g.heli, SPOTS[f.n]) > 3, extra: ['Nose', side(-off(g.heli.yaw, 0) * DEG, 'left', 'right', '°')] }),
  },
  takeoff: {
    weigh: { 'Straight up': 1, 'With speed': 2 }, from: { x: BASE.x, z: BASE.z, yaw: 0, cabin: 700 },
    step(g, f, dt) {
      const h = g.heli, now = f.first === undefined ? 'Straight up' : 'With speed';
      // A short average, so one gust does not decide the grade.
      f.torque = (f.torque ?? 0) + (h.torque - (f.torque ?? 0)) * Math.min(1, 2 * dt); f.peak = Math.max(f.peak ?? 0, f.torque);
      f.parts[now] = f.first === undefined ? grade(f.peak, 1.02, 1.25) : grade(f.peak, 0.87, 1.05);
      if (h.y - BASE.y < CLEAR) return false;
      if (f.first !== undefined) return (f.note = `Straight up took ${Math.round(f.first * 100)}% torque, with speed ${Math.round(f.peak * 100)}%.`), true;
      const first = f.peak;
      place(g, this.from); Object.assign(f, { first, peak: 0, torque: 0 });
      g.emit('moved', `Straight up took ${Math.round(first * 100)}% torque. Now lift to 2 m, lean forward, and climb once the speed turns green.`);
      return false;
    },
    target: () => null,
    brief: (g, f) => (f.first === undefined ? 'The cabin is full. Climb straight up to 15 m and watch how much torque it takes.' : g.heli.grounded ? 'Same weight, now with speed. Lift to about 2 m, then lean forward.' : g.heli.lift < 0.5 ? 'Stay low and let the speed build. It turns green at about 35 km/h.' : 'There is the extra lift. Climb away to 15 m without adding much collective.'),
    gauge: (g, f) => ({ name: 'Most torque', text: Math.round((f.peak ?? 0) * 100) + '%', bad: (f.peak ?? 0) > (f.first === undefined ? 1.02 : 0.93), extra: f.first === undefined ? undefined : ['Straight up', Math.round(f.first * 100) + '%'] }),
  },
  level: {
    weigh: { Height: 1, Speed: 1, Balance: 1 }, from: { x: BASE.x + 50, z: 300, y: LEVEL.height, yaw: 0, speed: LEVEL.speed },
    step(g, f, dt) {
      const h = g.heli, slip = h.vx * Math.cos(h.yaw) - h.vz * Math.sin(h.yaw);
      f.slip = slip; f.leg ??= 0; f.time = (f.time ?? 0) + dt; f.last ??= h.yaw; f.turned = (f.turned ?? 0) + off(h.yaw, f.last); f.last = h.yaw;
      steady(f, 'Height', Math.abs(h.y - LEVEL.height), dt, 5, 30); steady(f, 'Speed', Math.abs(pace(h) - LEVEL.speed), dt, 2.5, 13); steady(f, 'Balance', Math.abs(slip), dt, 1.5, 9);
      if (f.leg === 0 && f.time > LEVEL.leg) { f.leg = 1; f.turned = 0; g.emit('delivered', 'Now a smooth half turn, to either side.'); }
      if (f.leg === 1 && Math.abs(f.turned) > 2.85) { f.leg = 2; f.time = 0; g.emit('delivered', 'Good. Roll level and fly straight back.'); }
      return f.leg === 2 && f.time > LEVEL.leg;
    },
    target: () => null,
    brief: (g, f) => [`Fly straight. Hold ${LEVEL.speed * 3.6} km/h and the same height.`, `Half turn: ${Math.min(180, Math.round(Math.abs(f.turned ?? 0) * DEG))} of 180°. Add a little collective as you bank.`, 'Straight and level again.'][f.leg ?? 0] + (Math.abs(f.slip ?? 0) > 4 ? ` You are sliding ${f.slip > 0 ? 'right' : 'left'}, so turn the nose that way.` : ''),
    gauge: (g, f) => ({ name: 'Height', text: side(g.heli.y - LEVEL.height, 'low', 'high', ' m'), bad: Math.abs(g.heli.y - LEVEL.height) > 12, extra: ['Side slip', side((f.slip ?? 0) * 3.6, 'left', 'right', ' km/h')] }),
  },
  landing: {
    weigh: { Hover: 1, Touchdown: 2, Sliding: 1, Center: 1 }, from: { x: BASE.x, z: BASE.z - 120, up: 30, yaw: Math.PI, speed: 8 },
    step(g, f, dt) {
      const h = g.heli;
      f.held ??= 0;
      f.ok = !h.grounded && far(h, pad) < 6 && h.agl > 1.5 && h.agl < 7 && pace(h) < 2 && Math.abs(h.vy) < 0.5;
      if (f.ok) f.held = Math.min(HOLD.land, f.held + dt);
      if (!landing(g, f, dt, pad)) return false;
      f.parts.Hover = 100 * f.held / HOLD.land;
      return true;
    },
    target: () => spotOn(pad, 'Land here', 2), zone: () => pad,
    brief: (g, f) => touchedDown(g.heli) || (f.held >= HOLD.land ? 'Now let it sink slowly onto the middle of the pad.' : f.ok ? `Hold the hover, ${Math.ceil(HOLD.land - f.held)} s.` : 'Slow down early and stop in a hover about 4 m above the pad.'),
    gauge: (g, f) => ({ name: 'Off center', text: m(far(g.heli, pad)), bad: false, extra: ['Hover', `${Math.floor(f.held ?? 0)} of ${HOLD.land} s`] }),
  },
  quick: {
    weigh: { Time: 2, Touchdown: 2, Center: 1 }, from: { x: BASE.x, z: BASE.z - 300, up: 35, yaw: Math.PI, speed: 30 },
    step(g, f, dt) { const done = landing(g, f, dt, pad); if (!g.heli.grounded) { f.time = (f.time ?? 0) + dt; f.parts.Time = grade(f.time, 28, 65); } return done; },
    target: () => spotOn(pad, 'Land here', 2), zone: () => pad,
    brief: g => touchedDown(g.heli) || (pace(g.heli) > 12 ? (far(g.heli, pad) > 170 ? 'Fast and low. Keep the speed for now.' : 'Nose up and collective down together, so you slow without climbing.') : far(g.heli, pad) > 12 ? 'Level the nose and add collective before you stop. Carry on to the pad.' : 'Down onto the pad, and cushion the last meter.'),
    gauge: (g, f) => ({ name: 'Time', text: s(f.time ?? 0), bad: f.time > 40 }),
  },
  tactical: {
    weigh: { Time: 2, Close: 1, 'Clean air': 1, Touchdown: 1 }, from: { x: BASE.x, z: BASE.z, up: 250, yaw: 0, speed: 20 },
    step(g, f, dt) {
      const h = g.heli, done = landing(g, f, dt, pad);
      if (h.grounded) return done;
      f.time = (f.time ?? 0) + dt; f.parts.Time = grade(f.time, 65, 140);
      worst(f, 'Close', far(h, pad), 220, 380); worst(f, 'Clean air', h.vrs, 0.05, 0.6);
      return false;
    },
    target: () => spotOn(pad, 'Land here', 2), zone: () => pad,
    brief: g => touchedDown(g.heli) || (g.heli.agl > 60 ? (pace(g.heli) < 10 ? 'Too slow to sink fast. Speed up to 60 km/h or more.' : far(g.heli, pad) > 200 ? 'Turn back towards the pad and stay close.' : 'Spiral down: bank, collective low, never below 40 km/h.') : 'Roll out towards the pad and slow down. Ease the sink before the speed is gone.'),
    gauge: (g, f) => ({ name: 'Time', text: s(f.time ?? 0), bad: f.time > 90, extra: ['From pad', Math.round(far(g.heli, pad)) + ' m'] }),
  },
  calm: {
    weigh: { Time: 1 }, from: { x: BASE.x, z: BASE.z - 80, up: 70, yaw: 0, load: 500, sway: 8 },
    step(g, f, dt) {
      if (!g.carry || g.heli.grounded || g.carry.onGround) { g.emit('respawn', 'The load has to stay in the air. From the top.'); g.placeAtPad(); return false; }
      f.time = (f.time ?? 0) + dt; f.angle = swing(g); f.held = f.angle < 5 ? (f.held ?? 0) + dt : 0;
      if (f.held < HOLD.calm) f.parts.Time = grade(f.time - f.held, 16, 55);
      f.note = `Calm after ${Math.round(f.time - f.held)} s.`;
      return f.held >= HOLD.calm;
    },
    target: () => null,
    brief: (g, f) => (f.held > 0.5 ? `Nearly still. Keep it there, ${Math.ceil(HOLD.calm - f.held)} s.` : 'As the load swings out, move that way until you are above it.'),
    gauge: (g, f) => ({ name: 'Swing', text: Math.round(f.angle ?? 0) + '°', bad: f.angle > 15, extra: ['Time', s(f.time ?? 0)] }),
  },
  ring: {
    weigh: { 'Height lost': 1 }, from: { x: BASE.x, z: BASE.z - 60, up: 260, yaw: 0, ring: true },
    step(g, f, dt) {
      const h = g.heli;
      f.top ??= h.y; f.lost = Math.max(f.lost ?? 0, f.top - h.y); f.parts['Height lost'] = grade(f.lost, 25, 110);
      f.clear = h.vrs < 0.02 && h.vy > -1.5 ? (f.clear ?? 0) + dt : 0;
      f.note = `Out after ${Math.round(f.lost)} m.`;
      return f.clear > 1;
    },
    target: () => null,
    brief: g => (g.heli.vrs > 0.02 ? 'Power up with right cyclic and left pedal, or nose forward with less collective.' : 'You are out. Stop the sink with collective.'),
    gauge: (g, f) => ({ name: 'Height lost', text: Math.round(f.lost ?? 0) + ' m', bad: f.lost > 55 }),
  },
  glide: {
    weigh: { Touchdown: 3, Sliding: 1 }, from: { x: BASE.x, z: BASE.z - 330, up: 122, yaw: Math.PI, speed: 26, dead: true },
    step(g, f) {
      const h = g.heli;
      if (touched(g, f)) { worst(f, 'Touchdown', f.sink, 2.5, 8); worst(f, 'Sliding', f.slide, 4, 15); f.note = `Touchdown at ${f.high.Touchdown.toFixed(1)} m/s.`; }
      return h.grounded && pace(h) < 1;
    },
    target: () => null,
    brief: g => { const h = g.heli; return h.grounded ? 'Down. Let it slide to a stop.' : h.agl > 40 ? 'Engine out. Collective low, and glide at about 80 km/h.' : h.agl > 8 ? 'Nose up now to trade speed for a slower sink.' : 'Level the nose and pull all the collective to cushion it.'; },
    gauge: g => ({ name: 'Rotor', text: Math.round(g.heli.rpm * 100) + '%', bad: g.heli.rpm < 0.85, extra: ['Sinking', Math.max(0, -g.heli.vy).toFixed(1) + ' m/s'] }),
  },
};

const fresh = () => ({ parts: {}, high: {}, mean: {} });

/** Puts a full, undamaged Mule where the lesson starts. In the air it waits for the player. */
function place(g, a) {
  const S = specOf(CRAFT), v = a.speed ?? 0, ground = groundHeight(a.x, a.z), air = a.y !== undefined || a.up !== undefined;
  const h = (g.heli = Object.assign(newHeli(a.x, a.y ?? ground + (a.up ?? 0), a.z, a.yaw, CRAFT), { cabin: a.cabin ?? 0, grounded: !air, vx: -Math.sin(a.yaw) * v, vz: -Math.cos(a.yaw) * v }));
  g.hook = { x: h.x, y: h.y, z: h.z, vx: h.vx, vy: 0, vz: h.vz }; g.carry = null; g.cargo = []; g.slack = 0; g.held = true;
  if (!air) return;
  if (a.load) {
    g.carry = { kind: 'crate', name: 'training weight', mass: a.load, ...LOADS.normal, home: { x: h.x, z: h.z }, x: h.x, y: h.y + 0.3 - T.lineLength - 1.28, z: h.z, vx: h.vx + a.sway, vy: 0, vz: h.vz, delivered: false, health: 100, lost: 0 };
    g.cargo = [g.carry]; Object.assign(g.hook, { y: g.carry.y + 1.2 });
  }
  const mass = massOf(h) + (a.load ? a.load + T.hookMass : 0);
  h.lever = mass * T.gravity / S.fullThrust / (v ? 1 + T.translationalLift : 1);
  if (a.ring) { h.vy = -9; h.vrs = 0.7; h.lever *= 0.7; }
  h.blade = h.lever; h.engineOut = !!a.dead;
  // Readouts for the frozen moment before the first step.
  h.agl = h.y - ground; h.torque = a.dead ? 0 : 0.6; h.power = a.dead ? 0 : powerNeeded(mass * T.gravity, v, h.vy, h.agl, S);
}
export function setUp(g) {
  g.craft = CRAFT; g.rig = LESSONS[g.current.id].from.load ? 'hook' : 'none';
  g.pad = null; g.field = fresh(); place(g, LESSONS[g.current.id].from);
}

/** The school lends a Mule. What the player had waits untouched until the lesson is over. */
export function borrow(g) {
  const { craft, fleet, rig, lastPad, map } = g, job = g.current?.id ?? null;
  g.stable(); g.loan = { craft, fleet, rig, lastPad, map, job }; g.map = 'valley'; g.movers = []; g.fleet = {}; g.lastPad = 'base'; g.carry = null;
}
export function giveBack(g) {
  const { craft, fleet, rig, lastPad, map } = g.loan;
  Object.assign(g, { craft, fleet, rig, lastPad, map, loan: null, heli: null, carry: null });
  g.placeAtPad(); Object.assign(g.heli, g.fleet[craft]);
}

/** The rules every lesson shares, in the shape field.js expects. */
export const lesson = {
  dark: () => 0,
  start: fresh,
  step(g, f, dt) {
    // A moment to breathe between the last thing asked and the grade.
    if (f.over !== undefined) { f.over += dt; return; }
    if (LESSONS[g.current.id].step(g, f, dt) === true) f.over = 0;
  },
  done: (g, f) => f.over > 1.2,
  care: total,
  result: (g, f) => { const names = Object.keys(LESSONS[g.current.id].weigh); return `Score ${Math.floor(total(g, f))}. ${names.length > 1 ? names.map(k => `${k} ${Math.round(f.parts[k] ?? 100)}`).join(', ') + '. ' : ''}${f.note ?? ''}`.trim(); },
  target: (g, f) => LESSONS[g.current.id].target(g, f),
  zone: (g, f) => LESSONS[g.current.id].zone?.(g, f) ?? null,
  brief: (g, f) => (f.over !== undefined ? 'Lesson complete.' : LESSONS[g.current.id].brief(g, f)),
  gauge: (g, f) => LESSONS[g.current.id].gauge(g, f),
};
