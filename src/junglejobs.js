// Jungle jobs: scanning for ruins with a laser that sees through the leaves, a sleeping animal in a
// net, and a village in a flood. Each works on a Game through `g.field`; there is no rendering here.
import { TUNE as T } from './tuning.js';
import { SCAN, VILLAGES } from './jungle.js';
import { AIRCRAFT, loudness } from './aircraft.js';
import { discomfort } from './missions.js';
import { groundHeight } from './world.js';

const CELL = 20, WIDE = 13, LEAN = 0.3, WET = 0.4; // m along a line, m to either side, rad, how much rain blinds the laser
const N = SCAN.long / CELL;
export const lineZ = i => SCAN.z + (i - (SCAN.lines - 1) / 2) * SCAN.gap;
const kmh = v => Math.round(v * 3.6 / 5) * 5;
const left = f => f.cells.filter(c => !c.done).length;
const clean = f => 100 * (f.cells.length - left(f)) / Math.max(1, f.cells.length - left(f) + f.gaps);
/** The end of a line with work left that is nearest to the helicopter, the current line first. */
function next(g, f) {
  const h = g.heli; let best = null, least = Infinity;
  for (let i = 0; i < SCAN.lines; i++) {
    const open = f.cells.filter(c => c.line === i && !c.done);
    if (!open.length) continue;
    // Along the line in the direction of flight; otherwise from whichever end is closer.
    const on = Math.abs(h.z - lineZ(i)) < WIDE, way = Math.sign(h.vx) || 1, ahead = on ? open.filter(c => (c.x - h.x) * way > -CELL / 2) : [];
    const pick = ahead.length ? ahead.sort((a, b) => Math.abs(a.x - h.x) - Math.abs(b.x - h.x))[0] : [open[0], open.at(-1)].sort((a, b) => Math.abs(a.x - h.x) - Math.abs(b.x - h.x))[0];
    const d = Math.hypot(pick.x - h.x, (pick.z - h.z) * 1.5) - (ahead.length ? 200 : 0);
    if (d < least) { least = d; best = pick; }
  }
  return best;
}
/** What keeps the scanner from seeing the ground right now, or nothing. */
export function blind(g) {
  const h = g.heli;
  return g.rain.here > WET ? 'rain' : h.agl < T.scanLow ? 'low' : h.agl > T.scanHigh ? 'high' : Math.hypot(h.vx, h.vz) > T.scanFast ? 'fast' : Math.max(Math.abs(h.pitch), Math.abs(h.roll)) > LEAN ? 'lean' : '';
}
export const scan = {
  dark: () => 0,
  start: () => ({ gaps: 0, begun: false, at: null, cells: Array.from({ length: SCAN.lines * N }, (_, n) => { const line = Math.floor(n / N), x = SCAN.x - SCAN.long / 2 + (n % N + 0.5) * CELL, z = lineZ(line); return { line, x, z, y: groundHeight(x, z), done: false, gap: false }; }) }),
  step(g, f) {
    const h = g.heli, v = Math.hypot(h.vx, h.vz), along = v > 5 && Math.abs(h.vx) > 0.85 * v;
    f.why = blind(g);
    const c = along ? f.cells.find(c => Math.abs(h.x - c.x) < CELL / 2 && Math.abs(h.z - c.z) < WIDE) ?? null : null;
    f.on = !!c && !f.why;
    if (c === f.at) return;
    f.at = c;
    if (!c || c.done) return;
    // Rain is nobody's fault: that part just has to be flown again.
    if (f.why) { if (f.begun && f.why !== 'rain') { f.gaps++; c.gap = true; if ((f.told ?? -99) < g.time - 10) { f.told = g.time; g.emit('missed', 'A gap in the scan. Fly that part again.'); } } return; }
    f.begun = true; c.done = true; c.gap = false;
    const n = f.cells.filter(o => o.line === c.line && !o.done).length;
    g.emit(n ? 'click-off' : 'delivered', n || !left(f) ? '' : `Line finished. ${new Set(f.cells.filter(o => !o.done).map(o => o.line)).size} to go. There are walls down there!`);
  },
  zone: () => null,
  done: (g, f) => !left(f),
  care: (g, f) => clean(f),
  result: (g, f) => `${Math.round(clean(f))}% clean, with ${f.gaps} ${f.gaps === 1 ? 'gap' : 'gaps'} flown again.`,
  target(g, f) { const c = next(g, f); return c && { x: c.x, y: c.y + (T.scanLow + T.scanHigh) / 2, z: c.z, label: f.at ? 'Follow the line' : 'Next line' }; },
  brief(g, f) {
    const h = g.heli, c = next(g, f);
    if (!c) return '';
    if (Math.hypot(h.x - c.x, h.z - c.z) > 150) return 'The scanner is under the belly. Fly to the blue markers above the forest, north-west of the trading post.';
    const why = { rain: 'The laser cannot see through this rain. Wait until it has moved on.', low: `Too low. Climb to between ${T.scanLow} and ${T.scanHigh} m above the ground.`, high: `Too high. Come down to between ${T.scanLow} and ${T.scanHigh} m above the ground.`, fast: `Too fast. Stay under ${kmh(T.scanFast)} km/h.`, lean: 'Leaning too far. Keep it level.' }[f.why];
    if (why) return why;
    return f.at ? 'Scanning. Follow the ground as it rises and falls.' : 'Line up with the next row of markers, then fly straight along it.';
  },
  gauge: (g, f) => (f.begun ? { name: 'Clean scan', text: `${Math.round(clean(f))}%`, bad: !!f.why, extra: ['Scanned', `${Math.round(100 * (f.cells.length - left(f)) / f.cells.length)}%`] } : null),
};

