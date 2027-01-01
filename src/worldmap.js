// The world map screen: every map in one picture, the medals won there, and what opens the rest.
import { AIRCRAFT } from './aircraft.js';
import { MAPS, MAP_IDS } from './maps.js';
import { TRAILS, findsOn, stepsOf } from './findlist.js';
import { canShow, isFound, nextStep } from './finds.js';
import { suited, wing } from './craftmedals.js';
import { AT_BASE, inNeed, isWaiting, listening, ringLine, waiting, PLACES } from './calls.js';
import { inUnits } from './units.js';
import { MEDALS, craftWait, isOpen, jobsOn, leadsText, lockedBy, mapLockedBy, mapOpen } from './jobs.js';

const W = 600, H = 470;
// Where each map's name stands, and where the helicopter waits when you are there.
const PINS = { arctic: { x: 300, y: 114, heli: [392, 74] }, valley: { x: 142, y: 262, heli: [222, 206] }, city: { x: 462, y: 268, heli: [392, 214] }, jungle: { x: 296, y: 424, heli: [384, 376] } };
const ROUTES = [['valley', 'city', 'M182 214Q300 176 418 214'], ['city', 'arctic', 'M470 180Q470 110 384 84'], ['city', 'jungle', 'M452 296Q440 350 366 384'], ['valley', 'arctic', 'M130 176Q136 112 222 84'], ['valley', 'jungle', 'M150 292Q164 352 226 386']];

const poly = (points, fill) => `<path d="M${points}z" fill="${fill}"/>`;
/** A mountain with a lit and a shaded side, and a cap in another color. */
const peak = (x, y, w, h, lit, dark, cap) => poly(`${x - w / 2} ${y}L${x} ${y - h}L${x + w * 0.1} ${y}`, lit) + poly(`${x} ${y - h}L${x + w / 2} ${y}H${x + w * 0.1}`, dark)
  + (cap ? poly(`${x} ${y - h}L${x - w * 0.17} ${y - h * 0.66}L${x - w * 0.05} ${y - h * 0.72}L${x + w * 0.04} ${y - h * 0.6}L${x + w * 0.17} ${y - h * 0.66}`, cap) : '');
const fir = (x, y, s, c, d) => poly(`${x - 6 * s} ${y}L${x} ${y - 19 * s}V${y}`, c) + poly(`${x} ${y - 19 * s}L${x + 6 * s} ${y}H${x}`, d);
const palm = (x, y, s, c, d) => `<path d="M${x} ${y}V${y - 13 * s}" stroke="#6b4a2e" stroke-width="${2 * s}"/>` + poly(`${x - 12 * s} ${y - 11 * s}L${x - 5 * s} ${y - 20 * s}L${x + 5 * s} ${y - 20 * s}L${x} ${y - 10 * s}`, c) + poly(`${x + 5 * s} ${y - 20 * s}L${x + 12 * s} ${y - 11 * s}L${x} ${y - 10 * s}`, d);
const block = (x, y, w, h, c, d) => `<path d="M${x} ${y}v${-h}h${w}v${h}z" fill="${c}"/><path d="M${x + w} ${y}v${-h}l${w * 0.4} ${-w * 0.25}v${h}z" fill="${d}"/><path d="M${x} ${y - h}l${w * 0.4} ${-w * 0.25}h${w}l${-w * 0.4} ${w * 0.25}z" fill="#f3e4cb"/>`;

