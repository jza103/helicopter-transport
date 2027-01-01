import test from 'node:test';
import assert from 'node:assert/strict';
import { ADJUSTS, BUTTONS, Cockpit, aimOf, buzz, caughtUp, turnOf } from '../src/cockpit.js';
import { Input } from '../src/input.js';
import { defaults, load, save } from '../src/controls.js';
import { AREA, GAUGES, GaugeEditor, LAYOUTS, cleanPanel, covers, drop, placesOf } from '../src/panel.js';
import { FEEL_DEFAULTS } from '../src/feel.js';
import { HAND_PRESETS, PRESET_KEYS, backToOwn, hasOwn, nextPreset, ownChanges, pickPreset, presetNow, valueIn } from '../src/presets.js';
import { freeze } from '../src/steady.js';
import { Game, STEP } from '../src/game.js';
import { has, sync } from '../src/student.js';
import { startScenario } from '../src/scenarios.js';

const RAD = Math.PI / 180;
const about = (axis, deg) => { const s = Math.sin(deg * RAD / 2), q = [0, 0, 0, Math.cos(deg * RAD / 2)]; q['xyz'.indexOf(axis)] = s; return q; };
const free = at => ({ p: at, q: [0, 0, 0, 1], tip: [at[0], at[1], at[2] - 0.15], squeeze: 0, trigger: 0, press: false, low: false, high: false, x: 0, y: 0 });
/** The parts of Input that the cockpit works, without a page. */
function seat() {
  const input = Object.create(Input.prototype);
  Object.assign(input, { settings: defaults(), lever: 0, fwd: 0, right: 0, yaw: 0, trim: { fwd: 0, right: 0, yaw: 0 }, wait: {}, actions: [], keys: new Set() });
  const pit = (input.cockpit = new Cockpit()), at = pit.places(input);
  pit.hands.left = free([...at.lever]); pit.hands.right = free([...at.cyclic]);
  const run = (s = 0.5) => { for (let i = 0; i < s * 72; i++) { pit.dt = 1 / 72; input.update(1 / 72); } };
  return { input, pit, run, l: pit.hands.left, r: pit.hands.right };
}

