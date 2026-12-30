// Passenger flights: who gets on, what they want to see, and how they feel about it.
// Works on a Game; there is no rendering in here.
import { TUNE as T } from './tuning.js';
import { AIRCRAFT, loudness } from './aircraft.js';
import { massOf } from './flight.js';
import { capMood, mind } from './comfort.js';
import { groundHeight, riverX, canyonZ, BASE, RIDGE, FIRE, CAMP, FALLS, HOSPITAL, LAKE, LODGE, MILL, LANDMARKS } from './terrain.js';
import { fetching, guestBrief, guestTarget, stepGuests } from './guests.js';
import { HELIPORT, RIG } from './city.js';

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const PERSON = 85; // kg with a bag
const stop = (name, x, z, r = 55, most = 110) => ({ name, x, z, r, most });
// A photo stop wants a hover. With a landmark it also wants that landmark out of a side window, either one.
const photo = (name, x, z, landmark, most = 110) => ({ name, x, z, r: 32, most, photo: true, landmark });
const PHOTO = { seconds: 5, speed: 3, angle: 50 * Math.PI / 180 };
/** How much more some passengers put up with than others: `give` 2 means their limits are wider and a rough moment costs half. */
const patience = t => (t.give === 'first' ? T.firstTourEase : t.give ?? 1);

// `nerves` is how easily these people are upset: 1 is ordinary, less is easygoing.
export const TOURS = {
  river: {
    name: 'River tour', sights: true, people: 2, nerves: 0.9, give: 'first', end: BASE, look: 'Show two easygoing tourists the valley.',
    stops: [
      photo('the lookout tower', 128, 70, LANDMARKS.tower),
      photo('the burned forest', FIRE.x - 62, FIRE.z, { ...FIRE, h: 6 }),
      photo('the twin spires', riverX(-430), -430, LANDMARKS.spires),
      // Through the Narrows, or over them, to the far end of the lake and back past the lodge.
      photo('the waterfall', LAKE.x + 25, -1560, FALLS),
      photo('the lake lodge', LODGE.x - 88, LODGE.z - 25, { x: LODGE.x + 4, z: LODGE.z - 30, h: 9 }),
      photo('the sawmill', MILL.x + 78, MILL.z + 6, { ...MILL, h: 8 }),
    ],
  },
  peaks: {
    name: 'Ridge and rim tour', sights: true, people: 2, nerves: 1.15, end: BASE, look: 'A high tour for two nervous guests. The wind is stronger up there.',
    stops: [
      stop('the ridge helipad', RIDGE.x, RIDGE.z, 70),
      photo('the north wall', -60, -640),
      photo('the stone arch', 468, 45, LANDMARKS.arch),
    ],
  },
  canyon: {
    name: 'Canyon camp shuttle', people: 5, end: BASE, via: CAMP, look: 'Fly five campers up the canyon to the camp, and bring five others home.',
    there: { say: 'land at the camp', label: 'Land at the camp', brief: 'Land softly on the camp pad.', near: 'Land softly on the camp pad.', swapped: 'The new campers are out and the old ones are in, sunburned and tired. Take them home down the canyon.', swap: 'Keep the collective down while they change places.' },
    // Below the rim, so nobody skips the hard part.
    stops: [stop('the canyon mouth', 390, canyonZ(390), 45, 90), stop('the second bend', 690, canyonZ(690), 45, 90)],
  },
  // Two legs: the fresh shift out, the tired one home. The next crew boards while you wait.
  rig: { name: 'Rig crew change', people: 5, give: 3, end: HELIPORT, via: RIG, look: 'Five workers are due on the oil rig.', stops: [],
    there: { say: 'land on the rig', label: 'Land on the rig', brief: 'Head out to sea. The wind is stronger there.', near: 'The landing deck is the raised square on the west side. Come in slowly from the west, over the sea, so the drilling tower stays beyond it.', swapped: 'The night shift is out and the tired crew is in. Take them home.', swap: 'Keep the collective down while the crews trade places.' } },
  // Condition instead of comfort: it drains all the time, and never comes back.
  patient: { name: 'Hospital flight', people: 2, from: LODGE, end: HOSPITAL, patient: true, stops: [] },
};

