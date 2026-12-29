// Earlier moments of a story save, to go back to. No page code.
// The last moments of the mission in hand are whole copies of the game, kept until the page closes. The starts and ends of
// missions, and whatever the developer override changed, are also kept beside the save as saved games, so they outlive the page.
import { Game } from './game.js';
import { jobOf } from './jobs.js';
import { useWorld } from './world.js';

const KEEP = 20, STEPS = 12; // saved moments, and copies in memory

/** A copy of anything the rules hold: what pointed to the same thing still does. Things with rules inside, such as a pad, are shared. */
export function copyOf(v, seen = new Map()) {
  if (v === null || typeof v !== 'object') return v;
  if (seen.has(v)) return seen.get(v);
  if (v instanceof Set) { const s = new Set(); seen.set(v, s); for (const o of v) s.add(copyOf(o, seen)); return s; }
  if (v instanceof Map) { const m = new Map(); seen.set(v, m); for (const [k, o] of v) m.set(copyOf(k, seen), copyOf(o, seen)); return m; }
  if (!(v instanceof Game) && Object.values(v).some(o => typeof o === 'function')) return v;
  const to = Array.isArray(v) ? [] : Object.create(Object.getPrototypeOf(v)); seen.set(v, to);
  for (const k of Object.keys(v)) to[k] = copyOf(v[k], seen);
  return to;
}
/** A copy of a whole game, ready to be flown. */
export function twin(g) { const t = copyOf(g); t.events = []; useWorld(t.place.world); return t; }

/** Changes whenever the mission in hand gets a step further, or another one begins. */
export function stepOf(g) {
  const f = g.field ?? {}, plain = v => (typeof v === 'object' ? '' : v);
  return [g.map, g.current?.id, g.cargo.filter(c => c.delivered).length, g.tour, g.stop, g.aboard, ...['phase', 'story', 'stop', 'n', 'at', 'goal', 'lap', 'leg', 'safe', 'found', 'cat', 'box'].map(k => plain(f[k]))].join();
}

export class Past {
  /** `slot` keeps the saved moments of the save in hand. */
  constructor(slot) { this.slot = slot; this.live = []; this.step = null; this.job = null; }
  /** Every moment, newest first: { at, text, live } with `live` when it is the exact moment and not only the progress. */
  get all() {
    const saved = this.slot.get() ?? [], exact = new Set(this.live.map(m => m.at));
    return [...saved.filter(m => !exact.has(m.at)), ...this.live].sort((a, b) => b.at - a.at).map(({ at, text, game }) => ({ at, text, live: !!game }));
  }
  /** Keeps this moment. `lasting` ones outlive the page. */
  mark(g, text, lasting = true) {
    const at = Math.max(Date.now(), (this.all[0]?.at ?? 0) + 1);
    this.live.push({ at, text, game: copyOf(g) }); this.live = this.live.slice(-STEPS);
    if (lasting) this.slot.set([...this.slot.get() ?? [], { at, text, save: copyOf(g).save() }].slice(-KEEP));
  }
  /** Forgets the moment kept last, when nothing changed after all. */
  drop() { const m = this.live.pop(); if (m) this.slot.set((this.slot.get() ?? []).filter(o => o.at !== m.at)); }
  /** Called all the time: notices by itself when a mission starts, gets a step further or ends. */
  watch(g) {
    const step = stepOf(g);
    if (step === this.step || g.crashed || g.test) return;
    const job = g.current?.id ?? null, first = this.step === null, was = this.job; this.step = step; this.job = job;
    if (job !== was || first) { if (job) this.mark(g, `${g.current.title}: the start`, !first); else if (was) this.mark(g, `After ${jobOf(was).title}`); }
    else if (job) this.mark(g, `${g.current.title}: ${short(g.brief)}`, false);
  }
  /** The game at that moment. The moments after it stay in the list. */
  back(at) {
    const live = this.live.find(m => m.at === at), saved = (this.slot.get() ?? []).find(m => m.at === at);
    if (!live && !saved) return null;
    const g = live ? twin(live.game) : new Game(saved.save);
    if (live && !g.heli.grounded) g.held = true; // it waits for a control
    this.settle(g); return g;
  }
  /** Another game is in hand on purpose, so it is no step forward. */
  settle(g) { this.step = stepOf(g); this.job = g.current?.id ?? null; }
}
const short = t => { t = String(t ?? '').replace(/\s+/g, ' '); return t.length < 70 ? t : `${t.slice(0, 66).replace(/\s\S*$/, '')} …`; };
