// The Tune screen: presets, sliders, live curves, export and import.
import { DEFAULTS, GROUPS, PRESETS, applyFlight, presetOf, respondAs, show, usePreset } from './feel.js';
import { exportText, importText } from './controls.js';

const el = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };
const NS = 'http://www.w3.org/2000/svg';

export class TuneMenu {
  constructor(root, input, changed) {
    Object.assign(this, { root, input, changed, rows: [], graphs: [] });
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

  row(set, i) {
    const value = el('output'), reset = el('button', { className: 'undo', textContent: 'Reset', ariaLabel: 'Reset ' + i.name, onclick: () => { this.tune[set][i.key] = DEFAULTS[set][i.key]; this.save(); } });
    const slider = el('input', { type: 'range', id: 'tune-' + i.key, min: i.min, max: i.max, step: i.step, ariaLabel: i.name });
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
      r.slider.valueAsNumber = v * r.i.scale;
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
    const mine = { gamepad: 'pad', touch: 'touch', keyboard: 'keys' }[this.input.device];
    this.groups.hover.before(this.groups[mine]);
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
