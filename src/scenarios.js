// Test flights: drop straight into a situation. They never touch saved progress.
import { TUNE as T } from './tuning.js';
import { massOf, powerNeeded } from './flight.js';
import { specOf } from './aircraft.js';
import { board } from './tours.js';
import { Game } from './game.js';
import { BRANCHES, JOBS } from './jobs.js';
import { fit, needsNoLine, rigLine } from './missions.js';
import { LEDGE, ranchAt, LUMBER, FALLS, LAKE, LAKE_LINE, LAWN, LODGE, SEARCH2, BUS, CAMP, SEEDS, TANK_SPOT, HIGHFIRE, FRONT, BURNT, BASE, RIDGE, FIRE, HIKER, AMBULANCE, HOSPITAL, WATER, SEARCH, FARM, ORCHARD, MILL, CUT, LOG_YARD, POWER, powerAt, wireY, riverX, canyonZ, groundHeight } from './terrain.js';
import { DITCHED, STANDS, WRECK, LIGHTHOUSE, HIGHRISE, ROOFS, BLAZE, RIG, RIG_DROP, LANE, SLIP, streetX, streetZ } from './city.js';
import { VILLAGE, STATION_DROP, FOOTINGS, LIFT, ROPE_START, WHEELS, SKI_TOP, SKI_END, CORNICES, DEBRIS, HERD, PEN, THIN, REFUGE, RIB, FALLEN, STATION } from './arctic.js';
import { DIG, VILLAGES, FORMS, SCAN, YARD, CROSSING, PLOTS, CLEARING, IDOL, PLINTH } from './jungle.js';
import { lineZ } from './junglejobs.js';
import { DRIFT } from './overboard.js';
import { MAYDAY, ROUGH, SAILBOAT, SUNK } from './coastguard.js';
import { SKIP, stepRain } from './rain.js';
import { floorAt } from './maps.js';
import { LINEMAN, facing } from './lineman.js';
import { RAMP } from './heavyjobs.js';
import { LOG } from './logging.js';
import { tie } from './rigging.js';
import { visit } from './yard.js';
import { GARDEN } from './followups.js';
import { FIELD } from './field.js';
import { PLACES } from './calls.js';
import { ERRANDS } from './errands.js';
import { PARKED } from './truckjobs.js';
import { STUCK } from './treetop.js';
import { mustered, penned } from './goats.js';
import { FINDS, stepsOf } from './findlist.js';
import { numberOf } from './numbers.js';
import { DRILLS } from './practice.js';
import { COURSE } from './license.js';

const facingRidge = Math.atan2(BASE.x - RIDGE.x, BASE.z - RIDGE.z);
// Towards the ridge from the valley, the last stretch of the usual route.
const back = d => ({ x: RIDGE.x + Math.sin(facingRidge) * d, z: RIDGE.z + Math.cos(facingRidge) * d });

