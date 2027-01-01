// Which helicopter suits which job, and why: shown on the job board and in the Hangar.
// `best` lists the right choices. The other lines say what to expect from each helicopter that can do it.
import { AIRCRAFT } from './aircraft.js';
import { TOURS } from './tours.js';
import { SKIERS } from './snow.js';

const ALL = Object.keys(AIRCRAFT);
const WINCH = 'Has a winch, and its downwash is mild enough to keep the basket from spinning much.', ROPE = 'No winch, so the patient flies below you on a long rope. That works, but takes a steadier hand.', BLOWS = 'Has a winch, but its downwash spins the basket much harder.';
const SUITS = {
  survey: { best: ['small'], small: 'The saw blade is light, and it answers quickly.', medium: 'Lifts it easily, but answers more slowly.', heavy: 'Far more helicopter than 170 kg needs.', tandem: 'It would lift the whole sawmill. The blade just gets lost in its downwash.' },
  student: { best: ['small'], small: 'Light and quick to answer, so every lesson is easy to see.', medium: 'Forgives more, but answers later.', heavy: 'A lot of helicopter for a first lesson. Everything happens late.', tandem: 'Two rotors and 27 m of helicopter. Nobody learns to fly in this.' },
  circuit: { best: ['small', 'medium'], small: 'Answers at once when you have to step in.', medium: 'Steadier in the wind, but it needs an earlier hand.', heavy: 'Slow to answer, so step in early.', tandem: 'Slow to turn and to stop. Step in very early.' },
  scenic: { best: ['small'], small: 'Quiet. Two tourists fit, and small bumps are soon forgiven.', medium: 'Louder, so rough flying upsets the tourists more.', heavy: 'Very loud. Every bump costs almost twice the comfort.', tandem: 'Louder than thunder. Tourists will not enjoy any bump.' },
  courier: { best: ['small'], small: 'Light enough for every roof, and nimble between the towers.', medium: 'The roofs can carry it, but it needs more room.', heavy: 'Too heavy for the roofs. You have to hold part of its weight up with the rotor while the nurses work.', tandem: 'Far too heavy for the roofs. More than half of its weight has to hang on the rotors.' },
  news: { best: ['small'], small: 'Nimble enough to follow the boat through its turns.', medium: 'Steadier in the wind, slower in the turns.', heavy: 'Slow to turn after a speedboat.', tandem: 'Turns far too slowly for a speedboat.' },
  rescue: { best: ['medium'], small: ROPE, medium: WINCH, heavy: BLOWS, tandem: 'Has a winch, but its downwash spins the basket like a top.' },
  herd: { best: ['small'], small: 'Quiet, so you can work close behind the herd.', medium: 'Louder. The herd panics from further away.', heavy: 'Very loud. The herd panics from twice as far away.', tandem: 'The herd panics as soon as you come near.' },
  ice: { best: ['small'], small: 'The lightest. The ice carries almost half of its weight.', medium: 'Nearly twice as heavy, so you hold up at least three quarters of it.', heavy: 'Four times as heavy. It has to almost float on the ice.', tandem: 'Seven times too heavy. It would have to float.' },
  scan: { best: ['small', 'medium'], small: 'Follows the ground quickly as it rises and falls.', medium: 'Steadier near the rain and the wind.', heavy: 'Slow to climb and sink with the ground.', tandem: 'Steady, but very slow to climb and sink with the ground.' },
  search: { best: ['small', 'medium'], small: 'Nimble, and its narrow beam reaches far.', medium: 'Steadier in the wind, and its wide light is easier to keep on the hiker.', heavy: 'Slow to stop when you spot something.', tandem: 'Very slow to stop when you spot something.' },
  chase: { best: ['small', 'medium'], small: 'Turns fastest when the car changes direction, but its beam is narrow.', medium: 'A little slower to turn, but its wide light is easier to keep on the car.', heavy: 'Too slow to turn for easy work between the buildings.', tandem: 'Turns far too slowly between the buildings.' },
  lumber: { best: ['medium'], medium: 'Made for loads like this.', heavy: 'Power to spare, but slow to answer over a small ring.', tandem: 'Hardly notices the load, but is slow over a small ring.' },
  fuel: { best: ['medium', 'heavy'], small: 'The drums are too heavy for it.', medium: 'Lifts the drums, but only just up at the ridge. Keep some speed.', heavy: 'Power to spare at the ridge, but slow to answer, and the drums are fragile.', tandem: 'Endless power at the ridge, but the drums are fragile and it is slow to answer.' },
  fire: { best: ['medium', 'heavy'], small: 'Hardly fans the flames, but its bucket is small, so it takes many trips.', medium: 'A 700 kg bucket, and it can work fairly low.', heavy: 'More than twice the water per trip, but its downwash fans the flames from much higher up.', tandem: 'A bucket of three tons, but its downwash fans the flames from very high up.' },
  frost: { best: ['heavy'], small: 'Pushes down little warm air.', medium: 'Pushes down enough warm air if you keep moving.', heavy: 'Its big rotor pushes down the most warm air. Stay high, or it knocks off the blossom.', tandem: 'Moves the most air of all, but it knocks off the blossom unless you stay very high.' },
  transport: { best: ['medium'], small: 'Has room for the patient, but the canyon wind throws it around.', medium: 'Steadier in the canyon wind, and that keeps the ride smooth.', heavy: 'Steady in the wind, but slow to slow down for a soft landing.', tandem: 'The wind hardly moves it, but it is slow to stop, and time counts.' },
  peaks: { best: ['small', 'medium'], small: 'Quiet, but the wind up there throws it around.', medium: 'Steadier in the high wind, but louder, so rough flying upsets the tourists more.', heavy: 'Steady, but very loud. Every bump costs almost twice the comfort.', tandem: 'Steady, but far too loud for sightseeing.' },
  canyon: { best: ['medium'], medium: 'Seats for everyone, and small enough for the canyon.', heavy: 'Seats for everyone, but wide and slow to turn between the walls.', tandem: 'Plenty of seats, but 27 m of rotors between the canyon walls.' },
  harvest: { best: ['medium'], small: 'Can just lift a bundle, if the tank is not full.', medium: 'Strong and quick enough to keep a rhythm.', heavy: 'The bundles weigh nothing to it, but it is slow to start and stop.', tandem: 'Too slow to start and stop for loads this light.' },
  saw: { best: ['medium'], medium: 'Carries the saw, and answers quickly enough beside the wires.', heavy: 'Carries the saw easily, but is slow to correct beside the wires.' },
  lineman: { best: ['small', 'medium'], small: 'Answers fastest to small corrections, but gusts push it more.', medium: 'Steadier in gusts, a little slower to correct.', heavy: 'Slow to correct, with a wide rotor above the wires.' },
  logging: { best: ['medium', 'heavy'], small: 'The logs are too heavy for it.', medium: 'Quick between loads, but fuel is weight. Pump some out for the big logs.', heavy: 'Lifts any of the logs with a full tank, but is slower to start and stop.', tandem: 'Lifts any of the logs, but its long rotors need more room between the trees.' },
  power: { best: ['heavy'], heavy: 'Strong enough, and still small enough to place it well.', tandem: 'Lifts it with ease, but needs more room than the Atlas in the canyon.' },
  rooftop: { best: ['medium'], small: 'The air units are more than it should carry.', medium: 'Lifts the units well, and answers quickly in the tumbling wind.', heavy: 'Power to spare, but slow to answer in the tumbling wind.', tandem: 'Power to spare, but slow to answer in the tumbling wind.' },
  shuttle: { best: ['medium'], medium: 'Seats for all five, and room on the small deck.', heavy: 'Seats for everyone, but the deck is a tight fit for its rotor.', tandem: 'Seats for everyone, but its rotors reach far over the edge of the deck.' },
  pump: { best: ['heavy'], heavy: 'Strong enough, and still small enough to place it well.', tandem: 'Lifts it with ease, but needs more room between the crane and the tower.' },
  ship: { best: ['medium'], small: 'Light, so it settles softly on the deck, but the sea wind pushes it about.', medium: 'Steady over the deck, with plenty of room.', heavy: 'Room enough on the deck, but slow to match the ship’s speed.', tandem: 'Long for a deck, and slow to match the ship’s speed.' },
  overboard: { best: ['medium'], small: ROPE, medium: WINCH, heavy: 'Its downwash spins the basket much harder, and the hospital roof cannot carry all of its weight.', tandem: 'Has a winch, but its downwash spins the basket, and the hospital roof carries less than half of its weight.' },
  icebase: { best: ['medium', 'heavy'], small: 'The fuel drums are too heavy for it.', medium: 'Cold air helps it lift, and it answers quickly.', heavy: 'Power to spare, and the wind pushes it around the least.', tandem: 'Power to spare, but slower than this needs.' },
  towers: { best: ['heavy'], heavy: 'Strong enough, and still small enough to place it well.', tandem: 'Lifts them with ease, but is slower to correct over a footing.' },
  heliski: { best: ['medium'], medium: 'Seats for everyone, and it blows up less snow.', heavy: 'Seats for everyone, but it blows up snow from much higher.', tandem: 'Seats for everyone, but it blows up a huge cloud of snow.' },
  blast: { best: ['small', 'medium'], small: 'Quick to turn away from the blast, but the ridge wind throws it around.', medium: 'Steadier in the ridge wind.', heavy: 'Slow to get moving when the fuse is burning.', tandem: 'Very slow to get away while the fuse is burning.' },
  beacon: { best: ['medium'], small: 'Can stay close to the dig without blowing snow into it, but it has a rope and no winch.', medium: 'Has a winch, and the diggers can work when you are a little way off.', heavy: 'Has a winch, but it blows snow into the hole from further away and spins the basket.', tandem: 'Has a winch, but it blows snow into the hole from far away.' },
  tapir: { best: ['small'], small: 'Quiet, so the tapir sleeps longest.', medium: 'Louder. The tapir wakes sooner.', heavy: 'Very loud. The tapir wakes almost twice as fast.', tandem: 'Nothing sleeps through this.' },
  canopy: { best: ['medium'], small: 'Can lift the crates in this hot air, but with little to spare.', medium: 'Power to spare, and quick enough to calm a long line.', heavy: 'Far more power than this needs, and slow to calm a long line.', tandem: 'Its rotors are wider than the hole, and it is slow to calm a long line.' },
  jaguar: { best: ['medium'], small: 'The stone jaguar is too heavy for it.', medium: 'Lifts it well, and has room to land in the clearing.', heavy: 'Power to spare, but the clearing is a tight fit, and it is slow over a small ring.', tandem: 'The clearing is barely big enough for its two rotors.' },
  medicine: { best: ['small'], small: 'Its small rotor leaves the most room in the clearings.', medium: 'Fits the clearings, with less room around it.', heavy: 'A tight fit in the clearings, and slow to stop.', tandem: 'The clearings are barely big enough for it.' },
  relief: { best: ['medium'], small: 'The food nets are more than it should carry in this hot air.', medium: 'Lifts the nets well and is quick between villages.', heavy: 'Power to spare in the rain, but slower to start and stop.', tandem: 'Power to spare in the rain, but slow to start and stop.' },
  flood: { best: ['heavy'], heavy: 'Enough seats for three trips, and it fits on the dry ground.', tandem: 'Takes 24 people at once, so two trips are enough, but the dry ground is barely big enough for it.' },
  bridge: { best: ['medium', 'heavy'], small: 'The skip is too heavy for it.', medium: 'Answers quickly as the skip gets lighter.', heavy: 'A full skip is easy for it, but it is slower to correct.', tandem: 'A full skip is nothing to it, but it is slow to correct.' },
  homes: { best: ['tandem'], tandem: 'The only one with two hooks, and the only one that can lift a house.' },
  recover: { best: ['tandem'], tandem: 'The only one with two hooks, and strong enough for a plane full of water.' },
  wildfire: { best: ['tandem'], tandem: 'Three tons of water a trip. No other bucket keeps up with this fire.' },
  hotspots: { best: ['small'], small: 'Its gentle downwash leaves embers alone a few meters away, and it fits between the trees.', medium: 'Has to land further from each hot spot, and there is not much room.', heavy: 'Its downwash reaches the embers from almost every place where it can land.', tandem: 'Its storm of downwash wakes every ember on the hillside.' },
  haulrope: { best: ['small'], small: 'Answers quickest over each wheel, and hardly blows the rope about.', medium: 'Strong and steady, but its downwash swings the rope a little.', heavy: 'Its downwash throws the light rope around.', tandem: 'The rope end dances in its downwash.' },
  doctor: { best: ['small'], small: 'Quiet, and the only one with room to spare in the yard.', medium: 'Fits with little room, and is loud enough to wake the baby.', heavy: 'Barely fits between the houses, and it is very loud.', tandem: 'Two rotors do not fit between the houses.' },
  inspect: { best: ['small'], small: 'Creeps along the wires with ease, and its picture stays steady in the turns.', medium: 'Steadier in gusts, but slower to turn along the line.', heavy: 'Slow to turn and stop when something glows.', tandem: 'Very slow to turn and stop when something glows.' },
  evacuate: { best: ['medium'], small: 'Three seats and a small bucket. That is five trips against a fire that will not wait.', medium: 'Six seats, a good bucket, and nimble enough to land close behind the flames.', heavy: 'Two trips and a lot of water, but its downwash fans the fire from high up, between narrow walls.', tandem: 'Everyone at once, but its storm fans the fire, and there is little room to land.' },
  firetank: { best: ['medium', 'heavy'], small: 'Can lift the empty tank, but its small bucket hardly slows this fire.', medium: 'Its bucket goes into the tank easily, and it can work fairly low.', heavy: 'Empties the tank in two dips, and its bucket hardly fits the opening.', tandem: 'One dip empties the tank, and then it waits for the hose.' },
  stranded: { best: ['small'], small: 'More than enough for one box, and it lands anywhere.', medium: 'Carries it easily, but needs more room to land.', heavy: 'A lot of noise for one small box.', tandem: 'It could lift the truck. Land well away from it.' },
  watch: { best: ['small'], small: 'Small enough to land close to the tower.', medium: 'Needs more room, so the walk gets longer.', heavy: 'Has to land far out, and the battery is heavy.', tandem: 'Has to land very far out, and the battery is heavy.' },
  flatbed: { best: ['small'], small: 'Its skids leave a hand of room on each side of the bed.', medium: 'Fits, but its skids almost reach both edges.' },
  loading: { best: ['medium'], medium: 'Lifts every load, and answers quickly over a small spot.', heavy: 'Power to spare, but slow to answer over a small spot.', tandem: 'Hardly notices the loads, but it is far too big for work this fine.' },
  goats: { best: ['small'], small: 'Its rotor wind is mild, so you can work close to the goats, and it fits on the small ledge.', medium: 'Blows harder, so stay further back. The ledge is a tight fit.', heavy: 'Its wind knocks goats over from far away, and the ledge is hardly big enough.', tandem: 'A storm for a goat, and the ledge is far too small for it.' },
  treetop: { best: ['small'], small: 'Its gentle rotor wind leaves the model in the tree longest, and it answers quickly.', medium: 'Shakes the tree more, so you have less time.', heavy: 'Shakes the whole tree. You have a few seconds.', tandem: 'Its storm of downwash blows the model out of the tree.' },
  seeding: { best: ['medium'], small: 'Takes only half a load at a time, but turns quickly at the end of each line.', medium: 'Carries a full spreader and holds a steady line.', heavy: 'Steady, but slow to turn at the end of each line.', tandem: 'Slow to turn on a hillside this small.' },
  gullies: { best: ['medium'], small: 'Quick to leave a burning fuse behind, but it has a rope and no winch.', medium: 'Quick enough to get clear of a blast, and it has a winch.', heavy: 'Has a winch, but it is slow to get clear, and its downwash spins the basket.', tandem: 'Slow to get clear of a blast, and its downwash spins the basket like a top.' },
  bends: { best: ['small', 'medium'], small: 'Slips between the buildings, so it can stay lowest.', medium: 'Fits the streets, and rides smoothly over the waves.', heavy: 'Wide for the streets, and too heavy to rest on the roof with all of its weight.', tandem: 'Its rotors barely fit the streets, so it has to fly over the buildings.' },
  satellite: { best: ['small', 'heavy'], small: 'Does the first half: light enough to rest on the ice while the engineer works. It cannot lift the satellite.', medium: 'Cannot lift the satellite, and it is heavy for the ice.', heavy: 'Does the second half: lifts the satellite with ease. Too heavy for the ice.', tandem: 'Could lift it, but its downwash breaks the ice from higher up.' },
  capsized: { best: ['medium'], medium: 'The only one with floats, so it can land on the water beside them.' },
  roughsea: { best: ['medium'], medium: 'Has a winch, and its downwash is mild enough for people in the water below.', heavy: 'Has a winch, but its downwash pushes swimmers away and spins the basket.', tandem: 'Has a winch, but its downwash is a storm for anyone in the water.' },
  liferaft: { best: ['medium'], medium: 'A wide floodlight for the search, and floats to land in the swell.' },
  saltspray: { best: ['medium'], medium: 'The only one with floats.' },
  refuge: { best: ['tandem'], tandem: 'The only one with a ramp at the back.' },
};

