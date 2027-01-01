// The controls panel, and moving through any panel with a controller.
import { ACTIONS, defaults, tokenName, triggersHold, setTriggers } from './controls.js';
import { CHOICES, cleanUnits, inUnits, nextSet, nextUnit, setName } from './units.js';
import { CYCLICS, nextCyclic } from './cockpit.js';
import { drawTabs } from './devpanel.js';
import { applies } from './feel.js';
import { HAND_PRESETS, backToOwn, hasOwn, nameOf, ownChanges, pickPreset, presetNow } from './presets.js';

/**
 * The tabs of the Controls screen, which are also the first pages of the settings while flying. Each block is a group of
 * feel.js: its switches, its choices that go round (`cycles`), then its sliders. `applies` in feel.js leaves out what does nothing.
 */
const block = (group, toggles = [], cycles = []) => ({ group, toggles, cycles });
const tab = (id, name, blocks, units) => ({ id, name, blocks, units, groups: blocks.map(b => b.group), toggles: blocks.flatMap(b => b.toggles), cycles: blocks.flatMap(b => b.cycles) });
export const SECTIONS = [
  tab('general', 'General', [
    block('flying', [
      ['realCenter', 'Cyclic in the middle', 'As in a real helicopter', 'Holds you about level'],
      ['autoFuel', 'Fill the tank after every landing at a fuel crew'],
    ]),
    block('screen', [
      ['medalList', 'Show every medal target while flying'],
      ['callout', 'Height, comfort and temperature beside the helicopter'],
      ['noseCue', 'Arrows show the nose when the camera looks another way'],
    ]),
    block('camera', [
      ['cockpitLevel', 'First person: keep the horizon level'],
      ['invertX', 'Invert camera left and right'],
      ['invertY', 'Invert camera up and down'],
    ]),
    block('slingview', [
      ['slingView', 'Sling view, or a zoomed spotlight at night'],
      ['slingMirror', 'Sling view style. The sling view button also switches it', 'Mirror (realistic)', 'Game camera'],
    ]),
  ], true),
  tab('controller', 'Controller', [
    block('padcyclic'),
    block('padpedals', [
      ['assistPad', 'Tail rotor assist'],
      ['dpadPedals', 'D-pad left and right nudge the tail rotor, not the cyclic'],
    ]),
    block('padlever'),
    block('padcamera', [['cameraFollows', 'Camera follows the nose by itself']]),
    block('triggers'),
  ]),
  tab('touch', 'Touch, keys', [
    block('assist', [['assistOther', 'Tail rotor assist']]),
    block('touch', [['swapThumbs', 'Touch: cyclic on the left thumb']]),
    block('keys'),
  ]),
  tab('vr', 'VR', [
    block('vrpresets'),
    block('vrcyclic', [['vrWrist', 'Cyclic follows', 'Turning your wrist', 'Moving your hand']], [['vrCyclic', 'Letting go of the cyclic', CYCLICS, nextCyclic]]),
    block('vrpedals', [['assistVR', 'Tail rotor assist']]),
    block('vrlever'),
    block('vrhands', [
      ['vrLatch', 'How you hold a control', 'Squeeze once to hold, again to let go', 'Keep squeezing'],
      ['vrLabels', 'Names of the buttons beside each control'],
    ]),
    block('vrseat', [
      ['vrTablet', 'Tablet beside the panel while flying. Menus always open on it', 'Shown', 'Put away'],
      ['vrFollow', 'Filming: the camera follows the story once it is in the picture', 'Follows', 'By hand only'],
    ]),
    block('vrmirror', [['vrMirror', 'Mirror outside, to see under the helicopter', 'Turned to you', 'Folded away']]),
    block('vrfoot', [['vrSnap', 'On foot: turning', 'In steps', 'Smooth']]),
  ]),
];
/** The section for what the player holds. */
export const sectionFor = device => ({ gamepad: 'controller', vr: 'vr' })[device] ?? 'touch';

