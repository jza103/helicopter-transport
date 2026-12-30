// Two light jobs over the harbor city: organs and blood between hospital roofs, and filming the
// evening news. Each works on a Game through `g.field`; there is no rendering here.
import { TUNE as T } from './tuning.js';
import { ROOFS, BLAZE } from './city.js';
import { clearTo, groundHeight, WATER } from './world.js';
import { massOf, weightOn } from './flight.js';

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const far = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

/* ---- Organ courier ---- */
/** Standing on a hospital roof so that people can come close. One that is too heavy for the roof keeps its rotor pulling. */
export const tooHeavy = g => massOf(g.heli) > T.roofHolds;
export const roofCreaks = g => weightOn(g.heli) > T.roofHolds;
export const settled = g => g.heli.grounded && (tooHeavy(g) ? !roofCreaks(g) && weightOn(g.heli) > 45 : g.heli.lever < 0.25);
export const roofAdvice = g => (roofCreaks(g) ? 'The roof is creaking' : 'Hold it like that') + `. It carries ${T.roofHolds} kg, and ${Math.round(weightOn(g.heli) / 10) * 10} kg rests on it.${roofCreaks(g) ? ' Raise the collective to take weight off.' : ''}`;
const HANDOVER = 2.5; // s with the collective down
const [bank, city, heart, children] = ROOFS;
// `box` is what is on board on the way to this roof.
export const STOPS = [
  { at: bank, box: '', then: 'The blood is on board. The city hospital is waiting for it.' },
  { at: city, box: 'blood', then: 'They have the blood. In return you carry a donor heart, for the heart clinic.' },
  { at: heart, box: 'donor heart', then: 'The heart is in good hands. One more: a kidney for the children’s hospital.' },
  { at: children, box: 'kidney', then: 'The kidney is in time. Last one: a blood sample for the laboratory of the city hospital, right across town.' },
  { at: city, box: 'blood sample' },
];
/** Each box starts fresh. What counts for the medal is how they arrived, on average, with the one on board as it is now. */
const fresh = f => { const all = f.box ? [...f.kept, clamp(f.left, 0, 100)] : f.kept; return all.length ? all.reduce((n, v) => n + v, 0) / all.length : 100; };
export const courier = {
  restart: true, dark: () => 0,
  start: () => ({ stop: 0, held: 0, left: 100, box: '', kept: [] }),
  step(g, f, dt) {
    const h = g.heli, s = STOPS[f.stop], bump = Math.max(0, (g.touchdown ?? 0) - 1) * 9;
    g.touchdown = 0;
    if (f.box) f.left -= T.organDrain * dt + bump;
    if (f.left <= 0) { g.emit('job-failed', 'It was too late for this one, so another crew brings a replacement. Go again.'); return g.placeAtPad('base'); }
    f.held = settled(g) && far(h, s.at) < s.at.r && h.y > s.at.y - 1 ? f.held + dt : 0;
    if (f.held < HANDOVER) return;
    f.held = 0; if (f.box) f.kept.push(clamp(f.left, 0, 100));
    f.stop++; f.left = 100; f.box = STOPS[f.stop]?.box ?? '';
    if (s.then) g.emit('attach', `${f.kept.length ? `Delivered at ${Math.round(f.kept.at(-1))}%. ` : ''}${s.then}`);
  },
  zone: (g, f) => STOPS[f.stop]?.at ?? null,
  done: (g, f) => f.stop >= STOPS.length,
  care: (g, f) => fresh(f),
  result: (g, f) => `The ${f.kept.length} boxes arrived at ${f.kept.map(v => Math.round(v) + '%').join(', ')}. On average ${Math.round(fresh(f))}% fresh.`,
  target(g, f) { const s = STOPS[f.stop]; return s && { x: s.at.x, y: s.at.y, z: s.at.z, label: `Land on ${s.at.name}` }; },
  brief(g, f) {
    const s = STOPS[f.stop], h = g.heli;
    if (!s) return '';
    if (tooHeavy(g) && h.grounded && far(h, s.at) < s.at.r) return roofAdvice(g);
    if (f.held > 0) return 'Collective down. The nurses are at the door.';
    if (far(h, s.at) < s.at.r && h.grounded) return 'Lower the collective, so the nurses can come close.';
    if (far(h, s.at) < 90 && tooHeavy(g)) return `This roof carries ${T.roofHolds} kg, less than you weigh. Settle softly, and keep the power on.`;
    if (far(h, s.at) < 90) return 'Come in slowly over the edge of the roof, then settle softly on the cross.';
    return f.box ? `The ${f.box} loses freshness by the minute, and with a hard landing. Each new box starts at 100%.` : 'The blood bank has a cold box ready. Land on its roof to pick it up.';
  },
  gauge: (g, f) => (f.stop ? { name: f.box ? `This ${f.box}` : 'Boxes', whole: true, text: `${Math.round(clamp(f.left, 0, 100))}%`, bad: f.left < 60, extra: [`Average of ${f.kept.length + !!f.box}`, `${Math.round(fresh(f))}%`] } : null),
};

