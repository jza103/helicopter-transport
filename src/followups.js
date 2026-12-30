// What the big helicopters leave behind for a small one: the last hot spots after the wildfire, the rope for
// the new ski lift, and a doctor for the family in the new houses. Each works on a Game through `g.field`;
// there is no rendering here.
import { TUNE as T } from './tuning.js';
import { AIRCRAFT, downwash, loudness } from './aircraft.js';
import { heatLabel, stowHeat, wearHeat } from './field.js';
import { discomfort, fansBelow } from './missions.js';
import { callOut } from './snow.js';
import { BURNT } from './terrain.js';
import { LIFT, WHEELS, ROPE_FROM, ROPE_END } from './arctic.js';
import { NEWTOWN, PLOTS } from './jungle.js';
import { groundHeight, landHeight, clearTo } from './world.js';

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const far = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const at = (x, z) => ({ x, z, y: groundHeight(x, z) });
const parked = (g, p, r) => g.heli.grounded && g.heli.lever < 0.25 && far(g.heli, p) < r;
/** A bump on landing is felt too. */
const bump = g => { const n = Math.max(0, (g.touchdown ?? 0) - 1.2) * 8; g.touchdown = 0; return n; };

/* ---- Hot spots after the wildfire ---- */
const SPOTS = 4, CREW = 190, SEE = 160, AIM = 9, STEP = 3; // spots, kg of two firefighters with tools, m the camera is good for, m off the middle, s to climb in or out
export const WALK = 32; // m the firefighters walk from the helicopter
/** How far to the side of the hot spot the downwash still reaches the ground. */
export const fansWithin = g => 14 * downwash(g.craft);
const left = f => f.spots.filter(s => !s.done);
export const mopup = {
  restart: true, lamp: true, noLight: true, dark: () => 0.22, searching: f => f.phase === 'search',
  button: g => wearHeat(g), label: heatLabel,
  start() {
    const from = Math.floor(Math.random() * BURNT.length);
    // Each one smolders a short walk from a place where a light helicopter can land.
    const spots = Array.from({ length: SPOTS }, (_, i) => { const p = BURNT[(from + i) % BURNT.length], a = Math.random() * 6.283, r = 18 + Math.random() * 4; return { kind: 'embers', ...at(p.x + Math.cos(a) * r, p.z + Math.sin(a) * r), land: at(p.x, p.z), heat: 35, seen: 0, dig: 0, found: false, done: false }; });
    // Rocks hold the warmth of the fire as well.
    const rocks = BURNT.slice(0, 3).map((p, i) => ({ kind: 'rock', ...at(p.x - 30 + i * 9, p.z + 34 - i * 6), seen: 0 }));
    return { phase: 'board', held: 0, spots, rocks, hot: [...spots, ...rocks], cold: 100, flared: 0 };
  },
  step(g, f, dt) {
    const h = g.heli; f.fan = null;
    if (f.phase === 'board') {
      f.held = g.pad?.id === 'base' && h.lever < 0.25 ? f.held + dt : 0;
      if (f.held >= STEP) { f.phase = 'search'; f.held = 0; h.cabin = CREW; g.emit('attach', 'Two firefighters are in, with shovels and water packs. Fly to the burnt hillside across the river.'); }
      return;
    }
    // Downwash blows new life into embers, whether they have been found or not.
    for (const s of left(f)) {
      const wash = h.grounded ? clamp(h.lever * 2, 0, 1) : 1, fanned = far(h, s) < fansWithin(g) && h.y - s.y < fansBelow(g) ? wash : 0;
      if (fanned) f.fan = s;
      s.heat = Math.min(100, s.heat + (T.emberGrow + T.emberFan * downwash(g.craft) * fanned) * dt); f.cold -= 4 * fanned * dt;
      if (s.heat < 100) continue;
      // It bursts into flame. A crew nearby has to put it out with a lot of water.
      s.heat = 30; f.cold -= 20; f.flared++; g.emit('missed', 'Flames again! A fire engine puts them out, but this one spread.');
    }
    if (f.phase === 'search') {
      const see = g.sight; f.on = null;
      if (!h.grounded && g.ir && see) f.on = f.hot.filter(o => !o.done && !o.known && !o.found && far(o, see) < AIM && Math.hypot(o.x - h.x, o.y - h.y, o.z - h.z) < SEE && clearTo(h, { x: o.x, y: o.y + 1.5, z: o.z }) >= 1).sort((a, b) => far(a, see) - far(b, see))[0] ?? null;
      for (const o of f.hot) o.seen = o === f.on ? o.seen + dt : Math.max(0, (o.seen ?? 0) - dt);
      if (f.on?.seen >= 1.5) {
        if (f.on.kind === 'rock') { f.on.known = true; g.emit('miss', 'Only a rock that is still warm. Keep looking.'); }
        else { f.on.found = true; f.at = f.on; f.phase = 'land'; stowHeat(g); g.emit('delivered', 'That is a hot spot. Land within a short walk of it, but not right beside it.'); }
      }
      return;
    }
    if (f.phase === 'home') { if (parked(g, g.home, 9)) f.held += dt; return; }
    const s = f.at;
    if (f.phase === 'land') {
      f.near = parked(g, s, WALK); f.held = f.near ? f.held + dt : 0;
      if (f.held >= STEP) { f.phase = 'dig'; f.held = 0; h.cabin = 0; g.emit('click-off', ''); }
    } else if (f.phase === 'dig') {
      // They dig it out and pour water on it. Taking off without them does not help anyone.
      if ((s.dig += dt / T.digOut) >= 1) { s.done = true; s.heat = 0; f.phase = 'back'; f.held = 0; g.emit('doused', 'Stone cold. The firefighters are on their way back to you.'); }
    } else if (f.phase === 'back') {
      f.held = parked(g, s, WALK) ? f.held + dt : 0;
      if (f.held < STEP * 1.5) return;
      f.held = 0; h.cabin = CREW; f.at = null; const n = left(f).length; f.phase = n ? 'search' : 'home';
      g.emit('attach', n ? `Everyone is in. ${n} more ${n > 1 ? 'hot spots' : 'hot spot'} somewhere on the hillside.` : 'That was the last one. Take them home.');
    }
  },
  zone: (g, f) => (f.phase === 'land' || f.phase === 'back' ? { x: f.at.x, z: f.at.z, r: WALK } : f.phase === 'home' ? { ...g.home, r: 9 } : null),
  done: (g, f) => f.phase === 'home' && f.held > 1,
  care: (g, f) => clamp(f.cold, 0, 100),
  result(g, f) { g.heli.cabin = 0; return `Hillside ${Math.round(clamp(f.cold, 0, 100))}% cold${f.flared ? `, ${f.flared} flared up again` : ''}.`; },
  target(g, f) {
    if (f.phase === 'board') return { ...g.home, label: 'Pick up the firefighters' };
    if (f.phase === 'home') return { ...g.home, label: 'Bring them home' };
    if (f.phase === 'search') return far(g.heli, HILL) > 130 ? { ...HILL, y: HILL.y + 10, label: 'Search the burnt hillside' } : null;
    return f.phase === 'dig' ? { ...f.at, label: 'Digging it out' } : { ...f.at.land, label: f.phase === 'back' ? 'They are waiting here' : 'Good place to land' };
  },
  brief(g, f) {
    const h = g.heli;
    if (f.phase === 'board') return f.held > 0 ? 'Stay down while they climb in.' : 'Two firefighters are waiting on the pad. Land there and lower the collective.';
    if (f.fan) return `Your downwash is fanning the embers! Move ${h.y - f.fan.y < 6 ? 'away' : `away, or stay above ${Math.ceil(fansBelow(g))} m`}.`;
    if (f.phase === 'home') return 'Every hot spot is cold. Land at base.';
    if (f.phase === 'land') return h.grounded && far(h, f.at) > WALK ? 'Too far for them to walk. Land inside the big ring.' : f.held > 0 ? 'Stay down while they climb out.' : `Land inside the big ring, but at least ${Math.ceil(fansWithin(g))} m from the hot spot, so you do not fan it.`;
    if (f.phase === 'dig') return 'They are digging it out. Keep the collective down, so no wind reaches the embers.';
    if (f.phase === 'back') return parked(g, f.at, WALK) ? 'Stay down while they walk back and climb in.' : 'They are waiting for you. Land inside the big ring.';
    if (far(h, HILL) > 130) return 'The wildfire is out, but embers still glow under the ash. Find them before the wind does.';
    if (!g.ir) return 'Switch to infrared. Embers under the ash show up as white shapes.';
    return f.on ? 'Something is warm down there. Hold it in the middle of the view.' : 'Put each white shape in the middle of the view. Some are only warm rocks.';
  },
  gauge: (g, f) => (f.phase === 'board' ? null : { name: 'Hillside cold', whole: true, text: `${Math.round(clamp(f.cold, 0, 100))}%`, bad: !!f.fan || f.cold < 60, extra: ['Hot spots left', `${left(f).length}`] }),
};
const HILL = { x: 245, z: -215, y: 40 };

