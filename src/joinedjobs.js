// Jobs that join two kinds of work: avalanche charges and then a rescue, a diver who has to be flown low, and a
// satellite that one helicopter scouts and another lifts. Each works on a Game through `g.field`; there is no rendering here.
import { TUNE as T } from './tuning.js';
import { AIRCRAFT, downwash } from './aircraft.js';
import { massOf, weightOn } from './flight.js';
import { discomfort } from './missions.js';
import { beacon, blast } from './snow.js';
import { roofAdvice, settled, tooHeavy } from './cityjobs.js';
import { CORNICES, FALLEN, RIB, STATION, STATION_DROP } from './arctic.js';
import { RIG, ROOFS } from './city.js';
import { groundHeight, WATER } from './world.js';

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const far = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const at = p => ({ x: p.x, z: p.z, y: groundHeight(p.x, p.z) });
const parked = (g, p, r) => g.heli.grounded && g.heli.lever < 0.25 && far(g.heli, p) < r;

/* ---- Charges first, then the rescue ---- */
const SETTLED = 11; // s until a slide has run out
const hanging = f => f.slabs.filter(s => !s.gone);
export const gullies = {
  restart: true, dark: () => 0,
  // Only the two slopes beside the skier are loaded. The others came down on their own.
  start: () => ({ slabs: CORNICES.map((c, i) => ({ ...at(c), skip: i % 3 === 0, gone: i % 3 === 0, t: i % 3 === 0 ? 99 : 0 })), charges: [], wait: 0, skier: at(RIB), phase: 'clear', left: 100, held: 0, rumble: 0, begun: false }),
  tool: (g, f) => f.phase === 'clear' && !g.heli.grounded,
  label: () => 'Drop charge',
  ready: (g, f) => blast.ready(g, f),
  button: g => blast.button(g),
  step(g, f, dt) {
    const h = g.heli, was = g.run.missed;
    if (!h.grounded) f.begun = true;
    if (f.begun && f.phase !== 'home') f.left -= T.coldDrain * dt;
    if (f.phase === 'clear') {
      blast.step(g, f, dt); if (g.crashed) return;
      if (g.run.missed > was) f.left -= 8;
      // A helicopter that hangs about below loaded snow shakes it loose.
      f.near = far(h, f.skier) < 70 && h.y - f.skier.y < 60 && hanging(f).length > 0;
      f.rumble = clamp(f.rumble + (f.near ? dt / 9 : -dt / 6), 0, 1);
      if (f.rumble >= 1) { f.rumble = 0; const s = hanging(f)[0]; s.gone = true; f.left -= 30; g.emit('missed', 'Your downwash shook a slope loose! It ran past the skier by a hair. Clear the snow before you go down there.'); }
      if (!hanging(f).length && f.slabs.every(s => s.t > SETTLED)) { f.phase = 'lift'; g.emit('delivered', 'Both gullies are empty, and the snow has settled. Now lower the basket beside the patrol.'); }
    } else for (const s of f.slabs) s.t += dt;
    beacon.step(g, f, dt);
  },
  zone(g, f) { return f.phase === 'clear' ? blast.zone(g, f) : beacon.zone(g, f); },
  done: (g, f) => beacon.done(g, f),
  care: (g, f) => clamp(f.left, 0, 100),
  result: (g, f) => beacon.result(g, f),
  target(g, f) { return f.phase !== 'clear' ? beacon.target(g, f) : blast.target(g, f) ?? null; },
  brief(g, f) {
    if (f.phase === 'home' || f.phase === 'lift') return beacon.brief(g, f);
    if (f.rumble > 0.25) return 'The snow above is groaning! Get away from here until both slopes are down.';
    if (hanging(f).length === 2 && !f.charges.length && far(g.heli, f.slabs[1]) > 170) return 'A skier with a broken leg sits on a rib of rock between two gullies. Loaded snow hangs above both. Bring it down first, from above, before anyone hovers below.';
    return blast.brief(g, f);
  },
  gauge(g, f) { return { name: 'Skier', whole: true, text: `${Math.round(clamp(f.left, 0, 100))}%`, bad: f.left < 45 || f.rumble > 0.25, extra: f.phase !== 'clear' ? null : f.charges[0] ? ['Blast in', `${Math.ceil(f.charges[0].fuse)} s`] : ['Loaded slopes', `${hanging(f).length}`] }; },
};

