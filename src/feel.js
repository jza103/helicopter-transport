// Everything the Tune screen can change, with its range and a plain description.
// Values are stored in the units of tuning.js; ranges are in the units shown, which
// are the stored value times `scale`.
import { unitOf } from './units.js';
import { TUNE } from './tuning.js';

const DEG = 180 / Math.PI;
const p = (key, name, min, max, step, unit, about, scale = 1) => {
  const k = unit === '%' && scale === 100 ? 100 : 1; // percentages are written as shares below
  return { key, name, min: min * k, max: max * k, step: step * k, unit, about, scale };
};

export const GROUPS = [
  { id: 'hover', set: 'flight', name: 'Takeoff and hover', items: [
    p('hoverWander', 'Hover unsteadiness', 0, 5, 0.1, '°', 'How far the helicopter leans about on its own in a hover. Zero sits still.', DEG),
    p('translatingDrift', 'Sideways drift', 0, 1.2, 0.05, 'm/s²', 'The tail rotor that stops the spin also pushes you to the right. You hold it with a little left cyclic. Pilots call it translating tendency.'),
    p('pullDroop', 'Penalty for yanking the collective', 0, 4, 0.1, '', 'A fast pull asks the engine for more than it can give. The rotor slows, the nose kicks round and the liftoff goes messy.'),
    p('pullFree', 'How fast you can pull safely', 0.1, 1.5, 0.05, 'of range/s', 'Collective speed that brings no penalty. Lower means you must be gentler.'),
    p('pullLurch', 'Lurch from a yank', 0, 1.5, 0.05, '', 'How hard a yank throws the helicopter onto its right side.'),
    p('collectiveLag', 'Collective delay', 0, 0.8, 0.05, 's', 'Time for lift to follow the lever. More delay means you must think ahead.'),
    p('heaveDamping', 'Climb and sink resistance', 600, 3500, 50, '', 'Higher makes each collective position settle at a gentle climb or sink. Lower makes height harder to hold.'),
    p('groundCushion', 'Ground cushion', 0, 0.35, 0.01, '%', 'Extra lift close to the ground, from air trapped under the rotor. Pilots call it ground effect.', 100),
    p('rollover', 'Rollover lean', 10, 45, 1, '°', 'How far you can lean with one skid still on the ground before you tip over. Pilots call it dynamic rollover.', DEG),
  ] },
  { id: 'tilt', set: 'flight', name: 'Tilt and drift', items: [
    p('maxTilt', 'Most tilt', 12, 45, 1, '°', 'Lean at full stick. More tilt means harder acceleration and braking.', DEG),
    p('tiltResponse', 'Tilt quickness', 2, 11, 0.1, '', 'How eagerly it leans after the stick moves. Low feels heavy, high feels nervous.'),
    p('tiltDamping', 'Tilt steadiness', 1.5, 10, 0.1, '', 'How quickly a lean settles. Low values overshoot and wobble.'),
    p('selfLevel', 'Self-leveling', 0.15, 1, 0.05, '%', 'At 100% it levels when you let go. Lower levels more slowly and leans further for the same stick, so you must fly it back yourself. Real helicopters barely level at all.', 100),
    p('centerShift', 'Realistic stick: shift', 0, 2, 0.1, '×', 'Only with Cyclic in the middle set to As in a real helicopter: how far the place that holds you level moves with speed, wind, power and passengers.'),
    p('cyclicLag', 'Cyclic delay', 0, 0.5, 0.02, 's', 'Time for the rotor to answer the stick. More delay tempts you to over-correct.'),
    p('linearDrag', 'Drift braking', 10, 400, 5, '', 'How quickly drift dies away without you doing anything. Real helicopters have very little.'),
  ] },
  { id: 'torque', set: 'flight', name: 'Tail rotor and torque', items: [
    p('yawRate', 'Tail rotor strength', 30, 145, 1, '°/s', 'Turning speed at full left pedal with the torque balanced. Under load you have less to the left and more to the right, because torque helps.', DEG),
    p('yawQuick', 'Pedal quickness', 1, 8, 0.1, '', 'How soon the nose follows your feet. Low feels heavy: it starts turning late and stops turning late.'),
    p('tailReverse', 'Right pedal reverse push', 0, 1, 0.05, '%', 'Right pedal mostly takes tail rotor push away and lets torque swing the nose. This is how much the tail can also push the other way. It decides how well you turn right at low power.', 100),
    p('torqueYaw', 'Torque swing', 0, 3, 0.05, '', 'How hard engine torque swings the nose when assist is off. If it beats the tail rotor strength, you cannot hold heading under full load.'),
    p('torqueNeutral', 'Torque with centered pedals', 0.2, 0.8, 0.01, '%', 'The torque at which the nose stays straight without pedal. Below it you need right pedal, above it left.', 100),
    p('enginePower', 'Engine power', 300, 700, 5, 'kW', 'More power means more in hand for heavy loads and high places.', 0.001),
  ] },
  { id: 'wear', set: 'flight', name: 'Wear and repairs', items: [
    p('torqueGrace', 'Free over-torque time', 0, 20, 0.5, 's', 'How long you can sit above 100% torque before the gearbox starts to wear.'),
    p('torqueWear', 'Wear speed', 0, 4, 0.1, '×', 'How fast over-torque wears the gearbox. A fully worn one gives up a quarter of the engine power. Zero switches it off.'),
    p('scrape', 'Skid damage', 0, 3, 0.1, '×', 'Damage when a skid drags or digs in as you lift off.'),
    p('skidSlide', 'Skids may slide ahead', 4, 40, 1, 'km/h', 'How fast the skids may slide straight ahead over the ground without harm. Sideways they always scrape.', 3.6),
    p('repairRate', 'Repair speed', 1, 40, 1, '%/s', 'How fast the workshop works.'),
  ] },
  { id: 'air', set: 'flight', name: 'Air and vortex ring state', items: [
    p('translationalLift', 'Translational lift', 0, 0.4, 0.01, '%', 'Extra lift once you fly fast enough to leave your own downwash behind.', 100),
    p('vrsEnter', 'Sink rate that starts vortex ring state', 3.5, 12, 0.1, 'm/s', 'Sinking this fast with little airspeed drops you into your own downwash. Shown for an empty helicopter; heavier can sink faster.', 8.6),
    p('vrsBuild', 'How fast it develops', 0.1, 1.5, 0.05, '', 'Higher gives you less time to react.'),
    p('vrsMaxAirspeed', 'Airspeed that keeps you clear', 10, 50, 1, 'km/h', 'Above this speed vortex ring state cannot start.', 3.6),
    p('liftRoll', 'Kick at translational lift', 0, 3, 0.1, '×', 'How much the nose rises and the helicopter rolls right as you pass through about 30 km/h.'),
    p('topSpeed', 'Speed where it starts to shake', 100, 300, 5, 'km/h', 'A warning only. In a real one, the blade moving backwards runs out of air. Pilots call it retreating blade stall.', 3.6),
  ] },
  { id: 'wind', set: 'flight', name: 'Wind', items: [
    p('windScale', 'Wind strength', 0, 3, 0.1, '×', 'Multiplies whatever wind you picked on the pause screen.'),
    p('windLift', 'Rising and sinking air', 0, 2.5, 0.1, '×', 'How strongly wind climbs the side of a mountain it hits and sinks behind it.'),
    p('windRough', 'Turbulence', 0, 2.5, 0.1, '×', 'Bumps behind ridges, over crests and in the canyon.'),
    p('weathervane', 'Nose into wind', 0, 1.2, 0.05, '', 'How hard the wind turns the nose towards itself. Pilots call it weathercocking.'),
    p('tailFin', 'Tail fin at speed', 0, 1.5, 0.05, '', 'How hard the tail fin lines the nose up with where you are going. It grows with airspeed, so fast flight is steadier and a hover is not affected. Higher also makes it harder to fly sideways at speed.'),
    p('tailSlip', 'Tail rotor losing grip', 0, 1.5, 0.05, '', 'With wind from the left, low speed and high power, the nose swings right. Hold left pedal and gain speed. Pilots call it loss of tail rotor effectiveness.'),
  ] },
  { id: 'sling', set: 'flight', name: 'Sling load and mistakes', items: [
    p('lineLength', 'Line length', 6, 35, 1, 'm', 'Longer keeps you clear of trees but swings more slowly and is harder to place.'),
    p('swingDrag', 'Swing settling', 0, 0.4, 0.01, '', 'How quickly a swinging load calms down by itself.'),
    p('loadTilt', 'Load tilts the helicopter', 0, 3, 0.1, '×', 'A load hanging off to one side pulls on the belly and tips the body towards the line. Heavier loads and wider swings tip you more. Zero turns it off.', 2),
    p('hookReach', 'Hook reach', 1, 6, 0.25, 'm', 'How close the hook must be to a load to grab it.'),
    p('hookSpeed', 'Fastest hook-up', 3, 100, 1, 'km/h', 'A load can only be hooked while you and the hook move slower than this over the ground. 100 all but switches the rule off.', 3.6),
    p('cargoSoft', 'Softest knock that hurts cargo', 0.5, 6, 0.1, 'm/s', 'Loads can be set down or brushed against something up to this speed without a scratch. Sturdy loads like lumber take almost twice as much, fragile ones like fuel about a third less.'),
    p('cargoFragile', 'Fragile cargo', 0, 3, 0.1, '×', 'Damage to a load that hits the ground, a tree or a rock. A wrecked load is replaced at base. Zero turns it off.'),
    p('crewKnock', 'Speed that hurts people', 0.5, 6, 0.1, 'm/s', 'A hook or load that swings into someone on the ground faster than this knocks them down. Slower, it only pushes them aside.'),
    p('pickupGrace', 'Forgiving pickup', 0, 6, 0.5, 's', 'Bumping the ground does not hurt a load you have just hooked up, until it has hung clear of the ground for this long.'),
    p('softTouch', 'Softest landing that hurts', 1, 6, 0.1, 'm/s', 'Touching down faster than this costs condition.'),
    p('crashSpeed', 'Crash speed', 4, 16, 0.5, 'm/s', 'Hitting the ground or an obstacle faster than this is a crash.'),
  ] },
  { id: 'saw', set: 'flight', name: 'Tree saw', items: [
    p('logLine', 'Logging line length', 15, 50, 1, 'm', 'How far the hook hangs below you when logging. Longer keeps the rotor further from the trees, but the logs swing more slowly.'),
    p('logFuel', 'Least fuel for logging', 0.1, 0.5, 0.05, '×', 'How much of a full tank the crew leaves in when you have fuel pumped out. Less fuel lifts more but runs out sooner.'),
    p('sawPole', 'Saw pole length', 12, 28, 1, 'm', 'From the belly to the tip of the saw. The lowest 9 m cut. A longer pole keeps the rotor further from the wires but swings more slowly.'),
    p('sawSteady', 'Steady saw at lift-off', 0, 4, 0.1, '', 'How strongly the saw is kept from swinging in the first 5 seconds after it leaves the ground. 0 lets it swing freely if you climb without easing forward over it.'),
    p('sawTime', 'Time to cut a branch', 0.1, 2, 0.05, 's', 'How long the blades have to be in a branch. If you rush through sooner, a notch stays and the next pass goes on from there.'),
  ] },
  { id: 'lineman', set: 'flight', name: 'Live power line', items: [
    p('lineReach', 'Lineman’s reach', 0.5, 3, 0.1, 'm', 'How far the wire can be from the lineman’s hands while they work. Longer forgives more drifting. On a touch screen it is a third longer.'),
    p('bondLength', 'Bonding wire length', 0.8, 6, 0.1, 'm', 'Drift further from the wire than this and the bond breaks, which counts against your medal.'),
    p('lineWork', 'Time to mend a spot', 3, 40, 1, 's', 'How long you hold the lineman within reach at each damaged spot. Some take a fifth more or less.'),
  ] },
  { id: 'missions', set: 'flight', name: 'Fire, rescue and tours', items: [
    p('bucketSize', 'Bucket size', 200, 1000, 20, 'kg', 'Water in a full bucket. More puts out more fire but is harder to lift.'),
    p('fillRate', 'Fill speed', 40, 1000, 10, 'kg/s', 'How quickly the bucket fills when all of it is under water. Half under, it fills half as fast and only half full.'),
    p('bucketDrag', 'Water drags on the bucket', 0, 3, 0.1, '/s', 'How hard the river slows the bucket down while it is under water. Lower lets you fill it on the move.'),
    p('waterPower', 'Water strength', 0.1, 1, 0.05, '', 'How much fire each kilogram puts out. Higher means fewer trips.'),
    p('fireGrowth', 'Fire growth', 0, 2, 0.05, '%/s', 'How fast spot fires recover between drops.'),
    p('basketSpin', 'Basket spin', 0, 5, 0.1, '', 'How hard your rotor wash spins the rescue basket in a hover.'),
    p('winchSpeed', 'Winch speed', 0.4, 3, 0.1, 'm/s', 'How fast the rescue winch winds with someone in the basket. An empty basket moves half as fast again.'),
    p('sizeMatters', 'Bigger is louder and windier', 0, 2, 0.1, '×', 'How much more noise and downwash the bigger helicopters make. It matters to reindeer, the tapir, tourists, flames, snow and the rescue basket. Zero makes them all alike.'),
    p('rescueRope', 'Rescue rope length', 18, 50, 1, 'm', 'The fixed rope that carries a patient below the helicopter. Longer is calmer under the rotor but harder to place.'),
    p('discomfort', 'Patient sensitivity', 0, 3, 0.1, '×', 'How quickly spinning, swinging and rough flying wear the patient down.'),
    p('patientDrain', 'Patient worsens', 0, 2, 0.05, '%/s', 'On hospital flights: how fast the patient gets worse on their own. Rough flying adds to it.'),
    p('passengerNerves', 'Tourist sensitivity', 0, 3, 0.1, '×', 'How quickly steep leans, bumps and fast drops upset passengers on tours.'),
    p('firstTourEase', 'First tour’s patience', 1, 4, 0.25, '×', 'How much more the two tourists of the first scenic tour put up with than other passengers. 1 is the same as everybody.'),
    p('comfortGrace', 'Patience for rough flying', 0, 3, 0.1, 's', 'How long a steep lean, a bump or a spin is forgiven before passengers and patients lose comfort. The meter beside the helicopter warns before that.'),
  ] },
  { id: 'heavy', set: 'flight', name: 'The Bison: two hooks, a ramp and a giant bucket', items: [
    p('loadTurn', 'Long loads follow you', 0.4, 5, 0.1, '', 'How quickly a load on two hooks turns with the helicopter. Low makes it lag behind and swing past.'),
    p('rampTip', 'Nose drops on the ledge', 0, 8, 0.2, '', 'With only the back wheels on a ledge, the weight on them pulls the nose down. Higher needs a more careful collective.'),
    p('planeDrain', 'Plane drains', 50, 1000, 10, 'kg/s', 'How fast the sea runs out of the sunken plane once you hold it up.'),
    p('planeFast', 'Speed where the plane swings', 40, 160, 5, 'km/h', 'Any faster, and the wings of the plane below you start to lift.', 3.6),
    p('wildDeep', 'Wildfire takes more water', 1, 10, 0.5, '×', 'How much more water each place needs than in the ordinary fire job.'),
    p('wildBurn', 'Wildfire eats the forest', 0, 1, 0.02, '%/s', 'How fast forest is lost while the whole front burns.'),
    p('wildGrow', 'Wildfire recovers', 0, 2, 0.05, '%/s', 'How fast flames come back between drops.'),
    p('wildSpread', 'Wildfire spreads in', 5, 120, 1, 's', 'How long a fire takes to reach the next place along the hillside.'),
    p('wildWet', 'Wet ground lasts', 10, 300, 5, 's', 'How long a place you have put out cannot catch fire again.'),
  ] },
  { id: 'followups', set: 'flight', name: 'Hot spots, lift rope and doctor', items: [
    p('emberGrow', 'Embers heat up alone', 0, 0.5, 0.01, '%/s', 'How fast a hot spot under the ash gets hotter by itself. At 100% it bursts into flame.'),
    p('emberFan', 'Downwash fans embers', 0, 30, 0.5, '%/s', 'How fast your rotor wind heats them when you are too low and too close. The Atlas and the Bison blow harder.'),
    p('digOut', 'Digging out a hot spot', 2, 40, 1, 's', 'How long the two firefighters work while you wait on the ground.'),
    p('ropePull', 'Rope pulls back', 0, 10, 0.2, 'N/m', 'How hard the ski lift rope drags on your hook, for each meter behind you.'),
    p('ropeSag', 'Rope sags', 0, 0.2, 0.01, '%', 'How far the rope hangs through behind you. More means you have to fly higher to keep it out of the snow.', 100),
    p('ropeCatch', 'Laying the rope in a wheel', 0.5, 10, 0.5, 's', 'How long you hold the rope end over each tower.'),
    p('yardNoise', 'Baby wakes up', 0, 4, 0.1, '%/s', 'How fast the baby loses calm while a Wren is low over the yard. Louder helicopters are much worse.'),
    p('visitTime', 'Doctor’s visit', 2, 60, 1, 's', 'How long the doctor needs in the yard.'),
  ] },
  { id: 'valleyjobs', set: 'flight', name: 'Camp fire, water tank, seeding and line inspection', items: [
    p('campFire', 'Fire crawls to the camp', 0, 1.5, 0.02, 'm/s', 'How fast the fire in the canyon comes closer while all of it burns. Water slows it down.'),
    p('campGrow', 'Canyon fire recovers', 0, 2, 0.05, '%/s', 'How fast it flares up again after your water.'),
    p('highGrow', 'Mountain fire recovers', 0, 2, 0.05, '%/s', 'The same for the fire below the summit, where you bring your own water tank.'),
    p('highBurn', 'Mountain fire eats the forest', 0, 1, 0.01, '%/s', 'How fast forest is lost while all of it burns.'),
    p('tankFill', 'Hose into the tank', 0, 80, 1, 'kg/s', 'How fast the ridge crew refills the water tank.'),
    p('seedFlow', 'Seed spreader flow', 4, 40, 1, 'kg/s', 'More seed a second means you have to fly faster to avoid heaps.'),
    p('seedNeed', 'Seed needed', 2, 14, 0.5, 'kg', 'How much each 12 m square of hillside takes. The truck always holds 960 kg.'),
    p('lineScan', 'Line inspection speed', 15, 120, 5, 'km/h', 'Any faster than this and the infrared picture smears.', 3.6),
  ] },
  { id: 'truckjobs', set: 'flight', name: 'Trucks, and the model in the tree', items: [
    p('truckPace', 'Speed of the moving truck', 0, 60, 1, 'km/h', 'How fast the truck drives while you land on it. Zero lets it stand still.', 3.6),
    p('sprayFlow', 'Spray flow', 1, 12, 0.5, 'kg/s', 'How much comes out over the orchard. More lets you fly faster, but empties the tank sooner.'),
    p('tagTurn', 'Crew turns a load', 5, 90, 1, '°/s', 'How fast the ground crew turns a load that hangs low over a truck.', 180 / Math.PI),
    p('tagCalm', 'Load has to hang still', 0.4, 5, 0.1, 'm/s', 'The crew can hold the tag lines while the load moves slower than this.'),
    p('grabReach', 'Reach out of the door', 0.3, 2.5, 0.1, 'm', 'How close the hand of your passenger has to be to the model in the tree. On a touch screen it is a third longer.'),
    p('grabTime', 'Time to free the model', 0.5, 10, 0.5, 's', 'How long you hold still while they pull it out of the twigs.'),
    p('treeShake', 'Rotor wind shakes the tree', 0, 8, 0.1, '%/s', 'How fast the model works loose while you hover close. At 100% it falls.'),
  ] },
  { id: 'goats', set: 'flight', name: 'Goats', items: [
    p('goatShy', 'Goats run from', 20, 90, 1, 'm', 'How close the Wren has to come, height included, before goats run from its rotor wind. Helicopters that blow harder reach further.'),
    p('goatFaint', 'Goats fall over at', 2, 25, 0.5, 'm', 'Closer than this, a goat gets such a fright that it falls over for a few seconds.'),
    p('goatPace', 'Goat running speed', 10, 50, 1, 'km/h', 'How fast they run when you push hard.', 3.6),
    p('goatSneak', 'A goat slips away after', 5, 120, 1, 's', 'While the herd is on the move, one of them goes its own way this often, three times at most.'),
  ] },
  { id: 'joinedjobs', set: 'flight', name: 'Avalanche rescue, low flight and satellite', items: [
    p('coldDrain', 'Skier gets cold', 0, 1, 0.01, '%/s', 'How fast the skier between the two gullies gets worse until they are on board.'),
    p('bendsDrain', 'Bends get worse', 0, 1.5, 0.02, '%/s', 'How fast the diver suffers. This is the rate about 15 m above the harmless height; it grows with every meter.'),
    p('strapWork', 'Tying the straps', 2, 40, 1, 's', 'How long you balance on the ice while the engineer works on the satellite.'),
    p('icePress', 'Downwash breaks ice', 0, 40, 1, '%/s', 'How fast the ice around the satellite breaks when a big helicopter hovers too low.'),
  ] },
  { id: 'foot', set: 'flight', name: 'On foot, ground crew and rigging', items: [
    p('walkPace', 'Walking speed', 1, 14, 0.5, 'm/s', 'How fast you walk when you are out of the helicopter.'),
    p('carryPace', 'Speed with a box', 0.2, 1, 0.05, '×', 'How fast you walk with a box in your arms, compared to without.'),
    p('armTime', 'Arms get tired after', 4, 60, 1, 's', 'How long you can carry an 18 kg box before you have to set it down. A heavier one tires you sooner.'),
    p('boxSlide', 'Loose boxes slide', 0, 3, 0.1, '×', 'How easily a box in the cabin slides about when you lean and it is not strapped tight.'),
    p('crewSees', 'Ground crew waves from', 40, 400, 10, 'm', 'How close you have to be before the ground crew at a load starts to signal.'),
    p('craneSpeed', 'Crane speed', 0.2, 2, 0.1, 'm/s', 'Rigging yard: how fast the cranes lift and lower.'),
    p('craneLimit', 'What one crane lifts', 900, 2000, 10, 'kg', 'Rigging yard: with two cranes on one load, neither may carry more than this.'),
    p('slipTilt', 'Tilt where a load slips', 5, 60, 1, '°', 'A load you rigged yourself starts to slide out of its straps when it hangs further off level than this.'),
    p('slipTime', 'Time until it slips out', 1, 30, 1, 's', 'How long you have to set the load down once it starts to slide.'),
    p('flatStrap', 'Straps too flat', 0, 70, 1, '°', 'Short straps pull in from the sides. Below this angle they crush the load. 0 switches that off.'),
  ] },
  { id: 'calls', set: 'flight', name: 'Radio calls and people in the valley', items: [
    p('callPause', 'Quiet before a call', 2, 120, 1, 's', 'How long the radio stays quiet between two calls while you have no job.'),
    p('callRings', 'Button answers a call for', 5, 60, 1, 's', 'How long the main button takes the job after a call. Later you find the call in the notebook.'),
    p('noticeFrom', 'Notice people from', 50, 400, 10, 'm', 'How close you fly to somebody who needs help before you notice them.'),
    p('missedAfter', 'Mention what you missed', 30, 1200, 10, 's', 'How long you fly about before the radio mentions somebody you have not noticed yet.'),
  ] },
  { id: 'school', set: 'flight', name: 'Flight school', items: [
    p('schoolStrict', 'Strictness', 0.3, 3, 0.1, '×', 'How quickly a lesson takes points away once you miss full marks. Lower forgives more.'),
  ] },
  { id: 'student', set: 'flight', name: 'Flying as an instructor', items: [
    p('studentPace', 'Mistakes grow', 0.3, 3, 0.1, '×', 'How fast a small mistake of your student turns into a dangerous one. Lower gives you more time.'),
    p('studentRest', 'Rest between mistakes', 1, 15, 0.5, 's', 'First lesson: how long your student flies well before the next mistake.'),
    p('studentListens', 'Time to react', 0, 4, 0.1, 's', 'How long your student needs to do what you said.'),
  ] },
  { id: 'night', set: 'flight', name: 'Searchlight, ship and orchard', items: [
    p('lampWidth', 'Searchlight width', 5, 30, 1, '°', 'How wide the beam is. Wider is easier to keep on a target.'),
    p('lampRange', 'Searchlight reach', 80, 500, 10, 'm', 'The light is bright up close and too weak to use a little past this distance.'),
    p('lampDiffer', 'Each helicopter has its own light', 0, 1.5, 0.1, '×', 'The Wren has a narrow beam that reaches far, the Mule a wide floodlight that does not. Zero gives them all the same light.'),
    p('spotHold', 'Light on a warm shape', 0.5, 8, 0.5, 's', 'Night search: how long the light has to rest on something before you can tell what it is.'),
    p('findHold', 'Light on a hidden thing', 0.5, 8, 0.5, 's', 'How long you hold the light on something hidden until you have found it.'),
    p('teamTime', 'Ground team walk', 15, 120, 5, 's', 'Night search: how long you hold the light before the team reaches the hiker.'),
    p('carSpeed', 'Getaway car speed', 30, 130, 1, 'km/h', 'How fast the car flees through the city streets.', 3.6),
    p('chaseTime', 'Length of the chase', 30, 240, 5, 's', 'How long the light has to be on the suspect before the patrol catches them.'),
    p('shipSpeed', 'Ship speed', 0, 40, 1, 'km/h', 'How fast the freighter sails while you set the harbor pilot down on it. Faster is harder to match.', 3.6),
    p('shipHeave', 'Ship heave', 0, 2.5, 0.1, 'm', 'How far the ship’s deck rises and falls in the swell. Zero keeps it still.'),
    p('frostChill', 'Creeping cold', 0.01, 0.12, 0.005, '°/s', 'How fast the orchard cools down.'),
    p('washWarm', 'Warm air pushed down', 0.2, 3, 0.1, '°/s', 'How fast trees warm up right under your rotor.'),
    p('frostTime', 'Time until sunrise', 60, 400, 10, 's', 'How long the orchard needs protecting.'),
    p('layerLow', 'Warm layer, lowest', 10, 40, 1, 'm', 'The lowest height above the ground where the layer of warm air can sit.'),
    p('layerHigh', 'Warm layer, highest', 10, 60, 1, 'm', 'The highest it can sit. Set both the same to keep it at one height.'),
    p('layerThick', 'Warm layer thickness', 4, 25, 1, 'm', 'How far above or below its middle you can be before the air is too cold to help. Thicker is easier.'),
    p('layerDrift', 'Warm layer movement', 0, 1.5, 0.05, 'm/s', 'How fast the layer rises or sinks when it moves. Zero keeps it still.'),
  ] },
  { id: 'city', set: 'flight', name: 'Organ courier and news camera', items: [
    p('organDrain', 'Organs lose freshness', 0, 1, 0.02, '%/s', 'How fast a donor organ gets worse in its cold box. A hard landing adds to it.'),
    p('coldWater', 'Sailor gets cold', 0, 1, 0.02, '%/s', 'How fast someone in the sea loses body warmth. Once they are out of the water it is a quarter of that.'),
    p('roofHolds', 'Hospital roofs carry', 1000, 5000, 100, 'kg', 'The most weight a hospital roof in the city can take. A heavier helicopter has to hold up the rest with its rotor.'),
    p('steadyShot', 'Camera forgives', 0.15, 0.8, 0.05, 'rad', 'How far you can lean before the news picture counts as shaky. Turning quickly shakes it too.'),
  ] },
  { id: 'floats', set: 'flight', name: 'Floats and rescues at sea', items: [
    p('floatFast', 'Safe speed on the water', 2, 20, 0.5, 'knots', 'Any faster, and floats that carry weight start to dig in. Keep the power on and the nose a little up until you are slower than this.', 1.944),
    p('floatDig', 'Floats dig in', 0, 3, 0.1, '×', 'How quickly too much speed, sliding sideways or a wave from the side pushes the floats under. Zero makes them safe at any speed.'),
    p('floatRights', 'Floats come back up', 0.05, 1, 0.05, '/s', 'How quickly floats that were digging in recover.'),
    p('floatPlow', 'Water slows you down', 0.1, 2, 0.05, '/s', 'How hard the water brakes the helicopter once its weight is on the floats.'),
    p('floatMass', 'Floats weigh', 0, 300, 5, 'kg', 'Weight of the floats. It comes off what the Mule can lift.'),
    p('floatDrag', 'Floats drag in the air', 0, 4, 0.1, 'm²', 'How much the floats slow the Mule down in flight.'),
    p('swellHeight', 'Height of the waves', 0, 2, 0.1, '×', 'How high the sea runs on the coast guard jobs. Zero makes it flat.'),
    p('seaChill', 'People in the sea get cold', 0, 1, 0.02, '%/s', 'How fast warmth is lost while everybody is still in the water. It slows down with each person you pick up.'),
    p('seaBoard', 'Climbing aboard', 0.5, 10, 0.5, 's', 'How long each person needs to climb from the water onto the floats.'),
    p('saltLoss', 'Salt takes engine power', 0, 0.45, 0.01, '%', 'How much power the engine loses on the flight where it swallows sea spray. Below about 25% you can hover again.', 100),
  ] },
  { id: 'snow', set: 'flight', name: 'Snow, ice and reindeer', items: [
    p('herdShy', 'Reindeer notice you at', 30, 150, 5, 'm', 'How close you have to come before the herd walks away from you. Height counts too.'),
    p('herdPanic', 'Reindeer panic at', 10, 60, 2, 'm', 'Closer than this, the herd panics, scatters and loses calm.'),
    p('iceWork', 'Drilling through the ice', 3, 30, 1, 's', 'How long you hold the skids lightly on the ice while the scientists drill.'),
    p('whiteout', 'Whiteout', 0, 2, 0.1, '×', 'How thick the snow is that your rotor blows up near the ground. Zero switches whiteouts off.'),
    p('snowClear', 'Snow blows clear in', 3, 40, 1, 's', 'How long a low hover takes to blow the loose snow off one spot. After that you can see the ground again.'),
    p('boltTime', 'Bolting a lift tower', 1, 12, 0.5, 's', 'How long you hold a tower on its footing while the crew bolts it down.'),
    p('fuse', 'Avalanche charge fuse', 4, 25, 1, 's', 'Time between dropping a charge and the blast. Shorter leaves less time to get clear.'),
    p('blastSafe', 'Safe distance from a blast', 20, 120, 5, 'm', 'Any closer than this and the blast counts against your medal. Within half of it, the helicopter is damaged.'),
    p('airDrain', 'Buried skier weakens', 0, 1, 0.05, '%/s', 'How fast someone under the snow gets worse until the team has dug them out.'),
  ] },
  { id: 'jungle', set: 'flight', name: 'Jungle', items: [
    p('rainThick', 'Rain blocks the view', 0, 1.5, 0.1, '×', 'How little you can see in a downpour. Zero leaves the view clear.'),
    p('rainSink', 'Rain pushes down', 0, 5, 0.1, 'm/s', 'How fast the air sinks in the middle of a downpour. It has no effect with the wind switched off.'),
    p('scanLow', 'Scanner works from', 30, 80, 5, 'm', 'The lowest height above the ground at which the laser scanner sees through the leaves.'),
    p('scanHigh', 'Scanner works up to', 80, 150, 5, 'm', 'The highest height above the ground at which the scanner still gets a clean picture.'),
    p('scanFast', 'Scanner’s top speed', 10, 40, 1, 'm/s', 'Fly faster than this and the scan has gaps.'),
    p('tapirWakes', 'Tapir wakes by itself', 0, 0.5, 0.02, '%/s', 'How fast the sleeping tapir wakes up even when the net hangs perfectly still.'),
    p('tapirRock', 'Swinging wakes the tapir', 0, 3, 0.1, '×', 'How much a swinging net, bumps and rough flying wake it.'),
    p('floodTime', 'Flood takes the village in', 300, 1800, 30, 's', 'How long the people have until the last dry ground is gone. Three trips have to fit.'),
    p('iceMelt', 'Ice melts', 0, 1, 0.05, '%/s', 'How fast the ice around the medicine melts in the heat by the river. It melts slower higher up and in the rain.'),
    p('pourRate', 'Concrete pours', 30, 300, 5, 'kg/s', 'How fast the skip fills under the mixer and empties over a pier. Slower means a longer steady hover.'),
    p('concreteSets', 'Concrete sets in', 40, 300, 10, 's', 'How long you have from the mixer until the concrete in the skip is hard and wasted.'),
  ] },
  // The device tabs of the Controls screen, one group for each part of the controls (SECTIONS in menu.js).
  { id: 'flying', set: 'feel', name: 'Flying', items: [] },
  { id: 'screen', set: 'feel', name: 'On screen', items: [
    p('messageTime', 'Messages stay for', 0.5, 3, 0.1, '×', 'How long pop-up messages stay on screen. Every message is also kept under Pause, Messages.'),
  ] },
  { id: 'camera', set: 'feel', name: 'Camera', items: [] },
  { id: 'slingview', set: 'feel', name: 'Sling view', items: [
    p('slingSize', 'Sling view size', 0.7, 1.6, 0.05, '%', 'How big the second view is on screen. Small screens limit it.', 100),
    p('slingWidth', 'Game camera: width of view', 3, 14, 0.5, 'm', 'How much shows to each side of the load. Lower zooms in on the load, higher shows more of what is around it.'),
    p('slingAngle', 'Game camera: angle', 0, 70, 5, '°', 'Zero looks straight down from under the helicopter. Higher swings the camera back behind the load, so you can see how far it is from the ground.'),
    p('mirrorWide', 'Mirror: how much it shows', 30, 110, 5, '°', 'A rounder mirror shows more, but makes the load look smaller and further away.'),
    p('mirrorTilt', 'Mirror: tilt', 0, 60, 1, '°', 'Zero faces straight down. Higher tilts it back towards the skids and belly. Forward is down in the mirror, and it leans with the helicopter.'),
  ] },
  { id: 'padcyclic', set: 'feel', name: 'Cyclic', curves: [['Cyclic', 'padCyclic']], items: [
    p('padCyclicSens', 'Cyclic sensitivity', 0.2, 1.5, 0.05, '%', 'Output at full stick. Below 100% you never reach full tilt.', 100),
    p('padCyclicCurve', 'Cyclic curve', 1, 4, 0.1, '', '1 is a straight line. Higher is finer near the center and steeper at the edge.'),
    p('padCyclicDead', 'Cyclic dead zone', 0, 0.4, 0.01, '%', 'Stick movement near the center that is ignored. Raise it if the helicopter drifts with the stick released.', 100),
    p('padSmooth', 'Stick smoothing', 0, 0.5, 0.02, 's', 'Softens quick cyclic movements. Too much feels laggy.'),
    p('padTrimStep', 'D-pad trim speed', 0.05, 1, 0.05, '/s', 'How fast the D-pad nudges the cyclic trim.'),
  ] },
  { id: 'padpedals', set: 'feel', name: 'Tail rotor', curves: [['Tail rotor', 'padPedal']], items: [
    p('padPedalSens', 'Tail rotor sensitivity', 0.2, 1.5, 0.05, '%', 'Output with the trigger fully pulled.', 100),
    p('padPedalCurve', 'Tail rotor curve', 1, 4, 0.1, '', '1 is a straight line. Higher is finer for small pulls.'),
    p('padPedalDead', 'Tail rotor dead zone', 0, 0.4, 0.01, '%', 'Trigger travel that is ignored at the start of the pull.', 100),
    p('padPedalRamp', 'Tail rotor on buttons', 0.5, 8, 0.1, '/s', 'Only when the tail rotor is on plain buttons: how fast pedal builds while you hold one.'),
    p('padPedalStep', 'D-pad tail rotor speed', 0.02, 1, 0.02, '/s', 'How fast D-pad left and right nudge the tail rotor. Low is best for tiny corrections.'),
  ] },
  { id: 'padlever', set: 'feel', name: 'Collective', curves: [['Collective', 'padLever']], items: [
    p('padLeverSens', 'Collective speed', 0.1, 1.5, 0.05, 'of range/s', 'How fast the collective moves at full input. One second at 1 takes it from bottom to top.'),
    p('padLeverCurve', 'Collective curve', 1, 4, 0.1, '', 'Only for triggers and sticks. Higher is finer for small inputs.'),
    p('padLeverDead', 'Collective dead zone', 0, 0.4, 0.01, '%', 'Only for triggers and sticks.', 100),
    p('padLeverStart', 'Bumper tap size', 0.02, 0.6, 0.02, 'of range/s', 'Only for buttons: collective speed at the moment you press. Lower gives finer taps.'),
    p('padLeverRamp', 'Bumper build-up', 0, 3, 0.1, 's', 'Only for buttons: how long you hold before the collective reaches full speed.'),
  ] },
  { id: 'padcamera', set: 'feel', name: 'Camera', items: [
    p('lookSpeed', 'Camera speed', 0.5, 6, 0.1, '', 'How fast the camera turns at full stick.'),
    p('lookCurve', 'Camera curve', 1, 4, 0.1, '', 'Higher is slower near the center.'),
  ] },
  { id: 'triggers', set: 'feel', name: 'Triggers', items: [
    p('triggerForce', 'Trigger pressure', 0, 1, 0.05, '%', 'How hard the triggers push against your finger while they fly the tail rotor. It stiffens as you pull. Zero lets them move freely.', 100),
    p('triggerLink', 'Linked triggers', 0, 1, 0.05, '%', 'Real pedals are joined, so pushing one moves the other. This is how much pulling one trigger stiffens the other.', 100),
  ] },
  { id: 'assist', set: 'feel', name: 'Flying help', items: [] },
  { id: 'touch', set: 'feel', name: 'Touch', curves: [['Cyclic', 'touchCyclic'], ['Tail rotor', 'touchPedal']], items: [
    p('touchCyclicSens', 'Cyclic sensitivity', 0.2, 1.5, 0.05, '%', 'Output with your thumb at the edge of the circle.', 100),
    p('touchCyclicCurve', 'Cyclic curve', 1, 4, 0.1, '', '1 is a straight line. Higher is finer near the center.'),
    p('touchCyclicDead', 'Cyclic dead zone', 0, 0.4, 0.01, '%', 'Thumb movement near the center that is ignored.', 100),
    p('touchReach', 'Thumb travel', 40, 140, 2, 'px', 'Distance from the center to full cyclic or pedal. Longer is more precise.'),
    p('touchLeverFine', 'Collective, slow slide', 150, 1200, 10, 'px', 'Thumb travel for the full collective range when you move slowly. Longer is finer.'),
    p('touchLeverFast', 'Collective, quick swipe', 80, 800, 10, 'px', 'Thumb travel for the full range when you swipe fast. Set it equal to the slow slide to switch this off.'),
    p('touchPedalSens', 'Tail rotor sensitivity', 0.2, 1.5, 0.05, '%', 'Pedal with your thumb fully sideways.', 100),
    p('touchPedalCurve', 'Tail rotor curve', 1, 4, 0.1, '', 'Higher is finer for small sideways movements.'),
    p('touchPedalDead', 'Tail rotor dead zone', 0, 0.6, 0.02, '%', 'Sideways movement that is ignored, so sliding the collective does not turn you.', 100),
  ] },
  { id: 'keys', set: 'feel', name: 'Keyboard', items: [
    p('keyCyclicSens', 'Cyclic strength', 0.2, 1, 0.05, '%', 'Cyclic while an arrow key is held.', 100),
    p('keyCyclicRamp', 'Cyclic and pedal build-up', 0.5, 8, 0.1, '/s', 'How fast cyclic and pedal grow while a key is held.'),
    p('keyCyclicBack', 'Return to center', 0.5, 12, 0.1, '/s', 'How fast they return when you let go.'),
    p('keyLeverSens', 'Collective speed', 0.05, 1, 0.01, 'of range/s', 'How fast W and S move the collective.'),
  ] },
  { id: 'vrpresets', set: 'feel', name: 'Control presets', items: [] }, // drawn by menu.js from presets.js
  { id: 'vrcyclic', set: 'feel', name: 'Cyclic', items: [
    p('vrReach', 'Cyclic: hand travel for full stick', 5, 30, 1, 'cm', 'How far you move your hand, forward or to a side, for full cyclic. Longer is finer. In a Black Hawk it is about 13 cm.', 100),
    p('vrTilt', 'Cyclic by wrist: lean for full stick', 10, 60, 1, '°', 'Only when the cyclic follows your wrist: how far you lean it for full cyclic. More is finer.'),
    p('vrSlide', 'Cyclic by wrist: moving your hand counts', 0, 1, 0.05, '%', 'Only when the cyclic follows your wrist: how much moving your whole hand counts as well.', 100),
    p('vrCyclicCurve', 'Cyclic curve', 1, 4, 0.1, '', '1 is a straight line. Higher is finer near the center.'),
    p('vrSteady', 'Steady hand: slow moves are finer', 1, 6, 0.5, '×', 'How much finer the cyclic answers while your hand moves slowly, wherever you hold the stick. 1 is off. The stick may then lag a little behind your hand, and catches up during your next big move.'),
    p('vrSteadyFrom', 'Steady hand: normal again from', 8, 80, 1, 'cm/s', 'How fast your hand has to move for the stick to follow it fully. Up to a quarter of this speed it is at its finest. Lower if braking and turning feel slow, higher if small corrections are still too strong.', 100),
    p('vrCyclicDead', 'Cyclic dead zone', 0, 0.3, 0.01, '%', 'Movement near the center that is ignored.', 100),
    p('vrSmooth', 'Cyclic smoothing', 0, 0.3, 0.01, 's', 'Softens shaky hands. Too much feels laggy.'),
    p('vrStickHigh', 'Cyclic: height', -30, 30, 1, 'cm', 'Moves the stick up or down.', 100),
    p('vrStickFeel', 'Cyclic: forces you feel', 0, 2, 0.1, '%', 'How strongly the controller stands in for the forces on a real stick: a light rub where friction holds it, or taps that get faster as the spring of force trim stretches. Zero is off.', 100),
  ] },
  { id: 'vrpedals', set: 'feel', name: 'Pedals', items: [
    p('vrTwist', 'Pedals: twist for full pedal', 15, 70, 1, '°', 'How far you twist the stick, like a jar lid, for full tail rotor. More is finer.'),
    p('vrTwistDead', 'Pedals: twist that is ignored', 0, 15, 0.5, '°', 'Keeps the nose still while you only move the stick.'),
    p('vrTwistCurve', 'Pedal curve', 1, 4, 0.1, '', '1 is a straight line. Higher is finer for small twists.'),
    p('vrPedalTrim', 'Pedal trim speed', 0.02, 1, 0.02, '/s', 'How fast the thumbstick of the hand on the collective trims the pedals.'),
  ] },
  { id: 'vrlever', set: 'feel', name: 'Collective', items: [
    p('vrTravel', 'Collective: travel', 12, 50, 1, 'cm', 'How far you pull from the bottom to full collective. Longer is finer.', 100),
    p('vrLeverDead', 'Collective: dead zone', 0, 2, 0.1, 'cm', 'How far your hand may move before the collective follows. It keeps the collective still in a hand that is not. Too much feels loose.', 100),
    p('vrLeverHigh', 'Collective: height', -30, 30, 1, 'cm', 'Moves the collective up or down to suit your chair and arms. The orange buttons beside it do the same.', 100),
  ] },
  { id: 'vrhands', set: 'feel', name: 'Hands and buttons', items: [
    p('vrHaptic', 'Vibration', 0, 2.5, 0.1, '%', 'How strongly the controllers shake: clicks as controls move, stops, buttons and warnings. In the cockpit: hold Y on the collective and move its thumbstick.', 100),
  ] },
  { id: 'vrseat', set: 'feel', name: 'Seat, screens and light', items: [
    p('vrSeatUp', 'Seat: height', -30, 30, 1, 'cm', 'Raises or lowers you in the cockpit. The blue buttons beside the collective do the same.', 100),
    p('vrSeatBack', 'Seat: back', -30, 30, 1, 'cm', 'Moves you away from the panel, or closer to it.', 100),
    p('vrScreen', 'Second screen: size', 0.6, 1.6, 0.1, '%', 'How large the screen beside the panel is. It is only there while it has something to show.', 100),
    p('vrAimSpeed', 'Light and camera: turning speed', 10, 180, 5, '°/s', 'How fast the light or camera turns at full thumbstick, with the trigger on the collective pulled. A light push is much slower.'),
  ] },
  { id: 'vrmirror', set: 'feel', name: 'Mirror', items: [
    p('vrMirrorUp', 'Mirror: tilt', -40, 40, 1, '°', 'Turns the mirror outside up or down. Zero shows the belly and what hangs below. The blue knob in the cockpit does the same.'),
    p('vrMirrorSide', 'Mirror: turn', -40, 40, 1, '°', 'Turns the mirror outside to the left or right.'),
    p('vrMirrorWide', 'Mirror: how much it shows', 30, 110, 5, '°', 'A rounder mirror shows more, but makes the load look smaller and further away.'),
  ] },
  { id: 'vrfoot', set: 'feel', name: 'On foot', items: [
    p('vrTurn', 'On foot: turning speed', 45, 540, 15, '°/s', 'How fast you turn at full thumbstick when you walk around.'),
    p('vrTurnCurve', 'On foot: turning curve', 1, 4, 0.1, '', '1 is a straight line. Higher turns slower for a small push, and as fast at full.'),
  ] },
];

