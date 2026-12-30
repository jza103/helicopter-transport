// The harbor pilot job: a freighter that keeps sailing, a deck that heaves, and a pilot to put
// aboard it by setting down on the deck. Works on a Game; there is no rendering here.
import { TUNE as T } from './tuning.js';
import { LANE, shipBoxes } from './city.js';
import { WATER } from './world.js';
import { discomfort } from './missions.js';

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const DECK = 5, SPOT = { ahead: 22, r: 9 }; // m: deck above the map's zero, and the clear spot ahead of the ship's middle
const BOARDING = 4, HANDOVER = 3; // s
const PILOT = 85; // kg with a bag

const spot = f => ({ x: f.x, z: f.z - SPOT.ahead, y: f.y, r: SPOT.r });
const float = (g, f) => {
  f.y = DECK + T.shipHeave * Math.sin(g.time * 0.75);
  for (const [i, s] of shipBoxes(f.x, f.z, f.y).entries()) Object.assign(g.movers[i] ??= {}, s, { vx: 0, vz: -f.speed });
};

/** Sitting on the deck in the ring with the lever down, not sliding. */
const onDeck = (g, f) => { const h = g.heli, at = spot(f); return h.grounded && h.lever < 0.25 && h.y > WATER + 2 && Math.hypot(h.x - at.x, h.z - at.z) < at.r && Math.hypot(h.vx, h.vz + f.speed) < 1.5; };

export const ship = {
  restart: true, // the pilot starts over with you
  dark: () => 0,
  start(g) { const f = { x: LANE.x, z: LANE.from, y: DECK, speed: 0, phase: 'board', held: 0 }; g.movers = []; float(g, f); return f; },
  step(g, f, dt) {
    const h = g.heli;
    // It sets off when the pilot boards, and eases off before it runs out of sea room.
    const want = f.phase === 'board' ? 0 : T.shipSpeed * clamp((f.z - LANE.to) / 60, 0, 1);
    f.speed += clamp(want - f.speed, -0.5 * dt, 0.5 * dt); f.z -= f.speed * dt; float(g, f);
    if (f.phase === 'board') {
      f.held = g.pad?.id === 'base' && h.lever < 0.25 ? f.held + dt : 0;
      if (f.held >= BOARDING) { f.phase = 'fly'; f.held = 0; h.cabin = PILOT; g.comfort = 100; g.emit('attach', 'The harbor pilot climbs in. The ship is on its way in.'); }
      return;
    }
    if (f.phase === 'fly') {
      g.comfort -= discomfort(g) * dt;
      if (g.touchdown > 1) g.comfort -= (g.touchdown - 1) * 12;
      g.touchdown = 0;
      const down = onDeck(g, f);
      f.held = clamp(f.held + (down ? dt : -dt), 0, HANDOVER);
      if (f.held >= HANDOVER) { f.phase = 'clear'; h.cabin = 0; g.emit('delivered', 'The pilot is on deck and on the way to the bridge. Lift off and climb away.'); }
      else if (g.comfort <= 0) { g.emit('job-failed', 'The pilot has had enough and is going back by boat. Pick up the next one, gently.'); g.comfort = 100; h.cabin = 0; g.field = ship.start(g); }
    }
  },
  zone: (g, f) => (f.phase === 'fly' ? spot(f) : f.phase === 'board' ? { ...g.home, r: 9 } : null),
  done: (g, f) => f.phase === 'clear' && !g.heli.grounded && g.heli.y > f.y + 7,
  care: g => clamp(g.comfort, 0, 100),
  result: g => `The pilot’s comfort: ${Math.round(clamp(g.comfort, 0, 100))}%.`,
  target(g, f) {
    if (f.phase === 'board') return { ...g.home, label: 'Pick up the harbor pilot' };
    const at = spot(f); return { x: at.x, z: at.z, y: at.y + 2, label: f.phase === 'fly' ? 'Land on the deck here' : 'Climb away' };
  },
  brief(g, f) {
    if (f.phase === 'board') return f.held > 0 ? 'Stay down while the pilot climbs in.' : 'The harbor pilot boards at the heliport. Land there and lower the collective.';
    const at = spot(f), h = g.heli, away = Math.hypot(h.x - at.x, h.z - at.z);
    if (f.phase === 'clear') return 'Lift off and climb away from the ship.';
    if (away > 120) return 'Meet the freighter in the sea lane. Come up from behind and match its speed.';
    if (f.held > 0) return 'Keep the collective down while the pilot steps off.';
    if (h.grounded) return away > at.r ? 'The pilot wants to step off in the ring ahead of the bridge. Lift and move there.' : 'Lower the collective all the way.';
    if (away > 25) return `Close in over the open deck, ahead of the bridge. The ship sails north at ${Math.round(f.speed * 3.6)} km/h.`;
    return 'Match the ship’s speed over the ring, then set down. The deck rises and falls, so settle with it and lower the collective.';
  },
  gauge(g, f) {
    if (f.phase === 'board') return null;
    const v = Math.hypot(g.heli.vx, g.heli.vz + f.speed) * 3.6, near = Math.hypot(g.heli.x - f.x, g.heli.z - f.z) < 150;
    return { name: 'Speed past ship', text: near ? `${Math.round(v)} km/h` : 'far off', bad: near && v > 25, extra: ['Comfort', `${Math.round(clamp(g.comfort, 0, 100))}%`] };
  },
};
