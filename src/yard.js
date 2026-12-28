// The rigging yard beside the sawmill: four loads to learn on, and two cranes that lift them in place of a helicopter.
// The pilot clips on the straps, steps back and has the crane lift, and sees at once how the load hangs. Then it comes down
// again and something can be changed, as often as it takes. How a load hangs is worked out in rigging.js.
// Works on a Game; there is no rendering here.
import { TUNE as T } from './tuning.js';
import { CRANES, MILL, RIG_YARD } from './terrain.js';
import { groundHeight } from './world.js';
import { gapTo } from './foot.js';
import { advice, hangs, nextStep, onLoad, atPoint, pointName, shapeOf, strapsOn, strip, tie, usedParts } from './rigging.js';

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const far = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const UP = { x: 0, y: 1, z: 0 };
/** Degrees off level: what counts as done, and what a medal takes. */
export const BAR = { pass: 12, silver: 8, gold: 4 };
/** The four loads, in the order they teach. `straps` are on already: two at one end, two at the other. */
export const LOADS = [
  { kind: 'bench', name: 'saw bench', mass: 520, straps: [2, 2, 2.6, 2.6] },
  { kind: 'engine', name: 'diesel engine', mass: 780 },
  { kind: 'windows', name: 'window frames', mass: 460, straps: [2.2, 2.2, 2.2, 2.2], frail: true },
  { kind: 'beam', name: 'winch beam', mass: 1800 },
];
const about = c => LOADS.find(o => o.kind === c.kind);
const HIGH = 1.5, SLACK = -0.4; // m the load comes up, and how far below that the crane starts to pull
const CLEAR = 1.4, NEAR = 9; // m from a load that is safe, and from where the crane serves it
const LOOK = 2.5; // s it hangs before anyone says what they think of it
const IDLE = 6; // m, a hook with nothing to do

const onJob = g => g.current?.kind === 'yard';
/** Parked close enough to walk to every load. */
export const inYard = g => onJob(g) && g.heli.grounded && far(g.heli, RIG_YARD) < 38;
const passed = c => (c.best ?? 99) <= BAR.pass;
const allPassed = g => g.cargo.every(passed);
const airborne = f => f.phase !== 'ground';
/** What each crane carries, in kg. */
const shares = c => c.sling.shares.map(k => k * c.mass);

/* ---- What the pilot can do away from the straps ---- */
/** The crane, for a pilot who is not at a strap: up when the load is ready, down when it hangs. */
export function yardWork(g) {
  const w = g.walk, f = g.field, c = f?.c; if (!onJob(g) || !w || !c) return null;
  const it = (label, act, ready = false) => ({ d: 2, label, act, ready });
  if (f.phase === 'up' || f.phase === 'hang') return it('Lower it', g => { g.field.phase = 'down'; g.emit('click-off', ''); }, f.phase === 'hang' && f.told);
  if (f.phase === 'down' || gapTo(c, w) > NEAR) return null;
  if (!strapsOn(c)) return null;
  return gapTo(c, w) < CLEAR ? it('Step back', g => g.emit('miss', 'Nobody stands beside a load that goes up. Step back a little first.')) : it('Lift it', lift, true);
}
function lift(g) {
  const f = g.field, c = f.c;
  if (shapeOf(c).hooks > 1 && usedParts(c).length < 2) return g.emit('miss', 'The other crane has nothing to pull on. Give each crane its own two straps, at two different places.');
  Object.assign(f, { phase: 'up', up: SLACK, hung: 0, told: false }); c.held = true; c.tries++; c.said = '';
  g.emit('crane', '');
}