test('VR: leaning and twisting a hand come out apart', () => {
  const near = (t, fwd, right, twist) => { for (const [a, b] of [[t.fwd, fwd], [t.right, right], [t.twist, twist]]) assert.ok(Math.abs(a - b) < 0.01, JSON.stringify(t)); };
  const none = [0, 0, 0, 1];
  near(turnOf(none, about('x', -20)), 20, 0, 0); near(turnOf(none, about('z', -15)), 0, 15, 0); near(turnOf(none, about('y', -30)), 0, 0, 30);
  near(turnOf(about('y', 50), about('y', 40)), 0, 0, 10);
});
test('VR: the stick follows the hand while it is held, not the wrist, and stays when let go', () => {
  const { input, pit, run, r } = seat(), [x, , z] = r.p, reach = input.feel.vrReach;
  r.p[2] = z - 0.05; run(); assert.equal(input.fwd, 0); r.p[2] = z;
  r.squeeze = 1; run(0.1); assert.equal(pit.holder('cyclic'), 'right'); assert.ok(Math.abs(input.fwd) < 0.001);
  r.q = about('x', -30); run(); assert.ok(Math.abs(input.fwd) < 0.001, 'a turned wrist does nothing');
  r.p[2] = z - reach * 0.6; run(); assert.ok(input.fwd > 0.4 && Math.abs(input.right) < 0.01 && input.yaw === 0, `${input.fwd}`);
  assert.ok(pit.places(input).cyclic[2] < z - 0.05, 'the grip goes along with the hand');
  r.p[2] = z; r.p[0] = x - reach; run(1); assert.ok(input.right < -0.99); const left = input.right; r.squeeze = 0; run(1); assert.ok(Math.abs(input.right - left) < 0.001, 'nothing brings it back');
  // Taken again anywhere near the grip it goes on from there, also when the hand had gone past the end.
  const at = pit.places(input).cyclic; r.p = [...at]; r.squeeze = 1; run(0.1); assert.ok(input.right < -0.99); r.p[0] += reach * 0.5; run(); assert.ok(input.right > -0.6 && input.right < -0.3, `${input.right}`);
  // Hold the lower button to center it, and a new start centers a stick that nobody holds.
  r.low = true; run(1); r.low = false; run(0.1); assert.ok(Math.abs(input.right) < 0.001); r.p[0] += reach * 0.6; run(); r.squeeze = 0; run(0.1); assert.ok(input.right > 0.4); input.clearTrim(); run(0.1); assert.equal(input.right, 0);
});
test('VR: force trim springs the stick back to its trim, and the button lets the spring go', () => {
  const { input, pit, run, r } = seat(), z = r.p[2], reach = input.feel.vrReach; input.settings.vrCyclic = 'craft';
  assert.ok(!pit.force(input), 'the Wren has friction'); pit.craft = 'heavy'; assert.ok(pit.force(input));
  r.squeeze = 1; run(0.1); r.p[2] = z - reach * 0.6; run(); assert.ok(input.fwd > 0.4); r.squeeze = 0; run(1); assert.ok(Math.abs(input.fwd) < 0.01);
  r.p[2] = pit.places(input).cyclic[2]; r.squeeze = 1; run(0.1); r.low = true; run(1); r.p[2] -= reach * 0.6; run(); const was = input.fwd; assert.ok(was > 0.4); assert.equal(input.trim.fwd, 0, 'not before it comes up');
  r.low = false; run(0.1); assert.deepEqual(input.take(), ['trimmed']); assert.ok(Math.abs(input.fwd - was) < 0.01); r.squeeze = 0; run(1); assert.ok(Math.abs(input.fwd - was) < 0.01, 'the new trim holds');
  r.p[2] = pit.places(input).cyclic[2]; r.squeeze = 1; run(0.1); r.press = true; run(1); r.press = false; assert.ok(Math.abs(input.fwd) < 0.01, 'pressing the thumbstick takes it off');
  // Letting go of the grip with the button still down trims there too.
  r.low = true; run(0.1); r.p[2] -= reach * 0.5; run(); const now = input.fwd; r.squeeze = 0; run(1); assert.ok(now > 0.3 && Math.abs(input.fwd - now) < 0.01);
});
test('VR: the hand feels friction as an even rub, and force trim as taps that quicken with the stretch', () => {
  const { input, pit, run, r } = seat(), z = r.p[2], reach = input.feel.vrReach, count = s => { pit.pulses = []; run(s); return pit.pulses.filter(p => p.side === 'right').length; };
  r.squeeze = 1; run(0.5); r.p[2] = z - reach * 0.5; assert.ok(count(0.5) > 0, 'moving rubs'); assert.equal(count(1), 0, 'holding it still is silent');
  input.settings.vrCyclic = 'force'; const half = count(2); r.p[2] = z - reach * 0.95; run(0.5); const far = count(2); assert.ok(half > 5 && far > half * 1.3, `${half} ${far}`);
  r.low = true; run(0.5); assert.equal(count(1), 0, 'no spring while the button is down'); r.low = false; run(0.2); assert.equal(count(1), 0, 'at rest on its new trim');
  input.feel.vrStickFeel = 0; r.p[2] = z; run(0.5); assert.equal(count(1), 0, 'switched off');
  const s = defaults(); assert.equal(s.vrCyclic, 'stay'); s.vrCyclic = 'craft'; assert.equal(load(JSON.parse(JSON.stringify(save(s)))).vrCyclic, 'craft'); assert.equal(load({ v: 1, vrCyclic: 'x' }).vrCyclic, 'stay');
});
test('VR: as an option the stick follows the wrist', () => {
  const { input, run, r } = seat(); input.settings.vrWrist = true; r.squeeze = 1; run(0.1);
  r.q = about('x', -20); run(); assert.ok(input.fwd > 0.4 && Math.abs(input.right) < 0.01 && input.yaw === 0, `${input.fwd}`);
});
test('VR: the lamp points where the hand points, however the wrist is turned', () => {
  const none = [0, 0, 0, 1], ahead = { yaw: 0, pitch: -0.3 }, deg = v => v / RAD;
  const right = aimOf(none, about('y', -80), ahead); assert.ok(Math.abs(deg(right.yaw) + 80) < 0.1 && Math.abs(right.pitch + 0.3) < 1e-6, 'turned right it does not dip');
  // Turned right first, raising the hand raises the light: that is a turn about the hand's own side, not the cockpit's.
  const s = Math.sin(-40 * RAD), c = Math.cos(-40 * RAD), l = Math.sin(10 * RAD), k = Math.cos(10 * RAD), up = aimOf(none, [c * l, s * k, -s * l, c * k], ahead);
  assert.ok(Math.abs(deg(up.yaw) + 80) < 0.1 && Math.abs(up.pitch - 20 * RAD + 0.3) < 1e-3, JSON.stringify(up));
});
test('VR: on foot the thumbstick turns smoothly and fast, or in steps', () => {
  const { input, pit, run, r } = seat(); pit.mode = 'foot'; r.x = 1; run(0.5); assert.ok(Math.abs(pit.turn + input.feel.vrTurn / 2 * RAD) < 0.1); assert.ok(input.feel.vrTurn >= 180);
  r.x = 0; run(0.1); input.settings.vrSnap = true; const was = pit.turn; r.x = 1; run(0.5); assert.ok(Math.abs(was - pit.turn - Math.PI / 6) < 1e-6);
});
test('VR: a free hand opens the menu with a tap of its upper button, and changes settings while it holds it', () => {
  const { input, pit, run, r } = seat(); r.p = [0.3, 0, -0.3]; r.high = true; run(0.1); r.high = false; run(0.1); assert.deepEqual(input.take(), ['pause']);
  r.high = true; run(0.5); assert.ok(pit.adjusting); r.high = false; run(0.1); assert.deepEqual(input.take(), ['keep']);
  pit.mode = 'foot'; r.high = true; run(0.5); assert.equal(pit.adjusting.key, 'vrTurn'); r.x = 1; const turn = pit.turn; run(0.5); assert.ok(input.feel.vrTurn > 240 && pit.turn === turn, 'the stick changes the speed, it does not turn');
});
test('VR: twisting the stick right pushes the right pedal, and small twists are ignored', () => {
  const { input, run, r } = seat(); r.squeeze = 1; run(0.1);
  r.q = about('y', -3); run(); assert.equal(input.yaw, 0);
  r.q = about('y', -25); run(); assert.ok(input.yaw > 0.3); r.q = about('y', 25); run(); assert.ok(input.yaw < -0.3);
});
test('VR: the collective follows the hand up, stays when let go, and turns round at once at its end', () => {
  const { input, run, l } = seat(), low = l.p[1]; l.squeeze = 1; run(0.1);
  l.p[1] = low + input.feel.vrTravel / 2; run(0.1); assert.ok(Math.abs(input.lever - 0.5) < 0.01);
  l.squeeze = 0; run(0.1); l.p[1] = low; run(); assert.ok(Math.abs(input.lever - 0.5) < 0.01);
  l.p[1] = low + input.feel.vrTravel / 2; run(0.1); l.squeeze = 1; run(0.1); l.p[1] = low + 1; run(0.1); assert.equal(input.lever, 1);
  l.p[1] -= input.feel.vrTravel / 4; run(0.1); assert.ok(Math.abs(input.lever - 0.75) < 0.01);
});
test('VR: when the game moves the collective, a hand on it does not pull it back', () => {
  const { input, run, l } = seat(); l.squeeze = 1; run(0.1); input.setLever(0.6); run(0.1); assert.ok(Math.abs(input.lever - 0.6) < 0.001);
});
test('VR: the pedals are trimmed on the thumbstick of the hand on the collective, and only then', () => {
  const { input, run, l } = seat(); l.x = 1; run(); assert.equal(input.trim.yaw, 0);
  l.squeeze = 1; run(); assert.ok(input.trim.yaw > 0.05 && input.yaw === input.trim.yaw);
  l.press = true; l.x = 0; run(0.1); assert.equal(input.trim.yaw, 0);
});
test('VR: with the trigger pulled, the thumbstick on the collective aims the light or camera instead of trimming', () => {
  const { input, pit, run, l } = seat(); l.squeeze = 1; run(0.1); const was = { ...pit.lamp }; l.trigger = 1; l.x = 1; run(0.5); assert.ok(pit.shift && pit.aimed); assert.equal(input.trim.yaw, 0);
  assert.ok(Math.abs(pit.lamp.yaw - was.yaw + input.feel.vrAimSpeed * 0.5 * RAD) < 0.03, 'to the right'); assert.equal(pit.lamp.pitch, was.pitch);
  l.x = 0.4; const from = pit.lamp.yaw; run(0.5); assert.ok(from - pit.lamp.yaw > 0.01 && from - pit.lamp.yaw < 0.15, 'a light push is slow'); l.x = 0; l.y = -1; run(0.25); assert.ok(pit.lamp.pitch > was.pitch + 0.1, 'up');
  // Letting the trigger go with the stick still pushed trims nothing until the stick has been back in the middle.
  l.y = 0; l.x = 1; run(0.1); l.trigger = 0; run(0.5); assert.equal(input.trim.yaw, 0); assert.ok(!pit.shift); l.x = 0; run(0.1); l.x = 1; run(0.3); assert.ok(input.trim.yaw > 0.02); l.x = 0; run(0.1);
  const trim = input.trim.yaw; l.trigger = 1; run(0.1); l.press = true; run(0.1); l.press = false; run(0.1); assert.equal(pit.lamp.yaw, 0); assert.equal(input.trim.yaw, trim, 'pressing it does not clear the trim then'); assert.deepEqual(input.take(), []);
});
test('VR: trimming the stick keeps the helicopter as it is, held or let go', () => {
  const { input, run, r } = seat(); r.squeeze = 1; run(0.1); r.p[2] -= 0.07; run(); const was = input.fwd;
  r.low = true; run(0.1); r.low = false; run(0.1); assert.deepEqual(input.take(), ['trimmed']); assert.ok(Math.abs(input.fwd - was) < 0.01); r.squeeze = 0; run(1); assert.ok(Math.abs(input.fwd - was) < 0.01);
  r.squeeze = 1; run(0.1); r.low = true; run(1); assert.equal(input.trim.fwd, 0); r.low = false; run(0.1); assert.deepEqual(input.take(), ['cleared'], 'a hold is not a tap too');
});
test('VR: every button can be pressed by itself, once per press', () => {
  const { input, pit, run, l } = seat();
  for (const b of BUTTONS.filter(b => !b.set && b.id !== 'clear')) { l.tip = [...b.at]; run(); assert.deepEqual(input.take(), [], 'touching alone does nothing'); assert.ok(pit.isNear(b.id)); l.trigger = 1; run(); assert.deepEqual(input.take(), [b.id]); l.trigger = 0; run(0.1); assert.equal(pit.down.left, null); }
  const all = BUTTONS.flatMap((a, i) => BUTTONS.slice(i + 1).map(b => Math.hypot(...a.at.map((v, k) => v - b.at[k])))); assert.ok(Math.min(...all) > 0.052, 'two buttons under one finger');
});
test('VR: the height buttons move the collective and are saved', () => {
  const { input, pit, run, l } = seat(), b = BUTTONS.find(b => b.id === 'leverUp'), was = pit.places(input).lever[1];
  l.tip = [...b.at]; run(1); assert.equal(pit.places(input).lever[1], was); l.trigger = 1; run(1); assert.ok(pit.places(input).lever[1] > was + 0.05); l.trigger = 0; run(0.1); assert.ok(input.take().includes('keep'));
});
test('VR: nothing moves while the game is paused, but the menu button works', () => {
  const { input, pit, l, r } = seat(); pit.mode = 'menu'; pit.dt = 1 / 72; l.squeeze = r.squeeze = 1; l.p[1] += 0.2; l.tip = [...BUTTONS.find(b => b.id === 'pause').at]; l.trigger = 1;
  input.update(0); assert.equal(input.lever, 0); assert.deepEqual(input.take(), ['pause']);
});
test('VR: controls click in the hand that moves them', () => {
  const { pit, run, l } = seat(); l.squeeze = 1; run(0.1); assert.equal(pit.pulses.splice(0)[0].side, 'left'); l.p[1] += 0.1; run(0.1); assert.ok(pit.pulses.length && pit.pulses.every(p => p.side === 'left'));
});
test('VR: a hand that is out of sight for a moment keeps its hold', () => {
  const { input, pit, run, l } = seat(); l.squeeze = 1; run(0.1); l.p[1] += 0.14; run(0.1); const was = input.lever; pit.hands.left = null; run(); assert.equal(input.lever, was); assert.equal(pit.holder('lever'), 'left');
});
for (const preset of HAND_PRESETS) test(`VR: two hands lift off, hover and set down again with the preset ${preset.name}`, () => {
  const { input, pit, l, r } = seat(), g = new Game(), h = g.heli; pickPreset(input.settings, preset.id); const travel = input.feel.vrTravel, reach = input.feel.vrReach / 0.12; l.p = [...pit.places(input).lever]; g.options.wind = 'off'; input.settings.assistVR = true; l.squeeze = r.squeeze = 1;
  const base = l.p[1], grip = [...r.p], ground = h.y, clamp = (v, m) => Math.min(m, Math.max(-m, v)); let most = 0;
  for (let i = 0; i < 72 * 50 && !g.crashed; i++) {
    const t = i / 72, want = t < 25 ? ground + 8 : ground - 1, climb = clamp((want - h.y) * 0.4, t < 25 ? 1.5 : 0.8);
    l.p[1] = Math.min(base + travel, Math.max(base, l.p[1] + clamp((climb - h.vy) * 0.06, 0.08) / 72));
    const s = Math.sin(h.yaw), c = Math.cos(h.yaw), ahead = -(h.vx * s + h.vz * c), side = h.vx * c - h.vz * s;
    r.p[0] = grip[0] - clamp(side * 0.034, 0.06) * reach; r.p[2] = grip[2] + clamp(ahead * 0.034, 0.06) * reach;
    pit.dt = 1 / 72; input.update(1 / 72); for (let k = 0; k < 5; k++) if ((i * 5 + k) % 3 === 0) g.step(input, STEP);
    most = Math.max(most, h.y - ground);
  }
  assert.ok(!g.crashed && most > 4, `rose ${most}`); assert.ok(h.health === 100);
});
test('VR: holding the lower button takes the pedal trim off, and a tap freezes', () => {
  const { input, run, l } = seat(); l.squeeze = 1; l.x = 1; run(); l.x = 0; assert.ok(input.trim.yaw > 0.05);
  l.low = true; run(0.1); l.low = false; run(0.1); assert.deepEqual(input.take(), ['freeze']); assert.ok(input.trim.yaw > 0.05);
  l.low = true; run(1); l.low = false; run(0.1); assert.equal(input.trim.yaw, 0); assert.deepEqual(input.take(), ['cleared']);
});
test('VR: holding the upper button lets the thumbstick change a setting, and does not work the hook or the trim', () => {
  const { input, pit, run, r, l } = seat(); r.squeeze = l.squeeze = 1; run(0.1); r.high = true; run(0.5); assert.equal(pit.adjusting.key, 'vrReach');
  r.x = 1; run(0.1); assert.ok(Math.abs(input.feel.vrReach - FEEL_DEFAULTS.vrReach - 0.01) < 1e-9); r.x = 0; run(0.1);
  r.y = 1; run(0.1); assert.equal(pit.adjusting.key, 'vrCyclicCurve'); r.y = 0; run(0.1); r.x = -1; run(3); assert.equal(input.feel.vrCyclicCurve, 1);
  r.x = 0; r.low = true; run(0.1); r.low = false; run(0.1); assert.equal(input.feel.vrCyclicCurve, FEEL_DEFAULTS.vrCyclicCurve);
  r.high = false; run(0.1); assert.equal(pit.adjusting, null); assert.deepEqual(input.take(), ['keep']); assert.ok(input.trim.fwd === 0 && input.trim.right === 0);
  r.high = true; run(0.1); r.high = false; run(0.1); assert.deepEqual(input.take(), ['hook']); assert.ok([...ADJUSTS.cyclic, ...ADJUSTS.lever].every(Boolean));
  // A longer collective travel must not move the collective.
  l.p[1] += 0.14; run(0.1); const was = input.lever; l.high = true; run(0.5); assert.equal(pit.adjusting.key, 'vrHaptic'); l.y = 1; run(0.1); l.y = 0; run(0.1); l.x = 1; run(1); assert.ok(input.feel.vrTravel > 0.29); assert.equal(input.lever, was);
});
test('VR: the lamp and the mirror are held to aim them, and the trigger works them', () => {
  const { input, pit, run, l, r } = seat(), at = pit.places(input); l.p = [...at.lamp]; r.p = [...at.knob]; l.squeeze = r.squeeze = 1; run(0.1);
  l.trigger = 1; run(0.1); assert.deepEqual(input.take(), ['light']); r.trigger = 1; run(0.1); assert.deepEqual(input.take(), ['mirror']);
  r.q = about('x', -20); run(); assert.ok(Math.abs(input.feel.vrMirrorUp + 10) < 0.1); r.squeeze = 0; run(0.1); assert.deepEqual(input.take(), ['keep']);
});
for (const [craft, load, assistVR, wind] of [['small', 0, true, 'off'], ['medium', 700, false, 'on'], ['heavy', 0, false, 'on'], ['tandem', 0, false, 'on']]) test(`Freeze: the ${craft} stops in a steady hover and flies on from it${load ? ' with a load' : ''}`, () => {
  const { input, pit, run, l, r } = seat(), g = new Game(); g.options.wind = wind; input.settings.assistVR = assistVR; l.squeeze = r.squeeze = 1; run(0.1); g.craft = craft; g.placeAtPad('base'); const h = g.heli; assert.equal(h.craft, craft);
  assert.match(freeze(g, input), /in the air/); assert.ok(!g.frozen);
  h.y += 60; h.grounded = false; if (load) { g.carry = { ...g.cargo[0], mass: load, onGround: false, x: h.x + 4, y: h.y - 12, z: h.z, vx: 3, vy: 0, vz: 0, grace: 2 }; g.cargo[0] = g.carry; }
  Object.assign(h, { vx: 9, vy: -7, vz: 5, pitch: 0.3, roll: -0.4, yawV: 1.2, vrs: 0.6 }); h.lever = 0.2; input.setLever(0.2);
  freeze(g, input); assert.ok(g.frozen); assert.ok(h.vx === 0 && h.vy === 0 && h.vrs === 0);
  // Hands move while it is frozen, as they do while changing settings.
  r.p[2] -= 0.08; l.p[1] += 0.1; run(); freeze(g, input); assert.ok(!g.frozen);
  const from = { x: h.x, y: h.y, z: h.z, yaw: h.yaw }; for (let i = 0; i < 4 / STEP; i++) { if (i % 2 === 0) run(1 / 72); g.step(input, STEP); }
  const off = Math.hypot(h.x - from.x, h.y - from.y, h.z - from.z); assert.ok(off < 6, `moved ${off.toFixed(1)} m: ${JSON.stringify([h.vx, h.vy, h.vz])}`); assert.ok(Math.abs(h.yaw - from.yaw) < 0.5, `turned ${h.yaw - from.yaw}`); assert.equal(pit.holder('cyclic'), 'right');
});
test('VR: the weakest click can be felt, a stronger setting shakes harder, and zero is off', () => {
  const p = { strength: 0.12, ms: 12 }, soft = buzz(p, 1), hard = buzz(p, 2.5); assert.ok(soft.strength > 0.3 && soft.ms >= 24); assert.ok(hard.strength > soft.strength * 2 && hard.ms > soft.ms); assert.equal(buzz(p, 0), null);
});
test('VR: with a student flying, the collective moves by itself, and a hand that pulls it takes it over from there', () => {
  const g = startScenario('circuitFast', { fuel: true, damage: true, wind: 'light' }), { input, l } = seat(); g.held = false; input.settings.assist = true; input.trim.fwd = 0.3;
  const fly = s => { for (let i = 0; i < s * 72; i++) { sync(g, input); input.cockpit.dt = 1 / 72; input.update(1 / 72); g.step(input, STEP); } };
  fly(1); assert.ok(input.lever > 0.1 && Math.abs(input.lever - g.heli.lever) < 0.05, `${input.lever} ${g.heli.lever}`); assert.equal(input.trim.fwd, 0, 'an old trim is no touch'); assert.ok(!has(g, 'lever'));
  l.p = [...input.cockpit.places(input).lever]; l.squeeze = 1; fly(0.3); const from = g.given.lever;
  for (let i = 0; i < 10; i++) { l.p[1] += 0.01; fly(0.05); } assert.ok(has(g, 'lever'), 'pulled'); assert.ok(g.given.lever > from + 0.05, `${g.given.lever} ${from}`);
});
test('VR: a hand on a strap clips it with the trigger, and pulls it shorter or lets it longer while it squeezes', () => {
  const { input, pit, run, r, l } = seat(); pit.mode = 'foot'; run(0.1); assert.equal(pit.strap, -1); r.squeeze = 1; run(0.1); r.p[1] -= 0.2; run(0.1); assert.deepEqual(input.take(), [], 'nothing there'); r.squeeze = 0; run(0.1);
  pit.touching = { left: 1, right: 3 }; run(0.1); assert.equal(pit.strap, 3); l.trigger = 1; run(0.03); assert.deepEqual(input.take(), ['hook']); l.trigger = 0; run(0.1);
  r.squeeze = 1; run(0.1); r.p[1] -= 0.15; run(0.1); assert.deepEqual(input.take(), ['shorter', 'shorter']); r.p[1] += 0.09; run(0.1); assert.deepEqual(input.take(), ['longer']);
  pit.touching.right = -1; run(0.1); assert.equal(pit.strap, 3, 'it stays in the hand'); r.squeeze = 0; run(0.1); assert.equal(pit.strap, 1);
});

