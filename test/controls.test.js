import test from 'node:test';
import assert from 'node:assert/strict';
import { Input } from '../src/input.js';
import { DEFAULTS, GROUPS, PRESETS, respond, usePreset, presetOf } from '../src/feel.js';
import { DualSense, buildReport, crc32, pedalZones, triggerBlock } from '../src/dualsense.js';
import { TUNE } from '../src/tuning.js';
import { defaults, exportText, importText, load, save, rebind, setTriggers, slingNow, triggersHold, turnSling } from '../src/controls.js';
import { Messages } from '../src/messages.js';
import { CHOICES, SETS, cleanUnits, climbText, inUnits, lengthText, mass, nextSet, speedText, useUnits } from '../src/units.js';
import { lit, radarDigits, scaleOf, turnOn } from '../src/gauges.js';
import { COCKPITS } from '../src/cockpits.js';
import { AIRCRAFT } from '../src/aircraft.js';
import { Sound } from '../src/audio.js';

test('binding a button that is in use swaps the two actions', () => {
  const s = defaults();
  rebind(s, 'hook', 'b2');
  assert.equal(s.bind.hook, 'b2'); assert.equal(s.bind.trim, 'b0');
});
test('triggers can be switched to the collective and back', () => {
  const s = defaults(), before = JSON.stringify(s.bind);
  setTriggers(s, 'collective');
  assert.equal(triggersHold(s), 'collective');
  assert.deepEqual([s.bind.pedalL, s.bind.pedalR], ['b4', 'b5']);
  setTriggers(s, 'pedals');
  assert.equal(JSON.stringify(s.bind), before);
  assert.equal(new Set(Object.values(s.bind).filter(Boolean)).size, Object.values(s.bind).filter(Boolean).length);
});
test('saved controls load, and damaged ones fall back to defaults', () => {
  const s = defaults(); s.invertY = true; rebind(s, 'view', 'b10');
  assert.deepEqual(load(JSON.parse(JSON.stringify(s))), s);
  assert.deepEqual(load({ v: 1, bind: { hook: 'rubbish', cyclic: 'b1' }, invertX: 'yes' }), defaults());
});
test('a half-pulled trigger gives half pedal even though the browser calls it pressed', () => {
  const pad = { axes: [0, 0, 0, 0], buttons: [{ pressed: true, value: 0.45 }, { pressed: true, value: 1 }, { pressed: false, value: 0 }] };
  const value = t => Input.prototype.value.call(null, pad, t);
  assert.deepEqual([value('b0'), value('b1'), value('b2')], [0.45, 1, 0]);
});
test('every slider has a default inside its range and a description', () => {
  for (const g of GROUPS) for (const i of g.items) {
    const v = DEFAULTS[g.set][i.key] * i.scale;
    assert.ok(v >= i.min - 1e-6 && v <= i.max + 1e-6, `${i.key} is ${v}, outside ${i.min} to ${i.max}`);
    assert.ok(i.about.length > 10, i.key);
  }
  for (const p of PRESETS) for (const k in p.flight) assert.ok(k in DEFAULTS.flight && k in TUNE, p.id + ' ' + k);
});
test('settings survive export, import and saving', () => {
  const s = defaults();
  usePreset(s.tune, 'demanding'); s.tune.feel.padCyclicCurve = 2.2; s.invertY = true; rebind(s, 'hook', 'b2');
  assert.deepEqual(importText('Here you go:\n' + exportText(s) + '\nthanks'), s);
  assert.deepEqual(load(JSON.parse(JSON.stringify(save(s)))), s);
  assert.equal(presetOf(s.tune), 'demanding');
  assert.throws(() => importText('hello'), /not a settings export/);
});
test('response curve: dead zone, straight line, fine center, sensitivity', () => {
  assert.equal(respond(0.1, 1, 1, 0.12), 0);
  assert.equal(respond(-0.5, 1, 1, 0), -0.5);
  assert.ok(respond(0.5, 1, 3, 0) < 0.2);
  assert.equal(respond(1, 0.6, 2, 0.1), 0.6);
});

