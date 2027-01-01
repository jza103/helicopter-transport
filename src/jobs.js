// The jobs: what each needs first, which branch it belongs to, and how it earns medals.
import { RIG_YARD, BASE, LODGE, LUMBER, RIDGE, HIKER, CAMP, FARM, LOADING, MILL, LOGS, LOG_YARD, SEEDS, TANK_SPOT, onCut, powerAt } from './terrain.js';
import { DOCK, HIGHRISE, RIG_DROP, STANDS, DITCHED, WRECK } from './city.js';
import { VILLAGE, STATION_DROP, FOOTINGS, ROPE_START, RIB, FALLEN } from './arctic.js';
import { POST, DIG, VILLAGES, CHUTE, YARD, CROSSING, PLOTS, IDOL, PLINTH } from './jungle.js';
import { MAPS } from './maps.js';
import { LEVEL } from './rigging.js';
import { BAR, LOADS as YARD_LOADS } from './yard.js';
import { BELL, PEOPLE, STUDENT } from './story.js';
import { AIRCRAFT } from './aircraft.js';
import { PARKED } from './truckjobs.js';

const called = who => PEOPLE[who].name;
const beside = z => ({ x: BASE.x + 26, z: BASE.z + z });
/** How much a load can take. soft scales the speed it can hit something without harm, tough the harm after that. */
export const LOADS = { tough: { soft: 2.4, tough: 0.25 }, sturdy: { soft: 1.8, tough: 0.35 }, normal: { soft: 1, tough: 1 }, fragile: { soft: 0.7, tough: 1.6 } };
const around = (at, ...spots) => spots.map(([x, z]) => [at.x + x, at.z + z]);
const SLING = { silver: 'cargo at 90% or better', gold: 'not a scratch, set down near the middle of the ring' };
// Bundles wait in two rows across the cut part of the farm.
const BUNDLES = Array.from({ length: 8 }, (_, i) => ({ kind: 'trees', name: 'tree bundle', mass: 270, grade: 'tough', x: FARM.x - 30 + (i % 4) * 11, z: FARM.z - 16 + Math.floor(i / 4) * 30 }));
const UNITS = [[-8, -14], [0, -14], [8, -14]].map(([x, z]) => ({ kind: 'aircon', name: 'air unit', mass: 430, x: DOCK.x + x, z: DOCK.z + z }));
// The higher the footing, the heavier its tower.
const TOWERS = [[24, -8, 1600], [31, -8, 1750], [38, -8, 1900]].map(([x, z, mass]) => ({ kind: 'tower', name: 'lift tower', mass, grade: 'sturdy', tall: 10, x: VILLAGE.x + x, z: VILLAGE.z + z }));
const inYard = (x, z) => ({ x: POST.x + x, z: POST.z + z });
// Uneven on purpose: with a full tank the Mule struggles with the heaviest, so fuel and order matter.
// A real crew moves up to 40 loads an hour. Gold asks for nearly that.
const TURNS = [720, 660, 420, 620, 560, 480].map((mass, i) => ({ kind: 'logs', name: mass > 600 ? 'big logs' : 'logs', mass, grade: 'sturdy', ...LOGS[i] }));
const par = (silver, gold) => ({ par: [silver, gold], silver: `all loads within ${silver / 60} minutes of the first hook-up`, gold: `all loads within ${gold / 60} minutes of the first hook-up` });
const comfort = (silver, gold, what = 'comfort') => ({ care: [silver, gold], silver: `${what} at ${silver}% or better`, gold: `${what} at ${gold}% or better` });

export const BRANCHES = { start: 'First jobs', fire: 'Land and fire', rescue: 'Rescue', passengers: 'Passengers', lift: 'Lift', city: 'Harbor city', arctic: 'Frozen north', jungle: 'Deep jungle', school: 'Flight school' };
// `marks` is what earns full marks, shown with the medals.
const lesson = (id, title, about, marks, done, more) => ({ id, branch: 'school', needs: [], kind: 'lesson', title, about, marks, done, medal: { care: [60, 85], silver: 'score 60 or better', gold: `score 85 or better. Full marks: ${marks}` }, ...more });

