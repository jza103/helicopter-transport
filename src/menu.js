// The controls panel, and moving through any panel with a controller.
import { ACTIONS, defaults, tokenName, triggersHold, setTriggers } from './controls.js';
import { CHOICES, cleanUnits, nextSet, nextUnit, setName } from './units.js';
import { CYCLICS, nextCyclic } from './cockpit.js';
import { drawTabs } from './devpanel.js';

/** The tabs of the Controls screen, which are also the first pages of the settings while flying: switches, choices that go round (`cycles`), and slider groups of feel.js. */
export const SECTIONS = [
  { id: 'general', name: 'General', units: true, groups: ['messages', 'slingview'], toggles: [
    ['realCenter', 'Cyclic in the middle', 'As in a real helicopter', 'Holds you about level'],
    ['medalList', 'Show every medal target while flying'],
    ['slingView', 'Sling view, or a zoomed spotlight at night'],
    ['slingMirror', 'Sling view style. The sling view button also switches it', 'Mirror (realistic)', 'Game camera'],
    ['callout', 'Height, comfort and temperature beside the helicopter'],
    ['autoFuel', 'Fill the tank after every landing at a fuel crew'],
    ['noseCue', 'Arrows show the nose when the camera looks another way'],
    ['cockpitLevel', 'First person: keep the horizon level'],
    ['invertX', 'Invert camera left and right'],
    ['invertY', 'Invert camera up and down'],
  ] },
  { id: 'controller', name: 'Controller', groups: ['pad', 'triggers'], toggles: [
    ['assistPad', 'Tail rotor assist'],
    ['dpadPedals', 'D-pad left and right nudge the tail rotor, not the cyclic'],
    ['cameraFollows', 'Camera follows the nose by itself'],
  ] },
  { id: 'touch', name: 'Touch, keys', groups: ['touch', 'keys'], toggles: [
    ['assistOther', 'Tail rotor assist'],
    ['swapThumbs', 'Touch: cyclic on the left thumb'],
  ] },
  { id: 'vr', name: 'VR', groups: ['vr', 'vrlever', 'vrmore'], cycles: [
    ['vrCyclic', 'Letting go of the cyclic', CYCLICS, nextCyclic],
  ], toggles: [
    ['vrWrist', 'Cyclic follows', 'Turning your wrist', 'Moving your hand'],
    ['vrLatch', 'How you hold a control', 'Squeeze once to hold, again to let go', 'Keep squeezing'],
    ['assistVR', 'Tail rotor assist'],
    ['vrSnap', 'On foot: turning', 'In steps', 'Smooth'],
    ['vrLabels', 'Names of the buttons beside each control'],
    ['vrTablet', 'Tablet beside the panel while flying. Menus always open on it', 'Shown', 'Put away'],
    ['vrFollow', 'Filming: the camera follows the story once it is in the picture', 'Follows', 'By hand only'],
    ['vrMirror', 'Mirror outside, to see under the helicopter', 'Turned to you', 'Folded away'],
  ] },
];
/** The section for what the player holds. */
export const sectionFor = device => ({ gamepad: 'controller', vr: 'vr' })[device] ?? 'touch';

export class ControlsMenu {
  /** note: the line that says whether a controller is connected. */
  constructor(list, tabs, note, input, changed) {
    Object.assign(this, { list, tabs, input, changed });
    let box;
    const row = (id, label) => {
      const b = document.createElement('button'), n = document.createElement('span'), v = document.createElement('b');
      b.id = 'set-' + id; n.textContent = label; b.append(n, v); box.append(b);
      return b;
    };
    const head = t => { const h = document.createElement('h3'); h.textContent = t; box.append(h); };
    this.toggles = []; this.units = []; this.boxes = {}; this.duals = [];
    for (const s of SECTIONS) {
      box = this.boxes[s.id] = Object.assign(document.createElement('div'), { className: 'rows' }); list.append(box);
      if (s.id === 'controller') box.append(note);
      for (const [key, label, names, next] of s.cycles ?? []) { const b = row(key, label); b.onclick = () => { const s = input.settings; s[key] = next(s[key]); this.save(); }; this.units.push([b, s => names[s[key]]]); }
      for (const [key, label, on = 'On', off = 'Off'] of s.toggles) { const b = row(key, label); b.onclick = () => { const s = input.settings; s[key] = !s[key]; this.save(); }; this.toggles.push([b, key, on, off]); }
      if (s.units) {
        head('Units'); const unit = (id, name, value, change) => { const b = row(id, name); b.onclick = () => { change(input.settings); this.save(); }; this.units.push([b, value]); };
        unit('units', 'All units', s => setName(s.units), s => { s.units = nextSet(s.units); });
        for (const [k, c] of Object.entries(CHOICES)) unit('unit-' + k, c.name, s => c.list[s.units[k]][0], s => { s.units[k] = nextUnit(s.units, k); });
      }
      if (s.id !== 'controller') continue;
      this.swap = row('triggers', 'Triggers control');
      this.swap.onclick = () => { setTriggers(input.settings, triggersHold(input.settings) === 'pedals' ? 'collective' : 'pedals'); this.save(); };
      this.dualButton(row('dualSense', 'DualSense trigger resistance'));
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
    input.dual.changed = () => this.show();
    this.pick('general');
  }
  /** Puts each device's sliders under its switches, and a way back to the defaults under those. */
  adopt(tuner) {
    this.tuner = tuner;
    for (const s of SECTIONS) {
      for (const id of s.groups) { tuner.groups[id].open = true; this.boxes[s.id].append(tuner.groups[id]); }
      this.boxes[s.id].append(Object.assign(document.createElement('button'), { id: 'reset-' + s.id, textContent: `Reset everything under ${s.name}`, onclick: () => this.reset(s) }));
    }
    this.show();
  }
  reset(section) {
    this.cancel(); const s = this.input.settings, fresh = defaults();
    for (const [key] of [...section.toggles, ...section.cycles ?? []]) s[key] = fresh[key];
    if (section.units) s.units = cleanUnits();
    if (section.id === 'controller') s.bind = fresh.bind;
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
  save() { this.changed(); this.show(); }
  show() {
    const s = this.input.settings, c = this.input.capture;
    for (const [b, key, on, off] of this.toggles) { b.lastChild.textContent = s[key] ? on : off; b.setAttribute('aria-pressed', s[key]); }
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