const LANDS = {
  arctic: () => poly('150 92L196 40L262 22L350 18L432 36L470 78L436 122L372 140L300 132L226 146L176 128', '#dfe9ee') + poly('176 128L226 146L300 132L372 140L436 122L470 78L452 128L380 156L300 148L226 162L170 142', '#a9bfca')
    + peak(232, 88, 74, 48, '#f7fbfd', '#b4c8d3') + peak(284, 82, 66, 56, '#f7fbfd', '#a7bdc9') + peak(336, 84, 58, 38, '#f7fbfd', '#b4c8d3')
    + fir(190, 104, 0.9, '#6f98a0', '#52787f') + fir(206, 110, 0.8, '#6f98a0', '#52787f') + poly('486 46L512 38L526 52L502 60', '#eef5f8') + poly('494 84L516 80L524 92L504 96', '#dfe9ee') + poly('104 62L128 52L140 66L118 74', '#eef5f8'),
  valley: () => poly('40 196L84 158L160 150L232 164L262 206L258 274L222 318L150 330L78 312L38 262', '#d98a4a') + poly('38 262L78 312L150 330L222 318L258 274L256 290L222 336L150 348L76 330L36 280', '#a25a34')
    + '<path d="M176 156Q196 204 170 236T190 328" fill="none" stroke="#5fa3ad" stroke-width="8"/>' + peak(92, 222, 74, 54, '#c98a63', '#8f5a45', '#fff6e6') + peak(136, 216, 58, 40, '#d59a6c', '#9c644a')
    + [[64, 244], [208, 194], [224, 206], [208, 296], [88, 302], [236, 280], [116, 308]].map(([x, y], i) => fir(x, y, 1, ['#e8b23f', '#c8472c', '#e07a2f'][i % 3], ['#c18f2b', '#9c3421', '#b85d1f'][i % 3])).join(''),
  city: () => poly('356 214L398 176L470 172L506 196L500 246L516 290L470 322L402 314L360 274', '#c9b79a') + poly('360 274L402 314L470 322L516 290L514 306L470 338L400 330L358 290', '#8d7a64')
    + block(414, 244, 16, 40, '#8fa7b3', '#5e7684') + block(438, 248, 18, 62, '#7897a8', '#4c6777') + block(464, 246, 15, 34, '#b98a6d', '#8a6049') + block(398, 250, 12, 22, '#b98a6d', '#8a6049') + block(484, 250, 10, 20, '#8fa7b3', '#5e7684')
    + '<path d="M548 232v-18M572 232v-18M542 214h38M560 214l-6 -26h12l-6 26" stroke="#f0b23f" stroke-width="4" fill="none"/><path d="M536 234q6 -5 12 0t12 0t12 0t12 0" stroke="#bfe0e4" stroke-width="2" fill="none"/>' + poly('530 282h34l-6 10h-24', '#d9412b') + poly('538 282v-8h10v8', '#fff6e6'),
  jungle: () => poly('196 372L240 344L318 338L388 352L418 392L392 436L316 456L236 446L190 412', '#4f8f4e') + poly('190 412L236 446L316 456L392 436L418 392L418 408L392 452L316 470L234 462L188 428', '#2f6138')
    + '<path d="M258 342Q284 372 262 400T300 456" fill="none" stroke="#8a9a5a" stroke-width="7"/>' + '<path d="M312 392h44l-5 -9h-34zM319 382h30l-5 -9h-20zM326 372h16v-10h-16z" fill="#c7b68a"/><path d="M331 372h6v-6h-6z" fill="#4b4431"/>'
    + [[216, 388, 1.1], [236, 372, 1], [234, 404, 1.2], [288, 366, 1], [378, 372, 1.1], [396, 396, 1.2], [300, 396, 1], [368, 402, 1]].map(([x, y, s]) => palm(x, y, s, '#76b557', '#3f7a3f')).join(''),
};
const lock = '<svg class="lock" viewBox="0 0 16 18" aria-hidden="true"><path d="M4.5 8V5.5a3.5 3.5 0 0 1 7 0V8" fill="none" stroke="currentColor" stroke-width="2"/><rect x="2" y="8" width="12" height="9" rx="2" fill="currentColor"/></svg>';

const el = (tag, name, ...inside) => { const e = document.createElement(tag); if (name) e.className = name; e.append(...inside.map(inUnits)); return e; };
const count = (game, id) => { const jobs = jobsOn(id); return { all: jobs.length, done: jobs.filter(j => game.did(j.id)).length, won: n => jobs.filter(j => game.medals[j.id] === n).length }; };
const medals = c => [3, 2, 1].filter(n => c.won(n)).flatMap(n => [el('i', 'm' + n), String(c.won(n))]);
/** The medals and the count in words, because the VR tablet shows text and no colored dots. */
const inWords = (e, c) => { e.dataset.say = [...[3, 2, 1].filter(n => c.won(n)).map(n => `${c.won(n)} ${MEDALS[n].toLowerCase()}`), `${c.done} of ${c.all} jobs done`].join(', '); return e; };

/** Each helicopter with a medal of its own on this job, and what it has won. */
export const wingMarks = (game, j) => suited(j).map(c => { const m = wing(game, j, c); return el('span', m ? 'won' : '', el('i', 'm' + m), `${AIRCRAFT[c].name}: ${m ? MEDALS[m].toLowerCase() : 'none yet'}`); });

