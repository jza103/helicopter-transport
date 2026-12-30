// Four jobs in the valley that build on earlier ones: campers cut off by a fire, a water tank for a fire far from
// the river, seed for the burnt hillside, and a look along the power line. Each works on a Game through `g.field`;
// there is no rendering here.
import { TUNE as T } from './tuning.js';
import { AIRCRAFT, downwash } from './aircraft.js';
import { heatLabel, wearHeat } from './field.js';
import { fansBelow, fireLeft, onTarget } from './missions.js';
import { callOut } from './snow.js';
import { BURNT, LAKE_LINE, BUS, CAMP, FRONT, HIGHFIRE, POWER, SEEDS, TANK_SPOT, canyonZ, powerAt, riverX, wireY } from './terrain.js';
import { groundHeight, clearTo, WATER } from './world.js';

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const far = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const at = (x, z) => ({ x, z, y: groundHeight(x, z) });
const parked = (g, p, r) => g.heli.grounded && g.heli.lever < 0.25 && far(g.heli, p) < r;
const hottest = f => f.fires.reduce((a, b) => (b.heat > a.heat ? b : a));
/** Fires recover between drops, faster when the downwash fans them. */
function feed(g, f, grow, dt) {
  const low = fansBelow(g); g.fanning = false;
  for (const o of f.fires) {
    o.steam = Math.max(0, (o.steam ?? 0) - dt); if (o.heat <= 0) continue;
    const fanned = g.heli.y - o.y < low && far(g.heli, o) < 16 * downwash(g.craft) ? 2 : 0; if (fanned) g.fanning = true;
    o.heat = Math.min(100, o.heat + (grow + fanned) * dt);
  }
}

