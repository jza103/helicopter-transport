// The rigging yard beside the sawmill: four loads to learn on, and two cranes that lift them in place of a helicopter.
// The pilot clips on the straps, steps back and has the crane lift, and sees at once how the load hangs. Then it comes down
// again and something can be changed, as often as it takes. How a load hangs is worked out in rigging.js.
// Works on a Game; there is no rendering here.
import { TUNE as T } from './tuning.js';
import { CRANES, MILL, RIG_YARD } from './terrain.js';
import { groundHeight } from './world.js';
import { gapTo } from './foot.js';
import { CRANE_NAMES, advice, craneOf, hangs, nextStep, onLoad, atPoint, pointName, shapeOf, NOTCH, strapsOn, strip, tie, usedParts } from './rigging.js';

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const far = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const UP = { x: 0, y: 1, z: 0 };
/** Degrees off level: what counts as done, and what a medal takes. */
export const BAR = { pass: 12, silver: 8, gold: 4 };
/** The loads, in the order they teach. `straps` are on already: two at one end, two at the other. The `two` ones take both
 * cranes and could become a lesson of their own. The `bonus` one helps least, and neither the job nor its medal waits for it. */
export const LOADS = [
  { kind: 'bench', name: 'saw bench', mass: 520, straps: [2, 2, 2.6, 2.6] },
  { kind: 'engine', name: 'diesel engine', mass: 780 },
  { kind: 'windows', name: 'window frames', mass: 460, straps: [2.2, 2.2, 2.2, 2.2], frail: true },
  { kind: 'girder', name: 'roof girder', mass: 1600, two: true },
  { kind: 'beam', name: 'winch beam', mass: 1800, two: true },
  { kind: 'pump', name: 'pump set', mass: 640, bonus: true },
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
/** The loads the job asks for. */
const asked = g => g.cargo.filter(c => !about(c).bonus);
const allPassed = g => asked(g).every(passed);
const worst = g => Math.max(0, ...asked(g).map(c => c.best ?? 0));
const kilos = n => (Math.round(n / 10) * 10).toLocaleString('en');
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
  if (shapeOf(c).hooks > 1 && usedParts(c).length < 2) return g.emit('miss', 'One crane has nothing to pull on. Clip two straps on at each of two different places, one place for each crane.');
  Object.assign(f, { phase: 'up', up: SLACK, hung: 0, told: false }); c.held = true; c.tries++; c.said = '';
  g.emit('crane', '');
}

/* ---- Verdicts ---- */
/** What was wrong with the last lift, in words, or nothing. The first fault is the one to fix first. */
function fault(c) {
  const s = c.sling;
  if (strapsOn(c) < 3) return 'With so few straps it turns and slips. Use all four.';
  if (about(c).frail && s.steep < T.flatStrap) return `The straps pull at only ${Math.round(s.steep)}°. That flat, they pull harder and squeeze the frames together. Longer straps pull more upright.`;
  if (s.tilt <= BAR.gold) return '';
  if (about(c).bonus) return `It hangs ${hangs(c)}.`;
  const why = c.kind === 'bench' ? benchWhy(c) : shapeOf(c).hooks > 1 ? twoHooks(c) : advice(c);
  return `It hangs ${hangs(c)}. ${why}${c.tries > 2 ? ' ' + nextStep(c) : ''}`;
}
const sideways = c => Math.abs(c.sling.up.x) > Math.abs(c.sling.up.z) * 1.5;
const benchWhy = c => (Math.abs(c.sling.up.x) > Math.abs(c.sling.up.z) ? advice(c) : 'The end on the longer straps hangs low. This load balances in its middle, so all four straps have to be equally long.');
function twoHooks(c) {
  if (sideways(c)) return advice(c);
  if (c.kind === 'girder') return 'Both ends have to ride at the same height: make the straps at the two places equally long.';
  const u = usedParts(c), low = c.sling.up.z > 0 ? 0 : 1;
  return `The straps clip on higher at the winch. Shorten the straps at the ${shapeOf(c).parts[u.at(low ? -1 : 0)]}, or lengthen the others.`;
}
/** Too much for one of the two cranes, or a balance point that is not between them. */
function overload(c) {
  if (c.sling.rings.length < 2) return '';
  if (c.sling.tips) return 'The balance point is not between the two cranes, so it would tip over. One crane has to pull on each side of it.';
  const kg = shares(c), most = Math.max(...kg), k = kg.indexOf(most);
  return most <= T.craneLimit ? '' : `The ${CRANE_NAMES[k]} crane, on the straps at the ${shapeOf(c).parts[usedParts(c)[k]]}, would have to lift ${kilos(most)} kg, and it can lift ${kilos(T.craneLimit)} at most. The closer a crane’s straps are to the balance point, the more it carries. Move them further from it, or move the other crane’s straps closer.${c.tries > 2 && c.kind === 'beam' ? ' Try the winch and the last joint.' : ''}`;
}

