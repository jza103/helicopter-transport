// The pilot license course: the flying of the FAA's practical test for the private helicopter rating (FAA-S-ACS-15), flown
// on the training airfield. Each maneuver is a drill of the practice area (practice.js), so the coach, the slow motion and
// the controls taken over all work here too. Works on a Game; no rendering in here.
import { TUNE as T } from './tuning.js';
import { massOf } from './flight.js';
import { FIELD_Y, SCHOOL_PAD, HOVER_SPOT, FAR_PAD, STEEP_SPOT, TALL_SPOT, CLEARING, PINNACLE, MAST, ROAD_Z } from './airfield.js';

const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), { abs, hypot, max, min, round, sin, cos, sqrt, atan, atan2, PI } = Math;
const DEG = 180 / PI, off = (a, b) => atan2(sin(a - b), cos(a - b));
const FT = 0.3048, KT = 1852 / 3600;
const feet = v => v * FT, knots = v => v * KT;
const len = v => `${+v.toFixed(2)} m`, spd = v => `${+(v * 3.6).toFixed(2)} km/h`, deg = v => `${round(v)}°`;
const far = (a, b) => hypot(a.x - b.x, a.z - b.z), pace = h => hypot(h.vx, h.vz);
const agl = h => h.y - FIELD_Y;
/** Compass heading of a yaw, 0 to 359, where 0 is north. */
export const compass = yaw => ((round(-yaw * DEG) % 360) + 360) % 360;
const yawOf = (dx, dz) => atan2(-dx, -dz);

/* ---- What is judged ----
 * Each criterion keeps the worst it has been off, and on which leg. `limit` is in the units of the rules (m, m/s, radians).
 */
const CRITERIA = {
  height: { name: 'Height', say: (v, sign) => `${len(v)} ${sign > 0 ? 'high' : 'low'}`, lim: len, how: 'Set the power for the leg, then look out and hold the attitude. Check the height often, and answer small errors with small collective.' },
  speed: { name: 'Speed', say: (v, sign) => `${spd(v)} ${sign > 0 ? 'fast' : 'slow'}`, lim: spd, how: 'Speed is set by the attitude. Put the horizon in its place, wait, and correct by a little. Nose down is faster.' },
  heading: { name: 'Heading', say: (v, sign) => `${deg(v * DEG)} to the ${sign > 0 ? 'left' : 'right'}`, lim: v => deg(v * DEG), how: 'Pick something far ahead and hold the nose on it with the pedals. Every change of collective needs pedal.' },
  track: { name: 'Track', say: v => `${len(v)} off the line`, lim: len, how: 'Look far along the line and correct early with a small bank. Into a crosswind the nose may point a little upwind.' },
  position: { name: 'Position', say: v => `${len(v)} off the spot`, lim: len, how: 'Look far ahead, not at the spot. Stop any drift at once with a small push and take it out again.' },
  touchdown: { name: 'Touchdown spot', say: v => `${len(v)} from the spot`, lim: len, how: 'Stop in a steady hover right over the spot before you go down, and come down straight.' },
  sink: { name: 'Touchdown', say: v => `at ${v.toFixed(1)} m/s`, lim: v => `${v.toFixed(1)} m/s`, how: 'Cushion the landing: add a little collective just before the skids touch.' },
  bank: { name: 'Bank', say: (v, sign) => `${deg(v * DEG)} too ${sign > 0 ? 'steep' : 'shallow'}`, lim: v => deg(v * DEG), how: 'Roll in smoothly, then hold the picture of the horizon across the window. Add collective as you bank.' },
  torque: { name: 'Torque', say: v => `${round((v + 1) * 100)}%`, lim: v => `${round((v + 1) * 100)}%`, how: 'Pull the collective up slowly, and stop at full torque.' },
  rotor: { name: 'Rotor speed', say: (v, sign) => `${round(v * 100)}% too ${sign > 0 ? 'high' : 'low'}`, lim: v => `${round(v * 100)}%`, how: 'Without the engine, collective down keeps the rotor turning. Only pull it for the cushion at the end.' },
  floor: { name: 'Lowest height', say: v => `${len(v)} too low`, lim: () => 'none', how: 'Act at the first shudder and sink: forward cyclic, or right cyclic and left pedal, before the height is gone.' },
};
const KEYS = Object.keys(CRITERIA);

/** One thing measured at this moment: how far it is from what it should be. It is smoothed, so that one gust is no fault. */
function judge(f, key, off, limit, dt, leg) {
  const s = (f.soft ??= {}); s[key] = s[key] === undefined ? off : s[key] + (off - s[key]) * min(1, 2.5 * dt);
  const v = s[key], c = (f.crit[key] ??= { worst: 0, sign: 1, limit, leg, ratio: 0 }), ratio = abs(v) / limit;
  f.now[key] = { off: v, limit };
  if (ratio > c.ratio) Object.assign(c, { worst: abs(v), sign: v < 0 ? -1 : 1, limit, leg, ratio });
}
/** Records a single figure, such as how hard a touchdown was. */
function mark(f, key, value, limit, leg) { delete f.soft?.[key]; judge(f, key, value, limit, 1, leg); }

/* ---- Paths ----
 * A path is drawn like a turtle walks: straight ahead, or round a turn. Heights and speeds run smoothly from one end of a
 * piece to the other. `tol` is what is judged on a piece, as limits.
 */
const STEP = 4;
export function path(from, pieces) {
  let { x, z } = from, yaw = from.yaw ?? 0, h = from.h, v = from.v ?? 0;
  const out = [{ x, z, h, v, yaw, k: 0, tol: pieces[0].tol ?? {}, leg: pieces[0].leg ?? '' }];
  for (const p of pieces) {
    const turn = (p.turn ?? 0) / DEG, length = p.turn ? abs(turn) * p.r : p.go, n = max(1, Math.ceil(length / STEP)), h0 = h, v0 = v, h1 = p.h ?? h, v1 = p.v ?? v;
    for (let i = 1; i <= n; i++) {
      const u = i / n;
      yaw += turn / n; x += -sin(yaw - turn / n / 2) * length / n; z += -cos(yaw - turn / n / 2) * length / n;
      h = h0 + (h1 - h0) * u; v = p.speed ? p.speed((1 - u) * length) : v0 + (v1 - v0) * u;
      out.push({ x, z, h, v, yaw, k: turn / length, tol: p.tol ?? {}, leg: p.leg ?? '', say: p.say, skip: p.skip && u * length < p.skip, flag: p.flag });
    }
  }
  return out;
}
/** The nearest point ahead on a path. It only moves forward, so that a loop cannot jump. */
function along(P, at, h) {
  let best = at, d = far(h, P[at]);
  for (let i = at + 1; i < min(P.length, at + 20); i++) { const e = far(h, P[i]); if (e < d) { d = e; best = i; } }
  return best;
}
/** How far beside the path the helicopter is, measured across it. */
const beside = (h, p) => (h.x - p.x) * cos(p.yaw) - (h.z - p.z) * sin(p.yaw);

/* ---- The stages a maneuver is made of ----
 * Each has `step(g, f, s, dt)`, true when it is over, `want(g, f, s)` for the coach, and `at` for the marker.
 */
const heightTo = (h, y, down = 1.5, up = 1.5) => clamp((y - agl(h)) * 0.6, -down, up);
const towardsSpot = (h, p, most = 2.5) => { const d = far(h, p) || 1, v = min(most, d * 0.5); return { vx: (p.x - h.x) / d * v, vz: (p.z - h.z) / d * v }; };

