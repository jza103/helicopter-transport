import test from 'node:test';
import assert from 'node:assert/strict';
import { Input } from '../src/input.js';
import { defaults, load, rebind, setTriggers, triggersHold } from '../src/controls.js';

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