/* ---- The job ---- */
export const yard = {
  dark: () => 0,
  start(g) {
    for (const c of g.cargo) { const o = about(c); strip(c); if (o.straps) c.straps = [...o.straps]; tie(c); Object.assign(c, { yaw: Math.PI / 2, held: false, tries: 0, said: '', best: undefined, met: false, blind: !!o.bonus, leanV: { x: 0, y: 0, z: 0 } }); }
    return { c: g.cargo[0], phase: 'ground', up: SLACK, hung: 0, told: false, hooks: CRANES.map(p => ({ x: p.x, y: p.y + IDLE, z: p.z + 5 })) };
  },
  step(g, f, dt) {
    // On the ground the cranes turn to whichever load the pilot walks up to.
    if (!airborne(f) && g.walk) f.c = g.cargo.reduce((a, b) => (gapTo(b, g.walk) < gapTo(a, g.walk) - 0.3 ? b : a), f.c);
    // What a load teaches goes in the message log too, so that it can be read again.
    if (!airborne(f) && g.walk && !f.c.met && gapTo(f.c, g.walk) < NEAR) { f.c.met = true; g.emit('note', START[f.c.kind](f.c)); }
    if (f.phase === 'up' || f.phase === 'down') this.hoist(g, f, dt);
    for (const c of g.cargo) swing(c, c === f.c ? f : null, dt);
    if (f.phase === 'hang') this.watch(g, f, dt);
    this.hooks(f, dt);
    g.run.tilt = worst(g);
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
    if (bad) g.emit('note', bad);
    if (!bad) { g.emit('good', ''); if (done) g.emit('lesson', `${tilt < 1 ? 'Level.' : closeEnough(tilt)} ${LESSON[c.kind]}`); } else if (done) g.emit('lesson', 'Good enough to pass. For a better medal, get it closer to level.');
    if (done && !about(c).bonus && allPassed(g)) g.emit('delivered', `All ${asked(g).length} loads hang well.`);
  },
  hooks(f, dt) {
    const c = f.c, s = c.sling, two = s?.rings.length > 1;
    const near = Math.abs(c.x - CRANES[0].x) <= Math.abs(c.x - CRANES[1].x) ? 0 : 1;
    // A long load lies with its red end towards the red crane, and each crane keeps to its own strap place.
    const goal = s && (two ? s.rings.map(r => onLoad(c, r)) : shapeOf(c).hooks > 1 ? [0, 1].map(k => (k === craneOf(c, usedParts(c)[0]) ? onLoad(c, s.ring) : null)) : [near, 1 - near].map(k => (k === 0 ? onLoad(c, s.ring) : null)));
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
  result: g => `${worst(g) < 1 ? `All ${asked(g).length} hung level.` : `The worst of the ${asked(g).length} hung ${Math.round(worst(g))}° off level.`}${g.cargo.some(c => about(c).bonus && passed(c)) ? ' The bonus load hangs well too.' : ''}`,
  target(g, f) {
    const w = g.walk, h = g.heli; if (!w) return inYard(g) ? null : { x: MILL.x, z: MILL.z, y: MILL.y, label: 'Land beside the rigging yard' };
    if (airborne(f)) return null;
    const list = asked(g), c = list.find(c => !passed(c)); if (!c && about(f.c).bonus && gapTo(f.c, w) < NEAR) return null;
    if (!c) return far(h, w) > 4 && !strapsWanted(g, f) ? { x: h.x, y: h.y + 1, z: h.z, label: 'Get back in to finish' } : null;
    return gapTo(c, w) > 4 ? { x: c.x, y: c.y + 1.4, z: c.z, label: `The ${c.name}, ${list.indexOf(c) + 1} of ${list.length}` } : null;
  },
  brief(g, f) {
    const c = f.c, w = g.walk, next = asked(g).find(c => !passed(c)), bonus = g.cargo.find(c => about(c).bonus && !passed(c));
    const over = `All the loads hang well. Get back into the helicopter to finish${bonus ? `, or try the bonus first: the ${bonus.name}` : ', or try one of them again'}.`;
    if (!w) return inYard(g) ? 'The rigging yard is beside the pad, under the two cranes. Get out and walk over.' : 'Two cranes stand beside the sawmill. Land on its pad.';
    if (f.phase === 'up') return c.sling.rings.length > 1 ? 'Both cranes take the weight. Watch what each of them carries.' : 'Watch which end comes up first.';
    if (f.phase === 'hang') return c.slip > 0.05 ? `It hangs ${hangs(c)} and is sliding out of its straps! Lower it.` : !f.told ? 'Let it swing out. The red string hangs straight down from the ring.' : c.said ? `${c.said} Lower it to change that.` : c.sling.tilt < 1 ? `It hangs level.${c.blind ? '' : ' The balance point is right below the ring.'} Lower it.` : `${closeEnough(c.sling.tilt)} Lower it.`;
    if (f.phase === 'down') return c.said || 'Stand clear until it is down.';
    if (gapTo(c, w) > NEAR) return next ? `Walk over to the ${next.name}.` : over;
    if (c.said) return `${passed(c) ? 'Good enough, but it can hang better. ' : 'Last time: '}${c.said}`;
    if (passed(c)) return next ? `The ${c.name} hangs well. On to the ${next.name}.` : over;
    if (c.tries || strapsOn(c) === 0 || about(c).straps) return START[c.kind](c);
    return `${strapsOn(c)} of 4 straps on. ${strapsOn(c) < 4 ? START[c.kind](c) : 'Step back and have it lifted.'}`;
  },
  gauge(g, f) {
    const c = f.c, i = atPoint(g), two = c.sling?.rings.length > 1; if (!g.walk) return null;
    const load = c.sling && (two ? ['Cranes carry', shares(c).map((n, k) => `${CRANE_NAMES[k]} ${kilos(Math.max(0, n))}`).join(', ') + ' kg'] : ['Each strap pulls', `${kilos(c.sling.pull * c.mass)} kg`]);
    if (airborne(f) && f.up > SLACK / 2) return { name: 'Hangs', text: f.up < 0.2 ? 'Lifting' : c.sling.tilt < 1 ? 'Level' : `${Math.round(c.sling.tilt)}° off`, bad: f.up >= 0.2 && c.sling.tilt > BAR.pass, extra: load };
    const left = ['Loads done', `${asked(g).filter(passed).length} of ${asked(g).length}`];
    if (i >= 0) return { name: `Strap, ${pointName(c, i)}`, text: c.straps[i] ? `${c.straps[i].toFixed(1)} m` : 'None', extra: ['Straps on', `${strapsOn(c)} of 4`] };
    return { name: left[0], text: left[1], extra: ['Straps on', `${strapsOn(c)} of 4`] };
  },
};
const strapsWanted = (g, f) => gapTo(f.c, g.walk) < 3;
/** Within gold, though not dead level. */
const closeEnough = tilt => `It is ${Math.round(tilt)}° off, which is good for gold. Straps come in steps of ${NOTCH} m, so dead level is not always possible.`;
const LESSON = {
  bench: 'Straps of equal length hang a load level when it balances in its middle.',
  engine: 'Short straps at the heavy end and long ones at the light end, so the ring stands right above the balance point.',
  windows: 'Long straps pull upright. Short, flat ones pull harder and squeeze.',
  girder: 'With both cranes just as far from the balance point, each carries half.',
  beam: 'The crane nearer the balance point carries more, so it may not stand too near. The Bison carries its long loads the same way.',
  pump: 'Nobody told you where it balances, and you found out.',
};
const START = {
  bench: () => 'The one rule of rigging: a load swings until its balance point hangs right below the ring where the straps meet. Someone was in a hurry with these straps. Step back, have the crane lift it, and see how it hangs.',
  engine: c => (strapsOn(c) ? 'Two straps at each end. Then step back and have it lifted.' : 'This one is not even. The flywheel end is far heavier, so it balances close to that end, and the ring has to end up above that point. Clip two straps on at each end, lift it, and watch. Shorter straps bring the ring towards them.'),
  windows: () => 'Glass in thin frames. These straps are equally long, but very short. Have it lifted and see what they do.',
  girder: c => `Now two cranes, because it is too long for one hook. It balances in its middle. The red crane takes the straps nearer the red end, the blue crane the others. Clip two straps on for each, at places just as far from the middle. It weighs ${kilos(c.mass)} kg, and each crane lifts ${kilos(T.craneLimit)} at most.`,
  beam: c => `Two cranes again, but the winch makes one end heavy, so it balances towards the winch. It weighs ${kilos(c.mass)} kg, and each crane lifts ${kilos(T.craneLimit)} at most. The crane nearer the balance point carries more. Clip two straps on for each crane.`,
  pump: () => 'The bonus. No chalk cross and no advice this time. Lift it, watch which end sinks, and change your straps until it hangs level.',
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
  c.yawV = few && shapeOf(c).hooks < 2 ? Math.min(2.5, c.yawV + 0.5 * dt) : c.held && up > 0 ? -Math.sin(c.yaw - Math.PI / 2) * 0.8 : 0; c.yaw += c.yawV * dt;
}

/** For test flights: the loads before the nth are done, and the pilot stands in front of that one. */
export function visit(g, n) {
  g.cargo.forEach((c, i) => { if (i < n) c.best = 0; }); const c = (g.field.c = g.cargo[n]), z = c.z + (c.kind === 'beam' ? 3.4 : 4);
  const x = c.x - 1.4;
  g.heli.grounded = true; g.walk = { x, z, y: groundHeight(x, z), face: 0, look: 0, pace: 0, hook: false };
}