/* ---- A sleeping tapir ---- */
export const NEARLY_AWAKE = 40; // %, where it starts to kick
const QUIET = 1.4; // m/s the net may move against the helicopter before the animal feels it
const { fishers, school: garden, hills } = VILLAGES;
export const tapir = {
  dark: () => 0,
  start: () => ({ sleep: 100, begun: false, rock: 0 }),
  step(g, f, dt) {
    const h = g.heli, c = g.cargo[0]; if (!c) return;
    f.rock = g.carry && !c.onGround ? Math.max(0, Math.hypot(c.vx - h.vx, c.vy - h.vy, c.vz - h.vz) - QUIET) : 0;
    if (g.carry) f.begun = true;
    if (f.begun) f.sleep -= (T.tapirWakes * loudness(g.craft) + (f.rock * 1.5 + (c.onGround ? 0 : discomfort(g) * 0.4)) * T.tapirRock) * dt + (100 - c.health) * 0.8;
    c.health = 100;
    if (f.rock > 1 && (f.told ?? -99) < g.time - 12) { f.told = g.time; g.emit('missed', 'The net is swinging, and an ear twitches. Fly slower, and gently.'); }
    // It kicks before it is awake, and the net starts to swing by itself.
    if (g.carry && !c.onGround && f.sleep < NEARLY_AWAKE && (f.kick ?? 0) < g.time) { f.kick = g.time + 3.5; const a = g.time * 5.1; c.vx += Math.cos(a) * 0.8; c.vz += Math.sin(a) * 0.8; g.emit('click-off', ''); }
    if (f.sleep > 0) return;
    Object.assign(f, this.start()); if (g.carry) g.letGo(); g.sendHome(c);
    g.emit('job-failed', 'It woke up, trotted off, and is back in the school garden. The vet has put it to sleep again.');
  },
  zone: (g) => (g.carry ? { x: hills.x, z: hills.z, r: hills.r } : null),
  done: (g, f) => f.begun && !g.carry && !!g.cargo[0]?.onGround && !g.cargo[0].lost && Math.hypot(g.cargo[0].x - hills.x, g.cargo[0].z - hills.z) < hills.r,
  care: (g, f) => Math.min(100, Math.max(0, f.sleep)),
  result: (g, f) => `${Math.round(Math.max(0, f.sleep))}% asleep on arrival.`,
  target(g) { const c = g.cargo[0]; return !c ? null : g.carry ? { x: hills.x, y: hills.y, z: hills.z, label: 'Set it down here' } : { x: c.x, y: c.y + 1.4, z: c.z, label: `Pick up the tapir, ${c.mass} kg` }; },
  brief(g, f) {
    const c = g.cargo[0]; if (!c) return '';
    if (!g.carry) return f.begun ? 'It is still asleep. Hook up the net again.' : 'A tapir keeps eating the school’s garden. The vet has put it to sleep, so fly to the school and hook up its net.';
    if (f.rock > 0.6) return 'The net is swinging. Move over it as it comes back, and slow down.';
    if (f.sleep < NEARLY_AWAKE) return 'It is kicking in its sleep! Get it down soon, and gently.';
    if (Math.hypot(g.heli.x - hills.x, g.heli.z - hills.z) < 130) return 'Slow down early. Then lower it softly into the clearing and let go.';
    return `Speed up and slow down gently, so the net hangs still. It wakes a little every minute${loudness(g.craft) > 1 ? `, and faster below the loud ${AIRCRAFT[g.craft].name}` : ''}.`;
  },
  gauge: (g, f) => (f.begun ? { name: 'Asleep', whole: true, text: `${Math.round(Math.max(0, f.sleep))}%`, bad: f.sleep < NEARLY_AWAKE || f.rock > 0.6 } : null),
};

