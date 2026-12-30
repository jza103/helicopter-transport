// The deep jungle: rain that sweeps across the map, a long line through a hole in the canopy,
// medicine on melting ice, and concrete for a bridge. Works on a Game; no rendering here.
import { TUNE as T } from './tuning.js';
import { DIG, VILLAGES, CHUTE, FORMS } from './jungle.js';
import { landHeight, groundHeight, smooth, hash } from './world.js';
import { discomfort } from './missions.js';
import { callOut } from './snow.js';

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const far = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const at = p => ({ x: p.x, z: p.z, y: groundHeight(p.x, p.z) });

/* ---- Rain ---- */
export const CELL_R = 190; // m, the radius of a downpour
const PACE = 9, TRIP = 3000, WEST = -1250; // m/s it drifts east, m it travels before it starts over, where it starts
/** The downpours on their way across the map. Each trip takes another line. */
const cells = t => [600, 2100].map((from, i) => { const s = from + t * PACE, n = Math.floor(s / TRIP); return { x: WEST + s % TRIP, z: -480 + 900 * hash(n * 3 + i, 4) + 60 * Math.sin(t / 60 + i) }; });
export const newRain = () => ({ here: 0, cells: [] });
/** `here` runs from 0 to 1: how hard it rains on the helicopter. Falling rain drags the air down with it. */
export function stepRain(g, dt) {
  const r = g.rain, h = g.heli;
  if (!g.place.rain) return;
  r.cells = g.current?.dry ? [] : cells(g.time); // a dry day, for work the rain would stop
  const want = Math.max(g.current?.storm ? 0.4 : 0, ...r.cells.map(c => 1 - smooth(CELL_R * 0.55, CELL_R, far(c, h))));
  r.here += (want - r.here) * Math.min(1, 0.7 * dt);
  if (g.options.wind !== 'off') {
    const hard = smooth(0.4, 1, r.here), t = g.time;
    g.wind.y -= T.rainSink * hard * smooth(3, 30, h.agl ?? 0);
    g.wind.x += hard * 1.6 * Math.sin(t * 0.7); g.wind.z += hard * 1.6 * Math.sin(t * 0.53 + 2);
  }
  if (r.here > 0.75 && (r.told ?? -999) < g.time - 120) { r.told = g.time; g.emit('hint', 'A downpour. The falling rain pushes you down, so keep some power in hand. It moves on eastward.'); }
}

/* ---- A long line through the canopy ---- */
const LOST = 90; // m from the hole where the crew starts talking you in
export function digBrief(g) {
  const c = g.carry;
  if (!c) return far(g.heli, DIG) < LOST && g.cargo.some(o => o.delivered) ? 'Climb until the hook is clear of the trees, then fetch the next load.' : g.current.brief;
  const off = far(c, DIG), low = c.y - landHeight(c.x, c.z), pace = Math.hypot(c.vx, c.vz), deep = low < 30;
  if (off > LOST) return low < 42 ? 'Climb until the load is above the treetops. The line is 45 m long.' : 'Fly to the temple that sticks out of the trees. The hole is at its foot, on the south side.';
  if (c.onGround && off < DIG.r) return 'Crew: “It is down. Let go.”';
  if (pace > 2 && off < 25) return 'Crew: “It is swinging. Wait until it hangs still.”';
  if (off > (deep ? 3.5 : 4)) return `Crew: “${Math.max(1, Math.round(off))} m ${callOut({ x: c.x, z: c.z, yaw: g.heli.yaw }, DIG)}.”`;
  return `Crew: “You are over the hole. Down ${Math.max(1, Math.round(low))} m.”`;
}