const LOADING = 5; // s
export const seated = g => TOURS[g.tour] ?? null;

/** Which tour could board right now, on the base pad. */
export function tourWaiting(g) {
  const id = g.current?.tour;
  return id && !fetching(g) && !TOURS[id].from && !g.tour && g.pad?.id === 'base' && g.heli.lever < 0.25 ? id : null;
}
export function board(g, id) {
  const t = TOURS[id], h = g.heli;
  if (g.carry || g.aboard) return g.emit('miss', 'Put your load down first');
  if (AIRCRAFT[h.craft].seats < t.people) return g.emit('miss', `The ${AIRCRAFT[h.craft].name} has ${AIRCRAFT[h.craft].seats} seats. ${t.people} people are waiting.`);
  g.tour = id; g.stop = 0; g.out = !!t.via; g.swap = 0; g.sides = t.stops.map(() => null); g.seen = 0; g.mood = 100; g.moodCap = 100; g.gripe = ''; g.felt = 1;
  h.cabin = t.people * PERSON;
  if (!g.guests?.ready) g.nerves = 1;
  g.emit('attach', g.guests?.ready ? (g.nerves < 0.85 ? 'Your guests sit down smiling. A calm start: they will put up with more on the way.' : g.nerves < 1.1 ? 'Your guests are in. Fly gently.' : 'Your guests are in, but that was a frightening start. Fly very gently.') : t.patient ? 'Patient on board with a medic. Quick, but smooth.' : `${t.people} passengers on board. Fly gently.`);
}
/** Where the landmark is from the pilot's seat: 0 ahead, positive to the right. */
export function bearing(h, at) {
  const dx = at.x - h.x, dz = at.z - h.z, s = Math.sin(h.yaw), c = Math.cos(h.yaw);
  return Math.atan2(dx * c - dz * s, -(dx * s + dz * c));
}
/** What the current photo stop still needs, or null when this is not one. */
export function photoStop(g) {
  const s = seated(g)?.stops[g.stop], h = g.heli;
  if (!s?.photo) return null;
  // Whichever side the sight is nearer to is the side they look out of.
  const at = s.landmark ? bearing(h, s.landmark) : 0, side = s.landmark ? (at < 0 ? 'left' : 'right') : null;
  g.sides[g.stop] = side;
  const off = side ? at - (side === 'left' ? -Math.PI / 2 : Math.PI / 2) : 0;
  return {
    s, side, at,
    here: Math.hypot(h.x - s.x, h.z - s.z) < s.r && !h.grounded, low: h.agl < s.most,
    still: Math.hypot(h.vx, h.vz) < PHOTO.speed && Math.abs(h.vy) < 2, faces: Math.abs(Math.atan2(Math.sin(off), Math.cos(off))) < PHOTO.angle,
    done: g.seen / PHOTO.seconds,
  };
}

export function endTour(g) { g.tour = null; g.heli.cabin = 0; g.gripe = ''; }