/** Missions that can be flown now and are not done, on one map. Waiting calls first. */
export const available = (game, id) => { const calls = id === 'valley' ? waiting(game) : []; return [...calls, ...jobsOn(id).filter(j => isOpen(game, j) && !game.did(j.id) && !calls.includes(j) && !(j.found && isWaiting(game, j.id)))]; };
/** Those missions as rows, with whoever has been noticed from the air, and where else there is work. */
function missionRows(game, at, act, named) {
  const free = listening(game), row = (j, tag, text, click) => { const b = el('button', 'job', el('i', 'todo'), el('strong', '', named(j)), el('b', '', tag), ...(text ? [el('span', '', text)] : [])); b.disabled = !click; b.onclick = click; return b; };
  const rows = available(game, at).map(j => {
    const calls = at === 'valley' && isWaiting(game, j.id), flies = game.current === j && !game.test;
    const away = j.kind === 'teach' && !flies && !game.atBase;
    if (calls && free && away) return row(j, 'Land at the base first', AT_BASE, () => act.job(j.id));
    return row(j, flies ? 'Flying now' : calls && free ? 'Take the job' : calls ? 'Waiting for you' : 'Open', calls ? ringLine(j.id, game) : j.about ?? j.brief, calls && free ? () => act.take(j.id) : () => act.job(j.id));
  });
  if (at === 'valley') rows.push(...inNeed(game).filter(j => game.calls.seen.includes(j.id)).map(j => row(j, 'Fly there', `${PLACES[j.id].label}. Land near and ask.`, null)));
  const away = MAP_IDS.filter(id => id !== at && (mapOpen(game, id) || game.openAll)).map(id => [id, available(game, id).length]).filter(([, n]) => n);
  if (!rows.length) rows.push(el('p', '', 'Nothing new here right now.'));
  if (away.length) rows.push(el('p', '', `Also open: ${away.map(([id, n]) => `${MAPS[id].name} (${n})`).join(', ')}. Pick a place on the map.`));
  return rows;
}
/** A part of the notebook that folds away. */
const part = (title, rows) => { const d = el('details', 'part', el('summary', '', title), el('div', '', ...rows)); d.open = true; return d; };

/** Draws the screen. `act` says what the buttons do: pick a place, fly there, open a job on the board. */
export function drawWorld({ picture, detail, game, at, can, finds, act, named }) {
  const here = game.map, reached = id => mapOpen(game, id) || game.openAll;
  const svg = `<svg viewBox="0 0 ${W} ${H}" aria-hidden="true"><path d="M20 150q10 -7 20 0t20 0M530 140q10 -7 20 0t20 0M40 400q10 -7 20 0t20 0M500 400q10 -7 20 0t20 0M96 440q10 -7 20 0t20 0M296 246q8 -6 16 0t16 0" stroke="#5d93a0" stroke-width="2.5" fill="none"/>${
    MAP_IDS.map(id => `<g class="land${reached(id) ? '' : ' closed'}">${LANDS[id]()}</g>`).join('')}${
    ROUTES.map(([a, b, d]) => `<path class="route${reached(a) && reached(b) ? ' on' : ''}" d="${d}"/>`).join('')}<g class="you" transform="translate(${PINS[here].heli})"><circle r="19"/><path d="M-10 0a7 5.500 0 0 1 14 0l11 -1.500v3l-11 1.500a7 4.500 0 0 1 -14 -3zM-14 -8h26v2.400h-26zM-2 -8h2v4h-2zM13 -5h2.500v8h-2.500z"/></g></svg>`;
  picture.innerHTML = svg;
  for (const id of MAP_IDS) {
    const c = count(game, id), open = reached(id), b = el('button', 'pin' + (open ? '' : ' closed'), el('strong', '', MAPS[id].name)), line = el('span', '');
    if (open) inWords(line, c).append(...medals(c), el('em', '', `${c.done}/${c.all}`)); else line.innerHTML = lock + 'Locked';
    b.append(line); b.setAttribute('aria-pressed', id === at); b.dataset.map = id; b.onclick = () => act.look(id);
    b.style.left = PINS[id].x / W * 100 + '%'; b.style.top = PINS[id].y / H * 100 + '%'; picture.append(b);
  }
  const m = MAPS[at], c = count(game, at), open = reached(at), go = el('button', 'main', !open ? 'Locked' : at === here && !game.test ? 'Pick a job here' : 'Fly here');
  go.disabled = !open || !can; go.onclick = () => (at === here && !game.test ? act.job(null) : act.fly(at));
  const free = el('button', 'turn', at === here && game.free ? 'You are flying free here' : 'Free flight here, without a job'); free.hidden = !open; free.disabled = !can || (at === here && game.free); free.onclick = () => act.free(at);
  if (finds) go.hidden = free.hidden = true; // the notebook has its own rows
  // What can be flown comes first, then what is locked, then what is done.
  const rank = j => (game.did(j.id) ? 2 : isOpen(game, j) ? 0 : 1);
  const jobs = jobsOn(at).sort((a, b) => rank(a) - rank(b)).map(j => {
    const medal = game.medals[j.id] ?? 0, ready = isOpen(game, j), b = el('button', 'job'), more = !ready ? lockedBy(game, j) : game.did(j.id) ? '' : leadsText(game, j);
    b.append(medal ? el('i', 'm' + medal) : ready ? el('i', 'todo') : '', el('strong', '', named(j)), el('b', '', game.current === j && !game.test ? 'Flying now' : medal ? MEDALS[medal] : ready ? (isWaiting(game, j.id) ? 'Waiting for you' : 'Open') : ''));
    if (!ready) b.insertAdjacentHTML('afterbegin', lock);
    if (more) b.append(el('span', '', more));
    if (game.did(j.id)) b.append(el('span', 'wings', ...wingMarks(game, j)));
    b.disabled = !ready; b.onclick = () => act.job(j.id);
    return b;
  });
  const hidden = findsOn(at), got = hidden.filter(f => isFound(game, f.id)).length, turn = el('button', 'turn', finds ? 'Every job on this map' : `Notebook: ${got} of ${hidden.length} hidden things found${at === 'valley' && waiting(game).length ? `, ${waiting(game).length} ${waiting(game).length > 1 ? 'calls' : 'call'} waiting` : ''}`);
  turn.setAttribute('aria-expanded', !!finds); turn.onclick = act.finds; turn.hidden = !open;
  if (finds && open) jobs.splice(0, Infinity, part(`Missions you can fly now: ${available(game, at).length}`, missionRows(game, at, act, named)), part(`Hidden things: ${got} of ${hidden.length} found`, [...TRAILS.filter(t => t.map === at).flatMap(t => trailRows(game, t, act, named)), ...hidden.filter(f => !f.trail).map(f => findRow(game, f, act, named))]));
  detail.replaceChildren(el('div', 'placeHead', el('h3', '', m.name), inWords(el('span', '', ...medals(c), el('em', '', `${c.done} of ${c.all} jobs`)), c)), el('p', finds && open ? 'gone' : '', open ? m.about : `${mapLockedBy(game, at)} Then you can fly here.`), go, free, turn, ...jobs);
  detail.scrollTop = 0;
}

