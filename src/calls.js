// The open world of the valley: jobs that arrive as calls on the radio or are seen from the air, and the people on the ground who
// have them. Between jobs the player is always in free flight there, so this runs next to it. Works on a Game; no rendering here.
// `g.calls` remembers which calls have come (`rung`), who has been noticed from the air (`seen`), and the one coming in right now.
import { TUNE as T } from './tuning.js';
import { BASE, LANDMARKS, VALLEY, ranchAt, roadX, groundHeight } from './terrain.js';
import { useWorld } from './world.js';
import { JOBS, flying, jobOf } from './jobs.js';
import { says, lineOf, PEOPLE, STUDENT } from './story.js';

const far = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const at = (x, z) => ({ x, z, y: groundHeight(x, z) });
useWorld(VALLEY);
export const MOST = 3; // calls that wait at a time
export const AT_BASE = `${STUDENT} is waiting at the base. Land on the base pad first, then say yes.`;
const TALK = 2.6, PRESS = 0.8; // m to talk to someone, s before the button answers, so that nobody takes a job by accident
const TOWER = LANDMARKS.tower, GATE = ranchAt(-1, -5.4);

/** Where Robin stands when not flying, answering the radio. */
export const RADIO = at(BASE.x - 11, BASE.z - 6);
/** Jobs that nobody calls about: where someone needs help, how that looks from the air, and what the radio says if it is missed for long. */
export const PLACES = {
  goats: { who: 'rancher', ...at(GATE.x, GATE.z), label: 'Somebody beside an empty pen', hint: 'Somebody waves beside an empty pen, and there are goats all over the meadow. Land near and ask.', heard: `${PEOPLE.rancher.name} keeps goats in the meadow west of the river. The lodge has had no cheese this week, and somebody should ask why.` },
  stranded: { who: 'driver', ...at(roadX(285) + 4.6, 285), label: 'Somebody is waving', hint: 'Somebody is waving on the valley road, beside a truck that stands still. Land near and ask.', heard: `The lodge is missing its groceries. ${PEOPLE.driver.name} should have been there with the truck hours ago. Look along the valley road when you are out.` },
  treetop: { who: 'modeler', ...at(200, 219), label: 'Bonus: somebody waves a remote control', hint: 'A bonus, if you feel like it: something red is stuck in the top of a tree, and somebody below it waves a remote control. Land in the clearing and ask.', heard: `${PEOPLE.modeler.name} flies model helicopters in the clearing beside the valley road. I have not seen one in the air for days. Have a look when you are out there.` },
  watch: { who: 'watchman', ...at(TOWER.x - 4.5, TOWER.z + 3.2), label: 'An orange sheet on the tower', hint: 'An orange sheet hangs from the railing of the lookout tower. That means somebody needs help. Land near and ask.', heard: `${PEOPLE.watchman.name} at the lookout tower has not called in today, and that never happens. Have a look when you pass by.` },
};
/** What Robin says when a call comes in, and what the caller says once you take the job. */
export const CALLS = {
  survey: { ring: `${PEOPLE.sawyer.name} from the sawmill called. The new saw blade is lying right here beside our pad. No hurry.`, who: 'sawyer', yes: 'You are taking it? Good! The mill has been quiet for three weeks, and I do not like quiet. Set it down in the ring, and mind the paint.' },
  student: { ring: 'It is me. I would still like that first lesson. I am waiting at the base pad, whenever you have time.', who: 'student', yes: 'Really? Now? I will get my jacket.' },
  scenic: { ring: `${PEOPLE.guide.name} from the tour office has two guests who would love to see the lake. They like it slow.`, who: 'guide', yes: 'Wonderful! They are waiting by the pad. Pick them up yourself, please. They have never been near a helicopter.' },
  rescue: { ring: `The mountain rescue needs us. A hiker is stuck on a ledge above the lake with a bad ankle. ${PEOPLE.ranger.name} is with them.`, who: 'ranger', yes: 'Good to hear you. The hiker is warm and in good spirits, so fly it right, not fast.' },
  search: { ring: `${PEOPLE.ranger.name} called. Somebody did not come back from a walk, and it will be dark by the time you get there.`, who: 'ranger', yes: 'My people are on foot with torches. You are our eyes. Find anything warm, then put the light on it.' },
  lumber: { ring: `${PEOPLE.sawyer.name} says thank you, and that you may fly her Mule now. She has lumber for a helipad up on the ridge.`, who: 'sawyer', yes: 'The Mule stands on my pad with a full tank. Look at the lumber before you hook it up: my people can do it, or you can.' },
  circuit: { ring: 'It is me again. I think I can fly a whole circuit. Would you sit beside me? I am at the base pad.', who: 'student', yes: 'I have been practicing in my head all night.' },
  flatbed: { ring: `${PEOPLE.grower.name} from the orchard has a new truck with a landing pad on top, and nobody who dares to land on it.`, who: 'grower', yes: 'Finally, somebody with nerve! I park it on the valley road. Mind the edges, it is only a truck.' },
  loading: { ring: `The river took the old bridge, and ${PEOPLE.sawyer.name} has two trucks waiting on the wrong side of it. She says it is like stacking a shelf.`, who: 'sawyer', yes: 'My people hold the tag lines and turn each load for you. Hold it low and still, and it will lie like a book on a shelf.' },
  rigyard: { ring: `A rigging lesson! ${PEOPLE.sawyer.name} will teach us to strap up a load so that it hangs straight. Two cranes are waiting beside the sawmill.`, who: 'sawyer', yes: 'So you want to learn rigging. Good. My cranes are patient, and so am I.' },
};

