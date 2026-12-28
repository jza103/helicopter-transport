// The Tune screen: presets, sliders, live curves, export and import.
import { TOGGLES } from './menu.js';
import { DEFAULTS, GROUPS, PRESETS, applyFlight, presetOf, respondAs, show, usePreset } from './feel.js';
import { exportText, importText } from './controls.js';

const el = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };
const NS = 'http://www.w3.org/2000/svg';

const mine = device => ({ gamepad: ['triggers', 'pad'], touch: ['touch'], keyboard: ['keys'], vr: ['vr'] })[device];

export class TuneMenu {
  /** extras: per section, a function that makes one more button for it. */
  constructor(root, input, changed, extras = {}) {
    Object.assign(this, { root, input, changed, extras, rows: [], graphs: [] });
    this.presets = PRESETS.map(p => {
      const b = el('button', { id: 'preset-' + p.id, onclick: () => { usePreset(this.tune, p.id); this.save(); } }, el('b', { textContent: p.name }), el('span', { textContent: p.about }));
      return [b, p.id];
    });
    this.note = el('p', { className: 'note' });
    root.append(el('h3', { textContent: 'Flying presets' }), el('div', { className: 'presets' }, ...this.presets.map(p => p[0])), this.note, el('h3', { textContent: 'Sliders' }));
    this.groups = {};
    for (const g of GROUPS) {
      const box = el('details', { id: 'tune-' + g.id }, el('summary', { textContent: g.name }));
      if (g.curves) box.append(el('div', { className: 'curves' }, ...g.curves.map(([name, key]) => this.graph(name, key))));
      if (extras[g.id]) box.append(extras[g.id]());
      for (const i of g.items) box.append(this.row(g.set, i));
      box.append(el('button', { textContent: 'Reset this section', onclick: () => { for (const i of g.items) this.tune[g.set][i.key] = DEFAULTS[g.set][i.key]; this.save(); } }));
      this.groups[g.id] = box;
      root.append(box);
    }
    this.text = el('textarea', { id: 'settingsText', rows: 4, spellcheck: false, placeholder: 'Paste a settings export here to load it', ariaLabel: 'Settings export' });
    this.result = el('p', { className: 'note', role: 'status' });
    root.append(el('h3', { textContent: 'Save and share' }),
      el('p', { textContent: 'The export holds every slider, your buttons and your options. Send it to Claude to make it the default.' }),
      el('button', { id: 'exportBtn', className: 'gold', textContent: 'Copy settings', onclick: () => this.export() }), this.text,
      el('button', { id: 'importBtn', textContent: 'Load pasted settings', onclick: () => this.import() }), this.result);
    applyFlight(this.tune);
    this.refresh();
  }
  get tune() { return this.input.settings.tune; }

  row(set, i, id = 'tune-') {
    const value = el('output'), reset = el('button', { className: 'undo', textContent: 'Reset', ariaLabel: 'Reset ' + i.name, onclick: () => { this.tune[set][i.key] = DEFAULTS[set][i.key]; this.save(); } });
    const slider = el('input', { type: 'range', id: id + i.key, min: i.min, max: i.max, step: i.step, ariaLabel: i.name });
    slider.oninput = () => { this.tune[set][i.key] = slider.valueAsNumber / i.scale; this.save(); };
    this.rows.push({ set, i, value, reset, slider });
    return el('div', { className: 'tune' }, el('label', { htmlFor: slider.id, textContent: i.name }), value, reset, slider, el('p', { textContent: i.about }));
  }

  graph(name, key) {
    const svg = document.createElementNS(NS, 'svg'), part = (t, a) => { const e = document.createElementNS(NS, t); for (const k in a) e.setAttribute(k, a[k]); svg.append(e); return e; };
    svg.setAttribute('viewBox', '-4 -4 108 108');
    svg.setAttribute('role', 'img'); svg.setAttribute('aria-label', name + ' response curve');
    part('path', { d: 'M0 0V100H100', class: 'axis' }); part('path', { d: 'M0 100L100 0', class: 'straight' });
    this.graphs.push({ key, line: part('path', { class: 'curve' }), dot: part('circle', { r: 5, class: 'live' }) });
    return el('figure', {}, svg, el('figcaption', { textContent: name }));
  }

  save() { applyFlight(this.tune); this.changed(); this.refresh(); }

  refresh() {
    const id = presetOf(this.tune);
    for (const [b, p] of this.presets) b.setAttribute('aria-pressed', p === id);
    this.note.textContent = id === 'custom' ? 'You are using your own flying settings. Picking a preset replaces them.' : '';
    for (const r of this.rows) {
      const v = this.tune[r.set][r.i.key], text = show(r.i, v);
      if (r.value.textContent !== text) r.value.textContent = text;
      if (r.slider.valueAsNumber !== v * r.i.scale) r.slider.valueAsNumber = v * r.i.scale;
      r.reset.style.visibility = text === show(r.i, DEFAULTS[r.set][r.i.key]) ? 'hidden' : '';
    }
    for (const g of this.graphs) {
      let d = '';
      for (let n = 0; n <= 40; n++) d += `${n ? 'L' : 'M'}${n * 2.5} ${(100 - 100 * Math.min(1, respondAs(this.tune.feel, g.key, n / 40))).toFixed(1)}`;
      g.line.setAttribute('d', d);
    }
  }

  // Shows where your stick is on each curve right now.
  tick() {
    for (const g of this.graphs) {
      const v = this.input.raw[g.key];
      g.dot.style.display = v ? '' : 'none';
      if (v) { g.dot.setAttribute('cx', v * 100); g.dot.setAttribute('cy', 100 - 100 * Math.min(1, respondAs(this.tune.feel, g.key, v))); }
    }
  }