export function stepTour(g, dt) {
  const t = seated(g), wait = TOURS[g.current?.tour];
  if (!t) {
    if (stepGuests(g, dt)) return board(g, g.current.tour);
    // The medics carry the patient over once you are down and the collective is low.
    if (wait?.patient) { g.loaded = atPickup(g, wait) && AIRCRAFT[g.craft].seats >= wait.people ? (g.loaded ?? 0) + dt : 0; if (g.loaded >= LOADING) { g.loaded = 0; board(g, g.current.tour); } }
    return;
  }
  const h = g.heli, sick = t.patient, lean = Math.max(Math.abs(h.pitch), Math.abs(h.roll));

  // What a passenger notices, worst first in the message.
  if (!h.grounded) g.felt += (h.thrust / (T.gravity * massOf(h)) - g.felt) * Math.min(1, dt / 0.25);
  const bounce = Math.abs(g.felt - 1), turn = Math.abs(h.yawV);
  const give = patience(t), wide = 1 + (give - 1) * 0.6;
  const upset = (name, tip, gripe, now, limit, rate) => ({ name, tip, gripe, now, limit: limit * wide, cost: Math.max(0, now - limit * wide) * rate });
  const bothers = [
    upset('Lean', 'Lean less', 'That was a steep lean', lean, 0.3, 40),
    upset('Bouncing', 'Move the collective gently', 'Too much bouncing', bounce, 0.14, sick ? 42 : 28),
    upset('Turning', 'Turn more slowly', 'Too much spinning', turn, 0.55, 14),
    upset('Sinking', 'Come down more slowly', 'Dropping too fast', Math.max(0, -h.vy), 5, 1.6),
    { name: 'Shaking', tip: 'Fly out of your downwash', gripe: sick ? 'The shaking hurts' : 'The shaking is scary', now: h.vrs, limit: 0.1 * wide, cost: Math.max(0, h.vrs - 0.1 * (wide - 1)) * (sick ? 18 : 12) },
  ];
  const cost = h.grounded ? 0 : mind(g, bothers), worst = cost > 0 ? bothers.reduce((a, b) => (b.cost > a.cost ? b : a)) : null;
  // Calm flying slowly wins them back. On a sightseeing flight noise wears on people, so a loud helicopter gets less patience.
  const noise = t.sights ? loudness(g.craft) : 1;
  g.mood = clamp(g.mood + ((cost > 0 ? -cost * T.passengerNerves * noise * (t.nerves ?? 1) * (g.nerves ?? 1) / give : h.grounded || sick ? 0 : 0.35 / noise) - (sick ? T.patientDrain : 0)) * dt, 0, 100);
  if (sick && g.touchdown > 1) g.mood = Math.max(0, g.mood - (g.touchdown - 1) * 12);
  g.touchdown = 0;
  if (!sick) capMood(g, g.current.medal.care);
  if (worst?.cost > 0.4) { g.gripe = worst.gripe; g.gripeFor = 1.6; } else if ((g.gripeFor = (g.gripeFor ?? 0) - dt) < 0) g.gripe = '';

  // Upset passengers still want to get home. Only a patient cannot wait.
  if (sick && g.mood <= 0) {
    endTour(g); g.placeAtPad('lodge');
    return g.emit('job-failed', 'The patient was getting worse, so a ground crew took over. They will be fine. You can fly it again.');
  }

  const s = t.stops[g.stop];
  if (s) {
    const p = photoStop(g), need = p ? PHOTO.seconds : 3, before = Math.floor(g.seen * 1.2);
    const near = p ? p.here && p.low && p.still && p.faces : Math.hypot(h.x - s.x, h.z - s.z) < s.r && h.agl < s.most && !h.grounded;
    g.seen = clamp(g.seen + (near ? dt : -0.3 * dt), 0, need);
    if (p && near && Math.floor(g.seen * 1.2) > before) g.emit('click', '');
    if (g.seen >= need) {
      g.stop++; g.seen = 0;
      if (p) g.mood = Math.min(g.moodCap, g.mood + 6); // good photos make up for a bump or two
      if (p) g.emit('photo', '', { at: s.landmark && { x: s.landmark.x, z: s.landmark.z, y: groundHeight(s.landmark.x, s.landmark.z) + s.landmark.h }, side: p.side });
      g.emit('delivered', g.stop < t.stops.length ? `They loved ${s.name}.` : `They loved ${s.name}. Now ${t.there?.say ?? 'take them home'}.`);
    }
    return;
  }
  if (g.out) {
    // Halfway, on the rig or at the camp, the passengers trade places, as long as the collective stays down.
    g.swap = h.grounded && h.lever < 0.25 && Math.hypot(h.x - t.via.x, h.z - t.via.z) < (t.via === RIG ? 11 : 9) && h.y > t.via.y - 2 ? g.swap + dt : 0;
    if (g.swap >= LOADING) { g.out = false; g.emit('delivered', t.there.swapped); }
    return;
  }
  if (h.grounded && h.lever < 0.25 && Math.hypot(h.x - t.end.x, h.z - t.end.z) < 9) {
    const felt = Math.round(g.mood);
    endTour(g);
    g.finishJob(`${sick ? 'Patient' : 'Comfort'} at ${felt}%.`, felt);
  }
}

