// The saves: any number of stories from the beginning, and the developer path with everything open.
// No page code. `slot(key)` gives { get, set } on whatever keeps the saves, so the tests can use a plain object.
import { Game } from './game.js';
import { JOBS, flying, jobOf } from './jobs.js';

export const PATHS = {
  story: { name: 'Story', about: 'The game from the beginning. Jobs open one after another, and you can leave notes on the way.' },
  dev: { name: 'Developer', about: 'Every job, map and helicopter is open, with test flights and the developer tools.' },
};

const NAME = 40; // letters in the name of a save
const FIRST = { at: 1, next: 2, all: [{ id: 1, name: 'Story 1' }] };

export class Paths {
  constructor(slot, key) {
    this.slot = slot; this.key = key;
    // The developer path keeps the place where every build before v0.59 saved, and the first story the place of v0.59, so nothing has to be moved.
    this.dev = slot(key); this.which = slot(key + '-path'); this.index = slot(key + '-story-list'); this.bin = slot(key + '-story-bin');
    this.id = this.list.at; // the story in hand, in this tab
    this.at = this.which.get();
    if (this.at in PATHS) return;
    const old = this.dev.get(), notes = slot(key + '-tests').get(), copy = slot(key + '-copy');
    // A save from before the paths. A copy of it and of the test notes is put aside once and never touched again.
    if ((old || notes) && !copy.get()) copy.set({ save: old, tests: notes, before: slot(key + '-before').get() });
    if (old) this.dev.set({ ...old, openAll: true });
    this.to(old || notes ? 'dev' : 'story');
  }
  /** The stories: { at: the one played last, next: the number for a new one, all: [{ id, name }] }. Another tab may change them, so they are read afresh. */
  get list() { const l = this.index.get(); return l?.all?.length ? l : structuredClone(FIRST); }
  storyAt(id) { return this.slot(id === 1 ? this.key + '-story' : `${this.key}-story-${id}`); }
  /** Where the earlier moments of a story are kept (past.js). */
  pastAt(id = this.id) { return this.slot(`${this.key}-story-past-${id}`); }
  get story() { return this.at === 'story'; }
  /** Where the save in hand is. */
  get store() { return this.story ? this.storyAt(this.id) : this.dev; }
  nameOf(id = this.id) { return this.list.all.find(s => s.id === id)?.name ?? `Story ${id}`; }
  /** What the save in hand is called. */
  get name() { return this.story ? this.nameOf() : PATHS.dev.name; }
  to(at, id = this.id) {
    this.at = at; this.which.set(at);
    if (at === 'story') { this.id = id; this.index.set({ ...this.list, at: id }); }
  }
  /** The saved game in hand. A new story begins by teaching the student, a new developer path in free flight. */
  game() {
    const s = this.store.get(), g = new Game(s);
    if (!s) { if (this.story) g.pick('student'); else { g.openAll = true; g.startFree(); } g.events = []; }
    return g;
  }
  saveOf(at, id = this.id) { return (at === 'dev' ? this.dev : this.storyAt(id)).get(); }
  begun(at, id) { return !!this.saveOf(at, id); }
  /** How far a save is, in one line. */
  progress(at, id) {
    const s = this.saveOf(at, id), all = JOBS.filter(flying), j = jobOf(s?.job);
    return s ? `${all.filter(j => s.done?.includes(j.id)).length} of ${all.length} jobs done${j ? `. Now: ${j.title}` : ''}.` : 'Not started yet.';
  }
  /** Adds a story, empty or with a saved game in it. Returns its number, or null when the browser has no room for it. */
  add(name, save = null) {
    const l = this.list, id = l.next, taken = new Set(l.all.map(s => s.name)); let n = tidy(name) || `Story ${id}`;
    for (let i = 2, base = n; taken.has(n); i++) n = `${base.slice(0, NAME - 4)} ${i}`;
    if (save && !this.storyAt(id).set(save)) return null;
    if (!this.index.set({ ...l, next: id + 1, all: [...l.all, { id, name: n }] })) { this.storyAt(id).set(null); return null; }
    return id;
  }
  copy(id) { const s = this.saveOf('story', id); return s && this.add(`${this.nameOf(id).slice(0, NAME - 6)}, copy`, s); }
  rename(id, name) { const l = this.list; l.all.find(s => s.id === id).name = tidy(name) || `Story ${id}`; return this.index.set(l); }
  /** Takes a story off the list. The last one taken off can be brought back. The one in hand stays. */
  remove(id) {
    const l = this.list; if (id === this.id || l.all.length < 2) return false;
    const save = this.saveOf('story', id);
    if (save && !this.bin.set({ name: this.nameOf(id), save })) return false;
    this.index.set({ ...l, at: this.id, all: l.all.filter(s => s.id !== id) }); this.storyAt(id).set(null); this.pastAt(id).set(null);
    return true;
  }
  get removed() { return this.bin.get()?.name ?? null; }
  bringBack() { const b = this.bin.get(), id = b && this.add(b.name, b.save); if (id) this.bin.set(null); return id; }