test('the version on screen matches the package, and index.html was built for it', async () => {
  const { readFileSync } = await import('node:fs');
  const { VERSION } = await import('../src/version.js');
  const read = f => readFileSync(new URL(f, import.meta.url), 'utf8'), page = read('../index.html');
  assert.equal(JSON.parse(read('../package.json')).version, VERSION + '.0');
  assert.ok(page.includes(`src="play/helicopter.js?v=${VERSION}"`), 'the page is not stamped, run npm run build');
  // A file of src/ on the live page could be refused by an ad blocker, as logview.js was.
  assert.ok(!/src\/\w+\.js/.test(page)); assert.ok(read('../play/helicopter.js').includes(`"${VERSION}"`), 'the packed game is an older one, run npm run build');
});

test('new trim buttons fill in on old saves, but never take a button already in use', () => {
  const old = defaults(); delete old.bind.trimPedal; delete old.bind.trimCyclic;
  assert.equal(load(old).bind.trimPedal, 'b1');
  old.bind.view = 'b1';
  const s = load(old);
  assert.equal(s.bind.view, 'b1'); assert.equal(s.bind.trimPedal, ''); assert.equal(s.bind.trimCyclic, 'b10');
  rebind(s, 'trimPedal', 'b3'); assert.equal(load(save(s)).bind.trimPedal, 'b3');
});

