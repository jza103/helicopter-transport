import { trimmed } from '../src/controls.js';
import { RELEASES } from '../src/releases.js';
import { VERSION } from '../src/version.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { DEFAULTS } from '../src/feel.js';
import { gameCamera, mirrorCamera } from '../src/slingview.js';
import { TUNE as T } from '../src/tuning.js';
import { newHeli, stepHeli, massOf, powerNeeded, engineLimit, stickFor } from '../src/flight.js';
import { AIRCRAFT, specOf } from '../src/aircraft.js';
import { windAt } from '../src/wind.js';
import { fireLeft, fit, stepRig, stowed } from '../src/missions.js';
import { stepCrew } from '../src/crew.js';
import { fieldOf, airTemp } from '../src/field.js';
import { hands, facing, touching, newFaults, LINEMAN } from '../src/lineman.js';
import { LOG, nextLogs, liftAtCut } from '../src/logging.js';
import { LESSONS } from '../src/school.js';
import { DECK, markOf, onTruck, seenFrom } from '../src/truckjobs.js';
import { handOf } from '../src/treetop.js';
import { COUNT, isIn, penned, reachOf, scattered } from '../src/goats.js';
import { TOURS, stepTour } from '../src/tours.js';
import { CABINS, insideOf, photographers } from '../src/cabin.js';
import { better, suitText, verdict } from '../src/suits.js';
import { noteCraft, suited, tally, underway, wingText } from '../src/craftmedals.js';
import { PLACES, RADIO, accept, ringLine, truckAt, waiting } from '../src/calls.js';
import { BLADES, MIDDLE, cutsOf } from '../src/saw.js';
import { liftWith, loadSheet, setTank } from '../src/weights.js';
import { boxAt, sill, strapEnd } from '../src/errands.js';
import { Game, STEP } from '../src/game.js';
import { JOBS, judge, newRun, isOpen, openJobs, allOpen, mapOpen, mapLockedBy, lockedBy, leadsText, jobOf, standing } from '../src/jobs.js';
import { finishNow, gameAt, jump, nextFlight, nextUntested, report, service, setMedal, setWing } from '../src/devtools.js';
import { Paths, restored } from '../src/paths.js';
import { Past, twin } from '../src/past.js';
import { PHASES, after, deliver, giveCraft, goTo, leave, setState, setValue, stage, stagesOf, stateOf, unlock, valuesOf, works } from '../src/override.js';
import { moment, momentText } from '../src/storynotes.js';
import { NUMBERED, checkOf, numberOf } from '../src/numbers.js';
import { SCENARIOS, SCENARIO_GROUPS, codeOf, startScenario } from '../src/scenarios.js';
import { RAMP, SOAKED, halfTurn, rampAt } from '../src/heavyjobs.js';
import { FIELD } from '../src/field.js';
import { CHAPTERS, CODEX, entryOf } from '../src/codex.js';
import { FINDS, TRAILS, findOf, findsOn, stepsOf } from '../src/findlist.js';
import { STONES } from '../src/trail.js';
import { canShow, findBrief, findTarget, freeBrief, nextStep as nextPage, isFound, quarry, siteOf, toggleLight, switchLamp } from '../src/finds.js';
import { canLight, darkness, lamp } from '../src/field.js';
import { GARDEN, WALK, fansWithin } from '../src/followups.js';
import { canGetOut, door, footLabel, gapTo } from '../src/foot.js';
import { crewSays } from '../src/marshal.js';
import { MAP_IDS, MAPS, floorAt } from '../src/maps.js';
import { BAR, inYard } from '../src/yard.js';
import { load, shapeOf, POINTS, atPoint, hangs, nextStep, onLoad, pullStrap, strapsOn, strip, tie } from '../src/rigging.js';
import { STOPS, filmed, follow as tracks, shot } from '../src/cityjobs.js';
import { PONTOON, SLIP } from '../src/city.js';
import { fitFloats, offSwell, surfaceAt, swellOf } from '../src/floats.js';
import { MAYDAY, ROUGH } from '../src/coastguard.js';
import { strainLevel, strainOf } from '../src/comfort.js';
import { blind, drySpot, lineZ } from '../src/junglejobs.js';
import { HIGHRISE, ROOFS, BLAZE, towers, HELIPORT, streetZ, RIG, RIG_DROP, LANE, DITCHED, STANDS } from '../src/city.js';
import { VILLAGE, STATION, STATION_DROP, FOOTINGS, SKI_TOP, SKI_END, CORNICES, DEBRIS, CLINIC, HERD, PEN, THIN, REFUGE, ROPE_START, ROPE_END, RIB, FALLEN } from '../src/arctic.js';
import { JUNGLE, TABLETOP, THRONE, POST, DIG, VILLAGES, FORMS, CHUTE, YARD, SCAN, CROSSING, CLEARING, IDOL, PLINTH } from '../src/jungle.js';
import { treeReach } from '../src/world.js';
import { LEDGE, inRanch, ranchAt, SEARCH2, ROCKS2, LAKE_LINE, LAWN, LODGE, RING, HOLLOWS, SPLIT, BASE, LUMBER, RIDGE, ROCKS, FIRE, FRONT, HIKER, AMBULANCE, HOSPITAL, CAMP, ORCHARD, SEARCH, MILL, POWER, LOG_YARD, BUS, SEEDS, TANK_SPOT, HIGHFIRE, powerAt, alongPower, wireY, roadX, WORKSHOP, WATER, canyonZ, riverX, groundHeight, trees } from '../src/terrain.js';
import { MULE_SPOT } from '../src/terrain.js';

const still = { x: 0, y: 0, z: 0 };
const centred = { fwd: 0, right: 0, yaw: 0 };
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

function airborne(lever) {
  const h = newHeli(0, 300, 0);
  h.grounded = false; h.lever = h.blade = lever; h.torque = 0.6;
  return h;
}
const fly = (h, secs, c = centred, each = () => {}) => {
  for (let t = 0; t < secs; t += STEP) { each(h, t); stepHeli(h, c, STEP, 0, still, still, t); }
  return h;
};

test('the realistic middle of the stick: speed and wind move the place that holds it level, and full travel stays', () => {
  const level = (real, { v = 0, wind = still, cabin = 0, craft = 'medium', torque = 0.6 } = {}) => {
    const h = newHeli(0, 300, 0, 0, craft); Object.assign(h, { real, cabin, grounded: false, lever: 0.6, blade: 0.6 });
    for (let t = 0; t < 3; t += STEP) { Object.assign(h, { vx: 0, vy: 0, vz: -v, torque, pitch: 0, roll: 0, pitchV: 0, rollV: 0, yaw: 0 }); stepHeli(h, centred, STEP, 0, still, wind, t); } return h;
  };
  const off = level(false, { v: 40, cabin: 300 }); assert.ok(off.levelF === 0 && off.levelR === 0, 'off, nothing moves');
  const slow = level(true), fast = level(true, { v: 40 }); assert.ok(Math.abs(slow.levelF) < 0.01 && slow.levelR < -0.04, 'a hover wants a little left'); assert.ok(fast.levelF > 0.25, `${fast.levelF}`);
  assert.ok(level(true, { wind: { x: 0, y: 0, z: 12 } }).levelF > 0.07, 'wind from ahead counts as speed'); assert.ok(level(true, { wind: { x: -12, y: 0, z: 0 } }).levelR > slow.levelR + 0.05, 'wind from the right wants right');
  assert.ok(level(true, { cabin: 300 }).levelF > 0.04); assert.equal(level(true, { craft: 'tandem' }).levelR, 0, 'no tail rotor, no left');
  // In the middle of the stick the nose comes up at speed. Held at the level place it does not.
  const nose = (real, held) => { const h = newHeli(0, 300, 0); Object.assign(h, { real, grounded: false, lever: 0.6, blade: 0.6, vz: -40, torque: 0.6, levelF: real ? 0.28 : 0 }); for (let t = 0; t < 1.5; t += STEP) stepHeli(h, { fwd: held ? stickFor(0, h.levelF) : 0, right: 0, yaw: 0 }, STEP, 0, still, still, t); return h.pitch; };
  assert.ok(nose(true, false) > nose(false, false) + 0.05, `${nose(true, false)} ${nose(false, false)}`); assert.ok(Math.abs(nose(true, true) - nose(false, false)) < 0.02);
  assert.equal(stickFor(1, 0.3), 1); assert.equal(stickFor(-1, 0.3), -1);
});
test('forward flight needs less power than hovering', () => {
  const w = 2000 * 9.81;
  assert.ok(powerNeeded(w, 20, 0, 100) < 0.8 * powerNeeded(w, 0, 0, 100));
});

test('hovering low needs less power than hovering high', () => {
  const w = 2000 * 9.81;
  assert.ok(powerNeeded(w, 0, 0, 1) < 0.95 * powerNeeded(w, 0, 0, 100));
});

test('the fuel drums can be hovered at the ridge, but only just', () => {
  const w = (T.emptyMass + 200 + T.hookMass + 760) * 9.81;
  const share = powerNeeded(w, 0, 0, 20) / engineLimit(RIDGE.y + 20, 1);
  assert.ok(share > 0.85 && share < 1, `uses ${(share * 100).toFixed(0)}% of the engine`);
});

test('letting go of the stick levels the helicopter but it keeps drifting', () => {
  const h = airborne(0.44);
  fly(h, 3, { fwd: 0.5, right: 0, yaw: 0 });
  const v = Math.hypot(h.vx, h.vz);
  fly(h, 2);
  assert.ok(Math.abs(h.pitch) < 0.03);
  assert.ok(Math.hypot(h.vx, h.vz) > 0.7 * v && v > 4);
});

test('a fast vertical descent enters vortex ring state; more power alone does not fix it; airspeed does', () => {
  const start = () => { const h = airborne(0.18); for (let i = 0; i < 100 && h.vrs < 0.8; i++) fly(h, 0.1); assert.ok(h.vrs >= 0.8, 'vrs ' + h.vrs + ' vy ' + h.vy); return h; };
  const pull = start(); pull.lever = 0.82; fly(pull, 3);
  assert.ok(pull.vrs > 0.8 && pull.vy < -5, `still sinking at ${pull.vy}`);
  const tilt = start(); tilt.lever = 0.6; fly(tilt, 5, { fwd: 1, right: 0, yaw: 0 }); tilt.lever = 0.75; fly(tilt, 3);
  assert.ok(tilt.vrs < 0.05 && tilt.vy > -3, `vrs ${tilt.vrs}, vy ${tilt.vy}`);
});

test('gaining airspeed at the same collective makes the helicopter climb', () => {
  const h = airborne(0.592);
  fly(h, 4); const hover = h.vy;
  fly(h, 15, { fwd: 0.3, right: 0, yaw: 0 });
  assert.ok(h.airspeed > T.liftFull, 'airspeed ' + h.airspeed);
  assert.ok(h.vy > hover + 1, `climb went from ${hover} to ${h.vy}`);
});

test('a brisk 5 m/s (1000 ft/min) vertical descent stays out of vortex ring state', () => {
  const h = airborne(0.59);
  fly(h, 12, centred, h => { h.lever = clamp(0.59 + (-5 - h.vy) * 0.1 - 0.25, 0, 1); });
  assert.ok(h.vy < -4.5, 'vy ' + h.vy);
  assert.equal(h.vrs, 0);
});

test('a gentle vertical descent stays out of vortex ring state', () => {
  const h = airborne(0.59);
  fly(h, 10, centred, h => { h.lever = clamp(0.59 + (-2.5 - h.vy) * 0.07, 0, 1); });
  assert.equal(h.vrs, 0);
});

test('asking for more than the engine has slows the rotor', () => {
  const h = airborne(1);
  for (let t = 0; t < 4; t += STEP) stepHeli(h, centred, STEP, 0, { x: 0, y: -9.81 * 800, z: 0 }, still, t);
  assert.ok(h.torque > 1.02 && h.rpm < 0.99, `torque ${h.torque}, rotor ${h.rpm}`);
});

test('nose forward with full collective is a normal climb, not an over-torque', () => {
  for (const load of [0, 520]) {
    const h = airborne(1);
    let worst = 0;
    for (let t = 0; t < 25; t += STEP) {
      stepHeli(h, { fwd: 0.4, right: 0, yaw: 0 }, STEP, 0, { x: 0, y: -9.81 * load, z: 0 }, still, t);
      h.y = 100; // same air all the way
      if (t > 8) worst = Math.max(worst, h.torque);
    }
    assert.ok(worst > 0.7 && worst <= 1, `load ${load}: torque ${worst}`);
    assert.ok(h.vy > 3, `climb ${h.vy}`);
  }
});

test('without assist, torque swings the nose right and left pedal holds it', () => {
  const free = airborne(0.592); fly(free, 4, { ...centred, assist: false });
  assert.ok(free.yaw < -0.3, 'yaw ' + free.yaw);
  const need = T.torqueYaw * (free.torque - T.torqueNeutral) / T.yawRate;
  const held = airborne(0.592); held.torque = free.torque; fly(held, 4, { ...centred, yaw: -need, assist: false });
  assert.ok(Math.abs(held.yaw) < 0.05 && need < 0.5, `yaw ${held.yaw}, pedal ${need}`);
  const heavy = T.torqueYaw * (1 - T.torqueNeutral) / T.yawRate;
  assert.ok(heavy < 0.8, 'pedal left over at full torque');
});

// A simple autopilot, using only the controls a player has.
function pilot(g, goal, height, maxSpeed = 24) {
  const h = g.heli, dx = goal.x - h.x, dz = goal.z - h.z, d = Math.hypot(dx, dz) || 1;
  const v = Math.min(maxSpeed, d * 0.13);
  const ax = clamp((dx / d * v - h.vx) * 0.085, -0.7, 0.7), az = clamp((dz / d * v - h.vz) * 0.085, -0.7, 0.7);
  // Slowly learn the lean that holds position against the wind.
  g.trim ??= { x: 0, z: 0 };
  if (d < 30) { g.trim.x = clamp(g.trim.x + dx * 0.002 * STEP, -0.1, 0.1); g.trim.z = clamp(g.trim.z + dz * 0.002 * STEP, -0.1, 0.1); }
  // Lean into the wind you can feel.
  const S = g.spec, w = Math.hypot(g.wind.x, g.wind.z), lean = (S.linearDrag + 0.6 * S.flatPlateArea * w) / (massOf(h) * 9.81 * S.maxTilt);
  return steer(g, h, ax + g.trim.x - g.wind.x * lean, az + g.trim.z - g.wind.z * lean, height);
}
function steer(g, h, ax, az, height) {
  const s = Math.sin(h.yaw), c = Math.cos(h.yaw);
  const climb = clamp((height - h.y) * 0.4, -2.5, 3.5);
  // Watch the torque gauge and stop pulling at the limit.
  g.cap = clamp((g.cap ?? 1) + (h.torque > 0.96 ? -0.3 : 0.1) * STEP, 0.3, 1);
  const mass = massOf(h) + (g.lineTaut ? g.slungMass : 0), S = g.spec;
  // The stick only starts a lean, so watch the attitude and take each correction back out.
  const stick = (want, now, rate) => clamp((T.selfLevel * want + 1.2 * (want - now / S.maxTilt) - 0.15 * rate) / (0.2 + 0.8 * T.selfLevel), -1, 1);
  return {
    fwd: stick(-ax * s - az * c, -h.pitch, -h.pitchV), right: stick(ax * c - az * s, -h.roll, -h.rollV), yaw: clamp(-(g.face === undefined ? 0 : Math.atan2(Math.sin(g.face - h.yaw), Math.cos(g.face - h.yaw)) * 0.8) + h.yawV * 0.5, -1, 1),
    lever: Math.min(g.cap, mass * 9.81 / S.fullThrust / h.air + S.heaveDamping * (climb - g.wind.y) / S.fullThrust + (climb - h.vy) * 0.08),
  };
}
function flyTo(g, goal, height, until, limit = 200, speed) {
  for (let t = 0; t < limit; t += STEP) {
    g.step(pilot(g, goal, height(), speed));
    assert.equal(g.crashed, 0, `crashed at ${g.heli.x | 0},${g.heli.y | 0},${g.heli.z | 0}: ${g.events.findLast(e => e.type === "crash")?.text}`);
    if (until()) return;
  }
  assert.fail(`never arrived: heli ${g.heli.x.toFixed(0)},${g.heli.y.toFixed(0)},${g.heli.z.toFixed(0)}`);
}

test('the sling jobs can be flown from start to finish and unlock in order', () => {
  const g = new Game(); 
  const ground = p => groundHeight(p.x, p.z);
  let trips = 0;
  while (g.current || !g.did('fuel')) {
    // The Mule comes after a few jobs in the Wren.
    if (!g.current) { if (!g.did('lumber')) assert.equal(g.pick('lumber'), false); if (!g.owns('medium')) finish(g, 'scenic', 'courier', 'news', 'herd', 'scan'); g.pick(g.did('lumber') ? 'fuel' : 'lumber'); if (!g.did('lumber')) g.placeAtPad('base'); }
    if (g.did('survey') && g.craft === 'small') { settle(g, 0.5); assert.match(g.target().label, /Mule/); settle(g, 0.5); g.placeAtPad('base'); settle(g, 0.5); assert.equal(g.switchTo('medium'), false); g.placeAtPad('mill'); settle(g, 0.5); press(g, 'Get out'); walkTo(g, MULE_SPOT, () => g.buttonLabel === 'Get in the Mule'); g.toggleHook(); assert.equal(g.craft, 'medium'); assert.ok(!g.walk && g.parked); }
    const c = g.cargo.find(c => !c.delivered), drop = g.spot, h = g.heli, cruise = drop.name === 'the lake lodge' ? 230 : 165;
    const near = p => Math.hypot(p.x - g.hook.x, p.z - g.hook.z);
    const high = () => Math.hypot(h.x - c.x, h.z - c.z) < 60 ? ground(c) + 45 : h.z < -500 || cruise > 165 ? 230 : 165;
    flyTo(g, c, high, () => near(c) < 2 && Math.hypot(h.vx, h.vz) < 1.5);
    flyTo(g, c, () => ground(c) + 15.6, () => g.hookable());
    g.toggleHook();
    assert.ok(g.carry);
    flyTo(g, { ...c }, () => ground(c) + 70, () => h.y > ground(c) + 60);
    flyTo(g, drop, () => cruise, () => near(drop) < 3 && Math.hypot(h.vx, h.vz) < 1.5);
    flyTo(g, drop, () => ground(drop) + 14, () => g.carry.onGround && near(drop) < 4);
    g.toggleHook();
    flyTo(g, drop, () => ground(drop) + 40, () => h.y > ground(drop) + 35);
    // Top up between trips the way a player would.
    if (g.current) { h.fuel = g.spec.fuelMax; }
    trips++;
  }
  assert.equal(trips, 5);
  assert.deepEqual(openJobs(g).map(j => j.id), ['student', 'rescue', 'rigyard', 'fire']); assert.ok(g.free && !g.choosing, 'in the valley you fly about between jobs');
  assert.equal(g.heli.health, 100);
});

test('a crash returns you to the last pad and leaves the cargo where it fell', () => {
  const g = new Game();
  const c = g.cargo[0];
  Object.assign(c, { x: BASE.x + 60, z: BASE.z - 60, y: 60 });
  Object.assign(g.heli, { x: c.x, z: c.z, y: 75, grounded: false });
  g.carry = c;
  for (let t = 0; t < 12; t += STEP) g.step({ ...centred, lever: 0 });
  assert.equal(g.crashes, 1);
  assert.ok(Math.hypot(g.heli.x - BASE.x, g.heli.z - BASE.z) < 1);
  assert.ok(Math.hypot(c.x - BASE.x - 60, c.z - BASE.z + 60) < 25 && c.y - groundHeight(c.x, c.z) < 0.5);
});

test('progress survives saving and loading', () => {
  const g = new Game(); g.skipTo('fuel'); g.lastPad = 'ridge'; g.cargo[0].x = 5;
  const n = new Game(JSON.parse(JSON.stringify(g.save())));
  assert.equal(n.current.id, 'fuel'); assert.ok(n.did('lumber') && !n.did('fuel')); assert.equal(n.cargo[0].x, 5);
  assert.ok(Math.abs(n.heli.x - RIDGE.x) < 1);
});

const all = { fuel: true, damage: true, wind: 'breezy' };
test('every test flight starts in a flyable state', () => {
  for (const s of SCENARIOS) {
    const g = startScenario(s.id, all), h = g.heli, y = h.y;
    const lever = h.lever;
    for (let t = 0; t < 3; t += STEP) g.step({ ...centred, lever });
    assert.equal(g.crashed, 0, s.id);
    assert.equal(!!g.carry, !!s.carry, s.id);
    if (s.at && !s.sinking && !s.speed) assert.ok(Math.abs(h.y - y) < 9, `${s.id} moved ${h.y - y} m`);
    if (s.sinking) assert.ok(h.vrs > 0.5, 'vrs ' + h.vrs);
  }
});
test('the vortex ring test flight can be escaped with height to spare', () => {
  const g = startScenario('vrs', all);
  for (let t = 0; t < 8; t += STEP) g.step({ fwd: t < 5 ? 1 : 0, right: 0, yaw: 0, lever: t < 3 ? 0.4 : 0.75 });
  assert.ok(g.heli.vrs === 0 && g.heli.agl > 60 && g.heli.vy > -3, `vrs ${g.heli.vrs} agl ${g.heli.agl} vy ${g.heli.vy}`);
});
test('fuel burn and damage can be switched off', () => {
  const g = startScenario('hover', { fuel: false, damage: false, wind: 'off' }), f = g.heli.fuel, lever = g.heli.lever;
  for (let t = 0; t < 2; t += STEP) g.step({ ...centred, lever });
  g.hurt(500, 'Test');
  assert.equal(g.heli.fuel, f); assert.equal(g.heli.health, 100); assert.equal(g.wind.x + g.wind.z, 0);
});

test('yanking the collective sags the rotor and kicks the nose; a smooth pull does not', () => {
  const lift = secs => {
    const g = new Game(), h = g.heli; let rotor = 1, sideways = 0;
    for (let t = 0; t < 6; t += STEP) { g.step({ ...centred, lever: Math.min(1, t / secs) * 0.66, assist: true }); rotor = Math.min(rotor, h.rpm); }
    return { rotor, turn: Math.abs(h.yaw), h };
  };
  const yank = lift(0.15), smooth = lift(4);
  assert.ok(yank.rotor < 0.95 && smooth.rotor > 0.99, `rotor ${yank.rotor} and ${smooth.rotor}`);
  assert.ok(yank.turn > 0.1 && smooth.turn < 0.06, `turn ${yank.turn} and ${smooth.turn}`);
});
test('hands off in the hover, the helicopter wanders away', () => {
  const g = startScenario('hover', { ...all, wind: 'off' }), h = g.heli, x = h.x, z = h.z, lever = h.lever;
  for (let t = 0; t < 8; t += STEP) g.step({ ...centred, lever });
  const d = Math.hypot(h.x - x, h.z - z);
  assert.ok(d > 3 && d < 25, `drifted ${d} m`);
});
test('lifting off with the cyclic hard over rolls the helicopter', () => {
  const g = new Game();
  for (let t = 0; t < 4; t += STEP) g.step({ fwd: 0, right: 1, yaw: 0, lever: Math.min(0.57, t * 0.2) });
  assert.equal(g.crashes, 1);
});

const settle = (g, secs, lever = 0) => { for (let t = 0; t < secs; t += STEP) g.step({ ...centred, lever }); };
/** Skips fetching the first tourists on foot. */
const seatedGuests = g => { g.guests = { ready: true }; g.nerves = 1; return g; };
function onPad(job, craft = 'medium') { const g = new Game(); g.skipTo(job); g.craft = craft; g.placeAtPad('base'); settle(g, 0.5); return g; }

test('attachments are swapped on a pad, and only once they are unlocked', () => {
  const g = onPad('survey'); assert.equal(g.canRefit, false);
  const f = onPad('fire'); assert.equal(f.buttonLabel, 'Fit bucket');
  f.toggleHook(); assert.equal(f.rig, 'bucket');
  f.heli.y += 30; f.heli.grounded = false; f.step({ ...centred, lever: 0.6 });
  assert.equal(f.canRefit, false);
});
test('the fire can be put out by filling the bucket at the river and dropping it, in a few trips', () => {
  const g = onPad('fire'), h = g.heli; g.toggleHook();
  const river = { x: riverX(FIRE.z), z: FIRE.z };
  let trips = 0, heaviest = 0;
  flyTo(g, river, () => 90, () => Math.hypot(g.hook.x - river.x, g.hook.z - river.z) < 4 && Math.hypot(h.vx, h.vz) < 2);
  while (g.current?.kind === 'fire') {
    assert.ok(++trips <= 6, 'too many trips: ' + g.fires.map(f => f.heat.toFixed(0)));
    flyTo(g, river, () => WATER + 12.6, () => g.water >= T.bucketSize * 0.99);
    flyTo(g, river, () => 60, () => h.y > 45);
    heaviest = Math.max(heaviest, h.torque);
    const f = g.fires.reduce((a, b) => (b.heat > a.heat ? b : a));
    flyTo(g, f, () => Math.max(100, f.y + 45), () => Math.hypot(g.hook.x - f.x, g.hook.z - f.z) < 4 && Math.hypot(h.vx, h.vz) < 2);
    g.toggleHook();
    flyTo(g, f, () => Math.max(100, f.y + 45), () => (g.water === 0 && !g.drop) || !g.current);
    h.fuel = T.fuelMax;
    if (g.current) flyTo(g, river, () => 60, () => Math.hypot(g.hook.x - river.x, g.hook.z - river.z) < 4 && Math.hypot(h.vx, h.vz) < 2);
  }
  assert.ok(trips >= 2, 'trips ' + trips);
  assert.ok(g.did('fire') && g.medals.fire >= 2, 'medal ' + g.medals.fire);
});

function pickUpHiker(craft = 'medium', high = 20) {
  const g = onPad('rescue', craft), h = g.heli, top = groundHeight(HIKER.x, HIKER.z); g.toggleHook();
  assert.equal(g.rig, craft === 'small' ? 'rope' : 'hoist');
  flyTo(g, BASE, () => 40, () => h.y > 30);
  flyTo(g, HIKER, () => 250, () => h.z < -1200, 300, 30);
  flyTo(g, HIKER, () => top + high + 20, () => Math.hypot(h.x - HIKER.x, h.z - HIKER.z) < 2.5 && Math.hypot(h.vx, h.vz) < 1);
  flyTo(g, HIKER, () => top + high, () => h.y < top + high + 1);
  if (craft !== 'small') g.toggleHook();
  flyTo(g, HIKER, () => top + high, () => g.aboard);
  return g;
}
test('the crew will not wind up a spinning basket; forward flight stops the spin and they bring it in', () => {
  const g = pickUpHiker(), h = g.heli, top = groundHeight(HIKER.x, HIKER.z), away = { x: 60, z: -1290 };
  g.toggleHook(); let worst = 0, waited = 0;
  flyTo(g, HIKER, () => top + 24, () => { worst = Math.max(worst, g.spin); return (waited += STEP) > 18; });
  assert.ok(worst > 2.5 && g.winch > 5, `spin ${worst.toFixed(1)}, winch at ${g.winch.toFixed(1)} m`);
  const before = g.comfort; let shortest = 99, held = 0;
  flyTo(g, away, () => top + 30, () => { shortest = Math.min(shortest, g.winch); if (g.loading) held += STEP; return g.winch < 1.5; }, 200, 11);
  assert.ok(held > 3.5, `${held.toFixed(1)} s at the door`);
  assert.ok(g.aboard && before < 95 && g.comfort > before - 32, `comfort ${before.toFixed(0)}, then ${g.comfort.toFixed(0)}`);
  flyTo(g, AMBULANCE, () => (h.z < -500 ? 250 : 60), () => near(g, AMBULANCE), 400, 24);
  flyTo(g, AMBULANCE, () => AMBULANCE.y - 6, () => g.heli.grounded);
  settle(g, 1);
  assert.ok(g.did('rescue'));
});
test('a patient who has had enough stays on board for bronze, and once safe in the cabin the basket stays in', () => {
  const g = pickUpHiker(), top = groundHeight(HIKER.x, HIKER.z); g.comfort = 2; g.spin = 9; g.toggleHook();
  flyTo(g, HIKER, () => top + 24, () => g.comfort === 0); assert.ok(g.aboard && g.rig === 'hoist' && standing(g).medal === 1);
  flyTo(g, { x: 60, z: -1290 }, () => top + 30, () => stowed(g), 200, 11); assert.equal(g.buttonLabel, ''); g.toggleHook(); assert.equal(g.winchDir, 0); settle(g, 0, 0.6); assert.ok(stowed(g) && g.aboard);
});
test('the small helicopter flies the hiker on a fixed rope to the lodge, takes them aboard and lands by the ambulance, in light and breezy wind', () => {
  for (const wind of ['light', 'breezy']) {
    const g = pickUpHiker('small', T.rescueRope - 1.5), h = g.heli, at = () => Math.hypot(g.hook.x - LAWN.x, g.hook.z - LAWN.z);
    g.options.wind = wind;
    assert.equal(g.buttonLabel, '');
    flyTo(g, HIKER, () => HIKER.y + 60, () => h.y > HIKER.y + 45);
    flyTo(g, LAWN, () => 150, () => at() < 3 && Math.hypot(h.vx, h.vz) < 1.2, 300, 16);
    flyTo(g, LAWN, () => LODGE.y + T.rescueRope - 2, () => g.resting, 300); assert.ok(!g.aboard); const felt = g.comfort;
    landAt(g, LODGE); settle(g, 5); assert.ok(g.aboard && stowed(g) && h.cabin > 100 && g.comfort === felt); assert.match(g.target().label, /Land by the ambulance/);
    flyTo(g, LODGE, () => 200, () => h.y > 170);
    flyTo(g, AMBULANCE, () => (h.z < -500 ? 250 : 60), () => near(g, AMBULANCE), 400, 24); flyTo(g, AMBULANCE, () => AMBULANCE.y - 6, () => h.grounded); settle(g, 1);
    assert.ok(g.did('rescue')); assert.equal(h.cabin, 0);
    assert.ok(g.events.some(e => /Patient comfort: [6-9]\d|Patient comfort: 100/.test(e.text)), g.events.at(-1).text);
  }
});
test('hard knocks damage a load, soft ones do not, and a wrecked load is replaced at base', () => {
  const drop = (speed, options = {}) => {
    const g = new Game(), c = g.cargo[0]; Object.assign(g.options, options);
    Object.assign(c, { x: BASE.x + 20, z: BASE.z + 20, y: BASE.y + 0.05, vy: -speed }); settle(g, 0.3);
    return { g, c };
  };
  assert.equal(drop(2).c.health, 100);
  const hurt = drop(6).c.health; assert.ok(hurt > 50 && hurt < 90, 'health ' + hurt);
  assert.equal(drop(6, { damage: false }).c.health, 100);
  const { g, c } = drop(20);
  assert.ok(c.lost && g.events.some(e => e.type === 'cargo-lost'));
  settle(g, 4);
  assert.deepEqual([c.x, c.z, c.health], [c.home.x, c.home.z, 100]);
});
test('swinging a load into a tree hurts it and bounces it off', () => {
  const [x, z, height, y] = trees.find(t => t[2] > 12), g = new Game(), c = g.cargo[0];
  Object.assign(c, { x: x - 4, z, y: y + height * 0.5, vx: 9, vy: 0, vz: 0 });
  for (let t = 0; t < 0.6; t += STEP) g.moveBody(c, STEP);
  assert.ok(c.health < 70 && c.vx < 0, `health ${c.health}, speed ${c.vx}`);
  assert.equal(new Game(JSON.parse(JSON.stringify(g.save()))).cargo[0].health, c.health);
});
test('the test flight list follows the job order, with a full start first in every job', () => {
  const jobs = SCENARIO_GROUPS.filter(g => g.job);
  assert.deepEqual(jobs.map(g => g.job), JOBS.map(j => j.id));
  for (const g of jobs) assert.ok(!g.items[0].at && g.items.every(s => s.job === g.job), g.name);
  assert.equal(new Set(SCENARIOS.map(s => s.id)).size, SCENARIOS.length);
});
test('fires and the fitted attachment survive saving', () => {
  const g = onPad('fire'); g.toggleHook(); g.fires[1].heat = 0;
  const n = new Game(JSON.parse(JSON.stringify(g.save())));
  assert.equal(n.rig, 'bucket'); assert.equal(n.fires[1].heat, 0);
});

const near = (g, p, r = 3) => Math.hypot(g.heli.x - p.x, g.heli.z - p.z) < r && Math.hypot(g.heli.vx, g.heli.vz) < 1;
function landAt(g, p) {
  flyTo(g, p, () => p.y + 25, () => near(g, p));
  flyTo(g, p, () => p.y - 5, () => g.heli.grounded);
  settle(g, 0.5);
}

test('mountain wind: strongest up high, rising on the windward side, sinking behind, and off when switched off', () => {
  const mean = (x, up, z, k) => { let s = 0; for (let t = 0; t < 300; t += 3) { const w = windAt(x, groundHeight(x, z) + up, z, t, 'breezy'); s += k ? w[k] : Math.hypot(w.x, w.z); } return s / 100; };
  assert.ok(mean(BASE.x, 3, BASE.z) < 0.6 * mean(BASE.x, 180, BASE.z));
  // The wind comes from the west, so the slope east of the river faces it.
  assert.ok(mean(400, 40, -100, 'y') > 0.8, 'rising ' + mean(400, 40, -100, 'y'));
  assert.ok(mean(RIDGE.x + 100, 40, RIDGE.z, 'y') < -0.5, 'sinking ' + mean(RIDGE.x + 100, 40, RIDGE.z, 'y'));
  assert.ok(mean(600, 30, canyonZ(600)) > 1.3 * mean(BASE.x, 30, BASE.z), 'the canyon funnels it');
  assert.deepEqual(windAt(600, 60, canyonZ(600), 9, 'off'), { x: 0, y: 0, z: 0, rough: 0 });
});
test('no sudden jumps in the wind along a flight', () => {
  let last = null, worst = 0;
  for (let t = 0; t < 120; t += 0.1) {
    const x = 10 + t * 10, z = 430 - Math.min(280, t * 10), w = windAt(x, Math.max(110, groundHeight(x, z) + 40), z, t, 'strong');
    if (last) worst = Math.max(worst, Math.hypot(w.x - last.x, w.y - last.y, w.z - last.z));
    last = w;
  }
  assert.ok(worst < 2.5, 'jump of ' + worst);
});

test('each helicopter hovers with its rated load inside its limits, and the small one struggles with lumber', () => {
  const share = (craft, load, y = 20) => { const S = specOf(craft), w = (S.emptyMass + S.fuelMax + load + T.hookMass) * 9.81; return { power: powerNeeded(w, 0, 0, 30, S) / engineLimit(y, 1, S), lift: w / S.fullThrust }; };
  for (const k in AIRCRAFT) { const s = share(k, AIRCRAFT[k].lift); assert.ok(s.power < 1 && s.lift < 0.95, `${k} ${s.power} ${s.lift}`); }
  assert.ok(share('small', 480, 125).power > 1);
  assert.ok(share('medium', 1700).lift > 1);
});
test('helicopters are switched only on an equipped pad, once unlocked, and each remembers its own wear', () => {
  const g = onPad('fuel', 'small');
  assert.equal(g.switchTo('heavy'), false);
  g.heli.wear = 40;
  assert.ok(g.switchTo('medium')); assert.equal(g.heli.wear, 0);
  g.heli.y += 20; g.heli.grounded = false; g.step({ ...centred, lever: 0.6 });
  assert.equal(g.switchTo('small'), false);
  const n = new Game(JSON.parse(JSON.stringify(g.save())));
  assert.equal(n.craft, 'medium'); settle(n, 0.5);
  assert.ok(n.switchTo('small')); assert.equal(n.heli.wear, 40);
});
test('old saves keep their progress and get the medium helicopter', () => {
  const g = new Game({ v: 1, job: 2, crashes: 1, flown: 90, lastPad: 'ridge', rig: 'bucket', fires: [0, 5, 100, 100, 100, 100], cargo: [] });
  assert.equal(g.current.id, 'fire'); assert.equal(g.craft, 'medium'); assert.equal(g.rig, 'bucket');
  assert.ok(Math.abs(g.heli.x - RIDGE.x) < 1);
});

test('a short over-torque is free, a long one wears the gearbox, and only the workshop repairs it', () => {
  const pull = secs => { const h = airborne(1); for (let t = 0; t < secs; t += STEP) { stepHeli(h, centred, STEP, 0, { x: 0, y: -9.81 * 900, z: 0 }, still, t); h.y = 100; } return h; };
  assert.equal(pull(4).wear, 0); assert.ok(pull(20).wear > 5, 'wear ' + pull(20).wear);
  assert.ok(engineLimit(0, 1, T, 100) < 0.8 * engineLimit(0, 1, T, 0));
  const g = onPad('lumber'); g.heli.wear = 20; settle(g, 10); assert.equal(g.heli.wear, 20);
  g.placeAtPad('shop'); settle(g, 10); assert.equal(g.heli.wear, 0);
  g.heli.wear = 20; g.crash('Test'); settle(g, 4); assert.equal(g.heli.wear, 20);
});
test('sliding straight ahead on the skids is fine, sideways it scrapes', () => {
  const run = (vx, vz) => { const g = new Game(); g.options.wind = 'off'; const h = g.heli; Object.assign(h, { y: h.y + 0.3, vx, vz, vy: -0.6, grounded: false, lever: 0.45, blade: 0.45 }); for (let t = 0; t < 4; t += STEP) g.step({ ...centred, lever: 0.45 - 0.1 * t }); return h.health; };
  assert.equal(run(0, -4.5), 100); assert.ok(run(4.5, 0) < 98);
});
test('dragging a skid at liftoff costs condition before it tips you over', () => {
  const g = new Game(); g.options.wind = 'off';
  for (let t = 0; t < 8 && g.heli.health === 100; t += STEP) g.step({ fwd: 0, right: 0.45, yaw: 0, lever: Math.min(0.57, t * 0.2) });
  assert.ok(g.heli.health < 100 && g.crashes === 0, `health ${g.heli.health}, crashes ${g.crashes}`);
});
test('the sideways escape from vortex ring state loses less height than flying out forwards', () => {
  const lost = (c, lever) => { const h = airborne(0.4); h.vy = -9; h.vrs = 0.8; const y = h.y; for (let t = 0; t < 12; t += STEP) { h.lever = lever(t); stepHeli(h, t < 3 ? c : { ...centred, assist: false, yaw: -0.3 }, STEP, 0, still, still, t); if (h.vy > -0.5 && !h.vrs) break; } return y - h.y; };
  const side = lost({ fwd: 0, right: 0.8, yaw: -0.6, assist: false }, () => 0.8), ahead = lost({ fwd: 1, right: 0, yaw: -0.3, assist: false }, t => (t < 2 ? 0.4 : 0.8));
  assert.ok(side < 0.7 * ahead, `${side} m sideways, ${ahead} m forwards`);
});
test('wind from the left at low speed and high power swings the nose right', () => {
  // Facing north, a wind from the west comes from the left.
  const turn = x => { const h = airborne(0.66); for (let t = 0; t < 3; t += STEP) { h.vx = h.vz = 0; h.torque = 0.95; stepHeli(h, centred, STEP, 0, still, { x, y: 0, z: 0 }, t); h.vx = h.vz = 0; } return h.yaw; };
  assert.ok(turn(8) < turn(0) - 0.05 || turn(8) < -0.05, `yaw ${turn(8)} and ${turn(0)}`);
});
test('an engine failure can be flown down to a survivable landing', () => {
  const g = startScenario('engine', { ...all, wind: 'off' }), h = g.heli;
  let steps = 0;
  while (!h.grounded && !g.crashed && steps++ < 120 / STEP) {
    // Lever down, hold a glide, then flare and spend the rotor's energy at the bottom.
    const v = -(h.vx * Math.sin(h.yaw) + h.vz * Math.cos(h.yaw)), want = h.agl > 28 ? 25 : h.agl > 7 ? 9 : 4;
    const lean = clamp((want - v) * 0.05, -0.85, 0.5), low = h.agl < 6;
    const lever = h.agl > 28 ? 0.32 + (h.rpm - 1) * 2 : low ? 1 : clamp(0.4 + (-4 - h.vy) * 0.1, 0.2, 1);
    g.step({ fwd: clamp((0.5 * lean + 1.4 * (lean + h.pitch / T.maxTilt)) / 0.6, -1, 1), right: clamp(2 * h.roll / T.maxTilt, -1, 1), yaw: 0, lever });
  }
  assert.ok(!g.crashed && h.health > 40, `health ${h.health} ${g.events.map(e => e.text)}`);
});

function tour(id, craft, speed = 17) {
  const g = seatedGuests(onPad(id, craft)), h = g.heli, t = TOURS[g.current.tour];
  assert.equal(g.buttonLabel, 'Board'); g.toggleHook(); assert.equal(g.tour, g.current.tour);
  flyTo(g, BASE, () => 45, () => h.y > 40);
  return { g, h, t, speed };
}
test('the scenic tour can be flown in the small helicopter, and smooth flying earns medals', () => {
  const { g, h, t, speed } = tour('scenic', 'small');
  while (g.stop < t.stops.length) {
    const s = t.stops[g.stop], n = g.stop, side = s.landmark ? (n % 2 ? 'left' : 'right') : null;
    // Yaw grows to the left, so a landmark on the left means turning the nose right of it.
    g.face = side ? Math.atan2(s.x - s.landmark.x, s.z - s.landmark.z) + (side === 'left' ? -1 : 1) * Math.PI / 2 : undefined;
    flyTo(g, s, () => (h.z < -470 && h.z > -1150 && Math.hypot(h.x - s.x, h.z - s.z) > 90 ? 235 : groundHeight(h.x, h.z) + 75), () => g.stop > n, 300, speed);
  }
  g.face = undefined;
  landAt(g, BASE);
  assert.ok(g.did('scenic') && g.medals.scenic >= 2, 'medal ' + g.medals.scenic);
});
test('the high tour, with its photo stops, can be flown too', () => {
  const g = onPad('peaks', 'small'), h = g.heli; g.toggleHook(); assert.equal(g.tour, 'peaks');
  flyTo(g, BASE, () => 200, () => h.y > 180);
  for (const [n, s] of TOURS.peaks.stops.entries()) {
    const side = s.landmark ? 'left' : null;
    g.face = side ? Math.atan2(s.x - s.landmark.x, s.z - s.landmark.z) + (side === 'left' ? -1 : 1) * Math.PI / 2 : undefined;
    const close = () => Math.hypot(h.x - s.x, h.z - s.z) < 45;
    flyTo(g, s, () => (close() ? groundHeight(s.x, s.z) + 75 : 270), () => g.stop > n, 300, 17);
    flyTo(g, s, () => 270, () => h.y > 250);
  }
  g.face = undefined; flyTo(g, BASE, () => 150, () => near(g, BASE), 300, 17); landAt(g, BASE);
  assert.ok(g.did('peaks') && g.medals.peaks >= 1);
});
test('a photo stop needs a hover with the landmark out of a side window, either one', () => {
  const g = startScenario('photo', { ...all, wind: 'off' }), h = g.heli, s = TOURS.river.stops[2];
  const hold = (yaw, vx) => { g.stop = 2; g.seen = 0; for (let t = 0; t < 2; t += STEP) { Object.assign(h, { x: s.x, z: s.z, y: 60, vx, vy: 0, vz: 0, yaw, pitch: 0, roll: 0, grounded: false }); g.step({ ...centred, lever: 0.6 }); } return g.seen; };
  const to = Math.atan2(s.x - s.landmark.x, s.z - s.landmark.z);
  assert.ok(hold(to - Math.PI / 2, 0) > 1.5, 'left side towards it'); assert.equal(g.sides[2], 'left');
  assert.ok(hold(to + Math.PI / 2, 0) > 1.5, 'right side towards it'); assert.equal(g.sides[2], 'right');
  assert.equal(hold(to, 0), 0); assert.equal(hold(to - Math.PI / 2, 8), 0);
});
test('five campers do not fit in the small helicopter; the medium one takes them up the canyon and five others home', () => {
  const small = onPad('canyon', 'small'); small.toggleHook(); assert.equal(small.tour, null);
  const { g, h } = tour('canyon', 'medium'); g.options.wind = 'breezy';
  flyTo(g, { x: 250, z: canyonZ(250) }, () => Math.max(60, groundHeight(h.x, h.z) + 45), () => h.x > 235, 200, 16);
  // Follow the bends a little ahead of the nose.
  while (h.x < CAMP.x - 40) { const x = h.x; flyTo(g, { x: Math.min(CAMP.x, x + 110), z: canyonZ(Math.min(CAMP.x, x + 45)) }, () => groundHeight(h.x, canyonZ(h.x)) + 50, () => h.x > x + 8, 60, 12); }
  landAt(g, CAMP); assert.ok(g.out); assert.match(g.target().label, /camp/); settle(g, 6); assert.ok(!g.out && g.tour === 'canyon');
  flyTo(g, CAMP, () => 290, () => h.y > 270); flyTo(g, BASE, () => (h.x > 300 ? 290 : 100), () => near(g, BASE, 20), 300, 17); landAt(g, BASE);
  assert.ok(g.did('canyon') && g.medals.canyon >= 1, `stop ${g.stop}`);
  assert.equal(g.heli.cabin, 0);
});
test('rough flying costs the medal for good, but never throws the passengers out', () => {
  const { g } = tour('scenic', 'medium'), h = g.heli; let first;
  for (let t = 0; t < 40 && !g.crashed; t += STEP) { h.y = Math.max(h.y, 60); g.step({ fwd: Math.sin(t * 2), right: Math.sign(Math.sin(t)), yaw: 1, lever: 0.62 + 0.3 * Math.sin(t * 3) }); if (g.mood < 85) first ??= g.moodCap; }
  assert.equal(g.tour, 'river'); assert.equal(g.mood, 0); assert.ok(first === 84.9 && g.moodCap === 59.9); assert.ok(g.events.some(e => /gold is out of reach/.test(e.text)) && g.events.some(e => /silver is out of reach/.test(e.text)));
  const calm = tour('scenic', 'small').g; calm.mood = 80; for (let t = 0; t < 40; t += STEP) { Object.assign(calm.heli, { y: 60, vx: 0, vy: 0, vz: 0, pitch: 0, roll: 0, yawV: 0, thrust: massOf(calm.heli) * 9.81 }); calm.felt = 1; calm.time += STEP; stepTour(calm, STEP); }
  assert.ok(calm.mood > 82 && calm.mood < 85, `waiting in a hover wins no medal back: ${calm.mood}`);
});
test('the meter warns before comfort is lost, and the first moment is free', () => {
  const g = seatedGuests(onPad('peaks', 'small')), h = g.heli; g.toggleHook(); const lean = (roll, secs) => { for (let t = 0; t < secs; t += STEP) { Object.assign(h, { y: 80, grounded: false, vy: 0, yawV: 0, roll, thrust: massOf(h) * 9.81 }); g.time += STEP; stepTour(g, STEP); } return strainLevel(strainOf(g)); };
  assert.equal(lean(0.1, 0.5), 'fine'); assert.equal(lean(0.26, 0.5), 'near'); assert.equal(strainOf(g).name, 'Lean'); assert.equal(g.mood, 100);
  assert.equal(lean(0.4, T.comfortGrace - 0.1), 'over'); assert.equal(g.mood, 100); lean(0.4, 1); assert.ok(g.mood < 99);
});
test('the heavy helicopter carries the generator to the camp', () => {
  const g = onPad('power', 'heavy'), h = g.heli, drop = g.current.drop, over = (p, r = 2) => Math.hypot(p.x - g.hook.x, p.z - g.hook.z) < r && Math.hypot(h.vx, h.vz) < 1.5;
  for (const c of g.cargo) {
  flyTo(g, h, () => h.y + 20, () => h.y > 40); flyTo(g, c, () => (Math.hypot(h.x - c.x, h.z - c.z) > 40 && h.y > 200 ? 290 : 45), () => over(c), 300); flyTo(g, c, () => BASE.y + 15.6, () => g.hookable()); g.toggleHook();
  flyTo(g, { ...c }, () => 290, () => h.y > 270, 300); flyTo(g, drop, () => 290, () => over(drop, 3), 300);
  flyTo(g, drop, () => CAMP.y + 14, () => g.carry.onGround && over(drop, 5)); g.toggleHook(); settle(g, 0);
  h.fuel = g.spec.fuelMax; if (c === g.cargo[0]) flyTo(g, drop, () => 290, () => h.y > 270); else flyTo(g, drop, () => CAMP.y + 40, () => g.did('power'));
  }
});

function dropFrom(dx, craft = 'medium') {
  const g = startScenario('douse', { ...all, wind: 'off' }), h = g.heli, f = g.fires[0]; g.held = false;
  Object.assign(h, { x: f.x + dx, z: f.z, vx: 0, vz: 0 }); Object.assign(g.hook, { x: f.x + dx, z: f.z, vx: 0, vz: 0 });
  g.toggleHook(); g.events = [];
  for (let t = 0; t < 8 && !(g.water === 0 && !g.drop); t += STEP) g.step({ ...steer(g, h, 0, 0, 90) });
  return g;
}
test('a water drop always says whether it hit or missed', () => {
  const hit = dropFrom(0), miss = dropFrom(-70);
  assert.ok(hit.events.some(e => /hit\. Fire down to/.test(e.text)), JSON.stringify(hit.events));
  assert.ok(hit.fires[0].heat === 0 && fireLeft(hit) < 75, 'fire left ' + fireLeft(hit));
  assert.ok(miss.events.some(e => /^Missed\. The water landed \d+ m/.test(e.text)), JSON.stringify(miss.events));
  assert.ok(fireLeft(miss) > 99);
});
test('full left pedal holds the nose with a full bucket at full power, with pedal to spare, whatever the wind side', () => {
  for (const craft of ['small', 'medium']) for (let from = 0; from < 360; from += 45) {
    const S = specOf(craft), h = newHeli(0, 60, 0, 0, craft); h.grounded = false; h.lever = h.blade = 1; h.torque = 1;
    let need = 0;
    for (let t = 0; t < 10; t += STEP) {
      const a = from * Math.PI / 180;
      stepHeli(h, { ...centred, yaw: clamp(h.yaw * 1.2 + h.yawV, -1, 1), assist: false }, STEP, 0, { x: 0, y: -9.81 * (60 + S.bucketSize), z: 0 }, { x: 5 * Math.cos(a), y: 0, z: 5 * Math.sin(a) }, t);
      h.vx = h.vz = 0; h.y = 60;
      if (t > 1) need = Math.max(need, -h.pedalNeed);
    }
    assert.ok(need < 0.85 && Math.abs(h.yaw) < 1, `${craft}, wind ${from}: needs ${need.toFixed(2)}, yaw ${h.yaw.toFixed(2)}`);
  }
});
test('a load hanging to one side tips the helicopter, and the slider switches that off', () => {
  const lean = (k, x, z) => { const was = T.loadTilt; T.loadTilt = k; const h = airborne(0.85); for (let t = 0; t < 1.5; t += STEP) stepHeli(h, centred, STEP, 0, { x, y: -7000, z }, still, t); T.loadTilt = was; return h; };
  assert.ok(lean(0.5, 2500, 0).roll > lean(0, 2500, 0).roll + 0.04, 'load on the right tips the belly right, rotor left');
  assert.ok(lean(0.5, 0, 2500).pitch < lean(0, 0, 2500).pitch - 0.04, 'load trailing behind puts the nose down');
});

// Degrees between the nose and the flight path, after `secs` at a fixed speed.
const skidAfter = (v, secs, yaw = 0, from = 0.35, assist = true) => {
  const h = airborne(0.45); h.yaw = from;
  const fix = () => { h.vz = -v; h.vy = h.roll = h.rollV = h.pitch = h.pitchV = 0; h.torque = 0.6; };
  fly(h, secs, { ...centred, yaw, assist }, fix); fix();
  return (h.yaw - Math.atan2(-h.vx, -h.vz)) * 180 / Math.PI;
};
test('the tail fin lines the nose up faster the faster you fly, and does nothing at low speed', () => {
  for (const assist of [true, false]) {
    const [slow, mid, fast] = [12, 20, 30].map(v => skidAfter(v, 1, 0, 0.35, assist));
    assert.ok(slow > mid + 2 && mid > fast + 2, `${slow} ${mid} ${fast}`);
  }
  for (const v of [30, 45, 58]) assert.ok(Math.abs(skidAfter(v, 3)) < 1.5, `still off at ${v} m/s: ${skidAfter(v, 3)}`);
  const push = [20, 30, 45].map(v => skidAfter(v, 4, -1, 0));
  assert.ok(push[0] > push[1] && push[1] > push[2] && push[2] > 3, 'full pedal still skids the nose, less with speed: ' + push);
  const was = T.tailFin, on = skidAfter(6, 3); T.tailFin = 0; const off = skidAfter(6, 3); T.tailFin = was;
  assert.equal(on, off);
});
test('the tail fin test flight straightens out with hands off', () => {
  const g = startScenario('fin'), h = g.heli, skid = () => Math.abs(Math.sin(h.yaw - Math.atan2(-h.vx, -h.vz)));
  g.held = false; assert.ok(skid() > 0.3);
  for (let t = 0; t < 3; t += STEP) g.step({ ...centred, lever: h.lever });
  assert.ok(skid() < 0.06 && !g.crashed, 'skid ' + skid());
});

test('on the ground the pedals do nothing until the skids are light', () => {
  for (const yaw of [-1, 1]) {
    const g = new Game(), h = g.heli; g.options.wind = 'off';
    for (let t = 0; t < 4; t += STEP) g.step({ ...centred, yaw, assist: false, lever: 0.3 });
    assert.ok(h.grounded && Math.abs(h.yaw) < 0.01, 'turned ' + h.yaw);
  }
});
test('left pedal pushes, right pedal lets torque turn the nose: load favors right, low power favors left', () => {
  const rate = (yaw, torque) => { const h = airborne(0.6); for (let t = 0; t < 3; t += STEP) { h.torque = torque; h.roll = h.rollV = 0; stepHeli(h, { ...centred, yaw, assist: false }, STEP, 0, still, still, t); h.vx = h.vz = 0; } return Math.abs(h.yawV); };
  assert.ok(rate(1, 0.95) > 1.5 * rate(-1, 0.95), `loaded: right ${rate(1, 0.95)}, left ${rate(-1, 0.95)}`);
  assert.ok(rate(-1, 0.1) > 1.5 * rate(1, 0.1), `idle: right ${rate(1, 0.1)}, left ${rate(-1, 0.1)}`);
});

test('a patient is flown from the lake lodge to the hospital, and a brisk, smooth flight earns silver or better, over the mountains or through the Narrows', () => {
  for (const low of [false, true]) {
  const g = new Game(); g.skipTo('transport'); g.craft = 'medium'; g.placeAtPad('lodge'); const h = g.heli;
  settle(g, 3); assert.equal(g.tour, null); settle(g, 3); assert.equal(g.tour, 'patient');
  flyTo(g, LODGE, () => (low ? 60 : 165), () => h.y > (low ? 40 : 150), 90);
  if (low) { flyTo(g, { x: riverX(-1110), z: -1110 }, () => 45, () => h.y > 35 && h.z > -1140 && h.x < 110, 60, 14); while (h.z < -540) { const z = h.z; flyTo(g, { x: h.x + 2.2 * (riverX(z + 45) - h.x), z: z + 100 }, () => 50, () => h.z > z + 8, 60, 20); } }
  flyTo(g, HOSPITAL, () => (h.z < -500 && !low ? 215 : h.z < 380 ? 60 : 28), () => Math.hypot(h.x - HOSPITAL.x, h.z - HOSPITAL.z) < 6 && Math.hypot(h.vx, h.vz) < 2, 200, 38);
  flyTo(g, HOSPITAL, () => (h.agl > 7 ? HOSPITAL.y - 5 : h.y - 3), () => h.grounded); settle(g, 0.5);
  assert.ok(g.did('transport'), 'delivered'); assert.ok(g.medals.transport >= 2, g.events.at(-1).text);
  }
  // Waiting around is what kills the score.
  const slow = new Game(); slow.skipTo('transport'); slow.craft = 'medium'; slow.placeAtPad('lodge'); settle(slow, 65); const left = slow.mood;
  assert.ok(left > 83 && left < 90, 'patient at ' + left); settle(slow, 150); assert.equal(slow.tour === null || slow.mood < 60, true);
});
test('medals: care decides, a crash or no wind rules out gold, and a replay only ever improves them', () => {
  const run = o => ({ ...newRun(), ...o }), sling = jobOf('lumber'), fire = jobOf('fire'), tour = jobOf('scenic');
  assert.deepEqual([{}, { inside: false }, { worst: 95 }, { worst: 60 }, { crashes: 1 }, { calm: true }].map(o => judge(sling, run(o))), [3, 2, 2, 1, 2, 2]);
  assert.deepEqual([{}, { fanned: 4 }, { missed: 1 }, { missed: 3 }].map(o => judge(fire, run(o))), [3, 2, 2, 1]);
  assert.deepEqual([90, 70, 10].map(c => judge(tour, run(), c)), [3, 2, 1]);
  const g = new Game(); g.skipTo('scenic'); g.finishJob('', 70); assert.equal(g.medals.scenic, 2);
  assert.ok(g.pick('scenic')); g.finishJob('', 10); assert.equal(g.medals.scenic, 2);
  assert.ok(g.pick('scenic')); g.finishJob('', 95); assert.equal(g.medals.scenic, 3);
  assert.equal(g.done.filter(id => id === 'scenic').length, 1);
});
// Finishes a job on the spot, the way a barely good enough flight would.
const finish = (g, ...ids) => { for (const id of ids) { assert.ok(g.pick(id), `${id} is still locked: ${lockedBy(g, jobOf(id))}`); g.run.hurt = 1; g.finishJob('', 0); } return g; };
test('the order: jobs in the Wren on every map, then the Mule, and the Atlas near the end', () => {
  const g = finish(new Game(), 'survey'); assert.deepEqual(['city', 'arctic', 'jungle'].map(id => mapOpen(g, id)), [true, false, false]);
  assert.match(mapLockedBy(g, 'arctic'), /^Finish “Fly a scenic tour” in the autumn valley\.$/); assert.equal(g.travel('arctic'), false);
  assert.equal(g.pick('lumber'), false); assert.match(lockedBy(g, jobOf('lumber')), /^This needs the Mule, which arrives after 5 more jobs on any map\.$/);
  assert.match(leadsText(g, jobOf('scenic')), /reindeer home” in the frozen north/);
  g.pick('scenic'); g.events = []; g.finishJob('', 90); assert.match(g.events.at(-1).text, /now fly to the frozen north.*Bring the reindeer home \(Frozen north\)/);
  finish(g, 'courier', 'news', 'herd'); assert.equal(g.map, 'arctic'); assert.ok(mapOpen(g, 'jungle') && !g.owns('medium')); assert.match(leadsText(g, jobOf('scan')), /the Mule.*ridge helipad/);
  g.pick('scan'); g.events = []; g.finishJob('', 90); assert.ok(g.owns('medium')); assert.match(g.events.at(-1).text, /lends you their Mule/);
  assert.equal(g.pick('canyon'), false); assert.match(lockedBy(g, jobOf('canyon')), /oil rig” in the harbor city/);
  finish(g, 'lumber', 'fuel', 'rooftop', 'fire', 'shuttle', 'canyon', 'medicine', 'rescue', 'transport', 'ice', 'icebase', 'heliski');
  assert.equal(g.flownJobs, 18); assert.ok(!isOpen(g, jobOf('power'))); assert.match(lockedBy(g, jobOf('power')), /^This needs the Atlas, which arrives after 2 more jobs/);
  finish(g, 'peaks', 'canopy'); assert.ok(g.owns('heavy')); finish(g, 'power', 'pump', 'towers', 'bridge');
  assert.ok(g.pick('beacon') === false && g.pick('harvest')); const n = new Game(JSON.parse(JSON.stringify(g.save())));
  assert.equal(n.current.id, 'harvest'); assert.deepEqual([n.medals, [...n.done].sort()], [g.medals, [...g.done].sort()]);
});
test('nothing before the Mule needs it, wherever the player goes first', () => {
  const heavy = new Set(['lumber']); let size;
  do { size = heavy.size; for (const j of JOBS) if (j.needs.some(n => heavy.has(n))) heavy.add(j.id); } while (heavy.size > size);
  const light = JOBS.filter(j => j.kind !== 'lesson' && !heavy.has(j.id)); assert.ok(light.length >= AIRCRAFT.medium.after + 3, light.length);
  assert.equal(new Set(light.map(j => j.map)).size, 4);
  for (const j of light) if (j.kind === 'tour') assert.ok(TOURS[j.tour].people <= AIRCRAFT.small.seats, j.id); else for (const c of j.cargo ?? []) assert.ok(c.mass <= AIRCRAFT.small.lift, j.id);
});
test('bronze is enough to open everything, whichever job is flown first, and every map calls the player back', () => {
  for (const order of [a => a[0], a => a.at(-1)]) {
    const g = new Game(), trips = []; let next; g.calls.seen.push('stranded', 'watch', 'treetop', 'goats'); // all noticed from the air
    while ((next = order(allOpen(g)))) { finish(g, next.id); trips.push(next.map); }
    assert.ok(JOBS.every(j => j.kind === 'lesson' || g.medals[j.id] === 1)); assert.ok(!g.choosing);
    assert.ok(new Set(trips).size === 4 && trips.filter((m, i) => m !== trips[i - 1]).length > 4, 'maps are not played one after another');
  }
  for (const map of ['valley', 'city', 'arctic', 'jungle']) assert.ok(JOBS.some(j => j.map === map && j.needs.some(n => jobOf(n).map !== map)), map);
  assert.ok(JOBS.filter(j => j.craft === 'heavy').every(j => j.id === 'flood' || j.cargo.some(c => c.mass > AIRCRAFT.medium.lift)), 'only the Atlas can lift these');
});
test('when a map has nothing left to do, the button opens the world map', () => {
  const g = finish(new Game(), 'survey'); assert.ok(g.free && !g.awayNext, 'the valley has free flight instead'); assert.ok(g.travel('city')); assert.equal(g.current.id, 'courier', 'elsewhere the only job starts by itself'); finish(g, 'courier', 'news'); assert.ok(g.awayNext); assert.equal(g.buttonLabel, 'World map');
  assert.ok(g.travel('valley')); assert.equal(g.awayNext, false);
});
test('a save from before the maps were linked keeps its jobs, medals and Atlas', () => {
  const old = { v: 3, map: 'jungle', openAll: false, craft: 'heavy', fleet: { heavy: { fuel: 200, health: 90, wear: 5 } }, done: ['survey', 'lumber', 'fuel', 'scenic', 'chase', 'bridge'], medals: { scenic: 3, chase: 2, bridge: 1 }, best: {}, run: {}, job: 'relief', crashes: 0, flown: 99, lastPad: 'base', rig: 'hook', cargo: [] };
  let g = new Game(old);
  for (let i = 0; i < 2; i++) {
    assert.deepEqual([g.map, g.current.id, g.craft, Math.round(g.fleet.heavy.wear), g.medals.bridge], ['jungle', 'relief', 'heavy', 5, 1]);
    for (const id of ['canyon', 'peaks', 'power', 'chase', 'bridge', 'relief']) assert.ok(isOpen(g, jobOf(id)), id);
    for (const id of ['icebase', 'canopy', 'saw', 'transport', 'ice']) assert.ok(!isOpen(g, jobOf(id)), id);
    g = new Game(JSON.parse(JSON.stringify(g.save())));
  }
  assert.ok(g.travel('city') && g.travel('valley')); assert.ok(g.owns('heavy'));
});
test('a save from v0.28 keeps its helicopters and everything that was open', () => {
  const old = { v: 3, map: 'city', kept: { jobs: [], craft: [] }, craft: 'medium', fleet: {}, done: ['survey', 'lumber', 'fuel', 'harvest'], medals: { survey: 3, lumber: 2, fuel: 1, harvest: 1 }, best: {}, run: {}, job: 'rooftop', crashes: 0, flown: 99, lastPad: 'base', rig: 'hook', cargo: [] };
  let g = new Game(old);
  for (let i = 0; i < 2; i++) { assert.deepEqual([g.current.id, g.craft, g.medals.survey], ['rooftop', 'medium', 3]); for (const id of ['fire', 'rescue', 'scenic', 'rooftop', 'courier']) assert.ok(isOpen(g, jobOf(id)), id); assert.ok(!g.owns('heavy')); g = new Game(JSON.parse(JSON.stringify(g.save()))); }
  assert.ok(new Game({ ...old, done: [...old.done, 'rooftop', 'icebase'], job: null }).owns('heavy'));
  const first = new Game({ ...old, map: 'valley', craft: 'small', done: ['survey'], job: 'lumber' }); assert.equal(first.current.id, 'lumber'); assert.ok(first.owns('medium'));
});
test('a save from the old single line of jobs keeps its jobs, stars and helicopters', () => {
  const g = new Game({ v: 2, job: 7, craft: 'heavy', fleet: {}, stars: { river: 3, peaks: 2, canyon: 1 }, crashes: 0, flown: 99, lastPad: 'camp', rig: 'hook' });
  assert.equal(g.current.id, 'power'); assert.equal(g.craft, 'heavy');
  assert.deepEqual([g.medals.scenic, g.medals.peaks, g.medals.canyon, g.medals.fuel], [3, 2, 1, 1]);
});

test('picking up a load is gentle: no snatch, and bumps on the way up are forgiven', () => {
  for (const [up, side, climb] of [[14.5, 0, 0], [17.5, 0, 1], [15, 3, 2], [13, 2, 3]]) {
    const g = new Game(), h = g.heli, c = g.cargo[0]; g.options.wind = 'off'; let fastest = 0;
    Object.assign(h, { x: c.x + side, z: c.z, y: c.y + up, grounded: false }); Object.assign(g.hook, { x: c.x + side * 0.8, z: c.z, y: Math.max(c.y, h.y + 0.3 - T.lineLength) });
    g.toggleHook(); assert.equal(g.carry, c);
    for (let t = 0; t < 6; t += STEP) { h.y += t < 3 ? climb * STEP : 0; h.vx = h.vz = 0; h.vy = t < 3 ? climb : 0; g.stepLine(STEP); fastest = Math.max(fastest, Math.abs(c.vy)); }
    assert.equal(c.health, 100); assert.ok(fastest < 5, `load moved at ${fastest.toFixed(1)} m/s from ${up} m`);
  }
  // Once it has been up for a while, the ground hurts again. Trees always do.
  const g = new Game(), c = g.cargo[0]; c.grace = 1; g.knock(c, 6, 'the ground'); assert.equal(c.health, 100);
  c.grace = 0; g.knock(c, 6, 'the ground'); assert.ok(c.health < 80);
  const n = new Game(), d = n.cargo[0]; d.grace = 1; n.knock(d, 6, 'a tree'); assert.ok(d.health < 80);
});

test('a load can be carried after landing first', () => {
  const g = new Game(), c = g.cargo[0]; g.options.wind = 'off'; g.heli.y += 0.5; g.heli.grounded = false;
  for (let t = 0; t < 2; t += STEP) g.step({ fwd: 0, right: 0, yaw: 0, lever: 0 });
  assert.ok(g.heli.grounded);
  Object.assign(g.heli, { x: c.x, z: c.z, y: c.y + 30, grounded: false }); g.carry = c; c.y += 14;
  for (let t = 0; t < 1; t += STEP) g.step({ fwd: 0, right: 0, yaw: 0, lever: 0.6, assist: true });
  assert.equal(g.carry, c); assert.ok(!c.onGround);
});

test('a load can only be hooked at walking pace, whichever end of the line is moving', () => {
  const g = new Game(), c = g.cargo[0], over = (v, swing) => { g.events = []; Object.assign(g.heli, { x: c.x, z: c.z, y: c.y + 14, vx: v, vz: 0, grounded: false }); Object.assign(g.hook, { x: c.x, z: c.z, y: c.y + 1, vx: swing, vz: 0 }); g.toggleHook(); };
  for (const [v, swing] of [[12, 12], [12, 0], [0, 6]]) { over(v, swing); assert.equal(g.carry, null); assert.match(g.events[0].text, /Too fast/); assert.ok(!g.buttonReady); }
  over(1.5, 2); assert.equal(g.carry, c);
});

// Night jobs and the orchard: a pilot whose eyes trail the target a little.
function inField(id, craft = 'medium') {
  const g = startScenario({ search: 'infrared', chase: 'pursuit', frost: 'orchard', harvest: 'bundles' }[id], { ...all, wind: 'light' }); g.held = false; g.sight = { x: g.heli.x, z: g.heli.z };
  return g;
}
const look = (g, o, lag = 0.6) => { const k = Math.min(1, STEP / lag); g.sight.x += (o.x - g.sight.x) * k; g.sight.z += (o.z - g.sight.z) * k; };
const floor = p => Math.max(...[-30, 0, 30].flatMap(a => [-30, 0, 30].map(b => groundHeight(p.x + a, p.z + b))));

test('the night search ends with both hikers found and lit, the second one up the river', () => {
  const g = inField('search'), h = g.heli; let k = g.field.hiker;
  g.toggleHook(); assert.equal(g.ir, false);
  flyTo(g, k, () => floor(h) + 45, () => { look(g, k); return g.field.n === 1; }, 240, 14);
  assert.ok(!g.did('search') && !g.field.found); assert.match(g.brief, /gorge/); assert.ok(Math.hypot(g.target().x - SEARCH2.x, g.target().z - SEARCH2.z) < 1); k = g.field.hiker;
  flyTo(g, k, () => floor(h) + 45, () => { look(g, k); return g.did('search'); }, 400, 14);
  assert.ok(g.medals.search >= 2, 'medal ' + g.medals.search);
});
test('infrared alone finds nobody, and deer are not hikers', () => {
  const g = inField('search'), h = g.heli, k = g.field.hiker; g.ir = g.lampOff = true;
  Object.assign(h, { x: k.x + 20, z: k.z, y: k.y + 40, vx: 0, vz: 0 });
  // From the side away from the nearest rock, which would hide them.
  const hold = (o, secs) => { for (let t = 0; t < secs; t += STEP) { const r = ROCKS.reduce((a, b) => (Math.hypot(b.x - o.x, b.z - o.z) < Math.hypot(a.x - o.x, a.z - o.z) ? b : a)), d = Math.hypot(o.x - r.x, o.z - r.z) || 1; g.sight = { x: o.x, z: o.z }; h.x = o.x + (o.x - r.x) / d * 20; h.z = o.z + (o.z - r.z) / d * 20; h.y = o.y + 40; h.vx = h.vy = h.vz = 0; g.step({ ...centred, lever: 0.6 }); } };
  hold(k, 5); assert.ok(!g.field.found); assert.match(g.brief, /light/);
  switchLamp(g); assert.ok(g.ir && !g.lampOff, 'both at once'); const deer = g.field.hot.filter(o => o.kind === 'deer').sort((a, b) => Math.hypot(b.x - k.x, b.z - k.z) - Math.hypot(a.x - k.x, a.z - k.z))[0]; hold(deer, 1.5); assert.ok(!deer.known); assert.match(g.brief, /Hold the light on it/); hold(deer, 3); assert.ok(!g.field.found && deer.known);
  hold(k, 1.5); assert.ok(!g.field.found && fieldOf(g).dwell(g, g.field) > 0.3); hold(k, 3); assert.ok(g.field.found);
});
test('the lost hiker sits behind a rock, hidden from the valley side and lit from the other', () => {
  for (const r of [...ROCKS, ...ROCKS2]) {
    const g = inField('search'), k = g.field.hiker, h = g.heli; g.ir = false; Object.assign(k, { ...r.lee, home: { ...r.lee }, y: groundHeight(r.lee.x, r.lee.z) });
    const lit = (dx, dz) => { Object.assign(h, { x: k.x + dx, z: k.z + dz, y: k.y + 40, vx: 0, vy: 0, vz: 0 }); g.sight = { x: k.x, z: k.z }; g.step({ ...centred, lever: 0.6 }); return g.field.on; };
    assert.equal(lit(-4, 60), false, `${r.x}`); assert.ok(lit(0, -60) && lit(2, 0), `${r.x}`);
  }
});
test('a chase through the streets can be flown to the arrest', () => {
  for (let n = 0; n < 3; n++) {
    const g = inField('chase'), h = g.heli; let secs = 0;
    for (; secs < 400 && !g.did('chase'); secs += STEP) {
      const f = g.field, o = f.runner ?? f.car; look(g, o, 0.4);
      assert.ok(groundHeight(o.x, o.z) < 5, 'on the street, not in a building');
      const v = f.runner ? 0 : f.car.speed;
      g.step(pilot(g, { x: o.x - Math.sin(o.yaw) * v * 4, z: o.z - Math.cos(o.yaw) * v * 4 }, 88, 30)); assert.equal(g.crashed, 0);
    }
    assert.ok(g.medals.chase >= 2, `medal ${g.medals.chase} after ${secs.toFixed(0)} s`);
  }
});
test('a building between the light and the car hides it', () => {
  const g = inField('chase'), h = g.heli, c = g.field.car, hold = (x, y, z) => { Object.assign(h, { x, y, z, vx: 0, vy: 0, vz: 0 }); g.sight = { x: c.x, z: c.z }; g.step({ ...centred, lever: 0.6 }); return g.field.on; };
  assert.ok(hold(c.x, 60, c.z)); assert.equal(hold(c.x, 25, c.z + 85), false);
});

// The light jobs for the Wren.
test('waiting on the ground for minutes with the wind off leaves the helicopter whole', () => {
  const g = new Game(); g.options = { ...all, wind: 'off' }; settle(g, 150); const h = g.heli;
  assert.ok([h.x, h.y, h.fuel, h.rpm].every(Number.isFinite) && h.grounded);
});
test('organ courier: five roofs in the Wren, brisk and soft is silver or better, and every box starts fresh', () => {
  for (const wind of ['light', 'breezy']) {
    const g = startScenario('courier', { ...all, wind }), h = g.heli; flyTo(g, HELIPORT, () => 70, () => h.y > 55); g.face = undefined;
    for (const { at: r } of STOPS) {
      const n = g.field.stop, from = { x: h.x, z: h.z }, long = Math.hypot(r.x - from.x, r.z - from.z), aside = s => { const k = clamp(((s.x - from.x) * (r.x - from.x) + (s.z - from.z) * (r.z - from.z)) / long ** 2, 0, 1); return Math.hypot(s.x - from.x - k * (r.x - from.x), s.z - from.z - k * (r.z - from.z)); };
      const clear = Math.max(r.y, ...towers.filter(s => aside(s) < 45).map(s => s.top)) + 16; flyTo(g, from, () => clear, () => h.y > clear - 3);
      flyTo(g, r, () => clear, () => Math.hypot(h.x - r.x, h.z - r.z) < 4 && Math.hypot(h.vx, h.vz) < 1.5, 120, 26);
      flyTo(g, r, () => h.y - (h.y - r.y > 6 ? 5 : 2.2), () => h.grounded); for (let t = 0; t < 4 && g.did('courier') === false && g.field.stop === n; t += STEP) g.step({ ...centred, lever: 0 });
      if (!g.did('courier')) { assert.equal(g.field.stop, n + 1, r.name); flyTo(g, { x: r.x, z: r.z }, () => 70, () => h.y > r.y + 12); }
    }
    assert.ok(g.did('courier') && g.medals.courier >= 2, `${wind}: ${g.events.at(-1).text}`);
  }
  const slow = startScenario('roofpad', { ...all, wind: 'off' }); slow.held = false; Object.assign(slow.heli, { x: HELIPORT.x, z: HELIPORT.z, y: groundHeight(HELIPORT.x, HELIPORT.z), vx: 0, vz: 0, grounded: true }); settle(slow, 100); assert.ok(slow.field.left < 65 && slow.field.left > 50, slow.field.left);
  const n = startScenario('courier', { ...all, wind: 'off' }); Object.assign(n.field, { stop: 2, box: 'donor heart', left: 90, kept: [50] }); assert.match(n.gauge.name, /donor heart/); assert.equal(n.gauge.text, '90%'); assert.deepEqual(n.gauge.extra, ['Average of 2', '70%']); assert.equal(standing(n).medal, 2);
});
/** The ground at the middle of the view when it points at `o`. */
const middleOf = (h, o) => { const k = (h.y - 2) / Math.max(1, h.y - o.y); return { x: h.x + (o.x - h.x) * k, z: h.z + (o.z - h.z) * k }; };
test('breaking news: circling the fire and following the boat with the story in the middle earns a medal', () => {
  const g = startScenario('blaze', { ...all, wind: 'breezy' }), h = g.heli; g.held = false; g.sight = { ...BLAZE }; let a = Math.atan2(h.x - BLAZE.x, h.z - BLAZE.z), t = 0;
  for (; t < 400 && !g.did('news'); t += STEP) {
    const f = g.field, b = f.boat; look(g, f.story === 'boat' ? b : BLAZE, 0.4);
    if (f.story === 'fire') { a = Math.atan2(h.x - BLAZE.x, h.z - BLAZE.z) + 0.55; g.step(pilot(g, { x: BLAZE.x + Math.sin(a) * 88, z: BLAZE.z + Math.cos(a) * 88 }, 62, 11)); }
    else g.step(pilot(g, { x: b.x - Math.sin(b.yaw) * 70, z: b.z - Math.cos(b.yaw) * 70 }, 40, 24));
    assert.equal(g.crashed, 0);
  }
  assert.ok(g.medals.news >= 2, `medal ${g.medals.news} after ${t.toFixed(0)} s, ${g.events.at(-1)?.text}`);
});
test('breaking news: a camera aimed by hand turns with the nose, follows the story once it has it, and every side has to be filmed', () => {
  const g = startScenario('blaze', { ...all, wind: 'light' }), h = g.heli, cam = { yaw: 0, pitch: -0.5 }; g.held = false; let a, t = 0, turned = 0;
  const see = () => { const k = 60, flat = Math.cos(cam.pitch), w = h.yaw + cam.yaw; g.sight = { x: h.x - Math.sin(w) * flat * k, y: h.y + Math.sin(cam.pitch) * k, z: h.z - Math.cos(w) * flat * k, screen: true }; };
  see(); g.step({ ...centred, lever: h.lever }, STEP); cam.yaw = 1.5; see(); tracks(g, cam, false, STEP); assert.equal(cam.yaw, 1.5, 'off the story it stays where it was put'); assert.equal(shot(g).wrong, 'frame'); g.step({ ...centred, lever: h.lever }, STEP); assert.match(fieldOf(g).brief(g, g.field), /red arrow/);
  const aimAt = o => { cam.yaw = Math.atan2(h.x - o.x, h.z - o.z) - h.yaw + 0.1; cam.pitch = Math.atan2(o.y - h.y, Math.hypot(o.x - h.x, o.z - h.z)); see(); }; aimAt(BLAZE);
  for (; t < 200 && g.field.story === 'fire'; t += STEP) {
    a = Math.atan2(h.x - BLAZE.x, h.z - BLAZE.z) + 0.55; g.step(pilot(g, { x: BLAZE.x + Math.sin(a) * 88, z: BLAZE.z + Math.cos(a) * 88 }, 62, 11)); tracks(g, cam, false, STEP); see();
    const w = filmed(g); if (w && w.left < 11 && w.left > 1 && g.field.on) assert.match(fieldOf(g).brief(g, g.field), /to the right: \d+ of 12/); if (w) turned = Math.max(turned, 12 - w.left);
  }
  assert.ok(turned >= 11 && g.field.story === 'boat', `${turned} sides after ${t.toFixed(0)} s`); assert.ok(t > 30); assert.equal(filmed(g), null); aimAt(g.field.boat);
  for (t = 0; t < 120 && !g.did('news'); t += STEP) { const b = g.field.boat; if (Math.hypot(b.x - h.x, b.z - h.z) > 120) aimAt(b); g.step(pilot(g, { x: b.x - Math.sin(b.yaw) * 70, z: b.z - Math.cos(b.yaw) * 70 }, 40, 24)); if (!g.field) break; tracks(g, cam, false, STEP); see(); }
  assert.ok(g.did('news'));
});
test('breaking news: looking away, a building in between or a wild turn is not good footage; a camera operator helps thumbs', () => {
  const g = startScenario('blaze', { ...all, wind: 'off' }), h = g.heli, wrong = (o, s = BLAZE) => { Object.assign(h, { x: BLAZE.x + 80, z: BLAZE.z, y: 60, pitch: 0, roll: 0, yawV: 0, vrs: 0, ...o }); g.sight = middleOf(h, { y: BLAZE.y + 3, ...s }); return shot(g).wrong; };
  assert.deepEqual([wrong({}), wrong({ roll: 0.6 }), wrong({ x: BLAZE.x + 200, y: 160 }), wrong({ y: 48, x: BLAZE.x + 15 }), wrong({ y: 5, x: BLAZE.x - 110, z: 40 })], ['', 'shaky', 'far', 'near', 'hidden']);
  const side = { x: BLAZE.x, z: BLAZE.z + 40 }; assert.equal(wrong({}, side), 'frame'); g.crewLight = true; assert.equal(wrong({}, side), '');
});
test('reindeer: driven home from behind in the Wren, and they panic when the helicopter comes too close', () => {
  const g = startScenario('herd', { ...all, wind: 'breezy' }), h = g.heli; let t = 0;
  flyTo(g, h, () => 60, () => h.y > 50); flyTo(g, { x: HERD.x + 70, z: HERD.z - 100 }, () => 75, () => Math.hypot(h.x - HERD.x - 70, h.z - HERD.z + 100) < 15);
  for (; t < 400 && !g.did('herd'); t += STEP) {
    // Behind whichever animal is furthest from the pen, a little to its side of the herd.
    const loose = g.field.deer.filter(o => !o.home), mid = { x: loose.reduce((n, o) => n + o.x, 0) / loose.length, z: loose.reduce((n, o) => n + o.z, 0) / loose.length }, d = Math.hypot(mid.x - PEN.x, mid.z - PEN.z) || 1;
    g.step(pilot(g, { x: mid.x + (mid.x - PEN.x) / d * 38, z: mid.z + (mid.z - PEN.z) / d * 38 }, groundHeight(h.x, h.z) + 34, 12)); assert.equal(g.crashed, 0);
  }
  assert.ok(g.medals.herd >= 2, `medal ${g.medals.herd} after ${t.toFixed(0)} s, home ${g.field?.deer?.filter(o => o.home).length}`); assert.ok(t > 25);
  const low = startScenario('drive', all); low.held = false; for (let t = 0; t < 60 && low.field.calm >= 70; t += STEP) { const o = low.field.deer.reduce((a, b) => (Math.hypot(a.x - low.heli.x, a.z - low.heli.z) < Math.hypot(b.x - low.heli.x, b.z - low.heli.z) ? a : b)); const d = Math.hypot(o.x - low.heli.x, o.z - low.heli.z) || 1; low.step(pilot(low, { x: o.x + (o.x - low.heli.x) / d * 80, z: o.z + (o.z - low.heli.z) / d * 80 }, groundHeight(low.heli.x, low.heli.z) + 14, 14)); }
  assert.ok(low.field.calm < 70, low.field.calm);
});
test('thin ice: a light touch drills all three places; full weight cracks it and goes through', () => {
  const g = startScenario('ice', { ...all, wind: 'light' }), h = g.heli; settle(g, 4); assert.equal(g.field.phase, 'fly');
  flyTo(g, VILLAGE, () => 50, () => h.y > 45);
  for (const s of g.field.spots) {
    flyTo(g, s, () => 40, () => Math.hypot(h.x - s.x, h.z - s.z) < 2 && Math.hypot(h.vx, h.vz) < 1, 200, 26); flyTo(g, s, () => h.y - 1.6, () => h.grounded, 90);
    let lever = h.lever; for (let t = 0; t < 40 && !s.done; t += STEP) { lever = clamp(lever + ((g.field.load - s.bears * 0.6) > 0 ? 0.06 : -0.06) * Math.min(1, Math.abs(g.field.load - s.bears * 0.6) / massOf(h) * 8) * STEP, 0, 1); const p = pilot(g, s, h.y); g.step({ ...p, lever }); }
    assert.ok(s.done, `load ${g.field.load.toFixed(2)}, worked ${s.work.toFixed(1)}`); flyTo(g, s, () => 40, () => h.y > 32);
  }
  flyTo(g, VILLAGE, () => 50, () => near(g, VILLAGE), 200, 26); landAt(g, VILLAGE); assert.ok(g.medals.ice >= 2, g.events.at(-1).text); assert.equal(h.cabin, 0);
  const heavy = startScenario('thin', { ...all, wind: 'off' }), s = THIN[0]; Object.assign(heavy.heli, { x: s.x, z: s.z, y: groundHeight(s.x, s.z) + 0.1, vy: 0 }); heavy.held = false; settle(heavy, 9); assert.equal(heavy.crashes, 1); assert.ok(heavy.events.some(e => /ice broke/.test(e.text)));
});
test('ruin scan: five level lines in the Wren; too high, too fast or in the rain leaves gaps', () => {
  const g = startScenario('laser', { ...all, wind: 'light' }), h = g.heli; g.held = false; let way = 1;
  const steady = () => (groundHeight(h.x + way * 10, h.z) + groundHeight(h.x + way * 45, h.z)) / 2 + 78;
  // Rain blinds the laser for a while, so whatever is left gets another pass.
  for (let n = 0, i = 0; n < 15 && !g.did('scan'); n++, way = -way, i = (i + 1) % SCAN.lines) {
    if (!g.field.cells.some(c => c.line === i && !c.done)) { way = -way; continue; }
    const end = { x: SCAN.x + way * (SCAN.long / 2 + 60), z: lineZ(i) };
    flyTo(g, { x: SCAN.x - way * (SCAN.long / 2 + 45), z: lineZ(i) }, steady, () => Math.abs(h.z - lineZ(i)) < 3 && Math.hypot(h.vz) < 1.5, 120, 14);
    for (let t = 0; t < 120 && !g.did('scan') && (end.x - h.x) * way > 25; t += STEP) { g.step(pilot(g, { x: h.x + way * 100, z: lineZ(i) + (lineZ(i) - h.z) * 5 }, steady(), 13)); assert.equal(g.crashed, 0); }
  }
  assert.ok(g.medals.scan >= 2, `medal ${g.medals.scan}, gaps ${g.field?.gaps}, left ${g.field?.cells?.filter(c => !c.done).length}, ${g.events.at(-1)?.text}`);
  const bad = (o, rain = 0) => { const b = startScenario('laser', { ...all, wind: 'off' }); Object.assign(b.heli, o); b.rain.here = rain; return blind(b); };
  assert.deepEqual([bad({ agl: 80 }), bad({ agl: 130 }), bad({ agl: 80, vx: 30 }), bad({ agl: 80, roll: 0.4 }), bad({ agl: 80 }, 0.8)], ['', 'high', 'fast', 'lean', 'rain']);
});

test('man overboard: found with infrared and the light, lifted from the water, landed on the hospital roof', () => {
  for (const craft of ['medium', 'small']) {
    const rope = craft === 'small', g = startScenario('infrared2', { ...all, wind: 'light' }); if (rope) { g.craft = 'small'; g.placeAtPad('base'); fit(g, 'rope'); g.held = false; }
    const h = g.heli, f = g.field, s = f.sailor, roof = ROOFS[1]; g.held = false; g.sight = { x: s.x, z: s.z }; g.ir = false;
    if (rope) flyTo(g, HELIPORT, () => 90, () => h.y > 80);
    flyTo(g, s, () => WATER + 45, () => { look(g, s); return f.phase === 'lift'; }, 240, 20); assert.ok(f.hold === s && !g.lampOn);
    const over = rope ? WATER + 26 : WATER + 14; flyTo(g, s, () => over + 6, () => Math.hypot(h.x - s.x, h.z - s.z) < 2.5 && Math.hypot(h.vx, h.vz) < 0.8, 120, 12);
    if (!rope) g.toggleHook(); flyTo(g, s, () => over - (rope ? 1.5 : 0), () => g.aboard, 90); assert.ok(g.hook.y > WATER - 0.6);
    if (rope) { flyTo(g, s, () => 125, () => h.y > 118); flyTo(g, roof, () => 125, () => Math.hypot(h.x - roof.x, h.z - roof.z) < 2.5 && Math.hypot(h.vx, h.vz) < 0.8, 200, 14); flyTo(g, roof, () => h.y - (g.hook.y - roof.y > 6 ? 5 : 1.5), () => g.hook.onGround, 120); const y = h.y - 1; flyTo(g, roof, () => y, () => g.did('overboard'), 30); }
    else {
      flyTo(g, s, () => over + 12, () => h.y > over + 8); g.toggleHook(); flyTo(g, { x: s.x - 900, z: s.z - 200 }, () => 100, () => stowed(g), 90, 9);
      flyTo(g, roof, () => 100, () => Math.hypot(h.x - roof.x, h.z - roof.z) < 3 && Math.hypot(h.vx, h.vz) < 1, 200, 24); flyTo(g, roof, () => h.y - (h.y - roof.y > 6 ? 4 : 1.8), () => h.grounded, 90); settle(g, 1);
    }
    assert.ok(g.did('overboard') && g.medals.overboard >= 2, `${craft} ${f.phase} ${f.left.toFixed(0)} ${g.events.at(-1).text}`);
  }
});
test('man overboard: a seal is not a sailor, and the cold ends the attempt', () => {
  const g = startScenario('infrared2', { ...all, wind: 'off' }), f = g.field, o = f.hot[1]; Object.assign(g.heli, { x: o.x, z: o.z + 30, y: 40 }); g.held = false; g.ir = false;
  for (let t = 0; t < 3 && f.hot.includes(o); t += STEP) { g.sight = { x: o.x, z: o.z }; const p = pilot(g, { x: o.x, z: o.z + 30 }, 40); g.step(p); } assert.ok(!f.hot.includes(o) && f.phase === 'search');
  f.left = 0.0001; g.step(centred); assert.ok(g.events.some(e => e.type === 'job-failed') && g.field.left > 99 && g.heli.grounded !== false);
});
test('the sleeping tapir: a calm flight in the Wren earns silver, wild swinging wakes it', () => {
  const g = startScenario('tapir', { ...all, wind: 'light' }), h = g.heli, c = g.cargo[0], to = VILLAGES.hills, over = (p, r) => Math.hypot(p.x - g.hook.x, p.z - g.hook.z) < r && Math.hypot(h.vx, h.vz) < 1;
  const high = () => Math.max(120, floor(h) + 60); flyTo(g, h, () => 120, () => h.y > 80);
  flyTo(g, c, high, () => over(c, 2), 300, 22); flyTo(g, c, () => c.y + 15.4, () => g.hookable()); g.toggleHook(); assert.equal(g.carry, c); g.step(pilot(g, c, h.y)); assert.match(g.gauge.text, /100|99/);
  flyTo(g, { ...c }, () => 120, () => h.y > 100); flyTo(g, to, high, () => over(to, 3), 300, 15); flyTo(g, to, () => h.y - (g.carry.y - to.y > 8 ? 4 : 1.2), () => c.onGround, 120); g.toggleHook(); settle(g, 0.2);
  assert.ok(g.did('tapir') && g.medals.tapir >= 2, `${g.field?.sleep} ${g.events.at(-1).text}`);
  const wild = startScenario('tapirfly', { ...all, wind: 'off' }); wild.held = false; let kicked = false;
  for (let t = 0; t < 150 && !wild.events.some(e => e.type === 'job-failed'); t += STEP) { const p = { x: wild.heli.x + 70 * Math.sign(Math.sin(t * 0.9)), z: wild.heli.z }; wild.step(pilot(wild, p, 150)); kicked ||= wild.field.sleep < 40; assert.equal(wild.crashed, 0); }
  assert.ok(kicked && !wild.carry && wild.field.sleep === 100 && Math.hypot(wild.cargo[0].x - VILLAGES.school.x, wild.cargo[0].z - VILLAGES.school.z) < 1);
});
test('the flood: 33 people in three trips of the Atlas, and the dry spot shrinks', () => {
  const g = startScenario('flood', { ...all, wind: 'breezy' }), h = g.heli, a = VILLAGES.fishers, b = VILLAGES.hills, first = drySpot(g.field).r; assert.equal(g.craft, 'heavy');
  const hop = p => { const from = { x: h.x, z: h.z }, up = () => Math.max(groundHeight(from.x, from.z), p.y) + 50; flyTo(g, from, up, () => h.y > up() - 8, 120); flyTo(g, p, () => Math.max(up(), floor(h) + 45), () => Math.hypot(h.x - p.x, h.z - p.z) < 2 && Math.hypot(h.vx, h.vz) < 1, 300, 30); flyTo(g, p, () => h.y - (h.agl > 8 ? 4.5 : 1.8), () => h.grounded, 120); };
  for (let trip = 1; trip <= 3; trip++) { hop(a); settle(g, 9); assert.equal(g.field.aboard, 11, `trip ${trip}`); hop(b); settle(g, 6); if (trip < 3) assert.equal(g.field.safe, trip * 11); }
  assert.ok(g.did('flood') && g.medals.flood >= 2, g.events.at(-1).text); assert.equal(g.heli.cabin, 0);
  const late = startScenario('floodland', all); assert.ok(drySpot(late.field).r < first - 2); late.field.dry = 0.0001; late.held = false; late.step(centred); assert.equal(late.field.waiting, 33);
});

// The harbor city.
const inCity = (id, craft = 'medium') => { const g = startScenario(id, { ...all, wind: 'light' }); g.held = false; return g; };
test('the city jobs can be slung from the dock to a roof and to the rig', () => {
  for (const [id, cruise] of [['rooftop', 125], ['pump', 95]]) {
    const g = inCity(id), h = g.heli, drop = g.current.drop, top = groundHeight(drop.x, drop.z);
    while (g.current?.id === id) {
      const c = g.cargo.find(c => !c.delivered), over = p => Math.hypot(p.x - g.hook.x, p.z - g.hook.z);
      flyTo(g, h, () => 70, () => h.y > 60); flyTo(g, c, () => 60, () => over(c) < 2 && Math.hypot(h.vx, h.vz) < 1.5); flyTo(g, c, () => c.y + 15.6, () => g.hookable()); g.toggleHook();
      const from = { x: c.x, z: c.z };
      flyTo(g, from, () => cruise, () => h.y > cruise - 12); flyTo(g, drop, () => cruise, () => over(drop) < 2.5 && Math.hypot(h.vx, h.vz) < 1.2, 300);
      flyTo(g, drop, () => Math.max(top + 14, h.y - 2.5), () => g.carry.onGround && over(drop) < 5); g.toggleHook();
      flyTo(g, drop, () => cruise, () => h.y > cruise - 12); h.fuel = g.spec.fuelMax;
    }
    assert.ok(g.medals[id] >= 2, `${id}: medal ${g.medals[id]}, ${g.events.filter(e => /hit|hurt/.test(e.type)).map(e => e.text)}`);
  }
});
test('the rig crews trade places on the landing deck, and both rides count', () => {
  const g = inCity('shuttle'), h = g.heli; settle(g, 0.5); assert.equal(g.buttonLabel, 'Board'); g.toggleHook(); assert.equal(g.tour, 'rig');
  flyTo(g, HELIPORT, () => 90, () => h.y > 80); flyTo(g, RIG, () => 90, () => near(g, RIG), 300, 17); landAt(g, RIG);
  assert.ok(h.y > 33 && g.pad.id === 'rig'); settle(g, 6); assert.equal(g.out, false); assert.equal(g.tour, 'rig');
  flyTo(g, RIG, () => 90, () => h.y > 80); flyTo(g, HELIPORT, () => 90, () => near(g, HELIPORT), 300, 17); landAt(g, HELIPORT);
  assert.ok(g.medals.shuttle >= 2, `medal ${g.medals.shuttle}`);
});
/** Sets down in the ring on the ship's deck while it sails, and waits there with the lever down. */
function landOn(g, f) {
  const h = g.heli, off = () => Math.hypot(f.x - h.x, f.z - 22 - h.z), slip = () => Math.hypot(h.vx, h.vz + f.speed);
  const go = (up, stop, secs) => { for (let i = 0; i < secs; i += STEP) { g.face = 0; g.step(follow(g, f.x - h.x, f.z - 22 - h.z, up(), 0, -f.speed)); assert.equal(g.crashed, 0, g.events.findLast(e => e.type === 'crash')?.text); if (stop()) return true; } return false; };
  assert.ok(go(() => f.y + 12, () => off() < 1 && slip() < 0.8, 260), `never above it: ${off()}`);
  assert.ok(go(() => (off() < 2 ? f.y - 4 : Math.max(h.y, f.y + 3)), () => h.grounded, 90), 'never down');
  g.face = undefined; for (let i = 0; i < 12 && f.phase === 'fly'; i += STEP) g.step({ ...centred, lever: 0 });
}
test('the harbor pilot steps off on the deck of the ship while it sails', () => {
  for (const craft of ['medium', 'small']) {
    const g = inCity('ship'), h = g.heli; g.craft = craft; g.heli.craft = craft; g.placeAtPad(); settle(g, 0.5); settle(g, 5); assert.ok(g.heli.cabin && g.field.phase === 'fly');
    const f = g.field, me = g.heli, spot = { get x() { return f.x; }, get z() { return f.z - 22 - f.speed * 8.4; } };
    flyTo(g, HELIPORT, () => 65, () => me.y > 55); flyTo(g, spot, () => 40, () => Math.hypot(me.x - f.x, me.z - f.z + 22) < 4, 300);
    landOn(g, f);
    assert.equal(f.phase, 'clear'); assert.equal(me.cabin, 0);
    flyTo(g, spot, () => 60, () => g.did('ship'), 120);
    assert.ok(g.medals.ship >= 2, `${craft}: medal ${g.medals.ship}, comfort ${g.comfort}`);
    assert.ok(f.z < LANE.from - 100, 'it kept sailing');
  }
});
const over = (g, p, r = 2) => Math.hypot(p.x - g.heli.x, p.z - g.heli.z) < r && Math.hypot(g.heli.vx, g.heli.vz) < 1.2;
test('both loads for the ice station can be slung across the pack ice', () => {
  const g = inCity('icebase'), h = g.heli; assert.equal(g.map, 'arctic'); g.craft = 'medium';
  while (g.current?.id === 'icebase') {
    const c = g.cargo.find(c => !c.delivered), hook = p => Math.hypot(p.x - g.hook.x, p.z - g.hook.z);
    flyTo(g, h, () => 70, () => h.y > 60); flyTo(g, c, () => 60, () => hook(c) < 2 && Math.hypot(h.vx, h.vz) < 1.5); flyTo(g, c, () => c.y + 15.6, () => g.hookable()); g.toggleHook();
    flyTo(g, { x: c.x, z: c.z }, () => 75, () => h.y > 65); flyTo(g, STATION_DROP, () => 75, () => hook(STATION_DROP) < 2.5 && Math.hypot(h.vx, h.vz) < 1.2, 300);
    flyTo(g, STATION_DROP, () => Math.max(16, h.y - 2.5), () => g.carry.onGround && hook(STATION_DROP) < 5); g.toggleHook(); flyTo(g, STATION_DROP, () => 75, () => h.y > 60); h.fuel = g.spec.fuelMax;
  }
  assert.ok(g.medals.icebase >= 2, `medal ${g.medals.icebase}`);
});
test('ski lift towers are held on their footings until bolted; one let go early falls over', () => {
  const g = inCity('towers'), h = g.heli, hook = p => Math.hypot(p.x - g.hook.x, p.z - g.hook.z);
  const fetch = () => { const c = g.cargo.find(c => !c.delivered); flyTo(g, h, () => 175, () => h.y > 60); flyTo(g, c, () => 60, () => hook(c) < 2 && Math.hypot(h.vx, h.vz) < 1.5); flyTo(g, c, () => c.y + 24.4, () => g.hookable()); g.toggleHook(); assert.equal(g.carry, c); flyTo(g, { x: c.x, z: c.z }, () => 175, () => h.y > 80); return c; };
  while (g.current?.id === 'towers') {
    const c = fetch(), to = g.spot, y = groundHeight(to.x, to.z), n = g.cargo.filter(c => c.delivered).length;
    flyTo(g, to, () => 175, () => hook(to) < 2.5 && Math.hypot(h.vx, h.vz) < 1, 300);
    flyTo(g, to, () => Math.max(y + 23.6, h.y - 2.5), () => c.delivered, 120);
    assert.ok(!g.carry); assert.ok(n === 2 || g.spot === FOOTINGS[n + 1]); h.fuel = g.spec.fuelMax;
  }
  assert.ok(g.medals.towers >= 2, `medal ${g.medals.towers}: ${g.events.filter(e => /hit|hurt|lost/.test(e.type)).map(e => e.text)}`);
  const b = startScenario('footing', { fuel: true, damage: true, wind: 'off' }), c = b.carry; b.toggleHook(); for (let t = 0; t < 9; t += STEP) b.step({ ...centred, lever: 0.55 });
  assert.ok(b.run.worst === 0 && Math.hypot(c.x - c.home.x, c.z - c.home.z) < 1, 'a new one waits in the village');
});
test('heli-skiing: a toe-in on a slope too steep to land on, then a pickup in deep snow', () => {
  const g = inCity('heliski'), h = g.heli, f = g.field; settle(g, 5); assert.equal(f.phase, 'up'); assert.ok(h.cabin > 400);
  const full = h.cabin, top = groundHeight(SKI_TOP.x, SKI_TOP.z); assert.equal(g.canSwitch, false); assert.equal(g.canPick, false);
  g.face = 0; flyTo(g, VILLAGE, () => 235, () => h.y > 60); flyTo(g, { x: SKI_TOP.x, z: SKI_TOP.z + 60 }, () => 240, () => over(g, { x: SKI_TOP.x, z: SKI_TOP.z + 60 }, 6), 300);
  flyTo(g, SKI_TOP, () => top + 12, () => over(g, SKI_TOP, 1.5) && h.y < top + 14, 120); 
  flyTo(g, SKI_TOP, () => Math.max(top + 0.35, h.y - 1.2), () => { if (f.out === 2) assert.ok(h.cabin < full); return f.phase === 'meet'; }, 90);
  assert.ok(h.cabin === 0 && !g.crashes); const s = { x: SKI_TOP.x, z: SKI_TOP.z + 30 }; flyTo(g, s, () => top + 25, () => h.z > SKI_TOP.z + 20);
  flyTo(g, SKI_END, () => Math.max(groundHeight(h.x, h.z) + 40, 130), () => near(g, SKI_END), 200); landAt(g, { ...SKI_END, y: groundHeight(SKI_END.x, SKI_END.z) }); settle(g, 6); assert.equal(f.phase, 'home');
  flyTo(g, SKI_END, () => 150, () => h.y > 130); flyTo(g, VILLAGE, () => 120, () => near(g, VILLAGE), 200); landAt(g, VILLAGE);
  assert.ok(g.medals.heliski >= 2 && h.cabin === 0, `medal ${g.medals.heliski}, comfort ${g.comfort}`);
});
test('avalanche charges: one on each slope and away in time is gold; staying is not', () => {
  const g = inCity('blast'), h = g.heli, f = g.field; flyTo(g, VILLAGE, () => 240, () => h.y > 90);
  for (let i = 0; i < 4; i++) {
    const s = CORNICES[i], n = f.slabs.filter(s => s.gone).length; flyTo(g, s, () => s.y ?? 245, () => over(g, s, 3) && g.buttonReady, 300); assert.equal(g.buttonLabel, 'Drop charge'); g.toggleHook();
    flyTo(g, { x: s.x, z: s.z + 160 }, () => 250, () => f.slabs.filter(s => s.gone).length > n, 30);
  }
  flyTo(g, { x: 0, z: -300 }, () => 250, () => g.did('blast'), 60); assert.ok(!g.run.missed); assert.equal(g.medals.blast, 3);
  const b = startScenario('charge', { fuel: true, damage: true, wind: 'off' }), s = b.field.slabs[3]; Object.assign(b.heli, { x: s.x, z: s.z, vx: 0 }); b.toggleHook();
  flyTo(b, s, () => s.y + 25, () => s.gone, 20); assert.ok(b.run.close === 1 && b.heli.health < 100);
});
test('a buried skier is found by the beacon alone, dug out and lifted to the clinic, by winch and by rope, wherever they lie', () => {
  // The game picks the place at random. Here: near the middle, and at the edge, where the beacon is out of range at first.
  for (const [craft, away, turn] of [['medium', 15, 1], ['medium', DEBRIS.r - 5, 0], ['small', 15, 4], ['small', DEBRIS.r - 5, 0.8], ['small', DEBRIS.r - 5, 4.7]]) {
    const g = inCity('beacon'), rope = craft === 'small'; g.craft = craft; g.heli.craft = craft; g.placeAtPad(); settle(g, 0.5); g.toggleHook(); assert.equal(g.rig, rope ? 'rope' : 'hoist');
    const f = g.field, h = g.heli, high = rope ? 45 : 32, up = () => Math.max(groundHeight(h.x, h.z), groundHeight(DEBRIS.x, DEBRIS.z)) + high;
    const there = { x: DEBRIS.x + Math.cos(turn) * away, z: DEBRIS.z + Math.sin(turn) * away }; Object.assign(f.skier, there, { y: groundHeight(there.x, there.z) });
    flyTo(g, VILLAGE, () => 90, () => h.y > 50); flyTo(g, { x: DEBRIS.x, z: DEBRIS.z }, up, () => Math.hypot(h.x - DEBRIS.x, h.z - DEBRIS.z) < 25, 200, 30);
    // Goes only by what the receiver says: stronger to the front, rear, left or right. With no signal, it flies across the slide.
    let to = { x: h.x, z: h.z }, wait = 0, leg = 0; const ways = { front: 0, left: 1, rear: 2, right: 3 };
    flyTo(g, { get x() { return to.x; }, get z() { return to.z; } }, up, () => {
      const way = /stronger to the (\w+)/.exec(g.brief)?.[1];
      if (way && (wait -= STEP) < 0) { wait = 0.8; const a = h.yaw + ways[way] * Math.PI / 2; to = { x: h.x - Math.sin(a) * 11, z: h.z - Math.cos(a) * 11 }; }
      if (!way && /No signal/.test(g.brief) && Math.hypot(h.x - to.x, h.z - to.z) < 6) { const a = leg++ * 2.4; to = { x: DEBRIS.x + Math.cos(a) * 40, z: DEBRIS.z + Math.sin(a) * 40 }; }
      return g.buttonReady;
    }, 200);
    g.toggleHook(); assert.equal(f.phase, 'dig'); const s = f.skier; flyTo(g, s, () => s.y + high, () => f.phase === 'lift', 60);
    if (!rope) g.toggleHook(); const hang = rope ? T.rescueRope : 14;
    flyTo(g, s, () => (Math.hypot(g.hook.x - s.x, g.hook.z - s.z) > 3 && !f.held ? s.y + hang + 6 : s.y + hang - 1), () => f.phase === 'home', 120);
    if (!rope) { if (g.winchDir >= 0) { g.toggleHook(); if (g.winchDir > 0) g.toggleHook(); } }
    flyTo(g, s, () => s.y + 50, () => h.y > s.y + 35); const end = rope ? CLINIC : VILLAGE; flyTo(g, end, () => 85, () => over(g, end, 3), 200, 14);
    if (rope) flyTo(g, end, () => Math.max(end.y + 29.5, h.y - 2), () => g.did('beacon'), 90); else landAt(g, VILLAGE);
    // This pilot is slow and rough with the winch, so only the easy place has to earn a silver medal.
    assert.ok(g.did('beacon') && (away > 15 || g.medals.beacon >= 2), `${craft}: medal ${g.medals.beacon}, ${f.left}`);
  }
});
test('whiteout: loose snow closes in when low, blows clear in place, and leaves packed pads and other maps alone', () => {
  const low = (g, p, up = 4) => { g.rig = 'none'; Object.assign(g.heli, { x: p.x, z: p.z, y: groundHeight(p.x, p.z) + up, vx: 0, vy: 0, vz: 0, grounded: false, fuel: 200 }); let most = 0; for (let t = 0; t < 40; t += STEP) { g.step(pilot(g, p, groundHeight(p.x, p.z) + up)); most = Math.max(most, g.snow.cloud); } return most; };
  const g = startScenario('freeArctic', { fuel: false, damage: false, wind: 'off' });
  assert.ok(low(g, SKI_END) > 0.6, 'deep snow'); assert.ok(g.snow.cloud < 0.25, `blown clear: ${g.snow.cloud}`); assert.ok(g.events.some(e => /Whiteout/.test(e.text)));
  assert.ok(low(g, VILLAGE) < 0.3, 'packed pad'); assert.ok(low(g, { x: 60, z: 250 }, 30) < 0.05, 'high up');
  const v = new Game(); assert.equal(low(v, BASE), 0);
});
// The deep jungle.
const under = (g, p) => Math.hypot(p.x - g.hook.x, p.z - g.hook.z), slow = g => Math.hypot(g.heli.vx, g.heli.vz);
/** Hooks up the nearest waiting load and climbs straight up with it. */
function sling(g, high) {
  const h = g.heli, c = g.cargo.find(c => !c.delivered), up = g.line + (c.tall ?? 1.2);
  flyTo(g, h, () => high, () => h.y > Math.min(high - 8, c.y + up + 8)); flyTo(g, c, () => Math.max(c.y + up + 8, Math.min(high, h.y)), () => under(g, c) < 1.5 && slow(g) < 0.8);
  flyTo(g, c, () => c.y + up + 0.3, () => g.hookable()); g.toggleHook(); assert.equal(g.carry, c); flyTo(g, { x: c.x, z: c.z }, () => high, () => h.y > high - 8); return c;
}
test('supplies go down a hole in the canopy on a 45 m line', () => {
  const g = inCity('canopy'), h = g.heli; assert.equal(g.map, 'jungle'); assert.equal(g.line, 45);
  while (g.current?.id === 'canopy') {
    sling(g, 148); flyTo(g, DIG, () => 148, () => under(g, DIG) < 2 && slow(g) < 0.5 && Math.hypot(g.hook.vx, g.hook.vz) < 0.6, 300); assert.match(g.brief, /Crew/);
    flyTo(g, DIG, () => (under(g, DIG) > 3.5 ? h.y : Math.max(DIG.y + 45.5, h.y - 2)), () => g.carry.onGround && under(g, DIG) < 5, 200); g.toggleHook();
    flyTo(g, DIG, () => 148, () => h.y > 135); h.fuel = g.spec.fuelMax;
  }
  assert.ok(g.medals.canopy >= 2 && g.crashes === 0, `medal ${g.medals.canopy}: ${g.events.filter(e => /hit|hurt|lost/.test(e.type)).map(e => e.text)}`);
  assert.equal(g.heli.health, 100);
  const r = startScenario('hole', { ...all, wind: 'off' }), hang = { ...centred, lever: r.heli.lever }; r.toggleHook(); r.current.line = 14; r.step(hang); r.current.line = 45;
  assert.ok(r.line > 44, 'a long line is reeled in after the job, not snatched');
});
test('jungle trees: bare below, wide above, and closed all around the dig', () => {
  const t = [0, 0, 30, 0, 9]; assert.ok(treeReach(t, 5) < 1 && treeReach(t, 21) > 8 && treeReach(t, 31) === 0);
  assert.ok(JUNGLE.trees.every(t => Math.hypot(t[0] - DIG.x, t[1] - DIG.z) > t[4] + 9)); assert.ok(JUNGLE.trees.filter(t => Math.hypot(t[0] - DIG.x, t[1] - DIG.z) < 30).length >= 7);
  const g = startScenario('hole', { ...all, wind: 'off' }), c = g.carry, tree = JUNGLE.trees[0]; Object.assign(c, { x: tree[0] - tree[4] - 1.4, z: tree[1], y: tree[3] + tree[2] * 0.7, vx: 6, vz: 0 }); for (let i = 0; i < 60; i++) g.moveBody(c, STEP);
  assert.ok(c.health < 100 && c.vx < 0, 'a crown bats the load away');
  for (const p of [POST, YARD, ...Object.values(VILLAGES)]) assert.ok(JUNGLE.trees.every(t => Math.hypot(t[0] - p.x, t[1] - p.z) > t[4] + 14), 'room to land');
});
test('medicine on ice reaches both villages, and the ice melts slower up high', () => {
  for (const craft of ['small', 'medium']) {
    const g = inCity('medicine'), h = g.heli, f = g.field; g.craft = craft; g.heli.craft = craft; g.placeAtPad(); settle(g, 6); assert.equal(g.field.phase, 'fly');
    for (const v of [VILLAGES.fishers, VILLAGES.hills]) { const me = g.heli, high = Math.max(me.y, v.y) + 60; flyTo(g, me, () => high, () => me.y > high - 25); flyTo(g, v, () => high, () => near(g, v), 200, 30); landAt(g, v); settle(g, 5); }
    assert.ok(g.medals.medicine >= 2 && !g.heli.cabin, `${craft}: medal ${g.medals.medicine}, ice ${g.best.medicine}`);
  }
  const melt = y => { const g = inCity('clearing'); g.options.wind = 'off'; Object.assign(g.heli, { y }); const was = g.field.ice; g.step({ ...centred, lever: g.heli.lever }); return was - g.field.ice; };
  assert.ok(melt(230) < 0.6 * melt(75));
});
test('storm relief: one net for each village, in any weather, against the clock', () => {
  const g = inCity('relief'), h = g.heli, seen = [];
  while (g.current?.id === 'relief') {
    const to = g.spot; seen.push(to.name); assert.ok(g.brief.includes(to.name)); const high = Math.max(75, to.y + 60); sling(g, high);
    flyTo(g, to, () => high, () => under(g, to) < 2.5 && slow(g) < 1.2, 300); assert.ok(g.rain.here > 0.3); flyTo(g, to, () => Math.max(to.y + 14.4, h.y - 2.5), () => g.carry.onGround && under(g, to) < 5, 120); g.toggleHook();
    flyTo(g, to, () => high, () => h.y > high - 12 || !g.current); h.fuel = g.spec.fuelMax;
  }
  assert.equal(new Set(seen).size, 3); assert.ok(g.medals.relief >= 2, `medal ${g.medals.relief}, ${g.events.findLast(e => e.type === 'job').text}`);
});
test('concrete: filled at the mixer, poured into three piers, lighter as it goes; spilling costs the medal', () => {
  const g = inCity('bridge'), h = g.heli, f = g.field; settle(g, 6); assert.equal(f.mix, 400); assert.equal(g.cargo[0].mass, 510); const c = sling(g, 75);
  for (const [i, o] of FORMS.entries()) {
    flyTo(g, o, () => o.top + 32, () => under(g, o) < 2 && slow(g) < 0.8, 90); assert.ok(!g.buttonReady); flyTo(g, o, () => o.top + 17.6, () => g.buttonReady && under(g, o) < 1.6 && slow(g) < 0.8, 60); assert.equal(g.buttonLabel, 'Pour'); g.toggleHook(); const was = c.mass;
    flyTo(g, o, () => o.top + 17.6, () => !f.open, 20); assert.ok(f.forms[i].fill >= 330 && c.mass < was - 300);
    flyTo(g, o, () => o.top + 32, () => h.y > o.top + 28); flyTo(g, CHUTE, () => 62, () => under(g, CHUTE) < 1.8 && slow(g) < 0.8, 90); flyTo(g, CHUTE, () => CHUTE.y + 14.8, () => c.onGround && (i === 2 || f.mix === 400), 60);
    if (i < 2) flyTo(g, CHUTE, () => 75, () => h.y > 66);
  }
  assert.equal(g.buttonLabel, 'Release'); g.toggleHook(); settle(g, 0.1, 0.4); assert.equal(g.medals.bridge, 3, `${g.run.spilt}`);
  const b = startScenario('pour', { ...all, wind: 'off' }); b.toggleHook(); for (let t = 0; t < 5; t += STEP) b.step({ ...centred, lever: 0.55 }); assert.ok(b.run.spilt > 390 && b.field.mix === 0 && standing(b).medal === 1);
  const s = startScenario('pour', { ...all, wind: 'off' }); s.field.age = T.concreteSets; s.step({ ...centred, lever: 0.55 }); assert.ok(s.field.mix === 0 && s.events.some(e => /set in the skip/.test(e.text)));
});
test('rain drifts across the jungle, presses the helicopter down, and stays out of the other maps', () => {
  const g = startScenario('downpour', { ...all, wind: 'light' }); g.held = false; let most = 0, sink = 0; for (let t = 0; t < 60; t += STEP) { g.step(pilot(g, { x: 0, z: -280 }, 140, 15)); if (g.rain.here > most) { most = g.rain.here; sink = g.wind.y; } }
  assert.ok(most > 0.9 && sink < -0.8, `${most} ${sink}`); assert.ok(g.rain.here < 0.1, 'and out the other side'); assert.equal(g.crashes, 0);
  const v = new Game(); settle(v, 1); assert.equal(v.rain.here, 0);
});
test('hot, damp air lifts less', () => {
  const g = startScenario('freeJungle', { wind: 'off' }), mild = startScenario('free', { wind: 'off' }); g.heli.y = mild.heli.y = 50; assert.ok(g.canLift() < mild.canLift() * 0.95);
});
test('cold air lifts more', () => {
  const g = startScenario('freeArctic', { wind: 'off' }), warm = startScenario('free', { wind: 'off' }); g.heli.y = warm.heli.y = 50; assert.ok(g.canLift() > warm.canLift() * 1.1);
});
test('roofs are for landing on, walls are not, and there is room to fly under the rig', () => {
  const g = new Game(); g.openAll = true; assert.ok(g.travel('city')); const h = g.heli, put = o => { g.rig = 'none'; Object.assign(g.heli, { vx: 0, vy: 0, vz: 0, pitch: 0, roll: 0, grounded: false }, o); };
  put({ x: HIGHRISE.x, z: HIGHRISE.z, y: HIGHRISE.y + 1 }); settle(g, 3); assert.ok(h.grounded && Math.abs(h.y - HIGHRISE.y) < 0.1 && !g.crashes);
  put({ x: HIGHRISE.x + 30, z: HIGHRISE.z, y: 40, vx: -20 }); for (let t = 0; t < 1; t += STEP) g.step({ ...centred, lever: 0.6 }); assert.equal(g.crashes, 1); assert.match(g.events.findLast(e => e.type === 'crash').text, /building/);
  settle(g, 4); put({ x: 900, z: -60, y: 6 }); g.step({ ...centred, lever: 0.6 }); assert.ok(!g.crashed && g.heli.health === 100 && g.heli.y < 10 && Math.abs(g.heli.agl - 8.5) < 3, `agl ${g.heli.agl}`);
});
test('cargo dropped at sea sinks and is replaced at the dock', () => {
  const g = inCity('rigdrop'); Object.assign(g.heli, { x: 600, z: 0, y: 40 }); const c = g.carry; Object.assign(c, { x: 600, z: 0, y: 20 }); g.toggleHook();
  for (let t = 0; t < 8; t += STEP) g.step({ ...centred, lever: 0.6 });
  assert.ok(Math.hypot(c.x - c.home.x, c.z - c.home.z) < 1 && c.health === 100 && g.run.worst === 0); assert.ok(g.events.some(e => /sank.*loading dock/.test(e.text)));
});
test('maps: free to pick when everything is open for testing; medals, progress and helicopters come along', () => {
  const g = new Game(); assert.equal(g.map, 'valley'); assert.equal(g.current.id, 'survey'); assert.equal(g.travel('city'), false);
  g.openAll = true; g.medals.chase = 2; g.done.push('chase'); g.heli.fuel = 50;
  assert.ok(g.travel('city')); assert.ok(g.choosing && !g.current); assert.ok(Math.abs(g.heli.x - HELIPORT.x) < 1 && Math.round(g.heli.fuel) === 50);
  assert.deepEqual(openJobs(g).map(j => j.id), ['courier', 'news', 'rooftop', 'shuttle', 'pump', 'ship', 'overboard', 'recover', 'bends', 'capsized', 'roughsea', 'liferaft', 'saltspray']); settle(g, 0.5); assert.ok(g.switchTo('heavy'));
  let n = new Game(JSON.parse(JSON.stringify(g.save()))); assert.deepEqual([n.map, n.medals.chase, n.craft], ['city', 2, 'heavy']);
  assert.ok(n.travel('valley')); assert.equal(n.craft, 'heavy', 'it comes along');
  assert.ok(n.pick('ship')); assert.equal(n.map, 'city'); assert.ok(n.pick('liftoff')); assert.equal(n.map, 'valley');
  n = new Game(JSON.parse(JSON.stringify(n.save()))); assert.deepEqual([n.map, n.current.id], ['city', 'ship']);
  n.openAll = false; assert.equal(n.travel('arctic'), false); assert.ok(n.travel('valley')); assert.deepEqual([n.current, n.choosing, n.craft, n.medals.chase], [null, false, 'small', 2], 'back to the real progress'); assert.deepEqual(openJobs(n).map(j => j.id).sort(), ['student', 'survey']);
  const old = new Game({ v: 3, craft: 'medium', fleet: {}, done: ['survey', 'lumber', 'fuel', 'rescue', 'search'], medals: { search: 3 }, best: {}, run: {}, job: 'chase', crashes: 0, flown: 9, lastPad: 'ridge', rig: 'none', cargo: [] });
  assert.deepEqual([old.map, old.current.id, old.medals.search], ['city', 'chase', 3]); assert.ok(Math.abs(old.heli.x - HELIPORT.x) < 1); assert.ok(old.travel('valley') && old.did('search'));
});

// Finds the warm air the way a player does: by the thermometer alone. Climb or descend
// a little, and turn back when it gets colder.
function byThermometer() {
  let want = 16, way = 1, last = null, wait = 0;
  return (g) => {
    const high = g.heli.y - groundHeight(g.heli.x, g.heli.z), now = Number.parseFloat(g.gauge?.air?.text);
    if (Number.isNaN(now) || (wait -= STEP) > 0 || Math.abs(high - want) > 1.5) return want;
    wait = 1; if (now < 4.5) { if (last !== null && now < last) way = -way; want = Math.max(10, want + way * 3); }
    last = now; return want;
  };
}
test('the warm layer starts at different heights, moves, stays in range and shows on the thermometer', () => {
  const starts = new Set();
  for (let n = 0; n < 12; n++) {
    const g = inField('frost'), f = g.field, first = f.layer.mid; starts.add(Math.round(first)); f.begun = true;
    for (let y = 1; y < 60; y++) { const near = y < f.layer.mid - T.layerThick * 0.2 - 1 ? 1 : y > f.layer.mid + T.layerThick * 0.2 + 1 ? -1 : 0; if (near) assert.ok(airTemp(f, y + near) > airTemp(f, y), `no trend at ${y} m, layer ${f.layer.mid}`); }
    let moved = 0;
    for (let t = 0; t < 140; t += STEP) { fieldOf(g).step(g, f, STEP); moved = Math.max(moved, Math.abs(f.layer.mid - first)); assert.ok(f.layer.mid >= T.layerLow - 1e-6 && f.layer.mid <= T.layerHigh + 1e-6); }
    assert.ok(moved > 5, 'moved ' + moved);
  }
  assert.ok(starts.size > 3);
});
test('air outside the warm layer does not help, and the player is told which way it gets warmer', () => {
  const g = inField('frost'), f = g.field, h = g.heli, b = f.blocks[14]; f.begun = true; f.layer = { mid: 30, goal: 30, wait: 1e9 };
  const hold = (up, vy = 0) => { b.temp = 0; Object.assign(h, { x: b.x, z: b.z, y: b.y + up, vx: 0, vy, vz: 0, grounded: false }); for (let t = 0; t < 1; t += STEP) fieldOf(g).step(g, f, STEP); return b.temp; };
  assert.ok(hold(14) < 0); assert.match(fieldOf(g).brief(g, f), /too cold to help/i);
  hold(14, 2); assert.match(fieldOf(g).brief(g, f), /warmer/i); hold(14, -2); assert.match(fieldOf(g).brief(g, f), /colder/i);
  assert.ok(hold(30) > 0.5 && g.gauge.air.good); f.layer.mid = 15; hold(30); assert.match(fieldOf(g).brief(g, f), /has moved/); assert.ok(!g.gauge.air.good);
});
test('finding the warm air by thermometer saves the orchard; staying away does not', () => {
  const care = help => {
    const g = inField('frost'), h = g.heli, height = byThermometer(); g.field.layer = { mid: 27, goal: 27, wait: 70 }; let last = 0, goal = null, wait = 0;
    for (let t = 0; t < 400 && !g.did('frost'); t += STEP) {
      const f = g.field; if (f.blocks) last = 100 * (1 - f.blocks.reduce((n, b) => n + b.hurt, 0) / f.blocks.length);
      if (!goal || (Math.hypot(goal.x - h.x, goal.z - h.z) < 7 && (wait += STEP) > 1.5)) { wait = 0; goal = f.blocks.reduce((a, b) => (b.temp < a.temp ? b : a)); }
      g.step(pilot(g, help || !f.begun ? goal : { x: ORCHARD.x + 130, z: ORCHARD.z }, help || !f.begun ? ORCHARD.y + height(g) : 120, 9)); assert.equal(g.crashed, 0);
    }
    return { last, medal: g.medals.frost };
  };
  const helped = care(true), away = care(false);
  assert.ok(helped.last > 60 && away.last < 25, `helped ${helped.last}, away ${away.last}`); assert.equal(away.medal, 1);
});
test('eight tree bundles can be slung to the truck on the short line', () => {
  const g = inField('harvest'), h = g.heli, drop = g.current.drop, near = p => Math.hypot(p.x - g.hook.x, p.z - g.hook.z);
  while (g.current?.id === 'harvest') {
    const c = g.cargo.find(c => !c.delivered);
    flyTo(g, c, () => c.y + (near(c) < 6 ? 10.4 : 18), () => g.hookable()); g.toggleHook();
    flyTo(g, drop, () => 18 + 19, () => near(drop) < 6 && Math.hypot(h.vx, h.vz) < 2);
    flyTo(g, drop, () => 18 + 8.5, () => g.carry.onGround && near(drop) < 7); g.toggleHook();
    flyTo(g, drop, () => 18 + 19, () => c.delivered || g.current?.id !== 'harvest');
  }
  assert.ok(g.medals.harvest >= 1);
});

test('logging: six uneven loads down to the trucks on one tank, light ones first, and the loader clears the ring', () => {
  const g = inCity('logging'), h = g.heli, order = []; settle(g, 0.5); assert.equal(g.line, T.logLine); assert.match(g.brief, /Fuel is weight/);
  while (g.current?.id === 'logging') {
    const c = nextLogs(g); order.push(c.mass); assert.match(g.target().label, new RegExp(`${c.mass} kg`));
    flyTo(g, { x: h.x, z: h.z }, () => 170, () => h.y > 150); flyTo(g, c, () => Math.max(groundHeight(h.x, h.z) + 45, c.y + 42), () => under(g, c) < 2 && slow(g) < 1);
    flyTo(g, c, () => c.y + 31.5, () => g.hookable()); g.toggleHook(); assert.equal(g.carry, c); const y = c.y; let lowest = 9;
    flyTo(g, c.home, () => y + 62, () => { if (c.y > groundHeight(c.x, c.z) + 0.5) lowest = Math.min(lowest, c.tall); return c.y > groundHeight(c.x, c.z) + 5; });
    assert.ok(lowest > LOG.long - 1.5, `off the ground at ${lowest} m`);
    flyTo(g, { x: c.home.x + 35, z: c.home.z - 28 }, () => Math.max(groundHeight(h.x, h.z) + 58, y + 45), () => h.x > c.home.x + 20, 60);
    flyTo(g, LOG_YARD, () => Math.max(112, groundHeight(h.x, h.z) + 58), () => under(g, LOG_YARD) < 4 && slow(g) < 1.5);
    flyTo(g, LOG_YARD, () => Math.max(90, h.y - 3), () => c.onGround && under(g, LOG_YARD) < 7); assert.match(g.brief, /Let go/); g.toggleHook();
    flyTo(g, LOG_YARD, () => 120, () => (c.parked && h.y > 105) || !g.current?.logs);
    if (g.current?.logs) assert.ok(c.parked && c.tall === LOG.flat && Math.hypot(c.x - LOG_YARD.x, c.z - LOG_YARD.z) > 12, 'on a truck');
  }
  assert.ok(order[0] < 600 && order.indexOf(720) > 2, `order ${order}`); assert.ok(g.medals.logging >= 2, `medal ${g.medals.logging}, ${g.run.work} s`);
  assert.equal(g.crashes + g.run.hurt, 0); assert.equal(h.health, 100);
});
test('the load bar: every kilogram on board has a part, and together they are what the flight model lifts', () => {
  const whole = (g, ...ids) => { const s = loadSheet(g), sum = s.parts.reduce((n, p) => n + p.kg, 0); assert.deepEqual(s.parts.map(p => p.id), ids); assert.ok(Math.abs(sum - (massOf(g.heli) - g.spec.emptyMass + g.slungMass)) < 1e-6, `${sum}`); assert.ok(Math.abs(s.free - (g.canLift() - g.payload)) < 1e-6 || s.free < 0); return Object.fromEntries(s.parts.map(p => [p.name, Math.round(p.kg)])); };
  const fire = startScenario('douse', all); fire.water = 500; const f = whole(fire, 'fuel', 'gear', 'water'); assert.equal(f.Water, 500); assert.equal(f.Bucket, 60);
  assert.equal(whole(startScenario('trim', all), 'fuel', 'gear').Saw, 380); assert.equal(whole(startScenario('bond', all), 'fuel', 'people').People, LINEMAN);
  const c = startScenario('place1', all); assert.equal(whole(c, 'fuel', 'gear', 'cargo').Load, c.carry.mass);
  const m = startScenario('byhand', all); m.floats = true; m.heli.floats = true; assert.ok('Floats' in Object.fromEntries(loadSheet(m).parts.map(p => [p.name, 1])));
  // A patient in the Wren's cabin weighs what they weigh once, not again on a line that is gone.
  const r = new Game(); r.skipTo('rescue'); r.aboard = true; r.rig = 'none'; r.heli.cabin = 160; whole(r, 'fuel', 'people'); assert.equal(r.slungMass, 0);
});
test('fuel: less in the tank lifts more, the crew pumps in or out, and filling up after a landing can be switched off', () => {
  const g = inCity('job2'), h = g.heli, full = g.spec.fuelMax, can = g.canLift(); settle(g, 0.5); assert.ok(liftWith(g, 0.25) > liftWith(g, 1) + 200);
  setTank(g, 0.5); settle(g, 1); assert.match(g.servicing, /out/); settle(g, 12); assert.ok(Math.abs(h.fuel - full / 2) < 0.1 && !g.pumping); assert.ok(Math.abs(g.canLift() - can - full / 2) < 0.5);
  h.fuel = full * 0.3; settle(g, 12); assert.ok(Math.abs(h.fuel - full / 2) < 0.1, 'fills up to the level that was asked for'); const n = new Game(JSON.parse(JSON.stringify(g.save()))); assert.equal(n.tank, 0.5); assert.ok(Math.abs(n.heli.fuel - full / 2) < 0.1);
  h.fuel = full * 0.8; settle(g, 5); assert.ok(h.fuel > full * 0.79, 'nobody pumps out unasked');
  g.autoFuel = false; h.fuel = full * 0.2; settle(g, 5); assert.ok(h.fuel <= full * 0.2); setTank(g, 1); settle(g, 20); assert.ok(h.fuel > full * 0.99);
  setTank(g, 0.25); settle(g, 20); g.finishJob('', 0); assert.equal(g.tank, 1); settle(g, 3); assert.ok(h.fuel < full * 0.3, 'still not unasked');
});
test('logging: the crew pumps fuel out for more lift, never below the reserve, and only on this job', () => {
  const g = inCity('logging'); settle(g, 0.5); const lift = liftAtCut(g), full = g.spec.fuelMax; assert.equal(g.buttonLabel, 'Pump fuel out');
  g.toggleHook(); settle(g, 5); assert.ok(g.heli.fuel < full * 0.8 && liftAtCut(g) > lift + 50); assert.match(g.servicing, /kg at the cut/);
  settle(g, 20); assert.ok(Math.abs(g.heli.fuel - full * T.logFuel) < 1); assert.equal(g.buttonLabel, 'Refuel');
  g.toggleHook(); settle(g, 3); assert.ok(g.heli.fuel > full * T.logFuel + 40); assert.equal(g.rig, 'hook');
  const f = onPad('fire'); assert.equal(f.buttonLabel, 'Fit bucket');
});
test('logging: the crew walks a low, quiet hook over to the logs, but leaves a swinging one alone', () => {
  const walk = pace => { const g = startScenario('logs', { ...all, wind: 'off' }), c = g.cargo[0]; g.held = false; Object.assign(g.heli, { x: c.x + 4, z: c.z, y: c.y + 31, fuel: 100 }); Object.assign(g.hook, { x: c.x + 5, y: groundHeight(c.x + 5, c.z) + 1, z: c.z, vx: pace, vz: 0, vy: 0 }); g.step({ ...centred, lever: 0.5 }); return g.hook.vx; };
  assert.ok(walk(0) < -0.03, `${walk(0)}`); assert.ok(walk(4) > 3.8);
});
test('the crew of a guided carry is heard on screen', () => {
  assert.ok(startScenario('footing', all).talks && startScenario('hole', all).talks && startScenario('logdrop', all).talks); assert.ok(!startScenario('cruise', all).talks);
});

test('every job can be opened for testing, and picked on a fresh save', () => {
  const g = new Game(); assert.equal(g.pick('search'), false);
  g.openAll = true;
  for (const j of JOBS) { assert.ok(g.pick(j.id), j.id); assert.equal(g.current.id, j.id); if (j.craft) assert.ok(g.owns(j.craft)); }
  assert.ok(g.pick('fire')); g.step({ ...centred, lever: 0 }); assert.ok(g.canRefit && g.nextRig === 'bucket');
  g.pick('chase'); const n = new Game(JSON.parse(JSON.stringify(g.save()))); assert.equal(n.current.id, 'chase');
  assert.equal(n.done.length, 0);
});
test('the line comes off for jobs that do not use one, by itself, on a pad or in the air', () => {
  const g = new Game(); g.skipTo('fire'); g.done.push('fire'); g.craft = 'medium'; g.placeAtPad();
  assert.ok(g.pick('frost')); assert.equal(g.rig, 'none');
  const h = g.heli; h.y += 30; h.grounded = false;
  for (let t = 0; t < 1; t += STEP) g.step({ ...centred, lever: 0.55, assist: true });
  assert.ok(Number.isFinite(h.x + h.y + g.hook.y)); assert.equal(g.buttonLabel, '');
  g.rig = 'hook'; assert.equal(g.buttonLabel, 'Take line off'); g.toggleHook(); assert.equal(g.rig, 'none');
  g.rig = 'hook'; g.placeAtPad(); g.step({ ...centred, lever: 0 }); assert.equal(g.buttonLabel, 'Take line off'); assert.ok(g.buttonReady); g.toggleHook(); assert.equal(g.rig, 'none');
  g.begin('fuel'); assert.equal(g.buttonLabel, 'Fit hook'); g.toggleHook(); assert.equal(g.rig, 'hook');
});
test('the medal targets on screen follow the attempt', () => {
  const g = new Game(); assert.equal(standing(g).medal, 3);
  g.run.worst = 92; assert.equal(standing(g).medal, 2); assert.match(standing(g).now, /92%/);
  g.run.worst = 40; assert.equal(standing(g).medal, 1);
  const c = new Game(); c.run.crashes = 1; assert.equal(standing(c).medal, 2); assert.match(standing(c).out, /crash/);
  for (const j of JOBS) { g.skipTo(j.id); const s = standing(g); assert.ok(s.medal >= 1 && s.rows.length === 3 && s.rows.every(r => r.text), j.id); }
});

test('what a helicopter can lift falls with fuel aboard and height, and matches what the flight model can hover with', () => {
  const g = new Game(), full = g.canLift(); g.heli.fuel *= 0.2;
  assert.ok(g.canLift() > full + 80); assert.ok(g.canLift(150) < g.canLift(5)); assert.ok(full > 400 && full < 520, `${full}`);
  const c = g.cargo[0]; assert.match(g.weigh(c), /170 kg of the/); assert.match(g.weigh({ ...c, mass: 900 }), /too heavy/);
});

test('people: a swinging hook knocks them down and costs the medal, a quiet load brings them in, and both only push gently', () => {
  const g = startScenario('place2', all), c = g.carry, d = g.spot, [p, q] = g.crew;
  assert.equal(g.crew.length, 4); // two at each place
  const hang = (at, up, v = 0) => { Object.assign(g.heli, { x: at.x, z: at.z, y: groundHeight(at.x, at.z) + up + 15.6 }); Object.assign(c, { x: at.x, z: at.z, y: groundHeight(at.x, at.z) + up, vx: v, vy: 0, vz: 0 }); };
  for (let t = 0; t < 8; t += STEP) { hang(d, 1.5); stepCrew(g, STEP); }
  assert.ok(Math.hypot(p.x - d.x, p.z - d.z) < 3.2 && Math.hypot(q.x - d.x, q.z - d.z) < 3.2, 'they walk in to guide it');
  assert.equal(g.run.hurt, 0);
  hang({ x: p.x - 1.5, z: p.z }, 0.5, 3); stepCrew(g, STEP); assert.equal(g.run.hurt, 1); assert.ok(p.down > 0);
  assert.equal(judge(g.current, g.run), 1); assert.match(standing(g).out, /hurt/);
  g.carry = null; for (let t = 0; t < 30; t += STEP) { Object.assign(g.hook, { x: d.x, z: d.z, y: 500 }); stepCrew(g, STEP); }
  assert.ok(Math.hypot(p.x - p.home.x, p.z - p.home.z) < 0.3, 'back on their feet and home');
  Object.assign(g.hook, { x: q.x + 0.8, z: q.z, y: q.y + 1, vx: -4, vz: 0 }); stepCrew(g, STEP); assert.equal(g.run.hurt, 2);
});
test('lumber shrugs off a knock that hurts fuel drums', () => {
  const after = (id, v) => { const g = new Game(); g.skipTo(id); const c = g.cargo[0]; g.knock(c, v, 'a tree'); return c.health; };
  assert.equal(after('lumber', 4), 100); assert.ok(after('fuel', 4) < 75, `${after('fuel', 4)}`); assert.ok(after('fuel', 1.6) === 100 && after('lumber', 7) > 85);
});

// Flies the saw down one side of the power line and back up the other, tracking a moving point.
function trimAll(g, pace = 2) {
  const h = g.heli, f = g.field, I = { x: 0, z: 0 }; g.face = Math.atan2(-POWER.ux, -POWER.uz);
  let at = alongPower(h.x, h.z);
  const go = (s, off, height, speed, until = () => false) => {
    for (let n = 0; n < 200 / STEP; n++) {
      const ds = s - at.s, dOff = off - at.off, d = Math.hypot(ds, dOff), v = Math.min(speed, d / STEP);
      if (d > 0.01) { at.s += ds / d * v * STEP; at.off += dOff / d * v * STEP; }
      const p = powerAt(at.s, at.off), ex = clamp(p.x - h.x, -3, 3), ez = clamp(p.z - h.z, -3, 3), k = d > 0.01 ? speed / d : 0;
      const vx = (POWER.ux * ds - POWER.uz * dOff) * k, vz = (POWER.uz * ds + POWER.ux * dOff) * k;
      I.x = clamp(I.x + ex * 0.02 * STEP, -0.3, 0.3); I.z = clamp(I.z + ez * 0.02 * STEP, -0.3, 0.3);
      g.step(steer(g, h, clamp(ex * 0.05 + (vx - h.vx) * 0.13 + I.x, -0.5, 0.5), clamp(ez * 0.05 + (vz - h.vz) * 0.13 + I.z, -0.5, 0.5), height));
      assert.equal(g.crashed, 0, g.events.findLast(e => e.type === 'crash')?.text);
      if (until() || g.run.lost || (d < 0.01 && Math.hypot(ex, ez) < 0.8 && Math.abs(h.y - height) < 1.5)) return;
    }
  };
  if (!f.on) g.toggleHook();
  for (const side of [1, -1]) {
    const open = t => t.limbs.filter(l => !l.cut), row = f.trees.filter(t => t.side === side && open(t).length).sort((a, b) => (a.s - b.s) * side), tip = t => (open(t).length > 3 ? open(t)[0].y - 0.5 : (open(t)[0].y + open(t).at(-1).y - BLADES) / 2);
    if (row.length && side < 0) { const up = wireY(POWER.length) + T.sawPole + 6; go(at.s, at.off, up, pace); go(row[0].s + 8, -MIDDLE, up, 4); }
    for (const t of row) { go(t.s - side * 6, MIDDLE * side, tip(t) + T.sawPole, pace); for (let n = 0; n < 5 && open(t).length; n++) { const y = tip(t) + T.sawPole; go(t.s, MIDDLE * side, y, 1, () => !open(t).length); } }
  }
}
test('the saw job: both sides trimmed at a gentle pace, no wire touched, and the crew stays clear', () => {
  const g = startScenario('trim', { ...all, wind: 'light' });
  assert.equal(g.buttonLabel, 'Stop blades');
  trimAll(g);
  assert.ok(g.did('saw'), `left ${JSON.stringify(cutsOf(g.field))}, run ${JSON.stringify(g.run)}`);
  assert.ok(g.medals.saw === 3, `${g.medals.saw} ${JSON.stringify(g.run)} ${g.events.filter(e => e.text).map(e => e.text).slice(-6)}`);
});
test('the saw is laid out ahead of the nose, lifts off without a wild swing, and slides clear on landing', () => {
  const g = onPad('saw'); g.toggleHook(); assert.equal(g.rig, 'saw'); const h = g.heli, b = g.hook, ahead = () => (h.x - b.x) * Math.sin(h.yaw) + (h.z - b.z) * Math.cos(h.yaw);
  assert.ok(ahead() > T.sawPole - 2, `${ahead()} m ahead`); settle(g, 2); assert.ok(ahead() > T.sawPole - 2.5, 'it stays there'); g.field.on = false; FIELD.saw.button(g); assert.ok(!g.field.on, 'no blades on the ground');
  const from = { x: h.x, z: h.z }, on = { x: b.x, z: b.z }, floor = h.y; let swing = 0;
  for (let t = 0; t < 30; t += STEP) {
    const up = clamp(h.y - floor, 0, T.sawPole), k = 1 - Math.sqrt(T.sawPole ** 2 - up * up) / T.sawPole;
    g.step(pilot(g, { x: from.x + (on.x - from.x) * k, z: from.z + (on.z - from.z) * k }, Math.min(floor + 30, h.y + 2.5), 8));
    if (!b.onGround) swing = Math.max(swing, Math.hypot(b.x - h.x, b.z - h.z));
  }
  assert.ok(!b.onGround && swing < 5, `swung ${swing} m`); assert.ok(g.rig === 'saw' && !g.crashes && h.health === 100);
  for (let t = 0; t < 60 && !h.grounded; t += STEP) g.step(pilot(g, from, h.y - 3, 3));
  settle(g, 2); assert.ok(h.grounded && !g.crashes); assert.ok(Math.hypot(b.x - h.x, b.z - h.z) > T.sawPole - 1.5, 'the pole does not fold under the helicopter');
  g.placeAtPad('mill'); assert.ok(Math.hypot(g.hook.x - g.heli.x, g.hook.z - g.heli.z) > T.sawPole - 2);
});
test('the saw: speed never jams it, most of the blades cut, and every tree has branches at several heights', () => {
  const g = startScenario('trim', { ...all, wind: 'off' }), f = g.field, t = f.trees[0], h = g.heli, b = g.hook; assert.equal(f.trees.length, 16);
  for (const o of f.trees) { assert.ok(o.limbs.length > 1 && o.h > 11); assert.ok(o.limbs[0].y > groundHeight(o.bx, o.bz) + 6); } assert.ok(f.trees.some(o => o.limbs.at(-1).y - o.limbs[0].y > BLADES));
  // The pole is held upright at `out` meters off the line and carried past the tree at `pace`.
  const sweep = (pace, out, tip) => { for (let s = t.s - 5; s < t.s + 5; s += pace * STEP) { const p = powerAt(s, out * t.side); Object.assign(b, p, { y: tip }); Object.assign(h, p, { y: tip + T.sawPole }); FIELD.saw.step(g, f, STEP); } };
  const low = t.limbs[0].y; f.on = true; f.spin = 1;
  sweep(3, 5.8, t.limbs.at(-1).y + 2); assert.ok(t.limbs.every(l => !l.cut), 'above them'); sweep(3, 2, low - 1); assert.ok(t.limbs.every(l => !l.cut), 'too close to the wires to reach them');
  sweep(25, 5.8, low - 1); assert.ok(t.limbs.every(l => !l.cut && l.done > 0.1), 'a rush leaves a notch'); assert.ok(f.on); assert.equal(g.buttonLabel, 'Stop blades');
  sweep(6, 9, low - BLADES + 0.6); assert.ok(t.limbs[0].cut && !t.limbs[1].cut, 'the upper end of the blades cuts too'); sweep(6, 4, low - 1); assert.ok(t.limbs.every(l => l.cut), 'the others in one pass'); assert.equal(g.run.healthy, 0);
  sweep(6, 11.5, low - 1); assert.equal(g.run.healthy, 1); assert.equal(judge(g.current, g.run), 2);
  const n = new Game(JSON.parse(JSON.stringify(g.save()))); assert.equal(n.current.id, 'saw'); assert.ok(n.field.trees[0].limbs.every(l => l.cut) && n.field.trees[1].limbs.every(l => !l.cut));
  const old = new Game({ ...JSON.parse(JSON.stringify(g.save())), cut: [1, 0, 1] }); assert.deepEqual(old.field.trees.slice(0, 4).map(t => t.limbs.every(l => l.cut)), [true, false, true, false]);
});
test('the saw cuts into a wire: the saw stays, one place counts once, and the medal is still within reach', () => {
  const w = startScenario('sawwire', { ...all, wind: 'off' }); flyTo(w, powerAt(80, 1.5), () => w.heli.y - 1.5, () => w.run.wires > 0, 60, 5);
  assert.equal(w.rig, 'saw'); assert.ok(w.field.on); assert.equal(w.heli.health, 100); const y = w.heli.y; let t = 0; flyTo(w, powerAt(80, 1.5), () => y, () => (t += STEP) > 4); assert.equal(w.crashes, 0); assert.equal(w.run.wires, 1); assert.equal(judge(w.current, w.run), 2); w.run.wires = 2; assert.equal(judge(w.current, w.run), 1);
  const s = startScenario('trim', { ...all, wind: 'off' }); Object.assign(s.heli, powerAt(20, 0), { y: wireY(20) + 0.2 }); s.step({ ...centred, lever: 0.6 }); assert.equal(s.crashes, 1);
});
// Holds the lineman's hands at the wire, spot by spot, watching only what the player can see.
function mendAll(g, off = 0) {
  const h = g.heli, f = g.field, I = { x: 0, z: 0 }, at = { x: h.x, z: h.z, y: h.y }; g.held = false; let side = f.at.side; const order = [];
  const go = (goal, speed, until, limit = 120) => {
    for (let t = 0; t < limit; t += STEP) {
      const to = goal(), d = Math.hypot(to.x - at.x, to.z - at.z), v = Math.min(speed, d * 0.8), ux = d > 0.01 ? (to.x - at.x) / d : 0, uz = d > 0.01 ? (to.z - at.z) / d : 0;
      at.x += ux * v * STEP; at.z += uz * v * STEP; at.y += clamp(to.y - at.y, -1.5 * STEP, 1.5 * STEP);
      const ex = clamp(at.x - h.x, -3, 3), ez = clamp(at.z - h.z, -3, 3);
      I.x = clamp(I.x + ex * 0.03 * STEP, -0.3, 0.3); I.z = clamp(I.z + ez * 0.03 * STEP, -0.3, 0.3);
      g.face = facing(side);
      g.step(steer(g, h, clamp(ex * 0.09 + (ux * v - h.vx) * 0.16 + I.x, -0.5, 0.5), clamp(ez * 0.09 + (uz * v - h.vz) * 0.16 + I.z, -0.5, 0.5), at.y));
      assert.equal(g.crashed, 0, g.events.findLast(e => e.type === 'crash')?.text);
      if (until(d)) return true;
    }
    return false;
  };
  const arrived = d => d < 0.3 && Math.hypot(at.x - h.x, at.z - h.z) < 0.8 && Math.abs(at.y - h.y) < 0.8 && Math.abs(Math.sin(h.yaw - facing(side))) < 0.1;
  const beside = (o, out) => { const p = powerAt(o.s, o.side * (1.5 + out)); return { ...p, y: o.y - 1 * AIRCRAFT[g.craft].look.scale }; };
  while (f.phase === 'fly') {
    const o = f.at, n = f.spots.filter(s => !s.done).length; order.push(o.s);
    if (o.side !== side) { const p = powerAt(o.s + 20, side * 15), q = powerAt(o.s + 20, o.side * 15), y = o.y + 18; go(() => ({ ...p, y }), 6, arrived); side = o.side; go(() => ({ ...q, y }), 6, arrived); }
    assert.ok(go(() => beside(o, 12), 6, arrived), 'never got beside the spot');
    // Leave the lineman's hands on the wire, by what the readout says is left.
    let calm = 0;
    const seat = () => { const p = hands(g); return { x: h.x + (o.x - p.x), z: h.z + (o.z - p.z), y: h.y + (o.y - p.y) }; };
    go(() => { const s = seat(), p = powerAt(0, o.side * off), q = powerAt(0, 0); return { x: s.x + p.x - q.x, z: s.z + p.z - q.z, y: s.y }; }, 0.8, () => { calm = f.near ? calm + STEP : 0; if (calm > 1 && g.buttonLabel === 'Ready') g.toggleHook(); return f.spots.filter(s => !s.done).length < n; }, 90);
    assert.ok(o.done, `spot at ${o.s} not mended: ${JSON.stringify(f.reach)} ${o.work}`);
    go(() => beside(o, 12), 3, arrived);
  }
  go(() => ({ ...powerAt(f.at.s, side * 20), y: f.at.y + 4 }), 5, () => g.current?.id !== 'lineman');
  return order;
}
test('the live line: a steady pilot mends all four spots in the Mule and in the Wren', () => {
  for (const id of ['bond', 'bondWren']) {
    const g = startScenario(id, { ...all, wind: 'light' }), order = mendAll(g, 0.4);
    assert.ok(g.did('lineman'), id); assert.ok(g.medals.lineman >= 2, `${id} ${g.medals.lineman} ${g.events.findLast(e => e.type === 'job').text}`); assert.equal(g.heli.cabin, 0); assert.equal(g.run.wires, 0); assert.deepEqual(order, [35, 118, 288, 206]);
  }
});
test('the live line: the bond tears off when you drift, unclipping first costs nothing', () => {
  const g = startScenario('bond', { ...all, wind: 'off' }), h = g.heli, f = g.field, o = f.at;
  const hold = (out, secs) => { for (let t = 0; t < secs; t += STEP) { const p = powerAt(o.s, -1.5 - 2.4 - out); Object.assign(h, p, { y: o.y - 1, vx: 0, vy: 0, vz: 0, pitch: 0, roll: 0, yaw: facing(-1) }); g.step({ ...centred, lever: h.lever }); } };
  hold(5, 1); assert.ok(!f.near && !f.clipped); assert.match(g.brief, /5 m right/);
  hold(0.3, 6); assert.ok(f.near && !f.clipped && f.total === 0, 'nothing starts or counts before the pilot is ready'); assert.match(g.brief, /press Ready/); assert.equal(g.buttonLabel, 'Ready'); assert.ok(g.buttonReady);
  hold(1.9, 0.5); assert.equal(g.buttonLabel, 'Ready'); g.toggleHook(); assert.ok(!f.clipped && !g.buttonReady); hold(0.3, 0.2); g.toggleHook(); hold(0.3, 1); assert.ok(f.clipped && f.near); assert.equal(g.buttonLabel, 'Unclip');
  const work = o.work; assert.ok(work > 0.3); hold(1.9, 1); assert.ok(f.clipped && !f.near); assert.match(g.brief, /Out of reach! 2 m right/); assert.ok(o.work - work < 0.1); assert.equal(g.gauge.bad, true);
  g.toggleHook(); assert.ok(!f.clipped); hold(0.3, 3); assert.ok(!f.clipped); assert.equal(g.buttonLabel, 'Ready'); assert.equal(g.run.bonds, 0);
  g.toggleHook(); hold(0.3, 3); assert.ok(f.clipped); hold(3, 0.5); assert.ok(!f.clipped); assert.equal(g.run.bonds, 1); assert.equal(judge(g.current, g.run, 100), 2);
  g.run.bonds = 2; assert.equal(judge(g.current, g.run, 100), 1); assert.match(standing(g).now, /2 times/);
  // A crash: the lineman boards again, and finished spots stay finished.
  o.done = true; g.crash('Test'); settle(g, 2.65); assert.equal(f.phase, 'board'); f.held = 0; assert.match(g.brief, /storm/); settle(g, 4); assert.equal(f.phase, 'fly'); assert.equal(h === g.heli, false); assert.equal(g.heli.cabin, LINEMAN); assert.ok(f.spots[0].done && f.at !== o);
});
test('the live line: rotor and tail never touch a wire twice, the skids may bump one', () => {
  const g = startScenario('bond', { ...all, wind: 'off' }), h = g.heli, y = wireY(35), put = (out, up, yaw = facing(1)) => { Object.assign(h, powerAt(35, 1.5 + out), { y: y + up, yaw, vx: 0, vy: 0, vz: 0, pitch: 0, roll: 0 }); return touching(g); };
  assert.equal(put(2.4, -1), null); assert.equal(put(2.4, -3.3), 'rotor'); assert.equal(put(1, -1), 'body'); assert.equal(put(3, -2, facing(1) + 1.2), 'tail'); assert.equal(put(12, -3.3), null);
  put(1, -1); g.step({ ...centred, lever: h.lever }); assert.ok(!g.crashed && g.run.wires === 1 && h.health < 100);
  g.zap = 0; put(2.4, -3.3); g.step({ ...centred, lever: h.lever }); assert.ok(g.crashed);
});
test('a saw that hits the wire opens the repair at that very spot, and finishing the saw job opens it too', () => {
  const g = new Game(); g.skipTo('saw'); g.options.wind = 'off'; g.craft = 'medium'; g.placeAtPad('base'); assert.ok(!isOpen(g, jobOf('lineman')));
  Object.assign(g, startScenario('sawwire', { ...all, wind: 'off' }), { test: undefined }); flyTo(g, powerAt(80, 1.5), () => g.heli.y - 1.5, () => !!g.fault, 60, 5);
  assert.match(g.events.findLast(e => e.type === 'wire-cut').text, /job for later: Repair a live power line/); assert.ok(isOpen(g, jobOf('lineman')) && !g.did('saw'));
  const [{ s, side }] = g.fault, n = new Game(JSON.parse(JSON.stringify(g.save()))); assert.deepEqual(n.fault, g.fault); assert.ok(n.pick('lineman'));
  const cut = n.field.spots.filter(o => o.saw); assert.equal(cut.length, 1); assert.ok(cut[0].side === side && Math.abs(cut[0].s - s) <= 6); assert.match(n.brief, /Your saw/);
  // An older save knows one cut, and two cuts are two places to mend.
  assert.equal(newFaults({ s: 60, side: 1 }).filter(o => o.saw).length, 1); const two = [{ s: 60, side: 1 }, { s: 240, side: 1 }]; assert.equal(newFaults(two).filter(o => o.saw).length, 2); assert.equal(newFaults([...two, { s: 66, side: 1 }, { s: 150, side: 1 }]).length, 4);
  // Somebody calls about it, also when the repair has been flown before.
  const again = new Game(); again.skipTo('logging'); again.done.push('lineman'); again.calls.rung = ['lineman']; again.startFree(); assert.ok(!waiting(again).some(j => j.id === 'lineman')); again.fault = [{ s, side }]; assert.ok(waiting(again).some(j => j.id === 'lineman')); assert.match(ringLine('lineman', again), /saw/);
  for (let s = 0; s < POWER.length; s += 3) for (const side of [1, -1]) { const all = newFaults({ s, side }); for (const a of all) for (const b of all) assert.ok(a === b || a.side !== b.side || Math.abs(a.s - b.s) > 25, `${s}`); }
  const c = new Game(); c.skipTo('saw'); c.finishJob('', 0); assert.ok(isOpen(c, jobOf('lineman'))); assert.match(c.events.at(-1).text, /Repair a live power line/);
});
test('the saw takes the Mule: the Wren is told so', () => {
  const g = onPad('saw', 'small'); assert.match(g.target().label, /Mule/); assert.ok(!/saw/.test(g.buttonLabel));
});

// Flight school. Each lesson is flown once with care and once badly.
function lessonFrom(id, wind = 'light') { const g = new Game(); g.options.wind = wind; assert.ok(g.pick(id)); return g; }
const graded = (g, id) => g.did(id) && { medal: g.medals[id], score: g.best[id], text: g.events.findLast(e => e.type === 'job').text };
// Hands that raise the collective smoothly.
const gently = (g, c) => { g.hand = Math.min(c.lever, (g.hand ?? 0) + 0.2 * STEP); if (g.heli.grounded && !g.heli.lever) g.hand = 0.01; return { ...c, lever: g.hand }; };
const pads = { x: BASE.x, z: BASE.z };
/** Holds a heading, speed and height the way a pilot in cruise does. The lean sets the turn. */
function cruise(g, speed, height, bank = 0, sink = 4) {
  const h = g.heli, S = g.spec, v = -(h.vx * Math.sin(h.yaw) + h.vz * Math.cos(h.yaw)), lean = clamp((speed - v) * 0.06, -0.8, 0.6);
  const stick = (want, now, rate) => clamp((T.selfLevel * want + 1.2 * (want - now / S.maxTilt) - 0.15 * rate) / (0.2 + 0.8 * T.selfLevel), -1, 1);
  const climb = clamp((height - h.y) * 0.4, -sink, 3);
  return { fwd: stick(lean, -h.pitch, -h.pitchV), right: stick(bank, -h.roll, -h.rollV), yaw: 0, lever: clamp(massOf(h) * 9.81 / S.fullThrust / (1 + T.translationalLift * h.lift) + S.heaveDamping * climb / S.fullThrust + (climb - h.vy) * 0.08, 0, 1) };
}
const SCHOOL = {
  liftoff(g) { flyTo(g, pads, () => Math.min(9, g.heli.y + 2.2), () => g.did('liftoff'), 60); },
  spots(g) { for (const n of [0, 1, 2]) flyTo(g, g.zone, () => 9, () => g.did('spots') || g.field.n > n, 60); },
  takeoff(g) {
    for (let t = 0; t < 60 && g.field.first === undefined; t += STEP) g.step(gently(g, pilot(g, pads, g.heli.y + 4)));
    for (let t = 0; t < 60 && !g.did('takeoff'); t += STEP) { const h = g.heli; g.step(gently(g, pilot(g, { x: BASE.x, z: BASE.z - 400 }, h.lift < 0.9 ? 6 : h.y + 4))); assert.equal(g.crashed, 0); }
  },
  level(g) {
    for (let t = 0; t < 120 && !g.did('level'); t += STEP) { const goal = g.field.leg ? Math.PI : 0, turn = Math.atan2(Math.sin(goal - g.heli.yaw), Math.cos(goal - g.heli.yaw)); g.step(cruise(g, 25, 230, g.field.leg === 1 && Math.abs(g.field.turned) < 2 ? 0.6 : clamp(-turn * 1.5, -0.6, 0.6))); assert.equal(g.crashed, 0); }
  },
  landing(g) {
    flyTo(g, pads, () => (Math.hypot(g.heli.x - BASE.x, g.heli.z - BASE.z) > 20 ? 20 : BASE.y + 4), () => g.field.held >= 3, 90);
    flyTo(g, pads, () => g.heli.y - 1.4, () => g.heli.grounded, 40); settle(g, 3);
  },
  quick(g) {
    const h = g.heli, d = () => Math.hypot(h.x - BASE.x, h.z - BASE.z);
    for (let t = 0; t < 20 && d() > 130; t += STEP) g.step(cruise(g, 30, 30));
    flyTo(g, pads, () => (d() > 14 ? 14 : Math.max(BASE.y - 1, h.y - 1.8)), () => h.grounded, 60, 30); settle(g, 3);
  },
  tactical(g) {
    const h = g.heli;
    for (let t = 0; t < 90 && h.agl > 45; t += STEP) g.step(cruise(g, 18, 0, 0.7, 6.5));
    g.face = h.yaw; flyTo(g, pads, () => (Math.hypot(h.x - BASE.x, h.z - BASE.z) > 14 ? 24 : Math.max(BASE.y - 1, h.y - 2)), () => h.grounded, 90); settle(g, 3);
  },
  calm(g) {
    for (let t = 0; t < 90 && !g.did('calm'); t += STEP) { const h = g.heli, b = g.carry; g.step(steer(g, h, clamp((b.x - h.x) * 0.05 + (b.vx - h.vx) * 0.03 - h.vx * 0.03, -0.6, 0.6), clamp((b.z - h.z) * 0.05 + (b.vz - h.vz) * 0.03 - h.vz * 0.03, -0.6, 0.6), 74)); }
  },
  ring(g) { for (let t = 0; t < 20 && !g.did('ring'); t += STEP) g.step(g.heli.vrs > 0.02 ? { fwd: 0, right: 0.8, yaw: -0.6, lever: 0.8 } : { ...cruise(g, 5, g.heli.y + 5), yaw: 0 }); },
  glide(g) {
    const h = g.heli;
    for (let t = 0; t < 90 && !g.did('glide') && !g.crashed; t += STEP) {
      const v = -(h.vx * Math.sin(h.yaw) + h.vz * Math.cos(h.yaw)), want = h.agl > 28 ? 25 : h.agl > 7 ? 9 : 4, lean = clamp((want - v) * 0.05, -0.85, 0.5);
      const lever = h.agl > 28 ? 0.32 + (h.rpm - 1) * 2 : h.agl < 6 ? 1 : clamp(0.4 + (-4 - h.vy) * 0.1, 0.2, 1);
      g.step({ fwd: clamp((0.5 * lean + 1.4 * (lean + h.pitch / T.maxTilt)) / 0.6, -1, 1), right: clamp(2 * h.roll / T.maxTilt, -1, 1), yaw: 0, lever: h.grounded ? 0 : lever });
    }
  },
};
for (const id in SCHOOL) test('lesson flown with care: ' + id, () => {
  const g = lessonFrom(id); assert.ok(g.held && g.craft === 'medium' && g.buttonLabel === 'Start over');
  SCHOOL[id](g); const r = graded(g, id);
  assert.ok(r && g.crashes === 0, `not finished: ${JSON.stringify(g.field)}`); assert.ok(r.medal >= (id === 'glide' ? 2 : 3), r.text);
  assert.ok(g.choosing && !g.loan && g.craft === 'small');
});
test('every lesson is covered, open from the start, and left out of the job count', () => {
  const g = new Game(), lessons = JOBS.filter(j => j.kind === 'lesson');
  assert.deepEqual(lessons.map(j => j.id), Object.keys(SCHOOL)); assert.deepEqual(Object.keys(LESSONS), Object.keys(SCHOOL)); assert.ok(lessons.every(j => isOpen(g, j)));
  g.done = lessons.map(j => j.id); assert.deepEqual(openJobs(g).map(j => j.id).sort(), ['student', 'survey']); assert.ok(!g.owns('heavy'));
});
test('careless flying costs points: a drifting lift-off, no hover before landing, a load left to swing, a late escape', () => {
  const run = (id, input, secs = 90) => { const g = lessonFrom(id, 'off'); for (let t = 0; t < secs && !g.did(id) && !g.crashes; t += STEP) g.step(input(g, t)); return g; };
  const drift = run('liftoff', g => pilot(g, { x: BASE.x + 7, z: BASE.z }, 9)); assert.ok(drift.medals.liftoff < 3, `${drift.best.liftoff}`);
  const h = g => Math.hypot(g.heli.x - BASE.x, g.heli.z - BASE.z), straight = run('landing', g => ({ ...pilot(g, pads, h(g) > 5 ? 20 : g.heli.y - 2.4), ...(g.heli.grounded && { lever: 0 }) }));
  assert.ok(straight.medals.landing < 3 && straight.best.landing < 90, `${straight.best.landing}`);
  const swing = run('calm', g => { const k = g.heli; return steer(g, k, clamp(-k.vx * 0.05, -0.5, 0.5), clamp(-k.vz * 0.05, -0.5, 0.5), 74); }, 200); assert.ok(!swing.did('calm') || swing.medals.calm < 3, `${swing.best.calm}`);
  const late = run('ring', (g, t) => (t < 3 ? { ...centred, lever: g.heli.lever } : g.heli.vrs > 0.02 ? { fwd: 0, right: 0.8, yaw: -0.6, lever: 0.8 } : cruise(g, 5, g.heli.y + 5))); assert.ok(late.medals.ring < 3, `${late.best.ring}`);
});
test('strictness takes points away faster', () => {
  const g = lessonFrom('liftoff', 'off'), at = () => { Object.assign(g.heli, { x: BASE.x + 5, z: BASE.z, y: BASE.y + 5, grounded: false }); fieldOf(g).step(g, g.field, STEP); return fieldOf(g).care(g, g.field); };
  const usual = at(); T.schoolStrict = 2; const strict = at(); T.schoolStrict = 1; assert.ok(strict < usual, `${strict} ${usual}`);
});
test('the school lends a Mule, and gives your own helicopter, line and job back', () => {
  const g = new Game(); g.skipTo('fire'); g.craft = 'small'; g.placeAtPad('ridge'); g.lastPad = 'ridge'; g.rig = 'bucket'; Object.assign(g.heli, { fuel: 50, health: 80, wear: 12 });
  settle(g, 0.5); assert.ok(g.canSwitch); g.heli.fuel = 50; assert.ok(g.pick('spots')); assert.ok(!g.canSwitch); assert.deepEqual([g.craft, g.rig, g.heli.health, g.heli.wear], ['medium', 'none', 100, 0]);
  settle(g, 1); assert.ok(!g.canSwitch && !g.canRefit); assert.equal(g.lastPad, 'base');
  const n = new Game(JSON.parse(JSON.stringify(g.save()))); assert.deepEqual([n.craft, n.rig, n.lastPad, n.current.id, Math.round(n.fleet.small.fuel)], ['small', 'bucket', 'ridge', 'fire', 50]);
  g.toggleHook(); assert.equal(g.current.id, 'spots');
  assert.ok(g.pick('calm') && g.carry && g.canPick); assert.equal(g.craft, 'medium');
  assert.ok(g.pick('fire')); assert.deepEqual([g.craft, g.rig, g.carry, g.loan, Math.round(g.heli.fuel), g.heli.health, g.heli.wear], ['small', 'bucket', null, null, 50, 80, 12]); assert.ok(Math.abs(g.heli.x - RIDGE.x) < 1);
});
test('a crash or a dropped load starts the lesson over at no cost', () => {
  const g = lessonFrom('glide'); for (let t = 0; t < 40 && !g.crashes; t += STEP) g.step({ fwd: 1, right: 0, yaw: 0, lever: 0 });
  assert.equal(g.crashes, 1); g.held = false; for (let t = 0; t < 3; t += STEP) if (!g.held) g.step({ ...centred, lever: 0 });
  assert.ok(g.held && g.heli.agl > 100 && g.heli.engineOut && !g.run.crashes && !g.did('glide')); assert.ok(standing(g).medal === 3);
  const c = lessonFrom('calm'), load = c.carry; c.step({ ...centred, lever: 0.6 }); c.letGo(); c.step({ ...centred, lever: 0.6 }); assert.ok(c.carry && c.carry !== load);
});

// Where a point lands in a view: right and up on the glass, before any flip.
function seen(cam, q) {
  const sub = (a, b) => [a.x - b.x, a.y - b.y, a.z - b.z], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], unit = a => a.map(v => v / Math.hypot(...a));
  const f = unit(sub(cam.look, cam.p)), right = unit(cross(f, [cam.up.x, cam.up.y, cam.up.z])), up = cross(right, f), d = sub(q, cam.p), t = Math.tan(cam.fov * Math.PI / 360) * dot(d, f);
  return { x: dot(d, right) / t, y: dot(d, up) / t };
}
test('the sling view: the game camera keeps the load in the middle, the mirror leans with the helicopter', () => {
  const feel = DEFAULTS.feel;
  for (const yaw of [0, 1.1, -2.5]) {
    const h = { x: 50, y: 100, z: -20, yaw, pitch: 0, roll: 0 }, off = (right, ahead) => ({ x: h.x + right * Math.cos(yaw) - ahead * Math.sin(yaw), y: 82, z: h.z - right * Math.sin(yaw) - ahead * Math.cos(yaw) });
    for (const slingAngle of [0, 45]) {
      const load = off(3, 2), cam = gameCamera(h, load, { ...feel, slingAngle }), mid = seen(cam, load);
      assert.ok(Math.hypot(mid.x, mid.y) < 1e-6);
      assert.ok(seen(cam, { ...off(3, 4) }).y > 0.05 && seen(cam, off(5, 2)).x > 0.05, 'nose at the top');
      if (slingAngle) assert.ok(seen(cam, { ...load, y: 85 }).y > 0.1, 'from an angle, height shows');
    }
    // The mirror is flipped when drawn, so x is turned round here.
    const at = (p, pose = h) => { const s = seen(mirrorCamera(pose, 1, feel), p); return { x: -s.x, y: s.y }; }, rest = at(off(0, 0));
    assert.ok(Math.hypot(rest.x, rest.y) < 0.6, 'a still load is in the glass');
    assert.ok(at(off(2, 0)).x > 0.1, 'right is right'); assert.ok(at(off(0, 2)).y < rest.y - 0.1, 'forward is down');
    assert.ok(Math.abs(at(off(0, 0), { ...h, pitch: -0.2 }).y - rest.y) > 0.1 && Math.abs(at(off(0, 0), { ...h, roll: 0.2 }).x) > 0.1, 'it leans along');
  }
});

// Each helicopter has its own strengths.
test('every job says how each helicopter that can fly it does, and names at least one that suits it', () => {
  for (const j of JOBS.filter(j => j.kind !== 'lesson' && !j.onFoot)) {
    const all = Object.keys(AIRCRAFT).map(c => verdict(j, c));
    assert.ok(all.every(v => v?.why), `${j.id}: ${JSON.stringify(all)}`); assert.ok(all.some(v => v.level === 'best'), j.id);
  }
  const best = c => JOBS.filter(j => verdict(j, c)?.level === 'best').length;
  for (const c of Object.keys(AIRCRAFT)) assert.ok(best(c) >= (c === 'tandem' ? JOBS.filter(j => j.craft === c).length : 8), `${c}: ${best(c)}`);
  const g = new Game(); assert.match(suitText(g, jobOf('rescue')), /^Until you have the Mule, take the Wren\./); assert.equal(better(g, jobOf('rescue')), null);
  g.openAll = true; g.craft = 'heavy'; assert.equal(better(g, jobOf('herd')), 'Wren'); assert.equal(better(g, jobOf('fire')), null);
  assert.equal(verdict(jobOf('canyon'), 'small').level, 'no'); assert.equal(verdict(jobOf('liftoff'), 'small'), null);
});
test('a louder helicopter frightens the reindeer from further away and wakes the tapir sooner; the slider switches that off', () => {
  const calm = craft => { const g = startScenario('drive', { ...all, wind: 'off' }), o = g.field.deer[0]; g.craft = g.heli.craft = craft; Object.assign(g.heli, { x: o.x + 44, z: o.z, y: groundHeight(o.x, o.z) + 10, grounded: false }); fieldOf(g).step(g, g.field, STEP); return g.field.scared; };
  assert.ok(calm('heavy') > calm('small'), `${calm('heavy')} ${calm('small')}`);
  const sleep = craft => { const g = startScenario('tapirfly', { ...all, wind: 'off' }); g.craft = g.heli.craft = craft; g.carry.vx = g.heli.vx = 0; for (let t = 0; t < 5; t += STEP) fieldOf(g).step(g, g.field, STEP); return 100 - g.field.sleep; };
  const sooner = sleep('heavy') - sleep('small'); assert.ok(Math.abs(sooner - 5 * T.tapirWakes * 0.9) < 0.02, `${sooner}`);
  T.sizeMatters = 0; try { assert.ok(Math.abs(sleep('heavy') - sleep('small')) < 0.01); } finally { T.sizeMatters = 1; }
});
test('thin ice counts kilograms: the Atlas can still drill, but has to hold up nearly all of its weight', () => {
  for (const craft of ['medium', 'heavy']) {
    const g = startScenario('thin', { ...all, wind: 'light' }), s = g.field.spots[0], y = groundHeight(s.x, s.z); g.craft = craft; g.placeAtPad(); const h = g.heli; h.cabin = 180; g.held = false; Object.assign(h, { x: s.x, z: s.z, y: y + 6, grounded: false, lever: 0.6, blade: 0.6 });
    flyTo(g, s, () => h.y - 1.2, () => h.grounded, 60); let lever = h.lever;
    for (let t = 0; t < 60 && !s.done; t += STEP) { const off = (g.field.load - s.bears * 0.6) / massOf(h); lever = clamp(lever + Math.sign(off) * 0.06 * Math.min(1, Math.abs(off) * 8) * STEP, 0, 1); g.step({ ...pilot(g, s, h.y), lever }); }
    assert.ok(s.done && s.bears / massOf(h) < 0.27, `${craft}: load ${g.field.load.toFixed(0)}, worked ${s.work.toFixed(1)}, crashes ${g.crashes}`);
  }
});
test('hospital roofs: the Wren and the Mule can rest on them, the Atlas has to hold up part of its weight', () => {
  const on = (craft, share) => { const g = startScenario('roofpad', { ...all, wind: 'off' }), r = ROOFS[1]; g.craft = craft; g.placeAtPad(); Object.assign(g.field, { stop: 1, box: 'blood' }); const h = g.heli; g.held = false; Object.assign(h, { x: r.x, z: r.z, y: r.y }); const lever = share * massOf(h) * 9.81 / g.spec.fullThrust / 1.13; for (let t = 0; t < 6; t += STEP) g.step({ ...centred, lever }); return g; };
  assert.equal(on('small', 0).field.stop, 2); assert.equal(on('medium', 0).field.stop, 2);
  const flat = on('heavy', 0); assert.equal(flat.field.stop, 1); assert.match(flat.brief, /creaking/);
  const light = on('heavy', 0.6); assert.equal(light.field.stop, 2, light.brief);
});
test('downwash reaches further below a bigger helicopter: flames, the dig, loose snow and the basket', () => {
  const fans = (craft, up) => { const g = onPad('fire', craft), f = g.fires[0]; Object.assign(g.heli, { x: f.x, z: f.z, y: f.y + up, grounded: false }); g.step({ ...centred, lever: 0.6 }); return g.fanning; };
  assert.deepEqual([fans('small', 20), fans('medium', 20), fans('medium', 30), fans('heavy', 30), fans('heavy', 55)], [false, true, false, true, false]);
  const spin = craft => { const g = startScenario('spin', { ...all, wind: 'off' }); g.craft = g.heli.craft = craft; g.spin = 0; g.winch = 6; g.winchDir = 0; Object.assign(g.hook, { x: g.heli.x, z: g.heli.z, y: g.heli.y - 6 }); for (let t = 0; t < 1; t += STEP) stepRig(g, STEP); return g.spin; };
  assert.ok(spin('heavy') > 1.3 * spin('medium'));
});
test('tourists lose patience faster in a loud helicopter', () => {
  const mood = craft => { const g = seatedGuests(onPad('peaks', craft)); g.toggleHook(); Object.assign(g.heli, { y: 80, grounded: false, roll: 0.45, thrust: massOf(g.heli) * 9.81 }); for (let t = 0; t < 1.8; t += STEP) { g.time += STEP; stepTour(g, STEP); } return 100 - g.mood; };
  assert.ok(mood('heavy') > 1.7 * mood('small') && mood('small') > 1, `${mood('small')} ${mood('heavy')}`);
});

// The Bison.
const far2 = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
test('the Bison arrives last, has no torque to fight, and turns slowly but evenly both ways', () => {
  assert.ok(AIRCRAFT.tandem.after > AIRCRAFT.heavy.after && AIRCRAFT.tandem.after <= JOBS.filter(j => j.kind !== 'lesson' && j.craft !== 'tandem').length);
  const turn = (craft, yaw) => { const h = newHeli(0, 300, 0, 0, craft); h.grounded = false; h.lever = h.blade = 0.6; h.torque = 0.6; fly(h, 2, { ...centred, yaw, assist: false }); return h.yaw; };
  assert.ok(Math.abs(turn('tandem', 0)) < 0.01 && Math.abs(turn('heavy', 0)) > 0.1);
  assert.ok(Math.abs(turn('tandem', 1) + turn('tandem', -1)) < 0.02 && Math.abs(turn('tandem', 1)) < 0.6 * Math.abs(turn('heavy', 1)));
  const g = new Game(); g.openAll = true; g.pick('homes'); g.craft = 'tandem'; g.placeAtPad('site'); assert.equal(g.pick('lineman') && verdict(jobOf('lineman'), 'tandem').level, 'no'); assert.equal(verdict(jobOf('homes'), 'heavy').level, 'no');
});
test('both rotors of the Bison can hit things, far ahead of its middle and behind it', () => {
  for (const [yaw, hit] of [[0, true], [Math.PI, true], [Math.PI / 2, false]]) { const g = new Game(), t = trees.find(t => t[2] > 9); g.craft = 'tandem'; g.placeAtPad(); Object.assign(g.heli, { x: t[0], z: t[1] + 12, y: t[3] + 3, yaw, grounded: false }); g.strikes({ x: g.heli.x, z: g.heli.z - (yaw === Math.PI / 2 ? 0 : 6), y: g.heli.y }, 7.5); assert.equal(g.heli.health < 100, hit, `yaw ${yaw}`); }
});
test('two hooks: long loads only for the Bison, lined up; they follow the nose and never spin', () => {
  const g = startScenario('twohooks', { ...all, wind: 'off' }), c = g.cargo[1], h = g.heli; g.held = false;
  const reach = (craft, yaw) => { g.craft = h.craft = craft; h.yaw = yaw; h.vx = h.vz = 0; Object.assign(g.hook, { x: c.x, z: c.z, y: c.y + c.tall, vx: 0, vz: 0 }); return g.hookable(); };
  assert.equal(reach('heavy', 0), null); g.events = []; g.toggleHook(); assert.match(g.events.at(-1).text, /two/);
  assert.equal(reach('tandem', 1), null); assert.equal(reach('tandem', 0.2), c); assert.equal(reach('tandem', Math.PI), c);
  const s = startScenario('house', { ...all, wind: 'off' }), from = s.heli.yaw; s.held = false; s.face = from + 1.2; let most = 0;
  for (let t = 0; t < 14; t += STEP) { s.step(pilot(s, { x: s.heli.x, z: s.heli.z }, 120)); most = Math.max(most, Math.abs(halfTurn(s.heli.yaw, s.carry.yaw))); }
  assert.ok(most > 0.05 && Math.abs(halfTurn(s.heli.yaw, s.carry.yaw)) < 0.08 && Math.abs(s.heli.yaw - from) > 1, `lag ${most}`);
});
test('the village is rebuilt: a bridge section and two houses, each turned to fit', () => {
  const g = inCity('homes'), h = g.heli, hook = p => Math.hypot(p.x - g.hook.x, p.z - g.hook.z), still = () => Math.hypot(h.vx, h.vz) < 1; assert.equal(g.craft, 'tandem');
  while (g.current?.id === 'homes') {
    const c = g.cargo.find(c => !c.delivered), to = g.current.spots[g.cargo.indexOf(c)]; g.face = c.yaw + (halfTurn(h.yaw, c.yaw) + h.yaw - c.yaw);
    flyTo(g, h, () => 135, () => h.y > 100); flyTo(g, c, () => (far2(h, c) > 30 ? 135 : 75), () => hook(c) < 1.5 && still() && Math.abs(halfTurn(h.yaw, c.yaw)) < 0.1, 200);
    flyTo(g, c, () => c.y + c.tall + 14.4, () => g.hookable()); g.toggleHook(); assert.equal(g.carry, c);
    flyTo(g, { x: c.x, z: c.z }, () => 135, () => h.y > 125); g.face = h.yaw + halfTurn(h.yaw, to.yaw);
    flyTo(g, to, () => 135, () => hook(to) < 2 && still() && Math.abs(halfTurn(c.yaw, to.yaw)) < 0.12, 300, 20);
    flyTo(g, to, () => Math.max(to.y + c.tall + 13, h.y - 2.5), () => c.delivered, 120); assert.ok(!g.carry); h.fuel = g.spec.fuelMax;
  }
  assert.ok(g.medals.homes >= 2, `medal ${g.medals.homes}: ${g.events.filter(e => /hit|hurt|lost/.test(e.type)).map(e => e.text)}`);
});
test('a bridge section laid the wrong way round falls into the creek', () => {
  const g = startScenario('span', { ...all, wind: 'off' }), c = g.carry; g.toggleHook(); g.held = false;
  Object.assign(c, { x: CROSSING.x, z: CROSSING.z, y: CROSSING.y + 1, yaw: 0, yawV: 0, vx: 0, vy: 0, vz: 0 }); g.heli.y = 150; settle(g, 3, 0.5); assert.ok(!c.delivered && c.y < CROSSING.y - 5, `${c.y}`);
  const b = startScenario('span', { ...all, wind: 'off' }), d = b.carry; b.toggleHook(); b.held = false; Object.assign(d, { x: CROSSING.x, z: CROSSING.z, y: CROSSING.y + 0.3, yaw: CROSSING.yaw, yawV: 0, vx: 0, vy: 0, vz: 0 }); b.heli.y = 150; settle(b, 2, 0.5); assert.ok(Math.abs(d.y - CROSSING.y) < 0.05); settle(b, 4, 0.5); assert.ok(d.delivered);
});
/** Backs onto the ledge and keeps this share of the weight on the rotors. */
function backOn(g, share, secs) {
  const h = g.heli, f = g.field, goal = { x: REFUGE.x, z: REFUGE.z + RAMP }; g.face = Math.PI;
  flyTo(g, goal, () => REFUGE.y + 3, () => near(g, goal, 0.8), 90);
  for (let t = 0; t < secs && f.phase === 'up' && !g.crashed; t += STEP) { const c = pilot(g, { x: goal.x + (goal.x - h.x) * 1.5, z: goal.z + (goal.z - h.z) * 1.5 }, REFUGE.y - (f.touch > 0 ? 0 : 2)); if (f.touch > 0) c.lever = share * massOf(h) * 9.81 / g.spec.fullThrust / h.air + (share - h.thrust / (massOf(h) * 9.81)) * 0.3; g.step(c); }
}
test('the refuge: back wheels on the ledge until everyone and the snowcat is in, then home', () => {
  for (const id of ['ledge', 'ledgeWind']) {
    const g = startScenario(id, all), h = g.heli; g.held = false; backOn(g, 0.95, 60);
    assert.equal(g.field.phase, 'home', `${id}: ${g.field.aboard} aboard, calm ${g.field.calm}, ${g.brief}`); assert.equal(h.cabin, 2480);
    if (id !== 'ledge') continue;
    flyTo(g, { x: REFUGE.x, z: REFUGE.z + 60 }, () => REFUGE.y + 30, () => h.z > REFUGE.z + 40); flyTo(g, VILLAGE, () => Math.max(60, groundHeight(h.x, h.z) + 40), () => near(g, VILLAGE), 200); landAt(g, VILLAGE); settle(g, 4);
    assert.ok(g.medals.refuge >= 2, `medal ${g.medals.refuge}, ${g.events.at(-1)?.text}`); assert.equal(h.cabin, 0);
  }
});
test('the refuge: letting the weight down drops the nose off the ledge, and other helicopters cannot load', () => {
  const g = startScenario('ledge', { ...all, wind: 'off' }); g.held = false; backOn(g, 0.25, 12);
  assert.ok(g.crashed || g.field.aboard < 4 || g.field.slips > 0, `${g.field.aboard} aboard`);
  const b = startScenario('ledge', { ...all, wind: 'off' }); b.craft = b.heli.craft = 'heavy'; assert.match(b.brief, /Bison/); assert.match(b.target().label, /Bison/); assert.ok(rampAt(b.heli).z < b.heli.z);
});
/** Lines up with a long load, hooks it and leaves it on the ground or in the water. */
function takeLong(g, c, cruise) {
  const h = g.heli; g.face = h.yaw + halfTurn(h.yaw, c.yaw);
  flyTo(g, h, () => cruise, () => h.y > cruise - 10);
  flyTo(g, c, () => (far2(h, c) > 30 ? cruise : c.y + 30), () => far2(g.hook, c) < 1.5 && Math.hypot(h.vx, h.vz) < 1 && Math.abs(halfTurn(h.yaw, c.yaw)) < 0.1, 300);
  flyTo(g, c, () => c.y + c.tall + 14.4, () => g.hookable()); g.toggleHook(); assert.equal(g.carry, c);
}
test('two lost aircraft: the plane drains as it comes up, both get home slowly and turned to fit', () => {
  const g = inCity('recover'), h = g.heli, f = g.field, still = () => Math.hypot(h.vx, h.vz) < 1; assert.equal(g.craft, 'tandem');
  settle(g, 3); assert.ok(g.cargo[0].y > WATER - 2 && g.cargo[0].y < WATER && !g.cargo[0].lost, `afloat at ${g.cargo[0].y}`); let limp = 0;
  for (const c of [...g.cargo]) {
    const to = g.current.spots[g.cargo.indexOf(c)]; takeLong(g, c, 90); const from = { x: c.x, z: c.z };
    if (c.floats) { assert.ok(c.mass > g.spec.liftMass || c.mass > 6000); flyTo(g, from, () => c.y + 17, () => f.water === 0, 120); assert.equal(c.mass, c.dry); }
    flyTo(g, from, () => 90, () => h.y > 80); g.face = h.yaw + halfTurn(h.yaw, to.yaw);
    flyTo(g, to, () => 90, () => { limp = Math.max(limp, f.flutter); return far2(g.hook, to) < 2 && still() && Math.abs(halfTurn(c.yaw, to.yaw)) < 0.12; }, 400, 17);
    flyTo(g, to, () => Math.max(to.y + c.tall + 13, h.y - 2.5), () => c.delivered, 120); h.fuel = g.spec.fuelMax;
  }
  assert.ok(limp < 0.2, `flutter ${limp}`);
  assert.ok(g.medals.recover >= 2, `medal ${g.medals.recover}: ${g.events.filter(e => /hit|hurt|lost/.test(e.type)).map(e => e.text)}`);
});
test('the plane: too fast and its wings swing it and hurt it, slowing down calms it; a reload ashore keeps it dry', () => {
  const g = startScenario('planefly', { ...all, wind: 'off' }), h = g.heli, c = g.carry, f = g.field; g.held = false; assert.equal(f.water, 0);
  const x = h.x, z = h.z; for (let t = 0; t < 25; t += STEP) g.step(pilot(g, { x, z: z - 900 }, 100, 34));
  assert.ok(f.flutter > 0.5 && c.health < 100, `flutter ${f.flutter}, ${c.health}%`); const hurt = c.health;
  for (let t = 0; t < 30; t += STEP) g.step(pilot(g, { x: h.x, z: h.z }, 100)); assert.ok(f.flutter === 0 && c.health > hurt - 20, `flutter ${f.flutter}`);
  const n = startScenario('recover', all); Object.assign(n.cargo[0], { x: STANDS[0].x, z: STANDS[0].z, y: STANDS[0].y, delivered: true });
  const r = new Game(JSON.parse(JSON.stringify(n.save()))); assert.equal(r.current.id, 'recover'); settle(r, 0.1); assert.ok(r.field.water === 0 && r.cargo[0].mass === r.cargo[0].dry && r.cargo[0].y > 3);
  assert.equal(startScenario('recover', all).field.water, SOAKED);
});
/** Fills the bucket, pours it along the fire, and again, until it is out or the time is up. */
function fightFire(g, limit) {
  const h = g.heli, f = g.field, river = { x: riverX(FRONT[0].z), z: FRONT[0].z }, t0 = g.time, on = () => g.current?.kind === 'wildfire' && g.time - t0 < limit && !g.events.some(e => e.type === 'job-failed'); let trips = 0;
  if (g.rig !== 'bucket') { settle(g, 0.5); g.toggleHook(); } assert.equal(g.rig, 'bucket');
  flyTo(g, h, () => 90, () => h.y > 60);
  while (on()) {
    flyTo(g, river, () => (far2(h, river) > 40 ? 120 : 60), () => !on() || (far2(g.hook, river) < 5 && Math.hypot(h.vx, h.vz) < 2), 200, 30);
    flyTo(g, river, () => WATER + 12.4, () => g.water >= g.spec.bucketSize * 0.98 || !on()); trips++;
    flyTo(g, river, () => 130, () => h.y > 100 || !on());
    const hot = f.fires.filter(o => o.heat > 0); if (!hot.length || !on()) break; const [a, b] = far2(hot[0], h) < far2(hot.at(-1), h) ? [hot[0], hot.at(-1)] : [hot.at(-1), hot[0]];
    const high = () => groundHeight(h.x, h.z) + 58;
    flyTo(g, a, () => Math.max(high(), a.y + 58), () => far2(g.hook, a) < 8 || !on(), 200, 24); if (!on()) break; g.toggleHook();
    flyTo(g, b, high, () => !g.open || !on(), 60, 8); if (g.open) g.toggleHook(); flyTo(g, h, high, () => !g.drop || !on(), 20); h.fuel = g.spec.fuelMax;
  }
  return trips;
}
test('the wildfire: the Bison puts it out in a few trips, the Atlas loses the forest', () => {
  const g = inCity('wildfire'), trips = fightFire(g, 900);
  assert.ok(g.did('wildfire') && g.medals.wildfire >= 2 && trips >= 2 && trips <= 8, `medal ${g.medals.wildfire}, ${trips} trips, ${g.field?.left} left, ${g.field?.fires.map(o => o.heat | 0)}`);
  const s = startScenario('wildfire', all); s.held = false; s.craft = s.heli.craft = 'heavy'; assert.match(s.brief, /Bison/); fightFire(s, 1500); assert.ok(!s.did('wildfire') && s.events.some(e => e.type === 'job-failed'), `${s.field?.left}`);
});
test('the wildfire spreads along the hillside, wet ground holds it back, and losing the forest starts it over', () => {
  const g = startScenario('wildfire', all), f = g.field, lit = () => f.fires.filter(o => o.heat > 0).length, run = secs => { for (let t = 0; t < secs; t += 0.1) FIELD.wildfire.step(g, f, 0.1); }, from = lit();
  run(60); assert.equal(lit(), from); assert.equal(f.left, 100); // waits for the first lift-off
  g.heli.grounded = false; run(70); assert.ok(lit() > from, `${from} to ${lit()}`); assert.ok(f.left < 100);
  const o = f.fires[7]; o.heat = 0; run(60); assert.equal(o.heat, 0); run(90); assert.ok(o.heat > 0);
  f.left = 0.01; g.heli.grounded = false; run(0.2); assert.ok(f.left === 100 && lit() === from && g.events.some(e => e.type === 'job-failed'));
});

// Follow-up jobs for the Wren.
const seat = (id, craft) => { const g = inCity(id, craft); g.craft = craft; g.placeAtPad(); g.held = false; return g; };
test('hot spots: found with infrared, dug out by firefighters who are landed a short walk away', () => {
  const g = seat('hotspots', 'small'), h = g.heli, f = () => g.field; settle(g, 4); assert.equal(f().phase, 'search'); assert.ok(h.cabin > 100);
  flyTo(g, { x: h.x, z: h.z }, () => 70, () => h.y > 45); 
  for (let n = 0; n < 4; n++) {
    g.toggleHook(); assert.ok(g.ir);
    const s = f().spots.find(s => !s.done), over = Math.max(s.y, s.land.y) + 40; g.sight = { x: s.x + 60, z: s.z, y: s.y };
    flyTo(g, s.land, () => Math.max(over, h.y - 3, groundHeight(h.x, h.z) + 30), () => { look(g, s); return f().phase === 'land'; }, 200, 20);
    landAt(g, s.land); settle(g, 4); assert.equal(f().phase, 'dig'); assert.equal(h.cabin, 0);
    settle(g, T.digOut + 6); assert.ok(s.done && f().phase === (n < 3 ? 'search' : 'home'), f().phase);
    flyTo(g, s.land, () => s.land.y + 45, () => h.y > s.land.y + 35);
  }
  flyTo(g, BASE, () => 90, () => Math.hypot(h.x - BASE.x, h.z - BASE.z) < 20); landAt(g, { ...BASE, y: g.home.y }); settle(g, 2);
  assert.ok(g.did('hotspots') && g.medals.hotspots === 3, `medal ${g.medals.hotspots}, ${g.result?.text}`);
});
test('hot spots: downwash wakes embers, the Atlas from much further away, and a warm rock is no hot spot', () => {
  const heat = (craft, away) => { const g = startScenario('embers', { ...all, wind: 'off' }), s = g.field.spots[0]; g.craft = g.heli.craft = craft; Object.assign(g.heli, { x: s.x + away, z: s.z, y: s.y + 8, grounded: false }); g.sight = { x: 0, z: 0 }; for (let t = 0; t < 3; t += STEP) FIELD.mopup.step(g, g.field, STEP); return s.heat - 35; };
  assert.ok(heat('small', 5) > 10 && heat('small', 14) < 1 && heat('heavy', 14) > 20 && fansWithin({ craft: 'small' }) < 12 && fansWithin({ craft: 'heavy' }) < WALK);
  const g = startScenario('embers', { ...all, wind: 'off' }), f = g.field, s = f.spots[0], rock = f.rocks[0], run = secs => { for (let t = 0; t < secs; t += STEP) FIELD.mopup.step(g, f, STEP); };
  Object.assign(g.heli, { x: rock.x, z: rock.z, y: rock.y + 50 }); g.sight = { ...rock }; run(2); assert.ok(rock.known && f.phase === 'search');
  g.ir = false; Object.assign(g.heli, { x: s.x, z: s.z, y: s.y + 50 }); g.sight = { ...s }; run(2); assert.equal(f.phase, 'search'); g.ir = true; run(2); assert.equal(f.phase, 'land');
  s.heat = 99.9; g.heli.y = s.y + 5; run(0.5); assert.ok(f.flared === 1 && f.cold < 81 && !s.done);
});
/** Flies the end of the rope from wheel to wheel, going by where the hook is. */
function pullRope(g, high) {
  const h = g.heli, f = g.field, c = g.cargo[0], push = { x: 0, z: 0 }, hang = T.lineLength + 0.7, off = p => Math.hypot(p.x - c.x, p.z - c.z);
  // The rope pulls the hook back, so the helicopter hovers a little past the wheel: first by a guess, then by looking.
  const lead = (p, from) => { const l = Math.hypot(p.x - from.x, p.z - from.z), k = T.ropePull * l / ((c.mass + T.hookMass) * 9.81) * hang / l; push.x = (p.x - from.x) * k; push.z = (p.z - from.z) * k; return { get x() { return p.x + push.x; }, get z() { return p.z + push.z; } }; };
  const learn = p => { for (const k of ['x', 'z']) push[k] += clamp((p[k] - c[k]) * 0.04 * STEP, -0.01, 0.01); };
  while (f.at < f.wheels.length) {
    const n = f.at, w = f.wheels[n], goal = lead(w, n ? f.wheels[n - 1] : f.from);
    flyTo(g, goal, () => Math.max(w.y, groundHeight(h.x, h.z) + 8) + hang + high, () => off(w) < 4 && Math.hypot(h.vx, h.vz) < 1, 120, 9);
    flyTo(g, goal, () => { learn(w); return w.y + hang + (off(w) < 1.8 ? 0.8 : 3); }, () => f.at > n, 120, 4);
  }
  const y = groundHeight(ROPE_END.x, ROPE_END.z), goal = lead(ROPE_END, f.wheels.at(-1));
  flyTo(g, goal, () => y + 24 + high, () => off(ROPE_END) < 4 && Math.hypot(h.vx, h.vz) < 1, 120, 9);
  flyTo(g, goal, () => { learn(ROPE_END); return off(ROPE_END) < 2.5 ? y + hang - 1 : y + hang + 4; }, () => g.did('haulrope'), 120, 4);
}
test('the ski lift rope: picked up at the bottom, laid into a wheel on each tower, set down at the top', () => {
  const g = seat('haulrope', 'small'), h = g.heli, y = groundHeight(ROPE_START.x, ROPE_START.z); assert.equal(g.rig, 'hook');
  flyTo(g, ROPE_START, () => y + 40, () => near(g, ROPE_START, 2)); flyTo(g, ROPE_START, () => y + 14.5, () => g.hookable()); g.toggleHook();
  flyTo(g, ROPE_START, () => y + 45, () => h.y > y + 40, 60); pullRope(g, 9);
  assert.ok(g.did('haulrope') && g.medals.haulrope === 3, `medal ${g.medals.haulrope}, ${g.field?.clean}`);
});
test('the ski lift rope drags in the snow when it is flown low, and a dropped end can be picked up again', () => {
  const g = startScenario('wheel', { ...all, wind: 'off' }), f = g.field, c = g.carry, w = f.wheels[0]; g.held = false;
  Object.assign(c, { x: w.x + 12, z: w.z + 16, y: groundHeight(w.x + 12, w.z + 16) + 0.2, vx: 0, vy: 0, vz: 0, onGround: false }); FIELD.haul.step(g, f, STEP); assert.ok(f.drags && f.clean < 100);
  c.y += 30; FIELD.haul.step(g, f, STEP); assert.ok(!f.drags); assert.match(g.brief, /sag|Lineman/);
  g.toggleHook(); assert.equal(g.carry, null); for (let t = 0; t < 8; t += STEP) { c.vy -= 9.81 * STEP; g.moveBody(c, STEP); } assert.ok(c.onGround && c.health === 100 && !c.lost); assert.match(g.target().label, /Pick up the end/);
});
test('a doctor for the new houses: the Wren lands in the yard and brings the family home calm', () => {
  const g = seat('doctor', 'small'), h = g.heli; settle(g, 3.5); assert.equal(g.field.phase, 'fly'); const y = groundHeight(GARDEN.x, GARDEN.z);
  flyTo(g, { x: h.x, z: h.z }, () => 70, () => h.y > 55); flyTo(g, GARDEN, () => 150, () => near(g, GARDEN, 2)); flyTo(g, GARDEN, () => y - 5, () => h.grounded, 120);
  settle(g, 2.5); assert.equal(g.field.phase, 'visit'); settle(g, T.visitTime + 0.5); assert.equal(g.field.phase, 'home'); assert.ok(h.cabin > 200);
  flyTo(g, GARDEN, () => y + 60, () => h.y > y + 45); flyTo(g, g.home, () => 120, () => Math.hypot(h.x - g.home.x, h.z - g.home.z) < 25); landAt(g, g.home); settle(g, 2);
  assert.ok(g.did('doctor') && g.medals.doctor >= 2, `medal ${g.medals.doctor}`);
});
test('the yard: the houses are solid, a louder helicopter wakes the baby sooner, and the Bison cannot do it', () => {
  const calm = craft => { const g = startScenario('yard', { ...all, wind: 'off' }); g.craft = g.heli.craft = craft; Object.assign(g.heli, { x: GARDEN.x, z: GARDEN.z, y: groundHeight(GARDEN.x, GARDEN.z) + 8 }); for (let t = 0; t < 5; t += STEP) FIELD.housecall.step(g, g.field, STEP); return 100 - g.field.calm; };
  assert.ok(calm('heavy') > 2.5 * calm('small') && calm('small') > 2);
  const g = startScenario('yard', { ...all, wind: 'off' }), h = g.heli; g.held = false; Object.assign(h, { x: GARDEN.x + 5, z: GARDEN.z + 2, y: groundHeight(GARDEN.x, GARDEN.z) + 2, vx: 3, vz: 0 }); for (let t = 0; t < 2; t += STEP) g.step({ ...centred, lever: h.lever });
  assert.ok(g.events.some(e => e.type === 'hit' || e.type === 'crash')); assert.equal(verdict(jobOf('doctor'), 'tandem').level, 'no');
});

/** Walks the pilot to a place, around whatever is in the way. */
function walkTo(g, goal, until = () => false, limit = 40) {
  let side = 1, best = 99, stuck = 0;
  for (let t = 0; t < limit; t += STEP) {
    const w = g.walk, d = far2(w, goal); if (d < 0.25 || until()) return;
    if (d < best - 0.05) { best = d; stuck = 0; } else if ((stuck += STEP) > 0.4) { stuck = -1.5; side = -side; best = 99; }
    g.step({ ...centred, fwd: 1, lever: 0, heading: Math.atan2(w.x - goal.x, w.z - goal.z) + (stuck < 0 ? side * 1.3 : 0) });
  }
  assert.fail(`never reached ${JSON.stringify(goal)} from ${g.walk.x}, ${g.walk.z}, load ${g.cargo[0].x}, ${g.cargo[0].z}`);
}
/** Where to stand to reach a strap point: beside the load, never on it. */
const beside = (c, i) => onLoad(c, { ...POINTS[i], x: POINTS[i].x * 2.3 });
/** Walks round by the tail to the right side of the load. */
function workOn(g, i, act) {
  const c = g.cargo[0], end = s => onLoad(c, { x: s * 1.6, y: 0, z: 3 }), here = Math.sign((g.walk.x - c.x) * Math.cos(c.yaw) - (g.walk.z - c.z) * Math.sin(c.yaw)), side = Math.sign(POINTS[i].x);
  if (here !== side) { walkTo(g, end(here)); walkTo(g, end(side)); }
  walkTo(g, beside(c, i)); assert.equal(atPoint(g), i); act();
}
/** Gives strap i this length, 0 to take it off, and presses only what a player could press. */
const strapTo = (g, i, long) => workOn(g, i, () => {
  const c = g.cargo[0]; if (!c.straps[i] !== !long) g.toggleHook();
  for (let n = 0; n < 9 && long && Math.abs(c.straps[i] - long) > 0.05; n++) pullStrap(g, Math.sign(long - c.straps[i]));
  assert.ok(Math.abs(c.straps[i] - long) < 0.05);
});
function bringLine(g) {
  const c = g.cargo[0]; walkTo(g, g.hook, () => footLabel(g) === 'Take the hook'); g.toggleHook(); assert.ok(g.walk.hook);
  walkTo(g, c, () => footLabel(g) === 'Clip the line on'); g.toggleHook(); assert.equal(g.carry, c); assert.ok(!g.walk.hook);
}
const backIn = g => { const c = g.cargo[0]; walkTo(g, onLoad(c, { x: Math.sign((g.walk.x - c.x) * Math.cos(c.yaw) - (g.walk.z - c.z) * Math.sin(c.yaw)) * 1.6, y: 0, z: 3 })); walkTo(g, g.heli, () => footLabel(g) === 'Get in'); g.toggleHook(); assert.equal(g.walk, null); };
const besideJaguar = () => { const g = startScenario('jaguarfoot', { ...all, wind: 'light' }); settle(g, 0.5); return g; };

test('a load hangs with its balance point under the ring: strap places and lengths decide the tilt', () => {
  const hang = (...straps) => { const c = { x: 0, y: 0, z: 0, yaw: 0 }; strip(c); c.straps = straps; tie(c); return c; };
  assert.ok(Math.abs(hang(2.2, 2.2, 0, 0, 2.8, 2.8).sling.tilt) < 1); // longer behind, because the head is heavy
  const even = hang(2.4, 2.4, 0, 0, 2.4, 2.4); assert.match(hangs(even), /head down/); assert.ok(even.sling.tilt > 12);
  assert.ok(hang(2.4, 2.4, 2.4, 2.4, 0, 0).sling.tilt < 12); // or straps closer to the head
  assert.match(hangs(hang(1.8, 1.8, 0, 0, 3.2, 3.2)), /tail down/); assert.match(hangs(hang(2.4, 3, 0, 0, 2.4, 3)), /right side/);
  assert.ok(hang(1.8, 1.8, 0, 0, 1.8, 1.8).sling.steep < T.flatStrap && even.sling.steep > T.flatStrap);
  for (const c of [even, hang(2.4, 0, 0, 0, 0, 2.4), hang(0, 0, 3, 0, 0, 0)]) { // in the air, the ring stands right above the balance point and nothing is under the ground
    c.lean = { ...c.sling.up }; tie(c); const r = onLoad(c, c.sling.ring); assert.ok(Math.hypot(r.x, r.z) < 0.01 && Math.abs(r.y - c.tall) < 0.01, JSON.stringify(r));
    for (const x of [-0.5, 0.5]) for (const z of [-1.15, 2.1]) for (const y of [0, 1.5]) assert.ok(onLoad(c, { x, y, z }).y > -0.01);
  }
});
test('the stone jaguar: land, get out, rig it, bring the line, and fly it to the trading post for gold', () => {
  const g = inCity('jaguar'), h = g.heli, c = g.cargo[0], spot = { x: CLEARING.x - 1, z: CLEARING.z + 3 };
  flyTo(g, h, () => 80, () => h.y > 65); flyTo(g, spot, () => 85, () => far2(h, spot) < 1.5 && Math.hypot(h.vx, h.vz) < 1, 300);
  flyTo(g, spot, () => h.y - 2, () => h.grounded); settle(g, 1); assert.equal(h.health, 100);
  assert.equal(g.buttonLabel, 'Get out'); g.toggleHook(); assert.ok(g.walk); const fuel = h.fuel, at = { x: h.x, z: h.z };
  for (const i of [0, 4, 5, 1]) strapTo(g, i, i < 2 ? 2.2 : 2.8);
  assert.equal(strapsOn(c), 4); bringLine(g); assert.match(g.brief, /line is on/); backIn(g);
  assert.ok(h.fuel === fuel && far2(h, at) < 0.5, `${h.fuel} ${fuel} ${far2(h, at)}`);
  const over = { x: c.x, z: c.z }; flyTo(g, over, () => CLEARING.y + 20, () => c.y > CLEARING.y + 1.5); assert.ok(c.sling.tilt < 1 && c.slip === 0);
  flyTo(g, over, () => 85, () => h.y > 75); flyTo(g, PLINTH, () => 85, () => far2(c, PLINTH) < 1.5 && Math.hypot(h.vx, h.vz) < 1, 300, 15);
  flyTo(g, PLINTH, () => Math.max(PLINTH.y + 15, h.y - 2.5), () => c.onGround, 100); assert.equal(g.buttonLabel, 'Release'); g.toggleHook(); settle(g, 0.1, h.lever);
  assert.equal(g.medals.jaguar, 3, `${g.events.at(-1).text}`);
});
test('the stone jaguar: following the hints one at a time leads to gold from any set of straps on the neck', () => {
  for (const start of [[2.4, 2.4, 0, 0, 2.4, 2.4], [3.2, 3.2, 0, 0, 1.8, 1.8], [2, 2.6, 2.4, 2.4, 0, 0], [1.8, 1.8, 1.8, 1.8, 0, 0], [3.2, 3.2, 0, 0, 3.2, 3.2]]) {
    const c = { x: 0, y: 0, z: 0, yaw: 0 }; strip(c); c.straps = [...start]; tie(c); const told = [];
    for (let i = 0; i < 5 && c.sling.tilt > 5; i++) {
      const text = nextStep(c), way = ['neck', 'belly', 'hips'].findIndex(p => text.includes(p)), long = Number(text.match(/(\d\.\d) m/)?.[1]) || c.straps[2 * way]; told.push(text); c.straps[2 * way] = c.straps[2 * way + 1] = long; tie(c);
    }
    assert.ok(c.sling.tilt <= 5 && c.sling.steep > T.flatStrap, `${start}: ${told.join(' ')} ${hangs(c)} ${c.sling.steep}`);
  }
});
test('the stone jaguar: badly chosen straps let it slide out, and setting it down in time lets you fix them', () => {
  const g = besideJaguar(), h = g.heli, c = g.cargo[0]; g.toggleHook();
  for (const i of [0, 4, 5, 1]) strapTo(g, i, 2); bringLine(g); backIn(g);
  const over = { x: c.x, z: c.z }; flyTo(g, over, () => c.y + 19, () => c.slip > 0.3 && c.y > CLEARING.y + 0.3);
  assert.ok(c.sling.tilt > T.slipTilt && c.chalk && /sliding out/.test(g.brief), g.brief); assert.ok(standing(g).medal < 2);
  flyTo(g, over, () => h.y - 2, () => c.onGround); settle(g, 0, h.lever); assert.equal(strapsOn(c), 4); assert.ok(c.health > 85, `${c.health}%`);
  const land = { x: CLEARING.x - 3, z: CLEARING.z + 4 }; flyTo(g, land, () => CLEARING.y + 7, () => far2(h, land) < 1 && Math.hypot(h.vx, h.vz) < 0.7); flyTo(g, land, () => h.y - 2, () => h.grounded); settle(g, 1);
  assert.equal(g.carry, c); assert.equal(g.buttonLabel, 'Get out'); g.toggleHook(); assert.match(g.brief, /head down.*nearer the head/);
  strapTo(g, 4, 2.6); strapTo(g, 5, 2.6); assert.ok(c.sling.tilt < 5, hangs(c)); backIn(g);
  flyTo(g, over, () => c.y + 22, () => c.y > CLEARING.y + 4); assert.ok(c.slip === 0 && standing(g).medal >= 2);
  // Left hanging badly for too long, it falls.
  const b = startScenario('jaguarslip', { ...all, wind: 'off' }); b.held = false; const hold = { x: b.heli.x, z: b.heli.z };
  flyTo(b, hold, () => CLEARING.y + 24, () => !b.carry, 20); assert.equal(strapsOn(b.cargo[0]), 0); settle(b, 2, b.heli.lever); assert.ok(b.cargo[0].health < 90 && b.cargo[0].onGround);
});
test('rigging by hand: only beside such a load, only four straps, only as far as the line reaches, and not from the air', () => {
  const g = besideJaguar(), c = g.cargo[0], h = g.heli; g.toggleHook(); assert.ok(g.walk && !g.canPick);
  for (const i of [0, 2, 4, 5]) workOn(g, i, () => g.toggleHook()); workOn(g, 3, () => g.toggleHook()); assert.equal(strapsOn(c), 4); assert.equal(c.straps[3], 0);
  for (let i = 0; i < 20; i++) workOn(g, 5, () => pullStrap(g, 1)); assert.equal(c.straps[5], 3.2);
  const n = new Game(JSON.parse(JSON.stringify(g.save()))); assert.deepEqual(n.cargo[0].straps, c.straps); assert.ok(n.cargo[0].sling && !n.walk);
  walkTo(g, g.hook, () => footLabel(g) === 'Take the hook'); g.toggleHook(); const away = { x: h.x - 40, z: h.z + 5 };
  for (let t = 0; t < 12; t += STEP) g.step({ ...centred, fwd: 1, lever: 1, heading: Math.atan2(g.walk.x - away.x, g.walk.z - away.z) });
  assert.ok(far2(g.walk, h) <= g.line && h.grounded && g.events.some(e => /line is only 14 m/.test(e.text)));
  // The usual hook and button work for every other load, never for this one.
  const air = besideJaguar(), a = air.cargo[0]; air.heli.grounded = false; Object.assign(air.hook, { x: a.x, y: a.y + a.tall, z: a.z }); assert.equal(air.hookable(), null); air.toggleHook(); assert.ok(!air.carry && /do it yourself/.test(air.events.at(-1).text));
  const crate = startScenario('canopy', all); settle(crate, 0.5); assert.ok(!crate.walk && !crate.mustRig);
});

// The rigging yard. A pilot who stands beside a strap place, and presses only what a player could press.
const atYard = id => { const g = startScenario(id, { ...all, wind: 'light' }); settle(g, 0.3); return g; };
function yardStrap(g, part, long) {
  const c = load(g), o = shapeOf(c);
  o.points.forEach((p, i) => {
    if (p.part !== part) return;
    const at = onLoad(c, { ...p, x: p.x + Math.sign(p.x) * 0.9 }); Object.assign(g.walk, { x: at.x, z: at.z }); g.step({ ...centred, lever: 0 }); assert.equal(atPoint(g), i, part);
    if (!c.straps[i] !== !long) { assert.match(footLabel(g), long ? /Clip a strap on/ : /Take strap off/); g.toggleHook(); }
    for (let n = 0; n < 9 && long && Math.abs(c.straps[i] - long) > 0.05; n++) pullStrap(g, Math.sign(long - c.straps[i]));
  });
}
/** Steps back, has it lifted, watches, and has it lowered. Returns what the pilot was told. */
function tryLift(g) {
  const c = load(g); g.events = []; Object.assign(g.walk, { x: c.x, z: c.z + 3.6 }); g.step({ ...centred, lever: 0 }); assert.equal(footLabel(g), 'Lift it'); g.toggleHook();
  let top = 0; for (let t = 0; t < 14; t += STEP) { g.step({ ...centred, lever: 0 }); top = Math.max(top, c.y - MILL.y); }
  if (footLabel(g) === 'Lower it') { g.toggleHook(); settle(g, 5); } assert.equal(g.field.phase, 'ground'); assert.ok(!c.held); return { top, c, text: g.events.map(e => e.text).join(' '), said: c.said };
}
test('the rigging yard: every load can be rigged for gold with what the cranes show, and it ends back in the helicopter', () => {
  const g = atYard('yardbench'); assert.ok(inYard(g) && g.walk); g.field.c = g.cargo[0]; const [bench, engine, windows, girder, beam, pump] = g.cargo;
  let r = tryLift(g); assert.ok(r.top > 1.2 && !bench.best); assert.match(r.said, /blue end down.*longer straps hangs low/);
  yardStrap(g, 'blue end', 2); r = tryLift(g); assert.ok(bench.best < 1); assert.match(r.text, /^.*Level\. Straps of equal length/); assert.match(g.brief, /On to the diesel engine/);
  const go = c => { Object.assign(g.walk, { x: c.x, z: c.z + 3.6 }); settle(g, 0.1); assert.equal(load(g), c); };
  go(engine); assert.notEqual(footLabel(g), 'Lift it'); yardStrap(g, 'flywheel', 2.4); yardStrap(g, 'radiator', 2.4); assert.equal(strapsOn(engine), 4);
  r = tryLift(g); assert.match(r.text, /slid out/); assert.equal(strapsOn(engine), 0); assert.equal(engine.health, 100); assert.ok(Math.abs(engine.y - MILL.y) < 0.5);
  yardStrap(g, 'flywheel', 2.4); yardStrap(g, 'radiator', 3.2); tryLift(g); assert.ok(engine.best < BAR.gold, hangs(engine));
  go(windows); r = tryLift(g); assert.ok(!windows.best); assert.match(r.said, /Longer straps pull more upright/); assert.ok(g.events.some(e => e.type === 'creak'));
  for (const end of ['red end', 'blue end']) yardStrap(g, end, 3); tryLift(g); assert.ok(windows.best < 1);
  // An even load on two cranes first: places just as far from its middle share it.
  go(girder); yardStrap(g, 'red end', 2.4); assert.match(g.events.map(e => e.text).join(' '), /red crane takes the straps at the red end/); g.walk.z = girder.z + 3.6; g.walk.x = girder.x; settle(g, 0.1); g.toggleHook(); assert.match(g.events.at(-1).text, /One crane has nothing/);
  yardStrap(g, 'blue joint', 2.4); r = tryLift(g); assert.ok(r.top < 0.05); assert.match(r.said, /blue crane, on the straps at the blue joint, would have to lift 1,\d\d0 kg/);
  yardStrap(g, 'blue joint', 0); yardStrap(g, 'blue end', 2.4); tryLift(g); assert.ok(girder.best < 1);
  go(beam); yardStrap(g, 'winch', 2.4);
  yardStrap(g, 'thin end', 2.4); r = tryLift(g); assert.ok(r.top < 0.05, 'too heavy for one crane'); assert.match(r.said, /red crane, on the straps at the winch, would have to lift 1,\d\d0 kg/);
  // A third place would have no crane.
  const third = onLoad(beam, { x: 1.35, y: 0.7, z: 0.8 }); Object.assign(g.walk, { x: third.x, z: third.z }); settle(g, 0.1); assert.equal(footLabel(g), 'Both cranes are taken'); g.toggleHook(); assert.equal(strapsOn(beam), 4);
  yardStrap(g, 'thin end', 0); yardStrap(g, 'last joint', 2.4); r = tryLift(g); assert.ok(beam.best < BAR.pass && beam.best > BAR.gold); assert.match(r.said, /winch down.*Shorten the straps at the winch/); assert.equal(standing(g).medal, 2);
  yardStrap(g, 'winch', 2); yardStrap(g, 'last joint', 2.8); tryLift(g); assert.ok(beam.best < 1); assert.ok(!g.did('rigyard')); assert.match(g.target().label, /Get back in/); assert.match(g.brief, /try the bonus first/);
  // The bonus load gives no chalk and no advice, and the job does not wait for it.
  go(pump); assert.ok(pump.blind); yardStrap(g, 'motor', 2.4); yardStrap(g, 'tank', 2.4); r = tryLift(g); assert.match(r.said, /^It hangs \d+° \w+ (end |reel )?down\.$/);
  yardStrap(g, 'tank', 0); yardStrap(g, 'motor', 2.4); yardStrap(g, 'hose reel', 3); tryLift(g); assert.ok(pump.best < 1);
  const n = new Game(JSON.parse(JSON.stringify(g.save()))); assert.deepEqual(n.cargo.map(c => c.straps), g.cargo.map(c => c.straps));
  Object.assign(g.walk, { x: g.heli.x + 2.5, z: g.heli.z }); settle(g, 0.1); door(g); settle(g, 0.1); assert.equal(g.medals.rigyard, 3); assert.ok(!g.walk);
});
test('the rigging yard: from the base to the first load, on real feet, and nobody stands beside a load that goes up', () => {
  const g = startScenario('rigyard', { ...all, wind: 'light' }), h = g.heli; assert.match(g.target().label, /Land beside/); flyTo(g, h, () => 90, () => h.y > 85); flyTo(g, MILL, () => 90, () => far2(h, MILL) < 1.5 && Math.hypot(h.vx, h.vz) < 1, 200); flyTo(g, MILL, () => h.y - 2, () => h.grounded); settle(g, 1);
  assert.equal(g.buttonLabel, 'Get out'); g.toggleHook(); assert.ok(g.walk); assert.match(g.brief, /Walk over to the saw bench/); const c = g.cargo[0];
  walkTo(g, { x: c.x, z: c.z + 3 }); assert.equal(footLabel(g), 'Lift it'); walkTo(g, { x: c.x, z: c.z + 1.2 }, () => gapTo(c, g.walk) < 0.6); if (atPoint(g) < 0) { g.toggleHook(); assert.match(g.events.at(-1).text, /Step back/); }
  // Every load can be reached, all around, from a helicopter on the pad.
  for (const o of g.cargo) for (const x of [-1, 1]) for (const p of [shapeOf(o).points[0], shapeOf(o).points.at(-1)]) { const at = onLoad(o, { ...p, x: x * 1.7 }); for (const q of g.cargo) assert.ok(gapTo(q, at) > 0.4, `${o.kind} ${q.kind}`); assert.ok(far2(at, h) < 43, o.kind); }
});
test('the rigging yard: the crane answers to the load at hand, too few straps slip, and the jaguar waits for the lessons', () => {
  const g = atYard('yardengine'), c = load(g); assert.equal(c.kind, 'engine'); yardStrap(g, 'radiator', 2.4); const r = tryLift(g); assert.match(r.text, /slid out/); assert.equal(strapsOn(c), 0);
  const p = new Game(); p.skipTo('jaguar'); assert.ok(p.did('rigyard')); p.done = p.done.filter(id => id !== 'rigyard'); assert.ok(!isOpen(p, jobOf('jaguar')));
  const old = { ...p.save(), v: 5 }; assert.ok(isOpen(new Game(old), jobOf('jaguar')), 'an older save keeps it');
  for (const h of [0, 1]) assert.ok(Math.abs(g.field.hooks[h].x) < 1e4);
});

test('any load can be hooked up and let go by hand, and the line and the landing spot decide which ones are in reach', () => {
  const g = startScenario('byhand', { ...all, wind: 'light' }), h = g.heli, c = g.cargo[0]; settle(g, 0.5);
  assert.equal(g.buttonLabel, 'Get out'); g.toggleHook(); assert.ok(g.walk && !g.canPick); assert.match(g.brief, /take the hook/); const fuel = h.fuel;
  walkTo(g, g.hook, () => footLabel(g) === 'Take the hook'); g.toggleHook(); assert.match(g.brief, /Bring the hook/);
  walkTo(g, c, () => footLabel(g) === 'Clip the hook on'); assert.ok(gapTo(c, g.walk) > 0.3); g.toggleHook(); assert.equal(g.carry, c); settle(g, 0.2);
  assert.equal(footLabel(g), 'Unhook the line'); g.toggleHook(); assert.equal(g.carry, null); settle(g, 0.5);
  walkTo(g, g.hook, () => footLabel(g) === 'Take the hook'); g.toggleHook(); walkTo(g, c, () => footLabel(g) === 'Clip the hook on'); g.toggleHook();
  door(g); assert.match(g.events.at(-1).text, /Walk back/); walkTo(g, h, () => footLabel(g) === 'Get in'); door(g); assert.ok(!g.walk && h.fuel === fuel);
  const at = { x: c.x, z: c.z }; flyTo(g, at, () => c.y + 20, () => c.y > MILL.y + 3); assert.equal(g.carry, c); assert.equal(c.health, 100);
  // Too far away for the line, it says so.
  const f = startScenario('byhand', all); Object.assign(f.heli, { x: MILL.x - 4, y: MILL.y }); Object.assign(f.hook, { x: MILL.x - 1, y: MILL.y }); settle(f, 0.5); door(f); assert.match(f.brief, /does not reach/);
  // A load can be marked so that nobody is there to help.
  const b = startScenario('byhand', all), o = b.cargo[0]; o.byHand = true; settle(b, 0.2); assert.equal(b.marshals.length, 0);
  b.heli.grounded = false; Object.assign(b.hook, { x: o.x, y: o.y + 1.2, z: o.z }); assert.equal(b.hookable(), null); b.toggleHook(); assert.match(b.events.at(-1).text, /do it yourself/);
});
test('the pilot can get out on every pad of every map from every helicopter, but not in the air or in a lesson', () => {
  for (const map of MAP_IDS) for (const craft of Object.keys(AIRCRAFT)) for (const pad of MAPS[map].pads) {
    const g = startScenario({ valley: 'free', city: 'freeCity', arctic: 'freeArctic', jungle: 'freeJungle' }[map], all); g.openAll = true; g.craft = craft; g.heli = null; g.placeAtPad(pad.id); settle(g, 0.3);
    const what = `${map} ${pad.id} ${craft}`; assert.ok(canGetOut(g), what); assert.ok(g.canStepOut || g.buttonLabel === 'Get out', what);
    door(g); assert.ok(g.walk, what); for (let t = 0; t < 2; t += STEP) g.step({ ...centred, fwd: 1, lever: 0, heading: g.walk.look });
    assert.ok(far2(g.walk, g.heli) > 3 || map === 'valley', `${what} is stuck at ${far2(g.walk, g.heli)}`); walkTo(g, g.heli, () => footLabel(g) === 'Get in'); door(g); assert.equal(g.walk, null, what);
  }
  const air = startScenario('hover', all); air.held = false; door(air); assert.ok(!air.walk); const l = lessonFrom(JOBS.find(j => j.kind === 'lesson').id); settle(l, 0.1); door(l); assert.ok(!l.walk);
});
test('on foot, nobody falls off a roof or into the sea', () => {
  for (const [at, y] of [[HIGHRISE, HIGHRISE.y], [{ x: RIG.x, z: RIG.z }, RIG.y]]) for (const heading of [0, 1, 2.2, 3.5, 5]) {
    const g = startScenario('freeCity', all); for (const o of [g.heli, g.hook]) Object.assign(o, { x: at.x, z: at.z, y, vx: 0, vy: 0, vz: 0 }); settle(g, 2); assert.ok(g.heli.grounded, `${g.heli.y} ${y}`); door(g); assert.ok(g.walk);
    for (let t = 0; t < 14; t += STEP) g.step({ ...centred, fwd: 1, lever: 0, heading }); assert.ok(Math.abs(g.walk.y - y) < 3, `${g.walk.y} from ${y}`);
  }
});
test('the ground crew waves the helicopter in, signals the way, hooks the load up and stays out from under it', () => {
  const g = startScenario('signals', { ...all, wind: 'light' }), h = g.heli, c = g.cargo[0]; g.held = false; const seen = []; let near = 99;
  const watch = () => { const m = g.marshals[0]; if (m.sign !== seen.at(-1)) seen.push(m.sign); near = Math.min(near, gapTo(c, m)); };
  flyTo(g, c, () => MILL.y + 24, () => { watch(); return far2(g.hook, c) < 1 && Math.hypot(h.vx, h.vz) < 1; }); assert.match(crewSays(g), /Down/);
  flyTo(g, c, () => h.y - 1.5, () => { watch(); return g.hookable(); }); settle(g, 0, h.lever); g.step(pilot(g, c, h.y)); watch();
  assert.equal(g.marshals[0].sign, 'ready'); assert.match(crewSays(g), /Press Hook up/); g.toggleHook(); g.step(pilot(g, c, h.y)); watch(); assert.match(crewSays(g), /Lift/);
  for (const s of ['come', 'down', 'ready', 'lift']) assert.ok(seen.includes(s), seen.join()); assert.ok(near > 0.3, `${near}`);
  assert.equal(g.events.filter(e => /We will hook up the lumber/.test(e.text)).length, 1); assert.equal(g.run.hurt, 0);
  flyTo(g, c, () => MILL.y + 30, () => c.y > MILL.y + 8); for (let t = 0; t < 5; t += STEP) g.step(pilot(g, c, MILL.y + 35)); assert.equal(g.marshals[0].sign, 'idle');
  // Every load has someone there, but for the stone jaguar and the satellite, which nobody waits beside.
  for (const j of JOBS.filter(j => j.cargo)) { const o = startScenario(SCENARIOS.find(s => s.job === j.id).id, all); settle(o, 0.1); assert.equal(o.marshals.length > 0, !['rigging', 'yard'].includes(j.kind) && j.id !== 'satellite', j.id); for (const m of o.marshals) assert.ok(m.loads.every(l => gapTo(l, m) > 0.5) && m.y > WATER, j.id); }
});

// Each helicopter that suits a job has its own medal there.
test('helicopter medals: only a suited helicopter wins one, a replay only improves it, and it opens nothing', () => {
  const g = new Game(); g.openAll = true; const fly = (id, craft, care) => { assert.ok(g.pick(id), id); g.craft = craft; g.finishJob('', care); return g.events.at(-1).text; };
  assert.match(fly('search', 'small', 70), /First medal here for the Wren: silver/); assert.deepEqual(g.wings.search, { small: 2 });
  assert.match(fly('search', 'medium', 90), /First medal here for the Mule: gold/); assert.match(fly('search', 'small', 10), /Wren keeps its silver/);
  assert.match(fly('search', 'heavy', 90), /No medal for the Atlas.*Wren and the Mule/); assert.deepEqual(g.wings.search, { small: 2, medium: 3 }); assert.equal(g.medals.search, 3);
  assert.deepEqual([tally(g, 'small').won, tally(g, 'medium').gold, tally(g, 'heavy').won], [1, 1, 0]);
  assert.deepEqual(new Game(JSON.parse(JSON.stringify(g.save()))).wings, g.wings);
  assert.ok(JOBS.every(j => j.kind === 'lesson' || j.relay || j.onFoot ? !suited(j).length : suited(j).length)); assert.equal(g.flownJobs, 1);
});
test('helicopter medals: changing before the work starts is fine, sharing the work wins none', () => {
  const g = new Game(); g.openAll = true; g.pick('fuel'); g.craft = 'heavy'; g.placeAtPad('base');
  const air = o => { Object.assign(g.heli, { grounded: false }, o); noteCraft(g); };
  air(); assert.deepEqual(g.run.by, []); g.carry = g.cargo[0]; air(); assert.deepEqual(g.run.by, ['heavy']);
  g.carry = null; air(); assert.deepEqual(g.run.by, [], 'put back where it was'); g.cargo[0].x += 200; air(); g.craft = 'medium'; air(); assert.match(wingText(g), /Another helicopter/);
  g.finishJob(''); assert.match(g.events.at(-1).text, /another helicopter did part/); assert.deepEqual(g.wings, {}); assert.equal(g.medals.fuel, 2 + (g.options.wind !== 'off'));
  g.pick('fuel'); assert.deepEqual(g.run.by, []); g.finishJob(''); assert.ok(g.wings.fuel.medium);
  // Nothing done yet at the start of any job, so the player can still fly to a pad and change.
  for (const j of JOBS.filter(j => j.kind !== 'lesson')) { g.pick(j.id); g.craft = suited(j)[0] ?? 'small'; g.placeAtPad('base'); assert.equal(underway(g), false, j.id); }
});
test('helicopter medals: an older save keeps every medal and unlock, and only sure winners are credited', () => {
  const s = new Game().save(); delete s.wings; Object.assign(s, { done: ['survey', 'scenic', 'fuel', 'homes'], medals: { survey: 3, scenic: 2, fuel: 1, homes: 2 }, kept: { jobs: ['power'], craft: ['heavy'] } });
  const g = new Game(JSON.parse(JSON.stringify(s))); assert.deepEqual(g.medals, s.medals); assert.deepEqual([...g.done].sort(), [...s.done].sort());
  assert.deepEqual(g.wings, { homes: { tandem: 2 } }); assert.ok(g.owns('heavy') && isOpen(g, jobOf('power')));
  g.pick('scenic'); g.finishJob('', 90); assert.deepEqual(new Game(g.save()).wings, { homes: { tandem: 2 }, scenic: { small: 3 } });
});
test('test flight: the Mule wins its own medal on a job the Atlas already has gold on', () => {
  const g = startScenario('second', { ...all, wind: 'off' }); assert.deepEqual(g.wings.fuel, { heavy: 3 }); assert.equal(g.craft, 'medium');
  g.step({ ...centred, lever: 0.6 }); assert.deepEqual(g.run.by, ['medium']);
  const c = g.carry, d = g.spot; g.carry = null; Object.assign(c, { x: d.x, z: d.z, y: groundHeight(d.x, d.z), vx: 0, vy: 0, vz: 0 }); for (let t = 0; t < 2 && !g.wings.fuel.medium; t += STEP) g.step({ ...centred, lever: 0.6 });
  assert.ok(g.wings.fuel.medium >= 1 && g.wings.fuel.heavy === 3, JSON.stringify(g.wings));
});

/* ---- The lake country ---- */
test('the Narrows can be flown low all the way, with room for a rotor, and the lake has water', () => {
  for (let z = -540; z > -1150; z -= 10) { const x = riverX(z); assert.ok(groundHeight(x, z) < WATER, `river at ${z}`); for (const o of [-16, 16]) assert.ok(groundHeight(x + o, z) < 25, `${z}: ${groundHeight(x + o, z)}`); }
  assert.ok(groundHeight(21, -1380) < WATER - 5 && groundHeight(riverX(-860) + 110, -860) > 100);
  const pad = MAPS.valley.pads.find(p => p.id === 'lodge'), g = new Game(); assert.ok(pad.open(g) && !pad.fuel(g)); g.skipTo('fire'); assert.ok(pad.fuel(g));
});
test('the wires at the lake are solid, for the helicopter and for what hangs below it', () => {
  const at = (rig, off, up) => { const g = startScenario('lakewires', { ...all, wind: 'off' }), p = LAKE_LINE.at(150, off); if (rig) fit(g, rig); Object.assign(g.heli, p, { y: LAKE_LINE.y(150) + up, vx: 0, vy: 0, vz: 0 }); Object.assign(g.hook, p, { y: g.heli.y - 13, vx: 0, vy: 0, vz: 0 }); g.events = []; g.step({ ...centred, lever: 0.6 }); return g; };
  assert.equal(at(null, 0, -1).crashes, 1); assert.equal(at(null, 20, -1).crashes, 0);
  const g = at('hook', 0, 8); assert.equal(g.crashes, 0); assert.equal(g.run.wires, 1); assert.ok(g.events.some(e => /power wire/.test(e.text)));
});
test('the test flights to the second half of a job start with the first half done', () => {
  assert.match(startScenario('motor', all).target().label, /saw motor/); const n = startScenario('narrows', all); assert.equal(n.spot.name, 'the lake lodge'); assert.ok(n.cargo[0].delivered && n.carry === n.cargo[1]);
  assert.equal(startScenario('brother', all).field.n, 1); assert.match(startScenario('lakewires', all).target().label, /Power line at the lake|Look here/); const c = startScenario('campswap', all); assert.ok(c.out && c.target().label === 'Land at the camp');
});

/* ---- More jobs in the valley ---- */
const seats = g => AIRCRAFT[g.craft].seats, refill = g => { g.heli.fuel = g.spec.fuelMax; };
test('the power line: every hot joint is found, with a clear picture, by flying beside it slowly', () => {
  const g = seat('inspect', 'small'), h = g.heli, f = g.field;
  for (const L of [{ length: POWER.length, at: powerAt, y: wireY }, LAKE_LINE]) {
  const n = f.n, powerAt = L.at, wireY = L.y, { length } = L, over = () => g.did('inspect') || f.n > n; if (n) { flyTo(g, h, () => 260, () => h.y > 240); flyTo(g, powerAt(-5, -24), () => 260, () => h.z < -1200, 200); flyTo(g, powerAt(-5, -24), () => 60, () => h.y < 70, 200); g.toggleHook(); }
  let s = -5; g.sight = { ...powerAt(0, 0) };
  flyTo(g, powerAt(s, -24), () => 95, () => far2(h, powerAt(s, -24)) < 6 && Math.hypot(h.vx, h.vz) < 4, 90);
  flyTo(g, powerAt(s, -24), () => groundHeight(h.x, h.z) + 20, () => h.y < groundHeight(h.x, h.z) + 24, 60); g.toggleHook(); assert.ok(g.ir);
  // Where the line of sight through the wire meets the ground.
  const watch = at => { const o = { ...powerAt(at, 0), y: wireY(clamp(at, 0, length)) }; let k = 1; for (; k < 6; k += 0.02) if (h.y + (o.y - h.y) * k < groundHeight(h.x + (o.x - h.x) * k, h.z + (o.z - h.z) * k)) break; look(g, { x: h.x + (o.x - h.x) * k, z: h.z + (o.z - h.z) * k }, 0.1); };
  const goal = powerAt(s, -24);
  for (const way of [1, -1]) if (!over()) flyTo(g, goal, () => groundHeight(h.x, h.z) + 20, () => { s += (f.hot.some(o => !o.found && o.n === n && far2(o, powerAt(s, 0)) < 3) ? 0.4 : 6) * way * STEP; watch(s); Object.assign(goal, powerAt(s, -24)); return over() || (way < 0 ? s < 0 : s > length); }, 90, 9);
  assert.ok(over(), `line ${n}, hot ${f.hot.filter(o => o.found).length}`);
  }
  assert.ok(f.hot.every(o => o.found) && g.did('inspect') && g.medals.inspect >= 2, `medal ${g.medals.inspect}, seen ${f.line.filter(o => o.seen).length}, hot ${f.hot.filter(o => o.found).length}, ${g.result?.text}, wrong ${f.wrong}, near ${f.near}`);
});
/** Fills the bucket at a, drops it on the hottest fire from `up` meters above it. */
function douse(g, up) {
  const h = g.heli, o = g.field.fires.filter(o => o.heat > 0).sort((a, b) => b.heat - a.heat)[0]; if (!o) return;
  flyTo(g, o, () => o.y + up, () => far2(g.hook, o) < 6 && Math.hypot(h.vx, h.vz) < 5, 120, 26); g.toggleHook();
  flyTo(g, o, () => o.y + up, () => !g.open && !g.drop, 30);
}
/** Flies the camp job: water in, campers out. Without water it is a plain shuttle. */
function clearCamp(g, water, limit = 1400) {
  const h = g.heli, f = g.field, t0 = g.time, river = { x: riverX(BUS.z), z: BUS.z }, on = () => g.current?.kind === 'evacuate' && g.time - t0 < limit && !g.events.some(e => e.type === 'job-failed');
  if (g.rig !== 'bucket') { settle(g, 0.5); g.toggleHook(); }
  // Along the canyon, well above its floor.
  const along = (to, until) => { const goal = { x: h.x, z: h.z }; flyTo(g, goal, () => 80 + Math.max(0, h.x - 250) * 0.045, () => { const way = Math.sign(to - h.x), x = h.x + way * 50, z = x > 300 ? canyonZ(x) : BUS.z + (canyonZ(300) - BUS.z) * clamp((x - BUS.x) / 115, 0, 1); goal.x = h.x + way * 250; goal.z = h.z + (z - h.z) * 5; return until() || !on(); }, 200, 30); };
  flyTo(g, h, () => 60, () => h.y > 50); flyTo(g, BUS, () => 70, () => far2(h, BUS) < 60, 120, 40);
  while (on()) {
    if (water) { flyTo(g, river, () => (far2(h, river) > 40 ? 60 : 30), () => far2(g.hook, river) < 6 && Math.hypot(h.vx, h.vz) < 3, 120, 40); flyTo(g, river, () => WATER + 12.4, () => g.water >= g.spec.bucketSize * 0.98, 60); flyTo(g, river, () => 90, () => h.y > 60); }
    along(CAMP.x - 60, () => h.x > CAMP.x - 200); if (!on()) break;
    if (water) douse(g, 50); if (!on()) break;
    flyTo(g, CAMP, () => CAMP.y + 50, () => near(g, CAMP), 120, 20); flyTo(g, CAMP, () => CAMP.y - 5, () => h.grounded || !on(), 60); settle(g, seats(g) + 1); refill(g);
    if (!on()) break; flyTo(g, CAMP, () => CAMP.y + 80, () => h.y > CAMP.y + 60, 90); along(BUS.x, () => h.x < BUS.x + 70);
    flyTo(g, BUS, () => 25, () => near(g, BUS), 120, 48); flyTo(g, BUS, () => -2, () => h.grounded || !on(), 60);
    for (let t = 0; t < 12 && on() && f.aboard; t += 1) settle(g, 1); refill(g); if (!on()) break; flyTo(g, BUS, () => 60, () => h.y > 40, 60);
  }
  return f;
}
test('the camp fire: water in, campers out, and the Mule has everyone on the bus in time', () => {
  const g = seat('evacuate', 'medium'), f = clearCamp(g, true);
  assert.ok(g.did('evacuate') && g.medals.evacuate >= 2, `medal ${g.medals.evacuate}, gap ${f.gap}, ${f.safe} safe, ${g.time} s`);
});
test('the camp fire: without a drop of water it comes much closer', () => {
  const g = seat('evacuate', 'medium'), f = clearCamp(g, false);
  assert.ok(!g.did('evacuate') && g.events.some(e => e.type === 'job-failed'));
});
test('the mountain fire: a tank on the ridge, then short trips with the bucket', () => {
  const g = seat('firetank', 'medium'), h = g.heli, f = g.field, c = g.cargo[0];
  flyTo(g, c, () => c.y + 25, () => far2(g.hook, c) < 1.5); flyTo(g, c, () => c.y + 16.5, () => g.hookable(), 40); g.toggleHook(); assert.equal(g.carry, c);
  flyTo(g, c, () => 60, () => h.y > 50); // The wind pushes the wide tank out to one side, so steer the tank and not the helicopter.
  const spot = { ...TANK_SPOT }, lead = () => { const near = far2(h, TANK_SPOT) < 20; spot.x = TANK_SPOT.x + (near ? h.x - c.x : 0); spot.z = TANK_SPOT.z + (near ? h.z - c.z : 0); return far2(c, TANK_SPOT); };
  flyTo(g, spot, () => 165, () => lead() < 2.5 && Math.hypot(h.vx, h.vz) < 1.5, 150, 30);
  flyTo(g, spot, () => groundHeight(TANK_SPOT.x, TANK_SPOT.z) + 12, () => lead() < 4 && c.onGround, 60); g.toggleHook(); for (let t = 0; t < 1; t += STEP) g.step(pilot(g, h, h.y + 5)); assert.ok(c.delivered, "tank stands" + far2(c, TANK_SPOT));
  flyTo(g, RIDGE, () => RIDGE.y + 25, () => near(g, RIDGE)); flyTo(g, RIDGE, () => RIDGE.y - 5, () => h.grounded); settle(g, 1); assert.match(g.buttonLabel, /bucket/); g.toggleHook(); assert.equal(g.rig, 'bucket');
  flyTo(g, RIDGE, () => RIDGE.y + 30, () => h.y > RIDGE.y + 25); let trips = 0;
  while (!g.did('firetank') && trips < 25) { trips++; h.fuel = 180;
    const t0 = g.time, dip = { x: c.x, z: c.z }, lead = () => { const near = far2(h, c) < 12; dip.x = c.x + (near ? h.x - g.hook.x : 0); dip.z = c.z + (near ? h.z - g.hook.z : 0); return far2(g.hook, c); };
    flyTo(g, dip, () => c.y + 28, () => lead() < 2.2 && Math.hypot(h.vx, h.vz) < 1.6, 120, 30); const t1 = g.time; flyTo(g, dip, () => c.y + 14.3, () => { lead(); return g.water >= g.spec.bucketSize || /Lift out/.test(g.brief); }, 120);
    const t2 = g.time; flyTo(g, c, () => c.y + 40, () => h.y > c.y + 32); douse(g, 50); }
  assert.ok(g.did('firetank') && g.medals.firetank >= 2, `medal ${g.medals.firetank}, left ${f.left}, fire ${f.fires.map(o => o.heat | 0)}`);
});
test('seeding: three loads in straight lines cover the hillside', () => {
    const g = seat('seeding', 'medium'), h = g.heli, f = g.field, c = g.cargo[0], cells = f.cells, rows = [];
    // Lines across the slope, 15 m apart.
    for (let k = -300; k < 460; k += 15) { const on = cells.filter(o => Math.abs(o.z - (o.x - 215) * 0.9 + 275 + k + 0) < 11).sort((a, b) => a.x - b.x); if (on.length) rows.push([on[0], on.at(-1)]); }
    flyTo(g, h, () => 60, () => h.y > 50); const hold = secs => { for (let t = 0; t < secs; t += STEP) g.step(pilot(g, SEEDS, SEEDS_Y() + 15)); };
    const SEEDS_Y = () => groundHeight(SEEDS.x, SEEDS.z);
    flyTo(g, c, () => 28, () => far2(g.hook, c) < 1.5, 120, 40); flyTo(g, c, () => c.y + 16.6, () => g.hookable(), 40); g.toggleHook(); hold(5);
    const go = (o, up, speed, until) => flyTo(g, o, () => Math.max(groundHeight(h.x, h.z), groundHeight(h.x + h.vx * 2, h.z + h.vz * 2)) + up, () => until() || !g.current || g.current.id !== 'seeding', 90, speed);
    const load = () => { go(SEEDS, 45, 30, () => far2(c, SEEDS) < 2 && Math.hypot(h.vx, h.vz) < 1.5); go(SEEDS, 14, 3, () => c.onGround); hold(5); go(SEEDS, 45, 10, () => h.y > 35); };
    let way = 0;
    // Opens the spreader only where most of the ring lies on bare ash.
    const sowing = () => { const r = f.at.r, bare = cells.filter(o => o.got < 0.65 && far2(o, f.at) < r).length * 144 > Math.PI * r * r * (way > rows.length ? 0.12 : 0.3); if (f.mix > 0 && bare !== f.open) g.toggleHook(); };
    for (const row of [...rows, ...rows]) for (let part = 0; part < 4 && !g.did('seeding'); part++) {
      if (f.mix < 5) load(); if (g.did('seeding')) break;
      const [a, b] = way++ % 2 ? [row[1], row[0]] : row, n = far2(a, b), ux = n ? (b.x - a.x) / n : 0.74, uz = n ? (b.z - a.z) / n : 0.67;
      go({ x: a.x - ux * 45, z: a.z - uz * 45 }, 38, 22, () => far2(h, { x: a.x - ux * 45, z: a.z - uz * 45 }) < 12);
      go({ x: b.x + ux * 130, z: b.z + uz * 130 }, 34, 13, () => { sowing(); return (c.x - b.x) * ux + (c.z - b.z) * uz > 15 || f.mix <= 0; });
      if (f.open) g.toggleHook(); refill(g); if (f.mix > 0) break;
    }
  const got = f.cells.filter(o => o.got >= 0.6).length / f.cells.length;
  assert.ok(g.medals.seeding >= 2, `medal ${g.medals.seeding}, ${got}, ${f.wasted} kg wasted`);
});
test('seeding: heaps and wind waste seed, and only burnt ground counts', () => {
  const sow = (pace, up, wind = 'off') => { const g = startScenario('seedline', { ...all, wind }), f = g.field, c = g.cargo[0]; for (let t = 0; t < 8; t += STEP) { c.x = 224 + 0.74 * (t * pace); c.z = -262 + 0.67 * (t * pace); c.y = groundHeight(c.x, c.z) + up; if (!f.open && f.mix > 0) f.open = true; FIELD.seeding.step(g, f, STEP); } return f.wasted / (320 - f.mix); };
  assert.ok(sow(12, 18) < 0.5 && sow(3, 18) > sow(12, 18) + 0.2, `${sow(12, 18)}, ${sow(3, 18)}`);
  const g = startScenario('seedline', all), f = g.field; f.open = true; Object.assign(g.cargo[0], { x: 60, z: 0, y: 40 }); FIELD.seeding.step(g, f, 1); assert.ok(f.wasted > 11 && !f.over && f.cells.every(o => !o.got));
});

/* ---- Two kinds of work in one job ---- */
test('the bends: low over the sea and between the buildings earns gold, high above them ends badly', () => {
  const run = low => {
    const g = seat('bends', 'small'), h = g.heli, f = () => g.field, end = ROOFS[2]; g.placeAtPad('rig'); const r = g.heli; settle(g, 4); assert.equal(f().phase, 'home');
    flyTo(g, r, () => RIG.y + 8, () => r.y > RIG.y + 5); const street = streetZ(7), at = (x, z) => ({ x, z }), on = () => !g.events.some(e => e.type === 'job-failed');
    if (low) { for (const [p, y, v] of [[at(700, street), 17, 40], [at(215, street), 17, 40], [at(end.x + 30, street), 22, 16]]) flyTo(g, p, () => Math.max(y, r.x > 790 ? RIG.y + 4 : 0), () => far2(r, p) < 25, 200, v); }
    else flyTo(g, end, () => 130, () => far2(r, end) < 60 || !on(), 200, 30);
    if (!on()) return 0; flyTo(g, end, () => end.y + 9, () => near(g, end) || !on(), 90); if (!on()) return 0; flyTo(g, end, () => end.y - 3, () => r.grounded || !on(), 40); for (let t = 0; t < 5 && !g.did('bends') && on(); t += STEP) settle(g, STEP); return g.medals.bends ?? 0;
  };
  const low = run(true), high = run(false); assert.ok(low >= 2 && high < 2, `${low}, ${high}`);
});
test('snow above both gullies has to come down before anyone goes below; then the winch brings the skier home', () => {
  const g = seat('gullies', 'medium'), h = g.heli, f = g.field; settle(g, 0.5); g.toggleHook(); assert.equal(g.rig, 'hoist'); flyTo(g, h, () => 90, () => h.y > 70);
  const up = extra => () => Math.max(groundHeight(h.x, h.z), groundHeight(h.x + h.vx * 3, h.z + h.vz * 3)) + extra;
  flyTo(g, { x: RIB.x, z: -230 }, () => 255, () => far2(h, { x: RIB.x, z: -230 }) < 40 && h.y > 245, 200, 38);
  for (const s of f.slabs.filter(s => !s.skip)) { flyTo(g, s, () => s.y + 45, () => g.buttonReady && g.buttonLabel === 'Drop charge', 200, 24); g.toggleHook(); flyTo(g, { x: s.x, z: s.z + 170 }, () => s.y + 55, () => s.gone, 30, 38); }
  flyTo(g, { x: RIB.x, z: RIB.z + 90 }, up(90), () => f.phase === 'lift', 60); const s = f.skier;
  flyTo(g, s, () => s.y + 32, () => far2(h, s) < 3, 90); g.toggleHook(); flyTo(g, s, () => s.y + 14 + (far2(g.hook, s) > 3 ? 5 : -1), () => f.phase === 'home', 120);
  if (g.winchDir >= 0) { g.toggleHook(); if (g.winchDir > 0) g.toggleHook(); }
  flyTo(g, s, () => s.y + 50, () => h.y > s.y + 35); flyTo(g, VILLAGE, () => Math.max(85, up(40)()), () => over(g, VILLAGE, 3), 200, 18); landAt(g, VILLAGE); settle(g, 1);
  assert.ok(g.did('gullies') && g.medals.gullies >= 1, `medal ${g.medals.gullies}, ${f.left}, ${g.run.missed} missed`);
  // Hanging about below loaded snow shakes it loose.
  const b = startScenario('gulliesdown', { ...all, wind: 'off' }), k = b.field; k.phase = 'clear'; for (const s of k.slabs) if (!s.skip) Object.assign(s, { gone: false, t: 0 });
  for (let t = 0; t < 12; t += STEP) FIELD.gullies.step(b, k, STEP); assert.ok(k.slabs.filter(s => s.gone && !s.skip).length === 1 && k.left < 75, `${k.left}`);
});
test('the satellite: the Wren rests on the ice for the straps, the Atlas lifts it from high above', () => {
  const g = seat('satellite', 'small'), f = () => g.field, c = g.cargo[0]; settle(g, 4); assert.equal(f().phase, 'fly'); let h = g.heli; const s = { x: f().site.x + 10, z: f().site.z + 3 };
  flyTo(g, h, () => 55, () => h.y > 45); flyTo(g, s, () => 40, () => far2(h, s) < 2 && Math.hypot(h.vx, h.vz) < 1, 250, 40); assert.ok(f().found); flyTo(g, s, () => h.y - 1.6, () => h.grounded, 90); let lever = h.lever;
  for (let t = 0; t < 40 && f().phase === 'fly'; t += STEP) { const off = (f().load - 280) / massOf(h); lever = clamp(lever + Math.sign(off) * 0.06 * Math.min(1, Math.abs(off) * 8) * STEP, 0, 1); g.step({ ...pilot(g, s, h.y), lever }); }
  assert.equal(f().phase, 'back', `load ${f().load}, crack ${f().crack}`); flyTo(g, s, () => 40, () => h.y > 30); landAt(g, STATION); settle(g, 1); assert.equal(f().phase, 'lift');
  assert.ok(g.switchTo('heavy')); h = g.heli; flyTo(g, h, () => 60, () => h.y > 50); const spot = { x: c.x, z: c.z }, aim = o => { const n = far2(h, o) < 20; spot.x = o.x + (n ? h.x - g.hook.x : 0); spot.z = o.z + (n ? h.z - g.hook.z : 0); return far2(g.hook, o); };
  flyTo(g, spot, () => 50, () => aim(c) < 1.5 && Math.hypot(h.vx, h.vz) < 1, 200, 30); flyTo(g, spot, () => c.y + 35.3, () => { aim(c); return !!g.hookable(); }, 60); g.toggleHook(); assert.equal(g.carry, c);
  flyTo(g, h, () => 62, () => h.y > 58, 90); const drop = STATION_DROP; flyTo(g, spot, () => 60, () => aim(drop) < 2 && Math.hypot(h.vx, h.vz) < 1, 200, 24); flyTo(g, spot, () => h.y - 1.2, () => { aim(drop); return c.onGround; }, 120); g.toggleHook(); flyTo(g, h, () => h.y + 3, () => g.did('satellite'), 5);
  assert.ok(g.medals.satellite >= 2, `medal ${g.medals.satellite}, ${g.result?.text}`); assert.equal(suited(jobOf('satellite')).length, 0);
  // Low over the ice, the Atlas breaks it.
  const b = startScenario('satlift', { ...all, wind: 'off' }), k = b.field; Object.assign(b.heli, { x: k.site.x, z: k.site.z, y: k.site.y + 10 }); b.heli.agl = 10; for (let t = 0; t < 3; t += STEP) FIELD.satellite.step(b, k, STEP); assert.ok(k.press && k.crack > 10);
});

// Jason's test plan and notes use these numbers. Add new ones at the end of a line, and never change one.
const FIXED = {
  1: 'survey scenic rescue search lumber fuel fire frost harvest inspect canyon transport peaks evacuate saw lineman logging power firetank wildfire hotspots seeding student circuit rigyard stranded watch flatbed loading treetop goats',
  2: 'courier news chase rooftop shuttle ship overboard pump bends recover capsized liferaft saltspray roughsea',
  3: 'herd ice icebase heliski beacon blast gullies towers haulrope satellite refuge',
  4: 'scan tapir canopy jaguar medicine relief bridge flood homes doctor',
  5: 'liftoff spots takeoff level landing quick tactical calm ring glide drillHover drillStop drillMirror drillLift',
  9: 'lcVertical lcTurns lcTaxi lcAirTaxi lcPattern lcTakeoff lcMaxPerf lcApproach lcSteep lcGoAround lcConfined lcPinnacle lcRunning lcQuickStop lcSteepTurns lcAround lcSTurns lcAuto lcAutoTurn lcHoverFail lcVortex',
  6: 'byhand signals hover slingview fin vrs lee lowfuel worn whiteout downpour engine longbeam floodlight nightload floatland floatslide',
  7: 'free freeCity freeArctic freeJungle calls',
  8: 'bear handprints needle prospector whale rowboat bees stack owl mammoth cairn sledge idol face mailplane tabletop tinbox sunhill deerwall splitrock skyring cranetip icecave dryroom',
};
test('every file that draws imports the building blocks it uses', () => {
  // Tests never draw, so a missing import would only show as a map that does not load.
  const read = f => readFileSync(new URL(`../src/${f}`, import.meta.url), 'utf8'), blocks = [...read('parts.js').matchAll(/^export (?:const|function|class) (\w+)/gm)].map(m => m[1]);
  for (const f of readdirSync(new URL('../src', import.meta.url)).filter(f => /js$/.test(f) && f !== 'parts.js')) {
    const text = read(f); if (!text.includes("'./parts.js'")) continue;
    for (const b of blocks) if (new RegExp(`(?<![.\\w])${b}\\(`).test(text)) assert.match(text, new RegExp(`(import \\{[^}]*\\b${b}\\b[^}]*\\} from|(const|let|function|class) [^;]*\\b${b}\\b)`), `${f} uses ${b}`);
  }
});
test('every mission and test flight has a number, and numbers never change', () => {
  const fixed = Object.entries(FIXED).flatMap(([map, ids]) => ids.split(' ').map((id, i) => [Number(map) * 100 + i + 1, id]));
  assert.deepEqual(NUMBERED.map(m => [m.n, m.id]), fixed);
  for (const j of JOBS) assert.ok(numberOf(j.id) && checkOf(j.id), j.id);
  for (const s of SCENARIOS) assert.match(codeOf(s), /^[1-5]\d\d[a-z]$|^51[1-4]$|^[6789]\d\d$/, s.id);
  assert.equal(new Set(SCENARIOS.map(codeOf)).size, SCENARIOS.length);
  // A sample of the letters: a flight put in the middle of a list would shift them.
  assert.deepEqual(['place1', 'pad', 'roofdrop', 'ledgeHome', 'lawn'].map(codeOf), ['105f', '106e', '204b', '311d', '103g']);
});
test('the codex explains every mission once, with sources', () => {
  const known = CODEX.flatMap(e => e.jobs);
  assert.equal(new Set(known).size, known.length, 'a mission in two entries');
  for (const id of known) assert.ok(jobOf(id), id);
  for (const j of JOBS) if (j.kind !== 'lesson') assert.ok(entryOf(j.id), `${j.id} has no entry`);
  assert.equal(new Set(CODEX.map(e => e.id)).size, CODEX.length);
  for (const c of Object.keys(CHAPTERS)) assert.ok(CODEX.some(e => e.chapter === c), c);
  for (const e of CODEX) {
    assert.ok(CHAPTERS[e.chapter] && e.title && e.short && e.real.length && e.story && e.game, e.id);
    assert.ok(e.links.length && e.links.every(([name, url]) => name && URL.canParse(url)), e.id);
  }
});
test('the developer tools set medals, and lock again what they take away', () => {
  const g = new Game(); setMedal(g, 'survey', 2);
  assert.ok(isOpen(g, jobOf('scenic')) && g.medals.survey === 2);
  setWing(g, 'survey', 'small', 3); assert.equal(g.medals.survey, 3);
  const n = new Game(JSON.parse(JSON.stringify(g.save()))); assert.ok(n.did('survey') && n.wings.survey.small === 3);
  setMedal(n, 'survey', 0); assert.ok(!isOpen(n, jobOf('scenic')) && !n.did('survey') && !('survey' in n.medals) && !n.wings.survey);
});
test('the real game can be opened at every mission, which is open, not yet flown, and survives saving', () => {
  for (const j of JOBS) {
    const g = gameAt(j.id); assert.equal(g.current?.id, j.id); assert.ok(!g.did(j.id) && !g.openAll && isOpen(g, j), j.id);
    if (j.kind === 'lesson') continue;
    assert.ok(g.owns(g.craft), j.id); assert.equal(new Game(JSON.parse(JSON.stringify(g.save()))).current.id, j.id);
  }
  assert.deepEqual([gameAt('lumber').craft, gameAt('towers').craft, gameAt('homes').craft, gameAt('satellite').craft], ['small', 'heavy', 'tandem', 'small']);
  const old = new Game(); setMedal(old, 'survey', 3); assert.equal(gameAt('scenic', old).medals.survey, 3, 'medals already won stay');
});
test('any test flight can be finished on the spot with the medal asked for', () => {
  for (const s of SCENARIOS.filter(s => s.job !== 'end' && !s.wings)) {
    const g = startScenario(s.id, all), id = g.current.id; assert.ok(finishNow(g, 2), s.id);
    assert.equal(g.medals[id], 2, s.id); assert.ok(g.canPick && g.did(id), s.id); g.step({ ...centred, lever: g.heli.lever });
  }
});
test('jumping to the target leaves a calm hover near it, with the load still on the hook', () => {
  for (const s of SCENARIOS) {
    const g = startScenario(s.id, { ...all, wind: 'light' }), t = !g.inLesson && (g.target() ?? findTarget(g, quarry(g))), had = g.carry;
    assert.equal(jump(g), !!t, s.id); if (!t) continue;
    const h = g.heli, y = h.y, off = Math.hypot(h.x - t.x, h.z - t.z); if (h.salt) { assert.ok(Math.hypot(h.vx, h.vz) > 15 && off < 320, `${s.id} is too weak to hover, so it arrives with speed`); continue; } assert.ok(off < 45 && g.held, `${s.id} ${off}`);
    for (let i = 0; i < 2; i += STEP) g.step({ ...centred, lever: h.lever });
    assert.ok(!g.crashed && g.carry === had && Math.abs(h.y - y) < 9, `${s.id} moved ${h.y - y} m`);
  }
  const g = startScenario('place1', all); g.heli.fuel = 5; g.heli.health = 40; service(g); assert.deepEqual([g.heli.fuel, g.heli.health], [g.spec.fuelMax, 100]);
});
test('test results lead to the next untested mission and read well as text', () => {
  const r = { 101: { ok: true, note: '', v: '0.41', code: '101a', craft: 'small' }, 102: { ok: false, note: 'Too\n bumpy ', v: '0.41', code: '102b', craft: 'medium' }, 103: { ok: null, note: 'Later', v: '0.41', code: '103', craft: 'small' } };
  assert.equal(nextUntested(r, 'survey').job, 'rescue'); assert.equal(nextUntested(r, 'glide').id, 'drillHover'); assert.equal(nextUntested(r, 'drillLift').id, 'lcVertical'); assert.equal(nextUntested(r, 'lcVortex').id, 'bear'); assert.equal(nextUntested(r, 'dryroom').job, 'rescue'); assert.equal(codeOf(nextFlight('lumber', 'lumber') ?? 'job1'), '105a'); assert.equal(codeOf(nextFlight('job1', 'lumber')), '105b');
  assert.equal(report(r, '0.41'), 'Helicopter Transport test results, v0.41, 3 of 125 missions and finds\n101 Get the sawmill running: Works. (101a, Wren, v0.41)\n102 Fly a scenic tour: Needs work. (102b, Mule, v0.41) Too bumpy\n103 Rescue the injured hiker: Has a note. (103, Wren, v0.41) Later');
});

// Things to find, and the helicopters' own light.
const calmAir = { ...all, wind: 'light' };
/** Hovers at a spot with the view on a point for a while, or until something is found. */
function shine(g, at, aim, secs = 6) { const n = g.finds.length; g.held = false; Object.assign(g.heli, at, { vx: 0, vy: 0, vz: 0, grounded: false }); for (let t = 0; t < secs && g.finds.length === n; t += STEP) { g.sight = { ...aim }; g.step(pilot(g, at, at.y)); assert.equal(g.crashed, 0, `crashed at ${JSON.stringify(at)}: ${g.events.at(-1)?.text}`); } return g.finds.length > n; }
const SEEN_FROM = { bear: [30, 40, 30], handprints: [0, 10, -45], whale: [10, 8, 60], rowboat: [30, 30, 30], owl: [60, 35, 60], mammoth: [30, 20, 40], idol: [2, 40, 2], face: [28, 12, 4], deerwall: [0, 10, 45] };
test('the hidden things are spread over the maps, with lookouts, and a hint and a story each', () => {
  for (const map of MAP_IDS) { const all = findsOn(map); assert.ok(all.length >= 4 && all.some(f => f.how === 'land') && all.some(f => f.how !== 'light'), map); }
  for (const f of FINDS) assert.ok(f.clue && f.story && (f.how !== 'light' || f.size) && numberOf(f.id) > 800, f.id);
});
test('hidden things that need a light: found in the dark from a hover, not by day, not with the light off', () => {
  for (const f of FINDS.filter(f => f.how === 'light')) {
    const go = change => { const g = startScenario(f.id, calmAir); change?.(g); const p = siteOf(g, f), [x, y, z] = SEEN_FROM[f.id]; return [shine(g, { x: p.x + x, y: p.y + y, z: p.z + z }, p), g]; };
    const [yes, g] = go(); assert.ok(yes && isFound(g, f.id), f.id); assert.ok(g.events.some(e => e.result?.find === f.id));
    assert.ok(!go(g => { g.options.night = false; })[0], `${f.id} by day`); assert.ok(!go(g => { g.light = false; })[0], `${f.id} without a light`);
    assert.ok(new Game(JSON.parse(JSON.stringify(g.save()))).finds.includes(f.id));
  }
});
test('hidden things on top of something: the Wren lands on each, lifts off again, and can show the way to the rest', () => {
  for (const f of FINDS.filter(f => f.how === 'land' && !f.nook)) {
    const g = startScenario(f.id, calmAir), h = g.heli, p = siteOf(g, f); g.held = false; const other = findsOn(f.map).find(o => o !== f); assert.ok(!canShow(g, other), 'nothing is shown before');
    flyTo(g, p, () => p.y + 45, () => far2(h, p) < 1.2 && Math.hypot(h.vx, h.vz) < 0.8); flyTo(g, p, () => h.y - 1.5, () => h.grounded); settle(g, 1.5);
    assert.ok(isFound(g, f.id), f.id); assert.ok(canShow(g, other)); g.seek = other.id; assert.equal(g.target().label, other.name);
    flyTo(g, p, () => p.y + 12, () => h.y > p.y + 9);
  }
});
test('hidden things on foot: land close by, get out and walk', () => {
  const LAND = { prospector: { x: 221, z: -538 }, bees: { x: -439, z: -39 }, sledge: { x: -606, z: -391 }, mailplane: { x: 560, z: -10 }, tinbox: { x: 206, z: 74 }, splitrock: { x: SPLIT.x, z: SPLIT.z + 2 } };
  for (const f of FINDS.filter(f => f.how === 'foot')) {
    const g = startScenario(f.id, calmAir), h = g.heli, to = LAND[f.id], p = siteOf(g, f), floor = floorAt(g, to.x, to.z, 999); g.held = false;
    flyTo(g, to, () => floor + 40, () => far2(h, to) < 1 && Math.hypot(h.vx, h.vz) < 0.7); flyTo(g, to, () => h.y - 2, () => h.grounded); settle(g, 1);
    assert.ok(!isFound(g, f.id)); assert.match(findBrief(g), /Get out/); door(g); assert.ok(g.walk, f.id);
    walkTo(g, p, () => isFound(g, f.id)); settle(g, 1); assert.ok(isFound(g, f.id), f.id);
  }
});
test('the owl flies off when a helicopter comes close, sooner from a loud one, and comes back', () => {
  const f = findOf('owl'), near = (craft, d) => { const g = startScenario('owl', calmAir); g.craft = craft; const kept = g.heli; g.heli = Object.assign(newHeli(kept.x, kept.y, kept.z, 0, craft), { grounded: false, lever: 0.5, blade: 0.5 }); const p = siteOf(g, f); return [shine(g, { x: p.x + d, y: p.y + 20, z: p.z }, p, 5), g]; };
  assert.ok(!near('small', 50)[0] && near('small', 85)[0] && !near('medium', 85)[0] && near('medium', 110)[0]);
  const [, g] = near('small', 50); assert.ok(g.events.some(e => /flew off/.test(e.text))); const p = siteOf(g, f); assert.ok(shine(g, { x: p.x + 100, y: p.y + 30, z: p.z }, p, 20));
});
test('leaves hide the jade heron from everywhere but right above', () => {
  const g = startScenario('idol', calmAir), p = siteOf(g, findOf('idol')); assert.ok(!shine(g, { x: p.x + 40, y: p.y + 45, z: p.z }, p, 5)); assert.match(findBrief(g), /right above/);
});
test('the light: narrow and far in the Wren, wide and short in the Mule, on a switch at night, and it follows a load', () => {
  const beam = (craft, d) => { const g = startScenario('longbeam', all); g.craft = craft; g.sight = { x: g.heli.x + d, z: g.heli.z, y: g.heli.y }; return lamp(g); };
  assert.ok(beam('small', 100).r < 0.45 * beam('medium', 100).r); assert.ok(beam('small', 300).power > 0.3 && beam('medium', 300).power === 0);
  T.lampDiffer = 0; assert.equal(beam('small', 100).r, beam('medium', 100).r); T.lampDiffer = DEFAULTS.flight.lampDiffer;
  const g = startScenario('longbeam', all); assert.ok(darkness(g) === 1 && g.aiming); toggleLight(g); assert.ok(!g.light && !g.aiming); g.options.night = false; assert.ok(!canLight(g)); toggleLight(g); assert.match(g.events.at(-1).text, /daylight/);
  const n = startScenario('nightload', all); n.sight = { x: 0, z: 0 }; const l = lamp(n); assert.ok(far2(l, n.carry) < 0.1 && !n.aiming, 'the light is on the load');
  assert.equal(darkness(startScenario('job2', { ...all, night: true })), 0, 'other test flights keep their daylight'); const j = startScenario('search', all); assert.ok(!canLight(j)); j.sight = { x: j.heli.x + 30, z: j.heli.z, y: 0 }; toggleLight(j); assert.ok(j.lampLock, 'on a search the switch locks the light'); j.sight = { x: j.heli.x - 30, z: j.heli.z, y: 0 }; assert.ok(Math.abs(lamp(j).x - j.heli.x - 30) < 1e-6, 'where it stays'); j.heli.yaw += Math.PI; assert.ok(Math.abs(lamp(j).x - j.heli.x + 30) < 1e-6, 'and it turns with the helicopter'); toggleLight(j); assert.ok(!j.lampLock);
});

// Floats and the coast guard.
const waterRun = (set, control, secs = 25, id = 'floatland') => { const g = startScenario(id, calmAir), h = g.heli; g.held = false; set(g, h); g.top = 0; for (let t = 0; t < secs && !g.crashed; t += STEP) { g.step(control(h, t)); g.top = Math.max(g.top, g.tuck); } return g; };
const sliding = (v, pitch) => (g, h) => { Object.assign(h, { x: 500, y: WATER + 0.1, vx: -v, vy: -0.5, pitch }); h.lever = h.blade = 0.5; };
const letGo = () => ({ ...centred, lever: 0 }), eased = h => ({ ...centred, lever: Math.hypot(h.vx, h.vz) > 2.5 ? 0.5 : 0, fwd: h.pitch > 0.05 ? -0.12 : 0 });
/** Taxis over the water to a point and stops beside it. */
function taxi(g, p, until, lever = 0.38, limit = 120) {
  const h = g.heli;
  for (let t = 0; t < limit; t += STEP) {
    const d = far2(h, p), near = d < 4.2, want = Math.atan2(h.x - p.x, h.z - p.z), off = Math.atan2(Math.sin(want - h.yaw), Math.cos(want - h.yaw)), s = Math.sin(h.yaw), c = Math.cos(h.yaw), ahead = -h.vx * s - h.vz * c, side = h.vx * c - h.vz * s;
    g.step({ fwd: near || Math.abs(off) > 0.6 ? clamp1(-ahead * 0.4, 0.4) : Math.max(-0.4, Math.min(0.6, (Math.min(2, d * 0.2) - ahead) * 0.5)), right: clamp1(-side * 0.4, 0.4), yaw: near ? 0 : clamp1(-off * 1.2 + h.yawV * 0.5, 0.7), lever: near ? 0.2 : lever });
    assert.equal(g.crashed, 0, g.events.at(-1)?.text); if (until()) return;
  }
  assert.fail(`taxi ended ${far2(h, p)} m away: ${g.brief}`);
}
const clamp1 = (v, a) => Math.max(-a, Math.min(a, v));
const splash = (g, p) => {
  const h = g.heli; flyTo(g, p, () => WATER + 8, () => far2(h, p) < 4 && Math.hypot(h.vx, h.vz) < 1); flyTo(g, p, () => h.y - 1.4, () => h.afloat);
  for (let l = h.lever; l > 0.35; l -= 0.3 * STEP) g.step({ ...pilot(g, h, 0, 1), lever: l });
};
const flyHome = g => { const h = g.heli, up = { x: h.x, z: h.z }; flyTo(g, up, () => 30, () => h.y > 15); g.face = undefined; flyTo(g, HELIPORT, () => 30, () => far2(h, HELIPORT) < 2.5 && Math.hypot(h.vx, h.vz) < 1, 200, 32); flyTo(g, HELIPORT, () => HELIPORT.y - 5, () => h.grounded); settle(g, 4); };
const closest = g => g.field.groups.filter(o => o.n).sort((a, b) => far2(a, g.heli) - far2(b, g.heli))[0];

test('floats: the Mule can wear them from the Hangar, a sea job lends them, and nothing else floats', () => {
  const g = new Game(); g.openAll = true; assert.ok(g.travel('city')); settle(g, 0.5); assert.ok(g.craft === 'small' && !fitFloats(g)); assert.ok(g.switchTo('medium'));
  const lifts = g.canLift(); assert.ok(fitFloats(g) && g.heli.floats); assert.ok(g.canLift() < lifts - 50, 'they are heavy'); assert.ok(new Game(JSON.parse(JSON.stringify(g.save()))).heli.floats);
  assert.ok(fitFloats(g) && !g.heli.floats);
  g.pick('capsized'); assert.ok(g.floats && g.lent); g.pick('news'); assert.ok(!g.floats, 'they come off after the job');
  const dry = waterRun((g, h) => { g.floats = h.floats = false; h.y = WATER + 2; }, letGo, 5); assert.ok(dry.crashes === 1, 'skids alone do not float');
});
test('floats: a gentle landing holds, idling and taxiing are safe, and full stick with power digs them in', () => {
  const soft = waterRun((g, h) => { h.y = WATER + 0.4; h.vy = -0.3; h.lever = h.blade = 0.4; }, letGo, 10); assert.ok(soft.heli.afloat && soft.heli.health === 100 && Math.abs(soft.heli.y - WATER) < 0.3); assert.ok(!canGetOut(soft));
  const slow = waterRun((g, h) => { h.y = WATER; h.lever = h.blade = 0.3; }, () => ({ ...centred, fwd: 0.3, lever: 0.4 }), 12); assert.ok(!slow.crashed && Math.hypot(slow.heli.vx, slow.heli.vz) > 0.8 && slow.top < 0.3);
  assert.equal(waterRun((g, h) => { h.y = WATER; h.lever = h.blade = 0.3; }, () => ({ ...centred, fwd: 1, lever: 0.5 }), 14).crashes, 1);
});
test('floats: landing with speed works with the nose up and the power on, and tips over when the lever drops', () => {
  for (const v of [10, 14]) {
    const good = waterRun(sliding(v, 0.08), eased); assert.ok(!good.crashes && good.heli.afloat && Math.hypot(good.heli.vx, good.heli.vz) < 1, `${v} m/s`);
    const bad = waterRun(sliding(v, 0), letGo); assert.equal(bad.crashes, 1); assert.ok(bad.events.some(e => /dug in at speed/.test(e.text)));
  }
  assert.ok(!waterRun(sliding(2, 0), letGo).crashes, 'at walking pace nothing digs in');
});
test('floats: a big swell from the side rolls the helicopter over, and from ahead it only rocks', () => {
  const lie = (high, off) => waterRun((g, h) => { g.sea = { high, from: -1.57 }; Object.assign(h, { x: 600, y: WATER, vy: 0, yaw: -1.57 + off * Math.PI / 180 }); h.lever = h.blade = 0.2; }, letGo, 40);
  assert.ok(!lie(1.3, 0).crashes && !lie(1.3, 40).crashes); const side = lie(1.3, 90); assert.equal(side.crashes, 1); assert.ok(side.events.some(e => /wave from the side/.test(e.text))); assert.ok(!lie(0.5, 90).crashes);
  const g = startScenario('raftswell', calmAir); assert.ok(offSwell(g) >= 0); g.heli.yaw = swellOf(g).from; assert.ok(offSwell(g) < 1);
  let top = -9; for (let i = 0; i < 200; i++) { g.time += 0.1; top = Math.max(top, surfaceAt(g, 700, 300).y); assert.equal(surfaceAt(g, 214, 250).y, WATER, 'the harbor is calm'); } assert.ok(top > WATER + 0.4 && top < WATER + 0.7);
});
test('a capsized crew: land beside them on floats and taxi over; in rough seas, winch them up', () => {
  const g = startScenario('capsized', calmAir), h = g.heli; assert.equal(g.rig, 'none'); g.held = false; const pad = { x: h.x, z: h.z }; flyTo(g, pad, () => 40, () => h.y > 30);
  while (g.field.phase !== 'home') { const o = closest(g); if (!h.afloat) splash(g, { x: o.x - 20, z: o.z }); taxi(g, o, () => !o.n); }
  assert.equal(h.cabin, 3 * 85); flyHome(g); assert.equal(g.medals.capsized, 3); assert.equal(h.cabin, 0);
  const w = startScenario('roughsea', calmAir), a = w.heli, from = { x: a.x, z: a.z }; settle(w, 0.5); assert.ok(!a.floats); assert.equal(w.buttonLabel, 'Fit basket'); w.toggleHook(); assert.equal(w.rig, 'hoist');
  flyTo(w, from, () => 40, () => a.y > 30);
  while (w.field.phase !== 'home') {
    const o = closest(w), n = w.field.safe; flyTo(w, o, () => WATER + 20, () => far2(a, o) < 2.5 && Math.hypot(a.vx, a.vz) < 0.8, 250, 34); w.toggleHook(); flyTo(w, o, () => WATER + 18, () => w.aboard, 60);
    w.toggleHook(); if (w.winchDir > 0) w.toggleHook(); const away = { x: a.x - 900, z: a.z }; flyTo(w, away, () => WATER + 24, () => w.field.safe > n, 90, 8);
  }
  flyHome(w); assert.ok(w.medals.roughsea >= 2, `medal ${w.medals.roughsea} ${w.events.findLast(e => e.type === 'job').text}`);
});
test('a low hover blows people in the water away, and running into them costs warmth', () => {
  const g = startScenario('capsizeland', calmAir), h = g.heli; g.held = false; const o = closest(g), was = { x: o.x, z: o.z }; Object.assign(h, { x: o.x + 5, z: o.z, y: WATER + 5 }); flyTo(g, { x: h.x, z: h.z }, () => WATER + 5, () => g.field.blown && far2(o, was) > 1.5, 20); assert.match(g.brief, /downwash/);
  const r = startScenario('capsizeland', calmAir), p = closest(r); r.held = false; Object.assign(r.heli, { x: p.x + 4, z: p.z, y: WATER, vx: -4, yaw: Math.PI / 2, grounded: true, afloat: true }); const left = r.field.left; for (let t = 0; t < 1.5; t += STEP) r.step({ ...centred, lever: 0.3 }); assert.ok(r.field.left < left - 10); assert.ok(r.events.some(e => /ran into/.test(e.text)));
});
test('a life raft at night: flares show the way, the light finds it, and four people come aboard in the swell', () => {
  const g = startScenario('liferaft', calmAir), h = g.heli, raft = g.field.groups[0]; g.held = false; assert.ok(far2(raft, MAYDAY) < MAYDAY.r); assert.equal(darkness(g), 1);
  const pad = { x: h.x, z: h.z }; flyTo(g, pad, () => 45, () => h.y > 35);
  g.toggleHook(); assert.equal(g.field.flares, 4); assert.ok(g.field.flare); assert.ok(g.events.some(e => /Red flare to the/.test(e.text))); g.toggleHook(); assert.equal(g.field.flares, 4, 'one at a time');
  flyTo(g, raft, () => 40, () => { g.sight = { x: raft.x, z: raft.z }; return g.field.phase === 'lift'; }, 200, 32); g.face = swellOf(g).from + 0.6; splash(g, { x: raft.x - 20, z: raft.z });
  taxi(g, raft, () => !raft.n); assert.equal(h.cabin, 4 * 85); flyHome(g); assert.ok(g.medals.liferaft >= 2, `medal ${g.medals.liferaft}`);
});
test('too weak to hover: the helicopter cannot lift straight off, runs along the water, slides onto it and taxis home', () => {
  const s = startScenario('salttakeoff', calmAir); s.held = false; let top = -9; for (let t = 0; t < 10; t += STEP) { s.step(pilot(s, s.heli, WATER + 12)); top = Math.max(top, s.heli.y); } assert.ok(top < WATER + 1.5, `rose to ${top}`);
  const g = startScenario('salttakeoff', calmAir), h = g.heli; g.held = false; g.cap = 0.8; const run = { x: SLIP.x + 40, z: SLIP.z };
  for (let t = 0; t < 120 && h.x > SLIP.x + 240; t += STEP) { const c = pilot(g, run, h.y < WATER + 1 ? WATER + 2 : Math.max(WATER + 14, Math.min(20, h.y + 1)), 26); g.cap = Math.max(0.3, Math.min(1, g.cap + (h.rpm < 0.985 ? -0.3 : 0.15) * STEP)); g.face = Math.PI / 2; g.step(c); assert.equal(g.crashed, 0, g.events.at(-1)?.text); }
  assert.ok(!h.afloat && h.airspeed > 14); g.cap = 1;
  for (let t = 0; t < 90 && !h.afloat; t += STEP) { const up = h.y - WATER, want = up > 3 ? Math.max(9, Math.min(16, 9 + up * 0.25)) : 7, sink = up > 8 ? -1.6 : up > 2 ? -1 : -0.6; g.step(steer(g, h, clamp1((want + h.vx) * -0.06, 0.3) + (up < 2 ? 0.12 : 0), clamp1((SLIP.z - h.z) * 0.004 - h.vz * 0.06, 0.3), h.y + sink / 0.4)); assert.equal(g.crashed, 0, g.events.at(-1)?.text); }
  assert.ok(h.afloat && Math.hypot(h.vx, h.vz) > 5, 'it touches down with speed'); const lever = h.lever;
  while (Math.hypot(h.vx, h.vz) > 2.4) { g.step({ ...steer(g, h, 0.2, clamp1(-h.vz * 0.06, 0.2), 0), lever }); assert.equal(g.crashed, 0, g.events.at(-1)?.text); }
  taxi(g, { x: PONTOON.x + 12, z: PONTOON.z }, () => g.did('saltspray'), 0.38, 200); assert.equal(g.medals.saltspray, 3); assert.equal(h.salt, 0);
});

// From Jason's play-test of v0.44.
test('a bucket fills as far as it is under water, and can be filled on the move', () => {
  const g = onPad('fire'); g.toggleHook(); const dip = (under, secs) => { g.water = 0; for (let t = 0; t < secs; t += STEP) { Object.assign(g.hook, { x: riverX(-85), z: -85, y: WATER - 1.3 * under, vx: 0, vy: 0, vz: 0 }); stepRig(g, STEP); } return g.water / T.bucketSize; };
  assert.ok(Math.abs(dip(0.5, 6) - 0.5) < 0.02); assert.ok(dip(1, 2) > 0.98); assert.equal(dip(0, 3), 0);
  const h = g.heli, z0 = 60; Object.assign(h, { x: riverX(z0), z: z0, y: WATER + 12.3, vx: 0, vz: -9, grounded: false }); Object.assign(g.hook, { x: h.x, z: h.z, y: WATER - 1, vx: 0, vz: -9 }); g.water = 0; h.lever = h.blade = 0.6;
  for (let t = 0; t < 4; t += STEP) { h.y = WATER + 12.3; h.vy = 0; h.vx = (riverX(h.z - 5) - h.x) * 1.5; h.vz = -9; g.step({ ...centred, lever: 0.6 }); }
  assert.ok(g.water > 0.6 * T.bucketSize && Math.hypot(g.hook.vx, g.hook.vz) > 6, `${g.water} kg at ${Math.hypot(g.hook.vx, g.hook.vz)} m/s`);
});
test('on the ground during a job, only the equipment for that job is on offer', () => {
  const g = onPad('lumber'); g.done.push('rescue', 'fire', 'rooftop'); settle(g, 0.2); assert.equal(g.rig, 'hook'); assert.equal(g.canRefit, false); assert.equal(g.buttonLabel, 'Get out');
  g.rig = 'hoist'; assert.equal(g.buttonLabel, 'Fit hook'); g.toggleHook(); assert.equal(g.rig, 'hook');
});
test('the first lumber can be hooked up by hand from the middle of the sawmill pad', () => {
  const g = new Game(); g.skipTo('lumber'); g.options.wind = 'off'; g.craft = 'medium'; g.placeAtPad('mill'); settle(g, 0.5); g.toggleHook(); assert.ok(g.walk);
  walkTo(g, g.hook, () => footLabel(g) === 'Take the hook'); g.toggleHook(); walkTo(g, LUMBER, () => /Clip/.test(footLabel(g))); g.toggleHook(); assert.equal(g.carry?.kind, 'lumber');
});
test('a hook laid down near a load is fetched by the crew, and a tight line stops them', () => {
  const lay = short => { const g = inField('harvest'), h = g.heli, c = g.cargo[0]; Object.assign(h, { x: c.x + 5, z: c.z, y: c.y + (short ? 9.4 : 7), grounded: false, vx: 0, vy: 0, vz: 0 }); Object.assign(g.hook, { x: c.x + 5, z: c.z, y: c.y, vx: 0, vy: 0, vz: 0 }); const at = { x: h.x, y: h.y, z: h.z };
    for (let t = 0; t < 14 && !g.carry; t += STEP) { Object.assign(h, at, { vx: 0, vy: 0, vz: 0 }); if (!short) g.hook.x = g.marshals[0]?.hook ? g.hook.x : c.x + 5; g.step({ ...centred, lever: 0.6 }); } return g; };
  const g = lay(false); assert.equal(g.carry, g.cargo[0]); assert.ok(g.events.some(e => /We see your hook/.test(e.text))); assert.equal(g.run.hurt, 0); assert.equal(lay(true).carry, null);
});
test('tree bundles take a drop from well over a meter', () => {
  const g = inField('harvest'), c = g.cargo[0]; const drop = high => { Object.assign(c, { y: groundHeight(c.x, c.z) + high, vx: 0, vy: 0, vz: 0, health: 100, shaken: 0 }); settle(g, 2); return c.health; };
  assert.equal(drop(1.6), 100); assert.ok(drop(6) < 100);
});
test('hints about hidden things keep quiet during a job, and some never speak', () => {
  const g = new Game(); g.skipTo('end'); g.startFree(); Object.assign(g.heli, { x: -200, z: -125, y: 160, grounded: false }); g.options.wind = 'off'; g.step({ ...centred, lever: 0.6 }); assert.ok(g.events.some(e => /gray stands between/.test(e.text)));
  const j = new Game(); j.skipTo('lumber'); Object.assign(j.heli, { x: -200, z: -125, y: 160, grounded: false }); j.step({ ...centred, lever: 0.6 }); assert.ok(!j.events.some(e => /gray stands/.test(e.text)));
  const q = new Game(); q.skipTo('end'); q.startFree(); const f = findOf('prospector'), x = 221, z = -538; Object.assign(q.heli, { x, z, y: groundHeight(x, z), grounded: true }); settle(q, 0.5); assert.ok(f.quiet && q.heli.grounded && !q.near);
});
test('the stone throne can be sat on, not walked through, and sitting counts as the find', () => {
  const g = new Game(); g.skipTo('end'); g.openAll = true; g.travel('jungle'); g.options.wind = 'off'; Object.assign(g.heli, { x: TABLETOP.x - 2, z: TABLETOP.z - 1, y: TABLETOP.top, grounded: true }); Object.assign(g.hook, { x: TABLETOP.x, z: TABLETOP.z, y: TABLETOP.top }); settle(g, 0.1); door(g); assert.ok(g.walk); g.finds.length = 0;
  walkTo(g, THRONE, () => footLabel(g) === 'Sit down'); assert.ok(far2(g.walk, THRONE) > 0.9); g.toggleHook(); assert.ok(g.walk.sit && isFound(g, 'tabletop')); assert.ok(g.events.some(e => /throne/.test(e.text))); assert.equal(footLabel(g), 'Stand up');
  g.toggleHook(); assert.ok(!g.walk.sit && far2(g.walk, THRONE) > 1);
});
test('a save from before v0.46 keeps the Christmas trees open', () => {
  const g = new Game(); g.skipTo('fire'); const s = JSON.parse(JSON.stringify(g.save())); s.v = 4; const n = new Game(s); assert.ok(isOpen(n, jobOf('harvest')) && n.did('fuel')); assert.ok(!isOpen(new Game(JSON.parse(JSON.stringify(g.save()))), jobOf('harvest')));
});

// Free flight, the trail and the tricky landing spots.
test('free flight: leaves the job, keeps quiet about new ones, travels, survives saving, and ends with a pick', () => {
  const g = new Game(); g.skipTo('fire'); g.openAll = true; assert.equal(g.free, false); g.placeAtPad('base'); settle(g, 0.2);
  assert.ok(g.startFree()); assert.ok(g.free && !g.current && !g.choosing); assert.match(g.events.at(-1).text, /lookout tower/); assert.equal(g.rig, 'hook');
  g.crash('test'); settle(g, 4); assert.ok(g.free && !g.current, 'a crash does not end it');
  assert.ok(g.startFree('city')); assert.ok(g.free && g.map === 'city' && !g.current); assert.doesNotMatch(g.events.at(-1).text, /lookout/);
  const n = new Game(JSON.parse(JSON.stringify(g.save()))); assert.ok(n.free && n.map === 'city' && !n.current);
  Object.assign(n.heli, { y: 90, grounded: false }); assert.equal(n.buttonLabel, 'Notebook'); n.toggleHook(); assert.equal(n.events.at(-1).type, 'notebook'); n.placeAtPad(); settle(n, 0.2);
  assert.ok(n.pick('courier')); assert.ok(!n.free && n.current.id === 'courier');
  const l = lessonFrom(JOBS.find(j => j.kind === 'lesson').id); assert.ok(l.startFree()); assert.ok(l.free && !l.loan && !l.current);
});
test('only free flight talks about odd things, and the most secret one is never mentioned', () => {
  const pass = (map, x, z, y, free) => { const g = new Game(); g.skipTo('end'); g.openAll = true; if (map !== 'valley') g.travel(map); if (free) g.startFree(); g.events = []; g.options.wind = 'off'; Object.assign(g.heli, { x, z, y, grounded: false }); Object.assign(g.hook, { x, z, y: y - 12 }); settle(g, 0.3, 0.6); return g.events.filter(e => e.type === 'hint').map(e => e.text); };
  assert.match(pass('city', 230, 60, 80, true).join(), /crane/); assert.deepEqual(pass('city', 230, 60, 80, false), []);
  assert.match(pass('valley', 850, -380, 300, true).join(), /ring of hollows/); assert.deepEqual(pass('jungle', 361, -600, 90, true), []); assert.deepEqual(pass('arctic', 1040, 540, 40, true), []);
  assert.ok(!canShow(Object.assign(new Game(), { openAll: true }), findOf('dryroom')));
});
test('a picture on the hill can be read from high above by day, not from low down, from the side or at night', () => {
  const see = (up, off, night) => { const g = startScenario('sunhill', calmAir), f = findOf('sunhill'), p = siteOf(g, f); g.options.night = night; return [shine(g, { x: p.x + off, y: p.y + up, z: p.z }, p, 5), g]; };
  const [yes, g] = see(80, 3, false); assert.ok(yes); assert.match(g.events.findLast(e => e.result).text, /Next page.*deer only comes out at night/); assert.equal(g.events.findLast(e => e.result).result.ring, 3);
  assert.ok(!see(30, 3, false)[0] && !see(80, 45, false)[0] && !see(80, 3, true)[0]); assert.match(findBrief(see(30, 3, false)[1]), /Climb/);
});
test('the trail: every page leads to the next, and the pages together say where each stone goes', () => {
  const g = new Game(), steps = stepsOf('ada'); assert.equal(steps.length, 5); assert.equal(nextPage(g, 'ada').id, 'tinbox'); assert.ok(TRAILS.every(t => stepsOf(t.id).length > 2));
  g.finds.push('tinbox'); assert.equal(freeBrief(g), findOf('sunhill').clue); assert.ok(!canShow(Object.assign(g, { openAll: true }), findOf('skyring')), 'no marker gives a trail away');
  const goal = Object.fromEntries(STONES.map(s => [s.mark, s.goal])); assert.deepEqual([goal.sun, goal.deer, goal.hand], [findOf('sunhill').ring, findOf('deerwall').ring, (findOf('deerwall').ring + 4) % 8]);
});
/** Flies the hook to a stone, picks it up, and sets it down in a hollow. */
function moveStone(g, i, slot) {
  const h = g.heli, c = g.cargo[i], spot = { ...c }, aim = (p, o) => { const n = far2(h, p) < 12; spot.x = p.x + (n ? h.x - o.x : 0); spot.z = p.z + (n ? h.z - o.z : 0); return far2(o, p); }, top = c.y + g.line + 1.6, still = () => Math.hypot(h.vx, h.vz) < 1;
  flyTo(g, h, () => top + 12, () => h.y > top + 9); flyTo(g, spot, () => top + 10, () => aim(c, g.hook) < 1.2 && still()); flyTo(g, spot, () => top + 0.3, () => { aim(c, g.hook); return !!g.hookable(); }, 60); g.toggleHook(); assert.equal(g.carry, c);
  flyTo(g, h, () => top + 12, () => c.y > spot.y + 6, 60); const p = HOLLOWS[slot]; flyTo(g, spot, () => top + 12, () => aim(p, c) < 0.8 && still()); flyTo(g, spot, () => h.y - 1.2, () => { aim(p, c); return c.onGround; }, 90); g.toggleHook(); assert.equal(g.carry, null); settle(g, 1.5, h.lever);
  assert.equal(g.stones[i], slot, `stone ${i} lies ${far2(c, p)} m from the hollow`);
}
test('the Wren flies three stones into the ring: a wrong pattern does nothing, the right one ends the trail', () => {
  const g = startScenario('skyring', { ...all, wind: 'off' }); g.held = false; assert.equal(g.cargo.length, 3); assert.equal(g.marshals.length, 0); assert.ok(g.canLift() > g.cargo[0].mass + 40, `lifts ${g.canLift()} kg up there`);
  moveStone(g, 0, STONES[0].goal); moveStone(g, 1, STONES[1].goal); moveStone(g, 2, 7); assert.ok(!isFound(g, 'skyring')); assert.ok(g.events.some(e => /not each in its own/.test(e.text))); assert.match(findBrief(g), /nothing happens/);
  const n = new Game(JSON.parse(JSON.stringify(g.save()))); assert.deepEqual(n.stones, g.stones); assert.ok(far2(n.cargo[2], HOLLOWS[7]) < 0.1, 'the stones stay where they were put');
  moveStone(g, 2, STONES[2].goal); settle(g, 1, g.heli.lever); assert.ok(isFound(g, 'skyring')); assert.equal(g.cargo.length, 0); assert.match(g.events.findLast(e => e.result).text, /golden sun/);
  const b = startScenario('skyring', all); b.stones = [3, 6, 7]; b.loadCargo(); b.returnCargo(); assert.deepEqual(b.stones, [null, null, null]);
});
test('tricky landing spots: into the ice cave and behind the waterfall and out again, and on the arm of the crane', () => {
  const IN = { icecave: [0, 45], dryroom: [0, 40] };
  for (const [id, [x, z]] of Object.entries(IN)) {
    const g = startScenario(id, { ...all, wind: 'off' }), h = g.heli, f = findOf(id), p = siteOf(g, f), door = { x: p.x + x, z: p.z + z }; g.held = false;
    flyTo(g, door, () => p.y + 28, () => far2(h, door) < 2); flyTo(g, door, () => p.y + 5, () => h.y < p.y + 6 && far2(h, door) < 1.5 && Math.hypot(h.vx, h.vz) < 1); flyTo(g, p, () => p.y + 4, () => far2(h, p) < 1.5, 60, 5); flyTo(g, p, () => h.y - 1.5, () => h.grounded, 40); settle(g, 1.5);
    assert.ok(isFound(g, id), id); assert.ok(!canShow(g, findsOn(f.map)[0]), 'no lookout'); flyTo(g, h, () => p.y + 4, () => h.y > p.y + 3, 30); flyTo(g, door, () => p.y + 5, () => far2(h, door) < 3, 60, 5);
  }
  const g = startScenario('cranetip', calmAir), h = g.heli, p = siteOf(g, findOf('cranetip')); g.held = false; flyTo(g, p, () => p.y + 20, () => far2(h, p) < 0.8 && Math.hypot(h.vx, h.vz) < 0.6); flyTo(g, p, () => h.y - 1.2, () => h.grounded); settle(g, 1.5); assert.ok(isFound(g, 'cranetip')); assert.equal(h.y, p.y);
});

test('every helicopter has a seat for each passenger, and nobody sits in another one', () => {
  for (const id in AIRCRAFT) {
    const { seats, left, right, back, out } = CABINS[id]; assert.equal(seats.length, AIRCRAFT[id].seats, id);
    for (const [i, a] of [{ x: 0, z: 0.06 }, ...seats].entries()) { assert.ok(a.x > left && a.x < right && a.z < back, id); for (const b of seats.slice(i)) assert.ok(Math.hypot(a.x - b.x, a.z - b.z) > 0.45, `${id} ${i}`); }
    assert.ok(seats[0].x < -0.8 && seats[out].x > -0.2, 'a window on each side');
  }
});
test('whoever is on board sits in the cabin', () => {
  const inside = (id, set = () => {}) => { const g = startScenario(id, all); set(g); return insideOf(g); }, all = { wind: 'off' };
  assert.deepEqual(inside('photo').people, [{ seat: 0, kind: 'tourist' }, { seat: 2, kind: 'tourist' }]); assert.equal(inside('campbus').people.length, 6);
  const home = inside('ledgeHome'); assert.ok(home.people.length === 12 && home.cat === 1); assert.equal(inside('slot').people.length, 5);
  const ward = inside('ward'); assert.ok(ward.litter && ward.people[0].kind === 'medic'); assert.equal(inside('photo', g => { g.crashed = 1; }).people.length, 0);
  for (const s of SCENARIOS) { const g = startScenario(s.id, all), { people, litter, boxes, kid } = insideOf(g), { seats } = CABINS[g.craft]; assert.ok(people.every(p => seats[p.seat]) && new Set(people.map(p => p.seat)).size === people.length, s.id); if (g.heli.cabin && !['lineman', 'flatbed'].includes(s.job)) assert.ok(people.length || litter || boxes || kid, `${s.id} carries nobody`); }
});
test('the tourist whose window it is points until it faces the sight, then takes the photos', () => {
  const g = startScenario('photo', { wind: 'off' }), h = g.heli, s = TOURS.river.stops[2], o = s.landmark, face = off => { h.yaw = Math.atan2(h.x - o.x, h.z - o.z) + off; };
  g.sides[2] = 'left'; assert.equal(photographers(g).stage, 'ready'); Object.assign(h, { x: s.x, z: s.z, vx: 0, vy: 0, vz: 0, agl: 40 });
  face(0); assert.equal(photographers(g).stage, 'point'); face(-Math.PI / 2); let p = photographers(g); assert.ok(p.stage === 'shoot' && p.side === 'left' && Math.abs(p.yaw - Math.PI / 2) < 0.01);
  h.vx = 6; assert.equal(photographers(g).stage, 'aim'); h.vx = 0; let flashes = 0, was = false; for (g.seen = 0; g.seen < 4.99; g.seen += STEP) { p = photographers(g); if (p.snap && !was) flashes++; was = p.snap; } assert.equal(flashes, 5);
});

// The open world of the valley: calls, people found by flying about, and work on foot.
const afterFirst = (...more) => { const g = new Game(); g.options = { ...calmAir }; finish(g, 'survey', ...more); g.events = []; settle(g, 0.2); return g; };
/** Puts the helicopter down somewhere, with its hook beside it. */
const park = (g, x, z) => { const y = groundHeight(x, z), v = { vx: 0, vy: 0, vz: 0 }; Object.assign(g.heli, v, { x, z, y, grounded: true, lever: 0 }); Object.assign(g.hook, v, { x: x + 3, z: z - 1, y }); };
const hearing = (g, secs) => { for (let t = 0; t < secs && !g.calls.ring; t += STEP) g.step({ ...centred, lever: 0 }); return g.calls.ring?.id; };
test('between jobs the valley calls by radio: a yes starts the job, silence leaves it waiting for ever', () => {
  const g = afterFirst(); assert.ok(g.free && !g.current); assert.equal(hearing(g, 30), 'student'); settle(g, 1);
  assert.equal(g.buttonLabel, 'Take the job'); assert.match(g.events.find(e => e.type === 'said').text, /Robin/); settle(g, T.callRings); assert.notEqual(g.buttonLabel, 'Take the job');
  assert.equal(hearing(g, 60), 'scenic'); settle(g, T.callRings + 1); assert.equal(hearing(g, 60), 'rescue'); settle(g, T.callRings + 1);
  assert.deepEqual(waiting(g).map(j => j.id), ['student', 'scenic', 'rescue'], 'the tour and the hiker are a choice'); assert.equal(hearing(g, 120), undefined, 'never more than three');
  const again = new Game(JSON.parse(JSON.stringify(g.save()))); assert.ok(again.free); assert.equal(waiting(again).length, 3, 'they survive saving');
  const { x, z } = g.heli; assert.ok(accept(g, 'rescue')); assert.equal(g.current.id, 'rescue'); assert.ok(g.heli.x === x && g.heli.z === z, 'it starts from where you are'); assert.equal(hearing(g, 60), undefined, 'nothing new comes in during a job');
});
test('a finished job leaves what hangs underneath as it is, and only a job that needs the hook or the player puts it on', () => {
  const g = new Game(); g.openAll = true;
  for (const j of JOBS.filter(j => j.map === 'valley' && j.kind !== 'lesson' && j.branch !== 'school')) {
    g.placeAtPad('base'); if (j.craft) g.craft = j.craft; assert.ok(g.pick(j.id), j.id);
    const rig = g.rig; g.finishJob('', 90, 1); assert.ok(g.free, j.id); assert.equal(g.rig, rig, j.id);
    const back = new Game(JSON.parse(JSON.stringify(g.save()))); assert.equal(back.rig, rig, `${j.id} after a reload`);
  }
  // By hand, parked at a pad, from the Hangar. The main button is for getting out.
  const h = new Game(); h.pick('student'); h.finishJob('', 90, 1); h.held = false; settle(h, 1); assert.equal(h.rig, 'none'); assert.equal(h.buttonLabel, 'Get out');
  assert.ok(h.fitHook()); assert.equal(h.rig, 'hook'); assert.equal(h.buttonLabel, 'Get out'); assert.ok(h.fitHook()); assert.equal(h.rig, 'none');
  // Whatever was left on makes room for the hook.
  for (const rig of ['none', 'bucket', 'saw', 'rope']) { const q = new Game(); q.openAll = true; q.startFree(); q.craft = 'medium'; q.placeAtPad(); fit(q, rig); assert.ok(q.pick('lumber')); assert.equal(q.rig, 'hook', rig); }
  // Taken in the air, the hook hangs quietly below, without a jolt.
  h.held = false; Object.assign(h.heli, { y: h.heli.y + 60, grounded: false, vx: 0, vy: 0, vz: 0 }); assert.ok(!h.fitHook()); assert.ok(h.pick('survey')); assert.equal(h.rig, 'hook');
  assert.ok(h.heli.y - h.hook.y < h.line + 1); let most = 0; for (let t = 0; t < 1; t += STEP) { h.step({ ...centred, lever: 0.6 }); most = Math.max(most, h.tension); } assert.ok(most < 3 * h.slungMass * 9.81, `${most} N`);
});
test('the button takes the job that is calling, in the air and on foot', () => {
  const g = afterFirst('student'); hearing(g, 30); settle(g, 1); g.toggleHook(); assert.equal(g.current.id, 'scenic');
  const w = afterFirst('student'); w.toggleHook(); assert.ok(w.walk); walkTo(w, { x: BASE.x + 8, z: BASE.z - 3 }); hearing(w, 60); settle(w, 1); assert.equal(w.buttonLabel, 'Take the job'); w.toggleHook(); assert.ok(w.walk && w.current.id === 'scenic', 'still on foot');
  const r = afterFirst('student'); hearing(r, 30); settle(r, T.callRings + 1); r.toggleHook(); walkTo(r, RADIO, () => /Talk/.test(r.buttonLabel)); r.toggleHook(); assert.equal(r.calls.ring.id, 'scenic', 'Robin tells it again');
});
test('the stopped truck and the tower are noticed from the air, or mentioned after a long while, and never announced', () => {
  const g = afterFirst('student'), p = PLACES.stranded; assert.ok(!isOpen(g, jobOf('stranded'))); assert.equal(g.pick('stranded'), false); assert.match(lockedBy(g, jobOf('stranded')), /eyes open/);
  Object.assign(g.heli, { x: p.x + 70, z: p.z, y: p.y + 50, grounded: false }); g.step({ ...centred, lever: 0.6 }); assert.ok(g.events.some(e => /waving on the valley road/.test(e.text))); assert.ok(isOpen(g, jobOf('stranded'))); assert.match(g.target().label, /waving/);
  const m = afterFirst('student'); for (let t = 0; t < T.missedAfter + 120; t += STEP) m.step({ ...centred, lever: 0 }); assert.ok(m.events.some(e => /groceries/.test(e.text))); assert.ok(!isOpen(m, jobOf('stranded')), 'still to be found');
  const o = new Game(); o.openAll = true; assert.ok(o.pick('watch'), 'everything can be picked for testing');
});
test('finished jobs can be flown again, and a replay takes nothing back', () => {
  const g = afterFirst('student', 'scenic', 'rescue'); g.medals.scenic = 3; const done = g.done.length;
  assert.ok(g.pick('scenic')); g.placeAtPad('base'); settle(g, 0.3); assert.equal(g.buttonLabel, 'Board'); g.finishJob('', 10); assert.equal(g.medals.scenic, 3); assert.equal(g.done.length, done); assert.ok(g.free);
});
const press = (g, label) => { assert.equal(g.buttonLabel, label); g.toggleHook(); };
const boxNow = g => g.field.box;
/** Out of the helicopter, fetches the box and brings it to the door. */
function fetchBox(g) { const b = boxNow(g); press(g, 'Get out'); walkTo(g, { x: g.heli.x, z: g.heli.z - 6 }); walkTo(g, b, () => g.buttonLabel === 'Lift the box'); press(g, 'Lift the box'); for (let n = 0; n < 9 && b.at === 'hand'; n++) { walkTo(g, g.heli, () => b.at !== 'hand' || g.buttonLabel === 'Load the box' || b.arms < 0.2); if (g.buttonLabel === 'Load the box') g.toggleHook(); else { g.toggleHook(); settle(g, 5); press(g, 'Lift the box'); } } assert.equal(b.at, 'cabin'); }
test('the stopped truck: talk to the driver, load and strap the pump, land near and hand it over', () => {
  const g = afterFirst('student'), p = PLACES.stranded, h = g.heli; park(g, p.x + 14, p.z); settle(g, 0.3);
  press(g, 'Get out'); walkTo(g, p, () => /Talk/.test(g.buttonLabel)); press(g, 'Talk to Walt'); assert.ok(g.walk && g.current.id === 'stranded'); walkTo(g, h, () => g.buttonLabel === 'Get in'); g.toggleHook();
  g.placeAtPad('mill'); settle(g, 0.4); fetchBox(g); press(g, 'Throw the strap over'); press(g, 'Pull the strap tight'); assert.equal(h.cabin || g.heli.cabin, 0); settle(g, 0.1); assert.equal(g.heli.cabin, 18); press(g, 'Get in');
  flyTo(g, { x: p.x + 16, z: p.z }, () => 110, () => near(g, { x: p.x + 16, z: p.z })); landAt(g, { x: p.x + 16, z: p.z, y: groundHeight(p.x + 16, p.z) }); settle(g, 1);
  press(g, 'Get out'); press(g, 'Take the box out'); walkTo(g, p, () => g.buttonLabel === 'Hand it over'); press(g, 'Hand it over'); settle(g, 0.1);
  assert.ok(g.did('stranded') && g.medals.stranded === 3, `medal ${g.medals.stranded}`); assert.ok(g.walk, 'and you are still standing there'); const z = truckAt(g).z; settle(g, 5); assert.ok(truckAt(g).z < z - 20, 'and it drives off'); const t = truckAt(g); park(g, t.x, t.z - 24); settle(g, 6); assert.ok(truckAt(g).z > g.heli.z + 8 && truckAt(g).v < 0.5, 'but waits for a helicopter on the road');
});
test('a loose box slides and breaks, a strapped one does not, and tired arms drop it', () => {
  const lean = id => { const g = startScenario(id, calmAir), h = g.heli; g.held = false; for (let t = 0; t < 8; t += STEP) { Object.assign(h, { roll: 0.35, y: 150, vx: 0, vy: 0, vz: 0, grounded: false }); g.step({ ...centred, lever: 0.5 }); } return boxNow(g).health; };
  assert.ok(lean('pumpLoose') < 85); assert.equal(lean('pumpGive'), 100);
  const g = startScenario('watch', calmAir), b = boxNow(g); settle(g, 0.3); press(g, 'Get out'); walkTo(g, { x: g.heli.x, z: g.heli.z - 6 }); walkTo(g, b, () => g.buttonLabel === 'Lift the box'); press(g, 'Lift the box'); settle(g, T.armTime); assert.equal(b.at, 'ground'); assert.ok(b.health < 100);
});
test('on a replay the crew loads and hands the box over from the button in the cabin', () => {
  const g = startScenario('pumpAgain', calmAir), p = PLACES.stranded; settle(g, 0.3); press(g, 'Have it loaded'); assert.equal(boxNow(g).tight, 1); park(g, p.x + 16, p.z); settle(g, 0.3); press(g, 'Have it handed over'); settle(g, 0.1); assert.ok(!g.current && g.medals.stranded === 3);
});
test('the battery reaches the lookout tower, with a rest on the way when the landing was far out', () => {
  const g = startScenario('watch', calmAir), p = PLACES.watch, b = boxNow(g); settle(g, 0.3); fetchBox(g); g.toggleHook(); g.toggleHook(); settle(g, 0.1); press(g, 'Get in');
  const at = { x: p.x + 2, z: p.z + 32 }; park(g, at.x, at.z); settle(g, 0.4); press(g, 'Get out'); press(g, 'Take the box out'); let rests = 0;
  while (g.current && rests < 9) { walkTo(g, p, () => g.buttonLabel === 'Hand it over' || b.arms < 0.15); if (g.buttonLabel === 'Hand it over') { g.toggleHook(); settle(g, 0.1); } else { press(g, 'Put it down'); settle(g, 5); press(g, 'Lift the box'); rests++; } }
  assert.ok(rests > 0 && g.medals.watch === 3, `${rests} rests, medal ${g.medals.watch}`);
});
test('the first tourists are waved over: from the front they stay calm, from behind the tail they are frightened', () => {
  const start = spot => { const g = startScenario('scenic', calmAir); settle(g, 0.4); press(g, 'Get out'); if (spot) walkTo(g, spot); press(g, 'Wave them over'); return g; };
  const seatThem = g => { walkTo(g, { x: BASE.x + Math.cos(0) * 2, z: BASE.z - 0.4 }, () => g.buttonLabel === 'Help them in', 20); for (let t = 0; t < 20 && g.buttonLabel !== 'Help them in'; t += STEP) g.step({ ...centred, lever: 0 }); press(g, 'Help them in'); press(g, 'Get in'); settle(g, 0.1); assert.equal(g.tour, 'river'); return g; };
  const calm = start({ x: BASE.x + 1, z: BASE.z - 7 }); settle(calm, 7); assert.equal(calm.guests.calm, 1); seatThem(calm); assert.ok(calm.nerves < 0.8, `${calm.nerves}`);
  const late = start(); settle(late, 6); walkTo(late, { x: BASE.x + 1, z: BASE.z - 7 }); settle(late, 7); const rush = seatThem(late); assert.ok(rush.guests.calm < 1); assert.ok(rush.nerves > calm.nerves); assert.ok(rush.events.some(e => /tail rotor/.test(e.text)));
});
test('real hands lift the box, load it, pull the strap, give it away and wave', () => {
  const g = startScenario('pumpLoad', calmAir), b = boxNow(g), hold = (p, grip, gap = 0.3) => { g.walk.hands = [{ x: p.x - gap, y: p.y, z: p.z, grip }, { x: p.x + gap, y: p.y, z: p.z, grip }]; settle(g, 0.05); };
  settle(g, 0.3); press(g, 'Get out'); walkTo(g, b, () => g.buttonLabel === 'Lift the box'); hold(boxAt(g), false); assert.equal(b.at, 'ground'); hold(boxAt(g), true); assert.equal(b.at, 'hand'); walkTo(g, g.heli, () => { const w = g.walk; g.walk.hands = [-0.3, 0.3].map(s => ({ x: w.x + s, y: w.y + 1.1, z: w.z, grip: true })); return Math.hypot(w.x - g.heli.x, w.z - g.heli.z) < 2.2; });
  hold(sill(g, 0.2), true); hold(sill(g, 0.2), false); assert.equal(b.at, 'cabin');
  for (const n of [0.5, 1]) { const e = strapEnd(g); g.walk.hands = [null, { ...e, grip: true }]; settle(g, 0.05); g.walk.hands = [null, { ...e, y: e.y - 0.3, grip: true }]; settle(g, 0.05); assert.equal(b.tight, n); g.walk.hands = [null, { ...e, grip: false }]; settle(g, 0.05); }
  g.walk.hands = null; const p = PLACES.stranded; g.toggleHook(); park(g, p.x + 14, p.z); settle(g, 0.2); g.toggleHook(); settle(g, 0.05); hold(boxAt(g), true); assert.equal(b.at, 'hand'); Object.assign(g.walk, { x: p.x + 1.4, z: p.z }); hold({ x: p.x + 0.9, y: p.y + 1.1, z: p.z }, true); hold({ x: p.x + 0.9, y: p.y + 1.1, z: p.z }, false); assert.ok(g.did('stranded'));
  const s = startScenario('scenic', calmAir); settle(s, 0.4); s.toggleHook(); walkTo(s, { x: BASE.x + 1, z: BASE.z - 7 }); for (let i = 0; i < 40; i++) { s.walk.hands = [null, { x: s.walk.x + 0.2 * Math.sin(i / 3), y: s.walk.y + 1.7, z: s.walk.z, grip: false }]; settle(s, 0.03); } assert.equal(s.guests.at, 'walk');
});

/* ---- Trucks on the valley road, and the model in the treetop ---- */
const bedY = t => t.y + DECK;
/** Closes a gap of (ex, ez) next to something that moves at (vx, vz), and learns the lean against the wind on the way. */
function follow(g, ex, ez, height, vx = 0, vz = 0, brisk = true) {
  const h = g.heli, d = Math.hypot(ex, ez) || 1, v = Math.min(18, d * (brisk ? 0.35 : 0.2)), S = g.spec, w = Math.hypot(g.wind.x, g.wind.z), lean = (S.linearDrag + 0.6 * S.flatPlateArea * w) / (massOf(h) * 9.81 * S.maxTilt); g.trim ??= { x: 0, z: 0 };
  if (d < 15) for (const [k, e] of [['x', ex], ['z', ez]]) g.trim[k] = clamp(g.trim[k] + e * 0.0025 * STEP * (brisk ? 1 : 1.6), -0.25, 0.25);
  const to = (e, base, now, k) => clamp((base + e / d * v - now) * (brisk ? 0.13 : 0.085), -0.7, 0.7) + g.trim[k] - (g.wind[k] - base) * lean;
  return steer(g, h, to(ex, vx, h.vx, 'x'), to(ez, vz, h.vz, 'z'), height);
}
/** Lands on the truck, also while it drives: the goal runs ahead by what the pilot lags behind. */
function onBed(g, until) {
  const h = g.heli, f = g.field, t = () => f.truck;
  const over = r => far2(h, t()) < r && Math.hypot(h.vx + Math.sin(t().yaw) * t().v, h.vz + Math.cos(t().yaw) * t().v) < 0.8;
  const go = (up, stop, secs) => { for (let i = 0; i < secs; i += STEP) { g.face = t().yaw; g.step(follow(g, t().x - h.x, t().z - h.z, up(), -Math.sin(t().yaw) * t().v, -Math.cos(t().yaw) * t().v)); assert.equal(g.crashed, 0, g.events.findLast(e => e.type === 'crash')?.text); if (stop()) return true; } return false; };
  assert.ok(go(() => bedY(t()) + 12, () => over(0.5) && f.turn <= 0, 260), `never above it: ${far2(h, t())}`);
  assert.ok(go(() => (over(1.1) ? bedY(t()) - 4 : Math.max(h.y, bedY(t()) + 3)), () => h.grounded, 90), 'never down');
  for (let i = 0; i < 25 && !until(); i += STEP) g.step({ ...centred, lever: 0 });
}
test('a truck as landing pad: two landings while it is parked, the orchard sprayed, and one while it drives', () => {
  const g = seat('flatbed', 'small'), h = g.heli, f = g.field; assert.equal(g.rig, 'none'); assert.match(g.target().label, /truck/);
  let trips = 0;
  while (f.phase !== 'drive') {
    assert.ok(++trips < 5, `${f.phase}, ${f.blocks.filter(b => b.got >= 0.7).length}`);
    flyTo(g, h, () => 40, () => h.y > 25); onBed(g, () => f.phase === 'spray'); assert.equal(f.phase, 'spray', g.events.at(-1).text); assert.ok(h.cabin > 50);
    flyTo(g, h, () => 40, () => h.y > 25);
    for (let col = 0, n = 0; f.phase === 'spray' && n < 14; col = (col + 1) % 6, n++) {
      const dry = f.blocks.filter((b, i) => i % 6 === col && b.got < 0.7); if (!dry.length) continue;
      const x = dry[0].x, ends = [ORCHARD.z - 60, ORCHARD.z + 60].sort((a, b) => Math.abs(a - h.z) - Math.abs(b - h.z)), way = Math.sign(ends[1] - ends[0]);
      flyTo(g, { x, z: ends[0] }, () => 35, () => near(g, { x, z: ends[0] }, 4), 90); flyTo(g, { x, z: ends[0] }, () => 21, () => h.y < 22, 40);
      flyTo(g, { x, z: ends[1] + way * 60 }, () => ORCHARD.y + 11, () => { if (f.phase !== 'spray') return true; const want = f.blocks.some(b => b.got < 0.7 && far2(b, f.at) < 8.5); if (want !== f.open && f.mix > 0) g.toggleHook(); return (h.z - ends[1]) * way > -8; }, 60, 14);
      if (f.open) g.toggleHook();
    }
    flyTo(g, h, () => 40, () => h.y > 25);
  }
  assert.ok(f.marks.length >= 2 && f.truck.boxes.length > 5);
  onBed(g, () => !g.current); assert.ok(g.did('flatbed') && g.medals.flatbed >= 2 && !h.cabin, `${g.medals.flatbed} ${JSON.stringify(f.marks)} ${f.slips} ${f.phase}`);
});
test('on the truck: a skid over the edge does not count, the truck carries you along, and the Atlas is too heavy', () => {
  const drop = (craft, u, set) => { const g = startScenario('beddrive', { ...all, wind: 'off' }), f = g.field, t = f.truck; Object.assign(f, set); g.held = false; g.craft = g.heli.craft = craft; settleTruck(g); const p = onTruck(t, u, 0, 0.3); Object.assign(g.heli, p, { yaw: t.yaw, vx: -Math.sin(t.yaw) * t.v, vz: -Math.cos(t.yaw) * t.v, vy: 0, lever: 0, blade: 0 }); settle(g, 3); return g; };
  const settleTruck = g => { Object.assign(g.heli, { x: g.field.truck.x + 40, y: 60 }); for (let t = 0; t < 4; t += STEP) FIELD.flatbed.step(g, g.field, STEP); };
  const ok = drop('small', 0.1), z = ok.heli.z; assert.equal(ok.field.phase, 'ride'); settle(ok, 1); assert.ok(Math.abs(ok.heli.z - z) > 3, 'it rides along'); assert.ok(Math.abs(seenFrom(ok.field.truck, ok.heli).u) < 0.6);
  const edge = drop('small', 1.2); assert.equal(edge.field.phase, 'drive'); assert.equal(edge.field.slips, 1); assert.match(edge.brief, /set it down again/);
  assert.equal(drop('heavy', 0).field.phase, 'drive'); assert.equal(verdict(jobOf('flatbed'), 'heavy').level, 'no');
  assert.ok(markOf(ok, { u: 0, v: 0 }, 0.4) === 100 && markOf(ok, { u: 0.8, v: 0 }, 0.4) < 65 && markOf(ok, { u: 0, v: 0 }, 1.8) < 70);
});
test('two trucks loaded across the river: the crew turns each load, and all six stay on', () => {
  const g = seat('loading', 'medium'), h = g.heli, f = g.field; assert.equal(g.rig, 'hook');
  flyTo(g, h, () => 40, () => h.y > 30);
  for (let n = 0; n < 6; n++) {
    const goal = g.target(), c = g.cargo.find(o => o.x === goal.x && o.z === goal.z); assert.match(goal.label, n < 3 ? /panels|pump|boards/ : /logs/);
    flyTo(g, c, () => 38, () => far2(g.hook, c) < 1.5 && Math.hypot(h.vx, h.vz) < 1.5); flyTo(g, c, () => c.y + 16.2, () => g.hookable(), 40); g.toggleHook(); assert.equal(g.carry, c);
    flyTo(g, { x: c.x, z: c.z }, () => 40, () => h.y > 32);
    const to = () => { const a = f.aim, logs = a.t.id === 'logs'; return onTruck(a.t, logs ? 0 : a.t.spots[a.i][0], a.t.spots[a.i][1]); }, up = () => bedY(f.aim.t) + (c.tall ?? 1.2) + T.lineLength;
    const over = (high, stop, secs) => { for (let t = 0; t < secs; t += STEP) { const p = to(); g.step(follow(g, p.x - c.x, p.z - c.z, high(), 0, 0, false)); if (stop()) return; } assert.fail(`${n}: off ${f.aim.off}, up ${f.aim.high}`); };
    over(() => up() + 8, () => f.aim.off < 0.5 && Math.hypot(c.vx, c.vz) < 0.7, 120);
    over(() => up() + 2.3, () => f.help && Math.abs(f.aim.askew) < 0.05 && f.aim.off < 0.8 && Math.hypot(c.vx, c.vz) < 0.5, 120);
    over(() => (f.aim.off < 0.5 ? Math.max(up() - 4, h.y - 2.5) : up() + 1), () => c.onGround && f.aim.off < 0.7, 90); g.toggleHook(); settleAir(g, 1.2); assert.ok(c.delivered, `${n} ${g.events.at(-1).text}`); h.fuel = Math.max(h.fuel, 200);
    flyTo(g, h, () => 40, () => h.y > 32);
  }
  for (let t = 0; t < 40 && g.current; t += STEP) g.step(pilot(g, { x: 100, z: 290 }, 40));
  assert.ok(g.medals.loading >= 2, `medal ${g.medals.loading} ${g.events.filter(e => /delivered|job|hit/.test(e.type)).map(e => e.text)}`);
});
const settleAir = (g, secs) => { const p = { x: g.heli.x, z: g.heli.z }, y = g.heli.y; for (let t = 0; t < secs; t += STEP) g.step(pilot(g, p, y)); };
test('a load that lies askew or too far off slides down beside the truck, and can be picked up again', () => {
  const put = (id, u, v, turn, move = {}) => { const g = startScenario(id, { ...all, wind: 'off' }), f = g.field, c = g.carry, t = f.trucks[id === 'bedload' ? 0 : 1]; g.held = false; g.step({ ...centred, lever: g.heli.lever }); Object.assign(c, onTruck(t, u, v), { yaw: t.yaw + turn, vx: 0, vy: 0, vz: 0 }, move); g.toggleHook(); settleAir(g, 0.5); return { g, f, c, t }; };
  const good = put('bedload', 0.1, 3.0, 0); assert.ok(good.c.delivered && good.f.marks.at(-1).mark === 100);
  for (const [u, v, turn] of [[1.2, 3, 0], [0, 3, 0.8]]) { const { g, f, c, t } = put('bedload', u, v, turn); assert.ok(!c.delivered && f.falls === 1 && c.health < 100 && c.health > 60, `${u} ${turn}`); assert.ok(Math.abs(seenFrom(t, c).u) > 3); assert.match(g.target().label, /Pick up/); }
  const logs = put('logload', 0.5, 0.2, 0); assert.ok(logs.c.delivered && logs.f.marks.at(-1).mark >= 90, 'the stakes guide them in');
  const over = startScenario('logload', { ...all, wind: 'off' }), c = over.carry, t = over.field.trucks[1]; over.held = false; over.step({ ...centred, lever: over.heli.lever }); Object.assign(c, onTruck(t, 1.8, 0, 0.8), { vx: -5, grace: 0 }); FIELD.loading.step(over, over.field, STEP); assert.ok(c.vx > 0 && c.health < 100, 'it bounces off the stakes');
  // A save remembers what is on the trucks.
  const g = startScenario('logload', all); assert.equal(g.field.marks.length, 0); g.held = false; g.step({ ...centred, lever: g.heli.lever }); assert.equal(g.field.marks.length, 3); assert.equal(g.gauge.text, '3/6');
});
const reachFrom = (g, o) => { const h = g.heli, p = handOf(g); return { x: h.x + (o.x - p.x), z: h.z + (o.z - p.z), y: h.y + (o.y - p.y) }; };
test('the model in the treetop: found by flying past, asked for on foot, and both models come back', () => {
  const g = afterFirst('student', 'scenic'), h = g.heli, p = PLACES.treetop; assert.ok(!isOpen(g, jobOf('treetop')));
  flyTo(g, p, () => 45, () => g.calls.seen.includes('treetop'), 120); assert.match(g.events.findLast(e => e.type === 'hint').text, /remote control/);
  landAt(g, { x: p.x + 7, z: p.z + 6, y: p.y }); g.toggleHook(); assert.ok(g.walk); walkTo(g, p, () => /Talk/.test(g.buttonLabel)); g.toggleHook(); assert.equal(g.current?.id, 'treetop'); assert.match(g.brief, /get in/);
  walkTo(g, h, () => g.buttonLabel === 'Get in'); g.toggleHook(); settle(g, 4); const f = g.field; assert.equal(f.phase, 'reach'); assert.deepEqual(insideOf(g).people, [{ seat: 0, kind: 'modeler' }]);
  for (let n = 0; n < 2; n++) {
    const o = f.toys[n]; g.face = 0; flyTo(g, h, () => o.y + 14, () => h.y > o.y + 10);
    flyTo(g, { x: o.x + 5, z: o.z }, () => o.y + 5, () => near(g, { x: o.x + 5, z: o.z }, 1.5) && h.y < o.y + 6, 150); assert.match(g.brief, /Milo/);
    for (let t = 0; t < 60 && f.at === n; t += STEP) { const q = reachFrom(g, o); g.step(pilot(g, q, q.y, 3)); assert.equal(g.crashed, 0); }
    assert.ok(o.got, `${n}: loose ${o.loose}, ${f.reach?.d}`); assert.ok(o.loose < 70);
  }
  flyTo(g, h, () => 60, () => h.y > 50); landAt(g, { x: p.x + 7, z: p.z + 6, y: p.y }); settle(g, 3);
  assert.ok(g.medals.treetop >= 2 && !h.cabin, `medal ${g.medals.treetop}`); assert.ok(h.health > 90, g.events.filter(e => e.type === 'hit').map(e => e.text).join());
});
test('a bigger helicopter shakes the model out of the tree sooner, and a fallen one still lets the job go on', () => {
  const hold = craft => { const g = startScenario('treegrab', { ...all, wind: 'off' }), o = g.field.toys[0]; g.craft = g.heli.craft = craft; const q = reachFrom(g, o); Object.assign(g.heli, q, { x: q.x + 2 }); for (let t = 0; t < 10; t += STEP) FIELD.treetop.step(g, g.field, STEP); return g; };
  const s = hold('small').field.toys[0].loose, b = hold('heavy').field.toys[0].loose; assert.ok(s > 4 && b > 1.5 * s, `${s} ${b}`);
  const g = hold('small'), f = g.field; f.toys[0].loose = 99.9; for (let t = 0; t < 1; t += STEP) FIELD.treetop.step(g, f, STEP); assert.ok(f.toys[0].fell && f.at === 1); assert.ok(FIELD.treetop.care(g, f) < 65);
});

// Saves of the story and of the developer path, on a plain object in place of the browser.
const shelf = (data = {}) => ({ data, slot: k => ({ get: () => (k in data ? JSON.parse(data[k]) : null), set: v => { if (v) data[k] = JSON.stringify(v); else delete data[k]; return true; } }) });

test('the first start with two paths keeps the old save and every test note', () => {
  const old = new Game(); setMedal(old, 'survey', 3); setMedal(old, 'scenic', 2); old.finds = [FINDS[0].id];
  const save = JSON.stringify(old.save()), notes = JSON.stringify({ 204: { ok: false, note: 'Too “fast”\nhere', v: '0.44', code: '204b', craft: 'medium' } }), before = JSON.stringify(new Game().save());
  const s = shelf({ ht: save, 'ht-tests': notes, 'ht-before': before, 'ht-controls': '{"a":1}' }), p = new Paths(s.slot, 'ht');
  assert.equal(p.at, 'dev'); assert.equal(s.data['ht-tests'], notes); assert.equal(s.data['ht-before'], before); assert.equal(s.data['ht-controls'], '{"a":1}');
  assert.deepEqual(JSON.parse(s.data.ht), { ...JSON.parse(save), openAll: true }, 'only the switch that opens everything changed');
  assert.deepEqual(JSON.parse(s.data['ht-copy']), { save: JSON.parse(save), tests: JSON.parse(notes), before: JSON.parse(before) });
  const g = p.game(); assert.equal(g.medals.survey, 3); assert.ok(g.openAll && g.finds.length === 1);
  // Switched off by hand, it stays off, and the copy is not written again.
  g.openAll = false; p.store.set(g.save()); assert.ok(!new Paths(s.slot, 'ht').game().openAll); assert.equal(JSON.parse(s.data['ht-copy']).save.openAll, false);
});

test('notes without a save still lead to the developer path', () => {
  const s = shelf({ 'ht-tests': '{"101":{"note":"hi"}}' }); assert.equal(new Paths(s.slot, 'ht').at, 'dev'); assert.equal(s.data['ht-tests'], '{"101":{"note":"hi"}}');
});

test('the story and the developer path never change each other, and starting over leaves the notes', () => {
  const s = shelf({ 'ht-story-notes': '[{"at":1,"text":"x"}]' }), p = new Paths(s.slot, 'ht');
  assert.ok(p.story, 'someone new starts in the story');
  const g = p.game(); assert.equal(g.current.id, 'student'); assert.ok(!g.openAll);
  setMedal(g, 'student', 2); setMedal(g, 'survey', 1); p.store.set(g.save()); const story = s.data['ht-story'];
  p.to('dev'); const d = p.game(); assert.ok(d.openAll && d.free && !d.did('survey')); setMedal(d, 'lumber', 3); p.store.set(d.save()); const dev = s.data.ht;
  assert.equal(s.data['ht-story'], story);
  const again = new Paths(s.slot, 'ht'); assert.equal(again.at, 'dev', 'a reload stays on the path');
  again.to('story'); const back = again.game(); assert.ok(back.did('survey') && !back.did('lumber') && !back.openAll); assert.match(again.progress('story'), /^2 of /);
  again.store.set(null); assert.equal(again.game().current.id, 'student'); assert.equal(s.data.ht, dev); assert.equal(s.data['ht-story-notes'], '[{"at":1,"text":"x"}]');
});

test('a story note remembers its moment and goes into the report beside the test results', () => {
  const g = new Game(); g.pick('survey'); const n = { at: 5, ...moment(g, 'student', '9.9'), text: ' Nice\nview ', feel: 'I like this' };
  assert.match(momentText(n), new RegExp(`^During ${numberOf('survey')} .*Wren, 0 jobs done, v9\\.9$`));
  assert.match(momentText({ ...n, job: null, last: 'student' }), /^After 123 /);
  const text = report({ 101: { ok: true, note: 'fine', v: '1' } }, '9.9', [n, { at: 6, text: ' ' }]);
  assert.match(text, /^101 .*fine$/m); assert.match(text, /story notes, 1\n1\. During .*: \[I like this\] Nice view$/);
  assert.ok(!report({}, '9.9').includes('story notes'));
});

test('a story from v0.59 becomes the first of several saves, untouched', () => {
  const g = new Game(); setMedal(g, 'student', 2); const save = JSON.stringify(g.save()), notes = '[{"at":1,"text":"x"}]', dev = JSON.stringify(new Game().save());
  const s = shelf({ ht: dev, 'ht-story': save, 'ht-path': '"story"', 'ht-story-notes': notes, 'ht-tests': '{"101":{"note":"hi"}}' }), p = new Paths(s.slot, 'ht');
  assert.ok(p.story); assert.equal(p.name, 'Story 1'); assert.ok(p.game().did('student'));
  const c = p.copy(1), n = p.add('Second try'); assert.equal(p.nameOf(c), 'Story 1, copy'); assert.equal(s.data[`ht-story-${c}`], save);
  p.to('story', n); assert.equal(p.game().current.id, 'student'); const o = p.game(); setMedal(o, 'survey', 3); p.store.set(o.save());
  assert.equal(s.data['ht-story'], save); assert.equal(s.data[`ht-story-${c}`], save, 'saves never change each other'); assert.equal(new Paths(s.slot, 'ht').name, 'Second try', 'a reload stays in the save');
  assert.ok(!p.remove(n), 'the one in hand stays'); assert.ok(p.remove(c)); assert.ok(!(`ht-story-${c}` in s.data)); assert.equal(p.removed, 'Story 1, copy');
  const b = p.bringBack(); assert.notEqual(b, c); assert.equal(s.data[`ht-story-${b}`], save); assert.equal(p.removed, null);
  p.rename(b, '  Old   one '); assert.equal(p.nameOf(b), 'Old one'); assert.equal(p.copy(1) && p.nameOf(p.copy(1)), 'Story 1, copy 2');
  assert.equal(s.data['ht-story-notes'], notes); assert.equal(s.data.ht, dev); assert.equal(s.data['ht-tests'], '{"101":{"note":"hi"}}');
});

test('a backup brings everything back in an empty browser, and writes over nothing in a used one', () => {
  const g = new Game(); setMedal(g, 'survey', 3); const save = JSON.stringify(g.save()), d = new Game(); setMedal(d, 'lumber', 2);
  const s = shelf({ ht: JSON.stringify(d.save()), 'ht-story': save, 'ht-path': '"story"', 'ht-story-notes': '[{"at":1,"text":"x"}]', 'ht-tests': '{"101":{"ok":true,"note":"hi"}}', 'ht-controls': '{"a":1}' }), file = JSON.stringify(new Paths(s.slot, 'ht').backup('9.9'));
  const e = shelf(), p = new Paths(e.slot, 'ht'), out = p.restore(JSON.parse(file));
  assert.deepEqual([out.stories, out.notes, out.results, out.dev, out.controls, out.failed], [1, 1, 1, true, true, 0]);
  p.to('story', p.list.all[1].id); assert.equal(p.game().medals.survey, 3); assert.equal(e.data['ht-tests'], s.data['ht-tests']); assert.equal(e.data.ht, s.data.ht);
  assert.match(restored(p.restore(JSON.parse(file))), /already/, 'twice is no more than once');
  // In the browser it came from, after playing on and writing on.
  const u = new Paths(s.slot, 'ht'), later = u.game(); setMedal(later, 'scenic', 1); u.store.set(later.save()); const now = s.data['ht-story'];
  s.data['ht-tests'] = '{"101":{"note":"newer"}}'; s.data['ht-story-notes'] = '[{"at":1,"text":"x and more"}]'; const dev = s.data.ht;
  const o = u.restore(JSON.parse(file)); assert.equal(o.stories, 1); assert.equal(s.data['ht-story'], now); assert.equal(s.data.ht, dev); assert.equal(s.data['ht-tests'], '{"101":{"note":"newer"}}');
  assert.deepEqual(JSON.parse(s.data['ht-story-notes']).map(n => n.text), ['x and more', 'x']);
  for (const bad of [null, {}, [], 'x', { game: 'else', stories: [] }]) assert.equal(u.restore(bad), null);
  assert.equal(u.restore({ ...JSON.parse(file), stories: [{ name: 'broken', save: { done: 4 } }, {}] }).failed, 2);
});

test('a copy of the game in hand flies on exactly like the game itself', () => {
  const real = Math.random, seed = n => { Math.random = () => (n = (n * 16807) % 2147483647) / 2147483647; };
  try {
    for (const id of ['place2', 'courier', 'embers', 'satlift', 'logs', 'drive', 'campout']) {
      seed(5); const g = startScenario(id, { fuel: true, damage: true, wind: 'light' }); g.held = false; const c = twin(g), input = { lever: g.heli.lever, fwd: 0.1, right: 0.05, yaw: 0 };
      const run = g => { seed(9); for (let i = 0; i < 300; i++) g.step(input, STEP); return JSON.stringify([g.heli.x, g.heli.y, g.brief, g.field, g.cargo.map(c => [c.x, c.y])], (k, v) => (v instanceof Set ? [...v] : v)); };
      assert.equal(run(c), run(g), id);
    }
  } finally { Math.random = real; }
});

test('a story goes back to an earlier step or mission, also after the page was closed', () => {
  const s = shelf(), g = new Game(), p = new Past(s.slot('past')); g.pick('fuel') || goTo(g, 'fuel'); p.watch(g); p.watch(g); assert.equal(p.all.length, 1);
  deliver(g); p.watch(g); assert.equal(p.all.length, 2); assert.equal(g.cargo.filter(c => c.delivered).length, 1);
  p.mark(g, 'Before finishing'); finishNow(g, 3); p.watch(g); assert.ok(g.did('fuel') && !g.current); assert.match(p.all[0].text, /^After /);
  const b = p.back(p.all.find(m => m.text === 'Before finishing').at); assert.ok(b.current.id === 'fuel' && !b.did('fuel')); assert.equal(b.cargo.filter(c => c.delivered).length, 1);
  assert.equal(p.back(p.all.at(-1).at).cargo.filter(c => c.delivered).length, 0);
  const again = new Past(s.slot('past')), m = again.all.find(m => m.text === 'Before finishing'); assert.ok(m && !m.live); assert.equal(again.back(m.at).current.id, 'fuel');
  for (let i = 0; i < 60; i++) p.mark(g, `${i}`); assert.ok(JSON.parse(s.data.past).length <= 20 && p.live.length <= 12);
});

test('the override can go to every mission, every prepared part of it, and out again', () => {
  for (const j of JOBS) {
    const g = new Game(); setMedal(g, 'student', 3); assert.ok(goTo(g, j.id), j.id); assert.equal(g.current.id, j.id); assert.ok(works(g), j.id);
    if (j.id !== 'student') assert.equal(g.medals.student, 3);
    for (const s of stagesOf(g).filter(s => !s.craft)) { const t = stage(g, s.id); assert.ok(works(t) && !t.test && t.current.id === j.id && t.done.length === g.done.length, s.id); }
    assert.ok(leave(g) && !g.current && isOpen(g, j), j.id);
  }
  for (const [kind, all] of Object.entries(PHASES)) assert.ok(JOBS.some(j => j.kind === kind) && all.length, kind);
});

test('the override takes a mission back, with or without what came from it, and opens a locked one', () => {
  const g = new Game(); g.done = ['student', 'survey', 'scenic', 'lumber', 'fuel']; for (const d of g.done) g.medals[d] = 2;
  setState(g, 'lumber', 0); assert.ok(!g.did('lumber') && g.did('fuel') && !g.medals.lumber); setMedal(g, 'lumber', 2);
  const gone = after('survey').filter(id => g.did(id)); assert.ok(gone.length > 1); goTo(g, 'survey'); assert.ok(gone.every(id => !g.did(id)) && g.did('student') && g.current.id === 'survey');
  const n = new Game(); assert.equal(stateOf(n, jobOf('wildfire')), 'locked'); unlock(n, 'fire'); assert.equal(stateOf(n, jobOf('fire')), 'open'); unlock(n, 'fire', false); assert.equal(stateOf(n, jobOf('fire')), 'locked');
  assert.ok(!n.owns('heavy')); giveCraft(n, 'heavy'); assert.ok(n.owns('heavy')); assert.ok(new Game(JSON.parse(JSON.stringify(n.save()))).owns('heavy')); giveCraft(n, 'heavy', false); assert.ok(!n.owns('heavy'));
});

test('a value the mission cannot work with is refused and changes nothing', () => {
  const g = new Game(); goTo(g, 'hotspots'); assert.ok(valuesOf(g).some(v => v.key === 'phase'));
  assert.ok(!setValue(g, 'phase', 'dig')); assert.equal(g.field.phase, 'board'); assert.ok(setValue(g, 'phase', 'search')); assert.equal(g.field.phase, 'search');
});

test('a rescue file from a start that failed can be restored like a backup', () => {
  const g = new Game(); setMedal(g, 'survey', 3); const raw = { ht: JSON.stringify(g.save()), 'ht-story': JSON.stringify(g.save()), 'ht-path': '"story"', 'ht-story-notes': '[{"at":1,"text":"x"}]', 'ht-tests': '{"101":{"note":"hi"}}', 'ht-wind': 'not json' };
  const e = shelf(), p = new Paths(e.slot, 'ht'), out = p.restore(JSON.parse(JSON.stringify({ game: 'helicopter-transport rescue', when: '2026-12-29T17:00:00.000Z', raw })));
  assert.deepEqual([out.stories, out.notes, out.results, out.dev, out.failed], [1, 1, 1, true, 0]); assert.equal(e.data.ht, raw.ht);
});

/* ---- From Jason's story notes of 12-30 ---- */
test('trim never takes travel away: full control still reaches both ends', () => {
  for (const trim of [-0.6, 0, 0.5]) { assert.equal(trimmed(trim, 1), 1); assert.equal(trimmed(trim, -1), -1); assert.equal(trimmed(trim, 0), trim); }
});
test('another helicopter can be brought out while the scientists wait in the cabin at the village', () => {
  const g = onPad('ice', 'medium'); settle(g, 6); assert.ok(g.heli.cabin > 0 && g.field.phase === 'fly');
  assert.ok(g.canSwitch && g.switchTo('small')); settle(g, 6); assert.ok(g.craft === 'small' && g.heli.cabin > 0 && g.field.phase === 'fly');
});
test('a rotor leaned down to somebody in the water ends the rescue, a level one does not', () => {
  const run = roll => { const g = startScenario('capsizeland', calmAir), h = g.heli; g.held = false; const o = g.field.groups[0]; for (let t = 0; t < 0.5 && g.field.groups.includes(o); t += STEP) { Object.assign(h, { x: o.x - 4.5, z: o.z, y: WATER, yaw: 0, pitch: 0, roll, vx: 0, vy: 0, vz: 0, grounded: false }); g.step({ ...centred, lever: 0.4 }); } return g.events.some(e => /rotor came down/.test(e.text)); };
  assert.equal(run(0), false); assert.equal(run(-0.5), true);
});
test('a box at the far end of the valley sends the pilot back to the helicopter, and tiring arms show', () => {
  const g = startScenario('watch', calmAir), b = boxNow(g); g.placeAtPad('mill'); settle(g, 0.5); press(g, 'Get out'); assert.match(g.brief, /too far to walk/); assert.match(g.target().label, /Get in and fly/);
  b.at = 'hand'; b.arms = 0.5; assert.deepEqual(fieldOf(g).gauge(g, g.field).extra, ['Arms', '■■■□□']);
});
test('every build has release notes, newest first', () => {
  assert.equal(RELEASES[0].version, VERSION);
  for (const [i, r] of RELEASES.entries()) { assert.ok(r.notes.length, r.version); if (i) assert.ok(Number(r.version) < Number(RELEASES[i - 1].version), r.version); }
});

/* ---- The ranch ---- */
/** Where to hover to drive the herd on: behind the goat with the bell, seen from the next group or the gate, and never over the goats. */
function dogSpot(g) {
  const f = g.field, h = g.heli, lead = f.herd[0], out = f.herd.filter(o => !isIn(o)), strays = out.filter(o => !o.with && o !== lead).sort((a, b) => far2(a, lead) - far2(b, lead)), who = isIn(lead) ? out[0] ?? lead : lead, p = inRanch(who.x, who.z);
  const to = (!isIn(lead) && strays[0]) || (Math.abs(p.w) > 4 && p.s > -22 ? ranchAt(-32, 0) : ranchAt(p.s > -14 ? 8 : -12, 0)), l = far2(to, who) || 1, r = far2(h, who) || 1, wx = (h.x - who.x) / r, wz = (h.z - who.z) / r, beside = -(wx * (to.x - who.x) + wz * (to.z - who.z)) / l < 0.5 && r < 60;
  const spot = { x: who.x - (to.x - who.x) / l * 26, z: who.z - (to.z - who.z) / l * 26 }; if (!beside) return { ...spot, up: 14 };
  const side = Math.sign(wx * (spot.z - who.z) - wz * (spot.x - who.x)) || 1, wide = r < 45 ? 40 : 0; return { x: h.x - wz * side * 60 + wx * wide, z: h.z + wx * side * 60 + wz * wide, up: 30 };
}
test('the goats: found beside an empty pen, driven in behind the one with the bell, and the kid fetched from its ledge', () => {
  const g = afterFirst('student', 'scenic'), h = g.heli, p = PLACES.goats; assert.ok(!isOpen(g, jobOf('goats')));
  flyTo(g, p, () => 45, () => g.calls.seen.includes('goats'), 160); landAt(g, { ...ranchAt(-16, -16), y: p.y }); for (let t = 0; t < 120 && g.buttonLabel !== 'Get out'; t++) settle(g, 1); press(g, 'Get out'); walkTo(g, p, () => /Talk/.test(g.buttonLabel)); g.toggleHook(); assert.equal(g.current?.id, 'goats'); assert.match(g.brief, /Get back in/);
  walkTo(g, h, () => g.buttonLabel === 'Get in'); g.toggleHook(); const f = g.field; g.options.wind = 'off'; h.fuel = g.spec.fuelMax;
  flyTo(g, ranchAt(-16, -16), () => 45, () => h.y > 35); flyTo(g, { x: 40, z: 100 }, () => 45, () => far2(h, { x: 40, z: 100 }) < 15);
  for (let t = 0; t < 500 && !f.shut; t += STEP) { const s = dogSpot(g); g.step(pilot(g, s, groundHeight(h.x, h.z) + s.up, 11)); assert.equal(g.crashed, 0); }
  assert.ok(f.shut && f.in === COUNT, `${f.in} in, ${f.join} joined`); assert.ok(f.patience > 60, `patience ${f.patience}`);
  flyTo(g, LEDGE, () => 130, () => h.y > 110 && f.phase === 'kid', 60); assert.match(g.events.findLast(e => e.type === 'said').text, /one short/); flyTo(g, LEDGE, () => 125, () => near(g, LEDGE)); landAt(g, LEDGE); assert.ok(Math.abs(h.y - LEDGE.y) < 2);
  press(g, 'Get out'); walkTo(g, f.box, () => g.buttonLabel === 'Pick up the kid'); press(g, 'Pick up the kid'); walkTo(g, h, () => g.buttonLabel === 'Put her on the seat'); press(g, 'Put her on the seat'); settle(g, 0.1); assert.equal(h.cabin, 9); press(g, 'Get in');
  const spot = ranchAt(-16, -18); flyTo(g, LEDGE, () => 120, () => h.y > 105); flyTo(g, spot, () => 100, () => near(g, spot)); landAt(g, { ...spot, y: groundHeight(spot.x, spot.z) });
  press(g, 'Get out'); press(g, 'Lift her out'); walkTo(g, p, () => g.buttonLabel === 'Hand her over'); press(g, 'Hand her over'); settle(g, 0.1); assert.ok(g.did('goats') && !h.cabin); assert.ok(g.medals.goats >= 1);
});
test('goats run from the rotor wind, fall over when it comes too close, and get up again', () => {
  const at = (id, move, secs, craft = 'small') => { const g = startScenario(id, { ...all, wind: 'off' }), f = g.field, h = g.heli; g.craft = h.craft = craft; Object.assign(h, { grounded: false, lever: 0.6 }); for (let t = 0; t < secs; t += STEP) { move(h, f, g, t); FIELD.goats.step(g, f, STEP); } return { g, f }; }, over = (o, dx, up) => h => { Object.assign(h, { x: o.x + dx, z: o.z, y: groundHeight(o.x, o.z) + up }); };
  const mid = { x: 8, z: 42 };
  assert.equal(at('goatgather', over(mid, 20, 60), 5).f.herd[0].run, 0, 'high up, nothing happens');
  const run = at('goatgather', over(mid, 22, 12), 4).f; assert.ok(run.herd[0].x < mid.x - 4 && run.fell === 0, 'away from the helicopter');
  const low = at('goatgather', over(mid, 0, 5), 1.5); assert.ok(low.f.fell > 2 && low.f.patience < 95 && low.f.herd[0].down > 0); assert.match(FIELD.goats.brief(low.g, low.f), /Too close/); for (let t = 0; t < 8; t += STEP) { low.g.heli.y = 90; FIELD.goats.step(low.g, low.f, STEP); } assert.ok(low.f.herd.every(o => !o.down));
  assert.ok(reachOf(at('goatgather', () => {}, 0.1, 'tandem').g).shy > 1.4 * reachOf(run && at('goatgather', () => {}, 0.1).g).shy);
  // From behind the pen they are blown out again, and no fence lets a goat through.
  const g = startScenario('goatdrive', all), f = g.field; f.herd = penned(); const b = ranchAt(20, 0); Object.assign(g.heli, { grounded: false, lever: 0.6, ...b, y: 20 }); f.herd.pop(); f.herd.push({ ...scattered()[21] }); for (let t = 0; t < 20; t += STEP) FIELD.goats.step(g, f, STEP); assert.ok(f.in < COUNT - 1, `${f.in} stayed in`);
  for (const o of f.herd) { const q = inRanch(o.x, o.z); assert.ok(isIn(o) || q.s < 1, `through the fence at ${q.s}, ${q.w}`); }
});
test('the kid: on a replay she jumps in and is lifted out without leaving the seat, and a hard landing costs patience', () => {
  const g = startScenario('goathome', { ...all, wind: 'off' }); settle(g, 0.5); g.field.crew = true; assert.match(g.brief, /lift her out/); const h = g.heli; g.touchdown = 4; g.step({ ...centred, lever: 0 }); assert.ok(FIELD.goats.care(g, g.field) < 100); press(g, 'Have her lifted out'); settle(g, 0.1); assert.ok(g.did('goats') || g.won || !g.current);
  const k = startScenario('goatkid', { ...all, wind: 'off' }); landAt(k, LEDGE); k.field.crew = true; settle(k, 0.5); press(k, 'Whistle for her'); assert.equal(k.field.box.at, 'cabin');
});