export const FEEL_DEFAULTS = {
  padCyclicSens: 1, padCyclicCurve: 1.5, padCyclicDead: 0.12, padPedalSens: 1, padPedalCurve: 2.2, padPedalDead: 0.02, padPedalRamp: 2.4, triggerForce: 0.7, triggerLink: 0.7,
  padLeverSens: 0.42, padLeverCurve: 1.5, padLeverDead: 0.05, padLeverStart: 0.1, padLeverRamp: 0.9, padSmooth: 0, padTrimStep: 0.3, padPedalStep: 0.16, lookSpeed: 2.4, lookCurve: 1.5,
  touchCyclicSens: 1, touchCyclicCurve: 1.8, touchCyclicDead: 0, touchReach: 96, touchLeverFine: 520, touchLeverFast: 190, touchPedalSens: 1, touchPedalCurve: 1.5, touchPedalDead: 0.3,
  vrReach: 0.12, vrTurn: 240, vrTurnCurve: 1.5, vrTilt: 28, vrSlide: 0.4, vrCyclicCurve: 1.3, vrCyclicDead: 0.02, vrSmooth: 0.04, vrSteady: 1, vrSteadyFrom: 0.25, vrStickFeel: 1, vrTwist: 35, vrTwistDead: 4, vrTwistCurve: 1.4, vrPedalTrim: 0.2, vrAimSpeed: 60, vrTravel: 0.28, vrLeverDead: 0, vrScreen: 1, vrLeverHigh: 0, vrStickHigh: 0, vrSeatUp: 0, vrSeatBack: 0, vrMirrorUp: 0, vrMirrorSide: 0, vrMirrorWide: 60, vrHaptic: 1.2,
  messageTime: 1, slingSize: 1, slingWidth: 6.5, slingAngle: 0, mirrorWide: 60, mirrorTilt: 22,
  keyCyclicSens: 1, keyCyclicRamp: 1.8, keyCyclicBack: 5, keyLeverSens: 0.26,
};
/** Held part way: a trigger or half a stick. A button is only on or off. */
const analog = token => /^(a|b6$|b7$)/.test(token ?? '');
const pedalsAnalog = s => analog(s.bind.pedalL) && analog(s.bind.pedalR);
/**
 * When a setting does anything, going by the other choices. One that does nothing is left off every screen; its value
 * is kept. A setting that is not listed always counts. `now.vr`: the headset is on. `now.dual`: a DualSense is connected.
 */