/* ---- Verdicts ---- */
/** What was wrong with the last lift, in words, or nothing. The first fault is the one to fix first. */
function fault(c) {
  const s = c.sling, more = c.tries > 3 ? ' ' + nextStep(c) : '';
  if (strapsOn(c) < 3) return 'With so few straps it turns and slips. Use all four.';
  if (about(c).frail && s.steep < T.flatStrap) return `The straps pull at only ${Math.round(s.steep)}°. That flat, they pull harder and squeeze the frames together. Longer straps pull more upright.`;
  if (s.tilt <= BAR.gold) return '';
  const why = shapeOf(c).hooks > 1 ? twoHooks(c) : `The end on the longer way down sinks. ${advice(c)}`;
  return `It hangs ${hangs(c)}. ${c.kind === 'bench' ? benchWhy(c) : why}${more}`;
}
const benchWhy = c => (Math.abs(c.sling.up.x) > Math.abs(c.sling.up.z) ? advice(c) : 'The end on the longer straps hangs low. This load balances in its middle, so all four straps have to be equally long.');
const twoHooks = c => (Math.abs(c.sling.up.x) > Math.abs(c.sling.up.z) * 1.5 ? advice(c) : `The straps clip on higher at the winch. Shorten the straps at the ${c.sling.up.z > 0 ? usedNames(c)[0] : usedNames(c)[1]}, or lengthen the others.`);
const usedNames = c => { const u = usedParts(c), p = shapeOf(c).parts; return [p[u[0]], p[u.at(-1)]]; };
/** Too much for one of the two cranes, or a balance point that is not between them. */
function overload(c) {
  if (c.sling.rings.length < 2) return '';
  if (c.sling.tips) return 'The balance point is not between the two cranes, so it would tip over. One crane has to pull on each side of it.';
  const kg = shares(c), most = Math.max(...kg), end = usedNames(c)[kg.indexOf(most)];
  return most <= T.craneLimit ? '' : `The crane at the ${end} would carry ${Math.round(most / 10) * 10} kg, and it lifts ${T.craneLimit} at most. The closer a crane is to the balance point, the more it carries, so move its straps away from it, or the other crane’s closer.${c.tries > 3 ? ' Try the winch and the last joint.' : ''}`;
}