/** How the coach flies at speed: bank for the turn and back to the line, nose down or up for the speed. The nose comes round with the bank by itself. */
function cruise(g, p, v, curve, climb) {
  const h = g.heli, most = g.spec.maxTilt, ground = max(6, pace(h)), course = yawOf(h.vx, h.vz), turn = ground * curve + 0.7 * off(p.yaw + clamp(atan(beside(h, p) / (ground * 2.5)), -0.5, 0.5), course);
  const bank = clamp(atan(ground * turn / T.gravity), -0.6, 0.6), drag = (g.spec.linearDrag + 0.6 * g.spec.flatPlateArea * h.airspeed) * h.airspeed / (massOf(h) * T.gravity * most);
  return { vx: h.vx, vz: h.vz, climb, turn: clamp(T.gravity * Math.tan(h.roll) / ground + 1.2 * off(course, h.yaw), -0.7, 0.7), lean: { fwd: clamp(drag * cos(h.roll) + (v - h.airspeed) * 0.1, -0.6, 0.9), right: -bank / most }, load: massOf(h) * (1 / cos(h.roll) - 1), most: 1, down: false };
}

/** Hold still over a spot. Nothing is judged until the helicopter has arrived there. */
const hoverAt = (at, high, secs, o = {}) => ({
  at: { ...at, h: high }, leg: o.leg ?? 'hover', say: o.say ?? `Hover at ${len(high)} over the spot, ${secs} s.`, secs,
  step(g, f, s, dt) {
    const h = g.heli, tol = f.tol(o.tol ?? {}), yaw = o.yaw ?? 0;
    const arrived = far(h, at) < (tol.position ?? 2) && abs(agl(h) - high) < (tol.height ?? 1.5) && pace(h) < 1.2 && abs(off(h.yaw, yaw)) < (tol.heading ?? 0.3);
    if (!s.in) { s.held = arrived ? (s.held ?? 0) + dt : 0; if (s.held > 0.7) { s.in = true; s.t = 0; f.soft = {}; } return false; }
    if (tol.position) judge(f, 'position', far(h, at), tol.position, dt, this.leg);
    if (tol.height) judge(f, 'height', agl(h) - high, tol.height, dt, this.leg);
    if (tol.heading) judge(f, 'heading', off(h.yaw, yaw), tol.heading, dt, this.leg);
    return (s.t += dt) >= secs;
  },
  want: g => ({ ...towardsSpot(g.heli, at, 1.5), climb: heightTo(g.heli, high, 1, 1.2), yaw: o.yaw ?? 0, most: 0.3, down: false }),
});
/** Turn all the way round over a spot, and stop on the same heading. */
const turnAt = (at, high, way, o = {}) => ({
  at: { ...at, h: high }, leg: o.leg ?? `${way > 0 ? 'left' : 'right'} turn`, say: `Turn all the way round to the ${way > 0 ? 'left' : 'right'}, and stop where you started.`,
  step(g, f, s, dt) {
    const h = g.heli, tol = f.tol(o.tol ?? {});
    s.last ??= h.yaw; s.sweep = (s.sweep ?? 0) + off(h.yaw, s.last) * way; s.last = h.yaw;
    judge(f, 'position', far(h, at), tol.position, dt, this.leg); judge(f, 'height', agl(h) - high, tol.height, dt, this.leg);
    const still = abs(h.yawV) < 0.08;
    s.held = s.sweep > PI * 2 - 0.45 && still ? (s.held ?? 0) + dt : 0;
    if (s.held < 1.2) return false;
    mark(f, 'heading', (s.sweep - PI * 2) * way, tol.heading, this.leg); return true;
  },
  want: (g, f, s) => { const left = PI * 2 - (s.sweep ?? 0), h = g.heli, w = towardsSpot(h, at, 2.5); return { ...w, climb: heightTo(g.heli, high, 1, 1.2), yaw: 0, turn: way * clamp(left * 0.9, -0.15, 0.15), most:  0.3 }; },
});
/** Set down on a spot, gently. `power` is false when the engine has stopped. */
const landOn = (at, o = {}) => ({
  at: { ...at, h: 0 }, leg: o.leg ?? 'landing', say: o.say ?? 'Come down straight and set it on the spot.',
  step(g, f, s, dt) {
    const h = g.heli, tol = f.tol(o.tol ?? {});
    if (!h.grounded) { s.sink = max(0, -h.vy); if (tol.heading) judge(f, 'heading', off(h.yaw, o.yaw ?? 0), tol.heading, dt, this.leg); return false; }
    if (s.down === undefined) { s.down = 0; if (tol.touchdown) mark(f, 'touchdown', far(h, at), tol.touchdown, this.leg); if (tol.sink) mark(f, 'sink', s.sink ?? 0, tol.sink, this.leg); if (tol.heading) judge(f, 'heading', off(h.yaw, o.yaw ?? 0), tol.heading, 1, this.leg); }
    s.down += dt; return h.lever < 0.2 && pace(h) < 0.4 && s.down > 0.5;
  },
  want(g) {
    const h = g.heli, d = far(h, at), high = agl(h) - (at.up ?? 0);
    return { ...towardsSpot(h, at, 1), climb: d > 0.8 && high > 1 ? 0 : -clamp(high * 0.3, 0.25, 1), yaw: o.yaw ?? 0, down: h.grounded, most: 0.3 };
  },
});
/** Fly along a path. `face` holds the nose one way, for hover taxiing. `end` is how near the end it has to be, in m. */
const fly = (P, o = {}) => ({
  P, leg: P[1]?.leg ?? '', at: P.at(-1), say: o.say,
  step(g, f, s, dt) {
    const h = g.heli, i = (s.i = along(P, s.i ?? 0, h)), p = P[i], tol = f.tol(p.tol);
    if (!p.skip) {
      if (tol.height) judge(f, 'height', agl(h) - p.h, tol.height, dt, p.leg);
      // Beyond the ends of the path there is no line to be beside.
      if (tol.track && i > 0 && i < P.length - 1) judge(f, 'track', beside(h, p), tol.track, dt, p.leg);
      if (tol.speed) judge(f, 'speed', h.airspeed - p.v, tol.speed, dt, p.leg);
      if (tol.heading) judge(f, 'heading', off(h.yaw, o.face ?? p.yaw), tol.heading, dt, p.leg);
      if (tol.bank) judge(f, 'bank', h.roll * Math.sign(p.k) - (p.tol.banked ?? 0), tol.bank, dt, p.leg);
      if (tol.torque !== undefined) judge(f, 'torque', max(0, h.torque - 1), tol.torque, dt, p.leg);
    }
    const end = P.at(-1), left = (P.length - 1 - i) * STEP;
    // Flown past the end counts as there, or a wide pass would leave the maneuver open for good.
    const past = (h.x - end.x) * -sin(end.yaw) + (h.z - end.z) * -cos(end.yaw) > 0;
    return left <= (o.end ?? 6) && (o.slow ? far(h, end) < (o.near ?? 8) && pace(h) < o.slow : far(h, end) < (o.near ?? 8) || past);
  },
  want(g, f, s) {
    const h = g.heli, i = s.i ?? 0, p = P[i], ahead = P[min(P.length - 1, i + max(2, round(max(5, pace(h) * 1.4) / STEP)))], end = P.at(-1);
    // Airspeed is what counts, so into the wind it flies slower over the ground.
    let dx = ahead.x - h.x, dz = ahead.z - h.z; const d = hypot(dx, dz) || 1; dx /= d; dz /= d;
    const v = i >= P.length - 4 ? min(far(h, end) * 0.25, max(1, p.v)) : max(o.crawl ?? 1.2, ahead.v + g.wind.x * dx + g.wind.z * dz);
    const soon = P[min(P.length - 1, i + 3)], rise = (soon.h - p.h) / (3 * STEP) * max(pace(h), 1), climb = clamp(rise + (p.h - agl(h)) * 0.7, -(o.sink ?? 5), o.climb ?? 5);
    if (o.face === undefined && pace(h) > 8 && ahead.v > 8) return cruise(g, P[min(P.length - 1, i + 2)], ahead.v, soon.k, climb);
    // Taxiing slowly, it steps straight back to the line.
    const back = o.face === undefined ? 0 : clamp(beside(h, p) * 0.8, -0.8, 0.8);
    return { vx: dx * v - back * cos(p.yaw), vz: dz * v + back * sin(p.yaw), climb, yaw: o.face ?? (pace(h) > 4 ? yawOf(h.vx, h.vz) : yawOf(dx, dz)), most: o.face === undefined ? 0.9 : 0.35, fast: o.face === undefined, down: false };
  },
});