// Any job whose `needs` are done can be picked. Needs reach across maps on purpose:
// a job on one map opens jobs on others, so there is always a reason to go back. A map is
// open as soon as one of its jobs is. `craft` is a helicopter the job cannot be done without.
// It goes in three parts: jobs the Wren can fly on every map, then the Mule and everything that
// builds on its first load (`lumber`), and at the end the Atlas. Helicopters come after a number
// of finished jobs (`after` in aircraft.js), so the player chooses which.
// A job flies in the valley unless it names another map. Medals belong to the job's id, so
// a job can move between maps.
export const JOBS = [
  {
    id: 'survey', branch: 'start', needs: [], title: 'Get the sawmill running', brief: `${called('sawyer')}’s saw has stood still for three weeks. Sling her the new blade, and then the mended motor from the farm. Both are light enough for the Wren.`, medal: SLING,
    done: `The saw is turning again, and ${called('sawyer')} tells everybody who did it. People on other maps want you too.`,
    cargo: [{ kind: 'crate', name: 'saw blade', mass: 170, ...beside(-12) }, { kind: 'crate', name: 'saw motor', mass: 190, x: FARM.x + 6, z: FARM.z + 12 }],
    drop: { x: MILL.x + 4, z: MILL.z + 27, r: 8 },
  },
  // Flying as an instructor (student.js). A new player starts with the first one, and can also skip it.
  {
    id: 'student', branch: 'start', needs: [], kind: 'teach', title: `Give ${STUDENT} a first lesson`, about: `Your first job is flight instructor. Show ${STUDENT} one control at a time, let them try, and put their mistakes right. New to flying? Then this teaches you too.`,
    done: `${STUDENT} wants to come back. And you can fly.`, medal: comfort(60, 85, `${STUDENT}’s confidence`),
    tips: [`${STUDENT} has never flown. You teach one control at a time: first you show it, then ${STUDENT} tries to do the same thing, and a marker shows where.`, 'When it goes wrong, just move that control yourself. You have it at once, and they get it back when you let go.', 'Catch a mistake early and their confidence stays high. If you know how to fly, you can skip this under Pause, Jobs and medals.'],
  },
  {
    id: 'circuit', branch: 'passengers', needs: ['student', 'scenic'], kind: 'teach', title: `Talk ${STUDENT} around the circuit`, about: `${STUDENT} flies two whole circuits: off the pad, around, and back down, with a marker on each place they are heading for. Say what is wrong, or take the controls before it gets dangerous.`,
    done: `${STUDENT} landed it, twice.`, medal: comfort(60, 85, `${STUDENT}’s confidence`),
    tips: [`The button tells ${STUDENT} what is wrong. That needs a moment to work.`, 'If there is no time for words, move the control yourself. Some mistakes frighten a student so much that only that helps.', `Watch the nose, the speed and the climb, because the screen tells you late, and later still on the second circuit. Speaking up or grabbing the controls when all is well costs 5% confidence.`],
  },
  { id: 'scenic', branch: 'passengers', needs: ['survey'], kind: 'tour', tour: 'river', title: 'Fly a scenic tour', about: `${called('guide')} from the tour office has two easygoing guests. Bring them to the door yourself, then fly them smoothly past six photo stops, through the Narrows to the lake and back.`, done: `The two sent ${called('guide')} a postcard with your helicopter on it.`, medal: comfort(60, 85), tips: ['Your guests wait beside the pad. Get out and wave them over: they walk straight to where you stand. Nobody may cross behind the tail, marked red, so stand ahead of the nose or on their side. When you fly this again, they board by themselves.', 'The meter beside the helicopter shows what your passengers feel. Yellow is a warning: ease off, and it costs nothing.', 'Comfort comes back slowly, but never past a medal you have already lost.', 'For photos they want the sight out of a side window, left or right, so stop side on to it. One tourist sits beside you, the other behind you on the right. In first person or VR, look round: whoever wants the photo points out of their window until the sight is there.'] },
  { id: 'courier', map: 'city', branch: 'city', needs: ['survey'], kind: 'courier', title: 'Rush organs between rooftops', about: 'Blood and donor organs for the hospital roofs, one box after another. The cold box keeps them fresh for minutes only, and hard landings shake them.', done: 'Somebody has a new heart tonight.', medal: comfort(60, 75, 'average freshness of the boxes'), tips: ['Five roofs, and four boxes one after another. Each box starts at 100% fresh.', 'It loses a little every second, and more with a hard landing. Fly as hard as you like. The medal goes by the average of the four.', 'A short slide straight ahead on the skids does no harm. Sliding sideways does.'] },
  { id: 'news', map: 'city', branch: 'city', needs: ['courier'], kind: 'news', title: 'Film the breaking news', about: 'You carry the camera for the evening news. Fly a circle around a warehouse fire, then keep up with a runaway speedboat, with a steady picture.', done: 'Your pictures led the evening news.', medal: comfort(60, 80, 'good footage'), tips: ['The TV crew fits the camera at the heliport, so start there with the collective down.', 'The camera films the middle of your view. In VR, the screen beside the panel shows its picture: hold the trigger on the collective and aim with that thumbstick. Once the story is in the picture, the camera follows it.', 'At the fire, fly a circle around the warehouse. The ring around it turns green where you have it on film, and all of it must be green.', 'Footage is the share of your time on air with a good picture. It is good while the story is in the middle of the picture, in sight, not too near or too far, and you are not leaning or turning hard.'] },
  {
    id: 'rescue', branch: 'rescue', needs: ['survey'], kind: 'rescue', rig: 'hoist', title: 'Rescue the injured hiker', about: `A hiker is stuck on a ledge above the lake where nobody can land, with ${called('ranger')} from the mountain rescue. In the Wren: pick them up on a stretcher hung below you, set it down on the lawn at the lake lodge, land, and fly them home to the ambulance. In the Mule, winch them straight into the cabin.`,
    done: `The hiker is safe, and ${called('ranger')} says you can come along any time.`, drop: { x: HIKER.x, z: HIKER.z, r: 6 }, medal: comfort(60, 85), crew: around(HIKER, [4.6, -3.4], [5.4, 0.8], [3.4, 5]),
    tips: ['In a hover your downwash spins anything that hangs close below you. Real crews fly forward while they winch, and so should you: about 30 km/h, before the basket comes near.', 'It is the air that counts, so fly into the wind. If it spins anyway, speed up a little or lower it again. The crew stops the winch until it is calm.', 'The Wren has no winch. 1: hover high over the ledge and set the stretcher down in the ring. 2: fly it to the lawn beside the lake lodge. 3: land on the lodge pad to take them into the cabin. 4: fly them to the ambulance at base.'],
  },
  { id: 'herd', map: 'arctic', branch: 'arctic', needs: ['scenic'], kind: 'herd', title: 'Bring the reindeer home', about: 'Reindeer walk away from the noise. Drive the herd to its winter pen from behind, close enough to move it, far enough to keep it calm.', done: 'Every animal is in the pen.', medal: comfort(60, 85, 'herd calm') },
  { id: 'ice', map: 'arctic', branch: 'arctic', needs: ['herd'], kind: 'ice', title: 'Measure the thin ice', about: 'Two scientists drill at three places where the ice cannot carry you. Rest the skids on it, and hold up most of the weight with the rotor.', done: 'Now the ships know where it is safe.', medal: comfort(60, 85, 'ice unbroken') },
  { id: 'scan', map: 'jungle', branch: 'jungle', needs: ['news'], kind: 'scan', title: 'Find ruins under the trees', about: 'A laser scanner sees through the leaves. Fly three straight lines at an even height and speed, on a dry day.', done: 'There is a whole city under those trees.', medal: comfort(75, 90, 'clean scans') },
  {
    id: 'search', branch: 'rescue', needs: ['rescue'], kind: 'search', title: 'Find the lost hiker at night', about: `Somebody is out there in the dark, and ${called('ranger')}’s team is on foot. Infrared finds warm shapes, but not behind rocks. The searchlight, aimed with the camera, tells you what they are and shows the team the way. It may take you further than you think.`,
    done: `Everybody is home. ${called('ranger')} owes you a coffee.`, medal: comfort(60, 80, 'light on the hiker'),
  },
  // Nobody calls about these two. They are found by flying about (PLACES in calls.js), and the pilot carries the box (errands.js).
  {
    id: 'stranded', branch: 'start', needs: ['survey'], found: true, kind: 'errand', title: 'Get the grocery truck going', about: `${called('driver')} is stuck on the valley road with a dead fuel pump and the groceries for the lodge. Fetch a spare pump from the sawmill, load it and strap it down yourself, and bring it to the truck.`,
    done: `${called('driver')} is back on the road. Look out for the truck in the valley.`, medal: comfort(70, 90, 'pump'),
    tips: ['Nobody at the sawmill has a hand free. Land there, get out, lift the box and load it at the side of the helicopter.', 'Pull the strap tight. A loose box slides across the cabin whenever you lean, and every knock counts.', 'When you fly this again, people help you: the main button has the box loaded and handed over.'],
  },
  {
    id: 'watch', branch: 'start', needs: ['survey'], found: true, kind: 'errand', title: 'Give the lookout tower its voice back', about: `The radio in the lookout tower is dead, so ${called('watchman')} has hung out an orange sheet. Fetch a charged battery from your hangar and carry it over.`,
    done: `${called('watchman')} is on the air again, and a flag has taken the place of the sheet.`, medal: comfort(70, 90, 'battery'),
    tips: ['The battery weighs 30 kg. Your arms tire quickly, so set it down for a moment before they give up. A dropped battery counts.', 'You choose: a tight landing close to the tower and a short walk, or an easy landing further out and a long one.'],
  },
  { id: 'chase', map: 'city', branch: 'city', needs: ['search', 'news'], kind: 'chase', title: 'Light up a police chase', about: 'Keep the searchlight on a car fleeing through the streets, then on the driver, until the officers catch up. Buildings block the light.', done: 'Suspect in custody.', medal: comfort(50, 70, 'light on the suspect'), tips: ['The percentage is the share of the chase your searchlight has been on the suspect.', 'It falls whenever the light is off them: a building is in the way, you are too far off, or infrared is on. Stay high enough to see down into the streets.'] },
  {
    id: 'treetop', branch: 'start', needs: ['scenic'], found: true, bonus: true, kind: 'treetop', title: 'Pick a model helicopter out of a tree', about: `${called('modeler')} has flown a model helicopter into the top of a tree. Take them along, hold a hover beside the treetop, and they lean out of the left door and grab it. A model glider is stuck in another one.`,
    done: `${called('modeler')} flies again. Look out for a very small helicopter over the clearing.`, medal: comfort(60, 85, 'models'),
    tips: ['Your passenger sits on your left. Come in slowly with the treetop on your left side, a little below the cabin floor.', 'Your rotor wind shakes the tree and works the model loose. Get your bearings a little way off, then go in and hold still.', 'Stay above the treetops. The rotor reaches further than the arm.'],
  },
  {
    id: 'goats', branch: 'start', needs: ['scenic'], found: true, kind: 'goats', title: 'Bring the goats home', about: `${called('rancher')}’s goats are all over the meadow west of the river. Drive ${BELL}, the goat with the bell, and the others follow her. Lead her past every group, then through the gate. And then count them.`,
    done: `All of them are home, and ${called('rancher')} has bought a better latch.`, medal: comfort(60, 85, `${called('rancher')}’s patience`),
    tips: [`Goats run from the wind of your rotor. Come in low, 10 to 20 m above the grass, on the far side of ${BELL}, and she runs the other way.`, `Goats near ${BELL} join her. If you push her too hard, the slow ones fall behind and stop.`, 'Come too close and a goat gets such a fright that it goes stiff and falls over. It gets up again, but it costs patience.', 'Do not fly past the gate. From behind the pen, you would blow them out again.'],
  },
  {
    id: 'lumber', branch: 'lift', needs: ['survey'], craft: 'medium', title: 'Build the ridge helipad', brief: 'Land at the sawmill and take the Mule, because the lumber is too heavy for the Wren. Then sling it up to the ridge.', medal: SLING,
    done: 'The ridge helipad is built. You can land and restart there.',
    tips: ['There are two ways to hook a load up, and both are fine on every job with a ground crew.', 'From the air: bring the hook over the load and press the button. The crew connects it. You can also lay the hook on the ground near them, and they will fetch it.', 'By hand: land within 12 m of the load, get out, take the hook and carry it over yourself. From the sawmill pad the line just reaches the lumber.'],
    cargo: [{ kind: 'lumber', name: 'lumber', mass: 620, grade: 'sturdy', x: LUMBER.x, z: LUMBER.z }],
    drop: { x: RIDGE.x, z: RIDGE.z, r: 9 },
  },
  // On foot beside the sawmill, with cranes in place of a helicopter (yard.js). It teaches what the stone jaguar asks for.
  {
    id: 'rigyard', branch: 'lift', needs: ['lumber'], kind: 'yard', onFoot: true, title: 'Learn to rig a load', about: 'A rigging lesson: five loads in the yard beside the sawmill, a bonus one, and two cranes to lift them. Clip the straps on, have the crane lift it, and see at once how it hangs. Then lower it and change something. Try as often as you like.',
    tips: ['A crane does the lifting here, so you see at once what your straps do. Nothing breaks, and nobody counts how often you try.', 'The one rule of rigging: a load swings until its balance point hangs right below the ring that joins the straps.', 'Stand beside a strap place to clip a strap on or off, or to change its length. Step back from the load, and the button works the crane.', 'The first loads take one crane. The long ones take both: the red crane serves the place nearer the red end, the blue crane the other.'],
    medal: { silver: `every load hangs within ${BAR.silver}° of level`, gold: `every load hangs within ${BAR.gold}° of level` }, done: 'You can rig anything now. Somewhere in the jungle lies a stone jaguar that needs it.',
    cargo: YARD_LOADS.map(({ kind, name, mass }) => ({ kind, name, mass, yaw: Math.PI / 2, x: RIG_YARD.x + RIG_YARD.bays[kind][0], z: RIG_YARD.z + RIG_YARD.bays[kind][1] })),
  },
  {
    id: 'fuel', branch: 'lift', needs: ['lumber'], title: 'Stock the ridge with fuel', brief: 'Two loads of fuel drums are waiting back at base, one for the ridge and one for the lodge at the lake. They are heavy, so keep some speed in the climb.', about: 'One load up to the ridge, the other through the Narrows to the lake lodge. The river is the low way there. Needs the Mule or larger.', medal: SLING,
    done: 'The ridge and the lake lodge are now refuel stops. You can switch helicopters there too.',
    cargo: [{ kind: 'drums', name: 'fuel drums', mass: 760, grade: 'fragile', hardier: 1.1, ...beside(-12) }, { kind: 'drums', name: 'fuel drums', mass: 700, grade: 'fragile', hardier: 1.1, ...beside(2) }],
    spots: [{ name: 'the ridge', x: RIDGE.x + 15, z: RIDGE.z + 6, r: 6 }, { name: 'the lake lodge', x: LODGE.x + 26, z: LODGE.z + 6, r: 6 }], guided: true, crew: [...around(RIDGE, [23, 3], [21, 13]), ...around(LODGE, [36, 2], [34, 13])],
  },
  {
    id: 'fire', branch: 'fire', needs: ['fuel'], kind: 'fire', rig: 'bucket', title: 'Put out the forest fire', about: 'Fill a bucket in the river and drop it on the flames.', done: 'The fire is out.', tips: ['The bucket fills as far as it is under water: half under, half full. All the way under it takes about two seconds.', 'You do not have to stop. Drag it through the river at an even height, and keep your speed for the climb.', 'Stay at least 25 m above the flames, or your downwash fans them.'],
    medal: { silver: 'no more than one drop off target', gold: 'no drops off target, and no flames fanned by flying low' },
  },
  {
    id: 'frost', branch: 'fire', needs: ['fire'], kind: 'frost', title: 'Save the orchard from frost', about: 'Before sunrise, use the thermometer to find the layer of warm air above the trees, then push it down onto the blossom.',
    tips: ['Cold air lies on the orchard, and a layer of warm air floats somewhere above it. Your rotor can push it down.', 'First find it: climb slowly and watch the thermometer beside the helicopter. Stop where it turns green.', 'Then stay at that height and fly slowly from one blue tree to the next, until sunrise. If the green goes, the layer has moved up or down.'],
    done: 'There will be fruit this year.', medal: comfort(70, 90, 'blossom saved'),
  },
  { id: 'transport', branch: 'rescue', needs: ['rescue', 'canyon', 'medicine'], kind: 'tour', tour: 'patient', title: 'Rush a patient to the hospital', about: 'From the lake lodge to the hospital. Straight over the mountains is short and windy, the Narrows are calmer and longer. The patient worsens with time, and faster if the ride is rough.', done: 'The patient is in good hands.', medal: comfort(35, 60, 'patient') },
  { id: 'peaks', branch: 'passengers', needs: ['scenic', 'heliski'], kind: 'tour', tour: 'peaks', title: 'Fly the ridge and rim tour', about: 'A high tour. The wind is stronger up there.', done: 'What a view.', medal: comfort(60, 85) },
  { id: 'canyon', branch: 'passengers', needs: ['scenic', 'shuttle'], kind: 'tour', tour: 'canyon', title: 'Take campers up the canyon', about: 'Five campers up to the camp, and five tired ones home again. A full cabin and shifting wind, both ways. Needs the Mule or larger.', done: 'You can land at the canyon camp now.', medal: comfort(60, 85) },
  {
    id: 'harvest', branch: 'lift', needs: ['rooftop', 'fire'], title: 'Bring in the Christmas trees', brief: 'Sling the bundles to the truck, one after another. Ground crews hook and unhook on the move, so find a rhythm.', about: 'Eight light bundles on a short line, against the clock. The crew hooks up on the move.', medal: par(480, 300),
    crew: [...around(LOADING, [-10.5, 3], [-10, -5], [9, 6]), ...around(FARM, [-36, -4], [8, 2])], line: 9, hookPace: 7, cargo: BUNDLES, drop: LOADING, done: 'The truck is full.',
  },
  {
    id: 'saw', branch: 'lift', needs: ['rooftop', 'fire'], kind: 'saw', rig: 'saw', title: 'Trim the power line', about: 'A spinning saw on an 18 m pole, with blades along its lower half. Cut the orange branches on both sides, several on each tree, without touching a wire. Needs the Mule or larger.',
    medal: { silver: 'one wire cut at most', gold: 'no wire or healthy tree cut, crew never at risk' }, crew: [powerAt(-4, -25), powerAt(-9, -25)].map(p => [p.x, p.z]),
    done: 'The lines are clear for another year.',
  },
  {
    id: 'lineman', branch: 'lift', needs: ['saw'], kind: 'lineman', title: 'Repair a live power line', about: 'Hover beside a live wire while a lineman on your skids mends it in four places. Drift too far and the bond to the wire breaks. Any helicopter will do.',
    tips: ['Fly up beside the wire, so that the lineman on your right can reach it. Take your time: nothing counts yet.', 'When you are steady, press Ready. Only then does the lineman clip on and start to work.', 'Unclip before a gust carries you away. That costs nothing, but a torn clamp does.'],
    medal: { silver: 'no wire touched, bond broken once at most', gold: 'bond never broken, wire within the lineman’s reach 80% of the time' }, done: 'The lights never even flickered.',
  },
  {
    id: 'logging', branch: 'lift', needs: ['canopy'], logs: true, title: 'Fly logs off a steep slope', brief: 'Sling logs from the slope above the sawmill down to the trucks.', about: 'Six loads of heavy logs on a 30 m line, against the clock. Fuel is weight, so choose how much to carry and which logs to take first. Needs the Mule or larger.', medal: par(900, 600),
    crew: [...[[6, -8], [-10, 6], [-18, 24]].map(p => Object.values(onCut(...p))), ...around(LOG_YARD, [-11, 3], [3, -13])], cargo: TURNS, drop: LOG_YARD, done: 'The trucks are loaded, and the slope never needed a road.',
  },
  {
    id: 'power', branch: 'lift', needs: ['canyon'], craft: 'heavy', title: 'Power the canyon camp', brief: 'Sling the generator and its transformer up the canyon. Needs the Atlas or larger.', about: 'A 1,800 kg generator and a 1,500 kg transformer, both fragile, for a small ring deep in the canyon. Needs the Atlas or larger.', medal: SLING,
    done: 'The camp has power, so you can land and refuel there.',
    cargo: [{ kind: 'generator', name: 'generator', mass: 1800, grade: 'fragile', ...beside(-12) }, { kind: 'generator', name: 'transformer', mass: 1500, grade: 'fragile', ...beside(2) }],
    drop: { x: CAMP.x - 17, z: CAMP.z + 4, r: 6 }, guided: true, crew: around(CAMP, [-26, 0], [-25, 9]),
  },
  {
    id: 'rooftop', map: 'city', branch: 'city', needs: ['fuel'], title: 'Air units onto a high-rise', brief: 'Sling three air units from the loading dock to the tallest roof in town. The wind tumbles around the towers.', about: 'Three air units for the tallest roof in town. Needs the Mule or larger.', medal: SLING,
    done: 'The whole tower is cool again.', cargo: UNITS, drop: { x: HIGHRISE.x + 5, z: HIGHRISE.z + 6, r: 8 }, guided: true, crew: around(HIGHRISE, [-9, 2], [-8, 12]),
  },
  { id: 'shuttle', map: 'city', branch: 'city', needs: ['scenic', 'fuel'], kind: 'tour', tour: 'rig', title: 'Change the crew on the oil rig', about: 'Five workers out to the rig and the tired shift home. The landing deck is small, high and windy. Needs the Mule or larger.', done: 'Both shifts are where they should be.', medal: comfort(60, 85) },
  {
    id: 'pump', map: 'city', branch: 'city', needs: ['rooftop', 'shuttle'], craft: 'heavy', title: 'Keep the oil rig running', brief: 'Sling a new pump and its motor from the loading dock out to the rig. They need the Atlas or larger, and anything dropped at sea is gone.', about: 'A fragile 1,900 kg pump and its 1,650 kg motor, from the loading dock to the rig’s work deck, past the crane and the drilling tower. Needs the Atlas or larger.', medal: SLING,
    done: 'The rig is pumping again.', cargo: [{ kind: 'pump', name: 'pump', mass: 1900, grade: 'fragile', x: DOCK.x, z: DOCK.z + 4 }, { kind: 'pump', name: 'pump motor', mass: 1650, grade: 'fragile', x: DOCK.x, z: DOCK.z - 10 }], drop: RIG_DROP, guided: true, crew: around(RIG_DROP, [9, 4], [10, -5]),
  },
  { id: 'ship', map: 'city', branch: 'city', needs: ['rescue', 'shuttle'], kind: 'ship', title: 'Put a harbor pilot on a moving ship', about: 'Match speed with a freighter that will not stop, and set down on a deck that rises and falls so the pilot can step off.', done: 'The pilot has the ship.', medal: comfort(60, 85, 'pilot’s comfort') },
  { id: 'overboard', map: 'city', branch: 'city', needs: ['search', 'ship'], kind: 'overboard', rig: 'hoist', title: 'Find a sailor in the dark sea', about: 'A sailor went overboard at night. Find them with infrared and the searchlight, lift them out of the water, and land on the hospital roof. The water is cold, so time counts.', done: 'Warm blankets and hot tea. The sailor will be fine.', medal: comfort(45, 65, 'body warmth') },
  {
    id: 'icebase', map: 'arctic', branch: 'arctic', needs: ['rooftop', 'ice'], title: 'Stock the ice station', brief: 'Sling food and fuel from the village to the station, far out on the sea ice. Anything dropped in open water is gone.', about: 'Two loads across the pack ice, where nothing slows the wind. Needs the Mule or larger.', medal: SLING,
    done: 'The station can sit out the winter.', drop: STATION_DROP, guided: true, crew: around(STATION_DROP, [10, 3], [9, -5]),
    cargo: [{ kind: 'crate', name: 'food crate', mass: 420, x: VILLAGE.x + 26, z: VILLAGE.z - 14 }, { kind: 'drums', name: 'fuel drums', mass: 700, grade: 'fragile', x: VILLAGE.x + 26, z: VILLAGE.z - 4 }],
  },
  {
    id: 'towers', map: 'arctic', branch: 'arctic', needs: ['icebase', 'heliski'], craft: 'heavy', title: 'Build a ski lift', brief: 'Fly three lift towers up the mountain with the Atlas and stand each one on its footing. The crew talks you in.', about: 'Three tall towers, the last one 1,900 kg, each held still on a small footing until the crew has bolted it down. Needs the Atlas or larger.',
    medal: { silver: 'no tower dropped or knocked, all at 90% or better', gold: 'not a scratch, every tower within a meter of its mark' },
    done: 'The towers stand. Now the lift needs its rope.', cargo: TOWERS, spots: FOOTINGS, bolted: true, guided: true, crew: FOOTINGS.flatMap(f => around(f, [5, 2], [-5, -2])),
  },
  { id: 'heliski', map: 'arctic', branch: 'arctic', needs: ['shuttle', 'herd'], kind: 'ski', title: 'Drop skiers on the ridge', about: 'Too steep to land: touch the slope with the skid tips and hold it while five people step out. Then land in deep snow to pick them up. Needs the Mule or larger.', done: 'Best run of the season.', medal: comfort(60, 85) },
  {
    id: 'blast', map: 'arctic', branch: 'arctic', needs: ['fire', 'icebase'], kind: 'blast', title: 'Set off the avalanches', about: 'Drop charges on four loaded slopes above the road, and be well clear before each one goes off.', done: 'The road is safe to open.',
    medal: { silver: 'no more than one charge wasted', gold: 'no charge wasted, and never too close to a blast' },
  },
  { id: 'beacon', map: 'arctic', branch: 'arctic', needs: ['ship'], kind: 'beacon', rig: 'hoist', title: 'Find a skier under the snow', about: 'Follow a beacon over an avalanche, flag the spot for the diggers, then lift the skier out. Time counts.', done: 'The skier will be fine.', medal: comfort(45, 65, 'skier’s condition') },
  {
    id: 'tapir', map: 'jungle', branch: 'jungle', needs: ['scan'], kind: 'tapir', rig: 'hook', title: 'Fly a sleeping tapir home', about: 'A tapir keeps raiding the school’s garden. Carry it to the hills in a net before it wakes up. It is light enough for the Wren, but swinging and bumps wake it.', done: 'It yawns, stands up and walks off into the trees.', medal: comfort(45, 70, 'tapir asleep'),
    cargo: [{ kind: 'tapir', name: 'tapir', mass: 190, x: VILLAGES.school.x, z: VILLAGES.school.z }], crew: around(VILLAGES.hills, [11, 2], [-10, 6]),
  },
  {
    id: 'canopy', map: 'jungle', branch: 'jungle', needs: ['scan', 'rooftop'], title: 'Supplies through the canopy', brief: 'Researchers are digging at a temple under the trees. Sling their supplies over on a 45 m line.', about: 'Three loads on a 45 m line, down through a hole in the treetops. The line swings slowly, so every correction takes time.', medal: SLING,
    line: 45, guided: true, crew: around(DIG, [5, 3], [-4, 4.5]), drop: DIG, done: 'The dig can go on until the rains end.',
    cargo: [{ kind: 'crate', name: 'food crate', mass: 260, ...inYard(22, 2) }, { kind: 'tent', name: 'tent bundle', mass: 200, grade: 'sturdy', ...inYard(30, 2) }, { kind: 'crate', name: 'instrument crate', mass: 230, grade: 'fragile', ...inYard(26, 10) }],
  },
  {
    id: 'jaguar', map: 'jungle', branch: 'jungle', needs: ['canopy', 'rigyard'], kind: 'rigging', rig: 'hook', title: 'Rig the stone jaguar yourself', brief: 'A stone jaguar lies in a clearing in the forest, and nobody is there to hook it on. Land beside it.',
    about: 'A stone jaguar lies in an empty clearing. Land beside it, get out, clip four straps to it and bring the line over. Where the straps go and how long they are decides how it hangs. Needs the Mule or larger.',
    tips: ['The stone hangs with its balance point right below the ring that joins the straps. A chalk cross on its side marks that point.', 'It is close behind the heavy head. So the straps in front of the cross have to be shorter than the ones behind it.', 'It is the engine from the rigging yard again, only in stone and without a crane. With three straps on, the screen shows how it would hang.'],
    medal: { silver: 'hangs within 12° of level, jaguar at 90% or better', gold: 'hangs within 5° of level, and not a scratch' }, done: 'The jaguar stands at the trading post, and the whole river comes to see it.',
    cargo: [{ kind: 'idol', name: 'stone jaguar', mass: 620, tall: 1.5, area: 2, again: 'The researchers will glue it together where you found it.', ...IDOL }], drop: PLINTH,
  },
  { id: 'medicine', map: 'jungle', branch: 'jungle', needs: ['canyon'], kind: 'medicine', title: 'Medicine on ice', about: 'Two boxes for two villages, and the ice is melting. High air is cooler, low is shorter. Land in small clearings, softly.', done: 'Both villages have what they need.', medal: comfort(35, 60, 'ice left') },
  {
    id: 'relief', map: 'jungle', branch: 'jungle', needs: ['canopy'], storm: true, title: 'Storm relief', brief: 'The storm has cut off three villages. Bring each one a net of food.', about: 'Three villages in one long rainstorm, against the clock. Go around the darkest rain if you can.', medal: par(720, 510),
    guided: true, spots: Object.values(VILLAGES), crew: Object.values(VILLAGES).flatMap(v => around(v, [11, 2], [-10, 6])), done: 'Nobody goes hungry tonight.',
    cargo: [[22, 2], [30, 2], [26, 10]].map(([x, z]) => ({ kind: 'net', name: 'food net', mass: 380, grade: 'sturdy', ...inYard(x, z) })),
  },
  { id: 'flood', map: 'jungle', branch: 'jungle', needs: ['relief', 'medicine'], craft: 'heavy', storm: true, kind: 'flood', title: 'Bring a village out of the flood', about: 'The river takes the fishing village, and 33 people wait on ground that shrinks by the minute. Three trips up to the hill farm, heavy, in hot air and rain. Needs the Atlas or larger.', done: 'Everyone is up on the hill, down to the last chicken.', medal: comfort(20, 45, 'dry ground left') },
  {
    id: 'bridge', map: 'jungle', branch: 'jungle', needs: ['canopy', 'towers'], kind: 'pour', rig: 'hook', title: 'Pour a bridge', about: 'Carry concrete to three piers across a gorge, and pour while you hover. The skip gets lighter as it empties, so you want to climb.',
    medal: { silver: 'under 200 kg spilled', gold: 'under 50 kg spilled, and the skip never damaged' }, done: 'The bridge can carry its first truck.', cargo: [{ kind: 'skip', name: 'concrete skip', mass: 510, tall: 1.7, grade: 'sturdy', x: CHUTE.x, z: CHUTE.z }],
  },
  // Only the Bison can do these (heavyjobs.js).
  {
    id: 'homes', map: 'jungle', branch: 'jungle', needs: ['flood', 'bridge'], craft: 'tandem', kind: 'homes', rig: 'hook', title: 'Rebuild after the flood', brief: 'The flood took the bridge and the houses. New ones are ready at the bridge site: one bridge section and two houses, in any order.', about: 'A 19 m bridge section over the creek, and two whole houses for higher ground. They are too long for one hook, so they hang on two and point where your nose points. Turn them to fit. Only the Bison can carry them.',
    medal: { silver: 'loads at 90% or better', gold: 'not a scratch, each within 1.5 m of its mark' }, done: 'The village has a bridge and dry homes again.', spots: [CROSSING, ...PLOTS],
    crew: [...around(CROSSING, [-13, 1], [-14, -1], [13, 1]), ...PLOTS.flatMap(p => around(p, [9, 5], [-8, 7]))],
    cargo: [
      { kind: 'span', name: 'bridge section', mass: 3600, grade: 'sturdy', long: 19, tall: 2, area: 5, x: YARD.x + 2, z: YARD.z - 33, yaw: Math.PI / 2 },
      { kind: 'house', name: 'blue house', mass: 4000, grade: 'sturdy', long: 9, tall: 5.4, area: 9, x: YARD.x - 17, z: YARD.z + 27, yaw: 0 },
      { kind: 'house', name: 'yellow house', mass: 4400, grade: 'sturdy', long: 9, tall: 5.4, area: 9, x: YARD.x + 13, z: YARD.z + 29, yaw: 0 },
    ],
  },
  { id: 'refuge', map: 'arctic', branch: 'arctic', needs: ['towers', 'transport'], craft: 'tandem', kind: 'ramp', title: 'Empty the mountain refuge', about: 'Twelve hikers and their snowcat wait on a ledge too narrow to land on. Rest only the back wheels on it, nose out over the drop, and hold still while they come up the ramp. Only the Bison has one.', done: 'Hot soup in the village for everyone.', medal: comfort(60, 85, 'calm') },
  {
    id: 'recover', map: 'city', branch: 'city', needs: ['pump', 'overboard'], craft: 'tandem', kind: 'recover', rig: 'hook', title: 'Bring home two lost aircraft', brief: 'A mail plane floats off the coast, half sunk, and a helicopter lies broken on the lighthouse rock. Bring both to the stands south of the heliport.', about: 'A mail plane full of seawater, and a wrecked helicopter close beside the lighthouse. Pull the plane up slowly so the water runs out, then fly slowly, because its wings still want to fly. Needs the two hooks of the Bison.',
    medal: { silver: 'both at 90% or better', gold: 'not a scratch, each within 1.5 m of its mark' }, done: 'Both will fly again.', spots: STANDS, crew: STANDS.flatMap(p => around(p, [9, 6], [-9, 5])),
    cargo: [
      { kind: 'plane', name: 'mail plane', mass: 2900, grade: 'normal', long: 11, tall: 3.3, area: 5, floats: true, ...DITCHED },
      { kind: 'wreck', name: 'broken helicopter', mass: 1700, grade: 'normal', long: 7, tall: 2.6, area: 4, ...WRECK },
    ],
  },
  { id: 'wildfire', branch: 'fire', needs: ['fire', 'refuge'], craft: 'tandem', kind: 'wildfire', rig: 'bucket', title: 'Stop the wildfire', about: 'A fire 180 m long, spreading at both ends. A small load turns to steam before it reaches the ground. Fill three tons in the river, then pour it in a line while you fly along the flames. Only the Bison can carry that much.', done: 'The valley is safe.', medal: comfort(60, 75, 'forest left') },
  // What the big ones leave for the Wren (followups.js).
  { id: 'hotspots', branch: 'fire', needs: ['wildfire'], kind: 'mopup', title: 'Hunt the last hot spots', about: 'The wildfire is out, but embers glow under the ash. Find four with infrared and land two firefighters a short walk from each one. Land too close, and your downwash wakes the fire up again.', done: 'The hillside is cold. Now it can grow back.', medal: comfort(60, 85, 'hillside cold') },
  {
    id: 'haulrope', map: 'arctic', branch: 'arctic', needs: ['towers'], kind: 'haul', rig: 'hook', title: 'String the ski lift rope', brief: 'The towers stand, but the lift has no cable. Pick up the end of the light rope at the bottom station.', about: 'Pull a light rope up the mountain and hold it over a small wheel on each tower until the lineman has it. The heavy cable is pulled in behind it later. The rope sags and drags at your hook.', medal: comfort(65, 88, 'rope clean'),
    done: 'The cable is in, and the first chairs are going up.', cargo: [{ kind: 'ropeend', name: 'rope end', mass: 70, tall: 0.7, area: 0.4, grade: 'sturdy', ...ROPE_START }],
  },
  { id: 'doctor', map: 'jungle', branch: 'jungle', needs: ['homes'], kind: 'housecall', title: 'A doctor for the new houses', about: 'A baby was born in the houses you brought. Land the doctor in the narrow yard between them, wait with the power off, and take the family to the clinic. Noise and dawdling wake the baby.', done: 'Mother and baby are doing fine. They named her Wren.', medal: comfort(55, 75, 'baby calm') },
  // More work in the valley (valleyjobs.js).
  { id: 'inspect', branch: 'lift', needs: ['search', 'scan'], kind: 'inspect', title: 'Check the power line for hot joints', about: 'Bad joints in a wire glow in infrared long before they break. Fly along two lines at an even distance and keep the wires in the middle of the view. Four joints hide in the one near base and three in the one at the lake.', done: 'Seven joints to mend, and nobody lost their light.', medal: comfort(60, 80, 'clear picture') },
  { id: 'evacuate', branch: 'fire', needs: ['fire', 'canyon'], kind: 'evacuate', rig: 'bucket', title: 'Get the campers out of the fire', about: 'A fire crawls up the canyon, and 14 campers are stuck at its dead end. Fly water in, land behind the flames, and fly campers out to the bus by the river. Each load of water buys time.', done: 'Everyone is on the bus, and the tents are still standing.', medal: comfort(40, 65, 'distance left') },
  {
    id: 'firetank', branch: 'fire', needs: ['evacuate', 'relief'], kind: 'firetank', rig: 'hook', title: 'Bring water up to a fire', about: 'A fire below the summit, far above the river. Sling an open water tank up to the ridge, change to the bucket there, and dip into the tank instead. The opening is small, so hover well.', medal: comfort(50, 70, 'forest left'),
    done: 'The fire never reached the summit.', cargo: [{ kind: 'dip', name: 'water tank', mass: 240, tall: 1.6, area: 4.5, grade: 'sturdy', ...beside(-12) }], drop: TANK_SPOT, crew: around(TANK_SPOT, [-7, -2], [7, -3]),
  },
  {
    id: 'seeding', branch: 'fire', needs: ['hotspots'], kind: 'seeding', rig: 'hook', title: 'Seed the burnt hillside', about: 'Spread grass seed over the ash before the rain washes the soil away. Too slow and it lands in heaps, too fast and it lands thin, and the wind carries it off. The truck has 960 kg, enough if little is wasted.', medal: comfort(65, 85, 'hillside seeded'),
    done: 'Green shoots by spring.', cargo: [{ kind: 'spreader', name: 'seed spreader', mass: 90, tall: 1.7, area: 1.5, grade: 'sturdy', x: SEEDS.x, z: SEEDS.z }], crew: around(SEEDS, [-10, -4], [-9, 6]),
  },
  // Trucks on the valley road (truckjobs.js).
  {
    id: 'flatbed', branch: 'fire', needs: ['frost'], kind: 'flatbed', title: 'Land on a flatbed truck', about: `${called('grower')} sprays the orchard from the air, with a truck as landing pad and filling station. Land on its bed, take on a load, spray the rows, and come back. For the last landing the truck does not stop.`,
    done: 'The orchard is safe from bugs, and the truck stands ready beside the road.', medal: comfort(60, 80, 'landings'),
    tips: ['The bed is only a little wider than your skids. Come down with your skids along it, one on each side of the yellow line.', 'Each landing is graded: near the middle line, soft, and not over the edge.', 'Spray the rows from north to south and back. West of the trees a hill is in the way.', 'For the moving truck, first fly beside or behind it at the same speed. Only then move over it and come down.'],
  },
  {
    id: 'loading', branch: 'lift', needs: ['harvest'], craft: 'medium', kind: 'loading', rig: 'hook', guided: true, title: 'Load two trucks across the river', about: 'The old bridge is gone. Set three loads on a flatbed, then three bundles of logs between the stakes of a logging truck. The ground crew turns each load with tag lines while you hold it still. A load that lies badly slides off.', medal: comfort(70, 88, 'loading'),
    done: 'Both trucks are on the road, and nothing rattles.',
    cargo: [...[['roofing', 'roof panels', 520, 262], ['aircon', 'heat pump', 430, 271], ['roofing', 'floor boards', 560, 280]].map(([kind, name, mass, z], i) => ({ kind, name, mass, x: 99, z, yaw: 1.2 - i * 0.5 })), ...[[540, 312], [600, 320], [480, 328]].map(([mass, z]) => ({ kind: 'bundle', name: 'bundle of logs', mass, tall: 1.05, grade: 'sturdy', x: 97, z, yaw: 1.5 }))],
    spots: [PARKED.flat, PARKED.flat, PARKED.flat, PARKED.logs, PARKED.logs, PARKED.logs].map(({ x, z }) => ({ x, z, r: 6, name: 'the trucks' })), crew: [PARKED.flat, PARKED.logs].flatMap(p => around(p, [4.6, -3], [5, 3])),
    tips: ['Bring each load over its truck, low and slow. When it hangs still, the crew takes the tag lines and turns it lengthwise.', 'Then set it down on its mark and press Release. The nearer to the mark, the better.', 'The logs go between steel stakes. Come from above, not from the side.'],
  },
  // Two kinds of work in one job (joinedjobs.js).
  { id: 'bends', map: 'city', branch: 'city', needs: ['shuttle', 'transport'], kind: 'bends', title: 'Fly a diver low', about: 'A diver on the oil rig has the bends: bubbles in the blood that grow as the air gets thinner. Fly them to a pressure chamber in town, low over the waves and then between the buildings. Every meter above 20 m makes it worse.', done: 'Six hours in the chamber, and the diver walks out.', medal: comfort(65, 82, 'diver’s condition') },
  // Coast guard rescues at sea (coastguard.js). `floats`: the Mule comes with floats. `onWater`: nothing else will do.
  // `swell` is the height of the waves in m, and where they come from, as a heading in rad.
  { id: 'capsized', map: 'city', branch: 'city', needs: ['rescue', 'shuttle'], craft: 'medium', floats: true, onWater: true, swell: { high: 0.5, from: -Math.PI / 2 }, kind: 'capsized', title: 'Pick up a capsized crew', about: 'A sailboat has turned over on a calm sea, and three people are in the water. Your Mule wears floats: land beside them and taxi over slowly, so they can climb on.', done: 'Three blankets, three hot drinks. The boat can wait.', medal: comfort(60, 75, 'warmth') },
  { id: 'roughsea', map: 'city', branch: 'city', needs: ['capsized', 'ship'], craft: 'medium', swell: { high: 2.4, from: -Math.PI / 2 }, kind: 'roughsea', rig: 'hoist', title: 'Winch a crew out of rough seas', about: 'Another yacht, another day, and waves of over two meters. Floats would tip over in this. Hover above three swimmers and winch them up one at a time, fast but without spinning them.', done: 'Everybody is safe, and nobody wants to sail again this week.', medal: comfort(55, 70, 'warmth'), tips: ['Stop in a hover 15 to 20 m above a swimmer and lower the basket beside them. Any lower, and your downwash pushes them away.', 'Then fly into the wind at about 30 km/h while you raise the basket. Downwind it spins.', 'Everyone still in the water loses warmth, so do not wait for the perfect hover.'] },
  { id: 'liferaft', map: 'city', branch: 'city', needs: ['capsized', 'search'], craft: 'medium', floats: true, onWater: true, swell: { high: 1.3, from: -Math.PI / 2 - 0.5 }, kind: 'liferaft', title: 'Find a life raft in the night', about: 'A yacht has sunk in the dark, and four people drift in a raft. Search with the floodlight, ask them for a flare when you need one, then land in the swell beside them. Never lie broadside to the waves.', done: 'All four are home before sunrise.', medal: comfort(50, 65, 'warmth') },
  { id: 'saltspray', map: 'city', branch: 'city', needs: ['capsized', 'canyon'], craft: 'medium', floats: true, onWater: true, swell: { high: 0.4, from: -Math.PI / 2 }, kind: 'saltspray', title: 'Fly home too weak to hover', about: 'Six fishermen in one raft, and an engine full of salt spray. With everyone aboard you cannot hover, so take off along the water and land by sliding onto it, nose up and power on.', done: 'The engine gets a bath, and the crew gets breakfast.', medal: comfort(60, 75, 'crew') },
  { id: 'gullies', map: 'arctic', branch: 'arctic', needs: ['blast', 'beacon'], kind: 'gullies', rig: 'hoist', title: 'Clear the snow, then save the skier', about: 'A skier with a broken leg sits between two gullies, and loaded snow hangs above both. Set off both slopes with charges, wait for the snow to settle, and only then go down and lift the skier out.', done: 'The patrol skis home, and the skier flies.', medal: comfort(50, 70, 'skier’s condition'), drop: { x: RIB.x, z: RIB.z, r: 5 } },
  {
    id: 'satellite', map: 'arctic', branch: 'arctic', needs: ['ice', 'pump'], craft: 'heavy', relay: true, kind: 'satellite', rig: 'hook', title: 'Bring back a fallen satellite', about: 'A 1,700 kg satellite came down on thin ice. First find it in the Wren and rest lightly beside it while an engineer ties the straps. Then change to the Atlas at the ice station, and lift it on a long line, high enough that your downwash does not break the ice.', medal: comfort(60, 85, 'ice and satellite'),
    line: 32, done: 'It still has a week of pictures on board.', cargo: [{ kind: 'satellite', name: 'satellite', mass: 1700, tall: 2.2, area: 2, alone: true, ...FALLEN[0] }],
  },
  // Flight school (school.js): always open, flown in a borrowed Mule, in this order.
  lesson('liftoff', 'Lift off to a hover', 'Rise gently to 5 m and hold it for 5 seconds.', 'within 2 m of the start, nose within 8°, climbing under 1.5 m/s', 'Small, early corrections beat big, late ones.'),
  lesson('spots', 'Hover over three spots', 'Slide sideways between three rings and hold 6 seconds over each, with the nose still.', 'under 1.5 m off center, height within 1 m, nose within 6°', 'Look far ahead, not straight down, and drift shows sooner.'),
  lesson('takeoff', 'Two ways to take off', 'With a full cabin, first go straight up, then use speed for extra lift.', 'no over-torque straight up, then 87% torque or less with speed', 'Speed gives you lift for free. Use it whenever you are heavy and have room.'),
  lesson('level', 'Fly level and turn', 'Fly straight at 90 km/h, make a half turn, and fly straight back.', 'height within 5 m, speed within 9 km/h, side slip under 5 km/h, on average', 'Bank and nose together make a clean turn.'),
  lesson('landing', 'Land from a hover', 'Stop in a hover above the pad for 3 seconds, then set it down.', 'a full hover, touchdown under 0.8 m/s with no slide, within 2 m of the middle', 'If it looks wrong near the ground, go back to the hover.'),
  lesson('quick', 'Stop quickly and land', 'Come in low at over 100 km/h, stop, and get down fast.', 'down within 28 seconds, touchdown under 0.8 m/s, within 2 m of the middle', 'Nose up, collective down. Then the reverse, early.'),
  lesson('tactical', 'Spiral down to the pad', 'From 250 m, get on the ground quickly without leaving the area. Real crews do this to stay out of danger.', 'down within 65 seconds, never over 220 m away, no vortex ring, touchdown under 0.8 m/s', 'Speed is what keeps a fast descent safe.'),
  lesson('calm', 'Calm a swinging load', 'A 500 kg weight is swinging below you. Get it under 5° for 4 seconds.', 'calm within 16 seconds', 'Move over the load as it reaches the end of its swing.', { rig: 'hook' }),
  lesson('ring', 'Escape a vortex ring', 'You start already sinking in your own downwash. Get out with height to spare.', 'out within 25 m of height', 'Sideways with power is the quickest way out. Not getting in is better.'),
  lesson('glide', 'Land without an engine', 'The engine has failed at 120 m. Glide down, flare and cushion the landing.', 'touchdown under 2.5 m/s, sliding under 15 km/h', 'The turning rotor is all the energy you have. Save it for the last few meters.'),
];
for (const j of JOBS) j.map ??= 'valley';
export const jobIndex = id => { const i = JOBS.findIndex(j => j.id === id); return i < 0 ? JOBS.length : i; };
export const jobOf = id => JOBS.find(j => j.id === id);