/* ---- Campers cut off by a fire ---- */
const CAMPERS = 14, WEIGHT = 85, STEP_IN = 0.8, STEP_OUT = 0.6; // people, kg each with a bag, s to climb in and out
const LANES = [-24, -12, 0, 12, 24], FROM = 14; // m across the canyon, and m from the pad where the fire stops you landing
const seats = g => AIRCRAFT[g.craft].seats;
/** Puts the fires where the front is now. It crawls up the canyon towards the camp at its end. */
function march(f) {
  const x = CAMP.x - FROM - f.gap * 1.1;
  f.fires.forEach((o, i) => { const px = x + 3 * Math.sin(i * 2.3); Object.assign(o, at(px, canyonZ(px) + LANES[i])); });
}
export const evacuate = {
  tough: 1.2, dark: () => 0,
  start() { const f = { gap: 100, begun: false, waiting: CAMPERS, aboard: 0, safe: 0, next: 0, fires: LANES.map(() => ({ heat: 80 })) }; march(f); return f; },
  step(g, f, dt) {
    const h = g.heli;
    if (!h.grounded) f.begun = true;
    if (f.begun) { feed(g, f, T.campGrow, dt); f.gap -= T.campFire * (fireLeft(g) / 100) ** 2 * dt; march(f); } // a front with holes in it hardly moves
    // After a crash everyone who was aboard is back in the camp.
    if (f.aboard && !h.cabin) { f.waiting += f.aboard; f.aboard = 0; }
    f.loading = false;
    if (parked(g, CAMP, 9) && f.waiting && f.aboard < seats(g)) {
      f.loading = true;
      if ((f.next -= dt) <= 0) { f.next = STEP_IN; f.waiting--; f.aboard++; h.cabin = f.aboard * WEIGHT; if (f.aboard === seats(g) || !f.waiting) g.emit('attach', f.waiting ? `${f.aboard} aboard, and that is every seat. ${f.waiting} still wait.` : 'That is everyone. Get them out of here.'); }
    } else if (parked(g, BUS, BUS.r) && f.aboard) {
      if ((f.next -= dt) <= 0) { f.next = STEP_OUT; f.aboard--; f.safe++; h.cabin = f.aboard * WEIGHT; if (!f.aboard && f.waiting) g.emit('delivered', `${f.safe} are on the bus. ${f.waiting} are still in the camp. The river is right here, so take water back with you.`); }
    } else f.next = 0;
    if (f.gap > 0) return;
    h.cabin = 0; Object.assign(f, this.start()); g.emit('job-failed', 'The fire has reached the camp. Everyone hid in the creek and is fine, but the tents are gone. Try again from the start.'); g.placeAtPad('base');
  },
  zone: (g, f) => (f.aboard && !f.loading || !f.waiting ? BUS : { x: CAMP.x, z: CAMP.z, r: 9 }),
  done: (g, f) => f.safe >= CAMPERS,
  care: (g, f) => clamp(f.gap, 0, 100),
  result(g, f) { g.heli.cabin = 0; return `Everyone is out, with the fire still ${Math.round(f.gap * 1.1)} m from the camp.`; },
  target(g, f) {
    if (f.aboard && !f.loading || !f.waiting) return { ...at(BUS.x, BUS.z), label: 'Take them to the bus' };
    if (g.water < 60 && far(g.heli, BUS) < 150) return { x: riverX(BUS.z), z: BUS.z, y: WATER, label: 'Fill the bucket on the way' };
    if (g.water >= 60 && fireLeft(g) > 0) { const o = hottest(f); return { x: o.x, z: o.z, y: o.y + 6, label: 'Hold the fire back' }; }
    return { x: CAMP.x, z: CAMP.z, y: CAMP.y, label: `${f.waiting} campers waiting` };
  },
  brief(g, f) {
    const h = g.heli;
    if (f.loading) return f.aboard < seats(g) ? `Stay down while they climb in. ${f.aboard} of ${seats(g)} seats taken.` : 'Full. Straight up, then out over the smoke to the bus.';
    if (f.aboard) return parked(g, BUS, BUS.r) ? 'Stay down while they step out.' : 'Climb above the flames, then follow the canyon out to the bus by the river.';
    if (g.dipped) return g.water < g.spec.bucketSize ? 'Filling. A full bucket buys the campers more time.' : 'Full. Add collective slowly.';
    if (g.fanning) return `Too low. Your downwash fans the flames, so stay ${Math.round(fansBelow(g))} m above them.`;
    if (g.open) return 'Be ready to lower the collective as the weight goes.';
    if (g.water >= 60 && far(h, f.fires[2]) < 160) return onTarget(g) ? 'On target. Drop now.' : 'Put the blue ring over the flames. It turns green when the water will hit.';
    if (far(h, CAMP) < 160) return 'Land on the camp pad behind the fire. The bucket can lie on the ground beside you.';
    return g.water >= 60 ? 'Water for the fire on the way in, campers on the way out.' : 'A fire is creeping up the canyon, and the camp is at its dead end. Bring water in with you, and campers out.';
  },
  gauge: (g, f) => (f.begun ? { name: 'Fire to camp', text: `${Math.round(Math.max(0, f.gap * 1.1))} m`, bad: g.fanning || f.gap < 25, extra: ['Safe', `${f.safe} of ${CAMPERS}`] } : null),
};