test('triggers set the tail rotor position and spring back; the D-pad and holding B trim it', () => {
  const pad = { connected: true, axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })) };
  Object.defineProperty(globalThis, 'navigator', { value: { getGamepads: () => [pad] }, configurable: true });
  const i = Object.assign(Object.create(Input.prototype), {
    settings: defaults(), device: 'gamepad', lever: 0, yaw: 0, fwd: 0, right: 0, keys: new Set(), actions: [], menu: [], prev: {}, prevRaw: new Set(), capture: null,
    soft: { fwd: 0, right: 0, yaw: 0 }, padYaw: 0, push: 0, padTilt: { x: 0, y: 0 }, trim: { fwd: 0, right: 0, yaw: 0 }, wait: {}, trimHeld: null, analog: t => t === 'b6' || t === 'b7', dual: new DualSense(),
  });
  const hold = (n, value, secs) => { pad.buttons[n] = { pressed: value > 0, value }; for (let t = 0; t < secs; t += 0.02) i.update(0.02); pad.buttons[n] = { pressed: false, value: 0 }; };
  hold(6, 0.25, 0.2); assert.ok(i.yaw < -0.02 && i.yaw > -0.08, 'a light pull is gentle: ' + i.yaw);
  hold(6, 1, 0.1); assert.equal(i.yaw, -1);
  hold(6, 0, 0.1); assert.ok(Math.abs(i.yaw) < 1e-9, 'springs back');
  hold(14, 1, 0.5); const nudged = i.yaw; assert.ok(nudged < -0.05 && nudged > -0.12 && !i.trim.right, 'D-pad trimmed it to ' + nudged);
  hold(6, 1, 0.1); hold(6, 0, 0.1); assert.equal(i.yaw, nudged);
  hold(12, 1, 0.5); assert.ok(i.trim.fwd > 0.1, 'D-pad up still trims the cyclic');
  hold(1, 1, 1); assert.ok(Math.abs(i.yaw) < 1e-9, 'holding B clears it');
});
test('tapping Change view changes the view and holding it works the sling view, until that has its own button', () => {
  const pad = { connected: true, axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })) };
  Object.defineProperty(globalThis, 'navigator', { value: { getGamepads: () => [pad] }, configurable: true });
  const i = Object.assign(Object.create(Input.prototype), {
    settings: load({ ...defaults(), bind: { ...defaults().bind, sling: undefined } }), device: 'gamepad', lever: 0, keys: new Set(), actions: [], menu: [], prev: {}, prevRaw: new Set(), capture: null,
    soft: { fwd: 0, right: 0, yaw: 0 }, padYaw: 0, push: 0, padTilt: { x: 0, y: 0 }, trim: { fwd: 0, right: 0, yaw: 0 }, wait: {}, trimHeld: null, analog: () => false, dual: new DualSense(),
  });
  const press = (n, secs) => { for (const on of [1, 0]) { pad.buttons[n] = { pressed: !!on, value: on }; for (let t = 0; t < (on ? secs : 0.05); t += 0.02) i.update(0.02); } return i.take(); };
  assert.deepEqual(press(3, 0.1), ['view']);
  assert.deepEqual(press(3, 1), ['sling']);
  // Landed, the hook button does the same: a tap works it, a hold gets out.
  assert.deepEqual(press(0, 1), ['hook']); i.canStepOut = true;
  assert.deepEqual(press(0, 0.1), ['hook']); assert.deepEqual(press(0, 1), ['out']); i.canStepOut = false;
  rebind(i.settings, 'sling', 'b16');
  assert.deepEqual(press(16, 0.1), ['sling']); assert.deepEqual(press(3, 1), ['view']);
  // In the dark, holding the camera button switches the light, until that has its own button.
  assert.deepEqual(press(11, 1), ['recentre']); i.canLight = true;
  assert.deepEqual(press(11, 0.1), ['recentre']); assert.deepEqual(press(11, 1), ['light']);
  rebind(i.settings, 'light', 'b16'); assert.deepEqual(press(16, 0.1), ['light']); assert.deepEqual(press(11, 1), ['recentre']);
  // The testing buttons have none at first, and work once they are set.
  for (const id of ['dev', 'jump', 'again', 'nextTest']) { rebind(i.settings, id, 'b16'); assert.deepEqual(press(16, 0.1), [id]); }
});
test('settings saved while the tail rotor stayed put go back to springing', () => {
  const s = load({ ...defaults(), pedalsStay: true });
  assert.equal('pedalsStay' in s, false); assert.equal(s.tune.feel.padPedalCurve, DEFAULTS.feel.padPedalCurve);
});
test('DualSense triggers stiffen as you pull, and one pedal stiffens the other', () => {
  const alone = pedalZones(0, 0.7, 0.7), linked = pedalZones(1, 0.7, 0.7);
  assert.ok(alone[0] >= 1 && alone[9] > alone[0] + 1); assert.ok(linked[0] > alone[0] + 2); assert.ok(Math.max(...linked) <= 8);
  assert.deepEqual(pedalZones(1, 0, 1), Array(10).fill(0)); assert.equal(triggerBlock(Array(10).fill(0))[0], 0x05);
  // Every zone at 1 has strength bits 0; every zone at 8 has all 30 bits set.
  assert.deepEqual([...triggerBlock(Array(10).fill(8))], [0x21, 255, 3, 255, 255, 255, 63, 0, 0, 0, 0]);
  assert.deepEqual([...triggerBlock([0, 0, 3, 0, 0, 0, 0, 0, 0, 0])].slice(0, 7), [0x21, 4, 0, 128, 0, 0, 0]);
});
test('DualSense reports put the triggers in the right place, wired and wireless', () => {
  const left = triggerBlock(Array(10).fill(2)), right = triggerBlock(Array(10).fill(5)), usb = buildReport(false, { left, right }), bt = buildReport(true, { left, right });
  assert.equal(usb.length, 47); assert.equal(usb[0], 12); assert.deepEqual(usb.slice(10, 21), right); assert.deepEqual(usb.slice(21, 32), left);
  assert.equal(bt.length, 77); assert.deepEqual(bt.slice(1, 48), usb);
  assert.equal(crc32(new TextEncoder().encode('123456789')), 0xcbf43926);
  assert.equal(buildReport(false, { motors: [255, 153] })[3], 255);
});
test('the controller is only written to when something changed, and rumble goes along', async () => {
  const d = new DualSense(), sent = [], feel = DEFAULTS.feel; Object.assign(d, { device: { sendReport: async (id, b) => sent.push(b) }, wireless: false });
  const tick = async (l, r) => { d.next = 0; d.update(l, r, feel, true); await new Promise(f => setTimeout(f)); };
  await tick(0, 0); assert.equal(sent.length, 1); await tick(0.01, 0); assert.equal(sent.length, 1);
  await tick(0.6, 0); assert.equal(sent.length, 2); assert.equal(sent[1][0], 4, 'only the right trigger changed');
  assert.equal(d.rumble(1, 20), true); await tick(0.6, 0); assert.deepEqual(sent.slice(2).map(b => b[0]), [2, 3]);
  await new Promise(f => setTimeout(f, 30)); await tick(0.6, 0); assert.equal(sent.at(-1)[0], 0); await tick(0.6, 0); assert.equal(sent.length, 5);
});
test('the sling view button goes round: game camera, mirror, off', () => {
  const s = defaults(), seen = [slingNow(s)];
  for (let i = 0; i < 3; i++) { turnSling(s); seen.push(slingNow(s)); }
  assert.deepEqual(seen, ['camera', 'mirror', 'off', 'camera']);
  // The spotlight and the news camera have no mirror, so they go on and off and leave the choice alone.
  s.slingMirror = true;
  assert.equal(turnSling(s, false), 'off'); assert.equal(turnSling(s, false), 'camera'); assert.equal(s.slingMirror, true);
});
test('messages stay long enough to read, stack up, and all end up in the log', () => {
  let now = 0;
  const m = new Messages(() => now), run = s => { now += s * 1000; m.step(s); };
  m.add('Rain ahead'); run(2); m.add('Translational lift: extra lift from speed, until you slow down', { long: true });
  assert.equal(m.now.length, 2); assert.match(m.now[0].text, /^Trans/);
  run(5.5); assert.equal(m.now.length, 2, 'a short one stays over seven seconds'); run(1); assert.equal(m.now.length, 1); run(4); assert.equal(m.now.length, 1); run(1); assert.equal(m.now.length, 0);
  m.add('Trim set', { quiet: true }); m.add('Trim cleared', { quiet: true }); assert.deepEqual(m.now.map(n => n.text), ['Trim cleared']);
  m.note('Engine out. Rotor 98%', { warning: true }); run(3); m.note('Engine out. Rotor 71%', { warning: true });
  assert.deepEqual(m.log.map(l => [l.text.split(/[ .:]/)[0], l.times]), [['Engine', 2], ['Translational', 1], ['Rain', 1]]);
  m.add('2 more loads'); m.add('1 more load'); m.clear(); assert.equal(m.now.length, 0); assert.equal(m.log.length, 5);
});
test('steady flight makes no steady tone, only blades and wind, and low rotor speed still beeps', () => {
  const made = [], param = () => ({ value: 0, setTargetAtTime() {}, setValueAtTime() {}, exponentialRampToValueAtTime() {} });
  const node = () => ({ gain: param(), frequency: param(), connect: o => o, start() {}, stop() {} });
  class C { currentTime = 1; sampleRate = 10; createGain = node; createBiquadFilter = node; createBufferSource = node; createBuffer = () => ({ getChannelData: () => [] }); createOscillator = () => { const o = node(); made.push(o); return o; }; }
  globalThis.window = { AudioContext: C };
  const s = new Sound(), h = { lever: 0.5, rpm: 1, vrs: 0, airspeed: 20, craft: 'small' };
  s.start(); for (let i = 0; i < 50; i++) { s.ctx.currentTime += 0.1; s.update(h, true, ''); }
  assert.ok(made.every(o => o.frequency.value < 30), 'nothing you could hear as a note'); const before = made.length;
  s.update(h, true, 'rpm'); assert.equal(made.length, before + 1);
  delete globalThis.window;
});