/** Open to fly: everything it builds on is finished. What was finished once, or was open before the maps were linked, stays open. A saw that cuts into the power line opens its repair. */
// A job with `found` is one that nobody calls about: it opens when the player has noticed who needs it (calls.js).
export const isOpen = (g, j) => g.openAll || g.did(j.id) || g.kept.jobs.includes(j.id) || (j.id === 'lineman' && !!g.fault) || j.needs.every(n => g.did(n)) && (!j.craft || g.owns(j.craft)) && (!j.found || g.calls.seen.includes(j.id));
/** How many more jobs, on any map, until this helicopter arrives. */
export const jobsUntil = (g, craft) => (g.owns(craft) ? 0 : Math.max(1, AIRCRAFT[craft].after - g.flownJobs));
const more = n => `${n} more ${n > 1 ? 'jobs' : 'job'}`;
/** The same in words. */
export const craftWait = (g, craft) => `after ${more(jobsUntil(g, craft))} on any map`;
export const placeName = id => `the ${MAPS[id].name.toLowerCase()}`;
const quoted = (id, from) => `“${jobOf(id).title}”${jobOf(id).map === from ? '' : ` in ${placeName(jobOf(id).map)}`}`;
const listed = (all, word) => (all.length < 2 ? all.join('') : `${all.slice(0, -1).join(', ')} ${word} ${all.at(-1)}`);
/** What still has to be finished before a job opens, as ids. */
export const missing = (g, j) => j.needs.filter(n => !g.did(n));
/** Why a job is still locked, in words. */
export function lockedBy(g, j) {
  if (j.found && !missing(g, j).length) return 'Nobody will call about this one. Fly about in the valley and keep your eyes open.';
  const jobs = missing(g, j), craft = j.craft && !g.owns(j.craft) ? AIRCRAFT[j.craft].name : '';
  return [jobs.length && `First finish ${listed(jobs.map(n => quoted(n, j.map)), 'and')}.`, craft && `This needs the ${craft}, which arrives ${craftWait(g, j.craft)}.`].filter(Boolean).join(' ');
}
/** Everything that finishing this job helps to open: jobs on any map, and a helicopter if this is the last job it takes. */
export function leadsTo(g, j) {
  const craft = g.did(j.id) ? null : Object.keys(AIRCRAFT).find(id => jobsUntil(g, id) === 1) ?? null;
  const jobs = JOBS.filter(o => !isOpen(g, o) && !o.found && (missing(g, o).includes(j.id) ? !o.craft || o.craft === craft || g.owns(o.craft) : o !== j && craft && o.craft === craft && !missing(g, o).length));
  return { jobs, craft: AIRCRAFT[craft] ?? null };
}
/** The same in words, or nothing when it opens nothing new. */
export function leadsText(g, j) {
  const { jobs, craft } = leadsTo(g, j), all = [...(craft ? [`the ${craft.name}`] : []), ...jobs.map(o => quoted(o.id, j.map))];
  return all.length ? `Leads to ${listed(all, 'and')}.` : '';
}
export const flying = j => j.kind !== 'lesson';
/** Unfinished jobs that can be started now, on every map. Lessons are always there, so they do not count. */
export const allOpen = g => JOBS.filter(j => flying(j) && !g.did(j.id) && isOpen(g, j));
export const openJobs = g => allOpen(g).filter(j => j.map === g.map);
export const jobsOn = id => JOBS.filter(j => j.map === id && flying(j));
/** A map can be flown to once one of its jobs can. */
export const mapOpen = (g, id) => id === 'valley' || jobsOn(id).some(j => isOpen(g, j));
/** A job and every unfinished job before it. */
const wayTo = (g, id, all = new Set()) => { if (!g.did(id) && !all.has(id)) { all.add(id); jobOf(id).needs.forEach(n => wayTo(g, n, all)); } return all; };
/** What opens a map, in words: the jobs elsewhere that its first jobs wait for, by the shortest way. */
export function mapLockedBy(g, id) {
  const ways = jobsOn(id).filter(j => !j.craft && j.needs.every(n => jobOf(n).map !== id)).map(j => ({ jobs: missing(g, j), long: wayTo(g, j.id).size })), least = Math.min(...ways.map(w => w.long));
  const jobs = [...new Set(ways.filter(w => w.long === least).flatMap(w => w.jobs))], from = new Set(jobs.map(n => jobOf(n).map));
  return `Finish ${listed(jobs.map(n => (from.size > 1 ? quoted(n, id) : `“${jobOf(n).title}”`)), 'or')}${from.size > 1 ? '' : ` in ${placeName([...from][0])}`}.`;
}