const crestY = 212; const TRUCK_AT = PLACES.stranded, TOWER_AT = PLACES.watch, STORE = ERRANDS.stranded.from;
const LOADED = (kg, tight = 1) => ({ box: { name: kg > 20 ? 'battery' : 'fuel pump', kg, x: 0, y: 0, z: 0, yaw: 0, at: 'cabin', health: 100, tight, slide: 0, arms: 1, told: true } }); // m, the top of the snowy ridge
// Situations inside a job have `at` and start in the air; the rest start on the pad.
const JOB_FLIGHTS = {
  survey: [
    { id: 'survey', name: 'From the pad, in the Wren', craft: 'small' },
    { id: 'motor', name: 'Fetch the motor from the farm', craft: 'small', sent: 1, face: FARM, at: { x: MILL.x, z: MILL.z - 90, up: 50, over: MILL.y } },
  ],
  stranded: [
    { id: 'stranded', name: 'From the pad, with the box still at the sawmill', craft: 'small' },
    { id: 'pumpLoad', name: 'At the sawmill: carry, load and strap the box', craft: 'small', landed: true, at: { x: MILL.x, z: MILL.z, up: 0 } },
    { id: 'pumpLoose', name: 'In the air with a loose box', craft: 'small', set: LOADED(18, 0), face: TRUCK_AT, at: { x: 40, z: 190, up: 70 }, speed: 15, cabin: 18 },
    { id: 'pumpGive', name: 'Land beside the truck and hand it over', craft: 'small', set: LOADED(18), face: TRUCK_AT, at: { x: TRUCK_AT.x + 60, z: TRUCK_AT.z + 30, up: 25 }, cabin: 18 },
    { id: 'pumpAgain', name: 'Again for a medal, with people who help', craft: 'small', again: true, landed: true, at: { x: MILL.x, z: MILL.z, up: 0 } },
  ],
  watch: [
    { id: 'watch', name: 'From the pad: the battery is by the hangar', craft: 'small' },
    { id: 'watchLand', name: 'Choose where to land at the tower', craft: 'small', set: LOADED(30), face: TOWER_AT, at: { x: TOWER_AT.x - 70, z: TOWER_AT.z + 60, up: 30 }, cabin: 30 },
  ],
  flatbed: [
    { id: 'flatbed', name: 'From the pad, in the Wren', craft: 'small' },
    { id: 'bedland', name: 'Land on the parked truck', craft: 'small', turn: Math.PI, at: { x: PARKED.flat.x, z: 243, up: 14 } },
    { id: 'bedspray', name: 'Spray the orchard', craft: 'small', cabin: 55, set: { phase: 'spray', mix: 55, begun: true, marks: [90] }, turn: 0, speed: 8, at: { x: ORCHARD.x + 35, z: ORCHARD.z + 70, up: 14 } },
    { id: 'beddrive', name: 'Land on the truck while it drives', craft: 'small', set: { phase: 'drive', begun: true, marks: [90, 90] }, turn: Math.PI, speed: 7, at: { x: 176, z: 248, up: 12 } },
    { id: 'beddriveMule', name: 'The same in the wider Mule', set: { phase: 'drive', begun: true, marks: [90, 90] }, turn: Math.PI, speed: 7, at: { x: 176, z: 248, up: 12 } },
  ],
  loading: [
    { id: 'loading', name: 'From the pad' },
    { id: 'bedload', name: 'Set the first load on the flatbed', carry: true, fuel: 0.7, turn: -Math.PI / 2, at: { x: PARKED.flat.x - 22, z: PARKED.flat.z - 3, up: 24 } },
    { id: 'logload', name: 'Logs between the stakes', carry: true, sent: 3, load: 3, fuel: 0.7, turn: -Math.PI / 2, at: { x: PARKED.logs.x - 22, z: PARKED.logs.z, up: 24 } },
  ],
  goats: [
    { id: 'goats', name: 'From the pad', craft: 'small' },
    { id: 'goatgather', name: 'Behind the goat with the bell', craft: 'small', fuel: 0.8, set: { begun: true }, turn: 0.5, at: { x: 26, z: 82, up: 22 } },
    { id: 'goatdrive', name: 'All of them, 55 m from the gate', craft: 'small', fuel: 0.8, set: { begun: true, herd: mustered(-55) }, turn: 0.3, at: { ...ranchAt(-105, 0), up: 22 } },
    { id: 'goatkid', name: 'The kid on the ledge', craft: 'small', fuel: 0.7, set: { begun: true, phase: 'kid', shut: true, herd: penned() }, turn: -Math.PI / 2, at: { x: LEDGE.x - 75, z: LEDGE.z, up: 12, over: LEDGE.y } },
    { id: 'goathome', name: 'Hand the kid over', craft: 'small', fuel: 0.6, set: { begun: true, phase: 'kid', shut: true, herd: penned(), box: { ...LOADED(9).box, name: 'kid' } }, cabin: 9, turn: 0, landed: true, at: { ...ranchAt(-16, -16), up: 0 } },
  ],
  treetop: [
    { id: 'treetop', name: 'From the pad', craft: 'small' },
    { id: 'treegrab', name: 'Beside the first tree', craft: 'small', cabin: 80, set: { phase: 'reach' }, turn: 0, at: { x: STUCK[0].x + 8, z: STUCK[0].z + 6, up: 1.5, over: STUCK[0].y } },
    { id: 'treeglider', name: 'The glider on the hill', craft: 'small', cabin: 80, set: { phase: 'reach', at: 1 }, turn: 0, at: { x: STUCK[1].x + 14, z: STUCK[1].z + 16, up: 5, over: STUCK[1].y } },
    { id: 'treegrabMule', name: 'The first tree with the windier Mule', cabin: 80, set: { phase: 'reach' }, turn: 0, at: { x: STUCK[0].x + 9, z: STUCK[0].z + 6, up: 1.5, over: STUCK[0].y } },
  ],
  lumber: [
    { id: 'job1', name: 'From the sawmill pad', pad: 'mill' },
    { id: 'takeMule', name: 'Land at the sawmill in the Wren and take the Mule', craft: 'small', face: MILL, at: { x: MILL.x + 60, z: MILL.z + 80, up: 30, over: MILL.y } },
    { id: 'pickup', name: 'Hook up the lumber', at: { x: LUMBER.x, z: LUMBER.z + 12, up: 22 } },
    { id: 'cruise', name: 'Fast flight with lumber', face: RIDGE, at: { x: MILL.x - 30, z: MILL.z - 70, up: 60 }, carry: true, speed: 22 },
    { id: 'trees', name: 'Carry lumber low over the forest without hitting it', at: { ...back(230), up: 38 }, carry: true, fuel: 0.7 },
    { id: 'place1', name: 'Set lumber down on the ridge', at: { ...back(75), up: 45, over: RIDGE.y }, carry: true, fuel: 0.6 },
  ],
  fuel: [
    { id: 'job2', name: 'From the pad' },
    { id: 'swing', name: 'Calm a swinging load', carry: true, sway: 8, at: { x: BASE.x, z: BASE.z - 160, up: 70 } },
    { id: 'place2', name: 'Set fuel drums down beside the ridge crew', at: { ...back(75), up: 45, over: RIDGE.y }, carry: true, fuel: 0.6 },
    { id: 'second', name: 'Atlas has gold, now win the Mule its own medal', craft: 'medium', wings: { heavy: 3 }, at: { x: LODGE.x + 52, z: LODGE.z + 28, up: 32, over: LODGE.y }, carry: true, sent: 1, load: 1, fuel: 0.6 },
    { id: 'pad', name: 'Land on the ridge helipad', at: { ...back(90), up: 30, over: RIDGE.y } },
    { id: 'narrows', name: 'Take the second load through the Narrows', carry: true, sent: 1, load: 1, speed: 12, fuel: 0.8, turn: -0.25, at: { x: riverX(-600), z: -600, up: 55, over: WATER } },
  ],
  fire: [
    { id: 'fire', name: 'From the pad' },
    { id: 'fill', name: 'Fill the bucket at the river', rig: 'bucket', face: FIRE, at: { x: riverX(FIRE.z), z: FIRE.z, up: 20, over: WATER } },
    { id: 'douse', name: 'Drop water on the fire', rig: 'bucket', water: 1, face: FIRE, at: { x: FIRE.x - 60, z: FIRE.z + 30, up: 60, over: 21 } },
    { id: 'douseSmall', name: 'Drop water in the Wren', craft: 'small', rig: 'bucket', water: 1, face: FIRE, at: { x: FIRE.x - 60, z: FIRE.z + 30, up: 60, over: 21 } },
    { id: 'douseHeavy', name: 'Drop water in the Atlas, from higher up', craft: 'heavy', rig: 'bucket', water: 1, face: FIRE, at: { x: FIRE.x - 60, z: FIRE.z + 30, up: 70, over: 21 } },
  ],
  frost: [
    { id: 'frost', name: 'From the pad' },
    { id: 'orchard', name: 'Find the warm air over the orchard', face: ORCHARD, at: { x: ORCHARD.x, z: ORCHARD.z + 60, up: 22 } },
  ],
  search: [
    { id: 'search', name: 'From the pad' },
    { id: 'infrared', name: 'Search the hills with infrared', face: SEARCH, ir: true, at: { x: SEARCH.x - 95, z: SEARCH.z + 60, up: 70 } },
    { id: 'brother', name: 'Search for her brother up the river', face: SEARCH2, party: 1, at: { x: SEARCH2.x - 120, z: SEARCH2.z + 60, up: 70 } },
  ],
  courier: [
    { id: 'courier', name: 'From the heliport, in the Wren', craft: 'small' },
    { id: 'roofpad', name: 'Land on the roof of the city hospital', craft: 'small', set: { stop: 1, box: 'blood' }, speed: 10, face: ROOFS[1], at: { x: ROOFS[1].x + 110, z: ROOFS[1].z + 60, up: 35, over: ROOFS[1].y } },
    { id: 'roofHeavy', name: 'The same in the Atlas, too heavy for the roof', craft: 'heavy', set: { stop: 1, box: 'blood' }, speed: 10, face: ROOFS[1], at: { x: ROOFS[1].x + 110, z: ROOFS[1].z + 60, up: 35, over: ROOFS[1].y } },
  ],
  news: [
    { id: 'news', name: 'From the heliport, in the Wren', craft: 'small' },
    { id: 'blaze', name: 'Circle the warehouse fire', craft: 'small', face: BLAZE, at: { x: BLAZE.x + 80, z: BLAZE.z + 40, up: 45, over: BLAZE.y } },
    { id: 'boat', name: 'Film the speedboat', craft: 'small', set: { story: 'boat' }, speed: 10, turn: Math.PI, at: { x: 480, z: 90, up: 40, over: WATER } },
  ],
  herd: [
    { id: 'herd', name: 'From the village, in the Wren', craft: 'small' },
    { id: 'drive', name: 'Behind the reindeer', craft: 'small', face: PEN, at: { x: HERD.x + 58, z: HERD.z - 86, up: 30 } },
    { id: 'driveHeavy', name: 'Behind the reindeer in the loud Atlas', craft: 'heavy', face: PEN, at: { x: HERD.x + 80, z: HERD.z - 118, up: 45 } },
  ],
  ice: [
    { id: 'ice', name: 'From the village, in the Wren', craft: 'small' },
    { id: 'thin', name: 'Touch down on the thin ice', craft: 'small', set: { phase: 'fly' }, cabin: 180, face: THIN[0], at: { x: THIN[0].x - 40, z: THIN[0].z + 25, up: 16 } },
    { id: 'thinMule', name: 'The same in the heavier Mule', set: { phase: 'fly' }, cabin: 180, face: THIN[0], at: { x: THIN[0].x - 40, z: THIN[0].z + 25, up: 16 } },
  ],
  scan: [
    { id: 'scan', name: 'From the trading post, in the Wren', craft: 'small' },
    { id: 'laser', name: 'At the start of the first line', craft: 'small', turn: -Math.PI / 2, speed: 14, at: { x: SCAN.x - SCAN.long / 2 - 50, z: lineZ(0), up: 78 } },
  ],
  rooftop: [
    { id: 'rooftop', name: 'From the heliport' },
    { id: 'roofdrop', name: 'Set an air unit down on the roof', carry: true, fuel: 0.6, face: HIGHRISE, at: { x: HIGHRISE.x + 90, z: HIGHRISE.z + 60, up: 45, over: HIGHRISE.y } },
  ],
  chase: [
    { id: 'chase', name: 'From the heliport' },
    { id: 'pursuit', name: 'Close behind the car', turn: Math.PI / 2, speed: 5, at: { x: streetX(7) + 10, z: streetZ(6), up: 65 } },
  ],
  shuttle: [
    { id: 'shuttle', name: 'From the heliport' },
    { id: 'rigland', name: 'Land on the rig with the crew', tour: 'rig', speed: 12, face: RIG, at: { x: RIG.x - 220, z: RIG.z + 60, up: 30, over: RIG.y } },
  ],
  pump: [
    { id: 'pump', name: 'From the heliport, in the Atlas', craft: 'heavy' },
    { id: 'rigdrop', name: 'Set the pump down on the rig', craft: 'heavy', carry: true, fuel: 0.6, face: RIG_DROP, at: { x: RIG_DROP.x + 60, z: RIG_DROP.z + 70, up: 40, over: RIG_DROP.y } },
  ],
  ship: [
    { id: 'ship', name: 'From the heliport' },
    { id: 'shipdeck', name: 'Set down on the moving ship', aboard: 'pilot', speed: 5, turn: 0, at: { x: LANE.x, z: LANE.from - 90, up: 22, over: 5 } },
  ],
  overboard: [
    { id: 'overboard', name: 'From the heliport' },
    { id: 'infrared2', name: 'Search the sea with infrared', rig: 'hoist', ir: true, face: DRIFT, at: { x: DRIFT.x - 90, z: DRIFT.z + 60, up: 60, over: WATER } },
    { id: 'seapickup', name: 'Lift the sailor out of the water', rig: 'hoist', found: true, at: { x: DRIFT.x, z: DRIFT.z, up: 18, over: WATER } },
    { id: 'searope', name: 'The same with a rope in the Wren', craft: 'small', rig: 'rope', found: true, at: { x: DRIFT.x, z: DRIFT.z, up: 38, over: WATER } },
  ],
  icebase: [
    { id: 'icebase', name: 'From the village' },
    { id: 'icedrop', name: 'Set a load down at the station', carry: true, fuel: 0.7, face: STATION_DROP, at: { x: STATION_DROP.x - 120, z: STATION_DROP.z + 60, up: 45 } },
  ],
  towers: [
    { id: 'towers', name: 'From the village, in the Atlas', craft: 'heavy' },
    { id: 'footing', name: 'Stand a tower on its footing', craft: 'heavy', carry: true, fuel: 0.7, face: FOOTINGS[0], at: { x: FOOTINGS[0].x + 40, z: FOOTINGS[0].z + 45, up: 45, over: 54 } },
  ],
  heliski: [
    { id: 'heliski', name: 'From the village' },
    { id: 'toein', name: 'Touch the ridge and let the skiers out', ski: 'up', turn: 0, at: { x: SKI_TOP.x, z: SKI_TOP.z + 60, up: 12, over: 215 } },
    { id: 'skipickup', name: 'Pick the skiers up from deep snow', ski: 'meet', turn: 0, at: { x: SKI_END.x, z: SKI_END.z + 80, up: 35, over: 98 } },
  ],
  blast: [
    { id: 'blast', name: 'From the village' },
    { id: 'charge', name: 'Drop a charge on the ridge', turn: Math.PI / 2, at: { x: CORNICES[3].x + 60, z: CORNICES[3].z, up: 30, over: crestY } },
  ],
  beacon: [
    { id: 'beacon', name: 'With the winch, from the village' },
    { id: 'signal', name: 'Follow the beacon over the slide', rig: 'hoist', face: DEBRIS, at: { x: DEBRIS.x - 30, z: DEBRIS.z + 95, up: 40, over: 35 } },
    { id: 'digout', name: 'Lift the skier out', rig: 'hoist', dug: true, face: DEBRIS, at: { x: DEBRIS.x - 25, z: DEBRIS.z + 50, up: 30, over: 35 } },
    { id: 'beaconrope', name: 'With a rope in the Wren, from the village', craft: 'small' },
  ],
  canopy: [
    { id: 'canopy', name: 'From the trading post' },
    { id: 'hole', name: 'Lower a load through the hole in the canopy', carry: true, fuel: 0.7, face: DIG, at: { x: DIG.x + 25, z: DIG.z + 45, up: 95, over: DIG.y } },
  ],
  rigyard: [
    { id: 'rigyard', name: 'From the base' },
    { id: 'yardbench', name: 'In the yard, at the saw bench', yard: 0 },
    { id: 'yardengine', name: 'In the yard, at the heavy engine', yard: 1 },
    { id: 'yardwindows', name: 'In the yard, at the window frames', yard: 2 },
    { id: 'yardbeam', name: 'In the yard, two cranes and the winch beam', yard: 4 },
    { id: 'yardgirder', name: 'In the yard, two cranes and the even girder', yard: 3 },
    { id: 'yardpump', name: 'In the yard, the bonus pump set', yard: 5 },
  ].map(s => (s.yard === undefined ? s : { ...s, landed: true, turn: 0, at: { x: MILL.x, z: MILL.z, up: 0 } })),
  jaguar: [
    { id: 'jaguar', name: 'From the trading post' },
    { id: 'jaguarfoot', name: 'Landed beside it, ready to get out', landed: true, face: IDOL, at: { x: CLEARING.x - 1, z: CLEARING.z + 3, up: 0 } },
    { id: 'jaguarslip', name: 'In the air with badly chosen straps', carry: true, straps: [2, 2, 0, 0, 2, 2], fuel: 0.7, face: PLINTH, at: { x: IDOL.x, z: IDOL.z, up: 24 } },
    { id: 'jaguarfly', name: 'Set it down at the trading post', carry: true, straps: [2.2, 2.2, 0, 0, 2.8, 2.8], fuel: 0.7, face: PLINTH, at: { x: PLINTH.x + 20, z: PLINTH.z - 70, up: 45 } },
  ],
  medicine: [
    { id: 'medicine', name: 'From the trading post' },
    { id: 'clearing', name: 'Land in the clearing at the hill farm', ice: 60, face: VILLAGES.hills, at: { x: VILLAGES.hills.x - 110, z: VILLAGES.hills.z + 60, up: 70, over: VILLAGES.hills.y } },
  ],
  tapir: [
    { id: 'tapir', name: 'From the trading post, in the Wren', craft: 'small' },
    { id: 'tapirfly', name: 'With the tapir asleep in the net', craft: 'small', carry: true, set: { begun: true }, face: VILLAGES.hills, at: { x: VILLAGES.hills.x - 220, z: VILLAGES.hills.z + 150, up: 80, over: VILLAGES.hills.y } },
  ],
  flood: [
    { id: 'flood', name: 'From the trading post, in the Atlas', craft: 'heavy' },
    { id: 'floodland', name: 'The last trip, with little ground left', craft: 'heavy', fuel: 0.7, set: { begun: true, dry: 22, waiting: 11, safe: 22 }, face: VILLAGES.fishers, at: { x: VILLAGES.fishers.x - 100, z: VILLAGES.fishers.z - 70, up: 60 } },
  ],
  relief: [
    { id: 'relief', name: 'From the trading post' },
    { id: 'reliefdrop', name: 'Set food down in the fishing village', carry: true, fuel: 0.7, face: VILLAGES.fishers, at: { x: VILLAGES.fishers.x - 90, z: VILLAGES.fishers.z - 60, up: 65 } },
  ],
  bridge: [
    { id: 'bridge', name: 'From the bridge site', pad: 'site' },
    { id: 'pour', name: 'Pour concrete into a pier', carry: true, mix: SKIP.full, fuel: 0.7, face: FORMS[0], at: { x: FORMS[0].x - 25, z: FORMS[0].z + 20, up: 28, over: FORMS[0].top } },
  ],
  homes: [
    { id: 'homes', name: 'From the bridge site, in the Bison', craft: 'tandem', pad: 'site' },
    { id: 'span', name: 'Lay the bridge section across the creek', craft: 'tandem', carry: true, fuel: 0.7, face: CROSSING, at: { x: CROSSING.x - 15, z: CROSSING.z - 95, up: 45, over: CROSSING.y } },
    { id: 'house', name: 'Set a house on its plot', craft: 'tandem', carry: true, load: 1, fuel: 0.7, face: PLOTS[0], at: { x: PLOTS[0].x - 90, z: PLOTS[0].z + 30, up: 45, over: PLOTS[0].y } },
    { id: 'twohooks', name: 'Pick up a house with both hooks', craft: 'tandem', turn: 0.5, at: { x: YARD.x - 17, z: YARD.z + 50, up: 32, over: YARD.y } },
  ],
  recover: [
    { id: 'recover', name: 'From the heliport, in the Bison', craft: 'tandem' },
    { id: 'ditched', name: 'Lift the plane out of the sea', craft: 'tandem', turn: DITCHED.yaw, at: { x: DITCHED.x - 14, z: DITCHED.z + 11, up: 24, over: WATER } },
    { id: 'planefly', name: 'Fly the plane home without waking its wings', craft: 'tandem', carry: true, fuel: 0.7, speed: 12, set: { water: 0 }, face: STANDS[0], at: { x: STANDS[0].x + 260, z: STANDS[0].z - 90, up: 60, over: 0 } },
    { id: 'wreck', name: 'Pick up the helicopter beside the lighthouse', craft: 'tandem', turn: Math.PI / 2, at: { x: WRECK.x + 30, z: WRECK.z + 12, up: 34, over: LIGHTHOUSE.y } },
  ],
  wildfire: [
    { id: 'wildfire', name: 'From the pad, in the Bison', craft: 'tandem' },
    { id: 'wildline', name: 'Pour a line of water along the fire', craft: 'tandem', rig: 'bucket', water: 1, face: FRONT[6], at: { x: FRONT[3].x - 30, z: FRONT[3].z - 30, up: 75, over: 45 } },
    { id: 'wildfill', name: 'Fill the giant bucket in the river', craft: 'tandem', rig: 'bucket', face: FRONT[4], at: { x: riverX(FRONT[0].z), z: FRONT[0].z, up: 22, over: WATER } },
  ],
  hotspots: [
    { id: 'hotspots', name: 'From the pad, in the Wren', craft: 'small' },
    { id: 'embers', name: 'Search the burnt hillside with infrared', craft: 'small', ir: true, cabin: 190, set: { phase: 'search' }, face: BURNT[2], at: { x: 180, z: -215, up: 55, over: 25 } },
    { id: 'embersHeavy', name: 'The same in the Atlas, which fans the embers', craft: 'heavy', ir: true, cabin: 190, set: { phase: 'search' }, face: BURNT[2], at: { x: 180, z: -215, up: 70, over: 25 } },
  ],
  inspect: [
    { id: 'inspect', name: 'From the pad, in the Wren', craft: 'small' },
    { id: 'wires', name: 'Fly along the wires with infrared', craft: 'small', ir: true, turn: Math.atan2(-POWER.ux, -POWER.uz) - 0.6, at: { ...powerAt(-6, -27), up: 22 } },
    { id: 'lakewires', name: 'The second line, at the lake', craft: 'small', ir: true, set: { n: 1 }, turn: Math.atan2(-LAKE_LINE.ux, -LAKE_LINE.uz) - 0.6, at: { ...LAKE_LINE.at(-6, -27), up: 22, over: LAKE_LINE.poles[0].y } },
  ],
  evacuate: [
    { id: 'evacuate', name: 'From the pad' },
    { id: 'campwater', name: 'Drop water in front of the camp', rig: 'bucket', water: 1, set: { begun: true, gap: 70 }, face: CAMP, at: { x: CAMP.x - 230, z: canyonZ(CAMP.x - 230), up: 65 } },
    { id: 'campout', name: 'Land behind the fire and load campers', rig: 'bucket', set: { begun: true, gap: 45 }, face: CAMP, at: { x: CAMP.x - 110, z: canyonZ(CAMP.x - 110), up: 70 } },
    { id: 'campbus', name: 'Bring campers to the bus', rig: 'bucket', cabin: 510, set: { begun: true, gap: 60, waiting: 8, aboard: 6 }, face: BUS, at: { x: BUS.x + 90, z: BUS.z + 10, up: 45, over: 4 } },
  ],
  firetank: [
    { id: 'firetank', name: 'From the pad' },
    { id: 'tankdown', name: 'Set the tank down on the ridge', carry: true, face: TANK_SPOT, at: { ...back(70), up: 45, over: RIDGE.y } },
    { id: 'tankdip', name: 'Dip the bucket into the tank', placed: TANK_SPOT, set: { begun: true, water: 2400, filled: true }, rig: 'bucket', face: HIGHFIRE, at: { x: TANK_SPOT.x + 14, z: TANK_SPOT.z + 8, up: 30, over: RIDGE.y } },
    { id: 'tankdrop', name: 'Drop water on the mountain fire', placed: TANK_SPOT, set: { begun: true, water: 1600, filled: true }, rig: 'bucket', water: 1, face: HIGHFIRE, at: { x: HIGHFIRE.x + 75, z: HIGHFIRE.z, up: 65, over: 150 } },
  ],
  seeding: [
    { id: 'seeding', name: 'From the pad' },
    { id: 'seedline', name: 'Spread the first line', carry: true, set: { mix: 320, stock: 640 }, face: FRONT[5], at: { x: 185, z: -290, up: 42, over: 18 } },
    { id: 'seedfill', name: 'Set the spreader down by the truck', carry: true, set: { begun: true, stock: 640 }, face: SEEDS, at: { x: SEEDS.x + 45, z: SEEDS.z + 15, up: 30 } },
  ],
  bends: [
    { id: 'bends', name: 'From the heliport, in the Wren', craft: 'small' },
    { id: 'bendsea', name: 'Low over the sea with the diver', craft: 'small', cabin: 175, set: { phase: 'home' }, face: ROOFS[2], speed: 20, at: { x: RIG.x - 80, z: RIG.z + 10, up: 30, over: WATER } },
    { id: 'bendstown', name: 'Between the buildings to the chamber', craft: 'small', cabin: 175, set: { phase: 'home' }, turn: Math.PI / 2, at: { x: 205, z: streetZ(7), up: 24, over: WATER } },
  ],
  capsized: [
    { id: 'capsized', name: 'From the heliport' },
    { id: 'capsizeland', name: 'Land on the water beside them', set: { begun: true }, face: SAILBOAT, at: { x: SAILBOAT.x - 75, z: SAILBOAT.z + 20, up: 22, over: WATER } },
    { retired: true }, // 211c was this rescue with the winch, now 214b
  ],
  roughsea: [
    { id: 'roughsea', name: 'From the heliport' },
    { id: 'capsizewinch', name: 'Winch the first one up', rig: 'hoist', set: { begun: true }, face: ROUGH, at: { x: ROUGH.x - 13, z: ROUGH.z + 8, up: 20, over: WATER } },
  ],
  liferaft: [
    { id: 'liferaft', name: 'From the heliport' },
    { id: 'raftsearch', name: 'Search the dark sea', set: { begun: true }, face: MAYDAY, at: { x: MAYDAY.x - 170, z: MAYDAY.z + 30, up: 50, over: WATER } },
    { id: 'raftswell', name: 'Land in the swell beside the raft', raft: true, turn: -Math.PI / 2 + 0.1, at: { x: MAYDAY.x - 40, z: MAYDAY.z, up: 16, over: WATER } },
  ],
  saltspray: [
    { id: 'saltspray', name: 'From the heliport' },
    { id: 'salttakeoff', name: 'Take off along the water, too weak to hover', salted: true, landed: true, turn: Math.PI / 2, at: { x: SUNK.x, z: SUNK.z, up: 0, over: WATER } },
    { id: 'saltlanding', name: 'Slide onto the water with a weak engine', salted: true, speed: 22, turn: Math.PI / 2, at: { x: SLIP.x + 400, z: SLIP.z, up: 24, over: WATER } },
  ],
  gullies: [
    { id: 'gullies', name: 'From the village' },
    { id: 'gulliesup', name: 'Clear the two loaded slopes', rig: 'hoist', set: { begun: true }, face: CORNICES[1], at: { x: 75, z: CORNICES[1].z + 60, up: 60, over: crestY } },
    { id: 'gulliesdown', name: 'Lift the skier once the snow has settled', rig: 'hoist', cleared: true, face: RIB, at: { x: RIB.x + 30, z: RIB.z + 45, up: 45 } },
  ],
  satellite: [
    { id: 'satellite', name: 'From the village, in the Wren', craft: 'small' },
    { id: 'satland', name: 'Rest on the ice beside the satellite', craft: 'small', cabin: 100, set: { phase: 'fly' }, fallen: { x: 45, z: 35 }, at: { x: FALLEN[0].x + 45, z: FALLEN[0].z + 35, up: 30 } },
    { id: 'satlift', name: 'Lift it with the Atlas', craft: 'heavy', set: { phase: 'lift', found: true }, fallen: { x: 40, z: 25 }, at: { x: FALLEN[0].x + 40, z: FALLEN[0].z + 25, up: 48 } },
    { id: 'satswap', name: 'Change to the Atlas at the ice station', craft: 'small', cabin: 100, set: { phase: 'back', found: true }, face: STATION, at: { x: STATION.x - 70, z: STATION.z - 30, up: 30 } },
  ],
  haulrope: [
    { id: 'haulrope', name: 'From the village, in the Wren', craft: 'small' },
    { id: 'wheel', name: 'Lay the rope into the first wheel', craft: 'small', carry: true, face: LIFT.to, at: { x: ROPE_START.x - 14, z: ROPE_START.z - 20, up: 46 } },
    { id: 'wheelTop', name: 'The last tower and the top station', craft: 'small', carry: true, set: { at: 2, begun: true }, face: LIFT.to, at: { x: WHEELS[1].x - 8, z: WHEELS[1].z - 11, up: 40 } },
    { id: 'wheelMule', name: 'The first wheel in the windier Mule', carry: true, face: LIFT.to, at: { x: ROPE_START.x - 14, z: ROPE_START.z - 20, up: 46 } },
  ],
  doctor: [
    { id: 'doctor', name: 'From the trading post, in the Wren', craft: 'small' },
    { id: 'yard', name: 'Land in the yard between the houses', craft: 'small', cabin: 95, set: { phase: 'fly' }, face: GARDEN, at: { x: GARDEN.x - 70, z: GARDEN.z + 40, up: 45, over: 60 } },
    { id: 'yardMule', name: 'The same in the louder Mule', cabin: 95, set: { phase: 'fly' }, face: GARDEN, at: { x: GARDEN.x - 70, z: GARDEN.z + 40, up: 45, over: 60 } },
    { id: 'yardUp', name: 'Take off with the family', craft: 'small', landed: true, cabin: 250, set: { phase: 'home' }, turn: 0, at: { x: GARDEN.x, z: GARDEN.z, up: 0 } },
  ],
  refuge: [
    { id: 'refuge', name: 'From the village, in the Bison', craft: 'tandem' },
    { id: 'ledge', name: 'Back onto the ledge', craft: 'tandem', turn: Math.PI, at: { x: REFUGE.x, z: REFUGE.z + RAMP + 14, up: 5, over: REFUGE.y } },
    { id: 'ledgeWind', name: 'The same in a strong wind', craft: 'tandem', wind: 'strong', turn: Math.PI, at: { x: REFUGE.x, z: REFUGE.z + RAMP + 14, up: 5, over: REFUGE.y } },
    { id: 'ledgeHome', name: 'Bring them home, fully loaded', craft: 'tandem', set: { phase: 'home', aboard: 12, cat: 1 }, cabin: 2480, face: VILLAGE, at: { x: VILLAGE.x - 40, z: VILLAGE.z - 180, up: 60 } },
  ],
  harvest: [
    { id: 'harvest', name: 'From the pad' },
    { id: 'bundles', name: 'Start over the farm', turn: 0, at: { x: FARM.x, z: FARM.z + 45, up: 24 } },
  ],
  saw: [
    { id: 'saw', name: 'From the pad' },
    { id: 'trim', name: 'Beside the power line with the blades running', rig: 'saw', blades: true, turn: Math.atan2(-POWER.ux, -POWER.uz), at: { ...powerAt(-14, 4.3), up: 25 } },
    { retired: true }, // 115c freed a saw that was stuck in a branch
    { id: 'sawlift', name: 'On the pad, with the saw laid out in front', rig: 'saw' },
    { id: 'sawtall', name: 'A tree with branches at two heights', rig: 'saw', blades: true, turn: Math.atan2(-POWER.ux, -POWER.uz), at: { ...powerAt(44, 5.8), up: 25 } },
    { id: 'sawwire', name: 'Lower the saw onto a wire, to see what happens', rig: 'saw', blades: true, turn: Math.atan2(-POWER.ux, -POWER.uz), at: { ...powerAt(80, 1.5), up: 33 } },
  ],
  lineman: [
    { id: 'lineman', name: 'From the pad' },
    { id: 'bond', name: 'Move in on the wire with the lineman', lineman: true, turn: facing(-1), at: { ...powerAt(35, -11), up: 2, over: wireY(35) } },
    { id: 'bondWren', name: 'The same in the Wren', craft: 'small', lineman: true, turn: facing(-1), at: { ...powerAt(35, -11), up: 2, over: wireY(35) } },
    { id: 'bondWind', name: 'The same in a strong wind', wind: 'strong', lineman: true, turn: facing(-1), at: { ...powerAt(35, -11), up: 2, over: wireY(35) } },
    { id: 'sawrepair', name: 'From the pad, after your saw cut the wires in two places', faults: [{ s: 60, side: -1 }, { s: 240, side: 1 }] },
  ],
  logging: [
    { id: 'logging', name: 'From the sawmill pad', pad: 'mill' },
    { id: 'logs', name: 'Hook up logs between the trees', fuel: 0.4, face: CUT, at: { x: CUT.x + 45, z: CUT.z - 20, up: 60, over: CUT.y } },
    { id: 'logdrop', name: 'Set logs down by the trucks', carry: true, fuel: 0.4, face: LOG_YARD, at: { x: LOG_YARD.x - 85, z: LOG_YARD.z - 20, up: 60, over: MILL.y } },
  ],
  rescue: [
    { id: 'rescue', name: 'With the winch, from the pad' },
    { id: 'lower', name: 'Winch: lower the basket to the hiker', rig: 'hoist', face: HIKER, at: { x: HIKER.x - 30, z: HIKER.z + 30, up: 30, over: HIKER.y } },
    { id: 'spin', name: 'Winch: stop a spinning basket and bring it in', rig: 'hoist', aboard: true, face: BASE, at: { x: HIKER.x, z: HIKER.z, up: 40, over: HIKER.y } },
    { id: 'haul', name: 'With a rope in the Wren, from the pad', craft: 'small' },
    { id: 'reach', name: 'Rope: set the stretcher down by the hiker', craft: 'small', rig: 'rope', face: HIKER, at: { x: HIKER.x - 30, z: HIKER.z + 30, up: 45, over: HIKER.y } },
    { retired: true }, // 103f set the patient down at base, which is now 103g at the lodge
    { id: 'lawn', name: 'Rope: set the patient down at the lodge, then take them aboard', craft: 'small', rig: 'rope', aboard: true, face: LODGE, at: { x: LODGE.x - 75, z: LODGE.z + 10, up: 55, over: LODGE.y } },
  ],
  scenic: [
    { id: 'scenic', name: 'From the pad, in the Wren', craft: 'small' },
    { id: 'photo', name: 'Photo stop: put the spires on one side', craft: 'small', tour: 'river', stop: 2, at: { x: riverX(-330), z: -330, up: 50 }, turn: 0 },
    { id: 'narrowstour', name: 'Tourists through the Narrows to the waterfall', craft: 'small', tour: 'river', stop: 3, speed: 12, turn: -0.25, at: { x: riverX(-600), z: -600, up: 55, over: WATER } },
    { id: 'fallsphoto', name: 'Photo stop: the waterfall', craft: 'small', tour: 'river', stop: 3, face: FALLS, at: { x: LAKE.x, z: LAKE.z, up: 45, over: WATER } },
  ],
  peaks: [
    { id: 'peaks', name: 'From the pad, in the Wren', craft: 'small' },
  ],
  transport: [
    { id: 'transport', name: 'From the lake lodge', pad: 'lodge' },
    { id: 'ward', name: 'Approach the hospital with the patient', tour: 'patient', mood: 80, speed: 20, turn: Math.PI / 2, at: { x: HOSPITAL.x + 260, z: HOSPITAL.z, up: 60, over: 60 } },
  ],
  canyon: [
    { id: 'canyon', name: 'From the pad' },
    { id: 'slot', name: 'Fly the canyon with passengers', tour: 'canyon', turn: -Math.PI / 2, at: { x: 330, z: canyonZ(330), up: 45 } },
    { id: 'campswap', name: 'Land at the camp and take the others home', tour: 'canyon', stop: 2, face: CAMP, at: { x: CAMP.x - 130, z: canyonZ(CAMP.x - 130), up: 45 } },
  ],
  power: [
    { id: 'heavy', name: 'From the pad, in the Atlas', craft: 'heavy' },
  ],
  student: [
    { id: 'student', name: 'The whole lesson, from the pad', craft: 'small' },
    { id: 'studentDrift', name: 'The student has the cyclic, and drifts', craft: 'small', set: { n: 3 }, turn: 0, at: { x: BASE.x + 20, z: BASE.z - 45, up: 10 } },
    { id: 'studentPedals', name: 'Show the pedals', craft: 'small', set: { n: 4 }, turn: 0, at: { x: BASE.x + 20, z: BASE.z - 45, up: 10 } },
    { id: 'studentLand', name: 'All controls are yours, round the rings and land', craft: 'small', set: { n: 6 }, face: BASE, at: { x: BASE.x + 20, z: BASE.z - 45, up: 10 } },
  ],
  circuit: [
    { id: 'circuit', name: 'Both circuits, from the pad', craft: 'small' },
    { id: 'circuitFast', name: 'Approach that is too fast', craft: 'small', speed: 16, face: BASE, set: { phase: 'fly', lap: 1, leg: 4, left: [null, null, null, null, 'fast', 'hard'] }, at: { x: BASE.x + 175, z: BASE.z + 70, up: 55, over: BASE.y } },
    { id: 'circuitSlow', name: 'Approach that ends in a vortex ring', craft: 'small', speed: 16, face: BASE, set: { phase: 'fly', lap: 1, leg: 4, left: [null, null, null, null, 'slow', 'hard'] }, at: { x: BASE.x + 175, z: BASE.z + 70, up: 55, over: BASE.y } },
  ],
  // A lesson sets up its own start, on the pad or in the air.
  ...Object.fromEntries(JOBS.filter(j => j.kind === 'lesson').map(j => [j.id, [{ id: 'school-' + j.id, name: 'The whole lesson', carry: j.rig === 'hook' }]])),
};
const SKILLS = [
  { id: 'byhand', name: 'Hook a load up by hand', job: 'lumber', landed: true, at: { x: MILL.x + 1, z: MILL.z, up: 0 }, face: { x: LUMBER.x, z: LUMBER.z } },
  { id: 'signals', name: 'Follow the ground crew’s signals', job: 'lumber', face: { x: LUMBER.x, z: LUMBER.z }, at: { x: MILL.x + 70, z: MILL.z + 20, up: 26, over: MILL.y } },
  { id: 'hover', name: 'Hover with no load', job: 'lumber', at: { x: BASE.x, z: BASE.z, up: 18 } },
  { id: 'slingview', name: 'Watch a load in the sling view', job: 'lumber', carry: true, sway: 3, at: { x: MILL.x + 40, z: MILL.z + 10, up: 26 } },
  { id: 'fin', name: 'Fast flight: let the tail fin straighten the nose', job: 'lumber', speed: 33, skid: 0.4, wind: 'off', at: { x: BASE.x, z: BASE.z, up: 150 } },
  { id: 'vrs', name: 'Escape vortex ring state', job: 'lumber', at: { x: BASE.x, z: BASE.z - 60, up: 260 }, sinking: true, wind: 'off' },
  { id: 'lee', name: 'Sinking air behind the ridge', job: 'fuel', turn: Math.PI / 2, wind: 'strong', at: { x: RIDGE.x + 130, z: RIDGE.z, up: 45, over: RIDGE.y } },
  { id: 'lowfuel', name: 'Low on fuel, far from the pad', job: 'fuel', at: { ...back(60), up: 40, over: RIDGE.y }, fuel: 0.12 },
  { id: 'worn', name: 'Worn gearbox, land at the workshop', job: 'fuel', wear: 60, at: { x: BASE.x, z: BASE.z - 60, up: 30 } },
  { id: 'whiteout', name: 'Whiteout: land in untouched snow', job: 'end', map: 'arctic', rig: 'none', turn: 0, at: { x: SKI_END.x, z: SKI_END.z + 50, up: 25, over: 98 } },
  { id: 'downpour', name: 'Fly through a downpour', job: 'end', map: 'jungle', rig: 'none', speed: 15, squall: 105, turn: Math.PI / 2, at: { x: 520, z: -280, up: 100, over: 40 } },
  { id: 'engine', name: 'Engine failure, glide to a landing', job: 'end', speed: 26, dead: true, at: { x: BASE.x, z: BASE.z - 330, up: 122 }, turn: Math.PI },
  { id: 'longbeam', name: 'Night flight with the Wren’s long, narrow beam', job: 'end', craft: 'small', night: true, rig: 'none', turn: 0, at: { x: BASE.x + 60, z: BASE.z - 90, up: 60 } },
  { id: 'floodlight', name: 'Night flight with the Mule’s wide floodlight, over the harbor', job: 'end', map: 'city', night: true, rig: 'none', turn: -Math.PI / 2, at: { x: 270, z: 150, up: 45, over: WATER } },
  { id: 'nightload', name: 'The light follows a load at night', job: 'fuel', night: true, carry: true, at: { ...back(75), up: 45, over: RIDGE.y }, fuel: 0.6 },
  { id: 'floatland', name: 'Land on calm water with floats, and taxi', job: 'end', map: 'city', floats: true, rig: 'none', turn: Math.PI / 2, at: { x: 330, z: 250, up: 12, over: WATER } },
  { id: 'floatslide', name: 'Touch down on the water with speed, nose up', job: 'end', map: 'city', floats: true, rig: 'none', speed: 14, turn: Math.PI / 2, at: { x: 520, z: 250, up: 10, over: WATER } },
];