const WHEN = {
  centerShift: s => s.realCenter,
  noseCue: (s, now) => !now.vr, cockpitLevel: (s, now) => !now.vr, invertX: (s, now) => !now.vr, invertY: (s, now) => !now.vr,
  slingMirror: (s, now) => s.slingView && !now.vr, // the cockpit screen has no mirror
  slingSize: (s, now) => s.slingView && !now.vr,
  slingWidth: (s, now) => s.slingView && (now.vr || !s.slingMirror), slingAngle: (s, now) => s.slingView && (now.vr || !s.slingMirror),
  mirrorWide: (s, now) => s.slingView && s.slingMirror && !now.vr, mirrorTilt: (s, now) => s.slingView && s.slingMirror && !now.vr,
  dpadPedals: s => !s.assistPad, padPedalStep: s => !s.assistPad && s.dpadPedals,
  padPedalCurve: pedalsAnalog, padPedalDead: pedalsAnalog, padPedalRamp: s => !pedalsAnalog(s),
  padLeverCurve: s => analog(s.bind.colUp) || analog(s.bind.colDown), padLeverDead: s => analog(s.bind.colUp) || analog(s.bind.colDown),
  padLeverStart: s => !(analog(s.bind.colUp) && analog(s.bind.colDown)), padLeverRamp: s => !(analog(s.bind.colUp) && analog(s.bind.colDown)),
  triggerForce: (s, now) => now.dual && s.bind.pedalL === 'b6' && s.bind.pedalR === 'b7',
  triggerLink: (s, now) => now.dual && s.bind.pedalL === 'b6' && s.bind.pedalR === 'b7',
  vrReach: s => !s.vrWrist, vrTilt: s => s.vrWrist, vrSlide: s => s.vrWrist,
  vrSteadyFrom: s => s.tune.feel.vrSteady > 1,
  vrStickFeel: s => s.tune.feel.vrHaptic > 0,
  vrPedalTrim: s => !s.assistVR,
  vrTurn: s => !s.vrSnap, vrTurnCurve: s => !s.vrSnap,
  vrMirrorUp: s => s.vrMirror, vrMirrorSide: s => s.vrMirror, vrMirrorWide: s => s.vrMirror,
};
export const applies = (key, settings, now = {}) => !WHEN[key] || !!WHEN[key](settings, now);