/* ---- Autorotation ---- */
const GLIDE = 23, ENGINE_BACK = 12; // m/s, and m above the ground where the power returns
/** No engine: glide to the spot, flare, and stop in a hover there once the power is back. */
const glideTo = (P, spot, o = {}) => ({
  P, leg: 'glide', at: { ...spot, h: 1.5 }, say: 'Collective down and hold the glide speed. Flare low down. The power comes back just above the ground.',
  step(g, f, s, dt) {
    const h = g.heli, tol = f.tol(o.tol);
    if (!s.cut) { s.cut = true; h.engineOut = true; g.emit('coach', 'Engine out.'); }
    s.i = along(P, s.i ?? 0, h);
    if (agl(h) > 30) {
      judge(f, 'speed', h.airspeed - GLIDE, tol.speed, dt, 'glide'); judge(f, 'rotor', h.rpm - 1, tol.rotor, dt, 'glide');
      if (o.by && agl(h) < o.by && !s.rolled) { s.rolled = true; mark(f, 'heading', off(h.yaw, o.yaw), tol.heading, 'rolling out'); }
    } else if (h.engineOut) judge(f, 'rotor', min(0, h.rpm - 0.75), tol.rotor, dt, 'flare');
    if (h.engineOut && agl(h) < ENGINE_BACK) { h.engineOut = false; g.emit('coach', 'Power back. Stop in a hover.'); }
    return !h.engineOut && agl(h) < 6 && pace(h) < 1.5;
  },
  want(g, f, s) {
    const h = g.heli, d = far(h, spot);
    if (agl(h) > 40) {
      const q = P[min(P.length - 1, (s.i ?? 0) + 10)];
      return { ...cruise(g, P[min(P.length - 1, (s.i ?? 0) + 3)], GLIDE, q.k, 0), lever: h.rpm > 1.02 ? 0.3 : 0.04 };
    }
    if (h.engineOut) return { ...towardsSpot(h, spot, 6), climb: 0, yaw: h.yaw, most: 0.9, lever: agl(h) < 22 ? clamp((-h.vy - 4) * 0.08, 0.05, 0.5) : 0.04 };
    return { ...towardsSpot(h, spot, 6), climb: heightTo(h, 1.5, 2, 2), yaw: h.yaw, most: 0.9 };
  },
});
/** The end of an autorotation: a steady hover, not far from the spot. */
const settle = (spot, o) => ({
  at: { ...spot, h: 1.5 }, leg: 'hover', say: 'Hold the hover.',
  step(g, f, s, dt) { const h = g.heli; s.t = pace(h) < 1.5 && agl(h) < 6 ? (s.t ?? 0) + dt : 0; if (s.t < 2) return false; mark(f, 'position', far(h, spot), f.tol(o.tol).position, 'the end'); return true; },
  want: g => ({ vx: 0, vz: 0, climb: heightTo(g.heli, 1.5), yaw: g.heli.yaw, most: 0.4 }),
});

/* ---- The maneuvers ----
 * `limits` of the checkride come from the ACS where it gives a number. `own` names the ones that are the game's, because it gives none.
 */
const HOVER_TOL = { height: feet(2.5), position: feet(4), heading: 10 / DEG };
const LOW = feet(5), PATTERN = feet(500), CLIMB = feet(300), AIRTAXI = feet(30);
const CRUISE = knots(60), TURN = 30 / DEG;
const ALT = feet(100), KN10 = knots(10), KN5 = knots(5);

const P0 = SCHOOL_PAD, HS = HOVER_SPOT;
const ground = (p, yaw = 0) => ({ x: p.x, z: p.z, up: p.up ?? 0, yaw, ground: true });
const hovering = (p, up = LOW, yaw = 0) => ({ x: p.x, z: p.z, up: up + (p.up ?? 0), yaw });
const flying = (x, z, up, yaw, speed) => ({ x, z, up, yaw, speed });

const square = () => {
  const c = [HS, { x: HS.x, z: HS.z - 20 }, { x: HS.x + 20, z: HS.z - 20 }, { x: HS.x + 20, z: HS.z }, HS], names = ['forward', 'sideways to the right', 'backwards', 'sideways to the left'];
  const out = [hoverAt(HS, LOW, 2, { tol: HOVER_TOL, say: 'Hover over the corner. Then fly the square with the nose north all the time.' })];
  names.forEach((name, i) => {
    const a = c[i], b = c[i + 1], yaw = yawOf(b.x - a.x, b.z - a.z);
    out.push(fly(path({ ...a, yaw, h: LOW, v: 0.9 }, [{ go: 20, v: 1.5, tol: { height: feet(2.5), track: feet(4), heading: 10 / DEG }, leg: name }]), { face: 0, end: 3, near: 2.5, slow: 1.2, say: `Fly ${name}.`, crawl: 0.8 }));
    out.push(hoverAt(b, LOW, 1.5, { tol: HOVER_TOL, say: 'Stop over the corner.' }));
  });
  return out;
};
const pattern = () => {
  const climbing = { speed: KN10, track: 45 }, level = { height: ALT, speed: KN10, track: 45 };
  return path({ x: 0, z: 250, yaw: 0, h: LOW, v: 3 }, [
    { go: 250, h: 40, v: CRUISE, tol: { track: 15 }, leg: 'takeoff' },
    { go: 600, h: PATTERN, tol: { track: 20 }, leg: 'the climb' },
    { turn: 90, r: 330, tol: level, skip: 60, leg: 'the crosswind turn' }, { turn: 90, r: 330, tol: level, leg: 'the turn downwind' },
    { go: 1150, tol: level, leg: 'downwind' },
    { turn: 90, r: 330, h: CLIMB, v: knots(50), tol: { track: 45 }, leg: 'the base turn' }, { turn: 90, r: 330, h: feet(260), tol: { track: 45 }, leg: 'the turn to final' },
    { go: 550, h: LOW, speed: d => min(knots(50), sqrt(2 * 0.55 * d) + 0.8), tol: { track: feet(30), height: feet(40) }, leg: 'final' },
  ]);
};
const approachTo = (spot, from, high, v, tol, leg) => path({ x: spot.x, z: spot.z + from, yaw: 0, h: high, v }, [{ go: from, h: LOW + (spot.up ?? 0), speed: d => min(v, sqrt(2 * 0.55 * d) + 0.8), tol, leg }]);
const climbOut = (from, o = {}) => path({ ...from, yaw: from.yaw ?? 0, h: from.h ?? LOW, v: 2 }, [
  { go: o.run ?? 160, h: o.up ?? 12, v: o.v ?? knots(40), tol: { track: o.track ?? 10, heading: 10 / DEG }, leg: 'the departure' },
  { go: 420, h: CLIMB, v: o.v ?? CRUISE, skip: o.skip ?? 30, tol: { track: 12, speed: o.speed ?? KN10, torque: o.torque }, leg: 'the climb' },
]);

