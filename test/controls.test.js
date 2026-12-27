import test from 'node:test';
import assert from 'node:assert/strict';
import { Input } from '../src/input.js';
import { DEFAULTS, GROUPS, PRESETS, respond, usePreset, presetOf } from '../src/feel.js';
import { TUNE } from '../src/tuning.js';
import { defaults, exportText, importText, load, save, rebind, setTriggers, triggersHold } from '../src/controls.js';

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
  assert.equal(new Set(Object.values(s.bind)).size, Object.keys(s.bind).length);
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
  const { readFileSync, readdirSync } = await import('node:fs');
  const { VERSION } = await import('../src/version.js');
  const read = f => readFileSync(new URL(f, import.meta.url), 'utf8'), page = read('../index.html');
  assert.equal(JSON.parse(read('../package.json')).version, VERSION + '.0');
  for (const f of readdirSync(new URL('../src/', import.meta.url))) assert.ok(page.includes(`src/${f}?v=${VERSION}"`), `${f} is not stamped, run npm run build`);
});

test('new trim buttons fill in on old saves, but never take a button already in use', () => {
  const old = defaults(); delete old.bind.trimPedal; delete old.bind.trimCyclic;
  assert.equal(load(old).bind.trimPedal, 'b1');
  old.bind.view = 'b1';
  const s = load(old);
  assert.equal(s.bind.view, 'b1'); assert.equal(s.bind.trimPedal, ''); assert.equal(s.bind.trimCyclic, 'b10');
  rebind(s, 'trimPedal', 'b3'); assert.equal(load(save(s)).bind.trimPedal, 'b3');
});

test('trigger pull sets how fast the tail rotor moves, it stays when released, and holding trim centers it', () => {
  const pad = { connected: true, axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })) };
  Object.defineProperty(globalThis, 'navigator', { value: { getGamepads: () => [pad] }, configurable: true });
  const i = Object.assign(Object.create(Input.prototype), {
    settings: defaults(), device: 'gamepad', lever: 0, yaw: 0, fwd: 0, right: 0, keys: new Set(), actions: [], menu: [], prev: {}, prevRaw: new Set(), capture: null,
    soft: { fwd: 0, right: 0, yaw: 0 }, padYaw: 0, push: 0, padTilt: { x: 0, y: 0 }, trim: { fwd: 0, right: 0, yaw: 0 }, wait: {}, trimHeld: null, analog: t => t === 'b6' || t === 'b7',
  });
  const hold = (n, value, secs) => { pad.buttons[n] = { pressed: value > 0, value }; for (let t = 0; t < secs; t += 0.02) i.update(0.02); pad.buttons[n] = { pressed: false, value: 0 }; };
  hold(6, 0.3, 0.5); const light = i.yaw;
  assert.ok(light < -0.02 && light > -0.12, 'light pull moved it to ' + light);
  hold(6, 0, 2); assert.equal(i.yaw, light);
  hold(6, 1, 0.5); const more = i.yaw; assert.ok(more < light - 0.4, 'full pull moved it to ' + more);
  hold(1, 1, 0.2); assert.equal(i.yaw, more);
  hold(1, 1, 1); assert.equal(i.yaw, 0);
  hold(14, 1, 0.5); assert.ok(i.yaw < -0.05 && i.yaw > -0.12 && !i.trim.right, 'D-pad moved it to ' + i.yaw);
  hold(12, 1, 0.5); assert.ok(i.trim.fwd > 0.1, 'D-pad up still trims the cyclic');
  hold(1, 1, 1); i.trim.fwd = 0; i.settings.pedalsStay = false;
  hold(6, 0.6, 0.2); assert.ok(i.yaw < -0.3); hold(6, 0, 0.1); assert.ok(Math.abs(i.yaw) < 1e-9);
  hold(15, 1, 0.5); hold(15, 0, 0.5); assert.ok(i.yaw > 0.05 && i.trim.yaw === i.yaw, 'D-pad trims spring-back pedals too');
});
