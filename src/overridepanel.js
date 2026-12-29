// The developer override screen: the mission in hand, earlier moments and the progress of a story save (rules in override.js and past.js).
import { AIRCRAFT } from './aircraft.js';
import { MEDALS } from './jobs.js';
import { countsLoads, giveCraft, lentCraft, phaseName, setValue, stagesOf, valuesOf } from './override.js';

const el = (tag, more = {}, ...inside) => { const e = Object.assign(document.createElement(tag), more); e.append(...inside); return e; };
const row = (label, value, onclick, more) => el('button', { onclick, ...more }, el('span', { textContent: label }), el('b', { textContent: value }));
const step = v => (Math.abs(v) >= 50 ? 10 : 1);
/** The rules' own name of a value, as words. */
const words = k => k.replace(/([A-Z])/g, ' $1').toLowerCase();
const clock = at => new Date(at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

export class OverridePanel {
  /** `app` lends the page's things: game, past, name of the save, act(text, change) which keeps the moment and then changes the game in hand, and the actions that fly on. */
  constructor(list, app) { this.list = list; this.app = app; this.many = this.open = false; }
  show(say = '') {
    const { app, list } = this, g = app.game, j = g.current, top = list.scrollTop, out = [], add = (...all) => out.push(...all), head = t => add(el('h3', { textContent: t })), again = t => this.show(t);
    this.told = el('p', { className: 'note', textContent: say || `Changes the save “${app.name}”. The moment before each change is kept, so you can go back.` }); this.told.setAttribute('role', 'status'); add(this.told);
    if (j) {
      head(app.named(j)); add(el('p', { textContent: g.brief ?? '' }));
      add(el('div', { className: 'choices' }, ...[1, 2, 3].map(m => el('button', { textContent: `Finish: ${MEDALS[m].toLowerCase()}`, onclick: () => app.finish(m) }))));
      if (countsLoads(g)) {
        const n = g.cargo.filter(c => c.delivered).length;
        if (n < g.cargo.length) add(row('Count the next load as delivered', `${n} of ${g.cargo.length}`, app.deliver));
        if (n) add(row('Take the last delivered load back', '', app.takeBack));
      }
      if (!g.inLesson && !g.walk && g.target()) add(row('Jump to the target', '', app.jump));
      add(row('Refuel and repair, load included', '', app.service), row('Start this mission over', '', app.again), row('Put this mission away for now', '', app.leave));
      const stages = stagesOf(g);
      if (stages.length) { head('Go to a part of this mission'); add(...stages.map(s => row(s.name, s.craft ? `Needs the ${s.craft}` : '', () => app.stage(s.id), { disabled: !!s.craft }))); }
    }
    const past = app.past.all, shown = this.many ? past : past.slice(0, 6);
    head('Go back to an earlier moment');
    add(...(past.length ? shown.map(m => row(m.text, clock(m.at), () => app.back(m.at))) : [el('p', { textContent: 'Moments collect here as you play.' })]));
    if (past.length > 6) add(row(this.many ? 'Show fewer' : 'Show all moments', String(past.length), () => { this.many = !this.many; again(); }));
    head('Progress of this save');
    add(row('Set any mission: medal, passed or not, open or locked', '', app.states));
    for (const [id, a] of Object.entries(AIRCRAFT)) if (id !== 'small') {
      const lent = lentCraft(g, id), own = g.owns(id) && !lent;
      add(row(a.name, own ? 'Yours' : lent ? 'Handed over' : 'Not yet', () => { app.act(`Before changing the ${a.name}`, g => giveCraft(g, id, !lent)); again(); }, { disabled: own || (lent && g.craft === id) }));
    }
    const values = valuesOf(g);
    if (values.length) {
      add(row('Values inside this mission', this.open ? 'Hide' : 'Show', () => { this.open = !this.open; again(); }));
      if (this.open) add(el('p', { textContent: 'The raw numbers and steps the rules use, for when nothing above helps. A value the mission cannot work with is refused.' }), ...values.map(v => this.value(v)));
    }
    list.replaceChildren(...out); list.scrollTop = say ? 0 : top;
  }
  value({ key, value, choices }) {
    const set = to => { let ok = false; this.app.act(`Before changing “${words(key)}”`, g => { ok = setValue(g, key, to); return ok; }); this.show(ok ? `${key === 'phase' ? 'The step' : words(key)} is now ${typeof to === 'number' ? Math.round(to * 100) / 100 : typeof to === 'boolean' ? (to ? 'on' : 'off') : phaseName(to)}.` : `The mission cannot work with that, so ${key === 'phase' ? 'the step' : words(key)} stays as it was.`); };
    if (choices) return el('div', { className: 'state' }, el('strong', { textContent: 'Step' }), ...choices.map(c => { const b = el('button', { textContent: phaseName(c), onclick: () => set(c) }); b.setAttribute('aria-pressed', c === value); return b; }));
    if (typeof value === 'boolean') return row(words(key), value ? 'On' : 'Off', () => set(!value));
    const field = el('input', { type: 'number', step: 'any', value: Math.round(value * 100) / 100, ariaLabel: words(key), onchange: () => { if (Number.isFinite(field.valueAsNumber)) set(field.valueAsNumber); } });
    return el('div', { className: 'state' }, el('strong', { textContent: `${words(key)}: ${Math.round(value * 100) / 100}` }), el('button', { textContent: `− ${step(value)}`, onclick: () => set(value - step(value)) }), field, el('button', { textContent: `+ ${step(value)}`, onclick: () => set(value + step(value)) }));
  }
}