/* ---- A diver with the bends ---- */
const DIVER = 175, LOW = 20, HANDOVER = 3; // kg with a medic, m above the sea that does no harm, s
const chamber = ROOFS[2];
/** How fast the bubbles grow. Every meter above LOW makes it worse. */
export const swelling = y => 0.25 + Math.max(0, y - WATER - LOW) / 20;
export const bends = {
  restart: true, dark: () => 0,
  start: () => ({ phase: 'wait', held: 0, left: 100, high: 0 }),
  step(g, f, dt) {
    const h = g.heli, bump = Math.max(0, (g.touchdown ?? 0) - 1) * 8; g.touchdown = 0;
    if (f.phase === 'wait') {
      f.held = parked(g, RIG, RIG.r ?? 11) ? f.held + dt : 0;
      if (f.held >= HANDOVER) { Object.assign(f, { phase: 'home', held: 0 }); h.cabin = DIVER; g.emit('attach', 'The diver and a medic are in. Drop down to the waves, and stay low all the way.'); }
      return;
    }
    f.high = h.y - WATER - LOW;
    f.left -= (T.bendsDrain * swelling(h.y) + 0.6 * discomfort(g)) * dt + bump;
    f.held = settled(g) && far(h, chamber) < chamber.r && h.y > chamber.y - 1 ? f.held + dt : 0;
    if (f.left <= 0) { h.cabin = 0; g.emit('job-failed', 'The diver passed out, so the medic called for a boat with a pressure chamber. They will recover. Go again, lower.'); g.placeAtPad('rig'); }
  },
  zone: (g, f) => (f.phase === 'wait' ? { x: RIG.x, z: RIG.z, r: 9 } : chamber),
  done: (g, f) => f.phase === 'home' && f.held >= HANDOVER,
  care: (g, f) => clamp(f.left, 0, 100),
  result(g, f) { g.heli.cabin = 0; return `The diver’s condition: ${Math.round(clamp(f.left, 0, 100))}%.`; },
  target: (g, f) => (f.phase === 'wait' ? { x: RIG.x, y: RIG.y, z: RIG.z, label: 'Pick up the diver' } : { x: chamber.x, y: chamber.y, z: chamber.z, label: 'Pressure chamber, on the roof' }),
  brief(g, f) {
    const h = g.heli, d = far(h, chamber);
    if (f.phase === 'wait') return f.held > 0 ? 'Stay down while they carry the diver in.' : 'A diver on the oil rig came up too fast and has the bends: bubbles in the blood, which grow as the air gets thinner. Land on the rig.';
    if (f.held > 0) return 'Collective down. They roll the diver to the pressure chamber.';
    if (d < chamber.r && h.grounded) return tooHeavy(g) ? roofAdvice(g) : 'Lower the collective, so they can come close.';
    if (d < 90) return 'The chamber is under this roof. Come in low over the edge and settle softly.';
    if (h.grounded) return 'Off the deck and straight down to the waves.';
    if (f.high > 25) return `Much too high! Every meter makes the bubbles grow. Come down ${Math.round(f.high)} m.`;
    if (f.high > 6) return h.x > 230 ? `Lower. ${Math.round(f.high)} m less is safe for the diver.` : 'Fly between the buildings where you can, and over them only where you must.';
    return h.x > 230 ? 'Good height. Keep it low and smooth over the water, and watch for ships.' : 'Good height. Follow the streets, and leave room for the rotor.';
  },
  gauge: (g, f) => (f.phase === 'wait' ? null : { name: 'Diver', whole: true, text: `${Math.round(clamp(f.left, 0, 100))}%`, bad: f.left < 55 || f.high > 25, extra: ['Too high by', f.high > 0.5 ? `${Math.round(f.high)} m` : 'nothing'] }),
};

