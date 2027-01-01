// The codex screen: chapters of entries, and a page to read about one kind of work (codex.js).
import { CHAPTERS, entry, inChapter } from './codex.js';
import { drawTabs } from './devpanel.js';
import { inUnits } from './units.js';
import { MEDALS, isOpen, jobOf } from './jobs.js';

const el = (tag, more = {}, ...inside) => { const e = Object.assign(document.createElement(tag), more); e.append(...inside); return e; };
const row = (label, value, onclick) => el('button', { onclick }, el('span', { textContent: label }), el('b', { textContent: value }));

export class Codex {
  /** `app` is what the page lends: the saved progress, how a mission is named, and the way to the job board. */
  constructor(parts, app) { Object.assign(this, parts, { app, chapter: Object.keys(CHAPTERS)[0], reading: null, scrolled: 0 }); }

  /** The entries of a chapter. */
  show(chapter = this.chapter) {
    if (chapter !== this.chapter) this.scrolled = 0;
    const last = this.reading;
    Object.assign(this, { chapter, reading: null });
    this.title.textContent = 'Codex'; this.note.textContent = 'The real work behind each kind of mission.';
    this.tabs.hidden = false;
    drawTabs(this.tabs, Object.entries(CHAPTERS), chapter, id => { this.show(id); this.tabs.querySelector('[aria-pressed=true]').focus({ preventScroll: true }); });
    const cards = inChapter(chapter).map(e => el('button', { className: 'card', onclick: () => this.read(e.id) }, el('strong', { textContent: e.title }), el('span', { textContent: inUnits(e.short) })));
    this.list.replaceChildren(...cards);
    this.list.scrollTop = this.scrolled;
    (cards[inChapter(chapter).findIndex(e => e.id === last)] ?? cards[0]).focus({ preventScroll: true });
  }

  /** One entry, to read. */
  read(id) {
    const e = entry(id), g = this.app.game, head = textContent => el('h3', { textContent }), text = textContent => el('p', { textContent: inUnits(textContent) });
    if (!this.reading) this.scrolled = this.list.scrollTop;
    this.reading = id;
    this.title.textContent = e.title; this.note.textContent = inUnits(e.short); this.tabs.hidden = true;
    this.list.replaceChildren(head('In the real world'), ...e.real.map(text), head(e.storyName ?? 'A true example'), text(e.story), head('In this game'), text(e.game),
      ...e.jobs.map(jobOf).map(j => row(this.app.named(j), MEDALS[g.medals[j.id] ?? 0] || (isOpen(g, j) ? 'Open' : 'Locked'), () => this.app.job(j.id))),
      head('Sources'), ...e.links.map(([name, href]) => el('a', { textContent: name, href, target: '_blank', rel: 'noopener' })));
    this.list.scrollTop = 0;
    this.list.focus({ preventScroll: true }); // so the arrow keys scroll
  }

  /** From an entry to its chapter. Returns false when there is nothing to go back to. */
  back() { if (!this.reading) return false; this.show(); return true; }
}