const AIR = [...path({ x: P0.x, z: P0.z, yaw: 0, h: AIRTAXI, v: 2 }, [{ go: 40, v: 8, tol: {}, leg: 'the start' }, { go: P0.z - FAR_PAD.z - 100, tol: { height: feet(10), track: 6 }, leg: 'the way' }, { go: 60, v: 2, tol: { height: feet(10), track: 6 }, leg: 'slowing down' }])];
const AROUND = (() => { const r = 150; return path({ x: MAST.x + r, z: MAST.z + 100, yaw: 0, h: PATTERN, v: 18 }, [{ go: 100, tol: {}, leg: 'the entry' }, { turn: 360, r, tol: { height: ALT, speed: KN10, track: feet(100) }, leg: 'around the mast' }, { go: 60, tol: {}, leg: 'leaving' }]); })();
const STURNS = (() => { const r = 130, t = { height: ALT, speed: KN10, track: feet(100) }; return path({ x: -400, z: ROAD_Z + 100, yaw: 0, h: PATTERN, v: 18 }, [{ go: 100, tol: {}, leg: 'the entry' }, { turn: -180, r, tol: t, leg: 'the first half circle' }, { turn: 180, r, tol: t, leg: 'the second half circle' }, { turn: -180, r, tol: t, leg: 'the third half circle' }, { go: 60, tol: {}, leg: 'leaving' }]); })();

const clearingIn = path({ x: CLEARING.x, z: CLEARING.z + 220, yaw: 0, h: feet(150), v: 14 }, [{ go: 195, h: feet(110), v: 5, tol: {}, leg: 'the approach' }, { go: 25, h: feet(100), v: 1.5, tol: {}, leg: 'over the trees' }]);
const pinnacleTop = { x: PINNACLE.x, z: PINNACLE.z, up: PINNACLE.up };
const autoStraight = path({ x: 0, z: 420, yaw: 0, h: PATTERN, v: GLIDE }, [{ go: 420, tol: {} }]);
const autoTurn = path({ x: 240, z: -100, yaw: 0, h: feet(800), v: GLIDE }, [{ go: 30, tol: {} }, { turn: 180, r: 120, tol: {} }, { go: 320, tol: {} }]);

/**
 * id, where it belongs in the test (`ref`), and what it is. `limits` lists what is shown to the student, `start` where it
 * begins and `stages` what is flown.
 */