export const newCalls = c => ({ rung: [...c?.rung ?? []], seen: [...c?.seen ?? []], heard: [...c?.heard ?? []], roam: c?.roam ?? 0, next: T.callPause, ring: null, crashes: 0, scolded: 0, truck: { z: 285, way: -1, v: 0 } });
/** The valley is where the open world is, so far. */
export const openMap = id => id === 'valley';
/** Flying about in the open world, with an ear on the radio. Test flights keep it quiet, unless they are about this. */
export const listening = g => g.free && openMap(g.map) && !g.current && (!g.test || !!g.radio) && !g.inLesson;
/** Unfinished valley jobs that the story has reached, also when everything is open for testing. */
const due = g => JOBS.filter(j => j.map === 'valley' && flying(j) && (j.id === 'lineman' && !!g.fault || !g.did(j.id)) && (g.kept.jobs.includes(j.id) || (j.id === 'lineman' && !!g.fault) || (j.needs.every(n => g.did(n)) && (!j.craft || g.owns(j.craft)))));
/** Calls that have come and wait for a yes. They wait forever. */
export const waiting = g => due(g).filter(j => !j.found && g.calls.rung.includes(j.id));
/** Someone who still needs help and can be seen or talked to, as a job. */
export const inNeed = g => due(g).filter(j => j.found);
export const isWaiting = (g, id) => waiting(g).some(j => j.id === id) || (g.calls.seen.includes(id) && inNeed(g).some(j => j.id === id));
/** The call on the radio right now, once the button can answer it. */
export const ringing = g => (g.calls.ring && g.calls.ring.t > PRESS ? g.calls.ring.id : null);
const free = g => !g.carry && !g.heli.cabin && !g.tour && !g.aboard && !g.crashed;
const NICKED = 'The power company called. Your saw left a cut in their line, and they would like it mended. They are not even angry.';
export const ringLine = (id, g) => (id === 'lineman' && g?.fault ? NICKED : CALLS[id]?.ring) ?? `There is work for you: “${jobOf(id).title}”. No hurry.`;

function ring(g, id) {
  if (!g.calls.rung.includes(id)) g.calls.rung.push(id);
  g.calls.ring = { id, t: 0 }; says(g, 'student', ringLine(id, g));
}
/** Says yes to a job, from wherever the player is, also on foot. */
export function accept(g, id) {
  const j = jobOf(id), w = g.walk;
  if (!free(g)) { g.emit('miss', 'Put down what you carry first.'); return false; }
  g.walk = null;
  if (!g.pick(id)) { g.walk = w; return false; }
  if (w && j.kind !== 'teach') g.walk = Object.assign(w, { hook: false });
  g.calls.ring = null; g.emit('accept', '', { job: id });
  if (CALLS[id]) says(g, CALLS[id].who, CALLS[id].yes); else if (j.found) says(g, PLACES[id].who, 'yes');
  return true;
}

export function stepCalls(g, dt) {
  const c = g.calls;
  if (!openMap(g.map)) { c.ring = null; return; }
  drive(g, dt); scold(g);
  if (!listening(g)) { c.ring = null; return; }
  const all = inNeed(g).filter(j => !c.seen.includes(j.id)), h = g.heli;
  // Noticed from the air, or by walking up to them.
  for (const j of all) { const p = PLACES[j.id]; if (g.walk ? far(p, g.walk) < 40 : !h.grounded && far(p, h) < T.noticeFrom && h.y - p.y < T.noticeFrom) { c.seen.push(j.id); g.emit('hint', p.hint); } }
  // If nobody notices them for long, somebody mentions it. The marker still comes only once they are seen.
  const missed = all.find(j => !j.bonus && !c.seen.includes(j.id) && !c.heard.includes(j.id));
  if (missed) c.roam += dt;
  if (c.ring) { if ((c.ring.t += dt) > T.callRings) { c.ring = null; c.next = T.callPause * 2; } return; }
  if ((c.next -= dt) > 0 || !free(g)) return;
  c.next = T.callPause;
  if (missed && c.roam > T.missedAfter) { c.heard.push(missed.id); c.roam = 0; return says(g, 'student', PLACES[missed.id].heard); }
  const id = waiting(g).length < MOST && due(g).find(j => !j.found && !c.rung.includes(j.id))?.id;
  if (id) ring(g, id);
}
/** A finished job brings the next call soon, and counts for whoever has been missed so far. */
export function afterJob(g) { g.calls.ring = null; g.calls.next = T.callPause; g.calls.roam += T.missedAfter / 3; }