  /** Everything worth keeping, for a file outside the browser. */
  backup(version, when = new Date()) {
    const get = k => this.slot(`${this.key}-${k}`).get();
    return { game: GAME, version, when: when.toISOString(), stories: this.list.all.map(({ id, name }) => ({ name, save: this.saveOf('story', id) })).filter(s => s.save), dev: this.dev.get(), tests: get('tests') ?? {}, notes: get('story-notes') ?? [], controls: get('controls') };
  }
  /** Brings a backup in beside what is here, and never writes over anything. Returns what happened, or null when it is no backup. */
  restore(b) {
    if (b?.game === RESCUE) b = rescued(b, this.key);
    if (b?.game !== GAME || !Array.isArray(b.stories)) return null;
    const out = { stories: 0, notes: 0, results: 0, dev: false, controls: false, failed: 0 }, own = k => this.slot(`${this.key}-${k}`), day = String(b.when ?? '').slice(0, 10);
    const sound = s => { try { return Array.isArray(s?.done) && !!new Game(s).save(); } catch { return false; } };
    const world = JSON.stringify(this.list.all.map(s => this.saveOf('story', s.id)));
    for (const s of b.stories) {
      if (!sound(s?.save)) { out.failed++; continue; }
      if (world.includes(JSON.stringify(s.save))) { out.same = (out.same ?? 0) + 1; continue; } // it is here already
      this.add(`${tidy(s.name).slice(0, NAME - 12)}, ${day}`, s.save) ? out.stories++ : out.failed++;
    }
    const notes = own('story-notes').get() ?? [], fresh = (Array.isArray(b.notes) ? b.notes : []).filter(n => typeof n?.at === 'number' && !notes.some(o => o.text === n.text && o.feel === n.feel && Math.abs(o.at - n.at) < 1));
    for (const n of fresh) while (notes.some(o => o.at === n.at)) n.at += 0.001; // written on after the backup, so both are kept
    if (fresh.length) own('story-notes').set([...notes, ...fresh].sort((x, y) => x.at - y.at)) ? out.notes = fresh.length : out.failed++;
    const tests = own('tests').get() ?? {}, more = Object.entries(b.tests && typeof b.tests === 'object' ? b.tests : {}).filter(([k, r]) => !(k in tests) && r && typeof r === 'object');
    if (more.length) own('tests').set({ ...tests, ...Object.fromEntries(more) }) ? out.results = more.length : out.failed++;
    if (!this.dev.get() && sound(b.dev)) out.dev = !!this.dev.set(b.dev);
    if (!own('controls').get() && b.controls) out.controls = !!own('controls').set(b.controls);
    return out;
  }
}
const GAME = 'helicopter-transport backup', RESCUE = 'helicopter-transport rescue';
/** What the page saved when the game would not start, everything as it was stored, turned into a backup. */
function rescued(b, key) {
  const raw = { ...b.raw }, read = k => { try { return JSON.parse(raw[k]) ?? null; } catch { return null; } };
  return { ...new Paths(k => ({ get: () => read(k), set: v => { if (v) raw[k] = JSON.stringify(v); else delete raw[k]; return true; } }), key).backup('', new Date(b.when ?? 0)) };
}
const tidy = t => String(t ?? '').replace(/\s+/g, ' ').trim().slice(0, NAME);
const count = (n, one, all) => `${n} ${n === 1 ? one : all}`;
/** What a restore brought, in words. */
export function restored(o) {
  if (!o) return 'That is not a backup of this game.';
  const got = [o.stories && count(o.stories, 'story save', 'story saves'), o.dev && 'the developer path', o.notes && count(o.notes, 'story note', 'story notes'), o.results && count(o.results, 'test result', 'test results'), o.controls && 'your control settings'].filter(Boolean);
  return `${got.length ? `Added ${got.join(', ')}. Nothing here was written over.` : 'Everything in that backup is here already.'}${o.failed ? ` ${count(o.failed, 'part', 'parts')} could not be read or saved.` : ''}`;
}