/* ---- Flood ---- */
const PEOPLE = 33, STEP_IN = 0.6, STEP_OUT = 0.35, WEIGHT = 80, REFUEL = 9; // people, s each, kg each, kg/s
const seats = g => AIRCRAFT[g.craft].seats - 1; // one is for the crew member at the door
/** The dry spot in the village shrinks as the water rises. */
export const drySpot = f => ({ x: fishers.x, z: fishers.z, r: 4.5 + 4 * Math.max(0, f.dry) / 100 });
export const flood = {
  dark: () => 0,
  start: () => ({ dry: 100, begun: false, waiting: PEOPLE, aboard: 0, safe: 0, next: 0 }),
  step(g, f, dt) {
    const h = g.heli, down = h.grounded && h.lever < 0.25, at = (p, r) => down && Math.hypot(h.x - p.x, h.z - p.z) < r;
    if (!h.grounded) f.begun = true;
    if (f.begun) f.dry -= 100 / T.floodTime * dt;
    // After a crash everyone who was aboard is back in the village.
    if (f.aboard && !h.cabin) { f.waiting += f.aboard; f.aboard = 0; }
    f.loading = false;
    if (at(drySpot(f), drySpot(f).r) && f.waiting && f.aboard < seats(g)) {
      f.loading = true;
      if ((f.next -= dt) <= 0) { f.next = STEP_IN; f.waiting--; f.aboard++; h.cabin = f.aboard * WEIGHT; if (f.aboard === seats(g) || !f.waiting) g.emit('attach', f.waiting ? `${f.aboard} aboard, and that is every seat. ${f.waiting} still wait.` : 'That is everyone. Take them up to the farm.'); }
    } else if (at(hills, hills.r + 1)) {
      h.fuel = Math.min(g.spec.fuelMax, h.fuel + REFUEL * dt);
      if (f.aboard && (f.next -= dt) <= 0) { f.next = STEP_OUT; f.aboard--; f.safe++; h.cabin = f.aboard * WEIGHT; if (!f.aboard && f.waiting) g.emit('delivered', `${f.safe} people are safe. ${f.waiting} are still down there.`); }
    } else f.next = 0;
    if (f.dry > 0) return;
    h.cabin = 0; Object.assign(f, this.start()); g.emit('job-failed', 'The last dry ground is gone, and boats had to take everyone. Try again from the start.'); g.placeAtPad('base');
  },
  zone: (g, f) => (f.aboard && !f.loading ? { x: hills.x, z: hills.z, r: hills.r } : f.waiting ? drySpot(f) : { x: hills.x, z: hills.z, r: hills.r }),
  done: (g, f) => f.safe >= PEOPLE,
  care: (g, f) => Math.min(100, Math.max(0, f.dry)),
  result(g, f) { g.heli.cabin = 0; return `${Math.round(f.dry)}% of the dry ground was left.`; },
  target(g, f) { const up = f.aboard && !f.loading; return up || !f.waiting ? { x: hills.x, y: hills.y, z: hills.z, label: 'Take them to the hill farm' } : { x: fishers.x, y: fishers.y, z: fishers.z, label: `${f.waiting} people waiting` }; },
  brief(g, f) {
    const h = g.heli, near = p => Math.hypot(h.x - p.x, h.z - p.z);
    if (f.loading) return f.aboard < seats(g) ? `Stay down while they climb in. ${f.aboard} of ${seats(g)} seats taken.` : 'Full. Up to the farm.';
    if (f.aboard) return near(hills) < 12 && h.grounded ? 'Stay down while they step out. The farm fills your tank as well.' : 'Heavy with people, in hot thin air. Take your time to climb, then fly to the farm on the hill.';
    if (!f.begun || near(fishers) > 140) return 'The river is over its banks, and 33 people stand on the last dry ground in the fishing village. That takes the Atlas three trips.';
    return 'Land on the dry spot between the houses. It shrinks with every trip.';
  },
  gauge: (g, f) => (f.begun ? { name: 'Dry ground', whole: true, text: `${Math.round(Math.max(0, f.dry))}%`, bad: f.dry < 25, extra: ['Safe', `${f.safe} of ${PEOPLE}`] } : null),
};