// One flight for each hidden thing, starting some way off. Where: meters east and south of it, and up from the ground there.
const NEARBY = {
  bear: [70, 120, 70], handprints: [-90, 12, 30], needle: [90, 70, 60], prospector: [-110, 70, 40], whale: [70, 95, 45], rowboat: [-150, 60, 45], bees: [-20, 110, 50], stack: [-120, 60, 45],
  owl: [150, 60, 40], mammoth: [-110, 60, 40], cairn: [90, 90, 60], sledge: [80, 110, 60], idol: [60, 70, 75], face: [-26, 60, 70], mailplane: [-90, 60, 65], tabletop: [-90, 80, 70],
  tinbox: [40, 90, 40], sunhill: [90, 110, 40], deerwall: [70, 25, 45], splitrock: [95, 30, 45], skyring: [40, 95, 35], cranetip: [70, 80, 55], icecave: [40, 110, 30], dryroom: [-22, 105, 60],
};
/** The pages of a trail that come before a step, so that a flight to it starts with what the player would know. */
const before = f => (f.trail ? stepsOf(f.trail).slice(0, stepsOf(f.trail).indexOf(f)).map(o => o.id) : []);
const FIND_FLIGHTS = FINDS.map(f => { const [x, z, up] = NEARBY[f.id]; return { id: f.id, name: f.name, job: 'end', map: f.map, craft: f.sea ? 'medium' : 'small', night: f.how === 'light', rig: f.how === 'ring' ? 'hook' : 'none', hunt: true, free: true, finds: before(f), face: f, at: { x: f.x + x, z: f.z + z, up, ...(f.sea && { over: WATER }) } }; });

