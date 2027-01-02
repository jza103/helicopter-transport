// The Developer tools screens: rate the mission in hand, shortcuts, test switches and mission states.
import { AIRCRAFT } from './aircraft.js';
import { suited, wing } from './craftmedals.js';
import { findOf, findsOn } from './findlist.js';
import { JOBS, MEDALS, jobOf } from './jobs.js';
import { MAPS, MAP_IDS } from './maps.js';
import { byNumber, checkOf, numberOf } from './numbers.js';
import { RESULT, TESTED, testedOf, nextFlight, nextUntested, report, setMedal, setWing } from './devtools.js';
import { setState, stateOf, unlock } from './override.js';
import { SCENARIOS, codeOf } from './scenarios.js';
import { VERSION } from './version.js';

const el = (tag, more = {}, ...inside) => { const e = Object.assign(document.createElement(tag), more); e.append(...inside); return e; };
const row = (label, value, onclick) => el('button', { onclick }, el('span', { textContent: label }), el('b', { textContent: value }));
const SPEEDS = [1, 2, 4, 0.5, 0.25];
/** The tabs over the missions: every map, then flight school. */
const TABS = [...MAP_IDS.map(id => [id, MAPS[id].name]), ['school', 'Flight school'], ['license', 'License course']];
export const tabOf = j => (j.course ? 'license' : j.kind === 'lesson' || j.drill ? 'school' : j.map);
export function drawTabs(box, tabs, at, pick) {
  box.replaceChildren(...tabs.map(([id, name]) => { const b = el('button', { textContent: name, onclick: () => pick(id) }); b.setAttribute('aria-pressed', id === at); return b; }));
}

export class DevPanel {
  /** `app` is what the page lends: the game in hand, the saved progress, switches and actions. */
  constructor(parts, app) { Object.assign(this, parts, { app, results: app.tests.get() ?? {}, tab: 'valley', speed: 1, numbers: app.prefs.get()?.numbers ?? true }); }

  /** The mission being tested: the one in hand, or the one just finished. */
  get mission() {
    const g = this.app.game, s = g.test && SCENARIOS.find(s => s.id === g.test);
    // A flying skill borrows a mission for its setting, so rating that mission would be wrong.
    if (s && (findOf(s.id) || s.drill)) return testedOf(s.id);
    if (s) return codeOf(s).startsWith(numberOf(s.job)) ? jobOf(s.job) : null;
    return g.current ?? jobOf(this.last) ?? null;
  }
  /** Called as the game goes on, so a finished mission can still be rated. */
  notice(g) { if (g.current && !g.test) this.last = g.current.id; }
  /** What stands before a title on every screen. */
  named(j) { return this.numbers ? `${numberOf(j.id)} · ${j.title}` : j.title; }
  /** What runs differently from a normal game, for the corner of the screen. */
  get marks() { const g = this.app.game, o = g.options; return [this.app.paths.story ? 'story' : 'developer', g.test && !g.drill && `test ${codeOf(g.test)}`, this.speed !== 1 && `speed × ${this.speed}`, !o.fuel && 'no fuel burn', !o.damage && 'no damage'].filter(Boolean).map(t => ` · ${t}`).join(''); }
  verdictOn(id) { return RESULT(this.results[numberOf(id)]); }

  rate(change) {
    const n = numberOf(this.mission.id), g = this.app.game, r = { ok: null, note: '', ...this.results[n], ...change };
    if (RESULT(r)) this.results[n] = { ...r, v: VERSION, code: g.test ? codeOf(g.test) : String(n), craft: g.craft }; else delete this.results[n];
    this.app.tests.set(this.results);
  }