/* ---- The job ---- */
export const yard = {
  dark: () => 0,
  start(g) {
    for (const c of g.cargo) { const o = about(c); strip(c); if (o.straps) c.straps = [...o.straps]; tie(c); Object.assign(c, { yaw: Math.PI / 2, held: false, tries: 0, said: '', best: undefined, leanV: { x: 0, y: 0, z: 0 } }); }
    return { c: g.cargo[0], phase: 'ground', up: SLACK, hung: 0, told: false, hooks: CRANES.map(p => ({ x: p.x, y: p.y + IDLE, z: p.z + 5 })) };
  },
  step(g, f, dt) {
    // On the ground the cranes turn to whichever load the pilot walks up to.
    if (!airborne(f) && g.walk) f.c = g.cargo.reduce((a, b) => (gapTo(b, g.walk) < gapTo(a, g.walk) - 0.3 ? b : a), f.c);
    if (f.phase === 'up' || f.phase === 'down') this.hoist(g, f, dt);
    for (const c of g.cargo) swing(c, c === f.c ? f : null, dt);
    if (f.phase === 'hang') this.watch(g, f, dt);
    this.hooks(f, dt);
    g.run.tilt = Math.max(0, ...g.cargo.map(c => c.best ?? 0));
  },
  hoist(g, f, dt) {
    const c = f.c, was = f.up; f.up += (f.phase === 'up' ? 1 : -1) * T.craneSpeed * dt;
    // The alarm goes off while the crane takes the weight, before anything leaves the ground.
    if (f.phase === 'up' && was < -0.05 && f.up >= -0.05) { const why = overload(c); if (why) { c.said = why; f.phase = 'down'; g.emit('alarm', why); return; } }
    if (f.phase === 'up' && was < 0 && f.up >= 0 && about(c).frail && c.sling.steep < T.flatStrap) g.emit('creak', '');
    if (f.up >= HIGH) { f.up = HIGH; f.phase = 'hang'; }
    if (f.up <= SLACK) { f.up = SLACK; f.phase = 'ground'; c.held = false; if (was > SLACK) g.emit('release', ''); }
    if (c.held) { c.y = groundHeight(c.x, c.z) + Math.max(0, f.up); c.vy = 0; }
  },
  /** Hanging: does it slip, and once it has swung out, how good is it? */
  watch(g, f, dt) {
    const c = f.c, { tilt } = c.sling, few = strapsOn(c) < 3; f.hung += dt;
    const slide = Math.max(tilt > T.slipTilt ? 0.6 + (tilt - T.slipTilt) / 20 : 0, few ? 0.5 : 0);
    c.slip = clamp(c.slip + (slide || -1) / T.slipTime * dt, 0, 1);
    if (c.slip >= 1) {
      c.said = `It slid out of its straps, because it hung ${tilt < 1 ? 'on too few of them' : `${hangs(c)}`}. ${few ? 'Use all four.' : advice(c)}`;
      strip(c); Object.assign(c, { held: false, grace: 1, vx: 0, vy: 0, vz: 0 }); Object.assign(f, { phase: 'ground', up: SLACK }); return g.emit('missed', c.said);
    }
    if (f.told || f.hung < LOOK) return;
    f.told = true; const bad = fault(c), fits = !few && !(about(c).frail && c.sling.steep < T.flatStrap), first = !passed(c);
    if (fits && tilt <= BAR.pass) c.best = Math.min(c.best ?? 99, tilt);
    c.said = bad; const done = first && passed(c);
    if (!bad) g.emit('good', done ? `Level. ${LESSON[c.kind]}` : ''); else if (done) g.emit('good', 'Good enough to fly with. For a better medal, get it closer to level.');
    if (done && allPassed(g)) g.emit('delivered', 'All four loads hang well.');
  },
  hooks(f, dt) {
    const c = f.c, s = c.sling, two = s?.rings.length > 1;
    const near = Math.abs(c.x - CRANES[0].x) <= Math.abs(c.x - CRANES[1].x) ? 0 : 1;
    // The beam lies with its winch towards one crane, and each takes the end on its own side.
    const goal = s && (two ? s.rings.map(r => onLoad(c, r)).sort((a, b) => a.x - b.x) : [near, 1 - near].map(k => (k === 0 ? onLoad(c, s.ring) : null)));
    f.hooks.forEach((h, k) => {
      const p = CRANES[k], want = goal?.[k] ?? { x: p.x, y: p.y + IDLE, z: p.z + 5 }, on = !!goal?.[k], d = Math.hypot(want.x - h.x, want.y - h.y, want.z - h.z);
      const n = on && (h.on || d < 0.3) ? 1 : Math.min(1, 7 * dt / Math.max(d, 1e-6)); h.on = on && (h.on || d < 0.3) && h.of === c; h.of = c;
      for (const a of ['x', 'y', 'z']) h[a] += (want[a] - h[a]) * n;
    });
  },
  zone: g => (inYard(g) || g.walk ? null : { x: MILL.x, z: MILL.z, r: 9 }),
  // Back in the helicopter, so that the last load can still be made better before the medal is given.
  done: g => !g.walk && allPassed(g),
  care: () => null,
  result: g => `${Math.max(...g.cargo.map(c => c.best)) < 1 ? 'All four hung level.' : `The worst of the four hung ${Math.round(Math.max(...g.cargo.map(c => c.best)))}° off level.`}`,
  target(g, f) {
    const w = g.walk, h = g.heli; if (!w) return inYard(g) ? null : { x: MILL.x, z: MILL.z, y: MILL.y, label: 'Land beside the rigging yard' };
    if (airborne(f)) return null;
    const c = g.cargo.find(c => !passed(c)); if (!c) return far(h, w) > 4 && !strapsWanted(g, f) ? { x: h.x, y: h.y + 1, z: h.z, label: 'Get back in to finish' } : null;
    return gapTo(c, w) > 4 ? { x: c.x, y: c.y + 1.4, z: c.z, label: `The ${c.name}, ${LOADS.findIndex(o => o.kind === c.kind) + 1} of ${LOADS.length}` } : null;
  },
  brief(g, f) {
    const c = f.c, w = g.walk;
    if (!w) return inYard(g) ? 'The rigging yard is beside the pad, under the two cranes. Get out and walk over.' : 'Two cranes stand beside the sawmill. Land on its pad.';
    if (f.phase === 'up') return c.sling.rings.length > 1 ? 'Both cranes take the weight. Watch what each of them carries.' : 'Watch which end comes up first.';
    if (f.phase === 'hang') return c.slip > 0.05 ? `It hangs ${hangs(c)} and is sliding out of its straps! Lower it.` : !f.told ? 'Let it swing out. The red string hangs straight down from the ring.' : c.said ? `${c.said} Lower it to change that.` : 'It hangs level. The balance point is right below the ring. Lower it.';
    if (f.phase === 'down') return c.said || 'Stand clear until it is down.';
    if (gapTo(c, w) > NEAR) { const n = g.cargo.find(c => !passed(c)); return n ? `Walk over to the ${n.name}.` : 'All four loads hang well. Get back into the helicopter to finish, or try one of them again.'; }
    if (c.said) return `${passed(c) ? 'Good enough, but it can hang better. ' : 'Last time: '}${c.said}`;
    if (passed(c)) { const n = g.cargo.find(c => !passed(c)); return n ? `The ${c.name} hangs well. On to the ${n.name}.` : 'All four loads hang well. Get back into the helicopter to finish.'; }
    if (c.tries || strapsOn(c) === 0 || about(c).straps) return START[c.kind](c);
    return `${strapsOn(c)} of 4 straps on. ${strapsOn(c) < 4 ? START[c.kind](c) : 'Step back and have it lifted.'}`;
  },
  gauge(g, f) {
    const c = f.c, i = atPoint(g), two = c.sling?.rings.length > 1; if (!g.walk) return null;
    const load = c.sling && (two ? ['Cranes carry', shares(c).map(n => Math.max(0, Math.round(n / 10) * 10)).join(' and ') + ' kg'] : ['Each strap pulls', `${Math.round(c.sling.pull * c.mass / 10) * 10} kg`]);
    if (airborne(f) && f.up > SLACK / 2) return { name: 'Hangs', text: f.up < 0.2 ? 'Lifting' : c.sling.tilt < 1 ? 'Level' : `${Math.round(c.sling.tilt)}° off`, bad: f.up >= 0.2 && c.sling.tilt > BAR.pass, extra: load };
    const left = ['Loads done', `${g.cargo.filter(passed).length} of ${LOADS.length}`];
    if (i >= 0) return { name: `Strap, ${pointName(c, i)}`, text: c.straps[i] ? `${c.straps[i].toFixed(1)} m` : 'None', extra: ['Straps on', `${strapsOn(c)} of 4`] };
    return { name: left[0], text: left[1], extra: ['Straps on', `${strapsOn(c)} of 4`] };
  },
};
const strapsWanted = (g, f) => gapTo(f.c, g.walk) < 3;
const LESSON = {
  bench: 'Straps of equal length hang a load level when it balances in its middle.',
  engine: 'Short straps at the heavy end and long ones at the light end, so the ring stands right above the balance point.',
  windows: 'Long straps pull upright. Short, flat ones pull harder and squeeze.',
  beam: 'Two hooks hold a long load, and neither carries too much. The Bison carries its long loads the same way.',
};
const START = {
  bench: () => 'Someone was in a hurry with these straps. Before you change anything, step back and have the crane lift it. See how it hangs.',
  engine: c => (strapsOn(c) ? 'Two straps at each end. Then step back and have it lifted.' : 'The flywheel end is far heavier than the radiator end. Clip two straps on at each end, have it lifted, and watch.'),
  windows: () => 'Glass in thin frames. These straps are equally long, but very short. Have it lifted and see what they do.',
  beam: () => `Too long for one hook, so two cranes share it. It weighs ${LOADS[3].mass.toLocaleString('en')} kg, and each crane lifts ${T.craneLimit.toLocaleString('en')} at most. Clip two straps on for each crane.`,
};

