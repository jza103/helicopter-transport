// Everything there is to find on the maps, apart from jobs: where it is, how it is found, and what the player is told.
// how: 'light' needs a light on it in the dark, 'foot' needs the pilot out of the helicopter, 'land' needs a landing on top.
// The land finds are lookouts: from there the other finds on that map can be shown on the way.
import { NEEDLE, canyonZ } from './terrain.js';
import { STACK } from './city.js';
import { BERG, CAIRN } from './arctic.js';
import { FACE, IDOL_HOLE, MAIL_PLANE, TABLETOP } from './jungle.js';

// `size` is how far from the middle the light still counts. `body` is what a rotor can hit: radius and height.
// `quiet` ones give no hint in the air or on foot, only a riddle on the world map.
// `wall` finds sit on a steep face: `out` points away from it, and the height is `y`. `day` is said when you pass one in daylight.
export const FINDS = [
  { id: 'bear', map: 'valley', how: 'light', name: 'The stone bear', x: -210, z: -125, up: 3, size: 1.5, body: [1.5, 6],
    clue: 'Something stands in the thick forest west of the farm. Its eyes are said to shine when a light finds them.',
    day: 'Something gray stands between the trees down there. A light at night might show more.',
    story: 'A bear cut from one block of granite, with polished quartz for eyes. Nobody in the valley knows who made it.' },
  { id: 'handprints', map: 'valley', how: 'light', name: 'The painted wall', x: 760, z: canyonZ(760), y: 52, wall: [0, -1], size: 2,
    clue: 'The north wall of the canyon has very old paintings, about halfway through. By day they are too faded to see.',
    day: 'There are faint marks on the canyon wall. A light at night might bring them out.',
    story: 'Handprints, deer and a sun. Light from one side brings out paint that daylight washes away, and people who study rock art really do look at it at night.' },
  { id: 'needle', map: 'valley', how: 'land', name: 'The needle', x: NEEDLE.x, z: NEEDLE.z, r: NEEDLE.w / 2, up: NEEDLE.up,
    clue: 'A tall stone needle stands on the high ground north of the canyon. The top is just big enough.',
    story: 'No path leads up here. You may be the first person ever to stand on it.' },
  { id: 'prospector', map: 'valley', how: 'foot', name: 'The prospector’s camp', x: 232, z: -548, up: 0, quiet: true,
    clue: 'The diary of a prospector ends in the far north of the valley, east of the river. The tent was never found.',
    story: 'A tent, a cold stove and a pan with a few grains of gold still in it. The last page of the diary says: back by Friday.' },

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
    story: 'The puffins moved over and made room. The wind out here does not.' },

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
    story: 'A pile of stones and a tin box with a visitors’ book. The last entry is forty years old.' },
  { id: 'sledge', map: 'arctic', how: 'foot', name: 'The lost sledge', x: -618, z: -404, up: 0, quiet: true,
    clue: 'An expedition went around the big mountain on its northwest side, and came home without its sledge.',
    story: 'Ropes, a brass compass and three tins of peas, all frozen solid. The compass still works.' },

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
    story: 'From here the forest has no end. Somebody else liked the view too: there is a stone seat, and it is still free.' },
];
export const findOf = id => FINDS.find(f => f.id === id);
export const findsOn = map => FINDS.filter(f => f.map === map);
/** Round things among the finds that a rotor or a walker can run into. */
export const bodies = map => findsOn(map).filter(f => f.body).map(f => ({ x: f.x, z: f.z, r: f.body[0], h: f.body[1], name: f.name[0].toLowerCase() + f.name.slice(1) }));