  show(keep) {
    const { app, list } = this, g = app.game, j = this.mission, top = keep ? list.scrollTop : 0, at = keep ? [...list.querySelectorAll('button')].indexOf(document.activeElement) : -1, again = () => this.show(true);
    list.replaceChildren();
    const add = (...all) => list.append(...all.filter(Boolean)), head = t => add(el('h3', { textContent: t }));
    const next = nextUntested(this.results, j?.id), more = j && g.test ? nextFlight(g.test, j.id) : null, tested = TESTED.filter(j => this.results[numberOf(j.id)]?.ok != null).length;

    if (j) {
      const r = this.results[numberOf(j.id)] ?? {}, choice = (text, ok) => { const b = el('button', { textContent: text, onclick: () => { this.rate({ ok: r.ok === ok ? null : ok }); again(); } }); b.setAttribute('aria-pressed', r.ok === ok); return b; };
      add(el('h3', { textContent: `${g.test ? codeOf(g.test) : numberOf(j.id)} · ${j.title}` }), el('p', { textContent: checkOf(j.id) }), el('div', { className: 'choices' }, choice('Works', true), choice('Needs work', false)));
      add(el('textarea', { id: 'devNote', rows: 2, placeholder: 'Your notes on this mission', ariaLabel: `Notes on mission ${numberOf(j.id)}`, value: r.note ?? '', oninput: e => { this.rate({ note: e.target.value }); } }));
    }
    head('Test flights');
    if (more) add(row('Next part of this mission', codeOf(more), () => app.test(more.id)));
    add(next && row(`Next untested: ${testedOf(next.of).title}`, String(numberOf(next.of)), () => app.test(next.id)));
    add(row('All test flights', '', app.tests.open));
    this.told = el('p', { className: 'note' }); this.told.setAttribute('role', 'status');
    add(row('Copy my results to send to Claude', `${tested} of ${TESTED.length} tested`, () => this.copy()), this.told);
    add(row('Read my story notes', String(app.notes().length || ''), app.readNotes));

    if (g.current) {
      head('This mission');
      add(g.target() && !g.inLesson && !g.walk && row('Jump to the target', '', app.jump), row('Start it over', '', app.again), row('Refuel and repair, load included', '', app.service));
      if (!g.drill) add(el('div', { className: 'choices' }, ...[1, 2, 3].map(m => el('button', { textContent: `Finish: ${MEDALS[m].toLowerCase()}`, onclick: () => app.finish(m) }))));
    }
    if (j?.find && !g.finds.includes(j.id)) { head('This hidden thing'); add(row('Jump close to it', '', app.jump), row('Start it over', '', app.again)); }
    head('While you test');
    const flip = (label, on, change) => add(row(label, on ? 'On' : 'Off', () => { change(); again(); }));
    add(row('Game speed', `× ${this.speed}`, () => { this.speed = SPEEDS[(SPEEDS.indexOf(this.speed) + 1) % SPEEDS.length]; again(); }));
    flip('Fuel burn', app.options.fuel, () => app.flip('fuel'));
    flip('Damage and wear', app.options.damage, () => app.flip('damage'));
    flip('Mission numbers on every screen', this.numbers, () => { this.numbers = !this.numbers; app.prefs.set({ numbers: this.numbers }); });
    head('Saved progress');
    add(row('Set what is passed, and medals', '', app.states));
    if (app.backup.get()) add(row('Undo: progress as it was before the tools', '', () => { app.restore(); again(); }));
    list.scrollTop = top; if (at >= 0) [...list.querySelectorAll('button')][at]?.focus({ preventScroll: true });
  }
  /** Copies the notes of both paths. `told` is where to say how it went. */
  async copy(told = this.told) {
    const text = report(this.results, VERSION, this.app.notes());
    try { await navigator.clipboard.writeText(text); told.textContent = 'Copied. Paste it into a message to Claude.'; } catch {
      told.textContent = 'This browser blocks copying. Select the text below instead.';
      told.after(el('textarea', { rows: 6, readOnly: true, value: text, ariaLabel: 'Test results' }));
    }
  }

  /** Whether a mission is open. Only one that the story has not opened by itself can be opened and locked by hand. */
  lock(g, j, change) {
    const at = stateOf(g, j), byHand = g.kept.jobs.includes(j.id), b = el('button', { textContent: at === 'done' ? 'Done' : at === 'open' ? (byHand ? 'Opened by hand' : 'Open') : 'Locked', disabled: at === 'done' || (at === 'open' && !byHand), onclick: () => change(g => unlock(g, j.id, at === 'locked')) });
    return b;
  }

  /** Every mission with its medal. A tap goes to the next one, and all of it is the saved progress, also from a test flight. */
  showStates(tab = this.tab, keep) {
    this.tab = tab;
    const { app, states: list } = this, top = keep ? list.scrollTop : 0, at = keep ? [...list.querySelectorAll('button')].indexOf(document.activeElement) : -1, g = app.saved(), jobs = JOBS.filter(j => tabOf(j) === tab).sort(byNumber);
    const change = edit => { app.edit(edit); this.showStates(tab, true); };
    const { story } = app.paths;
    this.note.textContent = `Tap a medal to change it. Diamonds are the medals of single helicopters. ${story ? `This changes the save “${app.paths.name}”. The moment before is kept in Developer override.` : 'This changes your saved progress, and you can undo it.'}`;
    drawTabs(this.maps, TABS, tab, id => this.showStates(id));
    const chip = (medal, name, set, square) => { const b = el('button', { onclick: () => change(g => set(g, (medal + 1) % 4)) }, el('i', { className: 'm' + medal }), name); if (square) b.firstChild.style.cssText = 'border-radius:3px;rotate:45deg;width:12px;height:12px'; return b; };
    const all = (name, medal) => el('button', { textContent: name, onclick: () => change(g => jobs.forEach(j => setState(g, j.id, medal))) });
    list.replaceChildren(el('div', { className: 'state' }, el('strong', { textContent: 'All of these' }), all('Not passed', 0), all('Bronze', 1), all('Gold', 3)), ...jobs.map(j => {
      const medal = g.did(j.id) ? g.medals[j.id] ?? 1 : 0;
      return el('div', { className: 'state' }, el('strong', { textContent: `${numberOf(j.id)} · ${j.title}` }), chip(medal, MEDALS[medal] || 'Not passed', (g, m) => setState(g, j.id, m)), ...(story ? [this.lock(g, j, change)] : []),
        ...suited(j).map(c => chip(wing(g, j, c), AIRCRAFT[c].name, (g, m) => setWing(g, j.id, c, m), true)), ...(j.kind === 'lesson' ? [] : [el('button', { textContent: !story ? 'Play from here' : g.did(j.id) ? 'Rewind to here' : 'Skip to here', onclick: () => app.from(j.id) })]));
    }), ...(tab === 'school' ? [] : findsOn(tab)).map(f => {
      const got = g.finds.includes(f.id), b = el('button', { textContent: got ? 'Found' : 'Not found', onclick: () => change(g => { g.finds = got ? g.finds.filter(id => id !== f.id) : [...g.finds, f.id]; }) }); b.setAttribute('aria-pressed', got);
      return el('div', { className: 'state' }, el('strong', { textContent: `${numberOf(f.id)} · ${f.name}` }), b, ...(story ? [] : [el('button', { textContent: 'Test flight', onclick: () => app.test(f.id) })]));
    }));
    list.scrollTop = top; if (at >= 0) [...list.querySelectorAll('button')][at]?.focus({ preventScroll: true });
  }
}
