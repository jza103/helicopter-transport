// Every number that changes how the game feels lives here. SI units.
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
  liftFull: 12, // m/s where all of it has arrived (23 knots)
  maxTilt: 0.46, // rad
  tiltResponse: 5.5, // higher follows the stick faster
  tiltDamping: 4.2,
  yawRate: 1.15, // rad/s
  linearDrag: 55, // N per m/s
  flatPlateArea: 2.2, // m2

  // Torque reaction. The main rotor turns anticlockwise seen from above, so more
  // torque swings the nose right and the pilot holds it with the left pedal.
  torqueYaw: 1.4, // rad/s of swing per 100% torque away from neutral
  torqueNeutral: 0.45, // torque where centred pedals fly straight

  // Engine
  enginePower: 405e3, // W at base height
  altitudeLoss: 2200, // power falls to zero at this height; far lower than real life, on purpose
  profilePower: 75e3,
  inducedLoss: 1.15,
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
  hookReach: 3,

  // Mistakes
  softTouch: 2.2, // m/s with no damage
  crashSpeed: 8,
  repairRate: 8, // % per second on the base pad
  refuelRate: 20, // kg per second

  wind: { x: 2.4, z: 1.1, gust: 1.6 },
};