const items = GROUPS.flatMap(g => g.items.map(i => ({ ...i, set: g.set })));
export const DEFAULTS = {
  flight: Object.fromEntries(items.filter(i => i.set === 'flight').map(i => [i.key, TUNE[i.key]])),
  feel: FEEL_DEFAULTS,
};

// Presets change only how the helicopter flies, never your controls.
export const PRESETS = [
  { id: 'relaxed', name: 'Relaxed', about: 'Steady hover, little drift, forgiving takeoffs.', flight: {
    hoverWander: 0.004, translatingDrift: 0, pullDroop: 0.4, pullFree: 0.8, pullLurch: 0.2, collectiveLag: 0.05, heaveDamping: 2000, rollover: 0.6,
    maxTilt: 0.4, tiltDamping: 5, linearDrag: 160, torqueYaw: 0.7, vrsEnter: 0.95, vrsBuild: 0.25, selfLevel: 1, cyclicLag: 0.04, weathervane: 0.15, tailFin: 0.9, tailSlip: 0.2, torqueWear: 0.5, scrape: 0.5, windScale: 0.5, swingDrag: 0.14 } },
  { id: 'balanced', name: 'Balanced', about: 'The default. Hovering and smooth takeoffs take some practice.', flight: {} },
  { id: 'demanding', name: 'Demanding', about: 'Barely levels itself, drifts freely and punishes rough hands.', flight: {
    hoverWander: 0.035, translatingDrift: 0.6, pullDroop: 2.4, pullFree: 0.3, pullLurch: 0.7, collectiveLag: 0.25, heaveDamping: 1250, rollover: 0.24,
    selfLevel: 0.2, cyclicLag: 0.16, weathervane: 0.5, tailFin: 0.4, tailSlip: 0.9, linearDrag: 30, torqueYaw: 1.4, vrsEnter: 0.64, vrsBuild: 0.6, windScale: 1.5, swingDrag: 0.04 } },
];