/* ---- A water tank for a fire far from the river ---- */
const TANK = 2400, START = 800, MOUTH = 2.7, RIM = 1.5; // kg it holds, kg in it when the bucket comes, m from its middle to the edge, m high
const tankOf = g => (g.cargo[0]?.delivered ? g.cargo[0] : null);
export const firetank = {
  dark: () => 0,
  start: () => ({ left: 100, begun: false, water: 0, knocked: 0, fires: [[0, 0], [17, -10], [-16, 9], [6, 22], [24, 12], [-9, -20], [-28, -9], [33, -6]].map(([x, z]) => ({ ...at(HIGHFIRE.x + x, HIGHFIRE.z + z), heat: 85 })) }),
  /** First the hook for the tank, then the bucket. */
  wants: g => (tankOf(g) ? 'bucket' : 'hook'),
  /** A bucket lowered into the tank fills from it. */
  source: (g, f, b) => { const c = tankOf(g); return c && f.water > 0 && far(b, c) < MOUTH && b.y < c.y + RIM - 0.4 ? f : null; },
  step(g, f, dt) {
    const c = g.cargo[0], b = g.hook, t = tankOf(g);
    if (!g.heli.grounded) f.begun = true;
    if (f.begun) { feed(g, f, T.highGrow, dt); f.left -= T.highBurn * (t ? 1 : 0.3) * fireLeft(g) / 100 * dt; } // the wind only gets up later
    if (c && !t && g.carry !== c && c.onGround && !c.lost && far(c, TANK_SPOT) < TANK_SPOT.r && Math.hypot(c.vx, c.vz) < 0.4) {
      c.delivered = true; g.emit('delivered', 'The tank stands. The ridge crew runs a hose to it from a spring. Now land on the ridge pad and take the water bucket.');
    }
    if (t) {
      f.water = Math.min(TANK, Math.max(f.water, f.filled ? 0 : START) + T.tankFill * dt); f.filled = true;
      // A bucket that swings into the edge slops water over it.
      f.knocked -= dt; const d = far(b, t), pace = Math.hypot(b.vx, b.vz);
      if (g.rig === 'bucket' && f.knocked <= 0 && d > MOUTH - 0.3 && d < MOUTH + 1 && b.y < t.y + RIM && pace > 1.6) { f.knocked = 2; f.water = Math.max(0, f.water - 350); g.emit('cargo-hit', 'The bucket hit the tank, and water slopped out'); }
    }
    if (f.left > 0) return;
    Object.assign(f, this.start()); f.filled = true; g.emit('job-failed', 'The fire has gone over the summit. It starts again, and the tank stays where it is.'); g.placeAtPad(t ? 'ridge' : 'base');
  },
  zone: g => (tankOf(g) ? null : g.carry ? TANK_SPOT : null),
  done: g => fireLeft(g) <= 0,
  care: (g, f) => clamp(f.left, 0, 100),
  result: (g, f) => `${Math.round(clamp(f.left, 0, 100))}% of the mountain forest is still standing.`,
  target(g, f) {
    const c = g.cargo[0]; if (!c) return null;
    if (!tankOf(g)) return g.carry ? { ...at(TANK_SPOT.x, TANK_SPOT.z), label: 'Set the tank down here' } : { x: c.x, z: c.z, y: c.y + 1, label: 'Pick up the water tank' };
    if (g.water < 60) return { x: c.x, z: c.z, y: c.y + 2, label: `Dip into the tank, ${Math.round(f.water)} kg` };
    const o = hottest(f); return { x: o.x, z: o.z, y: o.y + 6, label: `Drop water, ${Math.ceil(o.heat)}% burning` };
  },
  brief(g, f) {
    const c = g.cargo[0], b = g.hook; if (!c) return '';
    if (!tankOf(g)) return g.carry ? 'Set the tank down in the ring behind the ridge pad. It is wide and light, so the wind plays with it.' : 'A fire burns below the summit, far above the river. Bring this tank up to the ridge first, and the water will be close by.';
    if (g.dipped && g.water > g.canLift(g.heli.y + 40) * 0.95) return `That is about all the ${AIRCRAFT[g.craft].name} can carry up here with this much fuel. Lift out now.`;
    if (g.dipped) return g.water < g.spec.bucketSize ? (f.water < 50 ? 'The tank is empty. The hose needs a moment.' : 'Filling. Hold the hover, and stay off the edge.') : 'Full. Lift straight up, so the bucket clears the edge.';
    if (g.fanning && !g.open) return `Too low. Your downwash fans the flames, so stay ${Math.round(fansBelow(g))} m above them.`;
    if (g.open) return 'Be ready to lower the collective as the weight goes.';
    if (g.water >= 60) return onTarget(g) ? 'On target. Drop now.' : 'Put the blue ring over the flames. It turns green when the water will hit.';
    const d = far(b, c); if (d > 25) return 'Go back to the tank. The river is far below, so every dip here saves a long climb.';
    return d > MOUTH ? `Ridge crew: “${Math.max(1, Math.round(d))} m ${callOut({ x: b.x, z: b.z, yaw: g.heli.yaw }, c)}.”` : `Ridge crew: “Over the tank. Down ${Math.max(1, Math.round(b.y - c.y - 0.8))} m, slowly.”`;
  },
  gauge: (g, f) => (f.begun ? { name: 'Forest left', text: `${Math.round(clamp(f.left, 0, 100))}%`, bad: g.fanning || f.left < 40, extra: tankOf(g) ? ['In the tank', `${Math.round(f.water / 10) * 10} kg`] : ['Burning', `${Math.ceil(fireLeft(g))}%`] } : null),
};

