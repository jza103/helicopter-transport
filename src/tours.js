// Passenger flights: who gets on, what they want to see, and how they feel about it.
// Works on a Game; there is no rendering in here.
import { TUNE as T } from './tuning.js';
import { AIRCRAFT } from './aircraft.js';
import { massOf } from './flight.js';
import { groundHeight, riverX, canyonZ, BASE, RIDGE, FIRE, CAMP } from './terrain.js';

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const PERSON = 85; // kg with a bag
const stop = (name, x, z, r = 55, most = 110) => ({ name, x, z, r, most });

export const TOURS = {
  river: {
    name: 'River tour', people: 2, end: BASE, look: 'Show two tourists the valley.',
    stops: [stop('the river bends', riverX(120), 120), stop('the burned forest', FIRE.x - 30, FIRE.z), stop('the narrows', riverX(-430), -430)],
  },
  peaks: {
    name: 'Ridge and rim tour', people: 2, end: BASE, look: 'A high tour. The wind is stronger up there.',
    stops: [stop('the ridge helipad', RIDGE.x, RIDGE.z, 70), stop('the north wall', -60, -640, 70), stop('the canyon rim', 480, 60, 70)],
  },
  canyon: {
    name: 'Canyon camp shuttle', people: 5, end: CAMP, look: 'Fly five campers up the canyon to the camp.',
    // Below the rim, so nobody skips the hard part.
    stops: [stop('the canyon mouth', 390, canyonZ(390), 45, 90), stop('the second bend', 690, canyonZ(690), 45, 90)],
  },
};

export const starsFor = comfort => (comfort >= 85 ? 3 : comfort >= 60 ? 2 : 1);
export const seated = g => TOURS[g.tour] ?? null;

/** Which tour could board right now, on the base pad. */
export function tourWaiting(g) {
  const id = g.current?.tour;
  return id && !g.tour && g.pad?.id === 'base' && g.heli.lever < 0.25 ? id : null;
}
export function board(g, id) {
  const t = TOURS[id], h = g.heli;
  if (g.carry || g.aboard) return g.emit('miss', 'Put your load down first');
  if (AIRCRAFT[h.craft].seats < t.people) return g.emit('miss', `The ${AIRCRAFT[h.craft].name} has ${AIRCRAFT[h.craft].seats} seats. ${t.people} people are waiting.`);
  g.tour = id; g.stop = 0; g.seen = 0; g.mood = 100; g.gripe = ''; g.felt = 1;
  h.cabin = t.people * PERSON;
  g.emit('attach', `${t.people} passengers on board. Fly gently.`);
}
export function endTour(g) { g.tour = null; g.heli.cabin = 0; g.gripe = ''; }

export function stepTour(g, dt) {
  const t = seated(g);
  if (!t) return;
  const h = g.heli, lean = Math.max(Math.abs(h.pitch), Math.abs(h.roll));

  // What a passenger notices, worst first in the message.
  if (!h.grounded) g.felt += (h.thrust / (T.gravity * massOf(h)) - g.felt) * Math.min(1, dt / 0.25);
  const bothers = h.grounded ? [] : [
    ['That was a steep lean', Math.max(0, lean - 0.3) * 40],
    ['Too much bouncing', Math.max(0, Math.abs(g.felt - 1) - 0.14) * 28],
    ['Too much spinning', Math.max(0, Math.abs(h.yawV) - 0.55) * 14],
    ['Dropping too fast', Math.max(0, -h.vy - 5) * 1.6],
    ['The shaking is scary', h.vrs * 12],
  ];
  let worst = null, cost = 0;
  for (const b of bothers) { cost += b[1]; if (b[1] > 0.4 && b[1] > (worst?.[1] ?? 0)) worst = b; }
  // Calm flying slowly wins them back.
  g.mood = clamp(g.mood + (cost > 0 ? -cost * T.passengerNerves : h.grounded ? 0 : 0.35) * dt, 0, 100);
  if (worst) { g.gripe = worst[0]; g.gripeFor = 1.6; } else if ((g.gripeFor = (g.gripeFor ?? 0) - dt) < 0) g.gripe = '';

  if (g.mood <= 0) {
    endTour(g); g.placeAtPad('base');
    return g.emit('job-failed', 'Your passengers had enough and asked to go back. Take the next group more gently.');
  }

  const s = t.stops[g.stop];
  if (s) {
    const near = Math.hypot(h.x - s.x, h.z - s.z) < s.r && h.agl < s.most && !h.grounded;
    g.seen = clamp(g.seen + (near ? dt : -0.3 * dt), 0, 3);
    if (g.seen >= 3) {
      g.stop++; g.seen = 0;
      g.emit('delivered', g.stop < t.stops.length ? `They loved ${s.name}.` : `They loved ${s.name}. Now ${t.end === BASE ? 'take them home' : 'land at the camp'}.`);
    }
    return;
  }
  if (h.grounded && h.lever < 0.25 && Math.hypot(h.x - t.end.x, h.z - t.end.z) < 9) {
    const stars = starsFor(g.mood), id = g.tour, felt = Math.round(g.mood);
    g.stars[id] = Math.max(g.stars[id] ?? 0, stars);
    endTour(g);
    const text = `${'★'.repeat(stars)}${'☆'.repeat(3 - stars)} Comfort ${felt}%. ${stars === 3 ? 'They will tell their friends.' : stars === 2 ? 'A good flight.' : 'They are glad to be on the ground.'}`;
    if (g.current?.tour === id) g.finishJob(`${text} ${g.current.done}`); else g.emit('job', text);
  }
}

export function tourTarget(g) {
  const t = seated(g);
  if (!t) return { x: BASE.x, z: BASE.z, y: BASE.y, label: 'Pick up passengers' };
  const s = t.stops[g.stop];
  if (s) return { x: s.x, z: s.z, y: groundHeight(s.x, s.z) + 25, label: 'Show them ' + s.name, r: s.r };
  return { x: t.end.x, z: t.end.z, y: t.end.y, label: 'Land gently' };
}
export function tourBrief(g) {
  const t = seated(g), job = TOURS[g.current?.tour];
  if (!t) {
    if (AIRCRAFT[g.heli.craft].seats < job.people) return `${job.people} passengers need more seats. Switch helicopter at a pad.`;
    return tourWaiting(g) ? 'Press the button on the right to board them.' : job.look + ' They board at the base pad.';
  }
  if (g.gripe) return `“${g.gripe}!”`;
  const s = t.stops[g.stop];
  if (!s) return 'Bring them down softly.';
  if (g.seen > 0) return 'Hold it here while they look.';
  return g.heli.agl > s.most && Math.hypot(g.heli.x - s.x, g.heli.z - s.z) < s.r ? 'Too high to see. Come down slowly.' : 'Gentle leans, slow climbs and no sudden power.';
}