const HOW = { light: 'At night, with a light', foot: 'On foot', land: 'Land on it', air: 'From high above, by day', ring: 'With the cargo hook' };
const SIDES = ['north', 'northeast', 'east', 'southeast', 'south', 'southwest', 'west', 'northwest'];
/** The sketch of a ring that a page marks: eight hollows, the tall stone at the head, and one filled in. The tablet draws it from `data-ring`. */
export function ringSketch(slot) {
  const e = el('figure', 'ring'); e.dataset.ring = slot;
  e.innerHTML = `<svg viewBox="0 0 100 108" role="img" aria-label="A ring of eight with a tall stone in the north. The one in the ${SIDES[slot]} is filled in."><rect x="46" y="1" width="8" height="16" rx="2"/>${SIDES.map((_, i) => `<circle${i === slot ? ' class="on"' : ''} cx="${50 + 34 * Math.sin(i * Math.PI / 4)}" cy="${62 - 34 * Math.cos(i * Math.PI / 4)}" r="8"/>`).join('')}</svg>`;
  return e;
}
/** The clue to the next page of a trail, then the pages found so far. */
function trailRows(game, t, act, named) {
  const steps = stepsOf(t.id), next = nextStep(game, t.id), got = steps.filter(f => isFound(game, f.id));
  return [el('h4', '', `${t.name}, ${got.length} of ${steps.length}`), ...[...(next ? [next] : []), ...got].map(f => findRow(game, f, act, named))];
}
/** Something hidden: its story once it is found, and a hint before that. */
function findRow(game, f, act, named) {
  const got = isFound(game, f.id), row = el('div', 'job find'), sought = game.seek === f.id;
  row.append(el('i', got ? 'm3' : 'todo'), el('strong', '', got ? named({ id: f.id, title: f.name }) : named({ id: f.id, title: f.secret ? 'One more thing' : HOW[f.how] })), el('b', '', got ? 'Found' : ''), el('span', '', got ? f.story : f.clue));
  if (got && f.ring !== undefined) row.append(ringSketch(f.ring));
  if (canShow(game, f) && !game.test) { const b = el('button', '', sought ? 'Hide the marker' : 'Show me the way'); b.onclick = () => act.seek(f.id); row.append(b); }
  return row;
}

/** The next helicopter and how to get it, or nothing when all are here. */
export function nextCraft(game) {
  const next = Object.keys(AIRCRAFT).find(id => !game.owns(id));
  return next ? `Next helicopter: the ${AIRCRAFT[next].name}, ${craftWait(game, next)}.` : '';
}