/* ---- Seed for the burnt hillside ---- */
const EMPTY = 90, CELL = 12; // kg of the spreader, m across one square of hillside
/** kg of seed for the whole job, and in a full spreader. A Wren takes half a load. */
export const SUPPLY = 960, spreader = g => (g.craft === 'small' ? 150 : 320);
const squares = () => { const out = []; for (let x = 170; x <= 390; x += CELL) for (let z = -310; z <= -110; z += CELL) if (BURNT.some(p => Math.hypot(p.x - x, p.z - z) < 26) || FRONT.some(p => Math.hypot(p.x - x, p.z - z) < 18)) out.push({ ...at(x, z), got: 0 }); return out; };
/** Where seed let go right now comes down, and how wide it spreads. Light seed drifts far on the wind. */
export function scatter(g) {
  const c = g.carry ?? g.cargo[0], high = Math.max(0, c.y - groundHeight(c.x, c.z)), fall = high / 7, drift = 0.45;
  return { x: c.x + (g.wind?.x ?? 0) * fall * drift + c.vx * 0.4, z: c.z + (g.wind?.z ?? 0) * fall * drift + c.vz * 0.4, r: 7 + high * 0.22, high };
}
const grown = f => 100 * f.cells.filter(c => c.got >= 0.6).length / f.cells.length;
const nearTruck = c => c.onGround && far(c, SEEDS) < SEEDS.r;
export const seeding = {
  dark: () => 0,
  start: () => ({ cells: squares(), mix: 0, stock: SUPPLY, open: false, begun: false, wasted: 0 }),
  tool: g => !!g.carry && !g.carry.onGround,
  label: (g, f) => (f.open ? 'Stop seeding' : 'Spread seed'),
  ready: (g, f) => f.open || f.mix > 0 && f.over,
  button(g) { const f = g.field; if (!f.open && f.mix <= 0) return g.emit('miss', 'The spreader is empty. Set it down beside the seed truck.'); f.open = !f.open; if (f.open) g.emit('release', ''); },
  step(g, f, dt) {
    const c = g.cargo[0]; if (!c) return;
    if (c.lost) { f.mix = 0; f.open = false; }
    if (nearTruck(c)) {
      const room = Math.min(f.stock, spreader(g) - f.mix, 90 * dt); f.open = false;
      if (room > 0) { f.mix += room; f.stock -= room; if ((f.mix >= spreader(g) - 0.01 || f.stock <= 0) && g.carry) g.emit('attach', f.stock > 1 ? 'The spreader is full.' : 'That is the last of the seed.'); }
    }
    const a = f.at = scatter(g), hit = f.cells.filter(o => far(o, a) < a.r);
    f.over = hit.length > 0;
    if (f.open) {
      const kg = Math.min(f.mix, T.seedFlow * dt), each = kg * CELL * CELL / (Math.PI * a.r * a.r) / T.seedNeed; f.mix -= kg; f.begun = true;
      let used = 0; for (const o of hit) { used += Math.min(each, Math.max(0, 1 - o.got)); o.got += each; } f.wasted += Math.max(0, kg - used * T.seedNeed);
      if (f.mix <= 0) { f.mix = 0; f.open = false; g.emit('hint', f.stock > 1 ? 'The spreader is empty. Back to the truck.' : 'All of the seed is out.'); }
    }
    c.mass = EMPTY + f.mix;
  },
  zone: (g, f) => (f.mix <= 0 && f.stock > 0 && g.carry ? SEEDS : null),
  done: (g, f) => grown(f) >= 97 || f.begun && f.mix <= 0 && f.stock <= 1,
  care: (g, f) => grown(f),
  result: (g, f) => `Seed on ${Math.round(grown(f))}% of the hillside, ${Math.round(f.wasted)} kg wasted.`,
  target(g, f) {
    const c = g.cargo[0]; if (!c) return null;
    if (!g.carry) return { x: c.x, z: c.z, y: c.y + 2, label: 'Hook up the seed spreader' };
    if (f.mix <= 0 || nearTruck(c) && f.stock > 0 && f.mix < spreader(g)) return { ...at(SEEDS.x, SEEDS.z), label: 'Set it down by the seed truck' };
    const o = f.cells.filter(o => o.got < 0.6).sort((a, b) => far(a, c) - far(b, c))[0]; return o && !f.open ? { x: o.x, z: o.z, y: o.y + 8, label: 'Bare ground' } : null;
  },
  brief(g, f) {
    const c = g.cargo[0]; if (!c) return '';
    if (!g.carry) return f.mix > 0 || f.stock <= 0 ? 'The spreader is ready. Hook it up.' : 'The crew fills the spreader beside the truck. Hook it up when it is full.';
    if (nearTruck(c)) return f.mix < spreader(g) && f.stock > 0 ? 'Stay there while they pour in the seed.' : 'Full. The burnt hillside is straight across the slope.';
    if (f.mix <= 0) return 'Set the spreader down beside the seed truck for more.';
    if (!f.over) return f.open ? 'You are seeding rocks and trees. Stop, or get back over the ash.' : 'The ring shows where the seed comes down. The wind carries it, more so from high up.';
    if (!f.open) return f.at.high > 45 ? 'High up, the seed spreads thin and drifts away. 15 to 30 m is a good height.' : 'Over the ash. Fly straight lines side by side, and spread seed as you go.';
    const pace = Math.hypot(g.heli.vx, g.heli.vz), good = T.seedFlow * CELL * CELL / (T.seedNeed * 2 * f.at.r * 0.8); // m/s that covers it just once
    return pace < good * 0.6 ? 'Too slow. The seed lands in heaps, and heaps rot.' : pace > good * 1.45 ? 'Too fast. The seed lands too thin.' : 'Just right. Keep this speed, and look where the ground is still bare.';
  },
  gauge: (g, f) => ({ name: 'Seeded', text: `${Math.round(grown(f))}%`, bad: f.open && !f.over, extra: ['Seed left', `${Math.round(f.mix + f.stock)} kg`] }),
};