/* ---- Breaking news ---- */
const FRAME = 9, HELP = 28; // degrees off the middle that still count, and what a camera operator evens out for thumbs
const SECTOR = 15, AROUND = 16, CHASE = 40; // degrees in a slice of the circle, slices needed, s of the boat
const FIT = 3; // s with the collective down while the camera goes on
const BOAT = { x: 430, z: -60, wide: 105, long: 250, speed: 12 };
const STORIES = {
  fire: { near: 45, far: 135, name: 'the warehouse fire' },
  boat: { near: 30, far: 110, name: 'the speedboat' },
};
/** The boat runs circles off the quay, never quite the same one. */
function sail(b, dt) {
  const s = Math.sin(b.a), c = Math.cos(b.a), wide = BOAT.wide * (1 + 0.18 * Math.sin(b.a * 3));
  b.a += BOAT.speed / Math.hypot(wide * s, BOAT.long * c) * dt;
  const x = BOAT.x + wide * Math.cos(b.a), z = BOAT.z + BOAT.long * Math.sin(b.a);
  if (dt) b.yaw = Math.atan2(b.x - x, b.z - z);
  Object.assign(b, { x, z, y: WATER + 1 });
}
const subject = f => (f.story === 'boat' ? f.boat : { ...BLAZE, y: BLAZE.y + 3 });
/** The picture right now: how far the story is off the middle, and what is wrong with it. */
export function shot(g, f = g.field) {
  const h = g.heli, o = subject(f), s = g.sight ?? { x: h.x - Math.sin(h.yaw) * 60, z: h.z - Math.cos(h.yaw) * 60 }, y = Math.max(WATER, groundHeight(s.x, s.z));
  const a = [s.x - h.x, y - h.y, s.z - h.z], b = [o.x - h.x, o.y - h.y, o.z - h.z], d = Math.hypot(...b), long = Math.hypot(...a) || 1;
  let off = Math.acos(clamp((a[0] * b[0] + a[1] * b[1] + a[2] * b[2]) / (long * d), -1, 1)) * 180 / Math.PI;
  if (g.crewLight) off = Math.max(0, off - HELP);
  const k = STORIES[f.story], hidden = clearTo(h, o) < 1;
  // A picture that is on holds a little past each edge, so it does not flicker there.
  const slack = f.on ? 1 : 0, lean = T.steadyShot * (1 + 0.15 * slack);
  const shaky = Math.max(Math.abs(h.pitch), Math.abs(h.roll)) > lean || Math.abs(h.yawV) > lean * 2 || h.vrs > 0.2;
  const wrong = h.grounded ? 'ground' : off > FRAME + 3 * slack ? 'frame' : hidden ? 'hidden' : d < k.near - 5 * slack ? 'near' : d > k.far + 10 * slack ? 'far' : shaky ? 'shaky' : '';
  return { ...o, d, off, wrong, r: 14 };
}
const footage = f => (f.total > 0 ? 100 * f.lit / f.total : 100);
export const news = {
  camera: true, dark: () => 0,
  searching: f => !!f.fitted,
  start() { const boat = { a: 1.2, x: 0, z: 0, yaw: 0 }; sail(boat, 0); sail(boat, 0.1); return { story: 'fire', fitted: false, held: 0, live: false, seen: new Set(), secs: 0, lit: 0, total: 0, boat, on: false }; },
  step(g, f, dt) {
    sail(f.boat, dt);
    if (f.story === 'end') return;
    if (!f.fitted) {
      f.held = g.pad?.id === 'base' && g.heli.lever < 0.25 ? f.held + dt : 0;
      if (f.held < FIT) return;
      f.fitted = true; return g.emit('attach', 'The TV crew has fitted the camera under your nose. Off you go: the warehouse is burning at the dock.');
    }
    const s = (f.shot = shot(g, f));
    f.on = !s.wrong;
    if (!f.live) { if (f.on) { f.live = true; g.emit('delivered', f.story === 'fire' ? 'We are live. Circle the fire and show it from all sides.' : 'Back on air. Stay with the boat.'); } return; }
    if (g.heli.grounded) return;
    f.total += dt; if (!f.on) return;
    f.lit += dt;
    if (f.story === 'fire') {
      f.seen.add(Math.floor((Math.atan2(g.heli.x - s.x, g.heli.z - s.z) * 180 / Math.PI + 180) / SECTOR) % 24);
      if (f.seen.size >= AROUND) { f.story = 'boat'; f.live = false; f.on = false; g.emit('delivered', 'Great pictures. Now a stolen speedboat is racing around the harbor. Get out there.'); }
    } else if ((f.secs += dt) >= CHASE) f.story = 'end';
  },
  zone: (g, f) => (f.fitted ? null : { ...g.home, r: 9 }),
  done: (g, f) => f.story === 'end',
  care: (g, f) => footage(f),
  result: (g, f) => `Good footage ${Math.round(footage(f))}% of the time.`,
  target(g, f) { if (f.story === 'end') return null; if (!f.fitted) return { ...g.home, label: 'Have the camera fitted' }; const o = subject(f); return { x: o.x, y: o.y, z: o.z, label: f.story === 'fire' ? 'Warehouse fire' : 'Speedboat' }; },
  brief(g, f) {
    const s = f.shot, k = STORIES[f.story];
    if (!f.fitted) return f.held > 0 ? 'Stay down while the TV crew fits the camera.' : 'The TV crew waits at the heliport with the camera. Land there and lower the collective.';
    if (!s || s.d > k.far + 60) return f.story === 'fire' ? 'A warehouse burns at the dock, and you carry the camera. It films the middle of your view.' : 'The boat is out on the water, east of the dock.';
    const fix = { ground: 'Take off to get back on air.', frame: `Put ${k.name} in the middle of your view.`, hidden: 'Something is in the way. Climb or move around it.', near: 'Too close. Back off a little for a wider picture.', far: 'Too far for a good picture. Move closer.', shaky: 'The picture shakes. Fly gentler turns.' }[s.wrong];
    return fix ?? (f.story === 'fire' ? 'Lovely. Fly a circle around the warehouse to show every side, with the fire in the middle.' : 'Good. Match its speed and stay with it through the turns.');
  },
  gauge(g, f) {
    if (!f.live && !f.total) return null;
    return { name: 'Good picture', text: `${Math.round(footage(f))}%`, bad: f.live && !f.on, extra: f.story === 'fire' ? ['Way round', `${Math.round(100 * f.seen.size / AROUND)}%`] : ['Boat filmed', `${Math.floor(f.secs)} of ${CHASE} s`] };
  },
};
