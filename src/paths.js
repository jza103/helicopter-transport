// The two paths, each with its own save: the story from the beginning, and the developer path with everything open.
// No page code. `slot(key)` gives { get, set } on whatever keeps the saves, so the tests can use a plain object.
import { Game } from './game.js';
import { JOBS, flying, jobOf } from './jobs.js';

export const PATHS = {
  story: { name: 'Story', about: 'The game from the beginning. Jobs open one after another, and you can leave notes on the way.' },
  dev: { name: 'Developer', about: 'Every job, map and helicopter is open, with test flights and the developer tools.' },
};

export class Paths {
  constructor(slot, key) {
    // The developer path keeps the place where every build before v0.59 saved, so nothing has to be moved.
    this.saves = { dev: slot(key), story: slot(key + '-story') }; this.which = slot(key + '-path');
    this.at = this.which.get();
    if (this.at in PATHS) return;
    const old = this.saves.dev.get(), notes = slot(key + '-tests').get(), copy = slot(key + '-copy');
    // A save from before the paths. A copy of it and of the test notes is put aside once and never touched again.
    if ((old || notes) && !copy.get()) copy.set({ save: old, tests: notes, before: slot(key + '-before').get() });
    if (old) this.saves.dev.set({ ...old, openAll: true });
    this.to(old || notes ? 'dev' : 'story');
  }
  get story() { return this.at === 'story'; }
  /** Where the path in hand is saved. */
  get store() { return this.saves[this.at]; }
  to(at) { this.at = at; this.which.set(at); }
  /** The saved game of the path in hand. A new story begins by teaching the student, a new developer path in free flight. */
  game() {
    const s = this.store.get(), g = new Game(s);
    if (!s) { if (this.story) g.pick('student'); else { g.openAll = true; g.startFree(); } g.events = []; }
    return g;
  }
  begun(at) { return !!this.saves[at].get(); }
  /** How far a path is, in one line. */
  progress(at) {
    const s = this.saves[at].get(), all = JOBS.filter(flying), j = jobOf(s?.job);
    return s ? `${all.filter(j => s.done?.includes(j.id)).length} of ${all.length} jobs done${j ? `. Now: ${j.title}` : ''}.` : 'Not started yet.';
  }
}
