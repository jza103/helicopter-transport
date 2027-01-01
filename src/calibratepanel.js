// The screen of the VR calibration guide: the list of tests, what to do now, and the results with their suggestions. In the
// headset the tablet shows it.
import { STEPS } from './calibrate.js';
import { GROUPS, show } from './feel.js';
import { nameOf } from './presets.js';
import { inUnits } from './units.js';

const el = (tag, more) => Object.assign(document.createElement(tag), more);
const item = key => GROUPS.flatMap(g => g.items).find(i => i.key === key);

export class CalibratePanel {
  /** box: where it goes. guide: the Calibration. state: 'vr', 'foot' or 'page'. */
  constructor(box, guide, state) { Object.assign(this, { box, guide, state }); }
  /** Draws it again when something has changed. */
  refresh() {
    const g = this.guide, key = [this.state(), g.phase, g.at, g.step && g.takes(), Object.entries(g.used), g.plain, g.input.settings.vrPreset].join('|'); if (key === this.seen) return; this.seen = key;
    const state = this.state(), p = text => el('p', { textContent: inUnits(text) }), out = [];
    const button = (name, about, click, pressed) => { const b = el('button', { onclick: () => { click(); this.refresh(); } }); b.append(el('strong', { textContent: inUnits(name) })); if (about) b.append(el('small', { textContent: inUnits(about) })); if (pressed !== undefined) b.setAttribute('aria-pressed', pressed); return b; };
    const standard = () => (g.plain ? [] : [button(g.input.settings.vrPreset === 'standard' ? 'Put the standard settings back' : `Put the preset ${nameOf(g.input.settings.vrPreset)} back`, 'Sensitivity, dead zones and smoothing of all three controls. The heights stay.', () => g.standard())]);
    const list = () => STEPS.map((s, i) => button(s.name, g.data[s.id] ? 'Done. Press to do it again.' : '', () => g.open(i)));
    if (state !== 'vr') out.push(p(state === 'foot' ? 'Get back in the helicopter first. The guide needs your hands on the controls.' : 'This guide measures your hands on the VR controls, so open it in the headset: Fly in VR, then Menu, Settings, VR calibration guide.'));
    else if (g.phase === 'home') out.push(p('Eight tests, about fifteen minutes. You can stop anywhere, and do each by itself. They measure your own hands and then say whether the controls are too sensitive, not sensitive enough, or fine and a matter of practice. Your flight waits as it is, and only the height of the controls changes before you agree.'), button('Start with the first test', '', () => g.open(0, true)), ...standard(), ...(Object.keys(g.data).length ? [button('Results so far', '', () => { g.phase = 'result'; })] : []), el('h3', { textContent: 'Or one test' }), ...list());
    else if (g.phase === 'result') {
      const all = g.findings(), more = all.filter(x => x.key);
      out.push(el('h3', { textContent: 'What your hands say' }), p(!all.length ? 'Nothing measured yet.' : more.length ? 'Press a suggestion to use it. Press it again to go back. Then fly for a while before you judge it.' : 'Your settings suit you. What helps now is practice: Pause, then Practice area.'));
      if (more.some(x => !g.isUsed(x))) out.push(button('Use all suggestions', '', () => more.forEach(x => g.use(x, true))));
      for (const x of all) { out.push(el('h3', { textContent: x.name }), p(x.text)); if (x.key) { const i = item(x.key), on = g.isUsed(x); out.push(button(on ? `In use: ${show(i, x.to)}` : `Use ${show(i, x.to)}`, `It was ${show(i, x.from)}`, () => g.use(x), on)); } }
      out.push(...standard());
      out.push(el('h3', { textContent: 'Test again' }), button('The whole guide', '', () => g.open(0, true)), ...list());
    } else {
      const s = g.step, needs = g.takes(); out.push(el('h3', { textContent: `${g.at + 1} of ${STEPS.length}: ${s.name}` }), p(s.about));
      if (s.id !== 'rest') out.push(p(g.phase === 'run' ? 'Running. Watch the sign in front of you.' : needs || 'Ready. Press A or X on a controller to start.'));
      out.push(button(g.all ? 'Skip this test' : 'Stop this test', '', () => g.skip()), button('All tests', '', () => g.home()));
      if (Object.keys(g.data).length) out.push(button('Results so far', '', () => { g.home(); g.phase = 'result'; }));
    }
    this.box.replaceChildren(...out); this.box.scrollTop = 0;
  }
}