/** Why this helicopter cannot do the job at all, or nothing. */
function barred(j, craft) {
  const a = AIRCRAFT[craft], people = j.kind === 'ski' ? SKIERS : TOURS[j.tour]?.people ?? 0;
  if (j.relay && craft === 'small') return ''; // it does the first half
  if (j.craft && ALL.indexOf(craft) < ALL.indexOf(j.craft)) return `Cannot do it. This job needs the ${AIRCRAFT[j.craft].name}.`;
  if (j.onWater && !a.floats) return 'Cannot do it. It has no floats, and this job lands on water.';
  if (people > a.seats) return `Cannot do it. It has ${a.seats} seats, and ${people} people are waiting.`;
  if (j.kind === 'saw' && craft === 'small') return 'Cannot do it. The saw is too heavy for it.';
  if (['heavy', 'tandem'].includes(craft) && j.kind === 'flatbed') return 'Cannot do it. It is too heavy for the truck.';
  if (craft === 'tandem' && j.kind === 'saw') return 'Cannot do it. The front rotor is too close to where the saw has to work.';
  if (craft === 'tandem' && j.kind === 'housecall') return 'Cannot do it. Its two rotors do not fit between the houses.';
  if (craft === 'tandem' && j.kind === 'lineman') return 'Cannot do it. It has wheels, so there is no skid for the lineman to stand on.';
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