const atPickup = (g, t) => g.heli.grounded && g.heli.lever < 0.25 && Math.hypot(g.heli.x - t.from.x, g.heli.z - t.from.z) < 9;
const upper = t => t.replace(/^the /, '').replace(/^./, c => c.toUpperCase());
export function tourTarget(g) {
  const t = seated(g);
  const from = TOURS[g.current?.tour]?.from;
  if (!t && fetching(g) && guestTarget(g)) return guestTarget(g);
  if (!t) return from ? { x: from.x, z: from.z, y: from.y, label: 'Pick up the patient' } : { ...g.home, label: 'Pick up passengers' };
  const s = t.stops[g.stop];
  // Once in place, point at the landmark so the pilot knows what to line up.
  const p = photoStop(g);
  if (p?.here && s.landmark) return { x: s.landmark.x, z: s.landmark.z, y: groundHeight(s.landmark.x, s.landmark.z) + s.landmark.h, label: p.side ? `${upper(s.name)}, on your ${p.side}` : upper(s.name), zone: s };
  if (s?.photo) return { x: s.x, z: s.z, y: groundHeight(s.x, s.z) + 25, label: 'Photo stop: ' + s.name, r: s.r };
  if (s) return { x: s.x, z: s.z, y: groundHeight(s.x, s.z) + 25, label: 'Show them ' + s.name, r: s.r };
  if (g.out) return { x: t.via.x, z: t.via.z, y: t.via.y, label: t.there.label, r: t.via === RIG ? 11 : 9 };
  return { x: t.end.x, z: t.end.z, y: t.end.y, label: 'Land gently' };
}
export function tourBrief(g) {
  const t = seated(g), job = TOURS[g.current?.tour];
  if (!t) {
    if (AIRCRAFT[g.heli.craft].seats < job.people) return `${job.people} passengers need more seats. Switch helicopter at a pad.`;
    if (job.patient) return g.loaded > 0 ? 'Stay down while the medics load the patient.' : 'Land at the lake lodge, through the Narrows, to pick up the patient. The clock starts once they are on board.';
    if (fetching(g)) return guestBrief(g);
    return tourWaiting(g) ? 'Press the button on the right to board them.' : job.look + ' They board at the base pad.';
  }
  if (g.gripe) return `“${g.gripe}!”`;
  const s = t.stops[g.stop];
  if (t.patient) return Math.hypot(g.heli.x - t.end.x, g.heli.z - t.end.z) < 150 ? 'Land softly on the hospital pad. A bump costs the patient.' : 'Fly to the hospital. Time and rough flying both wear the patient down.';
  if (g.out && !s) return g.swap > 0 ? t.there.swap : Math.hypot(g.heli.x - t.via.x, g.heli.z - t.via.z) < 160 ? t.there.near : t.there.brief;
  if (!s) return 'Bring them down softly.';
  const p = photoStop(g);
  if (p?.here) {
    if (!p.low) return 'Too high for a good photo. Come down slowly.';
    if (!p.faces) return `Turn side on, so ${s.name} is out of the ${p.side} window. Roughly is enough.`;
    return p.still ? 'Hold the hover while they take photos.' : 'Slow to a hover for the photos.';
  }
  if (p) return `They want photos of ${s.name}. Stop in a hover inside the ring${p.side ? ', side on to it, left or right' : ''}.`;
  if (g.seen > 0) return 'Hold it here while they look.';
  return g.heli.agl > s.most && Math.hypot(g.heli.x - s.x, g.heli.z - s.z) < s.r ? 'Too high to see. Come down slowly.' : 'Gentle leans, slow climbs and no sudden power.';
}