/* ---- Medicine on ice ---- */
const HAND_IN = 4, BOX = 70; // s, kg
const STOPS = [VILLAGES.fishers, VILLAGES.hills];
const landed = (g, p, r) => g.heli.grounded && g.heli.lever < 0.25 && far(g.heli, p) < r;
/** Hot at the river, cooler with height and in the rain. */
export const outside = g => 33 - Math.max(0, g.heli.y - 9) * 0.075 - 5 * g.rain.here;
export const medicine = {
  restart: true, dark: () => 0,
  start: () => ({ phase: 'load', stop: 0, held: 0, ice: 100 }),
  step(g, f, dt) {
    const h = g.heli;
    if (f.phase === 'load') {
      f.held = g.pad?.id === 'base' && h.lever < 0.25 ? f.held + dt : 0;
      if (f.held < HAND_IN) return;
      Object.assign(f, { phase: 'fly', held: 0 }); h.cabin = BOX; g.touchdown = 0;
      return g.emit('attach', 'Two cold boxes are on board. The ice is melting, so be on your way.');
    }
    const bump = Math.max(0, (g.touchdown ?? 0) - 1.2) * 6; g.touchdown = 0;
    f.ice -= (T.iceMelt * clamp((outside(g) - 5) / 28, 0.1, 1.2) + discomfort(g) * 0.5) * dt + bump;
    const s = STOPS[f.stop];
    f.held = landed(g, s, s.r + 1) ? f.held + dt : 0;
    if (f.held >= HAND_IN) {
      f.held = 0; f.stop++; h.cabin = BOX * (1 - f.stop / STOPS.length);
      if (f.stop < STOPS.length) g.emit('delivered', `The nurse at ${s.name} has the first box. The other one goes to ${STOPS[f.stop].name}.`);
    }
    if (f.ice <= 0) { h.cabin = 0; g.emit('job-failed', 'The ice is gone and the medicine is spoiled. Fresh boxes are waiting at the trading post.'); g.placeAtPad('base'); }
  },
  zone: (g, f) => (f.phase === 'load' ? { ...g.home, r: 9 } : STOPS[f.stop] ?? null),
  done: (g, f) => f.stop >= STOPS.length,
  care: (g, f) => clamp(f.ice, 0, 100),
  result(g, f) { g.heli.cabin = 0; return `${Math.round(clamp(f.ice, 0, 100))}% of the ice was left.`; },
  target: (g, f) => (f.phase === 'load' ? { ...g.home, label: 'Pick up the medicine' } : { ...at(STOPS[f.stop] ?? STOPS[1]), label: `Land at ${(STOPS[f.stop] ?? STOPS[1]).name}` }),
  brief(g, f) {
    if (f.phase === 'load') return f.held > 0 ? 'Stay down while they strap the boxes in.' : 'Land at the trading post and lower the collective. Two boxes of medicine must stay cold.';
    const s = STOPS[f.stop]; if (!s) return '';
    if (f.held > 0) return 'Stay down while the nurse takes the box.';
    if (far(g.heli, s) < 130) return 'Trees stand all around the village. Slow down above them, then come down into the open.';
    return outside(g) > 27 ? 'The ice melts fast in this heat. It is cooler higher up, but climbing takes time.' : 'It is cooler up here. Find the balance between height and speed.';
  },
  gauge: (g, f) => (f.phase === 'load' ? null : { name: 'Ice left', whole: true, text: `${Math.round(clamp(f.ice, 0, 100))}%`, bad: f.ice < 45, extra: ['Outside', `${Math.round(outside(g))} °C`] }),
};

