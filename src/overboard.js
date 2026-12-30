// Man overboard: a night search over the harbor with infrared and the searchlight, then a pickup
// out of the water with the basket or the rope. Works on a Game through `g.field`; no rendering here.
import { TUNE as T } from './tuning.js';
import { ROOFS } from './city.js';
import { WATER } from './world.js';
import { heatLabel, lamp, stowHeat, tooDim, wearHeat } from './field.js';
import { discomfort, stowed } from './missions.js';
import { roofAdvice, settled, tooHeavy } from './cityjobs.js';

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const far = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
/** Where the sailor was last seen, and how far they can have drifted. */
export const DRIFT = { x: 410, z: 60, r: 130 };
const HOSPITAL = ROOFS[1], SEEN = 2, HOLD = 4, REACH = 5; // s of light, s to climb in or be handed over, m a swimmer can cover
const float = (kind, a, r, more) => ({ kind, x: DRIFT.x + Math.sin(a) * r, z: DRIFT.z + Math.cos(a) * r, y: WATER, dir: Math.random() * 6.283, ...more });

export const overboard = {
  restart: true, lamp: true, dark: () => 1,
  /** The light is aimed by the view only while searching. After that the crew holds it. */
  searching: f => f.phase === 'search',
  button: g => wearHeat(g), label: heatLabel,
  start(g) {
    stowHeat(g);
    const a = Math.random() * 6.283, sailor = float('sailor', a, 40 + Math.random() * 70);
    const seals = [1, 2, 3].map(i => float('seal', a + i * 1.57 + Math.random() * 0.5, 35 + Math.random() * 90, { swims: 1.4 }));
    return { phase: 'search', left: 100, seen: 0, held: 0, begun: false, sailor, hot: [sailor, ...seals], hold: null };
  },
  step(g, f, dt) {
    const h = g.heli, b = g.hook, s = f.sailor;
    for (const o of f.hot) {
      if (o.held > 1.5) continue; // a seal that was looked at dives
      if (o.swims) o.dir += Math.sin(g.time * 0.4 + o.x) * 0.4 * dt; else if (f.phase !== 'search') continue;
      const v = o.swims ?? 0.3; if (far(o, DRIFT) > DRIFT.r) o.dir = Math.atan2(DRIFT.x - o.x, DRIFT.z - o.z);
      o.x += Math.sin(o.dir) * v * dt; o.z += Math.cos(o.dir) * v * dt;
    }
    if (!h.grounded) f.begun = true;
    if (f.begun) f.left -= T.coldWater * (f.phase === 'home' ? 0.25 : 1) * dt;
    if (f.phase === 'search') {
      const l = (f.lamp = lamp(g));
      f.on = l.power > 0 && far(s, l) < l.r + 0.8;
      f.seen = clamp(f.seen + (f.on ? dt : -dt), 0, SEEN);
      if (f.seen >= SEEN) { f.phase = 'lift'; f.on = false; f.hold = s; stowHeat(g); g.emit('delivered', `There! The crew keeps the light on them. ${g.rig === 'rope' ? 'Bring the stretcher down beside them.' : 'Lower the basket beside them.'}`); return; }
      const seal = f.hot.find(o => o.swims && !(o.held > 1.5) && l.power > 0 && far(o, l) < l.r + 0.5);
      if (seal && (seal.held = (seal.held ?? 0) + dt) > 1.5) { f.hot = f.hot.filter(o => o !== seal); g.emit('miss', 'Only a seal, and it dives away. Keep looking.'); }
    }
    if (f.phase === 'lift') {
      const down = b.onGround && !stowed(g) && far(b, s) < REACH && Math.hypot(b.vx, b.vz) < 1.2;
      f.held = clamp(f.held + (down ? dt : -dt), 0, HOLD);
      if (f.held >= HOLD) { f.phase = 'home'; f.held = 0; f.hold = null; f.hot = []; g.aboard = true; g.comfort = 100; g.emit('attach', g.rig === 'rope' ? 'They are in the stretcher. Lift gently and head for the city hospital.' : 'They are in the basket. Raise it and head for the city hospital.'); }
    }
    if (f.phase === 'home') {
      f.left += Math.min(0, g.comfort - 100) - discomfort(g) * dt; g.comfort = 100;
      const down = b.onGround && !stowed(g) && b.y > HOSPITAL.y - 1 && far(b, HOSPITAL) < HOSPITAL.r && Math.hypot(b.vx, b.vz) < 1;
      f.held = clamp(f.held + (down ? dt : -dt), 0, HOLD);
    }
    if (f.left <= 0) { g.emit('job-failed', 'The water is too cold for this attempt, so a patrol boat picked them up. Go again.'); g.placeAtPad('base'); }
  },
  zone: (g, f) => (f.phase === 'home' ? HOSPITAL : null),
  done: (g, f) => f.phase === 'home' && (stowed(g) ? settled(g) && g.heli.y > HOSPITAL.y - 1 && far(g.heli, HOSPITAL) < HOSPITAL.r + 1 : f.held >= HOLD),
  care: (g, f) => clamp(f.left, 0, 100),
  result: (g, f) => `Body warmth at ${Math.round(clamp(f.left, 0, 100))}%.`,
  target(g, f) {
    if (f.phase === 'search') return far(g.heli, DRIFT) > DRIFT.r + 30 ? { x: DRIFT.x, z: DRIFT.z, y: 8, label: 'Last seen here' } : null;
    if (f.phase === 'home') return { x: HOSPITAL.x, y: HOSPITAL.y, z: HOSPITAL.z, label: stowed(g) ? 'Land on the city hospital' : 'City hospital' };
    return { ...f.sailor, y: WATER + 2, label: g.rig === 'rope' ? 'Set the stretcher down here' : 'Lower the basket here' };
  },
  brief(g, f) {
    if (f.phase === 'home') {
      if (f.held > 0) return 'Hold it there while the nurses take over.';
      if (stowed(g) && tooHeavy(g) && far(g.heli, HOSPITAL) < 60) return g.heli.grounded ? roofAdvice(g) : `The roof carries ${T.roofHolds} kg, less than you weigh. Settle softly, and keep the power on.`;
      if (stowed(g)) return 'Fly smoothly, and land on the roof with the red cross.';
      if (g.rig === 'rope') return 'The sailor hangs below you. Start and stop slowly, and set them down on the roof with the red cross.';
      return g.spin > 1.5 ? 'The basket is spinning. Ease into forward flight, or lower it.' : 'Fly forward at about 30 km/h while you raise the basket, so it does not spin.';
    }
    if (f.phase === 'lift') {
      const d = far(g.hook, f.sailor);
      if (f.held > 0) return 'Hold it there. They are climbing in.';
      if (far(g.heli, f.sailor) > 15) return 'Hover over the light. There is nothing out here to judge your drift by, so watch the wind and your speed.';
      return stowed(g) ? 'Hover here and lower the basket to the water.' : d > REACH ? `They cannot swim far. The ${g.rig === 'rope' ? 'stretcher' : 'basket'} is ${Math.round(d)} m away.` : 'Down to the water, beside them.';
    }
    if (far(g.heli, DRIFT) > DRIFT.r + 30) return 'A sailor went overboard east of the docks, and the water is cold. Infrared shows anything warm.';
    if (g.lampOff && g.ir) return 'Warm things glow white. Switch your searchlight on and hold it on one.';
    if (!(f.lamp?.power > 0)) return tooDim(g);
    if (g.ir && f.seen <= 0.2) return 'Warm things glow white. Hold the light on one to see what it is.';
    return f.seen > 0.2 ? 'Someone is waving. Hold the light still.' : 'The light points at the middle of your view. Seals are warm too, so check what you find.';
  },
  gauge: (g, f) => (f.begun ? { name: 'Warmth', whole: true, text: `${Math.round(clamp(f.left, 0, 100))}%`, bad: f.left < 45 } : null),
};