export const MEDALS = ['', 'Bronze', 'Silver', 'Gold'];
/** What is remembered about one attempt at a job. */
export const newRun = () => ({ time: 0, crashes: 0, worst: 100, inside: true, missed: 0, fanned: 0, hurt: 0, wires: 0, close: 0, healthy: 0, risk: 0, bonds: 0, tilt: 0, calm: false, work: 0, spilt: 0, by: [] });
/** 1 bronze, 2 silver, 3 gold. Finishing is always worth bronze. */
function targets(j, run, care) {
  let silver, gold;
  if (j.medal.par) { silver = run.work <= j.medal.par[0]; gold = run.work <= j.medal.par[1]; }
  else if (j.kind === 'rigging') { silver = run.worst >= 90 && run.tilt <= LEVEL.silver; gold = run.worst >= 99.5 && run.tilt <= LEVEL.gold; }
  else if (j.kind === 'yard') { silver = run.tilt <= BAR.silver; gold = run.tilt <= BAR.gold; }
  else if (j.kind === 'pour') { silver = run.spilt < 200; gold = run.spilt < 50 && run.worst >= 99.5; }
  else if (j.cargo && !j.medal.care) { silver = run.worst >= 90; gold = run.worst >= 99.5 && run.inside; }
  else if (j.kind === 'saw') { silver = run.wires <= 1; gold = !run.wires && !run.healthy && !run.risk; }
  else if (j.kind === 'lineman') { silver = !run.wires && run.bonds <= 1; gold = !run.bonds && care >= 80; }
  else if (j.kind === 'fire') { silver = run.missed <= 1; gold = !run.missed && run.fanned < 1; }
  else if (j.kind === 'blast') { silver = run.missed <= 1; gold = !run.missed && !run.close; }
  else { silver = care >= j.medal.care[0]; gold = care >= j.medal.care[1]; }
  if (run.hurt) silver = false;
  return { silver, gold: silver && gold && (j.kind === 'lesson' || j.onFoot || (!run.crashes && !run.calm)) };
}
export function judge(j, run, care) { const t = targets(j, run, care); return t.gold ? 3 : t.silver ? 2 : 1; }