const inThe = (units, check) => { useUnits(units); try { check(); } finally { useUnits(); } };
const IMPERIAL = SETS[1].units;

test('texts stay as they are in metric and are rewritten in other units', () => {
  const say = 'Hold 1.5 m off center, 12 m up, under 80 km/h with 500 kg.';
  assert.equal(inUnits(say), say);
  inThe(IMPERIAL, () => {
    assert.equal(inUnits(say), 'Hold 4.9 ft off center, 39 ft up, under 50 mph with 1,100 lb.');
    assert.equal(inUnits(inUnits(say)), inUnits(say));
    assert.equal(inUnits('sinking faster than about 1.5 m/s'), 'sinking faster than about 300 ft/min');
    assert.equal(inUnits('while the load moves slower than 0.5 m/s'), 'while the load moves slower than 1.6 ft/s');
    assert.equal(inUnits('only 8 or 9 m'), 'only 26 or 30 ft');
    assert.equal(inUnits('-1.2 °C'), '29.8 °F'); assert.equal(inUnits('Keep it at 4 to 8 °C'), 'Keep it at 39 to 46 °F');
    for (const t of ['12 min', 'Load 100%', '105 · Build the ridge helipad', '3 more loads', 'v0.71', '10 to 15 knots']) assert.equal(inUnits(t), t);
  });
});

test('each quantity has units of its own, so feet go with kg', () => inThe({ ...IMPERIAL, mass: 'kg', speed: 'kn' }, () => {
  assert.equal(inUnits('Pick up lumber, 500 kg, 100 m'), 'Pick up lumber, 500 kg, 330 ft'); assert.equal(mass(500), 500);
  assert.equal(speedText(100 / 3.6), '54 knots'); assert.equal(climbText(-2), '−390 ft/min'); assert.equal(climbText(0.01), '0 ft/min'); assert.equal(lengthText(3), '10 ft'); assert.equal(lengthText(3218.7), '2.0 mi');
}));