const M = [
  ['lcVertical', 'Vertical takeoff and landing', 'IV.A', 'Hovering', 'Lift off to a 5 ft hover over the pad, hold it, and set it down again where you started.', () => ground(P0), () => [hoverAt(P0, LOW, 12, { tol: HOVER_TOL, say: `Lift off gently and hover at ${len(LOW)} over the pad.` }), landOn(P0, { tol: { touchdown: feet(4), heading: 10 / DEG, sink: 0.9 } })], ['Touchdown speed'],
    ['Look far ahead. Raise the collective slowly until the skids feel light, and feed in left pedal as you do.', 'Catch the first drift with a small push, and take it straight out again.', 'Hold the height with tiny moves of the collective.', 'To land, stop completely over the spot, then lower the collective slowly and keep looking ahead. Do not look down.']],
  ['lcTurns', 'Hovering turns', 'IV.B', 'Hovering', 'Turn a full circle to the left and one to the right while you stay over the spot at 5 ft.', () => hovering(HS), () => [hoverAt(HS, LOW, 2, { tol: HOVER_TOL }), turnAt(HS, LOW, 1, { tol: HOVER_TOL }), turnAt(HS, LOW, -1, { tol: HOVER_TOL })], [],
    ['Start the turn with a little pedal and hold the rate steady and slow.', 'The wind pushes differently on every side of the turn. Keep correcting with the cyclic.', 'Start to stop a little early: take the pedal out about 30° before the end.']],
  ['lcTaxi', 'Hover taxi square', 'IV.B', 'Hovering', 'Fly a square of 65 ft sides at 5 ft: forward, sideways, backwards and sideways again, with the nose north all the way.', () => hovering(HS), square, [],
    ['Keep it at walking pace. Faster is harder to stop.', 'Look along the side you are flying, and glance at the ground for height.', 'Start to slow before each corner, and stop there before you go on.']],
  ['lcAirTaxi', 'Air taxi', 'IV.C', 'Hovering', 'Taxi to the far pad at 30 ft and stop over it. Quicker than a hover taxi, and high enough to stay out of the dust.', () => hovering(P0), () => [fly(AIR, { end: 10, near: 8, slow: 2.5 }), hoverAt(FAR_PAD, AIRTAXI, 2, { tol: { height: feet(10) }, say: 'Stop over the far pad.' })], ['Track'],
    ['Climb to 30 ft and then hold it. Watch the altimeter as the speed builds.', 'Pick the far pad and fly straight to it.', 'Ease the nose up early, so that you arrive at walking pace.']],
  ['lcPattern', 'Traffic pattern', 'III.C', 'Airport work', 'Take off north, fly the left-hand circuit at 500 ft and 60 kt, and come down the final approach to a hover.', () => hovering({ x: 0, z: 250 }), () => { const P = pattern(); return [fly(P, { end: 8, near: 12, slow: 3 }), hoverAt({ x: 0, z: 250 }, LOW, 2, { tol: {}, say: 'Stop in a hover over the runway.' })]; }, ['Track'],
    ['Take off and climb straight ahead. Turn once you are near the height you want.', 'Crosswind and downwind are level at 500 ft and 60 kt. Set the attitude and the power and leave them.', 'Abeam the touchdown point, start to think about coming down. Lower the collective on the base turn.', 'On final, hold the approach angle with the collective and the speed with the cyclic, and slow gradually.']],
  ['lcTakeoff', 'Normal takeoff and climb', 'V.A', 'Takeoffs', 'From a hover, accelerate along the runway and climb at 60 kt.', () => hovering({ x: 0, z: 300 }), () => [hoverAt({ x: 0, z: 300 }, LOW, 2, { tol: HOVER_TOL, say: 'Hover at the start of the runway first.' }), fly(climbOut({ x: 0, z: 300 }), { end: 30, near: 20 })], ['Track'],
    ['Stabilize in the hover and check the power.', 'Move the nose forward a little and hold height as the speed comes. Expect the shudder and the extra lift.', 'Climb at 60 kt: the attitude sets the speed, the collective the climb. Stay over the centerline.']],
  ['lcMaxPerf', 'Maximum performance takeoff', 'V.C', 'Takeoffs', 'There are trees right ahead. Climb over them steeply, without pulling more than full torque, then climb at 60 kt.', () => ground(TALL_SPOT), () => [hoverAt(TALL_SPOT, LOW, 1, { tol: {} }), fly(climbOut(TALL_SPOT, { run: 60, up: 27, v: knots(40), speed: KN5, torque: 0.02, skip: 70 }), { end: 30, near: 20, climb: 4 })], ['Track', 'Torque limit'],
    ['Plan the way out before you lift.', 'Pull up steadily to full power and hold it there, and tip the nose only a little forward.', 'Do not trade height for speed until you are clear of the trees.']],
  ['lcApproach', 'Normal approach', 'V.B', 'Landings', 'Come down a normal approach angle and arrive in a hover over the spot.', () => flying(0, 800, CLIMB, 0, CRUISE * 0.8), () => [fly(approachTo({ x: 0, z: 250 }, 550, CLIMB, CRUISE * 0.8, { height: feet(35), track: feet(30) }, 'final'), { end: 3, near: 3, slow: 2 }), hoverAt({ x: 0, z: 250 }, LOW, 3, { tol: { position: feet(4) }, say: 'Arrive and hold.' })], ['Height on the approach', 'Track'],
    ['Start down where the spot is at a normal angle, about 10°.', 'Lower the collective and keep the apparent speed over the ground to a brisk walk as it comes nearer.', 'As the extra lift of speed goes, add collective, so that you arrive in a hover and not below it.']],
  ['lcSteep', 'Steep approach', 'V.D', 'Landings', 'Come down steeply, at no more than 15°, to a hover over the spot.', () => flying(STEEP_SPOT.x, STEEP_SPOT.z + 240, feet(210), 0, 10), () => [fly(approachTo(STEEP_SPOT, 240, feet(210), 10, { height: feet(20), track: feet(20) }, 'the approach'), { end: 3, near: 3, slow: 2, sink: 3 }), hoverAt(STEEP_SPOT, LOW, 3, { tol: { position: feet(4) }, say: 'Arrive and hold.' })], ['Height on the approach', 'Track'],
    ['Go slower than on a normal approach, and begin higher.', 'Sink slowly: less than about 500 ft/min, or you fly into your own downwash.', 'Start adding power early. A steep approach needs it sooner.']],
  ['lcGoAround', 'Go-around', 'V.E', 'Landings', 'Fly the approach until you are told to go around. Then climb away at once.', () => flying(0, 800, CLIMB, 0, CRUISE * 0.8), () => [goAround()], [],
    ['When it is called, do it at once: collective up, then a little forward to gain speed.', 'Feed in pedal with the power.', 'Keep the track over the runway.']],
  ['lcConfined', 'Confined area', 'V.F', 'Confined and pinnacle', 'Come in over the trees into the clearing, land on the middle, then climb out straight up and away.', () => flying(CLEARING.x, CLEARING.z + 220, feet(150), 0, 14), () => [fly(clearingIn, { end: 3, near: 4, slow: 2.5 }), hoverAt(CLEARING, feet(100), 1, { tol: {}, say: 'Stop over the clearing, above the treetops.' }), landOn(CLEARING, { tol: { touchdown: 3, sink: 0.9 }, say: 'Come straight down into the clearing.' }), hoverAt(CLEARING, LOW, 2, { tol: {}, say: 'Lift off again to a hover.' }), hoverAt(CLEARING, feet(100), 1, { tol: {}, say: 'Straight up until you are above the trees.' }), fly(climbOut({ ...CLEARING, h: feet(100) }, { run: 80, up: feet(140), track: 12 }), { end: 40, near: 25 })], ['Touchdown spot', 'Touchdown speed', 'Track'],
    ['Look the place over before you go in: where the trees are, and where you will leave.', 'Keep height until you are nearly over the clearing, then come down gently and slowly.', 'Watch the tail. Do not drift backwards.']],
  ['lcPinnacle', 'Pinnacle', 'V.G', 'Confined and pinnacle', 'Land on top of the pinnacle, lift off and fly away from it.', () => flying(PINNACLE.x, PINNACLE.z + 240, feet(200), 0, 12), () => [fly(approachTo({ ...pinnacleTop, up: PINNACLE.up }, 240, feet(200), 12, { track: feet(20) }, 'the approach'), { end: 3, near: 3, slow: 2, sink: 3 }), landOn(pinnacleTop, { tol: { touchdown: 2, sink: 0.9 } }), hoverAt(pinnacleTop, PINNACLE.up + LOW, 2, { tol: {}, say: 'Lift off to a hover.' }), fly(path({ x: PINNACLE.x, z: PINNACLE.z, yaw: 0, h: PINNACLE.up + LOW, v: 2 }, [{ go: 400, h: PINNACLE.up + feet(100), v: CRUISE, tol: {}, leg: 'leaving' }]), { end: 40, near: 30 })], ['Touchdown spot', 'Touchdown speed', 'Track'],
    ['Approach into the wind if you can, and keep the speed a little longer than over flat ground.', 'Keep the spot in the same place in the window all the way down.', 'Leaving, gain speed before you lose any height.']],
  ['lcRunning', 'Shallow approach and running landing', 'V.H', 'Landings', 'As for a heavy helicopter that cannot hover: come in flat, touch down still moving, and slide to a stop on the runway.', () => flying(0, 640, feet(100), 0, 16), () => [fly(path({ x: 0, z: 640, yaw: 0, h: feet(100), v: 16 }, [{ go: 300, h: 1.2, v: 7, tol: { track: 4, heading: 10 / DEG, height: feet(20) }, leg: 'the approach' }, { go: 50, h: 0, v: 4, tol: { track: 4, heading: 10 / DEG }, leg: 'the touchdown' }]), { end: 12, near: 30 }), rollOut()], ['Track', 'Height on the approach', 'Touchdown speed'],
    ['Come in flat, about 5°, and keep some speed.', 'Ease the sink to almost nothing just before the ground, and let the skids touch level and straight.', 'Keep the nose along the runway with the pedals and lower the collective gently as it slides.']],
  ['lcQuickStop', 'Quick stop', 'VI.A', 'Performance', 'Fly fast and low down the runway, then stop quickly without climbing or turning.', () => flying(0, 330, 14, 0, knots(45)), () => [fly(path({ x: 0, z: 330, yaw: 0, h: 14, v: knots(45) }, [{ go: 150, tol: { heading: 10 / DEG, height: 5, speed: knots(10), track: 10 }, leg: 'the run' }]), { end: 4, near: 12 }), quickStop()], ['Height', 'Speed', 'Track'],
    ['Lower the collective and bring the nose up together, so that the speed goes and the height stays.', 'Feed in pedal as the collective comes down.', 'As it stops, level the nose and add collective to catch it in a hover.']],
  ['lcSteepTurns', 'Steep turns', 'extra', 'Extra practice', 'A full circle to the left and then one to the right at 30° of bank. This is on the airplane test, not on the helicopter one.', () => flying(0, 300, PATTERN, 0, CRUISE), () => [steep(1), steep(-1)], ['Height', 'Speed', 'Bank'],
    ['Look outside at the horizon, and glance at height and speed.', 'Roll in smoothly, add a little collective and back cyclic as the bank builds.', 'Start to roll out about 15° before your heading.']],
  ['lcAround', 'Turns around a point', 'handbook', 'Ground reference', 'Fly a circle around the mast at 500 ft, the same distance from it all the way, though the wind pushes you.', () => flying(MAST.x + 150, MAST.z + 100, PATTERN, 0, 18), () => [fly(AROUND, { end: 10, near: 40 })], ['Track', 'Height', 'Speed'],
    ['Bank more where the wind carries you along, less where it holds you back.', 'Keep the mast at the same place in the side window.']],
  ['lcSTurns', 'S-turns across a road', 'handbook', 'Ground reference', 'Half circles of the same size, one side of the road and then the other, crossing it level each time.', () => flying(-400, ROAD_Z + 100, PATTERN, 0, 18), () => [fly(STURNS, { end: 10, near: 40 })], ['Track', 'Height', 'Speed'],
    ['Cross the road with wings level, then roll straight into the turn the other way.', 'Change the bank with the wind, so that each half circle is the same size.']],
  ['lcAuto', 'Straight-in autorotation', 'VI.B', 'Autorotation', 'The engine stops at 500 ft. Glide to the spot at 45 kt, flare, and end in a hover. The power comes back just above the ground.', () => flying(0, 420, PATTERN, 0, GLIDE), () => [glideTo(autoStraight, { x: 0, z: 40 }, { tol: { speed: KN10, rotor: 0.15 } }), settle({ x: 0, z: 40 }, { tol: { position: feet(200) } })], ['Rotor speed'],
    ['Collective down at once, and right pedal to keep the nose straight.', 'Hold the glide speed with the cyclic and the rotor speed with the collective.', 'Low down, ease the nose up to slow, then level it and use the collective to cushion.']],
  ['lcAutoTurn', 'Autorotation with a turn', 'VI.C', 'Autorotation', 'The engine stops flying away from the spot. Turn back in the glide, and be lined up by 300 ft.', () => flying(240, -100, feet(800), 0, GLIDE), () => [glideTo(autoTurn, { x: 0, z: 190 }, { tol: { speed: KN10, rotor: 0.15, heading: 20 / DEG }, by: CLIMB, yaw: PI }), settle({ x: 0, z: 190 }, { tol: { position: feet(200) } })], ['Rotor speed', 'Heading at roll out'],
    ['Collective down first, then turn. A steeper bank makes the turn shorter but spins the rotor faster.', 'Roll out with the spot ahead by 300 ft, and hold the glide speed.', 'Then flare and cushion, as on a straight one.']],
  ['lcHoverFail', 'Engine failure in a hover', 'VIII.A', 'Emergencies', 'Hover at 5 ft. At some moment the engine stops. Keep the nose straight and set it down.', () => ground(P0), () => [failHover()], ['Touchdown speed'],
    ['Right pedal at once: the torque is gone.', 'Do not lower the collective. Hold it as you settle, then pull it up to cushion.', 'Keep it level over the ground, with no drift.']],
  ['lcVortex', 'Vortex ring recovery', 'VIII.E', 'Emergencies', 'You are sinking fast into your own downwash at 1400 ft. Get out, and be flying again by 1000 ft.', () => flying(0, 0, feet(1400), 0, 0), () => [recover()], [],
    ['Sinking, slow and shaking: do not pull more collective.', 'Nose forward and lower the collective to fly out of it, or right cyclic with power and left pedal.', 'Once the speed is back, stop the sink with collective.']],
];