/* ---- A look along the power line ---- */
const SWEEP = 20; // degrees off the middle where a stretch of wire has still been looked at
const JOINTS = [4, 3], PARTS = [32, 34], HOLD = 1.4, FRAME = 9, HELP = 6, SAFE = 11; // stretches of line, bad joints, s to record one, degrees off the middle, more for touch, m from the wire
export const REACH = 48; // m the camera sees a hot joint from
const nameOf = { near: 'Too close', far: 'Too far', fast: 'Too fast', frame: 'Off the line' };
export const inspect = {
  lamp: true, noLight: true, dark: () => 0,
  button: g => wearHeat(g), label: heatLabel,
  start() {
    const lines = [{ length: POWER.length, at: powerAt, y: wireY }, LAKE_LINE], line = [], hot = [];
    lines.forEach(({ length, at, y }, n) => {
      for (let i = 0; i < PARTS[n]; i++) { const s = (i + 0.5) * length / PARTS[n]; line.push({ n, ...at(s, 0), y: y(s), seen: false }); }
      // Bad joints in different stretches of the line, on any of the three wires.
      for (let i = 0; i < JOINTS[n]; i++) { const s = (i + 0.15 + Math.random() * 0.7) * length / JOINTS[n], side = POWER.wires[Math.floor(Math.random() * 3)]; hot.push({ n, kind: 'joint', ...at(s, side), y: y(s), held: 0, found: false }); }
    });
    return { n: 0, line, hot, begun: false, lit: 0, total: 0, on: false, wrong: '' };
  },
  step(g, f, dt) {
    const h = g.heli, see = g.sight ?? { x: h.x - Math.sin(h.yaw) * 40, z: h.z - Math.cos(h.yaw) * 40 }, p = see.from ?? h, eye = { x: see.x - p.x, y: Math.max(WATER, groundHeight(see.x, see.z)) - p.y, z: see.z - p.z }, long = Math.hypot(eye.x, eye.y, eye.z) || 1;
    // The middle of the picture is judged from where the player looks, the distance from the helicopter.
    const off = o => { const b = { x: o.x - p.x, y: o.y - p.y, z: o.z - p.z }, d = Math.hypot(o.x - h.x, o.y - h.y, o.z - h.z); return { o, d, a: Math.acos(clamp((eye.x * b.x + eye.y * b.y + eye.z * b.z) / (long * Math.hypot(b.x, b.y, b.z)), -1, 1)) * 180 / Math.PI - (g.crewLight ? HELP : 0) }; };
    const parts = f.line.filter(o => o.n === f.n).map(off), near = Math.min(...parts.map(p => p.d)), framed = parts.filter(p => p.a < FRAME), best = framed.length ? framed.reduce((a, b) => (b.d < a.d ? b : a)) : parts[0], pace = Math.hypot(h.vx, h.vy, h.vz);
    f.near = near; f.on = false; f.wrong = ''; f.look = framed.length ? parts.reduce((a, b) => (b.a < a.a ? b : a)).o : null; // the zoomed picture follows the wire
    if (h.grounded || near > 120) return;
    f.wrong = near < SAFE ? 'near' : !framed.length ? 'frame' : best.d > REACH ? 'far' : pace > T.lineScan ? 'fast' : '';
    f.on = g.ir && !f.wrong;
    if (f.on) f.begun = true; // the first good picture starts the count
    if (!f.begun) return; // nor does the way to the second line
    f.total += dt; if (f.on) f.lit += dt;
    if (f.on) for (const p of parts) if (p.a < SWEEP && p.d < REACH * 1.3) p.o.seen = true;
    for (const o of f.hot) {
      if (o.found || o.n !== f.n) continue; const s = off(o);
      o.held = f.on && s.a < FRAME * 0.75 && s.d < REACH && clearTo(h, o) >= 1 ? o.held + dt : Math.max(0, o.held - dt);
      if (o.held >= HOLD) { o.found = true; const n = f.hot.filter(o => o.n === f.n && !o.found).length; g.emit('delivered', `A hot joint, on its way to breaking. Marked for the lineman. ${n ? `${n} more somewhere on the line.` : f.n ? 'That is all of them.' : 'That is all of them here. Now the line at the lake, from the lodge to the power station under the waterfall. It has three.'}`); if (!n && !f.n) { f.n = 1; f.begun = false; break; } }
    }
  },
  zone: () => null,
  done: (g, f) => f.hot.every(o => o.found),
  care: (g, f) => (f.total > 0 ? 100 * f.lit / f.total : 100),
  result: (g, f) => `A clear picture ${Math.round(f.total > 0 ? 100 * f.lit / f.total : 100)}% of the time.`,
  target(g, f) {
    const o = f.line.filter(o => o.n === f.n && !o.seen).sort((a, b) => far(a, g.heli) - far(b, g.heli))[0] ?? f.hot.find(o => o.n === f.n && !o.found);
    return o && { x: o.x, y: o.y, z: o.z, label: f.begun && far(o, g.heli) < 400 ? 'Look here' : f.n ? 'Power line at the lake' : 'Power line' };
  },
  brief(g, f) {
    if (f.n && !(f.near < 70)) return 'Follow the river through the Narrows. The second line runs along the east shore of the lake.';
    if (g.heli.grounded || !(f.near < 70)) return 'A tired joint in a wire gets hot long before it breaks. Fly to the power line southwest of base.';
    if (!g.ir) return 'Switch to infrared. A bad joint glows white.';
    if (f.wrong === 'near') return `Too close to the wires. Keep more than ${SAFE} m away.`;
    if (f.wrong === 'far') return 'Closer. From here a hot joint is too small to see.';
    if (f.wrong === 'fast') return `Slower, under ${Math.round(T.lineScan * 3.6)} km/h, or the picture smears.`;
    if (f.wrong === 'frame') return 'Turn the view until the wires run through the middle of the picture.';
    if (f.hot.some(o => o.held > 0.2 && !o.found)) return 'Something glows. Hold it in the middle.';
    return f.line.every(o => o.seen || o.n !== f.n) ? 'You have seen the whole line. Go back for the joints you missed.' : 'Fly beside the line, slowly, and slide the view along the wires. The blue beads vanish where the picture was clear, so look where there are still some.';
  },
  gauge: (g, f) => (f.begun || f.n ? { name: 'Clear picture', whole: true, text: `${Math.round(f.total > 0 ? 100 * f.lit / f.total : 100)}%`, bad: !f.on, extra: ['Hot joints', `${f.hot.filter(o => o.n === f.n && o.found).length} of ${JOINTS[f.n]}`], state: nameOf[f.wrong] } : null),
};
