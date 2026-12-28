// Which helicopter suits which job, and why: shown on the job board and in the Hangar.
// `best` lists the right choices. The other lines say what to expect from each helicopter that can do it.
import { AIRCRAFT } from './aircraft.js';
import { TOURS } from './tours.js';
import { SKIERS } from './snow.js';

const ALL = Object.keys(AIRCRAFT);
const WINCH = 'Has a winch, and its downwash is mild enough to keep the basket from spinning much.', ROPE = 'No winch, so the patient flies below you on a long rope. That works, but takes a steadier hand.', BLOWS = 'Has a winch, but its downwash spins the basket much harder.';
const SUITS = {
  survey: { best: ['small'], small: 'The saw blade is light, and it answers quickly.', medium: 'Lifts it easily, but answers more slowly.', heavy: 'Far more helicopter than 170 kg needs.' },
  scenic: { best: ['small'], small: 'Quiet. Two tourists fit, and small bumps are soon forgiven.', medium: 'Louder, so rough flying upsets the tourists more.', heavy: 'Very loud. Every bump costs almost twice the comfort.' },
  courier: { best: ['small'], small: 'Light enough for every roof, and nimble between the towers.', medium: 'The roofs can carry it, but it needs more room.', heavy: 'Too heavy for the roofs. You have to hold part of its weight up with the rotor while the nurses work.' },
  news: { best: ['small'], small: 'Nimble enough to follow the boat through its turns.', medium: 'Steadier in the wind, slower in the turns.', heavy: 'Slow to turn after a speedboat.' },
  rescue: { best: ['medium'], small: ROPE, medium: WINCH, heavy: BLOWS },
  herd: { best: ['small'], small: 'Quiet, so you can work close behind the herd.', medium: 'Louder. The herd panics from further away.', heavy: 'Very loud. The herd panics from twice as far away.' },
  ice: { best: ['small'], small: 'The lightest. The ice carries almost half of its weight.', medium: 'Nearly twice as heavy, so you hold up at least three quarters of it.', heavy: 'Four times as heavy. It has to almost float on the ice.' },
  scan: { best: ['small', 'medium'], small: 'Follows the ground quickly as it rises and falls.', medium: 'Steadier near the rain and the wind.', heavy: 'Slow to climb and sink with the ground.' },
  search: { best: ['small', 'medium'], small: 'Nimble and easy to stop over the hiker.', medium: 'Steadier in the wind while you hold the light still.', heavy: 'Slow to stop when you spot something.' },
  chase: { best: ['small', 'medium'], small: 'Turns fastest when the car changes direction.', medium: 'Steadier around the towers, a little slower to turn.', heavy: 'Too slow to turn for easy work between the buildings.' },
  lumber: { best: ['medium'], medium: 'Made for loads like this.', heavy: 'Power to spare, but slow to answer over a small ring.' },
  fuel: { best: ['medium', 'heavy'], small: 'The drums are too heavy for it.', medium: 'Lifts the drums, but only just up at the ridge. Keep some speed.', heavy: 'Power to spare at the ridge, but slow to answer, and the drums are fragile.' },
  fire: { best: ['medium', 'heavy'], small: 'Hardly fans the flames, but its bucket is small, so it takes many trips.', medium: 'A 700 kg bucket, and it can work fairly low.', heavy: 'More than twice the water per trip, but its downwash fans the flames from much higher up.' },
  frost: { best: ['heavy'], small: 'Pushes down little warm air.', medium: 'Pushes down enough warm air if you keep moving.', heavy: 'Its big rotor pushes down the most warm air. Stay high, or it knocks off the blossom.' },
  transport: { best: ['medium'], small: 'Has room for the patient, but the canyon wind throws it around.', medium: 'Steadier in the canyon wind, and that keeps the ride smooth.', heavy: 'Steady in the wind, but slow to slow down for a soft landing.' },
  peaks: { best: ['small', 'medium'], small: 'Quiet, but the wind up there throws it around.', medium: 'Steadier in the high wind, but louder, so rough flying upsets the tourists more.', heavy: 'Steady, but very loud. Every bump costs almost twice the comfort.' },
  canyon: { best: ['medium'], medium: 'Seats for everyone, and small enough for the canyon.', heavy: 'Seats for everyone, but wide and slow to turn between the walls.' },
  harvest: { best: ['medium'], small: 'Can just lift a bundle, if the tank is not full.', medium: 'Strong and quick enough to keep a rhythm.', heavy: 'The bundles weigh nothing to it, but it is slow to start and stop.' },
  saw: { best: ['medium'], medium: 'Carries the saw, and answers quickly enough beside the wires.', heavy: 'Carries the saw easily, but is slow to correct beside the wires.' },
  lineman: { best: ['small', 'medium'], small: 'Answers fastest to small corrections, but gusts push it more.', medium: 'Steadier in gusts, a little slower to correct.', heavy: 'Slow to correct, with a wide rotor above the wires.' },
  logging: { best: ['medium', 'heavy'], small: 'The logs are too heavy for it.', medium: 'Quick between loads, but fuel is weight. Pump some out for the big logs.', heavy: 'Lifts any of the logs with a full tank, but is slower to start and stop.' },
  power: { best: ['heavy'], heavy: 'The only one that can lift the generator.' },
  rooftop: { best: ['medium'], small: 'The air units are more than it should carry.', medium: 'Lifts the units well, and answers quickly in the tumbling wind.', heavy: 'Power to spare, but slow to answer in the tumbling wind.' },
  shuttle: { best: ['medium'], medium: 'Seats for all five, and room on the small deck.', heavy: 'Seats for everyone, but the deck is a tight fit for its rotor.' },
  pump: { best: ['heavy'], heavy: 'The only one that can lift the pump.' },
  ship: { best: ['medium'], small: 'No winch, so the pilot flies below you on a long rope.', medium: WINCH, heavy: BLOWS },
  overboard: { best: ['medium'], small: ROPE, medium: WINCH, heavy: 'Its downwash spins the basket much harder, and the hospital roof cannot carry all of its weight.' },
  icebase: { best: ['medium', 'heavy'], small: 'The fuel drums are too heavy for it.', medium: 'Cold air helps it lift, and it answers quickly.', heavy: 'Power to spare, and the wind pushes it around the least.' },
  towers: { best: ['heavy'], heavy: 'The only one that can lift the towers.' },
  heliski: { best: ['medium'], medium: 'Seats for everyone, and it blows up less snow.', heavy: 'Seats for everyone, but it blows up snow from much higher.' },
  blast: { best: ['small', 'medium'], small: 'Quick to turn away from the blast, but the ridge wind throws it around.', medium: 'Steadier in the ridge wind.', heavy: 'Slow to get moving when the fuse is burning.' },
  beacon: { best: ['medium'], small: 'Can stay close to the dig without blowing snow into it, but it has a rope and no winch.', medium: 'Has a winch, and the diggers can work when you are a little way off.', heavy: 'Has a winch, but it blows snow into the hole from further away and spins the basket.' },
  tapir: { best: ['small'], small: 'Quiet, so the tapir sleeps longest.', medium: 'Louder. The tapir wakes sooner.', heavy: 'Very loud. The tapir wakes almost twice as fast.' },
  canopy: { best: ['medium'], small: 'Can lift the crates in this hot air, but with little to spare.', medium: 'Power to spare, and quick enough to calm a long line.', heavy: 'Far more power than this needs, and slow to calm a long line.' },
  medicine: { best: ['small'], small: 'Its small rotor leaves the most room in the clearings.', medium: 'Fits the clearings, with less room around it.', heavy: 'A tight fit in the clearings, and slow to stop.' },
  relief: { best: ['medium'], small: 'The food nets are more than it should carry in this hot air.', medium: 'Lifts the nets well and is quick between villages.', heavy: 'Power to spare in the rain, but slower to start and stop.' },
  flood: { best: ['heavy'], heavy: 'The only one with enough seats.' },
  bridge: { best: ['medium', 'heavy'], small: 'The skip is too heavy for it.', medium: 'Answers quickly as the skip gets lighter.', heavy: 'A full skip is easy for it, but it is slower to correct.' },
};