export class ControlsMenu {
  /** note: the line that says whether a controller is connected. now: whether the headset is on. */
  constructor(list, tabs, note, input, changed, now = () => false) {
    Object.assign(this, { list, tabs, input, changed, inVR: now });
    let box;
    const row = (id, label) => {
      const b = document.createElement('button'), n = document.createElement('span'), v = document.createElement('b');
      b.id = 'set-' + id; n.textContent = label; b.append(n, v); box.push(b);
      return b;
    };
    const head = t => { const h = document.createElement('h3'); h.textContent = t; box.push(h); };
    this.toggles = []; this.units = []; this.boxes = {}; this.duals = [];
    /** The rows of each block, which go above its sliders, and of each tab, which go under its blocks. */
    this.above = {}; this.below = {};
    for (const s of SECTIONS) {
      this.boxes[s.id] = Object.assign(document.createElement('div'), { className: 'rows' }); list.append(this.boxes[s.id]);
      if (s.id === 'controller') this.boxes[s.id].append(note);
      for (const { group, toggles, cycles } of s.blocks) {
        box = this.above[group] = [];
        if (group === 'vrpresets') this.presetRows(box);
        for (const [key, label, names, next] of cycles) { const b = row(key, label); b.onclick = () => { const s = input.settings; s[key] = next(s[key]); this.save(); }; this.units.push([b, s => names[s[key]]]); }
        for (const [key, label, on = 'On', off = 'Off'] of toggles) { const b = row(key, label); b.onclick = () => { const s = input.settings; s[key] = !s[key]; this.save(); }; this.toggles.push([b, key, on, off]); }
        if (group !== 'triggers') continue;
        this.swap = row('triggers', 'Triggers control');
        this.swap.onclick = () => { setTriggers(input.settings, triggersHold(input.settings) === 'pedals' ? 'collective' : 'pedals'); this.save(); };
        this.dualButton(row('dualSense', 'DualSense trigger resistance'));
      }
      box = this.below[s.id] = [];
      if (s.units) {
        head('Units'); const unit = (id, name, value, change) => { const b = row(id, name); b.onclick = () => { change(input.settings); this.save(); }; this.units.push([b, value]); };
        unit('units', 'All units', s => setName(s.units), s => { s.units = nextSet(s.units); });
        for (const [k, c] of Object.entries(CHOICES)) unit('unit-' + k, c.name, s => c.list[s.units[k]][0], s => { s.units[k] = nextUnit(s.units, k); });
      }
      if (s.id !== 'controller') continue;
      head('Buttons');
      this.binds = ACTIONS.map(a => {
        const b = row('bind-' + a.id, a.name);
        b.onclick = () => {
          if (input.capture?.action === a) return this.cancel();
          this.cancel();
          input.listen(a, () => { this.save(); });
          this.show();
        };
        return [b, a];
      });
    }
    input.dual.changed = () => { this.show(); this.tuner?.refresh(); };
    this.pick('general');
  }
  /** Puts each block together, its switches above its sliders, and a way back to the defaults at the end of each tab. */
  adopt(tuner) {
    this.tuner = tuner;
    for (const s of SECTIONS) {
      for (const id of s.groups) {
        const group = tuner.groups[id]; group.open = true; group.querySelector('summary').after(...this.above[id]);
        group.lastElementChild.classList.contains('resetSection') && group.lastElementChild.remove();
        this.boxes[s.id].append(group);
      }
      this.boxes[s.id].append(...this.below[s.id], Object.assign(document.createElement('button'), { id: 'reset-' + s.id, textContent: `Reset everything under ${s.name}`, onclick: () => this.reset(s) }));
    }
    this.show();
  }
  /** The control presets of VR, and the way back from them. */
  presetRows(box) {
    const make = (tag, more, ...kids) => { const e = Object.assign(document.createElement(tag), more); e.append(...kids); return e; }, change = f => () => { f(this.input.settings); this.picked?.(); this.save(); };
    this.presets = HAND_PRESETS.map(p => [make('button', { id: 'hands-' + p.id, onclick: change(s => pickPreset(s, p.id)) }, make('b', { textContent: p.name }), make('span', { textContent: inUnits(p.about) })), p]);
    this.own = make('button', { id: 'hands-own', onclick: change(backToOwn) }, make('span', { textContent: 'Go back to your own settings' }), make('b')); this.presetNote = make('p', { className: 'note' });
    box.push(make('p', { className: 'note', textContent: 'These set how finely the controls answer your hands, the same in every helicopter. Each helicopter still flies its own way: for that, see the flying presets under Tune the feel.' }), make('div', { className: 'presets' }, ...this.presets.map(p => p[0])), this.presetNote, this.own);
  }
  showPresets(s) {
    const now = presetNow(s), n = ownChanges(s); for (const [b, p] of this.presets) { b.setAttribute('aria-pressed', p.id === now); b.lastChild.textContent = inUnits(p.about); }
    this.own.hidden = !hasOwn(s);
    this.presetNote.textContent = now ? 'You can tune it further with the sliders below.' : `${s.vrPreset === 'standard' ? 'You are using your own settings' : `${nameOf(s.vrPreset)}, with ${n} ${n === 1 ? 'setting' : 'settings'} of your own`}. Picking a preset replaces them, and then a button here brings them back.`;
  }
  reset(section) {
    this.cancel(); const s = this.input.settings, fresh = defaults();
    for (const [key] of [...section.toggles, ...section.cycles]) s[key] = fresh[key];
    if (section.units) s.units = cleanUnits();
    if (section.id === 'controller') s.bind = fresh.bind;
    if (section.id === 'vr') pickPreset(s, 'standard');
    this.tuner.putBack(section.groups); this.save();
  }
  open() { this.pick(sectionFor(this.input.device)); this.tuner.refresh(); }
  pick(id) {
    this.input.capture = null; this.at = id; for (const k in this.boxes) this.boxes[k].hidden = k !== id;
    drawTabs(this.tabs, SECTIONS.map(s => [s.id, s.name]), id, to => { this.pick(to); this.tabs.querySelector('[aria-pressed=true]').focus({ preventScroll: true }); });
    this.list.scrollTop = 0; this.show();
  }
  /** Makes a button connect and disconnect the DualSense. There is one on every settings screen. */
  dualButton(b = Object.assign(document.createElement('button'), { innerHTML: '<span>DualSense trigger resistance</span><b></b>' })) {
    b.onclick = () => { const s = this.input.settings, d = this.input.dual; if (d.on) { s.dualSense = false; d.release(true); } else { s.dualSense = true; d.connect(); } d.wanted = s.dualSense; this.save(); };
    this.duals.push(b);
    return b;
  }
  cancel() { this.input.capture = null; this.show(); }
  get now() { return { vr: this.inVR(), dual: this.input.dual.on }; }
  save() { this.changed(); this.show(); }
  show() {
    const s = this.input.settings, c = this.input.capture;
    for (const [b, key, on, off] of this.toggles) { b.lastChild.textContent = s[key] ? on : off; b.setAttribute('aria-pressed', s[key]); b.hidden = !applies(key, s, this.now); }
    this.showPresets(s);
    for (const [b, value] of this.units) b.lastChild.textContent = value(s);
    this.swap.lastChild.textContent = { pedals: 'Tail rotor', collective: 'Collective', custom: 'Custom' }[triggersHold(s)];
    const d = this.input.dual; for (const b of this.duals) b.lastChild.textContent = d.on ? 'On' : d.note || (d.supported ? 'Connect' : 'Needs Chrome or Edge on a computer');
    for (const [b, a] of this.binds) {
      const on = c?.action === a;
      b.classList.toggle('listening', on);
      b.lastChild.textContent = on ? (this.input.padState !== 'connected' ? 'Connect a controller' : a.stick ? 'Push a stick' : 'Press a button') : tokenName(s.bind[a.id]);
    }
  }
}