/** The drills of the practice area (practice.js). */
const COURSE_FLIGHTS = COURSE.map(d => ({ id: d.id, name: d.title, job: 'end', drill: true }));
const DRILL_FLIGHTS = DRILLS.map(d => ({ id: d.id, name: d.title, job: 'end', drill: true, carry: d.id === 'drillLift' }));

/** The list on the Test flights screen: every job in order, then things that belong to no job. */
export const SCENARIO_GROUPS = [
  ...JOBS.map(j => ({ job: j.id, name: j.branch === 'start' ? `First job: ${j.title}` : `${BRANCHES[j.branch]}: ${j.title}`, items: JOB_FLIGHTS[j.id].map(s => ({ ...s, job: j.id })) })),
  { name: 'Flying skills', items: SKILLS },
  { name: 'Practice area', items: DRILL_FLIGHTS },
  { name: 'Pilot license course', items: COURSE_FLIGHTS },
  { name: 'Things to find', items: FIND_FLIGHTS },
  { name: 'Free flight', items: [{ id: 'free', name: 'Autumn valley, everything unlocked', free: true, job: 'end' }, { id: 'freeCity', name: 'Harbor city, everything unlocked', free: true, job: 'end', map: 'city' }, { id: 'freeArctic', name: 'Frozen north, everything unlocked', free: true, job: 'end', map: 'arctic' }, { id: 'freeJungle', name: 'Deep jungle, everything unlocked', free: true, job: 'end', map: 'jungle' }, { id: 'calls', name: 'The valley after the first job, with calls on the radio', free: true, radio: true, craft: 'small', job: 'end', only: ['survey', 'student'] }] },
];
// A flight that is gone leaves `retired` behind, so that the letters after it stay as they were.
const CODES = Object.fromEntries(SCENARIO_GROUPS.flatMap(g => g.items.map((s, i) => [s.id, g.job ? numberOf(g.job) + 'abcdefghijklmnopqrstuvwxyz'[i] : String(numberOf(s.id))])));
for (const g of SCENARIO_GROUPS) g.items = g.items.filter(s => !s.retired);
export const SCENARIOS = SCENARIO_GROUPS.flatMap(g => g.items);
/** The number of a test flight: its mission's number and a letter, or a number of its own. */
export const codeOf = s => CODES[s.id ?? s];