test('readouts keep their metric look, and saved units are checked', () => {
  assert.equal(speedText(10), '36 km/h'); assert.equal(climbText(1.26), '+1.3 m/s'); assert.equal(climbText(-0.01), '0.0 m/s'); assert.equal(lengthText(4.21, true), '4.2 m'); assert.equal(lengthText(4.21), '4 m');
  const s = defaults(); s.units.length = 'ft'; assert.equal(load(save(s)).units.length, 'ft'); assert.equal(importText(exportText(s)).units.length, 'ft');
  assert.deepEqual(load({ v: 1, units: { length: 'toString', mass: 7 } }).units, cleanUnits()); assert.deepEqual(load({ v: 1 }).units, cleanUnits());
  let u = cleanUnits(); for (const set of [1, 2, 0]) { u = nextSet(u); assert.deepEqual(u, SETS[set].units); }
});

test('every gauge reads right in every unit', () => {
  const near = (a, b, why) => assert.ok(Math.abs(a - b) < 1e-9, `${why}: ${a} is not ${b}`);
  for (const [gauge, real] of [['speed', 27], ['length', 60], ['climb', 4]]) for (const id in CHOICES[gauge].list) inThe({ [gauge]: id }, () => {
    const s = scaleOf(gauge), [, k] = CHOICES[gauge].list[id]; near(s.k, k * (gauge === 'speed' ? 3.6 : 1), `${gauge} in ${id}`);
    for (const [v] of s.marks) assert.ok(Number.isFinite(turnOn(s, v))); assert.ok(turnOn(s, real * s.k) > turnOn(s, 0)); near(turnOn(s, 1e9), s.from + s.span, 'the end stop');
    if (gauge === 'climb') { near(turnOn(s, 0), -Math.PI / 2, 'level is at 9 o’clock'); assert.ok(Math.cos(turnOn(s, 2 * k)) > 0, 'a climb points up'); assert.ok(Math.cos(turnOn(s, -2 * k)) < 0, 'a descent points down'); }
  });
  inThe({ climb: 'fpm' }, () => near(turnOn(scaleOf('climb'), 5.08 * scaleOf('climb').k), turnOn(scaleOf('climb'), 1000), '5.08 m/s is 1,000 ft/min'));
});

test('the radar altimeter shows tenths close to the ground', () => {
  assert.deepEqual(radarDigits(6.42), { dot: true, text: '  64' }); assert.deepEqual(radarDigits(0), { dot: true, text: '  00' }); assert.deepEqual(radarDigits(9.97), { dot: false, text: '  10' }); assert.equal(radarDigits(9999999).text, '9999');
  inThe(IMPERIAL, () => assert.deepEqual(radarDigits(6.42), { dot: false, text: '  21' }));
  assert.equal([...'abcdefg'].filter(s => lit('8', s)).length, 7); assert.ok(!lit('1', 'a') && lit('1', 'b') && !lit(' ', 'g'));
});

test('every helicopter has a cockpit that looks like no other', () => {
  const all = Object.keys(AIRCRAFT).map(id => COCKPITS[id]); for (const k of ['nose', 'frame', 'panel', 'cloth', 'ring']) assert.equal(new Set(all.map(c => c?.[k])).size, all.length, k);
});

test('a setting that does nothing with the other choices is left off the screens', async () => {
  const { applies } = await import('../src/feel.js');
  const s = defaults(), shown = (key, now) => applies(key, s, now);
  assert.ok(shown('vrReach') && !shown('vrTilt') && !shown('vrSlide'), 'the cyclic follows the hand');
  s.vrWrist = true;
  assert.ok(!shown('vrReach') && shown('vrTilt') && shown('vrSlide'), 'the cyclic follows the wrist');
  assert.ok(!shown('centerShift') && shown('padLeverStart') && !shown('padPedalRamp'));
  s.realCenter = true; setTriggers(s, 'collective');
  assert.ok(shown('centerShift') && !shown('padLeverStart') && shown('padLeverCurve') && shown('padPedalRamp') && !shown('padPedalDead'));
  assert.ok(!shown('triggerForce', { dual: true }), 'the triggers do not fly the tail rotor');
  assert.ok(shown('slingWidth') && !shown('mirrorTilt'));
  s.slingMirror = true;
  assert.ok(!shown('slingWidth') && shown('mirrorTilt') && shown('slingWidth', { vr: true }), 'the cockpit has no mirror view');
});