/* ---- The rope for the ski lift ---- */
const HIGH = 9.5, CATCH = 1.8, ABOVE = 2.2, CALM = 1; // m of the wheels above the snow, how near the rope end has to be, m/s
/** Where the rope is held so far, the station first. */
export const anchors = f => [f.from, ...f.wheels.slice(0, f.at)];
const REACH = 12; // m from an anchor where the rope cannot touch the snow yet
/** Points along the loose part of the rope. It sags, and more so the longer it gets. */
export function hanging(f, end, n = 12) {
  const a = anchors(f).at(-1), long = Math.hypot(end.x - a.x, end.y - a.y, end.z - a.z);
  return Array.from({ length: n + 1 }, (_, i) => { const u = i / n; return { x: a.x + (end.x - a.x) * u, y: a.y + (end.y - a.y) * u - 4 * T.ropeSag * long * u * (1 - u), z: a.z + (end.z - a.z) * u }; });
}
export const haul = {
  dark: () => 0,
  start(g) {
    const c = g.cargo[0]; if (c) c.soft = 99; // a steel hook on a rope: nothing breaks it
    return { from: { ...ROPE_FROM, y: landHeight(LIFT.from.x, LIFT.from.z) + 5.6 }, wheels: WHEELS.map(w => ({ ...w, y: landHeight(w.pole.x, w.pole.z) + HIGH })), at: 0, held: 0, clean: 100, begun: false, knocked: 0, new: true };
  },
  step(g, f, dt) {
    const c = g.cargo[0], h = g.heli; if (!c || c.delivered) return;
    // The rope itself is not saved, so after a pause it starts at the station again.
    if (f.new) { f.new = false; if (far(c, c.home) > 5 && g.carry !== c) g.sendHome(c); }
    f.drags = false; f.knocked -= dt;
    const a = anchors(f).at(-1), dx = a.x - c.x, dy = a.y - c.y, dz = a.z - c.z, long = Math.hypot(dx, dy, dz) || 1;
    if (g.carry !== c) { f.held = 0; return; }
    if (long > REACH) f.begun = true;
    // The rope pulls back, harder the more of it hangs in the air, and the drum brakes when it runs out fast.
    const out = -(c.vx * dx + c.vy * dy + c.vz * dz) / long, pull = Math.min(700, T.ropePull * long + Math.max(0, out) * 14) / (c.mass + T.hookMass);
    if (!c.onGround) { c.vx += dx / long * pull * dt; c.vy += dy / long * pull * dt; c.vz += dz / long * pull * dt; }
    // The storm under a big rotor swings something this light about.
    const storm = Math.max(0, downwash(g.craft) - 0.7) * 2.2; c.vx += Math.sin(g.time * 1.7) * storm * dt; c.vz += Math.cos(g.time * 1.3) * storm * dt;
    if (long > REACH && far(c, ROPE_END) > REACH && !(f.at === 0 && far(c, c.home) < REACH)) f.drags = hanging(f, { x: c.x, y: c.y + c.tall, z: c.z }).some((p, i, all) => i > 0 && i < all.length - 1 && p.y < landHeight(p.x, p.z) + 0.2);
    if (f.drags) { f.clean -= 7 * dt; if ((f.told ?? -99) < g.time - 12) { f.told = g.time; g.emit('missed', 'The rope is dragging through the snow. Climb!'); } }
    const w = f.wheels[f.at];
    if (!w) { // the top station
      f.held = c.onGround && far(c, ROPE_END) < ROPE_END.r ? f.held + dt : 0;
      if (f.held > 1.5) { c.delivered = true; g.letGo(); }
      return;
    }
    // Swinging into the tower, or across it.
    if (f.knocked <= 0 && far(c, w.pole) < 1.1 && c.y < w.y + 0.2) {
      const n = far(c, w.pole) || 0.1, kx = (c.x - w.pole.x) / n, kz = (c.z - w.pole.z) / n, into = -(c.vx * kx + c.vz * kz);
      if (into > 0) { c.vx += kx * into * 1.6; c.vz += kz * into * 1.6; } if (into > 0.8) { f.knocked = 1.5; f.clean -= 8; g.emit('cargo-hit', 'The rope end hit the tower'); }
    }
    const off = far(c, w), up = c.y - w.y, pace = Math.hypot(c.vx, c.vy, c.vz);
    f.off = off; f.up = up;
    // The lineman on the tower helps it over the last bit.
    if (off < 3.2 && Math.abs(up) < 3 && pace < 2.5) { c.vx += ((w.x - c.x) * 1.8 - c.vx * 1.5) * dt; c.vz += ((w.z - c.z) * 1.8 - c.vz * 1.5) * dt; }
    f.held = off < CATCH && up > -0.5 && up < ABOVE && pace < CALM ? f.held + dt : Math.max(0, f.held - dt);
    if (f.held < T.ropeCatch) return;
    f.held = 0; f.at++;
    g.emit('delivered', f.wheels[f.at] ? `Lineman: “It is in the wheel!” ${f.wheels.length - f.at} more ${f.wheels.length - f.at > 1 ? 'towers' : 'tower'}, then the top station.` : 'Lineman: “It is in the wheel!” Now set the end down at the top station.');
  },
  zone(g, f) { return g.carry && !f.wheels[f.at] ? ROPE_END : null; },
  done: g => !!g.cargo[0]?.delivered,
  care: (g, f) => clamp(f.clean, 0, 100),
  result: (g, f) => `Rope ${Math.round(clamp(f.clean, 0, 100))}% clean.`,
  target(g, f) {
    const c = g.cargo[0]; if (!c) return null;
    if (!g.carry) return { x: c.x, y: c.y + 1, z: c.z, label: 'Pick up the end of the rope' };
    const w = f.wheels[f.at]; return w ? { x: w.x, y: w.y + 1, z: w.z, label: `Hold the rope over the wheel, tower ${f.at + 1}` } : { ...at(ROPE_END.x, ROPE_END.z), label: 'Set the end down here' };
  },
  brief(g, f) {
    const c = g.carry, h = g.heli, w = f.wheels[f.at];
    if (!c) return g.cargo[0]?.onGround && f.begun ? 'The end of the rope lies in the snow. Hook it up again.' : g.current.brief;
    if (f.drags) return 'The rope is dragging through the snow. Climb, and keep it tight.';
    if (!w) return far(c, ROPE_END) > 25 ? 'Last stretch. Stay high, the rope sags behind you.' : 'Lower the end into the ring beside the top station, and let it rest there.';
    if (f.held > 0) return 'Lineman: “I have it. Hold still!”';
    if (f.off > 25) return 'The rope sags behind you, so stay well above the snow. It also pulls your hook back.';
    const down = f.up > ABOVE ? `, down ${Math.max(1, Math.round(f.up - 0.7))} m` : f.up < -0.5 ? `, up ${Math.max(1, Math.round(0.7 - f.up))} m` : '';
    return f.off > CATCH ? `Lineman: “${Math.max(1, Math.round(f.off))} m ${callOut({ x: c.x, z: c.z, yaw: h.yaw }, w)}${down}.”` : down ? `Lineman: “Right over the wheel${down}.”` : 'Lineman: “That is the place. Keep it still.”';
  },
  gauge: (g, f) => (f.begun ? { name: 'Rope clean', whole: true, text: `${Math.round(clamp(f.clean, 0, 100))}%`, bad: f.drags || f.clean < 60, extra: ['Towers left', `${f.wheels.length - f.at}`] } : null),
};