/* ---- One helicopter scouts, another lifts ---- */
const ENGINEER = 100, BEARS = 480, STEP = 3, TOUCH = 45, SEEN = 120; // kg, kg the ice carries, s, kg that keep the skids still, m
const SCALE = 970; // kg that cracks are measured against
/** Below this height over the satellite the downwash of this helicopter breaks the ice. */
export const pressesBelow = g => 17 * downwash(g.craft);
const place = p => ({ x: p.x + 10, z: p.z + 3, r: 5 });
const ourPad = g => ['base', 'station'].includes(g.pad?.id) && g.heli.lever < 0.25;
const nearPad = g => (far(g.heli, STATION) < far(g.heli, g.home) ? { ...at(STATION) } : g.home);
export const satellite = {
  dark: () => 0,
  start(g) {
    const p = at(FALLEN[Math.floor(Math.random() * FALLEN.length)]), c = g.cargo[0];
    if (c) { c.home = { x: p.x, z: p.z }; g.sendHome(c); }
    return { phase: 'board', held: 0, load: 0, crack: 0, work: 0, found: false, site: p };
  },
  step(g, f, dt) {
    const h = g.heli, c = g.cargo[0], s = place(f.site); if (!c) return;
    f.load += (weightOn(h) - f.load) * Math.min(1, dt / 0.25);
    const bump = Math.max(0, (g.touchdown ?? 0) - 0.9) * 0.16 * massOf(h) / SCALE; g.touchdown = 0; f.over = f.press = false;
    if (g.carry === c && f.phase !== 'lift') { g.letGo(); g.emit('miss', 'There are no straps on it yet. The engineer has to go first.'); }
    // After a crash the engineer waits at the pad again.
    if (['fly', 'strap'].includes(f.phase) && !h.cabin) Object.assign(f, { phase: 'board', held: 0 });
    if (f.phase === 'back' && !h.cabin) f.phase = 'lift';
    if (f.phase === 'board') {
      f.held = ourPad(g) && h.grounded ? f.held + dt : 0;
      if (f.held >= STEP) { Object.assign(f, { phase: 'fly', held: 0 }); h.cabin = ENGINEER; g.emit('attach', 'The engineer is in, with a bag of straps. The satellite came down somewhere on the ice west of the station.'); }
      return;
    }
    if (f.phase === 'fly' && !f.found && far(h, f.site) < SEEN) { f.found = true; g.emit('delivered', 'There it is, with its parachute still on! The ice around it is cracked. Rest on it as lightly as you can.'); }
    const on = h.grounded && far(h, f.site) < 26, was = Math.floor(f.crack / 20);
    if (on) { f.over = f.load > BEARS; f.crack += 100 * (bump + Math.max(0, f.load - BEARS) / SCALE * 0.4 * dt); }
    // A big rotor presses on the ice from above as well.
    else if (f.phase === 'lift' && far(h, f.site) < 24) { const low = 1 - h.agl / pressesBelow(g); if (low > 0) { f.press = true; f.crack += T.icePress * Math.min(1, low * 3) * dt; } }
    if (Math.floor(f.crack / 20) > was) g.emit('crack', '');
    if (f.crack >= 100) { Object.assign(f, this.start(g)); h.cabin = 0; g.emit('job-failed', 'The ice gave way. Divers from the station tied a float to the satellite and set it on fresh ice. Start again, more lightly.'); g.placeAtPad('station'); return; }
    if (f.phase === 'fly' && on && far(h, s) < s.r && !f.over && f.load >= TOUCH) {
      f.work += dt; f.working = true;
      if (f.work >= T.strapWork) { f.phase = 'back'; g.emit('delivered', 'Four straps on, and the engineer is back in. Now bring something bigger: the Atlas is ready at the ice station.'); }
    } else f.working = false;
    if (f.phase === 'back' && parked(g, STATION, 9)) { h.cabin = 0; f.phase = 'lift'; g.emit('attach', `The engineer is out. ${g.craft === 'heavy' || g.craft === 'tandem' ? 'Hook up and go.' : 'Change to the Atlas here.'}`); }
    if (f.phase === 'lift' && g.carry !== c && c.onGround && far(c, STATION_DROP) < STATION_DROP.r && Math.hypot(c.vx, c.vz) < 0.4) c.delivered = true;
  },
  zone: (g, f) => (f.phase === 'fly' ? (f.found ? place(f.site) : null) : f.phase === 'back' ? { x: STATION.x, z: STATION.z, r: 9 } : f.phase === 'lift' && g.carry ? STATION_DROP : null),
  done: (g, f) => f.phase === 'lift' && !!g.cargo[0]?.delivered,
  care: (g, f) => clamp(Math.min(100 - f.crack, g.cargo[0]?.health ?? 100), 0, 100),
  result: (g, f) => `The ice stayed ${Math.round(clamp(100 - f.crack, 0, 100))}% unbroken, the satellite arrived at ${Math.ceil(g.cargo[0]?.health ?? 100)}%.`,
  target(g, f) {
    const c = g.cargo[0]; if (!c) return null;
    if (f.phase === 'board') return { ...nearPad(g), label: 'Pick up the engineer' };
    if (f.phase === 'fly') return f.found ? { ...at(place(f.site)), label: 'Rest lightly on the ice' } : { x: 715, z: -155, y: 12, label: 'Search the ice here' };
    if (f.phase === 'back') return { ...at(STATION), label: 'Land at the ice station' };
    if (g.carry) return { ...at(STATION_DROP), label: 'Set the satellite down here' };
    return AIRCRAFT[g.craft].lift < c.mass ? { ...at(STATION), label: 'Change to the Atlas here' } : { x: c.x, z: c.z, y: c.y + 3, label: 'Hook up the satellite' };
  },
  brief(g, f) {
    const h = g.heli, c = g.cargo[0]; if (!c) return '';
    if (f.phase === 'board') return f.held > 0 ? 'Stay down while the engineer climbs in.' : 'A satellite has come down on the sea ice. Take the engineer out in the Wren first, because the ice will not carry more.';
    if (f.phase === 'fly') {
      if (!f.found) return 'Search the ice west of the station. An orange parachute lies beside it.';
      if (f.over) return 'Too heavy, the ice is cracking! Raise the collective a little.';
      if (f.working) return 'Hold it just like that while the engineer ties the straps.';
      if (h.grounded && far(h, f.site) < 26) return f.load < TOUCH ? 'Almost flying. Lower the collective a touch, so the skids hold still.' : 'Closer. The engineer has to reach the satellite from the ring.';
      return `Touch down softly in the ring, and keep the power on. The ice carries ${BEARS} of your ${Math.round(massOf(h) / 10) * 10} kg.`;
    }
    if (f.phase === 'back') return 'The straps are on. Bring the engineer to the ice station.';
    if (f.press) return `Your downwash is breaking the ice! Stay more than ${Math.round(pressesBelow(g))} m above it.`;
    if (g.carry) return far(c, STATION_DROP) < 40 ? 'Lower it into the ring by the station.' : 'Straight up until it is clear of the ice, then to the station.';
    if (AIRCRAFT[g.craft].lift < c.mass) return `The satellite weighs ${c.mass} kg. Land at the ice station, open the Hangar and take the Atlas.`;
    return `It hangs on a long line, so you can stay high. Below ${Math.round(pressesBelow(g))} m your downwash breaks the ice around it.`;
  },
  gauge: (g, f) => (f.phase === 'board' ? null : { name: 'Ice unbroken', text: `${Math.round(clamp(100 - f.crack, 0, 100))}%`, bad: f.over || f.press || f.crack > 50, extra: f.phase === 'fly' && f.found && far(g.heli, f.site) < 26 ? ['Weight on ice', `${Math.round(f.load / 10) * 10}/${BEARS} kg`] : null }),
};