export const freshTune = () => ({ flight: { ...DEFAULTS.flight }, feel: { ...DEFAULTS.feel } });

// Keeps known keys, in range. Anything else falls back to the default.
export function cleanTune(saved) {
  const out = freshTune();
  for (const i of items) {
    const v = saved?.[i.set]?.[i.key];
    if (typeof v === 'number' && Number.isFinite(v)) out[i.set][i.key] = Math.min(i.max / i.scale, Math.max(i.min / i.scale, v));
  }
  return out;
}
// Only what differs from the defaults, so better defaults still reach old saves.
export function changedOnly(tune) {
  const out = { flight: {}, feel: {} };
  for (const i of items) if (tune[i.set][i.key] !== DEFAULTS[i.set][i.key]) out[i.set][i.key] = tune[i.set][i.key];
  return out;
}
export const applyFlight = tune => Object.assign(TUNE, tune.flight);
export function usePreset(tune, id) { tune.flight = { ...DEFAULTS.flight, ...PRESETS.find(p => p.id === id).flight }; }
export const presetOf = tune => PRESETS.find(p => Object.keys(DEFAULTS.flight).every(k => tune.flight[k] === (p.flight[k] ?? DEFAULTS.flight[k])))?.id ?? 'custom';

/** A value as its slider shows it, in the player's units. */
export function show(item, v) {
  const [unit, k] = unitOf(item.unit, `${item.name} ${item.about}`), n = v * item.scale * k, digits = Math.min(2, Math.max(0, -Math.floor(Math.log10(item.step * k) + 1e-9)));
  return n.toFixed(digits) + (unit ? (/^[°%×]/.test(unit) ? '' : ' ') + unit : '');
}

/** Stick or trigger travel to output: dead zone, then curve, then sensitivity. */
export function respond(v, sens, curve, dead) {
  const a = Math.abs(v);
  if (a <= dead) return 0;
  return Math.sign(v) * Math.min(1, ((a - dead) / (1 - dead)) ** curve * sens);
}
export const respondAs = (feel, name, v) => respond(v, name === 'padLever' ? 1 : feel[name + 'Sens'], feel[name + 'Curve'], feel[name + 'Dead']);