/** Why this helicopter cannot do the job at all, or nothing. */
function barred(j, craft) {
  const a = AIRCRAFT[craft], people = j.kind === 'ski' ? SKIERS : TOURS[j.tour]?.people ?? 0;
  if (j.craft && ALL.indexOf(craft) < ALL.indexOf(j.craft)) return `Cannot do it. This job needs the ${AIRCRAFT[j.craft].name}.`;
  if (people > a.seats) return `Cannot do it. It has ${a.seats} seats, and ${people} people are waiting.`;
  if (j.kind === 'saw' && craft === 'small') return 'Cannot do it. The saw is too heavy for it.';
  return '';
}
/** How a helicopter fits a job: `level` is 'best', 'fair' or 'no', with the reason. Null for lessons, which lend you one. */
export function verdict(j, craft) {
  const s = SUITS[j?.id];
  if (!s) return null;
  const no = barred(j, craft);
  return no ? { level: 'no', why: no } : { level: s.best.includes(craft) ? 'best' : 'fair', why: s[craft] };
}
const choice = (g, j) => { const mine = ALL.filter(c => g.owns(c)); return mine.filter(c => verdict(j, c)?.level === 'best').concat(mine.filter(c => verdict(j, c)?.level === 'fair').reverse()); };
/** One line for the job board, about the helicopters the player has. */
export function suitText(g, j) {
  const all = choice(g, j), top = all.filter(c => verdict(j, c).level === 'best');
  if (!all.length) return '';
  if (!top.length) return `Until you have the ${AIRCRAFT[SUITS[j.id].best[0]].name}, take the ${AIRCRAFT[all[0]].name}. ${verdict(j, all[0]).why}`;
  return top.length > 1 ? `Suits the ${top.map(c => AIRCRAFT[c].name).join(' or the ')}. ${top.map(c => `${AIRCRAFT[c].name}: ${verdict(j, c).why}`).join(' ')}` : `Best in the ${AIRCRAFT[top[0]].name}. ${verdict(j, top[0]).why}`;
}
/** A better helicopter than the one being flown, or null. */
export const better = (g, j) => { const now = verdict(j, g.craft), best = choice(g, j)[0]; return now && best && now.level !== 'best' && (now.level === 'no' || verdict(j, best).level === 'best') ? AIRCRAFT[best].name : null; };
