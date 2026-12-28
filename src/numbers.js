// The fixed number of every mission, and what to look for when testing it. The game, the test plan
// document and the test results all use these numbers.
// The rule: a number never changes and is never used twice. A new mission takes the next free number
// of its map (1 valley, 2 city, 3 north, 4 jungle, 5 flight school, 6 flying skills, 7 free flight),
// also when it is played earlier than its neighbors or moves to another map later.
// Test flights add a letter, in the order of their list in scenarios.js, so new ones go at the end.
const LIST = {
  101: ['survey', 'Is it a gentle enough first job, and do you know where to go next?'],
  102: ['scenic', 'Are the comfort warnings fair? Are the photo stops fun or fussy?'],
  103: ['rescue', 'You can do this in the Wren with a long rope, or later with a winch. Which feels better? Can you stop the spin once it starts?'],
  104: ['search', 'Does the zoomed spotlight view help? Does aiming with the right stick feel natural while you hover?'],
  105: ['lumber', 'This is your first job in the Mule. Do you feel the difference from the Wren?'],
  106: ['fuel', 'Does the opening feel varied enough? Hurting a ground crew caps you at bronze: too harsh, or about right?'],
  107: ['fire', 'Is the aim ring enough to judge a drop? Are there too many trips to the river?'],
  108: ['frost', 'You find the warm air with the air temp readout, and it moves. Is the search fun or fiddly? Can you still keep up with the cold?'],
  109: ['harvest', 'Do you find a rhythm with crews on the ground to avoid? Is gold in 5 minutes possible for you?'],
  110: ['inspect', 'Can you hold the picture steady on the wires while you fly along them?'],
  111: ['canyon', 'Is the canyon wind a fair challenge or just random?'],
  112: ['transport', 'Do you feel torn between speed and smoothness, or does one always win?'],
  113: ['peaks', 'Does it feel different enough from the river tour?'],
  114: ['evacuate', 'Does the fire push you without feeling hopeless?'],
  115: ['saw', 'Is the pole too twitchy or too tame? Is 22 km/h the right speed for a jam? Is 16 trees the right length?'],
  116: ['lineman', 'Can you hold the lineman within reach (1.2 m) long enough, or is it too tight or too easy? Do you ever unclip before a gust?'],
  117: ['logging', 'Do you plan which logs to take as the fuel burns off, or just grab the nearest? Is pumping fuel out worth the time? Is gold in 10 minutes possible for you?'],
  118: ['power', 'Two loads: a 1,800 kg generator and a 1,500 kg transformer. Is that a good challenge for the Atlas, or a chore?'],
  119: ['firetank', 'Is it worth bringing the tank, or does it feel like a chore before the fire?'],
  120: ['wildfire', 'Is about four trips the right length? Can you pour a line along the flames on purpose?'],
  121: ['hotspots', 'Is it clear that your own downwash fans the embers? Is hunting with the infrared view fun or slow?'],
  122: ['seeding', 'Are the even passes calm in a good way, or dull?'],
  201: ['courier', 'Are four roofs the right number? Do you feel torn between speed and a soft landing?'],
  202: ['news', 'Can you keep the story in the middle while you circle? Is the speedboat exciting or too much?'],
  203: ['chase', 'Is losing the car behind a building exciting or annoying?'],
  204: ['rooftop', 'Are three units the right number? Do you notice the rougher air around the towers?'],
  205: ['shuttle', 'Is the raised deck a satisfying landing? Is the flight out over the sea too long?'],
  206: ['ship', 'Can you match the ship’s speed without fighting it? Should the deck move more or less?'],
  207: ['overboard', 'Is it too easy or too hard to find them? Can you hover over dark water with nothing to judge your drift by?'],
  208: ['pump', 'Two heavy, fragile loads. Is there enough room between the tower and the crane? Is losing a load at sea fair?'],
  209: ['bends', 'Is staying low over the waves and between buildings tense or annoying?'],
  210: ['recover', 'Do you notice the plane getting lighter as the water runs out? Is the 80 km/h limit clear before it starts to swing?'],
  301: ['herd', 'Do you understand how the herd moves away from you? Can you steer it on purpose?'],
  302: ['ice', 'Can you hold part of the weight on the skids, or is the collective too touchy for it?'],
  303: ['icebase', 'Is the long flight over the ice calm in a good way, or empty?'],
  304: ['heliski', 'Can you hold the skids against the slope as you get lighter? Is the whiteout at the pickup exciting or just blinding?'],
  305: ['beacon', 'Is following the beacon number fun? Does the brief give away too much by naming a direction?'],
  306: ['blast', 'Is 9 seconds enough to get 60 m clear while still feeling tense?'],
  307: ['gullies', 'Do the two halves feel like one job? Is the time for the skier fair?'],
  308: ['towers', 'The towers weigh 1,600 to 1,900 kg. Can you place one on a 2 m footing with the slower Atlas?'],
  309: ['haulrope', 'Can you place the rope beside each tower without fighting it?'],
  310: ['satellite', 'Is swapping from the Wren to the Atlas in the middle a nice change, or a detour?'],
  311: ['refuge', 'Is holding the back wheels on the ledge tense in a good way, or too hard? Does the ramp view help?'],
  401: ['scan', 'Are five scan lines calm in a good way, or too long?'],
  402: ['tapir', 'Do you feel why it woke up? Is the flight to the hills too long?'],
  403: ['canopy', 'Can you calm a load on a 45 m line, or is it too slow to answer? Is the hole in the trees the right size?'],
  404: ['jaguar', 'You get out and strap the load up by hand. Is working out the strap lengths a fun puzzle, or fiddly?'],
  405: ['medicine', 'Do you choose your height on purpose to save ice, or just fly straight there?'],
  406: ['relief', 'Is the rain exciting or just in the way? Is gold in 8.5 minutes possible for you?'],
  407: ['bridge', 'Do you feel the helicopter want to climb as the skip empties? Are 110 seconds before the concrete sets too generous?'],
  408: ['flood', 'Are three trips tense all the way, or one too many? Is the shrinking landing spot fair?'],
  409: ['homes', 'Does turning a long load to fit feel fair, or fiddly? Are a bridge section and two houses the right amount?'],
  410: ['doctor', 'Is the yard between the houses tight in a good way, or unfair?'],
  501: ['liftoff', 'Is gold (85 of 100) reachable after a few tries, without being easy?'],
  502: ['spots', 'Is 6 seconds over each spot too long, too short or right?'],
  503: ['takeoff', 'Do you feel the extra lift on the second takeoff?'],
  504: ['level', 'Do the height and side slip readouts help you, or distract?'],
  505: ['landing', 'Is the touchdown grade fair?'],
  506: ['quick', 'Is 28 seconds for full marks tight enough to be exciting?'],
  507: ['tactical', 'Does this match what you meant by a tactical landing?'],
  508: ['calm', 'Can you calm it on purpose, or does it feel like luck?'],
  509: ['ring', 'Is the sideways escape clear from the instructions? Is it too easy?'],
  510: ['glide', 'Do you have enough time to flare and cushion the landing?'],
  // Test flights that belong to no mission, by the id of the flight.
  601: ['byhand'], 602: ['signals'], 603: ['hover'], 604: ['slingview'], 605: ['fin'], 606: ['vrs'], 607: ['lee'], 608: ['lowfuel'], 609: ['worn'], 610: ['whiteout'], 611: ['downpour'], 612: ['engine'],
  701: ['free'], 702: ['freeCity'], 703: ['freeArctic'], 704: ['freeJungle'],
};
const NUMBERS = Object.fromEntries(Object.entries(LIST).map(([n, [id]]) => [id, Number(n)]));

export const NUMBERED = Object.entries(LIST).map(([n, [id, check]]) => ({ n: Number(n), id, check }));
/** The number of a mission, or of a test flight that belongs to none. */
export const numberOf = id => NUMBERS[id];
export const checkOf = id => LIST[NUMBERS[id]]?.[1] ?? '';
/** Missions in the order of their numbers. */
export const byNumber = (a, b) => NUMBERS[a.id ?? a] - NUMBERS[b.id ?? b];