/* ---- A doctor for the new houses ---- */
const DOCTOR = 95, FAMILY = 250; // kg of the doctor with a bag, and of the doctor, mother and baby
/** The yard between the two houses, where children have a swing and the washing hangs. */
export const GARDEN = { x: NEWTOWN.x + 0.5, z: NEWTOWN.z + 2, r: 4 };
export const TANK = { x: GARDEN.x - 3.4, z: GARDEN.z + 9.6 }, WASHING = { x: GARDEN.x + 3.4, z: GARDEN.z - 8.8 };
// The houses stand at an angle, so each is a row of three boxes.
const walls = () => [
  ...PLOTS.flatMap(p => [-2.7, 0, 2.7].map(k => ({ x: p.x + Math.sin(p.yaw) * k, z: p.z + Math.cos(p.yaw) * k, w: 6, d: 6, top: p.y + 5.2, name: 'a house' }))),
  { x: TANK.x, z: TANK.z, w: 2.6, d: 2.6, top: NEWTOWN.y + 6.5, name: 'the water tank' },
  { x: WASHING.x, z: WASHING.z, w: 6, d: 0.6, top: NEWTOWN.y + 2.4, name: 'the washing line' },
];
export const housecall = {
  restart: true, dark: () => 0,
  start(g) { g.movers = walls().map(s => ({ ...s, vx: 0, vz: 0 })); return { phase: 'board', held: 0, calm: 100, wash: 0 }; },
  step(g, f, dt) {
    const h = g.heli, d = far(h, GARDEN), high = h.y - NEWTOWN.y;
    // A small quiet helicopter that comes straight down wakes the baby least. On the ground, with the power off, there is peace.
    const close = (1 - clamp((d - 10) / 30, 0, 1)) * (1 - clamp((high - 10) / 28, 0, 1)), power = h.grounded ? clamp((h.lever - 0.15) * 3, 0, 1) : 1;
    f.wash = f.phase === 'board' ? 0 : close * power; const noise = f.wash * loudness(g.craft) ** 2 * T.yardNoise;
    if (f.phase !== 'home') f.calm -= noise * dt; else f.calm -= (noise * 0.6 + discomfort(g) * 1.2) * dt + bump(g);
    if (f.phase === 'board') {
      f.held = g.pad?.id === 'base' && h.lever < 0.25 ? f.held + dt : 0;
      if (f.held >= 3) { f.held = 0; f.phase = 'fly'; h.cabin = DOCTOR; g.emit('attach', 'The doctor is in. A baby was born last night in the new houses by the hill farm, two weeks early.'); }
    } else if (f.phase === 'fly') {
      f.held = parked(g, GARDEN, GARDEN.r) ? f.held + dt : 0;
      if (f.held >= 2) { f.held = 0; f.phase = 'visit'; f.calm -= bump(g); h.cabin = 0; g.emit('delivered', 'The doctor is out. Stay down with the power off while they look at the baby.'); }
    } else if (f.phase === 'visit') {
      if (parked(g, GARDEN, GARDEN.r)) f.held += dt;
      if (f.held >= T.visitTime) { f.held = 0; f.phase = 'home'; g.touchdown = 0; h.cabin = FAMILY; g.emit('attach', 'Doctor: “Healthy, but very small. We take them both to the clinic at the trading post. Gently, please.”'); }
    } else if (parked(g, g.home, 9)) f.held += dt;
    if (f.calm > 0) return;
    h.cabin = 0; g.emit('job-failed', 'The baby is screaming, and the doctor cannot work like this. Start again, quietly.'); g.placeAtPad('base');
  },
  zone: (g, f) => (f.phase === 'fly' || f.phase === 'visit' ? { ...GARDEN, y: NEWTOWN.y } : { ...g.home, r: 9 }),
  done: (g, f) => f.phase === 'home' && f.held > 1.5,
  care: (g, f) => clamp(f.calm, 0, 100),
  result(g, f) { g.heli.cabin = 0; return `The baby stayed ${Math.round(clamp(f.calm, 0, 100))}% calm.`; },
  target: (g, f) => (f.phase === 'board' ? { ...g.home, label: 'Pick up the doctor' } : f.phase === 'home' ? { ...g.home, label: 'Bring them to the clinic' } : { x: GARDEN.x, z: GARDEN.z, y: NEWTOWN.y, label: f.phase === 'visit' ? 'Wait here' : 'Land between the houses' }),
  brief(g, f) {
    const h = g.heli, d = far(h, GARDEN);
    if (f.phase === 'board') return f.held > 0 ? 'Stay down while the doctor climbs in.' : 'The doctor is waiting on the pad. Land there and lower the collective.';
    if (f.phase === 'home') return d < 60 ? 'Straight up, clear of the roofs, then away without lingering.' : 'The baby sleeps. Fly smoothly, and set down softly at the trading post.';
    if (f.phase === 'visit') return !parked(g, GARDEN, GARDEN.r) ? 'The doctor needs you back in the yard.' : f.held > T.visitTime * 0.6 ? 'Doctor: “Nearly done.”' : 'Doctor: “Give me a moment, and keep the power off.”';
    if (d > 130) return 'A new family needs a doctor. The yard between the new houses is far too narrow for the helicopter that brought them.';
    if (h.grounded && d >= GARDEN.r) return 'Closer to the middle of the yard, so nobody walks under the rotor.';
    return `Stop high above the yard first. Then come straight down in one go: every second close to the houses ${loudness(g.craft) > 1.2 ? `in the loud ${AIRCRAFT[g.craft].name} ` : ''}wakes the baby.`;
  },
  gauge: (g, f) => (f.phase === 'board' ? null : { name: 'Baby calm', whole: true, text: `${Math.round(clamp(f.calm, 0, 100))}%`, bad: f.wash > 0.5 || f.calm < 60 }),
};