/** Sets the collective for level flight at this speed, and freezes everything until the player moves a control. */
function ready(g, v = 0, { sinking, dead } = {}) {
  const h = g.heli, T = specOf(g.craft), mass = massOf(h) + g.slungMass;
  h.lever = mass * T.gravity / T.fullThrust / (g.place.air ?? 1) / (v ? 1 + T.translationalLift : 1);
  h.blade = h.lever;
  if (sinking) { h.vy = -9; h.vrs = 0.7; h.blade = h.lever *= 0.7; }
  // Readouts for the frozen moment before the first step.
  h.agl = h.y - Math.max(WATER, floorAt(g, h.x, h.z, h.y)); h.torque = dead ? 0 : 0.6; h.power = dead ? 0 : powerNeeded(mass * T.gravity, v, h.vy, h.agl, T);
  g.held = true;
}
/** Hovers where the helicopter is now, with the hook or the load hanging still below it. */
export function hangStill(g) {
  const h = g.heli, c = g.carry, below = { x: h.x, z: h.z, vx: 0, vy: 0, vz: 0 };
  Object.assign(h, { pitch: 0, roll: 0, yawV: 0, vrs: 0, rpm: 1, hot: 0, engineOut: false });
  if (c) { if (c.long) c.yaw = h.yaw; Object.assign(c, below, { onGround: false, y: h.y + 0.3 - rigLine(g) - (c.tall ?? 1.2) - 0.08 }); }
  Object.assign(g.hook, below, { y: c ? c.y + (c.tall ?? 1.2) : h.y - 0.6 - rigLine(g) });
  ready(g);
}