test('VR: a hand the headset lost and found again does not move what it holds', () => {
  const dt = 1 / 72, seen = {};
  assert.equal(caughtUp(seen, [0, 0, 0], false, dt), null); assert.equal(caughtUp(seen, [0, 0.03, 0], false, dt), null, 'a quick but real pull counts');
  assert.deepEqual(caughtUp(seen, [0, 0.33, 0], false, dt).map(v => +v.toFixed(2)), [0, 0.3, 0], 'no hand moves that far in a frame');
  caughtUp(seen, [0, 0.33, 0], true, dt); assert.ok(caughtUp(seen, [0, 0.36, 0], false, dt), 'just found again');
  const { input, run, l } = seat(), y = l.p[1]; l.squeeze = 1; run(0.1); l.p[1] = y + 0.1; run(0.2); const was = input.lever; assert.ok(was > 0.1);
  l.slip = [0, 0.3, 0]; l.p[1] += 0.3; input.cockpit.dt = dt; input.update(dt); l.slip = null; run(0.2); assert.ok(Math.abs(input.lever - was) < 0.01, `${was} became ${input.lever}`);
  l.p[1] += 0.03; run(0.2); assert.ok(input.lever > was + 0.02, 'and it still follows the hand');
});
test('VR: with a hand on a strap its buttons change the length, and dead buttons stay dead', () => {
  const { input, pit, run, l, r } = seat(); pit.mode = 'foot'; pit.fitted.right = true; r.p = [0.3, 0, -0.5]; l.p = [-0.3, 0, -0.5];
  r.high = true; run(0.1); r.high = false; run(0.1); r.low = true; run(1); r.low = false; run(0.1); assert.deepEqual(input.actions, ['longer', 'shorter'], 'one notch for each press'); assert.equal(pit.worked, 'right');
});
const meets = at => Object.keys(GAUGES).some(id => covers(at, id, at[id]).length);
test('gauges: both layouts fit, the FAA one comes first, and stored layouts are made safe', () => {
  for (const l of Object.values(LAYOUTS)) { assert.ok(!meets(l.at)); for (const [id, { w, h }] of Object.entries(GAUGES)) { const [x, y] = l.at[id]; assert.ok(x - w / 2 > AREA.left - 1e-9 && x + w / 2 < AREA.right + 1e-9 && y + h / 2 < AREA.top + 1e-9 && y - h / 2 > AREA.bottom - 1e-9, `${l.name} ${id}`); } }
  const at = placesOf(load(null).panel), { horizon: a } = at; assert.equal(at, LAYOUTS.faa.at);
  assert.ok(at.compass[0] === a[0] && at.compass[1] < a[1] && at.speed[0] < a[0] && at.speed[1] === a[1] && at.height[0] > a[0] && at.height[1] === a[1] && at.climb[0] === at.height[0] && at.climb[1] === at.compass[1]);
  const own = drop(at, 'climb', -0.243, -0.55), kept = load(JSON.parse(JSON.stringify(save({ ...defaults(), panel: { use: 'own', own } })))).panel; assert.deepEqual(kept, { use: 'own', own });
  const { inputs, ...older } = own, c = cleanPanel({ use: 'own', own: older }); assert.ok(c.own.inputs && !meets(c.own)); // from before a gauge existed
  for (const bad of [null, 5, { use: 'x' }, { use: 'own' }, { use: 'own', own: { climb: ['a', 1] } }]) assert.deepEqual(cleanPanel(bad), { use: 'faa', own: null });
});
test('gauges: wherever one is dropped, none covers another, and two change places', () => {
  const at = LAYOUTS.faa.at, s = drop(at, 'climb', at.horizon[0] + 0.01, at.horizon[1]); assert.deepEqual([s.climb, s.horizon], [at.horizon, at.climb]);
  let now = at; for (let i = 0; i < 400; i++) { const id = Object.keys(GAUGES)[i % 9]; now = drop(now, id, -0.4 + (i * 0.137) % 0.85, -0.25 - (i * 0.0931) % 0.6); assert.ok(!meets(now) && Object.keys(now).length === 9, `${i} ${id}`); }
});
test('VR: a hand takes a gauge off the panel, by reaching or by pointing, and puts it somewhere else', () => {
  const { input, pit, r } = seat(), e = (pit.editor = new GaugeEditor(() => input.settings)), step = () => input.update(0), at = () => placesOf(input.settings.panel), first = at();
  pit.mode = 'menu'; r.aim = [0, 0, -1]; r.trigger = 1; r.tip = [...at().climb, -0.5]; step(); pit.arranging = true; step(); assert.equal(e.carry, null, 'the trigger that opened the screen takes nothing');
  r.trigger = 0; step(); assert.equal(e.over, 'climb'); r.trigger = 1; step(); r.tip = [-0.243, -0.54, -0.5]; step(); assert.equal(at(), first, 'not yet let go'); r.trigger = 0; step();
  assert.deepEqual(at().climb, [-0.243, -0.538]); assert.deepEqual(input.take(), ['keep']); assert.equal(input.settings.panel.use, 'own'); assert.ok(!meets(at()));
  // With the fingertip at the panel it is the place that counts, however the hand is turned.
  r.aim = [0.9, 0, -0.44]; r.tip = [...at().speed, -0.63]; r.squeeze = 1; step(); r.tip = [0.27, -0.54, -0.63]; step(); r.squeeze = 0; step(); assert.ok(Math.abs(at().speed[0] - 0.27) < 0.011);
  const own = at(); e.use('climb'); assert.equal(at(), LAYOUTS.climb.at); e.use('own'); assert.equal(at(), own, 'kept'); e.undo(); e.undo(); e.undo(); e.undo(); assert.equal(at(), first);
  // A tap moves nothing, and a menu that closes puts back what is in hand.
  r.tip = [...at().height, -0.63]; r.squeeze = 1; step(); r.squeeze = 0; step(); assert.equal(at(), first); r.squeeze = 1; step(); r.tip[0] -= 0.3; step(); pit.arranging = false; step(); assert.equal(e.carry, null); assert.equal(at(), first);
});

