// The controls panel, and moving through any panel with a controller.
import { ACTIONS, defaults, tokenName, triggersHold, setTriggers } from './controls.js';

export const TOGGLES = [
  ['dpadPedals', 'D-pad left and right nudge the tail rotor, not the cyclic'],
  ['medalList', 'Show every medal target while flying'],
  ['slingView', 'Sling view, or a zoomed spotlight at night'],
  ['slingMirror', 'Sling view style. The sling view button also switches it', 'Mirror (realistic)', 'Game camera'],
  ['callout', 'Height, comfort and temperature beside the helicopter'],
  ['noseCue', 'Arrows show the nose when the camera looks another way'],
  ['invertX', 'Invert camera left and right'],
  ['invertY', 'Invert camera up and down'],
  ['cameraFollows', 'Controller: camera follows the nose by itself'],
  ['cockpitLevel', 'First person: keep the horizon level'],
  ['assistPad', 'Tail rotor assist on a controller'],
  ['assistOther', 'Tail rotor assist on touch and keyboard'],
  ['assistVR', 'VR: tail rotor assist'],
  ['vrLatch', 'VR: how you hold a control', 'Squeeze once to hold, again to let go', 'Keep squeezing'],
  ['vrLabels', 'VR: names of the buttons beside each control'],
  ['vrMirror', 'VR: mirror outside, to see under the helicopter', 'Turned to you', 'Folded away'],
  ['swapThumbs', 'Touch: cyclic on the left thumb'],
];

export class ControlsMenu {
  constructor(list, input, changed) {
    Object.assign(this, { list, input, changed });
    const row = (id, label) => {
      const b = document.createElement('button'), n = document.createElement('span'), v = document.createElement('b');
      b.id = 'set-' + id; n.textContent = label; b.append(n, v); list.append(b);
      return b;
    };
    const head = t => { const h = document.createElement('h3'); h.textContent = t; list.append(h); };
    head('Options');
    this.toggles = TOGGLES.map(([key, label, on = 'On', off = 'Off']) => { const b = row(key, label); b.onclick = () => { const s = input.settings; s[key] = !s[key]; this.save(); }; return [b, key, on, off]; });
    head('Controller buttons');
    this.swap = row('triggers', 'Triggers control');
    this.swap.onclick = () => { setTriggers(input.settings, triggersHold(input.settings) === 'pedals' ? 'collective' : 'pedals'); this.save(); };
    this.duals = [];
    this.dualButton(row('dualSense', 'DualSense trigger resistance'));
    this.pressure = row('pressure', 'DualSense trigger pressure'); this.pressure.lastChild.textContent = 'Adjust';
    input.dual.changed = () => this.show();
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
    this.reset = row('reset', 'Reset buttons and options');
    this.reset.onclick = () => { this.cancel(); Object.assign(input.settings, defaults(), { tune: input.settings.tune }); this.save(); };
    this.show();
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
  panel.querySelectorAll('.focus').forEach(b => b.classList.remove('focus'));
  next.focus({ preventScroll: true }); next.classList.add('focus');
  next.scrollIntoView({ block: next.type === 'range' ? 'center' : 'nearest' });
}

/** Moves the focused slider one step. Returns false when nothing there slides. */
export function nudge(panel, dir) {
  const s = document.activeElement;
  if (!panel.contains(s) || s.type !== 'range') return false;
  dir > 0 ? s.stepUp() : s.stepDown();
  s.dispatchEvent(new Event('input'));
  return true;
}