export function moveFocus(panel, step) {
  const all = [...panel.querySelectorAll('button, input, summary')].filter(b => !b.disabled && b.offsetParent && b.style.visibility !== 'hidden');
  const at = all.indexOf(document.activeElement), next = all[(at + step + all.length) % all.length] ?? all[0];
  focusOn(panel, next);
}
function focusOn(panel, next) {
  panel.querySelectorAll('.focus').forEach(b => b.classList.remove('focus'));
  next.focus({ preventScroll: true }); next.classList.add('focus');
  next.scrollIntoView({ block: next.type === 'range' ? 'center' : 'nearest' });
}

/** Moves over the buttons that stand side by side in a `.menu`, the way they look. Returns false in every other panel. */
export function moveGrid(panel, way) {
  if (!panel.querySelector('.menu') || !['up', 'down', 'left', 'right'].includes(way)) return false;
  const from = document.activeElement, mid = b => { const r = b.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; };
  if (!panel.contains(from) || from.tagName !== 'BUTTON') { moveFocus(panel, 1); return true; }
  const at = mid(from), side = way === 'left' || way === 'right', sign = way === 'left' || way === 'up' ? -1 : 1;
  const all = [...panel.querySelectorAll('button')].filter(b => b !== from && !b.disabled && b.offsetParent).map(b => { const m = mid(b); return { b, dx: m.x - at.x, dy: m.y - at.y }; });
  const same = o => Math.abs(o.dy) < 12, near = side ? all.filter(o => same(o) && o.dx * sign > 0) : all.filter(o => !same(o) && o.dy * sign > 0);
  near.sort((p, q) => (side ? Math.abs(p.dx) - Math.abs(q.dx) : Math.abs(p.dy) - Math.abs(q.dy) > 12 ? 1 : Math.abs(q.dy) - Math.abs(p.dy) > 12 ? -1 : Math.abs(p.dx) - Math.abs(q.dx)));
  if (near.length) focusOn(panel, near[0].b); else if (!side) moveFocus(panel, sign); // around from the last to the first
  return true;
}

/** Moves the focused slider one step. Returns false when nothing there slides. */
export function nudge(panel, dir) {
  const s = document.activeElement;
  if (!panel.contains(s) || s.type !== 'range') return false;
  dir > 0 ? s.stepUp() : s.stepDown();
  s.dispatchEvent(new Event('input'));
  return true;
}