/** Moves the right hand sideways by d at a steady speed, in m and m/s. */
const slide = ({ r, run }, d, speed) => { const n = Math.max(1, Math.round(Math.abs(d) / speed * 72)); for (let i = 0; i < n; i++) { r.p[0] += d / n; run(1 / 72); } run(0.3); };
test('Steady hand: slow moves are finer wherever the stick is held, quick ones stay normal', () => {
  const s = seat(), { input, r, run } = s, f = input.feel; f.vrSteady = 3; f.vrCyclicCurve = 1; f.vrCyclicDead = 0; r.squeeze = 1; run(0.1);
  slide(s, 0.01, 0.03); assert.ok(Math.abs(input.right - 0.01 / f.vrReach / 3) < 0.01, `near the center ${input.right}`);
  slide(s, 0.05, 0.6); const held = input.right; assert.ok(held > 0.38, `a quick move ${held}`);
  slide(s, 0.01, 0.03); assert.ok(Math.abs(input.right - held - 0.01 / f.vrReach / 3) < 0.012, `held away from the center ${input.right - held}`);
  const still = input.right; run(3); assert.ok(Math.abs(input.right - still) < 1e-4, 'a hand at rest moves nothing');
});
test('Steady hand: the stick never falls far behind the hand, catches up, and never goes against it', () => {
  const s = seat(), { input, pit, r, run } = s, f = input.feel; f.vrSteady = 4; f.vrSmooth = 0; f.vrReach = 0.2; r.squeeze = 1; run(0.1); const from = r.p[0], gap = () => (r.p[0] - from) / f.vrReach - pit.raw.right;
  slide(s, 0.15, 0.03); assert.ok(gap() > 0.1 && gap() <= 0.2501, `${gap()}`); const slow = gap(); slide(s, 0.04, 0.8); slide(s, -0.15, 0.8); assert.ok(Math.abs(gap()) < slow / 2, `closed by quick moves, ${gap()}`);
  // Slow one way and quick the other, over and over, as a hand might do in a long hover.
  for (let i = 0; i < 40; i++) { slide(s, 0.03, 0.03); slide(s, -0.03, 0.5); assert.ok(Math.abs(gap()) <= 0.2501); }
  for (const v of [0.02, 0.3, 0.05, 0.9]) for (const way of [1, -1]) for (let i = 0; i < 12; i++) { const was = pit.raw.right; r.p[0] += way * v / 72; run(1 / 72); assert.ok((pit.raw.right - was) * way >= -1e-9, 'against the hand'); }
  r.squeeze = 0; run(0.5); const left = input.right; r.squeeze = 1; run(0.1); assert.ok(Math.abs(input.right - left) < 1e-6, 'taking it again moves nothing');
});
test('Steady hand works by wrist too, and a setting changed under the hands moves nothing', () => {
  const { input, r, l, run } = seat(), f = input.feel; input.settings.vrWrist = true; f.vrCyclicCurve = 1; f.vrCyclicDead = 0; r.squeeze = l.squeeze = 1; run(0.1);
  const lean = (a, b) => { for (let i = 0; i <= 72; i++) { r.q = about('x', a + (b - a) * i / 72); run(1 / 72); } run(0.2); return input.fwd; };
  const plain = lean(0, -6); lean(-6, 0); f.vrSteady = 3; run(0.1); const was = input.fwd, fine = lean(0, -6) - was; assert.ok(plain > 0.15 && fine > 0.2 * plain && fine < 0.5 * plain, `${plain} ${fine}`);
  input.settings.vrWrist = false; run(0.1); r.p[0] += 0.05; l.p[1] += 0.1; run(0.5); const at = [input.fwd, input.right, input.lever]; assert.ok(at[2] > 0.1);
  for (const p of HAND_PRESETS) { for (const k of ['vrReach', 'vrSteady', 'vrTravel']) f[k] = valueIn(p.id, k); run(0.3); [input.fwd, input.right, input.lever].forEach((v, i) => assert.ok(Math.abs(v - at[i]) < 0.01, `${p.id} ${i} ${v} ${at[i]}`)); }
});
test('VR presets: in range, tunable, saved, and the settings from before come back', () => {
  for (const p of HAND_PRESETS) { const s = defaults(); pickPreset(s, p.id); assert.equal(presetNow(load(JSON.parse(JSON.stringify(save(s))))), p.id, 'on the sliders and saved'); assert.equal(presetNow(s), p.id); assert.ok(Object.keys(p.feel).every(k => PRESET_KEYS.includes(k))); }
  let s = load({ v: 1, tune: { feel: { vrReach: 0.16, vrSeatUp: 0.1 } } }); assert.equal(s.tune.feel.vrReach, 0.16, 'an older save stays as it is'); assert.ok(!presetNow(s) && !hasOwn(s));
  pickPreset(s, 'steady'); pickPreset(s, 'long'); s = load(JSON.parse(JSON.stringify(save(s)))); assert.ok(hasOwn(s)); assert.equal(s.tune.feel.vrSeatUp, 0.1, 'the seat is no part of it');
  backToOwn(s); assert.equal(s.tune.feel.vrReach, 0.16); assert.equal(s.tune.feel.vrTravel, 0.28); assert.ok(!hasOwn(s));
  pickPreset(s, 'steady'); s.tune.feel.vrReach = 0.2; assert.equal(ownChanges(s), 1); pickPreset(s, 'quick'); backToOwn(s); assert.deepEqual([s.vrPreset, s.tune.feel.vrReach, s.tune.feel.vrSteady], ['steady', 0.2, 3]);
  const seen = HAND_PRESETS.map(() => { nextPreset(s); return presetNow(s); }); assert.deepEqual(seen, HAND_PRESETS.map(p => p.id)); nextPreset(s); assert.equal(s.tune.feel.vrReach, 0.2, 'round to your own');
  assert.equal(load({ v: 1, vrPreset: 'x', vrOwn: { feel: { vrReach: 99 } } }).vrOwn.feel.vrReach, 0.3);
  assert.deepEqual(s.tune.flight, defaults().tune.flight, 'how the helicopters fly is never touched');
});