  open() {
    // The section for the controls in your hands comes first.
    this.groups.hover.before(...mine(this.input.device).map(id => this.groups[id]));
    this.result.textContent = '';
    this.refresh();
  }

  async export() {
    this.text.value = exportText(this.input.settings);
    try { await navigator.clipboard.writeText(this.text.value); this.result.textContent = 'Copied. Paste it into your chat with Claude.'; }
    catch { this.text.focus(); this.text.select(); this.result.textContent = 'Copying is blocked here. The text is selected above, so copy it yourself.'; }
  }
  import() {
    try {
      Object.assign(this.input.settings, importText(this.text.value));
      this.save(); this.result.textContent = 'Settings loaded.';
    } catch (e) { this.result.textContent = e.message; }
  }
}

/**
 * The same sliders in a small panel over the running game. A mouse or thumb works it
 * directly; on a controller the D-pad does, while everything else keeps flying.
 */
export class LivePanel {
  constructor(root, tuner, options) {
    Object.assign(this, { root, tuner, options, at: 0, picked: 0 });
    const step = (label, text, click) => el('button', { ariaLabel: label, textContent: text, onclick: click });
    this.title = el('b');
    this.close = el('button', { id: 'liveClose', textContent: 'Close', onclick: () => this.show(false) });
    this.head = el('div', { className: 'liveHead' }, step('Previous section', '◀', () => this.section(-1)), this.title, step('Next section', '▶', () => this.section(1)));
    this.note = el('p', { className: 'liveNote' });
    this.sections = [{ id: 'options', name: 'Options', box: el('div', {}, ...options.map(o => this.switch(o))) }];
    for (const g of GROUPS) {
      const box = el('div');
      if (g.curves) box.append(el('div', { className: 'curves' }, ...g.curves.map(([name, key]) => tuner.graph(name, key))));
      if (tuner.extras[g.id]) { const b = tuner.extras[g.id](); b.classList.add('live'); box.append(b); }
      for (const i of g.items) { const r = tuner.row(g.set, i, 'live-'); r.classList.add('live'); box.append(r); }
      this.sections.push({ id: g.id, name: g.name, box });
    }
    this.list = el('div', { className: 'rows' }, ...this.sections.map(s => s.box));
    root.append(this.head, this.list, el('div', { className: 'liveMove' }, step('Previous setting', '▲', () => this.pick(this.picked - 1)), step('Next setting', '▼', () => this.pick(this.picked + 1))), this.note, this.close);
    // Pointing at a setting selects it. Letting go hands the keyboard back to the helicopter.
    this.list.addEventListener('pointerdown', e => { const r = e.target.closest('button.live, div.live'); if (r) this.pick(this.rows.indexOf(r)); });
    root.addEventListener('pointerup', () => setTimeout(() => root.contains(document.activeElement) && document.activeElement.blur()));
    root.hidden = true;
    this.section(0);
  }
  switch(o) {
    const b = el('button', { className: 'live', onclick: () => { o.flip(); this.refresh(); } }, el('span', { textContent: o.name }), el('b'));
    (this.switches ??= []).push([b, o]);
    return b;
  }
  refresh() { for (const [b, o] of this.switches) b.lastChild.textContent = o.value(); }
  get open() { return !this.root.hidden; }
  get rows() { return [...this.sections[this.at].box.querySelectorAll('button.live, div.live')]; }

  show(on = !this.open) {
    if (on === this.open) return;
    this.root.hidden = !on;
    if (!on) return;
    // It opens on the section for the controls in your hands the first time.
    if (!this.used) { this.section(this.sections.findIndex(s => s.id === mine(this.tuner.input.device)[0])); this.used = true; }
    const pad = this.tuner.input.device === 'gamepad';
    this.note.textContent = pad ? 'D-pad up and down picks a setting, left and right changes it. D-pad trim is off while this is open.' : '';
    this.tuner.refresh(); this.refresh();
  }
  section(by) {
    const n = this.sections.length;
    this.rows.forEach(r => r.classList.remove('picked', 'shown'));
    this.at = (this.at + by + n) % n;
    this.sections.forEach((s, i) => { s.box.hidden = i !== this.at; });
    this.title.textContent = this.sections[this.at].name;
    this.pick(by && this.used ? -1 : 0);
    this.list.scrollTop = 0;
  }
  /** -1 is the section name at the top, so the D-pad can change section there. */
  pick(i) {
    const rows = this.rows;
    this.picked = i < -1 ? rows.length - 1 : i >= rows.length ? -1 : i;
    this.head.classList.toggle('picked', this.picked < 0);
    rows.forEach((r, n) => r.classList.toggle('picked', n === this.picked));
    rows.forEach((r, n) => r.classList.toggle('shown', n === Math.max(0, this.picked)));
    rows[this.picked]?.scrollIntoView({ block: 'nearest' });
  }
  move(m) {
    if (m === 'up') this.pick(this.picked - 1);
    if (m === 'down') this.pick(this.picked + 1);
    if (m !== 'left' && m !== 'right') return;
    const row = this.rows[this.picked], slider = row?.querySelector('input');
    if (!row) return this.section(m === 'left' ? -1 : 1);
    if (slider) { m === 'right' ? slider.stepUp() : slider.stepDown(); slider.dispatchEvent(new Event('input')); }
    else if (!this.tuner.extras[this.sections[this.at].id]) row.click(); // connecting a controller needs a real click
  }
}
/** The Controls switches, for the panel. */
export const switchesFor = (settings, save) => TOGGLES.map(([key, name, on = 'On', off = 'Off']) => ({ name, value: () => (settings[key] ? on : off), flip: () => { settings[key] = !settings[key]; save(); } }));
