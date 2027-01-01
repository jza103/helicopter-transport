// Every number that changes how the helicopter flies lives here. SI units.
// The Tune screen changes the ones listed in feel.js while the game runs.
export const TUNE = {
  gravity: 9.81,
  airDensity: 1.15,

  // Helicopter
  emptyMass: 1300,
  fuelMax: 300, // kg
  rotorRadius: 5.35,
  rotorHeight: 3, // rotor above the skids
  fullThrust: 26500, // N at sea level hover with the collective at 100% and normal rotor speed
  heaveDamping: 1550, // N per m/s; makes each collective position settle at a climb rate
  translationalLift: 0.18, // extra thrust at the same collective once clear of your own downwash
  liftFrom: 6, // m/s of airspeed where translational lift starts (12 knots)
  liftRoll: 1, // strength of the nose-up and right roll on the way through
  liftFull: 12, // m/s where all of it has arrived (23 knots)
  maxTilt: 0.46, // rad
  tiltResponse: 5.5, // higher follows the stick faster
  tiltDamping: 4.2,
  selfLevel: 0.5, // 1: the stick sets a tilt. Lower: the stick sets how fast it keeps tilting
  centerShift: 1, // with the realistic middle of the stick: how far the place that holds you level moves
  hoverWander: 0.018, // rad of slow, random lean while hovering
  translatingDrift: 0.3, // m/s2 of sideways push from the tail rotor at full torque
  cyclicLag: 0.1, // s for the rotor to answer the stick
  collectiveLag: 0.15, // s for the blades to follow the lever
  pullDroop: 1.6, // extra torque when the collective is pulled up faster than pullFree
  pullFree: 0.4, // share of the full range per second that costs nothing
  pullLurch: 0.5, // rad of sideways lean asked for by that extra torque
  groundCushion: 0.13, // extra lift with the skids on the ground
  rollover: 0.3, // rad of lean on one skid before it tips over
  yawRate: 1.15, // rad/s
  yawQuick: 3.5, // per second; how soon the nose follows the pedals
  linearDrag: 55, // N per m/s
  flatPlateArea: 2.2, // m2

  // Torque reaction. The main rotor turns anticlockwise seen from above, so more
  // torque swings the nose right and the pilot holds it with the left pedal.
  torqueYaw: 1.15, // rad/s of swing per 100% torque away from neutral
  torqueNeutral: 0.45, // torque where centred pedals fly straight

  tailReverse: 0.25, // push the tail rotor can make the other way, as a share of its most
  weathervane: 0.35, // rad/s the wind turns the nose towards itself
  tailFin: 0.6, // rad/s the fin turns the nose towards the flight path, flying fully sideways at 20 m/s; grows with speed squared
  tailSlip: 0.5, // rad/s of right swing when the tail rotor loses its bite

  // Engine
  enginePower: 405e3, // W at base height
  altitudeLoss: 2200, // power falls to zero at this height; far lower than real life, on purpose
  profilePower: 75e3,
  inducedLoss: 1.15,
  torqueGrace: 5, // s above the limit before wear starts
  torqueWear: 1,
  rotorEnergy: 480, // J per kg stored in the turning rotor, used in autorotation
  topSpeed: 58, // m/s where the retreating blade starts to stall
  fuelPerJoule: 9.5e-7, // about 12 times real burn, so range matters in a small map

  // Vortex ring state. Descent is measured against the rotor's own downwash.
  vrsEnter: 0.72, // about 6 m/s (1200 ft/min) for a typical load
  vrsLeave: 1.7,
  vrsMaxAirspeed: 7, // m/s; faster than this, the rotor is in clean air
  vrsBuild: 0.4, // per second, so it takes about 2.5 s to develop
  vrsClear: 1.3,

  // Sling
  lineLength: 14,
  hookMass: 40,
  lineStiffness: 120, // per kg carried
  lineDamping: 9,
  swingDrag: 0.06, // per second
  hookReach: 3,
  hookSpeed: 10 / 3.6, // m/s over the ground; any faster and a load cannot be hooked
  cargoSoft: 2.5, // m/s a load can hit something without damage
  cargoFragile: 1,
  crewKnock: 1.5, // m/s of a hook or load that hurts someone
  pickupGrace: 2, // s clear of the ground before a load can be hurt by it
  loadTilt: 0.5, // how hard the line's sideways pull under the belly tips the body

  // Missions
  sizeMatters: 1, // how much louder and windier the bigger helicopters are; 0 makes them all alike
  roofHolds: 2400, // kg a hospital roof in the city can carry
  bucketSize: 700, // kg of water
  fillRate: 450, // kg per second with the whole bucket under water
  bucketDrag: 0.6, // per second the water slows a bucket that is all the way under
  waterPower: 0.5, // fire heat put out per kg that lands on it
  fireGrowth: 0.05, // heat per second, out of 100
  basketSpin: 1.6, // rad/s2 close under the rotor
  winchSpeed: 1.2, // m/s with someone in the basket
  rescueRope: 30, // m
  discomfort: 1,
  passengerNerves: 1,
  firstTourEase: 2, // how much more the first tourists put up with
  comfortGrace: 0.8, // s of rough flying that people forgive before it costs comfort
  patientDrain: 0.22, // % per second

  // The Bison
  loadTurn: 1.5, // how hard two hooks turn a long load after the helicopter
  planeDrain: 260, // kg of water per second out of a plane clear of the sea
  planeFast: 80 / 3.6, // m/s where its wings start to lift
  wildDeep: 3, // times the water each place takes, next to an ordinary fire
  wildLoad: 2500, // kg; a smaller bucket mostly turns to steam over it
  wildBurn: 0.16, // % of the forest per second with the whole front alight
  wildGrow: 0.25, // heat per second, out of 100
  wildSpread: 30, // s until the fire reaches the next place
  wildWet: 90, // s a place stays too wet to burn again
  rampTip: 4, // rad/s2 of nose drop with all of the weight on the rear wheels

  // Follow-up jobs for a small helicopter
  emberGrow: 0.06, // heat per second, out of 100, of an ember left alone
  emberFan: 9, // the same right under the rotor of the Mule
  digOut: 11, // s two firefighters need for a hot spot
  ropePull: 3.2, // N per meter of rope between the last tower and the hook
  ropeSag: 0.07, // how far the rope hangs through, as a share of its length
  ropeCatch: 2.5, // s the lineman needs to lay it into the wheel
  yardNoise: 0.9, // % of calm per second right over the yard, in the Wren
  visitTime: 12, // s the doctor needs

  // More jobs in the valley
  campFire: 0.15, // m per second, roughly, that an unbroken fire crawls towards the camp
  campGrow: 0.2, // heat per second, out of 100
  highGrow: 0.1, // the same for the fire below the summit
  highBurn: 0.09, // % of the mountain forest per second with all of it alight
  tankFill: 16, // kg per second out of the hose
  seedFlow: 12, // kg per second out of the spreader
  seedNeed: 6, // kg for one square of 12 by 12 m
  lineScan: 45 / 3.6, // m/s; any faster and the infrared picture smears

  // Jobs that join two kinds of work
  coldDrain: 0.11, // % per second for the skier between the gullies
  bendsDrain: 0.3, // % per second 15 m above the harmless height; a quarter of that down low
  strapWork: 9, // s the engineer needs beside the satellite
  icePress: 7, // % of the ice per second under a low, big rotor

  // Night jobs and the orchard
  lampWidth: 12, // degrees across
  lampRange: 230, // m
  lampDiffer: 1, // how much the lights of the helicopters differ; 0 makes them all alike
  spotHold: 3, // s of steady light until you can tell what a warm shape is
  findHold: 2, // s of light on something hidden until it counts as found
  teamTime: 45, // s of steady light for the ground team to arrive
  carSpeed: 68 / 3.6, // m/s
  shipSpeed: 5, // m/s, the freighter that needs a harbor pilot
  shipHeave: 0.7, // m its deck rises and falls
  chaseTime: 85, // s of light on the suspect to finish
  frostChill: 0.034, // °C per second
  washWarm: 1.4, // °C per second right under the rotor
  frostTime: 270, // s until sunrise
  layerLow: 14, // m above the ground, lowest middle of the warm layer
  layerHigh: 34, // m, highest
  layerThick: 11, // m from the middle to where it stops helping
  layerDrift: 0.4, // m/s when it moves

  // City
  organDrain: 0.4, // % per second whatever is in the cold box loses
  coldWater: 0.24, // % of body warmth someone in the sea loses per second
  steadyShot: 0.4, // rad of lean, or twice that in rad/s of turning, before the picture shakes

  // Snow
  herdShy: 75, // m, where reindeer start to walk away from the helicopter
  herdPanic: 30, // m, where they panic
  iceWork: 9, // s of drilling at each place on the thin ice
  whiteout: 1, // how thick the snow is that the rotor blows up
  snowClear: 13, // s of downwash until a spot is blown clean
  boltTime: 4, // s the crew needs to bolt a lift tower down
  fuse: 9, // s from dropping a charge until it goes off
  blastSafe: 60, // m to stay away from it
  airDrain: 0.25, // % per second someone under the snow loses

  // Jungle
  scanLow: 60, // m above the ground, and
  scanHigh: 95, // m where the laser scanner works
  scanFast: 20, // m/s it can keep up with
  tapirWakes: 0.08, // % per second, even in still air
  tapirRock: 0.8, // how much swinging and bumps wake it
  floodTime: 1200, // s until the last dry ground is gone
  rainThick: 1, // how much a downpour hides
  rainSink: 2.2, // m/s the falling rain pushes the air down
  iceMelt: 0.3, // % per second at the river, where it is hottest
  pourRate: 95, // kg of concrete per second, in and out of the skip
  concreteSets: 110, // s until a skip of concrete has set

  // Floats and rescues at sea
  floatMass: 70, // kg
  floatDrag: 0.9, // m2 of extra drag in flight
  floatFast: 5 / 1.944, // m/s through the water, 5 knots; any faster, and floats with weight on them start to dig in
  floatPlow: 0.6, // per second the water slows floats that carry all of the weight
  floatDig: 1, // how quickly they dig in
  floatRights: 0.25, // per second they come up again
  swellHeight: 1, // height of the waves, next to what each job has
  seaChill: 0.16, // % per second everyone in the sea loses together
  seaBoard: 2.5, // s one person needs to climb onto the floats
  saltLoss: 0.38, // share of the power a salted engine loses

  // On foot
  walkPace: 6, // m/s
  carryPace: 0.6, // of the walking speed, with a box in the arms
  armTime: 14, // s that arms hold 18 kg
  boxSlide: 1, // how easily a box that is not strapped down slides
  callPause: 9, // s of quiet before the next call
  callRings: 22, // s
  noticeFrom: 150, // m
  missedAfter: 260, // s of flying about before somebody mentions what you have missed
  crewSees: 140, // m from which the ground crew waves you in
  craneSpeed: 0.6, // m/s, how fast the cranes in the rigging yard lift
  craneLimit: 1000, // kg each of them can lift
  slipTilt: 18, // degrees off level where a load starts to slide out of its straps
  slipTime: 6, // s until it has slid out
  flatStrap: 42, // degrees; a strap that pulls flatter than this crushes the load

  // Tree saw
  sawPole: 18, // m
  sawSteady: 1.5, // per second, how strongly a saw that has just left the ground is kept from swinging
  sawTime: 0.35, // s the blades need in a branch

  // Trucks and treetops
  truckPace: 7, // m/s of the truck you land on while it drives
  sprayFlow: 4, // kg/s
  tagTurn: 0.45, // rad/s the ground crew turns a load with tag lines
  tagCalm: 1.6, // m/s a load may move while they hold the lines
  grabReach: 0.8, // m from the hand to a model in a tree
  grabTime: 2.5, // s to free it from the twigs
  treeShake: 1.6, // % per second the rotor wind works it loose

  // Goats
  goatShy: 40, // m from which they run from the rotor wind of the Wren
  goatFaint: 10, // m at which they fall over
  goatPace: 7, // m/s
  goatSneak: 22, // s on the move until one of them slips away

  // Live power line
  lineReach: 1.2, // m from the lineman's hands to the wire where they can work
  bondLength: 2.4, // m where the bonding clamp tears off
  lineWork: 10, // s of work on an average spot

  // Logging
  logLine: 30, // m, about 100 feet, as real crews use
  logFuel: 0.2, // share of a full tank the crew leaves in when it pumps fuel out

  // Flying as an instructor
  studentPace: 1, // how fast a student's mistakes grow
  studentRest: 4, // s between two mistakes in the first lesson
  studentListens: 1, // s until words have an effect

  schoolStrict: 1, // flight school: higher loses points faster

  // Mistakes
  softTouch: 2.2, // m/s with no damage
  crashSpeed: 8,
  scrape: 1, // damage from a skid that drags
  skidSlide: 5, // m/s the skids may slide straight ahead without harm; sideways it is 1.2
  repairRate: 8, // % per second at the workshop
  refuelRate: 20, // kg per second

  // Wind
  windScale: 1,
  windRough: 1,
  windLift: 1,
};