/** A hanging load swings about its ring until the balance point is below it, a little less every time. */
function swing(c, f, dt) {
  const up = f && c.held ? f.up : SLACK, v = c.leanV ??= { x: 0, y: 0, z: 0 }, l = c.lean, few = c.held && up > 0 && strapsOn(c) < 3;
  if (up > 0.02) {
    const want = c.sling?.up ?? UP; for (const a of ['x', 'y', 'z']) { v[a] += ((want[a] - l[a]) * 5 - v[a] * 1.1) * dt; l[a] += v[a] * dt; }
  } else {
    const how = c.held ? clamp((up - SLACK) / -SLACK, 0, 1) * 0.3 : 0, want = c.sling?.up ?? UP;
    for (const a of ['x', 'y', 'z']) { l[a] += (UP[a] + (want[a] - UP[a]) * how - l[a]) * Math.min(1, 6 * dt); v[a] = 0; }
  }
  const n = Math.hypot(l.x, l.y, l.z); for (const a of ['x', 'y', 'z']) l[a] /= n;
  if (!c.held) c.slip = 0;
  // Too few straps let it turn. Otherwise somebody holds it straight with a rope.
  c.yawV = few ? Math.min(2.5, c.yawV + 0.5 * dt) : c.held && up > 0 ? -Math.sin(c.yaw - Math.PI / 2) * 0.8 : 0; c.yaw += c.yawV * dt;
}

/** For test flights: the loads before the nth are done, and the pilot stands in front of that one. */
export function visit(g, n) {
  g.cargo.forEach((c, i) => { if (i < n) c.best = 0; }); const c = (g.field.c = g.cargo[n]), z = c.z + (c.kind === 'beam' ? 3.4 : 4);
  const x = c.x - 1.4;
  g.heli.grounded = true; g.walk = { x, z, y: groundHeight(x, z), face: 0, look: 0, pace: 0, hook: false };
}