/** The player's own advice, given back after a crash. Rarely, so it stays kind. */
function scold(g) {
  const c = g.calls;
  if (g.crashes === c.crashes || g.crashed) return;
  c.crashes = g.crashes;
  if (g.inLesson || g.current?.kind === 'teach' || g.test || g.time < c.scolded) return;
  c.scolded = g.time + 400; says(g, 'student', 'patience');
}

/* ---- The truck on the valley road ---- */
const HOLD = 16, ROUTE = [180, 395], TRUCK = { w: 2.6, d: 7, tall: 3 };
const ROADWORK = ['flatbed', 'loading']; // jobs with trucks of their own on this road
const broken = g => !g.did('stranded');
/** The truck, or null while the story has not brought it yet. Once it is repaired it drives up and down the valley. */
export function truckAt(g) {
  if (!openMap(g.map) || !g.did('survey') || ROADWORK.includes(g.current?.kind)) return null;
  const t = g.calls.truck, z = broken(g) || g.current?.id === 'stranded' ? 285 : t.z;
  return { ...at(roadX(z), z), way: t.way, v: t.v, yaw: Math.atan2(-(roadX(z + t.way) - roadX(z)), -t.way) };
}
function drive(g, dt) {
  const t = g.calls.truck, p = truckAt(g);
  if (!p) { if (g.movers.includes(g.calls.box)) g.movers.splice(g.movers.indexOf(g.calls.box), 1); return; }
  if (broken(g) || g.current?.id === 'stranded') { t.z = 285; t.v = 0; t.way = -1; } else {
    const ahead = at(roadX(t.z + t.way * 9), t.z + t.way * 9), low = g.heli.y - p.y < 12;
    const stop = (low && far(g.heli, ahead) < HOLD) || (g.walk && far(g.walk, ahead) < 9) || g.cargo.some(c => far(c, ahead) < 9);
    t.v += Math.max(-9 * dt, Math.min(3 * dt, (stop ? 0 : 9) - t.v)); t.z += t.way * t.v * dt;
    if (t.z < ROUTE[0]) t.way = 1; else if (t.z > ROUTE[1]) t.way = -1;
  }
  const box = (g.calls.box ??= { w: TRUCK.w, d: TRUCK.d, name: 'a truck' });
  Object.assign(box, { x: p.x, z: p.z, top: p.y + TRUCK.tall, vx: 0, vz: t.way * t.v });
  if (!g.movers.includes(box)) g.movers.push(box);
}

/* ---- On foot ---- */
/** Somebody within reach of a word: the button for a pilot on foot, or null. */
export function talkWork(g) {
  const w = g.walk;
  if (!listening(g)) return null;
  const j = inNeed(g).find(j => far(PLACES[j.id], w) < TALK);
  if (j) return { d: 0.1, label: `Talk to ${PEOPLE[PLACES[j.id].who].name}`, ready: true, act: g => { if (!g.calls.seen.includes(j.id)) g.calls.seen.push(j.id); accept(g, j.id); } };
  const id = ringing(g);
  if (id) return { d: 0.6, label: 'Take the job', ready: true, act: g => accept(g, id) };
  if (far(RADIO, w) < TALK) return { d: 0.2, label: `Talk to ${STUDENT}`, ready: waiting(g).length > 0, act: chat };
  return null;
}
/** Robin goes through the waiting calls, one at a time. */
function chat(g) {
  const all = waiting(g), c = g.calls;
  if (!all.length) return says(g, 'student', 'quiet');
  c.asked = ((c.asked ?? -1) + 1) % all.length; ring(g, all[c.asked].id);
}

/** Whoever has been noticed nearby, as a marker. */
export function callTarget(g) {
  if (!listening(g)) return null;
  const from = g.walk ?? g.heli, near = inNeed(g).filter(j => g.calls.seen.includes(j.id)).map(j => ({ ...PLACES[j.id], j })).filter(p => far(p, from) < 600 && far(p, from) > 3).sort((a, b) => far(a, from) - far(b, from))[0];
  return near ? { x: near.x, y: near.y + 2, z: near.z, label: near.label } : null;
}
/** The line under the title while flying about, or '' when there is nothing to say about calls. */
export function callBrief(g) {
  if (!listening(g)) return '';
  if (g.calls.ring) return lineOf('student', ringLine(g.calls.ring.id, g));
  const p = callTarget(g), n = waiting(g).length;
  if (g.walk && inNeed(g).some(j => far(PLACES[j.id], g.walk) < TALK)) return 'They are glad to see you. Press the button to talk.';
  if (p && far(p, g.walk ?? g.heli) < 260) return `${p.label}. ${g.walk ? 'Walk over.' : 'Land close by and walk over.'}`;
  if (g.walk) return n && far(RADIO, g.walk) < 45 ? `${STUDENT} is at the radio beside the pad and knows who is waiting.` : '';
  return n ? `${n === 1 ? 'One call is' : `${n} calls are`} waiting in the notebook, as long as you like.` : '';
}
