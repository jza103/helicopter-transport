import test from 'node:test';
import assert from 'node:assert/strict';
import { TUNE as T } from '../src/tuning.js';
import { newHeli, stepHeli, powerNeeded, engineLimit } from '../src/flight.js';
import { Game, STEP } from '../src/game.js';
import { SCENARIOS, startScenario } from '../src/scenarios.js';
import { BASE, RIDGE, FIRE, HIKER, WATER, riverX, groundHeight } from '../src/terrain.js';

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
  if (d < 12) { g.trim.x = clamp(g.trim.x + dx * 0.002 * STEP, -0.1, 0.1); g.trim.z = clamp(g.trim.z + dz * 0.002 * STEP, -0.1, 0.1); }
  return steer(g, h, ax + g.trim.x, az + g.trim.z, height);
}
function steer(g, h, ax, az, height) {
  const s = Math.sin(h.yaw), c = Math.cos(h.yaw);
  const climb = clamp((height - h.y) * 0.4, -2.5, 3.5);
  const mass = T.emptyMass + h.fuel + (g.lineTaut ? g.slungMass : 0);
  return { fwd: -ax * s - az * c, right: ax * c - az * s, yaw: 0, lever: mass * 9.81 / T.fullThrust + (climb - h.vy) * 0.08 };
}
function flyTo(g, goal, height, until, limit = 200, speed) {
  for (let t = 0; t < limit; t += STEP) {
    g.step(pilot(g, goal, height(), speed));
    assert.equal(g.crashed, 0, 'crashed: ' + g.events.findLast(e => e.type === 'crash')?.text);
    if (until()) return;
  }
  assert.fail(`never arrived: heli ${g.heli.x.toFixed(0)},${g.heli.y.toFixed(0)},${g.heli.z.toFixed(0)}`);
}

test('both sling jobs can be flown from start to finish and unlock in order', () => {
  const g = new Game();
  const ground = p => groundHeight(p.x, p.z);
  let trips = 0;
  while (!g.current.kind) {
    const c = g.cargo.find(c => !c.delivered), drop = g.current.drop, h = g.heli;
    const near = p => Math.hypot(p.x - g.hook.x, p.z - g.hook.z);
    const high = () => h.z > BASE.z - 80 && Math.hypot(h.x - c.x, h.z - c.z) < 60 ? ground(c) + 45 : 165;
    flyTo(g, c, high, () => near(c) < 2 && Math.hypot(h.vx, h.vz) < 1.5);
    flyTo(g, c, () => ground(c) + 15.6, () => g.hookable());
    g.toggleHook();
    assert.ok(g.carry);
    flyTo(g, c, () => ground(c) + 70, () => h.y > ground(c) + 60);
    flyTo(g, drop, () => 165, () => near(drop) < 3 && Math.hypot(h.vx, h.vz) < 1.5);
    flyTo(g, drop, () => ground(drop) + 14, () => g.carry.onGround && near(drop) < 4);
    g.toggleHook();
    flyTo(g, drop, () => RIDGE.y + 40, () => h.y > RIDGE.y + 35);
    // Top up between trips the way a player would.
    if (g.current) { h.fuel = T.fuelMax; }
    trips++;
  }
  assert.equal(trips, 3);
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
  const g = new Game(); g.job = 1; g.lastPad = 'ridge'; g.loadCargo(); g.cargo[0].x = 5;
  const n = new Game(JSON.parse(JSON.stringify(g.save())));
  assert.equal(n.job, 1); assert.equal(n.cargo[0].x, 5);
  assert.ok(Math.abs(n.heli.x - RIDGE.x) < 1);
});