const clock = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
/** What each medal on this job takes, in words, best first. */
export const medalRows = j => [[3, j.kind === 'lesson' || j.onFoot ? j.medal.gold : `${j.medal.gold}, wind on, no crash`], [2, j.medal.silver + (j.crew ? ', nobody hurt' : '')], [1, j.kind === 'lesson' ? 'finish the lesson' : 'finish the job']];
/** How the current attempt stands: the medal it would earn right now, and why. Null when there is no job. */
export function standing(g) {
  const j = g.current, run = g.run;
  if (!j || j.kind === 'practice') return null;
  const care = g.care ?? 100, t = targets(j, run, care), medal = t.gold ? 3 : t.silver ? 2 : 1;
  const now = j.medal.par ? (run.work ? clock(run.work) : '') : j.kind === 'rigging' ? `${run.tilt < 1 ? '' : `hung ${Math.round(run.tilt)}° off level, `}jaguar ${Math.floor(run.worst)}%` : j.kind === 'yard' ? (run.tilt < 1 ? '' : `worst ${Math.round(run.tilt)}° off level`) : j.kind === 'pour' ? `${Math.round(run.spilt)} kg spilled` : j.cargo && !j.medal.care ? `load ${Math.floor(run.worst)}%` : j.kind === 'fire' ? `${run.missed} missed` : j.kind === 'blast' ? `${run.missed} wasted${run.close ? `, ${run.close} too close` : ''}` : j.kind === 'saw' ? [run.wires && `${run.wires} ${run.wires > 1 ? 'wires' : 'wire'} cut`, run.healthy && `${run.healthy} healthy ${run.healthy > 1 ? 'trees' : 'tree'} cut`].filter(Boolean).join(', ') : j.kind === 'lineman' && (run.bonds || run.wires) ? (run.wires ? 'wire touched' : `bond broken ${run.bonds > 1 ? `${run.bonds} times` : 'once'}`) : g.care === null ? '' : j.kind === 'lesson' ? `score ${Math.floor(care)}` : `${Math.floor(care)}%`;
  const out = j.kind === 'lesson' || j.onFoot ? '' : run.hurt ? 'bronze at best after someone was hurt' : run.crashes ? 'no gold after a crash' : run.calm ? 'no gold with the wind off' : '';
  return { medal, now, out, rows: medalRows(j).map(([m, text]) => ({ medal: m, text, met: m <= medal })) };
}