/** A stage of its own for the maneuvers that are more than a path. */
function goAround() {
  const inbound = approachTo({ x: 0, z: 250 }, 550, CLIMB, CRUISE * 0.8, { track: feet(30) }, 'final');
  const stage = fly(inbound);
  return {
    ...stage, leg: 'final', say: 'Fly the approach.', at: { x: 0, z: 250, h: LOW },
    step(g, f, s, dt) {
      const h = g.heli;
      s.call ??= feet(70 + Math.random() * 80);
      if (!s.out) {
        stage.step(g, f, s, dt);
        if (agl(h) > s.call) return false;
        s.out = { x: h.x, z: h.z, h: agl(h), low: agl(h), t: 0, up: null }; g.emit('coach', 'Go around!'); g.emit('good', 'Go around!');
        s.climb = fly(path({ x: h.x, z: h.z, yaw: 0, h: agl(h), v: pace(h) }, [{ go: 380, h: CLIMB, v: CRUISE, tol: {}, leg: 'the go-around' }]));
        s.cs = {}; return false;
      }
      const o = s.out; o.t += dt; o.low = min(o.low, agl(h));
      if (o.up === null && h.vy > 0.8) { o.up = o.t; }
      if (o.t > 8 && o.up === null) mark(f, 'floor', max(0.1, o.low), 0.01, 'the go-around');
      judge(f, 'height', min(0, agl(h) - (o.h - f.tol({ height: feet(30) }).height)), f.tol({ height: feet(30) }).height, dt, 'the go-around');
      if (far(h, o) > 150) judge(f, 'track', h.x, f.tol({ track: 10 }).track, dt, 'the go-around');
      s.climb.step(g, f, s.cs, dt);
      if (agl(h) < o.h + feet(100) || h.airspeed < CRUISE - f.tol({ speed: KN10 }).speed) return false;
      judge(f, 'speed', min(0, h.airspeed - CRUISE), f.tol({ speed: KN10 }).speed, 1, 'the go-around'); return true;
    },
    want: (g, f, s) => (s.out ? s.climb.want(g, f, s.cs) : stage.want(g, f, s)),
  };
}
function rollOut() {
  return {
    at: { x: 0, z: 240, h: 0 }, leg: 'the slide', say: 'Keep it straight, lower the collective and let it slide to a stop.',
    step(g, f, s, dt) {
      const h = g.heli;
      if (!h.grounded) { s.sink = max(0, -h.vy); return false; }
      if (!s.down) { s.down = true; mark(f, 'sink', s.sink ?? 0, f.tol({ sink: 1.2 }).sink, 'the touchdown'); }
      judge(f, 'heading', off(h.yaw, 0), f.tol({ heading: 10 / DEG }).heading, dt, this.leg); judge(f, 'track', h.x, f.tol({ track: 4 }).track, dt, this.leg);
      return pace(h) < 0.4 && h.lever < 0.25;
    },
    want: g => (g.heli.grounded ? { vx: 0, vz: -3, climb: -0.5, yaw: 0, down: true, most: 0.2, lean: { fwd: 0, right: 0 } } : { vx: -g.heli.x * 0.1, vz: -4, climb: -0.4, yaw: 0, most: 0.3 }),
  };
}
function quickStop() {
  return {
    at: { x: 0, z: 60, h: 14 }, leg: 'the stop', say: 'Stop now! Hold the height and the nose.',
    step(g, f, s, dt) {
      const h = g.heli; s.top ??= agl(h);
      judge(f, 'heading', off(h.yaw, 0), f.tol({ heading: 10 / DEG }).heading, dt, this.leg); judge(f, 'height', agl(h) - s.top, f.tol({ height: 6 }).height, dt, this.leg); judge(f, 'track', h.x, f.tol({ track: 12 }).track, dt, this.leg);
      s.t = (s.t ?? 0) + dt; s.calm = pace(h) < 1.5 ? (s.calm ?? 0) + dt : 0;
      if (s.calm < 1.5) return s.t > 45;
      return true;
    },
    want: (g, f, s) => { const h = g.heli; return { vx: 0, vz: 0, climb: clamp((14 - agl(h)) * 0.6, -1.5, 1.5), yaw: 0, most: 0.55, fast: false }; },
  };
}
/** A full circle at a held bank, and out again on the heading it began with. What is flown is the bank, not a line. */
function steep(way) {
  const name = way > 0 ? 'left' : 'right';
  return {
    at: { x: 0, z: -900, h: PATTERN }, leg: `the ${name} turn`, say: `Roll into a ${name} turn with 30° of bank. All the way round, and roll out on the same heading.`,
    step(g, f, s, dt) {
      const h = g.heli, course = yawOf(h.vx, h.vz);
      s.from ??= 0; s.last ??= course; s.sweep = (s.sweep ?? 0) + off(course, s.last) * way; s.last = course;
      judge(f, 'height', agl(h) - PATTERN, f.tol({ height: ALT }).height, dt, this.leg);
      judge(f, 'speed', h.airspeed - CRUISE, f.tol({ speed: KN10 }).speed, dt, this.leg);
      // Rolling in and out has no bank to hold yet.
      if (s.sweep > 0.9 && s.sweep < PI * 2 - 0.7) judge(f, 'bank', h.roll * way - TURN, f.tol({ bank: 5 / DEG }).bank, dt, this.leg);
      s.calm = s.sweep > PI * 2 - 0.6 && abs(h.roll) < 0.16 && abs(h.yawV) < 0.1 ? (s.calm ?? 0) + dt : 0;
      if (s.calm < 1) return false;
      mark(f, 'heading', off(h.yaw, s.from), f.tol({ heading: 10 / DEG }).heading, 'rolling out'); return true;
    },
    want(g, f, s) {
      const h = g.heli, course = yawOf(h.vx, h.vz), left = PI * 2 - (s.sweep ?? 0), most = g.spec.maxTilt;
      const bank = left > 0.4 ? way * TURN : clamp(off(s.from ?? 0, h.yaw) * 1.5, -TURN, TURN);
      const drag = (g.spec.linearDrag + 0.6 * g.spec.flatPlateArea * h.airspeed) * h.airspeed / (massOf(h) * T.gravity * most);
      return { vx: h.vx, vz: h.vz, climb: heightTo(h, PATTERN, 3, 3), turn: clamp(T.gravity * Math.tan(h.roll) / max(8, pace(h)) + (left > 0.4 ? off(course, h.yaw) : off(s.from ?? 0, h.yaw)), -0.7, 0.7), lean: { fwd: clamp(drag * cos(h.roll) + (CRUISE - h.airspeed) * 0.1, -0.6, 0.9), right: -bank / most }, load: massOf(h) * (1 / cos(h.roll) - 1), most: 1, down: false };
    },
  };
}
function failHover() {
  const hover = hoverAt(P0, LOW, 60, { tol: HOVER_TOL, say: 'Hover over the pad and wait for it.' });
  return {
    at: { ...P0, h: LOW }, leg: 'the failure', say: hover.say,
    step(g, f, s, dt) {
      const h = g.heli;
      if (!s.cut) {
        hover.step(g, f, s, dt); if (!s.in) return false;
        s.when ??= 3 + Math.random() * 7;
        if (s.t < s.when) return false;
        s.cut = { x: h.x, z: h.z }; h.engineOut = true; f.crit = {}; f.soft = {}; g.emit('coach', 'Engine out!'); g.emit('good', 'Engine out!'); return false;
      }
      judge(f, 'heading', off(h.yaw, 0), f.tol({ heading: 10 / DEG }).heading, dt, this.leg);
      if (!h.grounded) { s.sink = max(0, -h.vy); return false; }
      if (s.down === undefined) { s.down = 0; mark(f, 'sink', s.sink ?? 0, f.tol({ sink: 2 }).sink, 'the touchdown'); mark(f, 'position', far(h, s.cut), f.tol({ position: 2 }).position, 'the touchdown'); }
      s.down += dt; return s.down > 1.5 && pace(h) < 0.5;
    },
    want(g, f, s) {
      if (!s.cut) return hover.want(g);
      const h = g.heli, high = agl(h);
      return { vx: 0, vz: 0, climb: 0, yaw: 0, most: 0.25, lever: h.grounded ? 0 : h.vy < -0.8 ? min(1, h.lever + 0.1) : h.lever };
    },
  };
}
function recover() {
  return {
    at: { x: 0, z: -200, h: feet(1200) }, leg: 'the recovery', say: 'Fly out of it: nose forward, less collective.',
    step(g, f, s, dt) {
      const h = g.heli; s.low = min(s.low ?? agl(h), agl(h));
      const floor = feet(1000); if (agl(h) < floor) mark(f, 'floor', floor - agl(h), 0.5, 'the recovery'); else f.crit.floor ??= { worst: 0, sign: 1, limit: 0.5, ratio: 0, leg: 'the recovery' };
      s.clear = h.vrs < 0.02 && h.vy > -1.5 && h.airspeed > 8 ? (s.clear ?? 0) + dt : 0;
      return s.clear > 1.5;
    },
    want: g => ({ vx: -sin(g.heli.yaw) * 20, vz: -cos(g.heli.yaw) * 20, climb: g.heli.vrs > 0.05 || pace(g.heli) < 9 ? -1 : 0, yaw: g.heli.yaw, most: 0.8, fast: true }),
  };
}