const all = { fuel: true, damage: true, wind: true };
test('every test flight starts in a flyable state', () => {
  for (const s of SCENARIOS) {
    const g = startScenario(s.id, all), h = g.heli, y = h.y;
    const lever = h.lever;
    for (let t = 0; t < 3; t += STEP) g.step({ ...centred, lever });
    assert.equal(g.crashed, 0, s.id);
    assert.equal(!!g.carry, !!s.carry, s.id);
    if (s.at && !s.sinking && !s.speed) assert.ok(Math.abs(h.y - y) < 6, `${s.id} moved ${h.y - y} m`);
    if (s.sinking) assert.ok(h.vrs > 0.5, 'vrs ' + h.vrs);
  }
});
test('the vortex ring test flight can be escaped with height to spare', () => {
  const g = startScenario('vrs', all);
  for (let t = 0; t < 8; t += STEP) g.step({ fwd: t < 5 ? 1 : 0, right: 0, yaw: 0, lever: t < 3 ? 0.4 : 0.75 });
  assert.ok(g.heli.vrs === 0 && g.heli.agl > 60 && g.heli.vy > -3, `vrs ${g.heli.vrs} agl ${g.heli.agl} vy ${g.heli.vy}`);
});
test('fuel burn and damage can be switched off', () => {
  const g = startScenario('hover', { fuel: false, damage: false, wind: false }), f = g.heli.fuel, lever = g.heli.lever;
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
  const g = startScenario('hover', { ...all, wind: false }), h = g.heli, x = h.x, z = h.z, lever = h.lever;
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
function onPad(job) { const g = new Game(); g.job = job; g.loadCargo(); settle(g, 0.5); return g; }

test('attachments are swapped on a pad, and only once they are unlocked', () => {
  const g = onPad(0); assert.equal(g.canRefit, false);
  const f = onPad(2); assert.equal(f.buttonLabel, 'Fit bucket');
  f.toggleHook(); assert.equal(f.rig, 'bucket');
  f.heli.y += 30; f.heli.grounded = false; f.step({ ...centred, lever: 0.6 });
  assert.equal(f.canRefit, false);
});
test('the fire can be put out by filling the bucket at the river and dropping it, in a few trips', () => {
  const g = onPad(2), h = g.heli; g.toggleHook();
  const river = { x: riverX(FIRE.z), z: FIRE.z };
  let trips = 0, heaviest = 0;
  flyTo(g, river, () => 90, () => Math.hypot(g.hook.x - river.x, g.hook.z - river.z) < 4 && Math.hypot(h.vx, h.vz) < 2);
  while (g.current.kind === 'fire') {
    assert.ok(++trips <= 6, 'too many trips: ' + g.fires.map(f => f.heat.toFixed(0)));
    flyTo(g, river, () => WATER + 14, () => g.water >= T.bucketSize);
    flyTo(g, river, () => 60, () => h.y > 45);
    heaviest = Math.max(heaviest, h.torque);
    const f = g.fires.reduce((a, b) => (b.heat > a.heat ? b : a));
    flyTo(g, f, () => Math.max(100, f.y + 45), () => Math.hypot(g.hook.x - f.x, g.hook.z - f.z) < 4 && Math.hypot(h.vx, h.vz) < 2);
    g.toggleHook();
    flyTo(g, f, () => Math.max(100, f.y + 45), () => g.water === 0 || !g.current.kind || g.current.kind !== 'fire');
    h.fuel = T.fuelMax;
    if (g.current.kind === 'fire') flyTo(g, river, () => 60, () => Math.hypot(g.hook.x - river.x, g.hook.z - river.z) < 4 && Math.hypot(h.vx, h.vz) < 2);
  }
  assert.ok(trips >= 2, 'trips ' + trips);
  assert.equal(g.current.kind, 'rescue');
});

function pickUpHiker() {
  const g = onPad(3), h = g.heli, top = groundHeight(HIKER.x, HIKER.z); g.toggleHook();
  assert.equal(g.rig, 'hoist');
  flyTo(g, BASE, () => 30, () => h.y > 20);
  flyTo(g, { x: 150, z: 100 }, () => 170, () => h.y > 120);
  flyTo(g, HIKER, () => top + 40, () => Math.hypot(h.x - HIKER.x, h.z - HIKER.z) < 2.5 && Math.hypot(h.vx, h.vz) < 1);
  flyTo(g, HIKER, () => top + 20, () => h.y < top + 21);
  g.toggleHook();
  flyTo(g, HIKER, () => top + 20, () => g.aboard);
  return g;
}
test('raising the basket in a hover spins the patient; raising it in forward flight does not', () => {
  const still = pickUpHiker(), top = groundHeight(HIKER.x, HIKER.z);
  still.toggleHook(); let worst = 0;
  flyTo(still, HIKER, () => top + 24, () => { worst = Math.max(worst, still.spin); return still.winch < 1.5 || !still.aboard; });
  const moving = pickUpHiker(), away = { x: 60, z: 0 };
  flyTo(moving, away, () => top + 30, () => moving.heli.airspeed > 11, 200, 14);
  moving.toggleHook(); let calm = 0;
  flyTo(moving, away, () => top + 30, () => { calm = Math.max(calm, moving.spin); return moving.winch < 1.5; }, 200, 14);
  assert.ok(worst > 3 && calm < 1, `spin ${worst.toFixed(1)} hovering, ${calm.toFixed(1)} moving`);
  assert.ok(still.comfort < moving.comfort - 15, `comfort ${still.comfort.toFixed(0)} hovering, ${moving.comfort.toFixed(0)} moving`);
  // And the smooth one can be flown home.
  flyTo(moving, BASE, () => 60, () => Math.hypot(moving.heli.x - BASE.x, moving.heli.z - BASE.z) < 3 && Math.hypot(moving.heli.vx, moving.heli.vz) < 1, 300, 18);
  flyTo(moving, BASE, () => BASE.y - 6, () => moving.heli.grounded);
  settle(moving, 1);
  assert.equal(moving.current, null);
});
test('fires and the fitted attachment survive saving', () => {
  const g = onPad(2); g.toggleHook(); g.fires[1].heat = 0;
  const n = new Game(JSON.parse(JSON.stringify(g.save())));
  assert.equal(n.rig, 'bucket'); assert.equal(n.fires[1].heat, 0);
});
