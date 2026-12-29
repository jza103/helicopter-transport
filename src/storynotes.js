// Notes while playing the story. Each one remembers the moment it was written, and they never mix with the
// test results of the developer path. The rules come first, then the screen.
import { AIRCRAFT } from './aircraft.js';
import { flying, jobOf } from './jobs.js';
import { MAPS } from './maps.js';
import { numberOf } from './numbers.js';

/** Quick marks, for when typing is hard: with a controller or in the headset. */
export const FEELS = ['I like this', 'Confusing', 'Too hard', 'Broken'];
/** Where in the story the player is. `last` is the job finished just before. */
export const moment = (g, last, v) => ({ v, map: g.map, craft: g.craft, done: g.done.filter(id => flying(jobOf(id))).length, job: g.current?.id ?? null, last: g.current ? null : last ?? null });
export const isNote = n => !!(n.text?.trim() || n.feel);
/** The moment in words. */
export function momentText(n) {
  const named = id => `${numberOf(id)} ${jobOf(id).title}`;
  return [n.save && `“${n.save}”`, n.job && jobOf(n.job) ? `During ${named(n.job)}` : n.last && jobOf(n.last) ? `After ${named(n.last)}` : 'Between jobs', MAPS[n.map]?.name, AIRCRAFT[n.craft]?.name, `${n.done} ${n.done === 1 ? 'job' : 'jobs'} done`, `v${n.v}`].filter(Boolean).join(', ');
}
/** All story notes as text to send to Claude, oldest first. Empty when there are none. */
export function storyReport(notes) {
  const all = notes.filter(isNote);
  return all.length ? [`Helicopter Transport story notes, ${all.length}`, ...all.map((n, i) => `${i + 1}. ${momentText(n)}: ${[n.feel && `[${n.feel}]`, n.text?.trim().replace(/\s+/g, ' ')].filter(Boolean).join(' ')}`)].join('\n') : '';
}

const el = (tag, more = {}, ...inside) => { const e = Object.assign(document.createElement(tag), more); e.append(...inside); return e; };
export class StoryNotes {
  /** `app` lends the page's things: slot, now() for the moment, and copy(told) for sending everything. */
  constructor(list, app) { this.list = list; this.app = app; }
  get all() { return this.app.slot.get() ?? []; }
  /** Writes one note, found by its time. Another tab may have written too, so the rest is read afresh. */
  keep(n) {
    const all = this.all.filter(o => o.at !== n.at);
    if (isNote(n)) all.push(n);
    const ok = this.app.slot.set(all.sort((a, b) => a.at - b.at));
    this.told.textContent = !ok ? 'This browser could not save the note. Copy it before you close the page.' : isNote(n) ? 'Saved.' : '';
  }
  editor(n, fresh) {
    const words = el('textarea', { rows: fresh ? 4 : 2, value: n.text ?? '', placeholder: fresh ? 'What do you think right now?' : 'Empty notes are removed', ariaLabel: fresh ? 'New note' : `Note: ${momentText(n)}`, oninput: () => { n.text = words.value; this.keep(n); } });
    const marks = el('div', { className: 'choices' }, ...FEELS.map(f => {
      const b = el('button', { textContent: f, onclick: () => { n.feel = n.feel === f ? null : f; this.keep(n); [...marks.children].forEach(c => c.setAttribute('aria-pressed', c.textContent === n.feel)); } });
      b.setAttribute('aria-pressed', n.feel === f); return b;
    }));
    return [el('p', { className: 'note', textContent: momentText(n) }), words, marks];
  }
  /** `fresh`: with room for a new note, while the story is being played. */
  show(fresh) {
    const old = this.all.reverse();
    this.told = el('p', { className: 'note' }); this.told.setAttribute('role', 'status');
    this.list.replaceChildren(...(fresh ? this.editor({ at: Date.now(), ...this.app.now() }, true) : []), this.told,
      el('button', { onclick: () => this.app.copy(this.told) }, el('span', { textContent: 'Copy all my notes to send to Claude' })),
      ...(old.length ? [el('h3', { textContent: 'Earlier notes' })] : fresh ? [] : [el('p', { textContent: 'No story notes yet. They are written on the story path.' })]), ...old.flatMap(n => this.editor(n)));
    this.list.scrollTop = 0;
  }
}
