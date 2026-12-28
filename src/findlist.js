// Everything there is to find on the maps, apart from jobs: where it is, how it is found, and what the player is told.
// how: 'light' needs a light on it in the dark, 'foot' needs the pilot out of the helicopter, 'land' needs a landing on top,
// 'air' has to be seen from high above by day, 'ring' is the stones to fly into a pattern (trail.js).
// The land finds are lookouts, except a `nook`: from there the other finds on that map can be shown on the way.
import { LANDMARKS, NEEDLE, RING, SPLIT, canyonZ } from './terrain.js';
import { CRANE_TIP, STACK } from './city.js';
import { BERG, CAIRN, CAVE } from './arctic.js';
import { FACE, IDOL_HOLE, LEDGE, MAIL_PLANE, TABLETOP } from './jungle.js';

// `size` is how far from the middle the light still counts. `body` is what a rotor can hit: radius and height.
// `quiet` ones give no hint in the air or on foot, only a riddle in the notebook. A `secret` one has not even that.
// `trail` ones are steps of a trail (TRAILS below): each page gives the clue to the next. `ring` is a hollow that a page marks.
// `wall` finds sit on a steep face: `out` points away from it, and the height is `y`. `day` is said in free flight when you pass one in daylight.
export const FINDS = [
  { id: 'bear', map: 'valley', how: 'light', name: 'The stone bear', x: -210, z: -125, up: 3, size: 1.5, body: [1.5, 6],
    clue: 'Something stands in the thick forest west of the farm. Its eyes are said to shine when a light finds them.',
    day: 'Something gray stands between the trees down there. A light at night might show more.',
    story: 'A bear cut from one block of granite, with polished quartz for eyes. Nobody in the valley knows who made it.' },
  { id: 'handprints', map: 'valley', how: 'light', name: 'The painted wall', x: 760, z: canyonZ(760), y: 52, wall: [0, -1], size: 2,
    clue: 'The south wall of the canyon has very old paintings, about halfway through. By day they are too faded to see.',
    day: 'There are faint marks on the canyon wall. A light at night might bring them out.',
    story: 'Handprints, deer and a sun. Light from one side brings out paint that daylight washes away, and people who study rock art really do look at it at night.' },
  { id: 'needle', map: 'valley', how: 'land', name: 'The needle', x: NEEDLE.x, z: NEEDLE.z, r: NEEDLE.w / 2, up: NEEDLE.up,
    clue: 'A tall stone needle stands on the high ground north of the canyon. The top is just big enough.',
    day: 'The top of that needle looks flat. A small helicopter might fit.',
    story: 'No path leads up here. You may be the first person ever to stand on it.' },
  { id: 'prospector', map: 'valley', how: 'foot', name: 'The prospector’s camp', x: 232, z: -548, up: 0, quiet: true,
    clue: 'The diary of a prospector ends in the far north of the valley, east of the river. The tent was never found.',
    story: 'A tent, a cold stove and a pan with a few grains of gold still in it. The last page of the diary says: back by Friday.' },
  { id: 'tinbox', map: 'valley', how: 'foot', name: 'Ada’s tin box', x: LANDMARKS.tower.x + 6, z: LANDMARKS.tower.z + 5, up: 0, trail: 'ada',
    clue: 'Old pilots still talk about Ada Finch, who flew here in the fifties and left her notebook in a tin box. They say it is near the foot of the lookout tower, between the river and the canyon. Land there and look around on foot.',
    story: 'A notebook, dry as the day she closed it. “On a high snowfield lies a ring of eight hollows, with a tall stone at its head. Three carved stones were taken out of it: a sun, a deer and a hand. I found out where each one belongs. Follow me, and so will you.”' },
  { id: 'sunhill', map: 'valley', how: 'air', name: 'The sun on the hill', x: -510, z: -70, up: 0, size: 26, trail: 'ada', ring: 3,
    clue: '“On the bare hill west of the sawmill, above the loggers, somebody left a lot of white stones. From the ground they are nothing. Go up high, stay right above them, and look straight down.”',
    day: 'White stones lie in lines on this hill. They must make sense from higher up.',
    story: '“A sun, and around it the ring of eight, with a tall mark at its head, like up in the snow. One of the eight is red. That is where the sun stone goes.”' },
  { id: 'deerwall', map: 'valley', how: 'light', name: 'The night deer', x: 505, z: canyonZ(505), y: 48, wall: [0, 1], size: 2, trail: 'ada', ring: 6,
    clue: '“The deer only comes out at night. It lives on the north wall of the canyon, right below the stone arch. Bring a light.”',
    day: 'The canyon wall below the arch has faint marks on it. A light at night might bring them out.',
    story: '“Here is the ring again, painted under its feet, and one of the eight is filled in. That is where the deer stone goes.”' },
  { id: 'splitrock', map: 'valley', how: 'foot', name: 'The split rock', x: SPLIT.x + 1, z: SPLIT.z - 10.5, up: 0, trail: 'ada',
    clue: '“Straight west of base, high on the rim, stands a rock that is split in two. I set down between the halves, with a hand’s width to spare, and left a box at the north end.”',
    story: 'A second tin box. “The hand is the easy one, once you know the deer. It lies straight across the ring from it. Now find the ring itself: it is on the high plateau, straight north of the needle. Bring a hook.”' },
  { id: 'skyring', map: 'valley', how: 'ring', name: 'The ring in the snow', x: RING.x, z: RING.z, up: 0, body: [1.9, 3], trail: 'ada',
    clue: '“The ring is on the high plateau, straight north of the needle. Fly the sun, the deer and the hand into their hollows, and leave the other five empty.”',
    day: 'There is a ring of hollows in that snow, with three carved stones beside it.',
    story: 'The big stone in the middle opens like a flower, and a golden sun rises out of it. The last page says: “So now there are two of us who know. Look after it. Ada.”' },

  { id: 'whale', map: 'city', how: 'light', name: 'The whale on the wall', x: -136, z: 200, y: 21, wall: [0, 1], size: 7,
    clue: 'A wall above the park south of downtown was painted with something that only shows up in a bright light.',
    day: 'That wall above the park has been painted over with something pale. A light at night might show it.',
    story: 'A whale six floors high, in paint that throws light straight back. The painter never signed it.' },
  { id: 'rowboat', map: 'city', how: 'light', name: 'The runaway rowing boat', x: 690, z: 330, drift: 55, sea: true, size: 2,
    clue: 'After dark, a rowing boat drifts without lights far out to sea, southwest of the oil rig. A wide light sweeps water best.',
    story: 'Empty, with the oars neatly put away. The rope was chewed through, probably by a seal.' },
  { id: 'bees', map: 'city', how: 'foot', name: 'The rooftop bees', x: -456, z: -26, up: 0,
    clue: 'Somebody keeps bees on a flat roof on the west side of town. Land on the roof and take a look.',
    story: 'Four hives among the lavender. City bees often do well, because something is always in flower in the parks.' },
  { id: 'stack', map: 'city', how: 'land', name: 'The puffin rock', x: STACK.x, z: STACK.z, r: STACK.w / 2,
    clue: 'A lonely rock stands in the sea east of the lighthouse. Only birds have ever landed there.',
    day: 'That rock is flat on top, and nobody but the birds seems to use it.',
    story: 'The puffins moved over and made room. The wind out here does not.' },
  { id: 'cranetip', map: 'city', how: 'land', name: 'The end of the crane', x: CRANE_TIP.x, z: CRANE_TIP.z, r: 5, nook: true,
    clue: 'One of the two cranes on the dock has a folding chair at the very end of its arm, forty meters above the water.',
    day: 'There is a chair at the end of that crane’s arm. The walkway is as wide as a pair of skids, and not much more.',
    story: 'A folding chair, a flask and the best view of the harbor. The crane driver’s logbook says: one helicopter, 14:20, no comment.' },

  { id: 'owl', map: 'arctic', how: 'light', name: 'The snowy owl', x: -470, z: 460, up: 5.6, size: 1, body: [0.7, 5], shy: 70,
    clue: 'A snowy owl hunts from a tall stone in the forest west of the village. It flies off when a helicopter comes close, so light it from far away.',
    day: 'White feathers lie around that tall stone. An owl might sit there at night.',
    story: 'It turned its head, stared into the light, and decided you were not worth getting up for.' },
  { id: 'mammoth', map: 'arctic', how: 'light', name: 'The mammoth in the ice', x: BERG.x, z: BERG.z, up: 5, size: 5, inside: true,
    clue: 'A block of very clear, old ice is stuck in the sea ice south of the ice station. There is something dark inside it.',
    day: 'There is a dark shape inside that ice. Come back at night and shine a light into it.',
    story: 'A young mammoth, whole, down to the hair. The scientists at the ice station have stopped sleeping.' },
  { id: 'cairn', map: 'arctic', how: 'land', name: 'The top of the mountain', x: CAIRN.x, z: CAIRN.z, r: CAIRN.w / 2,
    clue: 'The lift will never go to the very top of the mountain west of the village. You can.',
    day: 'The very top of this mountain is almost flat.',
    story: 'A pile of stones and a tin box with a visitors’ book. The last entry is forty years old.' },
  { id: 'sledge', map: 'arctic', how: 'foot', name: 'The lost sledge', x: -618, z: -404, up: 0, quiet: true,
    clue: 'An expedition went around the big mountain on its northwest side, and came home without its sledge.',
    story: 'Ropes, a brass compass and three tins of peas, all frozen solid. The compass still works.' },
  { id: 'icecave', map: 'arctic', how: 'land', name: 'The blue cave', x: CAVE.x, z: CAVE.z - 2, y: CAVE.y, r: 9, nook: true, quiet: true,
    clue: 'Far out in the southeast, an iceberg ran aground and froze in. Sailors say it is hollow, and that you can see the way in only from the south.',
    story: 'The light comes through the ice from all sides, bluer than any sky. A seal looks up, sighs, and goes back to sleep.' },

  { id: 'idol', map: 'jungle', how: 'light', name: 'The jade heron', x: IDOL_HOLE.x, z: IDOL_HOLE.z, up: 3, size: 1, body: [1.3, 4], under: true,
    clue: 'Under a small gap in the leaves southeast of the temple stands something green. The gap is too small to land in, so shine a light straight down.',
    day: 'There is a small hole in the leaves here. At night, a light from right above it might reach the ground.',
    story: 'A heron of green jade, still standing guard over a well that dried up long ago.' },
  { id: 'face', map: 'jungle', how: 'light', name: 'The face in the gorge', x: FACE.x, z: FACE.z, y: FACE.y, wall: [1, 0], size: 3,
    clue: 'A face is carved in the west wall of the gorge, upstream from the bridge site. The gorge is narrow and dark, and the face only shows in a light.',
    day: 'The gorge wall looks carved here, but the shadows hide it. Try a light at night.',
    story: 'It has watched the creek for about a thousand years. Whoever carved it hung on ropes to do it.' },
  { id: 'mailplane', map: 'jungle', how: 'foot', name: 'The lost mail plane', x: MAIL_PLANE.x + 13, z: MAIL_PLANE.z + 5, up: 0,
    clue: 'A mail plane came down in the forest east of the creek. There is one tight clearing beside it, better for a small helicopter.',
    story: 'The pilot walked out safely and told the story for years. The letters are still dry. Some of them are love letters.' },
  { id: 'tabletop', map: 'jungle', how: 'land', name: 'The stone table', x: TABLETOP.x, z: TABLETOP.z, r: TABLETOP.w / 2,
    clue: 'A steep hill rises above the forest northeast of the temple, with a flat table of bare rock on top.',
    day: 'That hill has a bare, flat top, like a table. Something stands on it.',
    story: 'From here the forest has no end. Somebody else liked the view too: there is a stone seat, and it is still free.' },
  { id: 'dryroom', map: 'jungle', how: 'land', name: 'The room behind the water', x: LEDGE.x, z: LEDGE.z + 1, y: LEDGE.y, r: 9, nook: true, quiet: true, secret: true,
    clue: 'There is one more thing on this map. Nobody has ever said a word about it.',
    story: 'Behind the waterfall it is dry and almost quiet. A row of clay lamps stands along the back wall. Somebody used to come here just to listen.' },
];
export const findOf = id => FINDS.find(f => f.id === id);
/** Lines of clues. Each step gives the clue to the next one, and the last one needs what the others showed. */
export const TRAILS = [{ id: 'ada', map: 'valley', name: 'Ada’s notebook', done: 'You followed it to the end.' }];
export const stepsOf = trail => FINDS.filter(f => f.trail === trail);
export const findsOn = map => FINDS.filter(f => f.map === map);
/** Round things among the finds that a rotor or a walker can run into. */
export const bodies = map => findsOn(map).filter(f => f.body).map(f => ({ x: f.x, z: f.z, r: f.body[0], h: f.body[1], name: f.name[0].toLowerCase() + f.name.slice(1) }));