/* ---- The drill shape practice.js expects ---- */
const LIMITS = { checkride: 1, wider: 2 };
export const limitsText = wide => (wide ? 'twice the checkride limits' : 'checkride limits');
const stageNow = f => f.stages[f.stage] ?? f.stages.at(-1);
const own = f => (f.own ??= f.stages.map(() => ({})));
const markAt = (p, g) => ({ x: p.x, z: p.z, y: FIELD_Y + (p.h ?? 0) });

/** The figures that stand beside the helicopter: what is judged now, the one nearest its limit first. */
function readings(g, f) {
  const h = g.heli, out = Object.entries(f.now ?? {}).map(([k, v]) => [k, abs(v.off) / v.limit, v]).sort((a, b) => b[1] - a[1]);
  const show = ([k, , v]) => [CRITERIA[k].name, k === 'height' ? `${len(agl(h))} (${v.off > 0 ? '+' : '−'}${len(abs(v.off))})` : k === 'speed' ? `${spd(h.airspeed)}` : k === 'heading' ? `${compass(h.yaw)}°` : k === 'bank' ? deg(abs(h.roll) * DEG) : k === 'torque' ? `${round(h.torque * 100)}%` : k === 'rotor' ? `${round(h.rpm * 100)}%` : len(abs(v.off)), abs(v.off) > v.limit];
  return out.slice(0, 2).map(show);
}
const limitList = crit => Object.entries(crit).map(([k, c]) => (k === 'floor' ? 'recover by 304.8 m' : `${CRITERIA[k].name.toLowerCase()} ±${CRITERIA[k].lim(c)}`)).join(', ');

function review(g, f) {
  const done = Object.entries(f.crit), failed = done.filter(([, c]) => c.ratio > 1).sort((a, b) => b[1].ratio - a[1].ratio);
  const mean = done.reduce((n, [, c]) => n + min(1, c.ratio), 0) / max(1, done.length);
  const score = failed.length ? max(0, round(74 - 12 * (failed[0][1].ratio - 1) - 4 * (failed.length - 1))) : round(100 - 20 * mean);
  const tips = failed.map(([k, c]) => [40 + min(50, 10 * c.ratio), `${CRITERIA[k].name} was ${k === 'floor' ? CRITERIA[k].say(c.worst) : CRITERIA[k].say(c.worst, c.sign)} on ${c.leg}${k === 'floor' ? '' : `, and the limit is ${CRITERIA[k].lim(c.limit)}`}. ${CRITERIA[k].how}`]);
  const well = done.filter(([, c]) => c.ratio < 0.6).map(([k]) => `${CRITERIA[k].name.toLowerCase()} well inside the limit`);
  return { exact: true, score, tips, well, text: failed.length ? `Not within limits: ${failed.map(([k]) => CRITERIA[k].name.toLowerCase()).join(', ')}` : 'Everything within limits' };
}