/** A drill in a game of its own. `drills` is the player's record, which the drill writes to, and `craft` what they want to fly. */
export function startPractice(id, options, { craft = 'small', drills = {} } = {}) {
  const g = new Game(); g.drill = [...DRILLS, ...COURSE].find(d => d.id === id); if (g.drill.course) g.map = 'airfield';
  Object.assign(g, { test: id, options: { ...options, night: false }, drills, craft, free: false, loan: {}, job: JOBS.length, flown: 30 });
  g.loadCargo(); g.heli = null; g.placeAtPad(); return g;
}

export function startScenario(id, options) {
  const s = SCENARIOS.find(s => s.id === id); if (s.drill) return startPractice(id, options);
  const g = new Game();
  g.test = id; g.options = { ...options, night: !!s.night, ...(s.wind && { wind: s.wind }) }; g.light = !!s.night; g.hunt = s.hunt ? id : null;
  if (s.finds) g.finds = [...s.finds];
  if (s.again) g.done.push(s.job);
  if (s.radio) g.radio = true;
  if (s.faults) g.fault = structuredClone(s.faults);
  g.skipTo(s.job); if (s.again && !g.did(s.job)) { g.done.push(s.job); g.begin(s.job); } if (s.only) { g.done = [...s.only]; g.kept = { jobs: [], craft: [] }; }
  if (s.map) g.travel(s.map); if (s.free) g.startFree(); if (needsNoLine(g)) g.rig = 'none';
  g.craft = s.craft ?? 'medium'; g.flown = 30; if (s.floats) g.floats = true; g.placeAtPad(s.pad ?? 'base');
  if (s.wings) { g.medals[s.job] = Math.max(...Object.values(s.wings)); g.wings[s.job] = { ...s.wings }; if (!g.did(s.job)) g.done.push(s.job); }
  const h = g.heli, K = specOf(g.craft);
  if (!s.at) { if (s.rig) { fit(g, s.rig); g.events = []; } return g; }
  h.x = s.at.x; h.z = s.at.z; h.y = (s.at.over ?? groundHeight(h.x, h.z)) + s.at.up; h.yaw = s.turn ?? (s.face ? Math.atan2(h.x - s.face.x, h.z - s.face.z) : facingRidge);
  h.fuel = K.fuelMax * (s.fuel ?? 1);
  if (s.raft) { const f = g.field, raft = f.groups[0]; Object.assign(raft, { x: h.x + 32, z: h.z - 6 }); Object.assign(f, { phase: 'lift', begun: true, hold: raft, left: 85 }); }
  if (s.salted) { const f = g.field; f.groups[0].n = 0; Object.assign(f, { phase: 'home', safe: 6, begun: true, left: 90 }); h.cabin = 510; h.salt = T.saltLoss; h.fuel *= 0.8; }
  if (s.landed) { Object.assign(g.hook, { x: h.x + 3, z: h.z - 1, y: groundHeight(h.x + 3, h.z - 1) }); if (s.set) Object.assign(g.field, structuredClone(s.set)); if (s.yard !== undefined) visit(g, s.yard); if (s.cabin) h.cabin = s.cabin; return g; }
  h.grounded = false;
  if (g.field && 'fitted' in g.field) g.field.fitted = true; // the camera is already on in the air
  const v = s.speed ?? 0;
  h.vx = -Math.sin(h.yaw) * v; h.vz = -Math.cos(h.yaw) * v;
  h.yaw += s.skid ?? 0; // nose off to the left of the flight path
  if (s.placed) Object.assign(g.cargo[0], { ...s.placed, y: groundHeight(s.placed.x, s.placed.z), r: undefined, delivered: true, onGround: true });
  if (s.party) Object.assign(g.field, FIELD.search.party(s.party));
  for (const c of g.cargo.slice(0, s.sent ?? 0)) { const p = g.current.spots?.[0] ?? g.current.drop; Object.assign(c, { x: p.x, z: p.z, y: groundHeight(p.x, p.z), delivered: true }); }
  if (s.rig) { fit(g, s.rig); g.events = []; }
  if (s.water) g.water = g.spec.bucketSize * s.water;
  if (s.aboard === 'pilot') { g.heli.cabin = 85; Object.assign(g.field, { phase: 'fly', z: LANE.from - 100, speed: T.shipSpeed }); }
  else if (s.aboard) { g.aboard = true; if (s.rig === 'hoist') { g.winch = 9; g.winchDir = -1; g.spin = 5; } }
  const below = { x: h.x, z: h.z, vx: h.vx, vy: 0, vz: h.vz };
  if (s.carry) {
    g.carry = g.cargo[s.load ?? 0]; if (g.current.logs) g.carry.tall = LOG.long; // already hanging upright
    if (g.carry.long) g.carry.yaw = h.yaw;
    if (s.straps) { g.carry.straps = [...s.straps]; tie(g.carry); g.carry.lean = { ...g.carry.sling.up }; tie(g.carry); }
    Object.assign(g.carry, below, { y: h.y + 0.3 - rigLine(g) - (g.carry.tall ?? 1.2) - 0.08 });
    Object.assign(g.hook, below, { y: g.carry.y + (g.carry.tall ?? 1.2) });
  } else Object.assign(g.hook, below, { y: h.y - 0.6 - rigLine(g) });
  if (s.tour) { board(g, s.tour); g.mood = s.mood ?? 100; g.stop = s.stop ?? 0; g.events = []; }
  if (s.ski) { g.field.phase = s.ski; if (s.ski === 'up') h.cabin = 475; else g.field.run = 0.7; }
  if (s.ice) { Object.assign(g.field, { phase: 'fly', stop: 1, ice: s.ice }); h.cabin = 35; }
  if (s.found) { const f = g.field; Object.assign(f, { phase: 'lift', begun: true, hold: f.sailor }); Object.assign(f.sailor, { x: h.x + 5, z: h.z - 7 }); }
  if (s.set) Object.assign(g.field, structuredClone(s.set));
  if (s.set?.water === 0) g.carry.mass = g.carry.dry;
  if (s.cabin) h.cabin = s.cabin;
  if (s.cleared) { g.field.phase = 'lift'; for (const o of g.field.slabs) Object.assign(o, { gone: true, t: 99 }); }
  if (s.fallen) { const p = { ...FALLEN[0], y: groundHeight(FALLEN[0].x, FALLEN[0].z) }; g.field.site = p; Object.assign(g.cargo[0], p, { home: { x: p.x, z: p.z } }); h.yaw = Math.atan2(s.fallen.x, s.fallen.z); }
  if (s.lineman) { g.field.phase = 'fly'; h.cabin = LINEMAN; }
  if (s.set?.mix && g.carry) g.carry.mass = 90 + s.set.mix;
  if (s.mix) { g.field.mix = s.mix; g.field.age = 10; }
  if (s.squall) g.time = s.squall; // a downpour is right ahead
  if (s.dug) Object.assign(g.field, { phase: 'lift', left: 75, begun: true });
  if (s.blades) { g.field.on = true; g.field.spin = 1; }
  if (s.ir) g.ir = true;
  h.wear = s.wear ?? 0;
  if (s.dead) h.engineOut = true;
  if (s.sway) g.carry.vx += s.sway;
  ready(g, v, s);
  stepRain(g, 0); // rain shows from the start
  return g;
}