/* ---- Concrete ---- */
export const SKIP = { empty: 110, full: 400, tall: 1.7 }; // kg, kg of concrete, m
const NEED = 330, LOW = 4.5; // kg in each form, m above it where most of it still goes in
const next = f => f.forms.find(o => o.fill < NEED) ?? null;
/** The form right under the skip, close enough to pour into. */
const under = (g, f) => { const c = g.cargo[0]; return c && f.forms.find(o => far(o, c) < o.w / 2 && c.y > o.top - 0.3 && c.y < o.top + LOW) || null; };
const spoil = (g, kg) => { g.run.spilt += kg; };
export const pour = {
  dark: () => 0,
  start: () => ({ forms: FORMS.map(o => ({ ...o, fill: 0 })), mix: 0, age: 0, open: false }),
  // On the ground the button hooks up and lets go. In the air it works the hatch.
  tool: g => !!g.carry && !g.carry.onGround,
  label: (g, f) => (f.open ? 'Stop pouring' : 'Pour'),
  ready: (g, f) => f.open || (f.mix > 0 && under(g, f)?.fill < NEED),
  button(g) { const f = g.field; if (!f.open && f.mix <= 0) return g.emit('miss', 'The skip is empty. Set it down under the mixer.'); f.open = !f.open; if (f.open) g.emit('release', ''); },
  step(g, f, dt) {
    const c = g.cargo[0]; if (!c) return;
    const home = c.onGround && far(c, CHUTE) < CHUTE.r;
    if (c.lost) { spoil(g, f.mix); Object.assign(f, { mix: 0, age: 0, open: false, rest: false }); }
    else if (home && next(f)) {
      if (f.age > 5) Object.assign(f, { mix: 0, age: 0, rest: false }); // what is left from the last round is washed out
      if (f.mix < SKIP.full) { f.mix = Math.min(SKIP.full, f.mix + T.pourRate * dt); if (f.mix === SKIP.full && g.carry) g.emit('attach', 'The skip is full. The concrete starts to set.'); }
      f.open = false;
    } else if (f.mix > 0) {
      f.age += dt;
      // A rest that sets on the way back, after its pier is full, was never needed.
      if (f.age > T.concreteSets) { const rest = f.rest; if (!rest) spoil(g, f.mix); f.mix = 0; f.open = false; if (!rest) g.emit('missed', 'The concrete has set in the skip and is wasted. Go back for a fresh load.'); }
    }
    // Two people on tag lines steady a skip that hangs close and quiet.
    const o = next(f), d = o && far(c, o);
    if (g.carry && o && d < 4.5 && c.y < o.top + LOW + 2 && Math.hypot(c.vx, c.vz) < 1.8) { c.vx += ((o.x - c.x) * 0.4 - c.vx * 0.4) * dt; c.vz += ((o.z - c.z) * 0.4 - c.vz * 0.4) * dt; }
    if (f.open) {
      const flow = Math.min(T.pourRate * dt, f.mix), o = under(g, f), into = o ? Math.min(flow, NEED - o.fill) : 0;
      f.mix -= flow; f.into = o;
      if (o) { const was = o.fill; o.fill += into; if (was < NEED && o.fill >= NEED) { f.open = false; f.rest = true; const left = f.forms.filter(o => o.fill < NEED).length; g.emit('delivered', left ? `That fills ${o.name}. ${left} to go.` : 'All three piers are poured. Bring the skip back to the mixer and let it go.'); } }
      spoil(g, flow - into);
      if (f.mix <= 0) { f.mix = 0; f.open = false; }
    }
    c.mass = SKIP.empty + f.mix;
  },
  zone: (g, f) => { const c = g.cargo[0], o = next(f); return g.carry && f.mix > 0 && o ? { x: o.x, z: o.z, r: o.w / 2, y: o.top } : g.carry || !o ? CHUTE : c && { x: c.x, z: c.z, r: CHUTE.r }; },
  done: (g, f) => !next(f) && !g.carry && !!g.cargo[0]?.onGround && far(g.cargo[0], CHUTE) < CHUTE.r * 2,
  care: () => null,
  result: g => `${Math.round(g.run.spilt)} kg of concrete spilled.`,
  target(g, f) {
    const c = g.cargo[0], o = next(f);
    if (!g.carry) return c && { x: c.x, z: c.z, y: c.y + 2, label: !o ? 'Skip' : 'Hook up the concrete skip' };
    return f.mix > 0 && o ? { x: o.x, z: o.z, y: o.top + 1, label: `Pour into ${o.name}` } : { ...CHUTE, y: CHUTE.y + 2, label: o ? 'Set it under the mixer' : 'Bring the skip back' };
  },
  brief(g, f) {
    const c = g.cargo[0], o = next(f);
    if (!c) return '';
    if (!g.carry) return !o ? 'Set the skip down by the mixer.' : f.mix < SKIP.full && far(c, CHUTE) < CHUTE.r ? 'The mixer is filling the skip.' : 'Hook up the skip of concrete. It is heavy now and light when you come back.';
    if (!o) return c.onGround ? 'Let go of the skip.' : 'Bring the empty skip back to the mixer.';
    if (f.open) return under(g, f) ? 'Pouring. Ease the collective down as the skip gets lighter.' : 'You are spilling. Stop pouring!';
    if (f.mix <= 0) return 'The skip is empty. Set it down under the mixer for more.';
    if (c.onGround && far(c, CHUTE) < CHUTE.r) return f.mix < SKIP.full ? 'Stay there while the mixer fills the skip.' : 'Full. Lift it straight up and carry it to the ring.';
    if (far(c, o) > 14) return `Take it to ${o.name}. Pour before it sets.`;
    if (Math.hypot(c.vx, c.vz) > 1.8) return 'Let the swing die down first.';
    if (far(c, o) > o.w / 2) return `Crew: “${Math.max(1, Math.round(far(c, o)))} m ${callOut({ x: c.x, z: c.z, yaw: g.heli.yaw }, o)}.”`;
    return c.y > o.top + LOW ? `Crew: “Right above it. Down ${Math.round(c.y - o.top - 2)} m.”` : 'Crew: “There. Pour!”';
  },
  gauge: (g, f) => ({ name: 'Concrete', whole: true, text: `${Math.round(f.mix)} kg`, bad: f.age > T.concreteSets - 25 && f.mix > 0, extra: f.mix > 0 && f.age > 0 ? ['Sets in', `${Math.max(0, Math.ceil(T.concreteSets - f.age))} s`] : ['Piers left', `${f.forms.filter(o => o.fill < NEED).length}`] }),
};
export const POUR_NEED = NEED;