const rules = ([id, name, ref, group, about, from, stages, ownLimits, how]) => ({
  id, name, ref, group, about, course: true, rig: 'none', fresh: true, leash: 1600, ownLimits,
  levels: [{ wide: false }, { wide: true }], tell: l => limitsText(l.wide),
  from, how, signs: ['The message tells you which leg you are on.', 'The two readouts beside the helicopter show what is nearest its limit. Red is outside it.'],
  at: f => (f.goal ??= { x: 0, z: 0 }),
  set(g, f) { const k = f.level.wide ? LIMITS.wider : LIMITS.checkride; f.stages = stages(); f.stage = 0; f.own = null; f.crit = {}; f.now = {}; f.soft = {}; f.tol = t => Object.fromEntries(Object.entries(t).filter(([k]) => k !== 'banked').map(([key, v]) => [key, v * k])); f.goal = null; aim(f); },
  step(g, f, dt) {
    const stage = stageNow(f), s = own(f)[f.stage]; f.now = {};
    if (!stage.step(g, f, s, dt)) { aim(f); return false; }
    f.soft = {}; if (++f.stage >= f.stages.length) { f.stage--; return true; }
    g.emit('delivered', stageNow(f).say ?? ''); aim(f); return false;
  },
  review, sofar: review,
  live(g, f) {
    const stage = stageNow(f), s = own(f)[f.stage] ?? {}, p = stage.P?.[s.i ?? 0];
    const where = p?.leg ? `${p.leg[0].toUpperCase()}${p.leg.slice(1)}` : stage.say ?? '';
    const bad = Object.entries(f.now ?? {}).filter(([, v]) => abs(v.off) > v.limit * 0.85).sort((a, b) => abs(b[1].off) / b[1].limit - abs(a[1].off) / a[1].limit)[0];
    const fix = bad && fixFor(bad[0], bad[1].off);
    if (p) return `${where}: ${len(p.h)}${p.v > 5 ? `, ${spd(p.v)}` : ''}${fix ? `. ${fix}` : '.'}`;
    return fix ?? stage.say ?? '';
  },
  gauge(g, f) {
    const [a, b] = readings(g, f), h = g.heli;
    if (!a) return { name: 'Height', text: len(agl(h)), bad: false, extra: ['Heading', `${compass(h.yaw)}°`] };
    return { name: a[0], text: a[1], bad: a[2], ...(b && { extra: [b[0], b[1]] }) };
  },
  target: f => ({ ...markAt(stageNow(f).at, null), label: `${stageNow(f).at.h ? `Fly here at ${len(stageNow(f).at.h)}` : 'Land here'}` }),
  zone: f => { const a = stageNow(f).at; return { x: a.x, z: a.z, r: stageNow(f).P ? 6 : 1.2 }; },
  want: (g, f) => stageNow(f).want(g, f, own(f)[f.stage]),
  stages,
});
const aim = f => { const stage = stageNow(f), s = own(f)[f.stage], p = stage.P?.[min(stage.P.length - 1, (s.i ?? 0) + 15)] ?? stage.at; Object.assign((f.goal ??= {}), { x: p.x, z: p.z }); };
const fixFor = (k, v) => ({
  height: v > 0 ? 'Come down a little.' : 'Climb a little.', speed: v > 0 ? 'Slower: nose up a little.' : 'Faster: nose down a little.',
  heading: v > 0 ? 'Nose right a little.' : 'Nose left a little.', track: v > 0 ? 'Move left, back to the line.' : 'Move right, back to the line.',
  position: 'Back over the spot.', bank: v > 0 ? 'Less bank.' : 'More bank.', torque: 'Ease off the collective.', rotor: v > 0 ? 'Rotor fast: raise the collective a little.' : 'Rotor slow: collective down.',
}[k] ?? '');

export const COURSE_RULES = Object.fromEntries(M.map(m => [m[0], rules(m)]));
/** The stages of a maneuver afresh, for drawing the line that is flown. */
export const lineOf = id => COURSE_RULES[id].stages();
export const COURSE = M.map(([id, name, ref, group, about]) => ({ id, ref, group, kind: 'practice', course: true, map: 'airfield', title: name, about, needs: [], medal: {}, rig: 'none' }));
/** What the checkride judges on each maneuver, as text for the screen. */
export const standardsOf = id => STANDARDS[id];
const STANDARDS = {
  lcVertical: 'Hover height ±0.76 m, position ±1.22 m, heading ±10°, touchdown within 1.22 m.',
  lcTurns: 'Height ±0.76 m, position ±1.22 m, and each turn stopped within 10°.',
  lcTaxi: 'Height ±0.76 m, ground track ±1.22 m, heading ±10°.',
  lcAirTaxi: 'Height ±3.05 m.',
  lcPattern: 'Height ±30.48 m, airspeed ±18.52 km/h.',
  lcTakeoff: 'Airspeed ±18.52 km/h, over the centerline.',
  lcMaxPerf: 'Airspeed ±9.26 km/h in the climb, no more than 102% torque.',
  lcApproach: 'Arrive at the spot within 1.22 m.',
  lcSteep: 'An angle of no more than 15°, and arrive within 1.22 m.',
  lcGoAround: 'A climb without delay, airspeed ±18.52 km/h.',
  lcConfined: 'No number is given: the game asks for the touchdown within 3 m.',
  lcPinnacle: 'No number is given: the game asks for the touchdown within 2 m.',
  lcRunning: 'No number is given: the game asks for heading ±10°, within 4 m of the centerline, and a gentle touchdown.',
  lcQuickStop: 'Heading ±10°.',
  lcSteepTurns: 'From the airplane test, with less bank: height ±30.48 m, airspeed ±18.52 km/h, bank 30° ±5°.',
  lcAround: 'Not on the test. The game asks for height ±30.48 m, airspeed ±18.52 km/h and 30.48 m from the circle.',
  lcSTurns: 'Not on the test. The game asks for height ±30.48 m, airspeed ±18.52 km/h and 30.48 m from the path.',
  lcAuto: 'Glide speed ±18.52 km/h, and end in a hover within 60.96 m of the spot.',
  lcAutoTurn: 'Glide speed ±18.52 km/h, lined up by 91.44 m, and end within 60.96 m of the spot.',
  lcHoverFail: 'Heading ±10°.',
  lcVortex: 'Recovered above 304.8 m.',
};
/** What the test asks for that this game cannot show. */
export const NOT_HERE = ['Paperwork and knowledge: pilot papers, weather, airspace, planning a cross-country flight, performance figures and human factors.', 'The walk-around, starting the engine and shutting it down.', 'Radio calls, light signals and airport signs.', 'Slope operations: the skids touch at one point here, so landing one skid first cannot be practiced.', 'Taxiing and rolling takeoffs on wheels.', 'Navigation by map and instruments, diversion and being lost.', 'Failures that are not in the game: the tail rotor, systems, low rotor speed with power, dynamic rollover, ground resonance and low G.'];