const OLD_ORDER = ['survey', 'lumber', 'fuel', 'fire', 'rescue', 'scenic', 'canyon', 'power'];
// What each job needed before v0.26, when the maps were not linked yet.
const OLD_NEEDS = { survey: [], lumber: ['survey'], fuel: ['lumber'], fire: ['fuel'], frost: ['fire'], rescue: ['fuel'], search: ['rescue'], transport: ['rescue', 'canyon'], scenic: ['fuel'], peaks: ['scenic'], canyon: ['scenic'], harvest: ['fuel'], saw: ['harvest'] };
/** What an older save had already opened in the valley, and the helicopters it had earned. */
function keep(s) {
  const done = s.done ?? [], atlas = done.filter(id => jobOf(id) && !['survey', 'lumber', 'fuel'].includes(id) && flying(jobOf(id))).length >= 3;
  const jobs = Object.keys(OLD_NEEDS).filter(id => OLD_NEEDS[id].every(n => done.includes(n)));
  if (atlas && done.includes('fuel')) jobs.push('power');
  if (jobOf(s.job) && !jobs.includes(s.job)) jobs.push(s.job); // the job it was in the middle of
  return { jobs, craft: atlas ? ['heavy'] : [] };
}
// What each job needed from v0.26 to v0.28, when the first job brought the Mule and the ice station the Atlas.
const NEEDS_28 = { survey: [], lumber: ['survey'], fuel: ['lumber'], fire: ['fuel'], frost: ['fire'], rescue: ['fuel'], search: ['rescue'], transport: ['rescue', 'canyon', 'medicine'], scenic: ['fuel'], peaks: ['scenic', 'heliski'], canyon: ['scenic', 'shuttle'], harvest: ['fuel'], saw: ['harvest', 'rooftop'], lineman: ['saw'], logging: ['canopy'], power: ['fuel', 'heavy'], rooftop: ['harvest'], chase: ['search'], shuttle: ['scenic'], pump: ['rooftop', 'heavy'], ship: ['rescue', 'shuttle'], icebase: ['rooftop'], towers: ['icebase'], heliski: ['shuttle'], blast: ['fire', 'icebase'], beacon: ['ship'], canopy: ['saw'], medicine: ['canyon'], relief: ['canopy'], bridge: ['canopy', 'towers'] };
/** Everything a v0.28 save had open stays open, and its helicopters stay. */
function keep28(s) {
  const done = s.done ?? [], craft = new Set(s.kept.craft), jobs = new Set(s.kept.jobs);
  if (done.includes('survey')) craft.add('medium');
  if (done.includes('icebase')) craft.add('heavy');
  for (const [id, needs] of Object.entries(NEEDS_28)) if (needs.every(n => (n === 'heavy' ? craft.has(n) : done.includes(n)))) jobs.add(id);
  return { jobs: [...jobs], craft: [...craft] };
}
/** Brings older saves up to date, or returns null for one that cannot be read. */
export function upgrade(s) {
  if (s.v === 1) {
    const fresh = s.job === 0 && !s.cargo?.some(c => c.delivered);
    s = fresh ? { ...s, v: 2, job: 0, cargo: [], rig: 'hook' } : { ...s, v: 2, job: s.job + 1, craft: 'medium' };
  }
  if (s.v === 2) {
    // One line of jobs with stars became branches with medals.
    const done = OLD_ORDER.slice(0, s.job), stars = s.stars ?? {}, medals = Object.fromEntries(done.map(id => [id, 1]));
    for (const [tour, id] of [['river', 'scenic'], ['canyon', 'canyon'], ['peaks', 'peaks']]) if (stars[tour]) { medals[id] = stars[tour]; if (!done.includes(id)) done.push(id); }
    s = { ...s, v: 3, done, medals, job: OLD_ORDER[s.job] ?? null };
  }
  if (s.v === 3) {
    if (!s.kept) s = { ...s, kept: keep(s) };
    s = { ...s, v: 4, kept: keep28(s) };
  }
  // Until v0.45 the ridge's fuel opened the Christmas trees, and those opened the rooftop.
  if (s.v === 4) s = { ...s, v: 5, kept: { ...s.kept, jobs: [...new Set([...s.kept?.jobs ?? [], ...(s.done?.includes('fuel') ? ['harvest'] : [])])], craft: s.kept?.craft ?? [] } };
  // Until v0.53 the jaguar did not wait for the rigging yard.
  if (s.v === 5) s = { ...s, v: 6, kept: { jobs: [...new Set([...s.kept?.jobs ?? [], ...(s.done?.includes('canopy') ? ['jaguar'] : [])])], craft: s.kept?.craft ?? [] } };
  // Until v0.54 the valley had no radio. Nothing that was open closes: the hiker now waits for less than before.
  if (s.v === 6) s = { ...s, v: 7 };
  return s.v === 7 ? s : null;
}
