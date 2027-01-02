import { TUNE as T } from './tuning.js';
import { Game, JOBS, STEP } from './game.js';
import { BRANCHES, MEDALS, craftWait, isOpen, jobOf, leadsText, lockedBy, mapLockedBy, mapOpen, medalRows, placeName, standing } from './jobs.js';
import { drawWorld, nextCraft, ringSketch, wingMarks } from './worldmap.js';
import { AIRCRAFT, specOf } from './aircraft.js';
import { better, suitText, verdict } from './suits.js';
import { suited, tally, wing, wingText } from './craftmedals.js';
import { hoverMass } from './flight.js';
import { BASE, RIDGE } from './terrain.js';
import { WEATHER } from './wind.js';
import { MAPS, MAP_IDS } from './maps.js';
import { TOURS, photoStop } from './tours.js';
import { fireLeft, RIGS } from './missions.js';
import { pullStrap, strapAtHand } from './rigging.js';
import { door } from './foot.js';
import { tailWarning } from './guests.js';
import { canLight, canLock, fieldOf, wearHeat } from './field.js';
import { SIDES, filmed } from './cityjobs.js';
import { AT_BASE, accept, callBrief, isWaiting, listening } from './calls.js';
import { findBrief, freeBrief, quarry, switchLamp, toggleLight } from './finds.js';
import { canFloat, fitFloats, floatWarning, swellOf } from './floats.js';
import { FINDS, findOf } from './findlist.js';
import { crewSays } from './marshal.js';
import { drawCallout } from './callout.js';
import { drawLoadBar } from './loadbar.js';
import { LEVELS, liftWith, loadSheet, setTank } from './weights.js';
import { strainLevel, strainOf } from './comfort.js';
import { Input } from './input.js';
import { Sound } from './audio.js';
import { MusicPanel } from './musicpanel.js';
import { View } from './view.js';
import { SCENARIOS, SCENARIO_GROUPS, codeOf, startPractice, startScenario } from './scenarios.js';
import { LivePanel, TuneMenu } from './tune.js';
import { Messages, ago } from './messages.js';
import { VERSION } from './version.js';
import { RELEASES } from './releases.js';
import { load, save as packControls, slingNext, slingNow, tokenName, turnSling } from './controls.js';
import { ControlsMenu, moveFocus, moveGrid, nudge } from './menu.js';
import { Codex } from './codexview.js';
import { DevPanel, drawTabs, tabOf } from './devpanel.js';
import { finishNow, gameAt, jump, nextFlight, nextUntested, service, startOver } from './devtools.js';
import { Paths } from './paths.js';
import { SavesPanel } from './savespanel.js';
import { Past } from './past.js';
import { OverridePanel } from './overridepanel.js';
import { deliver, goTo, leave, stage, takeBack } from './override.js';
import { StoryNotes, moment } from './storynotes.js';
import { byNumber } from './numbers.js';
import { useWorld } from './world.js';
import { freeze } from './steady.js';
import { sync } from './student.js';
import { PEOPLE, STUDENT } from './story.js';
import { DRILLS, LAST, canCorrect, correct, easiest, flyOn as waitInAir, levelText, levelsOf, practice as drills, recordOf, restart, show, techniqueOf, wrongs } from './practice.js';
import { GaugeEditor } from './panel.js';
import { Calibration } from './calibrate.js';
import { CalibratePanel } from './calibratepanel.js';
import { GaugePanel, layoutName } from './gaugepanel.js';
import { SETS, climbText, inUnits, lengthText, mass, massUnit, setName, speedText, units, useUnits } from './units.js';
import { COURSE, NOT_HERE, standardsOf } from './license.js';
import { VR, canVR } from './vr.js';

const $ = id => document.getElementById(id);
const KEY = 'helicopter-transport';
const slot = key => ({
  get() { try { return JSON.parse(localStorage.getItem(key)); } catch { return null; } },
  set(v) { try { v ? localStorage.setItem(key, JSON.stringify(v)) : localStorage.removeItem(key); return true; } catch { return false; } },
});
// The story and the developer path are saved apart. Everything else, settings and notes included, belongs to neither.
const paths = new Paths(slot, KEY), store = { get: () => paths.store.get(), set: v => paths.store.set(v) };
const controls = slot(KEY + '-controls'), weather = slot(KEY + '-wind'), clockAt = slot(KEY + '-night'), lastView = slot(KEY + '-view'), backup = slot(KEY + '-before');

/** The saved game of the path in hand. */
const saved = () => paths.game();
let game = saved();
let parked = null; // the flight that waits, exactly as it was, while the player practices (practice.js)
/** The player's own game behind a test flight or a drill. */
const back = () => parked ?? saved();
const saveGame = () => { if (!game.test && (started || store.get())) store.set(game.save()); };
const input = new Input($('surface'), $('stickL'), $('stickR'), load(controls.get()));
useUnits(input.settings.units);
const sound = new Sound();
let view;
try { view = new View($('scene')); } catch (e) {
  $('start').querySelector('p').textContent = 'This browser could not start 3D graphics. Try Chrome, Safari or Firefox with hardware acceleration on.';
  $('go').hidden = true;
  throw e;
}

let told = ''; // the last thing that broke, shown next to the version number
let vr = { on: false };
let running = false, last = 0, bank = 0, saveIn = 5, toastFor = 0; // toastFor is for the middle of the screen
const flying = () => running && (vr.on || !document.hidden);
// Whenever the rules hand over another helicopter, or put it somewhere else, the controls start from its settings.
let flown = game.heli, taught = false;
function takeOver() {
  if (flown === game.heli) return;
  const school = game.inLesson || taught;
  flown = game.heli; taught = game.inLesson; input.setLever(flown.lever); input.clearTrim();
  if (school) { view.recentre(flown.yaw); view.eye = null; }
}

// Notices have their own corner, clear of the objective and the view, and all of them go in the log.
// Only a crash, when there is nothing left to fly, uses the middle of the screen.
const messages = new Messages();
const about = () => (game.drill ? (game.drill.course ? 'Pilot license course' : 'Practice area') : null) ?? game.current?.title ?? (game.free ? 'Free flight' : null) ?? game.place.name;
function toast(text, long, middle = false) {
  if (!middle) return messages.add(text, { long, about: about(), time: input.feel.messageTime });
  messages.note(text, { about: about(), warning: true });
  $('toast').textContent = inUnits(text); $('toast').classList.add('on'); toastFor = Math.max(6, text.length / 13);
}
// Feedback on a button the player just pressed.
const reply = text => messages.add(text, { quiet: true, time: input.feel.messageTime });
function clearToasts() { messages.clear(); toastFor = 0; }
let drawn = null;
function drawNotes() {
  if (drawn === messages.now) return;
  drawn = messages.now;
  // Kept elements stay in place, so only a new message is animated and read out.
  const old = [...$('notes').children];
  $('notes').replaceChildren(...drawn.map(m => old.find(e => e.message === m) ?? Object.assign(document.createElement('div'), { message: m, textContent: inUnits(m.text) })));
}


// How a finished job went. It stays until it is tapped, the next job is picked, or half a minute of flying.
let resultFor = 0, photos = []; // pictures taken for the passengers on this flight
function showResult(r) {
  resultFor = r ? (r.find ? 60 : 30) : 0; $('result').hidden = !r; $('result').className = '';
  if (!r) return;
  const title = r.find ? 'Found' : `${MEDALS[r.medal]} medal`;
  messages.note(`${title}. ${[r.title, ...r.lines].map(l => l.replace(/\.?$/, '.')).join(' ')}`, { about: about() });
  const line = t => Object.assign(document.createElement('span'), { textContent: inUnits(t) }), head = document.createElement('strong');
  head.append(...(r.find ? [] : [dot(r.medal)]), r.find ? `Found, ${game.finds.length} of ${FINDS.length}` : title);
  const album = !r.find && jobOf(r.id)?.kind === 'tour' && photos.length ? [Object.assign(document.createElement('span'), { className: 'album' })] : [];
  album[0]?.append(...photos.map(p => Object.assign(document.createElement('img'), { src: p.url, alt: 'A picture from the flight' })));
  if (album.length) { photos = []; resultFor = 60; }
  $('result').replaceChildren(head, line(r.find ? dev.named({ id: r.find, title: r.title }) : r.id ? dev.named(jobOf(r.id)) : r.title), ...(r.ring === undefined ? [] : [ringSketch(r.ring)]), ...r.lines.map(line), ...album);
}
/** What to know before a job, once for each job. A medal that is still on screen goes first. */
const tipped = new Set();
function showTips(j) {
  if (!j?.tips || tipped.has(j.id) || resultFor > 0) return;
  tipped.add(j.id); resultFor = 45;
  messages.note(`Before you go. ${j.tips.join(' ')}`, { about: j.title });
  const add = (tag, text) => Object.assign(document.createElement(tag), { textContent: inUnits(text) });
  $('result').className = 'tips'; $('result').hidden = false;
  const all = [add('strong', 'Before you go'), ...j.tips.map(t => add('span', t)), add('em', 'Tap to close. It stays in Pause, Messages.')];
  // A small screen has no room for it over the helicopter, so there it opens with a tap.
  if (short.matches || innerWidth < 700) { $('result').classList.add('folded'); unfold = all; $('result').replaceChildren(add('strong', 'Tips for this job'), add('em', 'Tap to read')); } else $('result').replaceChildren(...all);
}
let unfold = null;
$('result').onclick = () => {
  $('result').blur();
  if ($('result').classList.contains('folded')) { $('result').classList.remove('folded'); $('result').replaceChildren(...unfold); resultFor = 60; } else showResult(null);
};

function setView(mode) {
  if (mode === 'chase' && view.mode === 'cockpit') view.recentre(game.heli.yaw);
  view.mode = mode;
  if (mode !== 'down') lastView.set(mode);
}
/** Infrared goggles, on any flight. The light has its own switch, and both can be on. */
function goggles() {
  if (game.walk || game.inLesson || game.crashed) return reply('Infrared goggles are for flying.');
  wearHeat(game, true); sound.tone(game.ir ? 900 : 600, 0.08, 0.06, 'sine', game.ir ? 1300 : 400); reply(game.ir ? 'Infrared on. Warm things are white' : 'Infrared off');
}
function toggleSling() {
  if (vr.on) { input.settings.slingView = !input.settings.slingView; return menu.save(); } // the cockpit screen has no mirror
  const look = view.insetFor(game), mirrored = !look.name || !!look.sling, to = turnSling(input.settings, mirrored);
  menu.save();
  reply(`${mirrored ? 'Sling view' : look.name}: ${mirrored ? SLING[to] : to === 'off' ? 'off' : 'on'}.${look.none && to !== 'off' ? ` ${look.none}.` : ''}`);
}
const SLING = { camera: 'game camera', mirror: 'mirror', off: 'off' };
const showStyle = () => { $('slingStyle').textContent = `Sling view: ${SLING[slingNow(input.settings)]}`; $('unitsBtn').textContent = `Units: ${setName(units)}`; };
$('slingStyle').onclick = () => { turnSling(input.settings); menu.save(); };
/** What works the sling view on the device in hand. */
function slingKey() {
  const b = input.settings.bind;
  return { keyboard: 'V', touch: 'Tap', vr: 'Screen button' }[input.device] ?? (b.sling ? tokenName(b.sling) : `Hold ${tokenName(b.view)}`);
}
$('inset').onclick = toggleSling;
$('sling').onclick = () => { $('sling').blur(); toggleSling(); };
let started = false; // nothing is saved for a game that was never flown
function pause(on) {
  running = !on;
  $('pause').hidden = !on || tuning; if (on) { showTime(); showPath(); $('freeBtn').hidden = game.free && !game.test; } else started = true;
  if (on && tuning) { $('tunePanel').hidden = false; tuner.refresh(); }
  if (!on) { tuning = false; document.activeElement?.blur(); }
  document.body.classList.toggle('playing', running);
  if (on) { saveGame(); input.release(); $(tuning ? 'tuneFly' : 'resume').focus({ preventScroll: true }); sound.pause(true); } else { sound.pause(false); last = 0; }
}
const padText = () => ({
  connected: 'Controller connected.',
  blocked: 'This viewer blocks controllers. Open the standalone file instead.',
  none: 'No controller seen yet. Connect it and press any button on it.',
})[input.padState];

$('go').onclick = () => { $('start').hidden = true; pause(false); };
$('menu').onclick = () => pause(true);
$('resume').onclick = () => pause(false);
// The headset. The page's menus stay in charge: the tablet in the cockpit shows whichever is open.
const sheets = () => [...document.querySelectorAll('.sheet')].find(p => !p.hidden) ?? null;
let flatView = null;
vr = new VR({
  get game() { return game; }, input, view, flying, frame: t => { try { frame(t); } catch (e) { report(e); } },
  panel: () => sheets() ?? (live.open ? $('live') : null), settings: () => live.show(), menu: () => { if (running) pause(true); }, resume: () => { if (!$('coachPanel').hidden && game.drill && !game.coaching) return coachFly(waitInAir); only(null); pause(false); }, use: () => game.toggleHook(),
  began: () => { game.lampLock = null; $('goVR').hidden = $('pauseVR').hidden = true; flatView = view.mode; view.mode = 'cockpit'; only(null); pause(false); },
  ended: () => { $('goVR').hidden = $('pauseVR').hidden = false; view.mode = flatView ?? 'chase'; view.eye = null; view.recentre(game.heli.yaw); view.resize(); if (running) pause(true); requestAnimationFrame(tick); },
});
vr.pit.editor = new GaugeEditor(() => input.settings);
const guide = (vr.app.guide = new Calibration(input, vr.pit, () => { saveControls(); tuner.refresh(); }));
const enterVR = () => (tunes.enterVR(), vr.start()).catch(e => report(`VR did not start: ${e.message}`));
for (const id of ['goVR', 'pauseVR']) $(id).onclick = enterVR;
canVR().then(yes => { for (const id of ['goVR', 'pauseVR']) $(id).hidden = !yes; });
const menu = new ControlsMenu($('bindings'), $('controlTabs'), $('padNote'), input, () => { saveControls(); tuner?.save(); }, () => vr.on);
let mirrorWas = null; // the mirror settings before a drill switched them (showMirror)
function saveControls() {
  const was = JSON.stringify(units); applyUnits(); if (JSON.stringify(units) !== was) { drawn = null; $('notes').replaceChildren(); }
  controls.set({ ...packControls(input.settings), ...mirrorWas }); thumbs(); showStyle(); }
let tuner = null;
tuner = new TuneMenu($('tuneList'), input, () => { saveControls(); menu.show(); live?.refresh(); }, { triggers: () => menu.dualButton() }, () => vr.on);
let live = null;
menu.adopt(tuner); menu.picked = () => guide.preset();
let tuning = false; // flying from the Tune screen, so pausing goes back to it
$('tuneBtn').onclick = () => { only('tunePanel'); tuner.open(); };
$('tuneBack').onclick = () => { tuning = false; openSettings('tuneBtn'); };
$('tuneFly').onclick = () => { $('tunePanel').hidden = true; pause(false); tuning = true; };
function thumbs() {
  const s = input.settings.swapThumbs;
  $('leverThumb').textContent = s ? 'Right thumb' : 'Left thumb';
  $('stickThumb').textContent = s ? 'Left thumb' : 'Right thumb';
}
thumbs(); showStyle();
$('controls').onclick = $('tuneControls').onclick = () => { only('controlsPanel'); menu.open(); };
$('unitsBtn').onclick = () => { only('controlsPanel'); menu.open(); menu.pick('general'); const b = $('set-units'); b.scrollIntoView({ block: 'start' }); b.focus({ preventScroll: true }); };
$('controlsDone').onclick = () => { menu.cancel(); openSettings('controls'); };
// Arranging the gauges of the VR panel. The flight waits, and goes on when it was opened from the settings while flying.
let gaugesFrom = null;
const gauges = new GaugePanel($('gaugeList'), vr.pit.editor, () => saveControls(), () => (!vr.on ? 'page' : game.walk ? 'foot' : 'vr'));
function openGauges(from) { gaugesFrom = from; if (!from) pause(true); only('gaugePanel'); gauges.show(); $('gaugeList').scrollTop = 0; $('gaugeDone').focus({ preventScroll: true }); }
$('gaugeBtn').onclick = () => openGauges('settingsPanel');
$('gaugeDone').onclick = () => { vr.pit.editor.carry = null; if (gaugesFrom) openSettings('gaugeBtn'); else { only(null); pause(false); } live.refresh(); };
// The VR calibration guide. It works the same way.
let guideFrom = null;
const guidePanel = new CalibratePanel($('calList'), guide, () => (!vr.on ? 'page' : game.walk ? 'foot' : 'vr'));
function openGuide(from) { guideFrom = from; if (!from) pause(true); only('calPanel'); guide.home(); guidePanel.refresh(); $('calDone').focus({ preventScroll: true }); }
$('calBtn').onclick = () => openGuide('settingsPanel');
$('calDone').onclick = () => { if (guideFrom) openSettings('calBtn'); else { only(null); pause(false); } live.refresh(); };
// The message log, newest first.
let messagesFrom = null;
function openMessages(from) {
  messagesFrom = from; if (from) $(from).hidden = true; else { pause(true); $('pause').hidden = true; }
  $('messagesPanel').hidden = false;
  const list = $('messagesList'), now = Date.now(), piece = (tag, text) => Object.assign(document.createElement(tag), { textContent: text });
  $('messagesNote').textContent = messages.log.length ? 'Newest first. Red ones were warnings.' : 'Nothing yet. Tips, warnings and job news from this visit collect here.';
  list.replaceChildren(...messages.log.map(m => { const d = document.createElement('div'); d.className = m.warning ? 'said warning' : 'said'; d.append(piece('small', `${ago(now - m.at)} · ${m.about}`), piece('span', inUnits(m.text) + (m.times > 1 ? ` (${m.times} times)` : ''))); return d; }));
  list.scrollTop = 0; $('messagesDone').focus({ preventScroll: true });
}
function closeMessages(flyNow) { $('messagesPanel').hidden = true; if (flyNow || !messagesFrom) pause(false); else $(messagesFrom).hidden = false; }
$('messagesBtn').onclick = () => openMessages('pause');
$('messagesDone').onclick = () => closeMessages(false);
// What changed in each build.
let releaseFrom = 'pause';
function openReleases(from) {
  releaseFrom = from; only('releasePanel');
  const piece = (tag, text) => Object.assign(document.createElement(tag), { textContent: text });
  $('releaseList').replaceChildren(...RELEASES.map(r => { const d = document.createElement('div'); d.className = 'release'; d.append(piece('strong', `v${r.version} · ${r.date}`), ...r.notes.map(n => piece('span', n))); return d; }));
  $('releaseList').scrollTop = 0; $('releaseDone').focus({ preventScroll: true });
}
$('releaseBtn').onclick = () => openReleases('pause');
$('releaseHome').onclick = () => openReleases('start');
$('releaseDone').onclick = () => { only(releaseFrom); $(releaseFrom === 'pause' ? 'releaseBtn' : 'releaseHome').focus({ preventScroll: true }); };
// Test flights
const options = { fuel: true, damage: true, wind: 'light', night: false };
/** The same switches for test flights and the saved game. A test flight may bring its own wind. */
const useOptions = () => { if (!game.test) { Object.assign(game.options, options); game.light = options.night; } else Object.assign(game.options, { fuel: options.fuel, damage: options.damage }); };
const OPTION_NAMES = { fuel: 'Fuel burn', damage: 'Damage and wear' };
const windName = () => WEATHER.find(w => w.id === options.wind).name;
function setWind(id) {
  options.wind = WEATHER.some(w => w.id === id) ? id : 'light';
  game.options.wind = options.wind;
  $('wind').textContent = 'Wind: ' + windName();
}
const nextWind = () => { setWind(WEATHER[(WEATHER.findIndex(w => w.id === options.wind) + 1) % WEATHER.length].id); weather.set(options.wind); };
$('wind').onclick = nextWind;
setWind(weather.get());

// Day or night, for every job that has no time of day of its own. Night comes with the light on.
const timeName = () => (game.options.night ? 'Night' : 'Day');
const showTime = () => { $('clock').textContent = `Time of day: ${timeName()}`; };
function turnTime(on = !game.options.night) {
  game.options.night = game.light = on; if (!game.test) { options.night = on; clockAt.set(on); }
  showTime();
}
$('clock').onclick = () => turnTime();
if (clockAt.get()) turnTime(true);

// Music: the game's songs, which follow the map by themselves, internet radio and YouTube (musicpanel.js).
const tunes = new MusicPanel(sound, () => input.settings, () => saveControls(), () => vr.on);
$('musicBtn').onclick = () => { sound.start(); only('musicPanel'); tunes.show(); $('musicStop').focus({ preventScroll: true }); };
$('musicDone').onclick = () => { only('pause'); $('musicBtn').focus({ preventScroll: true }); };

// Settings over the running game
live = new LivePanel($('live'), tuner, [{ name: 'Wind', value: windName, flip: nextWind }, { name: 'Time of day', value: timeName, flip: () => turnTime() }, { name: 'Arrange the VR gauges', value: () => layoutName(input.settings.panel), flip: () => openGauges(null) }, { name: 'VR calibration guide', value: () => 'Open', flip: () => openGuide(null) }, { name: 'Music: next song', value: () => tunes.name(), flip: () => tunes.next() }, { name: 'Radio station', value: () => tunes.station?.name ?? 'Off', flip: () => tunes.nextStation() }, { name: 'Music', value: () => (tunes.station || sound.music.on ? 'On' : 'Off'), flip: () => tunes.toggle() }], () => menu.save(), () => guide.preset());
const flyLive = () => { only(null); tuning = false; live.show(true); pause(false); };
$('liveBtn').onclick = flyLive; $('tuneLive').onclick = flyLive;

// On a sideways phone the full medal list would cover the gauges, so a tap shows it for a few seconds.
const short = matchMedia('(max-height: 559px)');
let peek = 0;
const dot = m => Object.assign(document.createElement('i'), { className: 'm' + m });
const upper = t => t[0].toUpperCase() + t.slice(1);
const cardsIn = list => (title, lines, tag, click, medal) => {
  const b = document.createElement('button'), h = document.createElement('strong'), v = document.createElement('b');
  h.textContent = title; v.textContent = tag; b.className = 'card'; b.append(h, v);
  if (medal) { const m = document.createElement('i'); m.className = 'medal m' + medal; h.prepend(m); }
  for (const l of lines) { const p = document.createElement('span'); if (l.medal) p.className = 'target', p.append(dot(l.medal), inUnits(l.text)); else if (l.wings) p.className = 'wings', p.append(...wingMarks(game, l.wings)); else p.textContent = inUnits(l); b.append(p); }
  b.disabled = !click; b.onclick = click; list.append(b);
};

// The job board: start a job, or fly one again for a better medal.
// The codex: what each kind of work is in the real world. A mission there opens it on the job board.
const codex = new Codex({ title: $('codexTitle'), note: $('codexNote'), tabs: $('codexTabs'), list: $('codexList') }, {
  get game() { return game.test ? back() : game; }, named: j => dev.named(j),
  job: id => openJobs('codexPanel', jobOf(id).kind === 'lesson', jobOf(id).map, id),
});
function closeCodex(flyNow) { $('codexPanel').hidden = true; if (flyNow) pause(false); else $('pause').hidden = false; }
$('codexBtn').onclick = () => { $('pause').hidden = true; $('codexPanel').hidden = false; codex.show(); };
$('codexDone').onclick = () => { if (!codex.back()) closeCodex(false); };

let jobsFrom = null, schoolFirst = false, jobsMap = null;
const clock = s => `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, '0')}`;
function openJobs(from, school = game.schooled || game.inLesson, map = school ? 'valley' : game.map, show = null) {
  schoolFirst = school; jobsMap = map;
  jobsFrom = from; if (from) $(from).hidden = true; else { pause(true); $('pause').hidden = true; }
  $('jobsPanel').hidden = false;
  const list = $('jobsList'), can = !game.test && game.canPick, card = cardsIn(list), won = n => Object.values(game.medals).filter(m => m === n).length;
  list.textContent = ''; $('openAll').lastChild.textContent = game.openAll ? 'On' : 'Off'; $('openAll').hidden = !!game.test || paths.story;
  if (game.test) card('Back to my saved game', ['Leave this test flight and pick from your own job list.'], '', () => { fly(back()); openJobs('pause'); });
  $('jobsNote').textContent = game.test ? 'This is a test flight. Go back to your saved game to pick a job.' : can ? `Medals: ${won(3)} gold, ${won(2)} silver, ${won(1)} bronze. Outside flight school, gold also needs wind switched on and no crash. Each helicopter that suits a job can win its own medal there.` : game.walk ? 'Get back into the helicopter before you pick another job.' : 'Put down your load or passengers before you pick another job.';
  $('jobsMaps').replaceChildren(...MAP_IDS.map(id => { const b = document.createElement('button'); b.textContent = MAPS[id].name; b.setAttribute('aria-pressed', id === jobsMap); b.classList.toggle('closed', !game.openAll && !mapOpen(game, id)); b.onclick = () => openJobs(jobsFrom, false, id); return b; }));
  if (jobsMap !== game.map && can) $('jobsNote').textContent = game.openAll || mapOpen(game, jobsMap) ? `Picking a job here takes you to ${placeName(jobsMap)}. Your helicopters and medals come along.` : `${upper(placeName(jobsMap))} is still locked. ${mapLockedBy(game, jobsMap)}`;
  // What can be flown next stands first, then what is locked, then what is done.
  // Flight school leads when that is where the player came from.
  const rank = j => (j.kind === 'lesson' ? 0 : game.did(j.id) ? 2 : isOpen(game, j) ? 0 : 1), sorted = b => JOBS.filter(j => j.branch === b && j.map === jobsMap).sort((x, y) => rank(x) - rank(y) || byNumber(x, y)), first = b => (b === 'school' ? (schoolFirst ? -1 : 3) : rank(sorted(b)[0]));
  for (const [branch, name] of Object.entries(BRANCHES).filter(([b]) => sorted(b).length).sort(([x], [y]) => first(x) - first(y))) {
    const h = document.createElement('h3'); h.textContent = name; list.append(h);
    if (branch === 'school') card('Practice area', ['Drills to fly again and again, in any of your helicopters, with a coach who watches your controls: hold a hover, slow down to one, line up with the mirror, lift a load without a swing.'], 'Open', () => openPractice('pause'));
    for (const j of sorted(branch)) {
      const medal = game.medals[j.id] ?? 0, open = isOpen(game, j), here = game.current === j, best = game.best[j.id];
      const lines = !open ? [lockedBy(game, j)] : medal ? [`${MEDALS[medal]} medal${!best ? '' : j.kind === 'lesson' ? `, best score ${best}` : `, ${clock(best)} in the air`}.`] : [j.about ?? j.brief];
      if (j.cargo && open) { const kinds = j.cargo.filter((c, i) => j.cargo.findIndex(o => o.name === c.name) === i), count = c => j.cargo.filter(o => o.name === c.name).length; lines.push(`Load: ${kinds.map(c => `${count(c) > 1 ? `${count(c)} × ` : ''}${c.name}, ${c.mass} kg${c.grade ? `, ${c.grade}` : ''}`).join('; ')}.${j.crew ? ' People on the ground.' : ''}`); }
      lines.push(...medalRows(j).map(([m, text]) => ({ medal: m, text: upper(text) })));
      if (open && suited(j).length) lines.push({ wings: j });
      if (open && !game.did(j.id) && leadsText(game, j)) lines.splice(1, 0, leadsText(game, j));
      if (open && suitText(game, j)) lines.splice(1, 0, suitText(game, j));
      if (j.bonus) lines.unshift('A bonus find. Nothing else waits for it.');
      // A lesson starts at the base, so say that and do not offer the button.
      const away = open && can && j.kind === 'teach' && j.map === game.map && !here && !game.atBase;
      if (away) lines.unshift(AT_BASE);
      card(dev.named(j), lines, !open ? (j.found ? 'Not found yet' : 'Locked') : here ? 'Start over' : medal ? 'Fly again' : away ? 'Land at the base first' : isWaiting(game, j.id) ? 'Waiting for you' : 'Start', open && can && !away ? () => { if (game.pick(j.id)) { showResult(null); saveGame(); closeJobs(true); clearToasts(); if (!game.inLesson) toast(better(game, j) ? `${j.title}. The ${better(game, j)} suits this job better. Switch in the Hangar.` : j.title); } } : null, medal);
    }
  }
  // Coming from the world map with a job in mind, that one stands first.
  const wanted = show && [...list.querySelectorAll('.card')].find(c => c.querySelector('strong').textContent === dev.named(jobOf(show)));
  list.scrollTop = wanted ? wanted.offsetTop - list.offsetTop : 0; wanted?.focus({ preventScroll: true });
}

// The world map: medals, what is open, and a flight to another map. `at` is the place that is looked at.
/** The saved game for the screens of a test flight, with what that flight has found on top. */
function withSaved() { const g = new Game(store.get()), t = game; g.finds = [...new Set([...g.finds, ...t.finds])]; g.test = t.test; useWorld(t.place.world); return g; }
/** The notebook: missions that can be flown now, then clues, pages and stories of hidden things, on the world map screen. */
function openNotebook(from, at) { openMaps(from, at); mapsFinds = true; openMaps(from, at); $('mapsDone').focus({ preventScroll: true }); }
/** Leaves the job in hand and flies about. Hints about hidden things are only for this. */
function flyFree(id = game.map) {
  if (game.test) fly(back());
  if (!game.startFree(id)) return false;
  showResult(null); clearToasts(); saveGame(); return true;
}
$('notebookBtn').onclick = () => openNotebook('pause');
$('freeBtn').onclick = () => { if (flyFree()) { $('pause').hidden = true; pause(false); } else { pause(false); toast(game.walk ? 'Get back into the helicopter before you start a free flight.' : 'Put down your load or passengers before you start a free flight.'); } };
let mapsFrom = null, mapsAt = null, mapsFinds = false; // mapsFinds: the list is the notebook instead of every job
function openMaps(from, at = game.map) {
  if (from !== mapsFrom || $('mapsPanel').hidden) mapsFinds = false;
  mapsFrom = from; mapsAt = at; if (from) $(from).hidden = true; else { pause(true); $('pause').hidden = true; }
  $('mapsPanel').hidden = false; $('mapsPanel').querySelector('h2').textContent = mapsFinds ? 'Notebook' : 'World map';
  const can = !!game.test || game.canPick, look = id => { openMaps('mapsPanel' === mapsFrom ? null : mapsFrom, id); document.querySelector(`#worldPicture [data-map=${id}]`).focus({ preventScroll: true }); };
  $('mapsNote').textContent = game.test ? 'This is a test flight. Flying to a map returns you to your saved game.' : !can && game.walk ? 'Get back into the helicopter before you leave.' : !can ? 'Put down your load or passengers before you leave.' : game.openAll ? 'Everything is open for testing. Medals still count.' : nextCraft(game) || 'Every helicopter is yours.';
  $('openAllMaps').lastChild.textContent = game.openAll ? 'On' : 'Off'; $('openAllMaps').hidden = !!game.test || paths.story;
  // A test flight has everything it needs open, so the map shows the saved game instead.
  drawWorld({ picture: $('worldPicture'), detail: $('worldPlace'), game: game.test && !game.radio ? withSaved() : game, at, can, finds: mapsFinds, named: j => dev.named(j), act: {
    look, take: id => { if (game.test && !game.radio) return; if (accept(game, id)) closeMaps(true); else openMaps(mapsFrom, at); }, finds: () => { mapsFinds = !mapsFinds; openMaps(mapsFrom, at); }, seek: id => { game.seek = game.seek === id ? null : id; openMaps(mapsFrom, at); },
    job: id => { if (game.test) fly(back()); openJobs('mapsPanel', false, mapsAt, id); },
    free: id => { if (flyFree(id)) closeMaps(true); },
    fly: id => {
      if (game.test) fly(back());
      if (game.map !== id && !game.travel(id)) return openMaps(mapsFrom, id);
      showResult(null); saveGame(); closeMaps(true); clearToasts(); toast(MAPS[id].name);
    },
  } });
}
function closeMaps(flyNow) { $('mapsPanel').hidden = true; if (flyNow || !mapsFrom) pause(false); else $(mapsFrom).hidden = false; }
$('mapsBtn').onclick = () => openMaps('pause');
$('mapsDone').onclick = () => closeMaps(false);
$('openAllMaps').onclick = () => { game.openAll = !game.openAll; saveGame(); openMaps(mapsFrom, mapsAt); };
function closeJobs(flyNow) { $('jobsPanel').hidden = true; if (flyNow || !jobsFrom) pause(false); else if (jobsFrom === 'mapsPanel') (mapsFinds ? openNotebook : openMaps)(mapsFrom, jobsMap); else $(jobsFrom).hidden = false; }
$('openAll').onclick = () => { game.openAll = !game.openAll; saveGame(); openJobs(jobsFrom ?? 'pause', schoolFirst, jobsMap); };
$('jobsBtn').onclick = () => openJobs('pause');
$('schoolBtn').onclick = () => openJobs('pause', true);
$('drillBtn').onclick = () => openPractice('pause');
$('courseBtn').onclick = () => openCourse('pause');
$('courseHome').onclick = () => openCourse('start');
$('jobsDone').onclick = () => closeJobs(false);

// The practice area: pick a drill and a helicopter. The flight it interrupts waits, and the record of each drill is part of the save.
let practiceFrom = 'pause', trainer = null;
/** The drills about the mirror switch it on, in VR and on the page, and leave it as it was afterwards. In VR the sling screen stays dark, or nobody would look at the mirror; its button still works. */
function showMirror(on) {
  const s = input.settings, keys = ['slingView', 'slingMirror', 'vrMirror'];
  if (on && !mirrorWas) { mirrorWas = Object.fromEntries(keys.map(k => [k, s[k]])); for (const k of keys) s[k] = true; if (vr.on) s.slingView = false; }
  else if (!on && mirrorWas) { Object.assign(s, mirrorWas); mirrorWas = null; }
}
function train(id) {
  saveGame(); const home = game.test ? back() : game, craft = trainer ?? home.craft;
  fly(startPractice(id, options, { craft, drills: home.drills })); parked = home; only(null); pause(false);
}
/** Back to where the player was when the practice began. In the air it waits for a control. */
function leavePractice() {
  const g = back(); parked = null; fly(g); flown = g.heli; if (!g.walk && !g.heli.grounded) g.held = true; only(null); pause(false); saveGame();
}
/* ---- The coach: what goes wrong, taking over, and how it is done ---- */
const PACES = [[1, 'Full speed'], [0.5, 'Half speed'], [0.25, 'Quarter speed']], paceName = () => (PACES.find(p => p[0] === input.settings.coachPace) ?? PACES[1])[1];
function setPace(v) { input.settings.coachPace = v; menu.save(); }
/** The next slower speed for watching the coach, and after the slowest the full one again. */
function slower() { const i = PACES.findIndex(p => p[0] === input.settings.coachPace); setPace(PACES[(i + 1) % PACES.length][0]); reply(paceName()); sound.tone(560, 0.05, 0.08); }
/** Blocks of text on a coach page. They are no buttons, so nothing in them can be picked. */
function coachNotes(blocks) {
  $('coachList').replaceChildren(...blocks.filter(b => b[1].length).map(([head, lines, list]) => {
    const box = document.createElement('div'), rows = lines.map(l => Object.assign(document.createElement(list ? 'li' : 'p'), { textContent: inUnits(l) })); box.className = 'note';
    box.append(Object.assign(document.createElement('h3'), { textContent: head })); if (list) { const o = document.createElement(list); o.append(...rows); box.append(o); } else box.append(...rows); return box;
  })); $('coachList').scrollTop = $('coachPanel').scrollTop = 0;
}
const coachButtons = (box, list) => $(box).replaceChildren(...list.map(([textContent, onclick, pressed]) => { const b = Object.assign(document.createElement('button'), { textContent, onclick }); if (pressed !== undefined) b.setAttribute('aria-pressed', pressed); return b; }));
let coachBack = null; // where the page's last button leads
const coachFly = act => { act?.(game); only(null); pause(false); };
function openCoach() {
  if (!running && $('coachPanel').hidden) return; if (running) pause(true); only('coachPanel');
  const w = wrongs(game), able = canCorrect(game), none = w.early ? 'You have only just begun. Fly for a few seconds and ask again.' : w.over ? 'Nothing big went wrong in the last try.' : `Nothing big so far.${w.good ? ` Good: ${w.good}.` : ''}`;
  $('coachTitle').textContent = 'The coach'; coachNotes([['Do this now', w.now ? [w.now] : []], [w.over ? 'In the last try' : 'What goes wrong', w.tips.length ? w.tips : [none]]]);
  coachButtons('coachMenu', [...(able ? [['Take over and correct it', () => coachFly(correct)]] : []), ['Show me from the start', () => coachFly(show)], ['How it is done', () => openTechnique(game.drill.id, openCoach)], ['Start over', () => coachFly(restart)]]);
  $('coachPaceName').hidden = false; coachButtons('coachPace', PACES.map(([v, name]) => [name, () => { setPace(v); openCoach(); }, input.settings.coachPace === v]));
  $('coachDone').textContent = 'Fly on'; coachBack = () => coachFly(waitInAir); ($('coachMenu').firstChild ?? $('coachDone')).focus({ preventScroll: true });
}
function openTechnique(id, back) {
  only('coachPanel'); const t = techniqueOf(id);
  $('coachTitle').textContent = t.title; coachNotes([['How it is done', t.steps, 'ol'], ['What to watch for', t.signs, 'ul']]);
  coachButtons('coachMenu', []); coachButtons('coachPace', []); $('coachPaceName').hidden = true; $('coachDone').textContent = 'Back'; coachBack = back; $('coachDone').focus({ preventScroll: true });
}
$('coachDone').onclick = () => coachBack?.();
$('slow').onclick = () => slower();
function openPractice(from, keep = false) {
  practiceFrom = from; const home = game.test ? back() : game, list = $('practiceList'), card = cardsIn(list), top = keep ? list.scrollTop : 0, own = Object.keys(AIRCRAFT).filter(id => home.owns(id)), craft = trainer ?? home.craft; useWorld(game.place.world);
  only('practicePanel'); list.textContent = '';
  const title = t => list.append(Object.assign(document.createElement('h3'), { textContent: t }));
  if (game.drill) card('Back to what you were doing', ['Your own flight waits exactly as you left it.'], 'Stop practicing', leavePractice);
  title('Helicopter');
  const row = Object.assign(document.createElement('div'), { className: 'levels' });
  for (const id of own) { const b = Object.assign(document.createElement('button'), { textContent: AIRCRAFT[id].name, onclick: () => { trainer = id; openPractice(from, true); } }); b.setAttribute('aria-pressed', id === craft); row.append(b); }
  list.append(row); title('Drills');
  for (const d of DRILLS) {
    const r = recordOf(home, d.id);
    card(dev.named(d), [d.about, `Level ${r.level + 1} of ${levelsOf(d.id)}: ${levelText(d.id, r.level)}.`, r.tries ? `${r.tries} ${r.tries > 1 ? 'tries' : 'try'}, best ${r.best} points. Last ${Math.min(LAST, r.last.length)}: ${r.last.join(', ')}.` : 'Not tried yet.'], game.drill?.id === d.id ? 'Start over' : 'Start', () => train(d.id));
    list.append(Object.assign(document.createElement('button'), { className: 'how-to', textContent: `How to: ${d.title.toLowerCase()}`, onclick: () => openTechnique(d.id, () => openPractice(from, true)) }));
  }
  if (DRILLS.some(d => recordOf(home, d.id).level)) card('Back to level 1', ['Every drill starts easy again. Your points stay.'], 'Reset', () => { for (const d of DRILLS) easiest(home, d.id); store.set(home.save()); openPractice(from, true); });
  list.scrollTop = top;
}
$('practiceDone').onclick = () => { only(practiceFrom); $(practiceFrom === 'pause' ? 'drillBtn' : 'jobsDone').focus({ preventScroll: true }); };

// The pilot license course (license.js): the maneuvers of the checkride, flown on the training airfield like drills.
let courseFrom = 'pause';
function openCourse(from, keep = false) {
  courseFrom = from; const home = game.test ? back() : game, list = $('courseList'), card = cardsIn(list), top = keep ? list.scrollTop : 0, own = Object.keys(AIRCRAFT).filter(id => id === 'small' || home.owns(id)), craft = trainer ?? 'small';
  only('coursePanel'); list.textContent = '';
  const title = t => list.append(Object.assign(document.createElement('h3'), { textContent: t }));
  const pick = (choices, on, click) => { const row = Object.assign(document.createElement('div'), { className: 'levels' }); for (const [id, name] of choices) { const b = Object.assign(document.createElement('button'), { textContent: name, onclick: () => click(id) }); b.setAttribute('aria-pressed', id === on); row.append(b); } list.append(row); };
  if (game.drill) card('Back to what you were doing', ['Your own flight waits exactly as you left it.'], 'Stop the course', leavePractice);
  const passed = COURSE.filter(d => (recordOf(home, d.id).passed ?? 0) > 1).length;
  title('Helicopter. The Wren is the size of a common trainer.');
  pick(own.map(id => [id, AIRCRAFT[id].name]), craft, id => { trainer = id; openCourse(from, true); });
  title('How strictly it is judged');
  pick([[false, 'Checkride limits'], [true, 'Twice as wide']], !!home.drills.wide, wide => { home.drills.wide = wide; store.set(home.save()); openCourse(from, true); });
  title(`${passed} of ${COURSE.length} passed to checkride limits`);
  let group = '';
  for (const d of COURSE) {
    if (d.group !== group) title(inUnits((group = d.group)));
    const r = recordOf(home, d.id), tag = /^[IVX]/.test(d.ref) ? `Test task ${d.ref}` : d.ref === 'extra' ? 'Not on the helicopter test' : 'From the FAA handbook';
    const lines = [d.about, `${tag}. ${standardsOf(d.id)}`, r.tries ? `${r.passed > 1 ? 'Passed' : r.passed ? 'Passed with wider limits' : 'Not passed yet'}. Best ${r.best} points, last ${r.last.join(', ')}.` : 'Not flown yet.'];
    card(dev.named(d), aviation(() => lines.map(inUnits)), game.drill?.id === d.id ? 'Start over' : 'Start', () => train(d.id));
    list.append(Object.assign(document.createElement('button'), { className: 'how-to', textContent: `How to: ${d.title.toLowerCase()}`, onclick: () => openTechnique(d.id, () => openCourse(from, true)) }));
  }
  title('Not in the game');
  for (const t of NOT_HERE) list.append(Object.assign(document.createElement('p'), { textContent: t }));
  list.append(Object.assign(document.createElement('p'), { textContent: 'Limits are from the FAA Airman Certification Standards for the private helicopter rating, FAA-S-ACS-15. Check the current edition and your instructor: they are what counts.' }));
  list.scrollTop = top;
}
$('courseDone').onclick = () => { only(courseFrom); $(courseFrom === 'start' ? 'courseHome' : 'courseBtn').focus({ preventScroll: true }); };
/** The course speaks in knots and feet, as a student hears them, whatever the settings say. */
const FLYING = SETS.find(s => s.name === 'Aviation').units;
const applyUnits = () => useUnits(game.drill?.course ? FLYING : input.settings.units);
function aviation(make) { useUnits(FLYING); try { return make(); } finally { applyUnits(); } }

const rated = (id, y) => { const s = specOf(id); return Math.floor((hoverMass(y, s, 0, game.place.air) - s.emptyMass - s.fuelMax - T.hookMass) / 10) * 10; };
const wonBy = id => { const t = tally(game, id); return `Its own medals: ${t.won} of ${t.all}${t.won ? `, ${t.gold} gold` : ''}.`; };
// The hangar: choose a helicopter while parked on a pad.
let hangarFrom = null;
function openHangar(from) {
  hangarFrom = from; if (from) $(from).hidden = true; else { pause(true); $('pause').hidden = true; }
  $('hangar').hidden = false;
  const list = $('hangarList'), ready = game.canSwitch, now = verdict(game.current, 'small') && game.current;
  list.textContent = '';
  $('hangarNote').textContent = game.loan ? 'You are flying the school’s Mule. Your own helicopter is waiting. Pick another job to go back to it.' : ready ? (now ? `Your job: ${dev.named(now)}.` : 'Switch to the right helicopter for the job.') : 'Land on a pad with a fuel crew and lower the collective to switch. Put down any load first.';
  const card = cardsIn(list);
  game.stable();
  // The tank: how full, and whether they fill it unasked.
  const title = t => list.append(Object.assign(document.createElement('h3'), { textContent: t }));
  if (!game.loan) {
    title('Fuel');
    const crew = !!game.pad?.fuel(game) && game.heli.grounded && game.heli.lever < 0.25 && !game.crashed, pct = v => `${Math.round(v * 100)}%`, row = document.createElement('div');
    card('How full?', ['Fuel is weight: the emptier the tank, the more you can lift, and the sooner you have to land. The crew pumps it in or out, and fills up to this level until you finish a mission. Stay parked while they pump.', 'The buttons show what each level lets you lift from here.', `In the tank now: ${Math.round(game.heli.fuel)} kg, ${pct(game.heli.fuel / game.spec.fuelMax)}.`], crew ? '' : 'On a pad', null);
    row.className = 'levels';
    for (const v of LEVELS) { const b = document.createElement('button'); b.textContent = inUnits(`${pct(v)}\n${liftWith(game, v)} kg`); b.disabled = !crew; b.setAttribute('aria-pressed', Math.abs(game.tank - v) < 0.01); b.onclick = () => { setTank(game, v); saveGame(); openHangar(hangarFrom); }; row.append(b); }
    list.append(row);
    card('Fill the tank after every landing', [input.settings.autoFuel ? 'The crew starts as soon as you are parked with them.' : 'Nothing goes in until you pick a level here.'], input.settings.autoFuel ? 'On' : 'Off', () => { input.settings.autoFuel = game.autoFuel = !input.settings.autoFuel; saveControls(); openHangar(hangarFrom); });
    title('Helicopters');
  }
  for (const [id, a] of Object.entries(AIRCRAFT)) {
    const own = game.owns(id), near = game.isHere(id), here = game.craft === id, s = game.fleet[id], worn = s && [s.health < 99.5 && `condition ${Math.ceil(s.health)}%`, s.wear >= 1 && `gearbox ${Math.round(100 - s.wear)}%`].filter(Boolean).join(', ');
    const suits = now && verdict(now, id), says = suits && (suits.level === 'best' ? `Suits this job. ${suits.why} Its medal here: ${MEDALS[wing(game, now, id)].toLowerCase() || 'none yet'}.` : suits.level === 'no' ? suits.why : `For this job: ${suits.why}`);
    card(`${a.name}, ${a.kind.toLowerCase()}`, [...(says ? [says] : []), a.about, `Lifts ${rated(id, BASE.y)} kg near base with a full tank, ${rated(id, RIDGE.y)} kg up at the ridge, and more as fuel burns off. ${a.seats} seats.${a.hoist ? '' : ' No winch, so a rescued patient flies on a rope below.'}`, ...(own ? [wonBy(id)] : []), ...(worn ? [`Needs the workshop: ${worn}.`] : [])],
      here ? 'Flying now' : own ? (!near ? 'At the sawmill' : id === 'medium' && game.offered ? 'Walk over to it' : ready ? 'Switch' : 'Parked') : `Arrives ${craftWait(game, id)}`,
      own && near && !here && ready && !(id === 'medium' && game.offered) ? () => { if (game.switchTo(id)) { input.setLever(0); input.clearTrim(); saveGame(); closeHangar(true); } } : null);
    if (here && canFloat(id) && !game.loan) card('Floats for the ' + a.name, [`Long air-filled floats on the skids. With them you can land on the sea and on rivers. They weigh ${Math.round(T.floatMass)} kg and slow you down in the air.`, 'Touch down slowly. If you have to land with speed, hold the nose a little up and the power on until you are slower than 9 km/h, or the floats dig in.', ...(game.current?.floats ? ['This job comes with floats.'] : [])],
      !ready ? (game.floats ? 'Fitted' : 'On a pad') : game.floats ? 'Take off' : 'Fit', ready ? () => { fitFloats(game); saveGame(); openHangar(hangarFrom); } : null);
  }
  if (game.free) {
    const bare = game.rig === 'none', on = game.canFitHook;
    card(bare || game.rig === 'hook' ? 'Cargo hook' : `Underneath: ${RIGS[game.rig].name}`, [bare ? 'Nothing hangs under the helicopter. A job that needs the hook brings it along, so fit it only if you want it now.' : 'It stays on until you take it off here, or until you take a job that needs something else.'],
      !on ? (bare ? 'On a pad' : 'Fitted') : bare ? 'Fit' : 'Take off', on ? () => { game.fitHook(); saveGame(); openHangar(hangarFrom); } : null);
  }
}
function closeHangar(flyNow) { $('hangar').hidden = true; if (flyNow || !hangarFrom) pause(false); else $(hangarFrom).hidden = false; }
$('hangarBtn').onclick = () => openHangar('pause');
$('switch').onclick = () => openHangar(null);
$('hangarDone').onclick = () => closeHangar(false);
function fly(next) {
  if (!next.drill) parked = null;
  showMirror(!!next.drill && drills.mirror(next));
  useUnits(next.drill?.course ? FLYING : input.settings.units);
  showResult(null); clearToasts(); photos = []; game = next; useOptions(); view.grow = null; view.eye = null; view.recentre(game.heli.yaw);
  input.clearTrim(); input.setLever(game.heli.lever);
}
let testsTab = null;
function showTests(tab = testsTab ?? (dev.mission?.find ? 'finds' : dev.mission ? tabOf(dev.mission) : 'valley')) {
  testsTab = tab;
  const list = $('testList');
  list.textContent = '';
  const row = (label, value, click) => {
    const b = document.createElement('button'), n = document.createElement('span'), v = document.createElement('b');
    n.textContent = inUnits(label); v.textContent = value; b.append(n, v); b.onclick = click; list.append(b);
    return b;
  };
  const head = t => { const h = document.createElement('h3'); h.textContent = t; list.append(h); };
  if (game.test) row('Back to my saved game', '', () => { fly(back()); only(null); pause(false); });
  const groupTab = g => (g.job ? tabOf(jobOf(g.job)) : g.name === 'Things to find' ? 'finds' : g.name === 'Pilot license course' ? 'license' : 'other');
  drawTabs($('testMaps'), [...MAP_IDS.map(id => [id, MAPS[id].name]), ['school', 'Flight school'], ['license', 'License course'], ['finds', 'Finds'], ['other', 'Other']], tab, id => { showTests(id); list.scrollTop = 0; });
  for (const group of SCENARIO_GROUPS.filter(g => groupTab(g) === tab).sort((a, b) => (a.job ? byNumber(a.job, b.job) : 0))) {
    head(group.job ? dev.named(jobOf(group.job)) : group.name);
    if (group.job) list.lastChild.append(Object.assign(document.createElement('b'), { textContent: dev.verdictOn(group.job) }));
    for (const s of group.items) {
      const b = row(`${codeOf(s)} · ${s.name}`, game.test === s.id ? 'Restart' : '', () => test(s.id));
      b.classList.toggle('part', !!group.job && !!s.at);
    }
  }
  head('In test flights');
  const air = row('Wind', windName(), () => { nextWind(); air.lastChild.textContent = windName(); });
  for (const k in OPTION_NAMES) {
    const b = row(OPTION_NAMES[k], options[k] ? 'On' : 'Off', () => { options[k] = !options[k]; useOptions(); b.lastChild.textContent = options[k] ? 'On' : 'Off'; });
  }
}
let testsFrom = 'pause';
function openTests(from) { testsFrom = from; $(from).hidden = true; $('testPanel').hidden = false; testsTab = null; showTests(); $('testList').scrollTop = 0; }
$('tests').onclick = () => openTests('pause');
$('testDone').onclick = () => { $('testPanel').hidden = true; $(testsFrom).hidden = false; };

// Developer tools: everything that makes testing quicker (devtools.js, devpanel.js).
const only = id => { for (const p of document.querySelectorAll('.sheet')) p.hidden = p.id !== id; };
const test = id => { if (DRILLS.some(d => d.id === id)) return train(id); saveGame(); fly(startScenario(id, options)); only(null); pause(false); };
/** Keeps the progress as it was before the tools first changed it. */
function backUp() {
  saveGame();
  if (!backup.get()) backup.set(store.get() ?? new Game().save());
  useWorld(game.place.world);
}
/** Changes the saved progress, whether or not a test flight is on. */
function edit(change) {
  if (paths.story) { if (!edit.kept) past.mark(game, 'Before setting missions by hand'); edit.kept = true; change(game); game.calls.ring = null; past.settle(game); view.grow = null; return saveGame(); }
  backUp();
  const g = game.test ? back() : game;
  change(g); g.kept = { jobs: [], craft: [] };
  store.set(g.save()); useWorld(game.place.world); view.grow = null;
}
/** Flies on after the tools have moved the helicopter or changed its job. */
function resume(message) { flown = game.heli; input.setLever(game.heli.lever); input.clearTrim(); view.eye = null; only(null); pause(false); if (message) reply(message); }
const dev = new DevPanel({ list: $('devList'), states: $('statesList'), maps: $('statesMaps'), note: $('statesNote') }, {
  get game() { return game; }, options, backup, paths, notes: () => storyNotes.all, readNotes: () => openNotes('devPanel'), prefs: slot(KEY + '-dev'), tests: { ...slot(KEY + '-tests'), open: () => openTests('devPanel') }, edit, test,
  flip: k => { options[k] = !options[k]; useOptions(); },
  saved: () => { const g = game.test ? back() : game; useWorld(game.place.world); return g; },
  states: () => { edit.kept = false; only('statesPanel'); dev.showStates(dev.mission ? tabOf(dev.mission) : 'valley'); },
  restore: () => { store.set(backup.get()); backup.set(null); if (!game.test || game.drill) fly(saved()); },
  from: id => { if (paths.story) return skipTo(id); backUp(); fly(gameAt(id, game.test ? back() : game)); saveGame(); resume(`Everything before ${dev.named(jobOf(id))} is done.`); },
  jump: () => { if (jump(game)) { view.recentre(game.heli.yaw); resume('Jumped to the target'); } else resume('There is nothing to jump to right now.'); },
  again: () => { const g = startOver(game, options); if (!g) return resume(); if (g !== game) fly(g); showResult(null); view.recentre(g.heli.yaw); resume('From the start'); },
  service: () => { service(game); resume('Full tank, and everything is whole'); },
  finish: m => { if (!game.test) backUp(); finishNow(game, m); saveGame(); resume(); },
});
function openDev() { if (running) pause(true); only('devPanel'); dev.show(); $('devDone').focus({ preventScroll: true }); $('devList').scrollTop = 0; }
// Notes about the story, at any moment of it.
const storyNotes = new StoryNotes($('notesList'), { slot: slot(KEY + '-story-notes'), now: () => ({ save: paths.name, ...moment(game, dev.last, VERSION) }), copy: told => dev.copy(told) });
let notesFrom = null;
function openNotes(from) {
  notesFrom = from; if (running) pause(true);
  only('notesPanel'); storyNotes.show(paths.story);
  const first = $('notesList').querySelector('textarea');
  (paths.story && first && !vr.on && input.device === 'keyboard' ? first : $('notesDone')).focus({ preventScroll: true });
}
function closeNotes(flyNow) { if (flyNow || !notesFrom) { only(null); pause(false); } else { only(notesFrom); if (notesFrom === 'devPanel') dev.show(); } }
$('notesBtn').onclick = () => openNotes('pause');
$('notesDone').onclick = () => closeNotes(false);
$('notesPanel').onkeydown = e => { if (e.code === 'Escape' && e.target.matches('textarea')) { e.preventDefault(); e.stopPropagation(); closeNotes(false); } };
/** The key for the tools opens the notes in the story, where the tools would change what it is about to show. */
const openTools = () => (paths.story ? openNotes(null) : openDev());

// The developer override of a story save. Whatever it changes, the moment before is kept.
let past = null;
const newPast = () => { past = new Past({ get: () => paths.pastAt().get(), set: v => paths.pastAt().set(v) }); };
newPast();
/** Keeps the moment, changes the game in hand and saves it. A change that says false was refused. */
function act(text, change) {
  past.mark(game, text);
  if (change(game) === false) { past.drop(); return false; }
  past.settle(game); game.calls.ring = null; saveGame(); return true;
}
/** Flies on with another state of this save. */
function flyOn(next, message) { fly(next); past.settle(game); saveGame(); view.grow = null; resume(message); }
const during = text => `${text}${game.current ? ` “${game.current.title}”` : ''}`;
function skipTo(id) {
  if (!act(`Before going to “${jobOf(id).title}”`, g => goTo(g, id))) return resume('That mission could not be started.');
  tipped.delete(id); showResult(null); flyOn(game, `Now flying: ${dev.named(jobOf(id))}.`);
}
const override = new OverridePanel($('overrideList'), {
  get game() { return game; }, get past() { return past; }, get name() { return paths.name; }, named: j => dev.named(j), act,
  finish: m => { act(during('Before finishing'), g => finishNow(g, m)); resume(); },
  deliver: () => { act(during('Before delivering a load in'), deliver); flyOn(game, 'One load counts as delivered'); },
  takeBack: () => { act(during('Before taking a load back in'), takeBack); flyOn(game, 'The load is back where it started'); },
  jump: () => { const ok = act(during('Before jumping in'), jump); if (ok) view.recentre(game.heli.yaw); resume(ok ? 'Jumped to the target' : 'There is nothing to jump to right now.'); },
  service: () => { act('Before refueling and repairing', service); resume('Full tank, and everything is whole'); },
  again: () => { act(during('Before starting over'), g => !!startOver(g, options)); showResult(null); flyOn(game, 'From the start'); },
  leave: () => { const ok = act(during('Before putting away'), leave); showResult(null); if (ok) flyOn(game, 'Put away. It is still open.'); else resume(); },
  stage: id => { past.mark(game, during('Before moving on in')); showResult(null); flyOn(stage(game, id), 'Move any control to start'); },
  back: at => { const g = past.back(at); if (!g) return override.show('That moment is gone.'); past.mark(game, 'Before going back'); showResult(null); flyOn(g, 'Back at that moment'); },
  states: () => dev.app.states(),
});
function openOverride() { if (game.drill) leavePractice(); if (running) pause(true); only('overridePanel'); override.show(); $('overrideDone').focus({ preventScroll: true }); }
$('overrideBtn').onclick = openOverride;
$('overrideDone').onclick = () => only('pause');

// The saves: several stories and the developer path.
function showPath() {
  const s = paths.story;
  $('pauseNote').textContent = [paths.name, game.drill ? about() : game.test ? 'Test flight' : about()].join(' · ');
  $('toolsName').textContent = s ? 'Story' : 'Developer';
  $('notesBtn').hidden = $('overrideBtn').hidden = !s; $('devBtn').hidden = $('tests').hidden = s;
}
/** Saves the game in hand and flies on with another save, which starts from its last pad. */
function switchPath(to, id) {
  saveGame(); paths.to(to, id); newPast();
  // The story is always the normal game, whatever was switched off for testing.
  dev.last = null; dev.speed = 1; options.fuel = options.damage = true; tipped.clear();
  fly(saved()); saveGame(); showPath();
}
const savesPanel = new SavesPanel($('pathList'), {
  paths, version: VERSION, save: saveGame, startOver: eraseSave, backed: slot(KEY + '-backed'),
  play: (at, id) => { if (at !== paths.at || (paths.story && id !== paths.id)) switchPath(at, id); only(null); pause(false); },
  download: (name, text) => { const a = Object.assign(document.createElement('a'), { download: name, href: URL.createObjectURL(new Blob([text], { type: 'application/json' })) }); a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 60000); },
  // What the page keeps in hand has to be read again, or it would write the old state back.
  restored: o => { dev.results = dev.app.tests.get() ?? {}; if (o.controls) { Object.assign(input.settings, load(controls.get())); useUnits(input.settings.units); thumbs(); showStyle(); } },
});
function openPaths() { saveGame(); only('pathPanel'); savesPanel.show(); $('pathDone').focus({ preventScroll: true }); }
$('pathBtn').onclick = openPaths;
$('pathDone').onclick = () => openHome('pathBtn');
/** The main screen: go on with the save in hand, change between the story and the developer path, or open the saves. The flight behind it waits as it is. */
function openHome(at = 'go') {
  saveGame(); if (vr.on) $('goVR').hidden = true; showHome(); only('start'); $('start').scrollTop = 0; $(at).focus({ preventScroll: true });
}
const homeCard = (b, id) => {
  const text = `${paths.begun(id) ? 'Continue' : 'Start'} ${id === 'dev' ? 'the developer path' : paths.list.all.length > 1 ? `“${paths.nameOf()}”` : 'the story'}`;
  b.replaceChildren(Object.assign(document.createElement('strong'), { textContent: text }), Object.assign(document.createElement('span'), { textContent: paths.progress(id) })); b.hidden = false;
};
function showHome() {
  const other = paths.story ? 'dev' : 'story';
  homeCard($('go'), paths.at); homeCard($('goOther'), other); $('goOther').onclick = () => { switchPath(other); $('go').click(); };
  $('startNote').hidden = !paths.begun('dev') || paths.begun('story'); $('pathBtn').hidden = false;
  $('howTo').open = !paths.begun('dev') && !paths.begun('story'); // for a first visit
}
$('homeBtn').onclick = () => openHome();
function openSettings(at = 'controls') { only('settingsPanel'); $(at).focus({ preventScroll: true }); }
$('settingsBtn').onclick = () => openSettings();
$('settingsDone').onclick = () => { only('pause'); $('settingsBtn').focus({ preventScroll: true }); };
$('devBtn').onclick = openDev;
$('devDone').onclick = () => only('pause');
$('statesDone').onclick = () => { if (paths.story) return openOverride(); only('devPanel'); dev.show(); };
/** The next part of this mission, then the next mission without a verdict. */
function nextTest() { const j = dev.mission, s = (j && game.test && nextFlight(game.test, j.id)) || nextUntested(dev.results, j?.id); if (s) test(s.id); }
for (const id of ['trim', 'trimPedal']) {
  $(id).onpointerdown = e => { e.preventDefault(); input.trimDown(id); };
  for (const n of ['pointerup', 'pointercancel', 'pointerleave']) $(id).addEventListener(n, () => input.trimUp());
}
const changeView = () => { if (game.walk) view.foot.inside = !view.foot.inside; else setView({ chase: 'cockpit', cockpit: 'down', down: 'chase' }[view.mode]); };
$('camera').onclick = changeView;
for (const [id, way] of [['shorter', -1], ['longer', 1]]) $(id).onclick = () => { $(id).blur(); pullStrap(game, way); };
setView(lastView.get() === 'cockpit' ? 'cockpit' : 'chase');
// A small screen starts with just the current medal. Tap it for the full list.
if (controls.get()?.medalList === undefined && matchMedia('(max-width: 699px), (max-height: 559px)').matches) input.settings.medalList = false;
$('medals').onclick = () => { $('medals').blur(); if (short.matches) { peek = performance.now() < peek ? 0 : performance.now() + 7000; return; } input.settings.medalList = !input.settings.medalList; menu.save(); };
$('hook').onclick = () => game.toggleHook();
$('light').onclick = () => { $('light').blur(); toggleLight(game); };
$('out').onclick = () => { $('out').blur(); door(game); };
$('restart').onclick = () => { game.placeAtPad(); takeOver(); pause(false); };
$('cargoBack').onclick = () => { game.returnCargo(); pause(false); toast('Cargo is back where it started'); };
$('mute').onclick = () => { sound.mute(!sound.muted); tunes.mute(); $('mute').textContent = sound.muted ? 'Turn sound on' : 'Turn sound off'; };
/** Starts the save in hand over. Only its progress goes. Notes and test results have their own place and stay. */
function eraseSave() {
  if (paths.story) past.mark(game, 'Before starting the story over');
  store.set(null); dev.last = null; tipped.clear(); fly(saved()); past.settle(game); only(null); pause(false); saveGame();
}
addEventListener('resize', () => view.resize());
addEventListener('pagehide', () => input.dual.release());
document.addEventListener('visibilitychange', () => {
  if (document.hidden) input.dual.release();
  if (document.hidden && running && !vr.on) pause(true);
  if (!vr.on) { sound.ctx?.[document.hidden ? 'suspend' : 'resume'](); tunes.hidden(document.hidden); } // no music from a page that is out of sight
});
document.addEventListener('contextmenu', e => { if (!e.target.matches('textarea, input[type=url]')) e.preventDefault(); });

const FOOT_HINTS = {
  touch: 'Left thumb walks, right thumb looks around. The button does whatever is closest at hand.',
  vr: 'The left stick walks and the right one turns you. Pull a trigger to use whatever is at hand. Look at the back of your left wrist to see the job, or tap B or Y for the menu.',
  keyboard: 'Walk with W, A, S and D, and drag the mouse to look around. Space does whatever is closest at hand, X gets back in.',
};
const footHint = () => { const b = input.settings.bind; return FOOT_HINTS[input.device] ?? `Walk with the ${tokenName(b.cyclic).toLowerCase()}, look with the ${tokenName(b.look).toLowerCase()}. ${tokenName(b.hook)} does whatever is closest at hand.`; };
const STRAP_HINTS = { touch: '', vr: ' Reach for a strap place and pull the trigger to clip a strap on or off. With a strap in reach, A or X makes it shorter and B or Y longer. You can also squeeze the grip there and pull it down or let it up.', keyboard: ' Q and E shorten and lengthen a strap.' };
function hint(step) {
  const b = input.settings.bind, swap = input.settings.swapThumbs, lever = swap ? 'right' : 'left', stick = swap ? 'left' : 'right';
  const lines = {
    touch: [`Slide your ${lever} thumb up to raise the collective. It stays where you leave it.`, `Hold your ${stick} thumb and lean it to tilt. Let go to level out.`, 'Tap Trim while leaning to hold that lean. Hold Trim to clear it.'],
    keyboard: ['Hold W to raise the collective. It stays where you leave it.', 'Use the arrow keys to tilt and A and D for the tail rotor.', 'Press T while tilting to hold that tilt. Hold T to clear it.'],
    vr: ['Take the collective with your left hand and squeeze to hold it. Pull it up slowly. It stays where you leave it.', `Your right hand holds the stick. Lean it to tilt${input.assist ? '' : ', and twist it like a jar lid for the pedals'}.${vr.on && vr.pit.force(input) ? ' Let go and it springs back to its trim.' : ' Let go and it stays where you left it, so bring it back yourself.'}`, 'The cards beside the controls name their buttons. X on the collective freezes the helicopter in a steady hover, and flies on.'],
    gamepad: [`Hold ${tokenName(b.colUp)} to raise the collective. It stays where you leave it.`,
      input.assist ? `Tilt with the ${tokenName(b.cyclic).toLowerCase()}.` : `Torque swings the nose right. Hold ${tokenName(b.pedalL)} to keep it straight.`,
      b.trim && b.trimPedal ? `${tokenName(b.trim)} trims everything where you hold it, ${tokenName(b.trimPedal)} only the tail rotor. Hold to clear.` : 'Set up trim buttons under Pause, Settings, Controls.'],
  };
  return lines[input.device][step];
}

/** How to use the control that a lesson asks for, on the device in hand. */
function handHint(what) {
  const b = input.settings.bind, swap = input.settings.swapThumbs, up = swap ? 'right' : 'left', stick = swap ? 'left' : 'right', all = 'All three together.';
  return ({
    touch: { lever: `Slide your ${up} thumb up or down.`, cyclic: `Hold your ${stick} thumb and lean it.`, yaw: `Slide your ${up} thumb sideways.` },
    keyboard: { lever: 'W raises it, S lowers it.', cyclic: 'Use the arrow keys.', yaw: 'A turns left, D turns right.' },
    vr: { lever: 'Squeeze it with your left hand, and move that hand up or down.', cyclic: 'Squeeze it with your right hand, and move that hand.', yaw: 'Hold the cyclic and twist it like a jar lid.' },
    gamepad: { lever: `${tokenName(b.colUp)} raises it, ${tokenName(b.colDown)} lowers it.`, cyclic: `Use the ${tokenName(b.cyclic).toLowerCase()}.`, yaw: `${tokenName(b.pedalL)} turns left, ${tokenName(b.pedalR)} turns right.` },
  })[input.device]?.[what] ?? (what === 'all' && game.heli.grounded ? all : '');
}
const touched = {};
function handleEvents() {
  for (const e of game.events.splice(0)) {
    if (e.type === 'photo') { const url = view.snapshot(game, e.at, e.side); if (url) { photos = photos.filter(p => p.stop !== game.stop); photos.push({ stop: game.stop, url }); } }
    if (e.result) showResult(e.result);
    else if (e.type === 'light') reply(e.text);
    else if (e.type === 'note') messages.note(e.text, { about: about() });
    // What a lesson says stays up twice as long.
    else if (e.type === 'lesson') messages.add(e.text, { long: true, about: about(), time: 2 * input.feel.messageTime });
    else if (e.text && e.type !== 'hit') toast(e.text, ['crash', 'job', 'job-failed', 'respawn', 'missed', 'cargo-lost', 'hurt', 'wire-cut', 'bond-broke', 'said', 'alarm'].includes(e.type), e.type === 'crash');
    if (e.type === 'touch' && game.time - (touched.at ?? -9) > 1.5) { touched.at = game.time; sound.tone(70, 0.16, 0.4, 'sine', 40); sound.knock(); input.rumble(0.5, 90); }
    if (e.type === 'out') { sound.tone(220, 0.12, 0.2, 'triangle', 140); if (footHint.told !== input.device) { footHint.told = input.device; toast(footHint() + (game.cargo.some(c => c.straps) ? STRAP_HINTS[input.device] ?? ' D-pad left and right shorten and lengthen a strap.' : ''), true); } }
    if (e.type === 'crane') { sound.tone(70, 1.1, 0.2, 'sawtooth', 120); input.rumble(0.2, 200); }
    if (e.type === 'creak') { sound.tone(260, 0.5, 0.16, 'sawtooth', 180); setTimeout(() => sound.tone(310, 0.4, 0.14, 'sawtooth', 210), 350); }
    if (e.type === 'alarm') { [0, 250, 500].forEach(t => setTimeout(() => sound.tone(1250, 0.14, 0.2, 'square'), t)); input.rumble(0.7, 250); }
    if (e.type === 'in') sound.tone(140, 0.12, 0.2, 'triangle', 220);
    if (e.type === 'light') sound.tone(e.text === 'Light on' ? 500 : 380, 0.06, 0.12, 'triangle', e.text === 'Light on' ? 720 : 260);
    if (e.type === 'found') [659, 784, 988, 1319].forEach((f, i) => setTimeout(() => sound.tone(f, 0.35, 0.1, 'triangle'), i * 110));
    if (e.type === 'notebook') { openNotebook(null); return; }
    if (e.type === 'good') sound.tone(660, 0.18, 0.1, 'triangle', 880);
    if (e.type === 'said') { const [from, to] = PEOPLE[e.who].tone; sound.tone(from, 0.05, 0.05, 'triangle', to); }
    if (e.type === 'accept') { showResult(null); saveGame(); }
    if (e.type === 'lift') { sound.tone(120, 0.12, 0.2, 'triangle', 170); input.rumble(0.3, 80); }
    if (e.type === 'putdown') { sound.tone(95, 0.12, 0.3, 'triangle', 60); input.rumble(0.4, 90); }
    if (e.type === 'ratchet') { [0, 70, 140].forEach(t => setTimeout(() => sound.tone(900, 0.03, 0.12, 'square', 700), t)); input.rumble(0.4, 120); }
    if (e.type === 'baa') { const from = game.walk ?? game.heli; sound.baa(0.4 * Math.max(0, 1 - Math.hypot(e.x - from.x, e.y - from.y, e.z - from.z) / 130), e.high); }
    if (e.type === 'wave') sound.tone(700, 0.12, 0.1, 'triangle', 980);
    if (e.type === 'settle') { sound.tone(70, 0.5, 0.5, 'sine', 38); input.rumble(0.7, 220); saveGame(); }
    if (e.type === 'pick') { if (game.awayNext) openMaps(null); else openJobs(null); return; }
    if (e.type === 'hit') { toast(`${e.text}. Helicopter at ${Math.max(0, Math.round(game.heli.health))}%`); input.rumble(0.8, 250); sound.tone(90, 0.25, 0.4, 'sawtooth', 40); }
    if (e.type === 'cargo-hit' || e.type === 'cargo-lost') { input.rumble(e.type === 'cargo-hit' ? 0.5 : 0.9, 180); sound.tone(150, 0.18, 0.3, 'square', 60); }
    if (e.type === 'bond') { sound.tone(1900, 0.12, 0.12, 'square', 700); sound.tone(100, 0.7, 0.16, 'sawtooth', 100); input.rumble(0.5, 160); }
    if (e.type === 'unclip') sound.tone(520, 0.1, 0.14, 'triangle', 300);
    if (e.type === 'bond-broke') { sound.tone(2200, 0.3, 0.3, 'sawtooth', 90); input.rumble(1, 350); }
    if (e.type === 'cut') { sound.tone(320, 0.25, 0.14, 'sawtooth', 90); input.rumble(0.3, 120); }
    if (e.type === 'wire-cut') { sound.tone(110, 0.5, 0.35, 'sawtooth', 45); input.rumble(1, 350); }
    if (e.type === 'blades-on' || e.type === 'blades-off') sound.tone(e.type === 'blades-on' ? 160 : 420, 0.5, 0.12, 'sawtooth', e.type === 'blades-on' ? 420 : 120);
    if (e.type === 'hurt') { input.rumble(0.9, 300); sound.tone(200, 0.4, 0.3, 'sawtooth', 70); }
    if (e.type === 'boom') { const near = 1 / (1 + Math.hypot(e.x - game.heli.x, e.y - game.heli.y, e.z - game.heli.z) / 120); sound.tone(75, 1.1, 0.9 * near, 'sawtooth', 22); sound.rumble(near); input.rumble(near, 400); }
    if (e.type === 'crack') { sound.tone(1400, 0.18, 0.3, 'sawtooth', 120); input.rumble(0.6, 140); }
    if (e.type === 'click-off') { sound.tone(500, 0.08, 0.12, 'triangle', 380); input.rumble(0.25, 80); }
    if (e.type === 'crash') { input.rumble(1, 600); sound.tone(120, 0.7, 0.6, 'sawtooth', 28); }
    if (e.type === 'drill' && parked) store.set(parked.save());
    if (e.type === 'respawn' && game.test && !game.drill) { fly(startScenario(game.test, options)); toast('Test flight restarted'); return; }
    if (e.type === 'respawn' || e.type === 'switch') takeOver();
    if (e.type === 'hands') { input.setLever(game.heli.lever); input.clearTrim(); }
    if (e.type === 'ask') openCoach();
    if (e.type === 'attach' || e.type === 'release') { sound.tone(e.type === 'attach' ? 300 : 420, 0.1, 0.18, 'triangle', e.type === 'attach' ? 520 : 240); input.rumble(0.4, 90); }
    if (e.type === 'doused') { sound.hiss(); sound.tone(660, 0.18, 0.1, 'triangle', 880); input.rumble(0.3, 120); }
    if (e.type === 'click') { sound.shutter(); $('flash').classList.remove('on'); void $('flash').offsetWidth; $('flash').classList.add('on'); }
    if (e.type === 'missed') sound.tone(240, 0.25, 0.1, 'triangle', 150);
    if (e.type === 'job') [523, 659, 784].forEach((f, i) => setTimeout(() => sound.tone(f, 0.4, 0.12, 'triangle'), i * 140));
    if (['job', 'delivered', 'doused', 'pad', 'attach', 'switch', 'cargo-hit', 'cargo-lost', 'cut', 'found', 'good'].includes(e.type)) saveGame();
  }
}

// The compass is a strip of 100 degrees around the nose, or around where a pilot on foot looks.
const WIDE = 1.72, ROSE = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'], round = d => ((d % 360) + 540) % 360 - 180;
$('rose').innerHTML = Array.from({ length: 24 }, (_, i) => (i % 3 ? '<line y1="-3" y2="3"/>' : `<text y="5"${i ? '' : ' class="north"'}>${ROSE[i / 3]}</text>`)).join('');
function drawCompass(yaw, from, to) {
  const nose = -yaw * 180 / Math.PI, x = d => round(d - nose) * WIDE, sea = game.walk ? null : swellOf(game), place = (e, at) => { e.style.display = Math.abs(at) < 80 ? '' : 'none'; e.setAttribute('transform', `translate(${at.toFixed(1)})`); };
  [...$('rose').children].forEach((e, i) => place(e, x(i * 15)));
  // A target behind you waits at the edge on its side.
  $('toGoal').style.display = to ? '' : 'none'; if (to) $('toGoal').setAttribute('transform', `translate(${Math.max(-79, Math.min(79, x(Math.atan2(to.x - from.x, from.z - to.z) * 180 / Math.PI)))})`);
  if (sea) place($('toSwell'), x(-sea.from * 180 / Math.PI)); else $('toSwell').style.display = 'none';
}

/** Writes a readout, in the player's units. `exact` is for what has them already. */
const num = (id, text, exact = false) => { const v = exact ? text : inUnits(text); if ($(id).textContent !== v) $(id).textContent = v; };
function hud(dt) {
  const h = game.heli, j = game.current, sought = quarry(game), hunt = findOf(game.hunt), flight = game.test && !j && SCENARIOS.find(s => s.id === game.test), spied = !game.inLesson && findBrief(game);
  num('job', j ? dev.named(j) : flight ? dev.named({ id: flight.id, title: flight.name }) : game.free ? (game.calls.ring ? `${STUDENT} is calling` : 'Free flight') : game.awayNext ? 'You are needed elsewhere' : game.choosing ? 'Pick your next job' : 'All jobs done');
  const left = game.cargo.filter(c => !c.delivered).length;
  let line = j || game.tour ? game.brief : game.awayNext ? 'Open the world map to see which places have a job for you.' : hunt ? 'Found. Fly on, or pause and pick another test flight.' : game.choosing ? 'Press the button on the right to see what is open.' : 'Fly free, or pause and pick a job to fly again.';
  const calls = callBrief(game);
  if (game.free && (!hunt || !quarry(game))) line = calls && (game.near || Math.floor(game.time / 14) % 2 || /Land close|calling/.test(calls)) ? calls : freeBrief(game);
  if (game.held) line = game.inLesson ? game.brief + (game.heli.grounded ? '' : ` Move any control to ${game.drill && game.field.on ? 'go on' : 'start'}.`) : `${game.test ? 'Test flight. ' : ''}Move any control to start.`;
  else if (game.frozen) line = input.device === 'vr' ? 'Frozen in a steady hover. Hold the upper button on a control and move its thumbstick to change settings, or press Settings beside the collective.' : `Frozen in a steady hover. ${input.device === 'gamepad' && input.settings.bind.freeze ? tokenName(input.settings.bind.freeze) : 'K'} flies on.`;
  else if (game.calls.ring && calls) line = calls;
  else if (spied && (game.near || sought || !j)) line = spied;
  else if (game.walk) line = calls || game.brief;
  else if (game.servicing) line = game.servicing + '…';
  else if (j?.kind === 'teach') { const what = fieldOf(game).asks(game, game.field); line = `${game.brief} ${what ? handHint(what) : ''}`.trim(); }
  else if (h.grounded && h.lever < 0.3 && game.flown < 5) line = hint(0);
  else if (game.inLesson) line = game.brief;
  else if (game.flown > 1 && game.flown < 12) line = hint(1);
  else if (game.flown > 1 && game.flown < 22) line = hint(2);
  else if (j?.kind || game.tour || j?.logs || (game.talks && game.carry)) line = game.brief;
  else if (j && !h.grounded && crewSays(game)) line = crewSays(game);
  else if (j && game.carry) line = 'Lower the load into the red ring, then release it.';
  else if (j && !h.grounded && game.loadInReach() && !game.hookable()) line = 'Too fast to hook up. Slow to a hover over the load.';
  else if (j && !h.grounded && game.hookable()) line = 'The hook is in reach. Hook up now.';
  else if (j && left < game.cargo.length) line = `${left} more ${left > 1 ? 'loads' : 'load'} to deliver.`;
  if (resultFor > 0 && (resultFor -= dt) <= 0) showResult(null);
  if (dt > 0) showTips(j);
  num('brief', line);
  messages.step(dt); drawNotes();

  dev.notice(game); if (!told) num('version', `v${VERSION}${dev.marks}`);

  num('height', lengthText(h.agl), true);
  num('speed', speedText(Math.hypot(h.vx, h.vz)), true);
  // Green speed: the rotor is in clean air and lifting more for the same collective.
  $('speed').parentNode.classList.toggle('good', !h.grounded && h.lift > 0.5);
  if (h.lift > 0.9 && Math.hypot(h.vx, h.vz) > 8 && !h.grounded && !hud.told) { hud.told = true; toast('Translational lift: extra lift from speed, until you slow down', true); }
  num('climb', climbText(h.vy), true);
  num('fuel', Math.round(h.fuel / game.spec.fuelMax * 100) + '%');
  $('fuel').parentNode.classList.toggle('bad', h.fuel < game.spec.fuelMax * 0.2);
  const risk = !h.grounded && h.airspeed < T.vrsMaxAirspeed && h.sinkRatio > T.vrsEnter * 0.75;
  $('climb').parentNode.classList.toggle('bad', risk);
  num('health', Math.ceil(h.health) + '%');
  $('health').parentNode.hidden = h.health >= 99.5;
  num('gearbox', Math.round(100 - h.wear) + '%');
  $('gearbox').parentNode.hidden = h.wear < 1;
  const load = options.damage ? game.carry : null;
  $('load').parentNode.hidden = !load;
  if (load) { num('loadName', load.grade ? `Cargo, ${load.grade}` : 'Cargo'); num('load', Math.ceil(load.health) + '%'); $('load').parentNode.classList.toggle('bad', load.health < 50); }
  // Wind over the ground, with an arrow for rising or sinking air.
  const w = game.wind, blow = Math.hypot(w.x, w.z);
  num('windNow', game.options.wind === 'off' ? 'Wind off' : speedText(blow) + (w.y > 0.7 ? ' ▲' : w.y < -0.7 ? ' ▼' : ''));
  $('windBox').className = w.y > 0.7 ? 'up' : w.y < -0.7 ? 'down' : '';

  const used = h.power / Math.max(1, h.powerLimit);
  $('needle').style.height = Math.min(100, used / 1.25 * 100) + '%';
  $('needle').className = used > 1 ? 'over' : used > 0.88 ? 'high' : '';
  $('lever').style.bottom = h.lever * 100 + '%';
  // What hangs below against what the engine can hover with here. Fuel counts, so this grows as it burns.
  if ((hud.weigh = (hud.weigh ?? 0) - dt) <= 0 || hud.sheet?.of !== game) { hud.weigh = 0.4; hud.can = Math.floor(game.canLift() / 10) * 10; hud.sheet = null; }
  if (!hud.sheet) { hud.sheet = Object.assign(loadSheet(game), { of: game }); drawLoadBar($('liftBar'), $('liftParts'), hud.sheet); }
  const kg = Math.round(game.payload), share = kg / Math.max(1, hud.can);
  num('craft', AIRCRAFT[game.craft].name); num('lifting', (kg ? `${mass(kg)} / ` : 'Lifts ') + `${mass(hud.can)} ${massUnit()}`, true);
  $('lifting').parentNode.classList.toggle('bad', share > 1); $('lifting').parentNode.classList.toggle('tight', share > 0.85 && share <= 1);
  num('used', Math.min(199, Math.round(used * 100)) + '%');

  // Drift: where momentum is carrying you, relative to the nose.
  const s = Math.sin(h.yaw), c = Math.cos(h.yaw), f = 34 / 12;
  let dx = (h.vx * c - h.vz * s) * f, dy = (h.vx * s + h.vz * c) * f;
  const m = Math.hypot(dx, dy); if (m > 34) { dx *= 34 / m; dy *= 34 / m; }
  $('dot').setAttribute('cx', dx); $('dot').setAttribute('cy', dy); $('trail').setAttribute('x2', dx); $('trail').setAttribute('y2', dy);

  // Seen from above with the nose at the top. The arrow sits on the side the wind comes from.
  $('windMark').style.display = blow > 0.5 ? '' : 'none';
  $('windMark').setAttribute('transform', `rotate(${Math.atan2(w.x * c - w.z * s, -(w.x * s + w.z * c)) * 180 / Math.PI + 180})`);
  $('windMark').style.strokeWidth = 3 + Math.min(5, blow / 2);

  drawCompass(game.walk ? view.foot.yaw : h.yaw, game.walk ?? h, game.target());

  // Photo stops: the wedge is where the landmark should be, the gold dot where it is.
  const shot = photoStop(game), deg = 180 / Math.PI;
  $('photoSide').style.display = shot?.side ? '' : 'none'; $('photoDot').style.display = shot?.s.landmark ? '' : 'none';
  if (shot) {
    $('photoSide').setAttribute('transform', `rotate(${shot.side === 'left' ? -90 : 90})`); $('photoSide').setAttribute('class', shot.faces ? 'ok' : '');
    $('photoDot').setAttribute('transform', `rotate(${shot.at * deg})`);
  }
  $('photosNow').parentNode.hidden = !shot; if (shot) num('photosNow', Math.round(shot.done * 100) + '%');

  // Tail rotor: the white mark is your pedal, the gold box is where it has to be to hold the nose.
  const pedal = h.pedal ?? 0, need = h.pedalNeed ?? 0, at = v => 50 + 47 * Math.max(-1, Math.min(1, v)) + '%';
  // With the skids holding the nose there is nothing to balance yet, so only your pedal shows.
  $('pedalNeed').style.opacity = h.loose ?? 0;
  num('pedalName', input.assist ? 'Tail rotor, assist on' : 'Tail rotor');
  $('pedalNow').style.left = at(pedal); $('pedalNeed').style.left = at(need);
  $('pedals').classList.toggle('short', Math.abs(need) > 0.97);

  $('trimMark').style.display = input.cyclicTrimmed ? '' : 'none';
  $('trimMark').setAttribute('transform', `translate(${input.trim.right * 34} ${-input.trim.fwd * 34})`);
  $('trim').classList.toggle('set', input.cyclicTrimmed);
  $('trimPedal').classList.toggle('set', input.pedalTrimmed); $('trimPedal').hidden = input.assist;
  num('trim', input.assist ? 'Trim' : 'Trim both');
  $('pedalTrim').hidden = !input.pedalTrimmed; $('pedalTrim').style.left = at(input.trim.yaw);

  const heavy = game.tooHeavy && h.lever > 0.55;
  let warn = '', text = '';
  if (h.vrs > 0.3) { warn = 'vrs'; text = h.escaping ? 'Sliding out. Keep the power up' : input.assist ? 'Vortex ring: lean right with power, or forward with less' : 'Vortex ring: right cyclic and left pedal with power, or forward with less'; }
  else if (h.engineOut && !h.grounded) { text = h.agl > 40 ? `Engine out. Collective low, glide near 80 km/h. Rotor ${Math.round(h.rpm * 100)}%` : `Nose up to slow, then pull collective just above the ground. Rotor ${Math.round(h.rpm * 100)}%`; }
  else if (heavy) text = `Too heavy to lift: ${game.carry.mass} kg, and the ${AIRCRAFT[game.craft].name} can lift ${hud.can} kg. Release it`;
  else if (floatWarning(game)) { warn = 'rpm'; text = floatWarning(game); }
  else if (h.rpm < 0.94 && (!h.grounded || h.afloat)) { warn = 'rpm'; text = 'Rotor slowing: lower the collective'; }
  else if (h.hot > T.torqueGrace * 0.5) text = 'Over-torque: ease off the collective';
  else if (h.tailSlip > T.tailSlip * 0.5) text = 'Tail rotor losing grip: left pedal and gain speed';
  else if (h.fuel < game.spec.fuelMax * 0.1 && !h.grounded) text = 'Fuel low: land at a pad';
  else if (risk && h.sinkRatio > T.vrsEnter) text = 'Sinking too fast';
  else if (game.spin > 2.5 && game.aboard && (vr.on || !input.settings.callout)) text = game.stalled ? 'Basket spinning, winch stopped: fly forward or lower it' : 'Basket spinning: fly forward or lower it';
  else if (tailWarning(game)) text = tailWarning(game);
  else if (game.outside) text = game.place.leaving;
  else if (!input.assist && !h.grounded && h.pedalNeed < -0.97) text = 'Tail rotor at its limit: lower the collective';
  // The headset has no readouts beside the helicopter, so there the panel says what upsets the passengers.
  else if (vr.on && strainOf(game) && strainLevel(strainOf(game)) !== 'fine') text = strainOf(game).tip;
  if (game.crashed) warn = text = '';
  // A warning goes in the log when it comes up, not again while its numbers change.
  const kind = text.replace(/[\d.]+/g, ''); if (kind !== hud.kind) { hud.kind = kind; if (text) messages.note(text, { about: about(), warning: true }); }
  num('warn', text); $('warn').classList.toggle('on', !!text);
  if (warn === 'vrs' && (hud.buzz = (hud.buzz ?? 0) - dt) < 0) { hud.buzz = 0.25; input.rumble(0.3 + 0.5 * h.vrs, 220); }
  feelLine(dt);
  sound.map = game.map; sound.update(h, !game.crashed, warn, game.rain.here);

  const long = game.walk ? strapAtHand(game) : 0;
  $('strap').hidden = !long; if (long) num('strapLong', lengthText(long, true), true);
  num('camera', game.walk ? (view.foot.inside ? 'From behind' : 'First person') : { chase: 'First person', cockpit: 'Look down', down: 'Chase view' }[view.mode]);
  document.body.classList.toggle('onfoot', !!game.walk);
  $('out').hidden = !game.canStepOut;
  const lock = !game.walk && canLock(game), dark = !game.walk && canLight(game); $('light').hidden = !(dark || lock); if (lock) num('light', game.lampLock ? 'Free light' : 'Lock light'); else if (dark) num('light', game.light ? 'Light off' : 'Light on');
  num('hook', game.buttonLabel); $('hook').hidden = !game.buttonLabel;
  $('hook').classList.toggle('ready', game.buttonReady);
  $('switch').hidden = !game.canSwitch;
  $('slow').hidden = !game.coaching; if (game.coaching) num('slow', paceName());
  const comfort = !!game.tour || (game.aboard && !game.gauge?.whole), mood = game.tour ? game.mood : game.comfort, extra = $('extra').parentNode;
  extra.hidden = !(comfort || game.rig === 'bucket');
  num('extraName', !comfort ? 'Water' : TOURS[game.tour]?.patient ? 'Patient' : 'Comfort');
  num('extra', comfort ? Math.ceil(mood) + '%' : Math.round(game.water) + ' kg');
  const goal = standing(game), all = short.matches ? performance.now() < peek : input.settings.medalList;
  $('medals').hidden = !goal || resultFor > 0;
  if (goal) {
    const own = all ? wingText(game) : '', key = [game.current.id, goal.medal, goal.now, goal.out, own, all, short.matches, ...Object.values(units)].join();
    if (hud.goal !== key) {
      hud.goal = key;
      $('medalNow').replaceChildren(dot(goal.medal), short.matches && !all ? MEDALS[goal.medal] : `${MEDALS[goal.medal]} so far${goal.now ? `, ${inUnits(goal.now)}` : ''}${goal.out ? `, ${inUnits(goal.out)}` : ''}`);
      $('medalRows').replaceChildren(...(all ? goal.rows.map(r => { const s = document.createElement('span'); s.className = r.met ? 'met' : ''; s.append(dot(r.medal), inUnits(upper(r.text))); return s; }) : []), ...(own ? [Object.assign(document.createElement('span'), { className: 'own', textContent: inUnits(own) })] : []));
    }
  }
  const gauge = game.gauge, more = gauge?.extra;
  $('fieldA').parentNode.hidden = !gauge; $('fieldB').parentNode.hidden = !more;
  if (gauge) { num('fieldAName', gauge.name); num('fieldA', gauge.text); $('fieldA').parentNode.classList.toggle('bad', !!gauge.bad); }
  const air = gauge?.air; $('airNow').parentNode.hidden = !air;
  if (air) { num('airNow', air.text); $('airNow').parentNode.classList.toggle('good', air.good); }
  if (more) { num('fieldBName', more[0]); num('fieldB', more[1]); }
  $('sight').hidden = !game.aiming; $('sight').style.setProperty('--dwell', Math.round(100 * (fieldOf(game)?.dwell?.(game, game.field) ?? 0))); $('sight').classList.toggle('on', !!game.field?.on || game.near?.why === 'hold');
  drawSides(game);
  drawCallout(game, view, input.settings.callout && !vr.on && running && !document.querySelector('.sheet:not([hidden])'));
  $('fireNow').parentNode.hidden = j?.kind !== 'fire';
  if (j?.kind === 'fire') num('fireNow', Math.ceil(fireLeft(game)) + '%');
  extra.classList.toggle('bad', comfort && mood < 40);

  const t = game.target(), mk = $('marker');
  mk.hidden = !t || !!game.crashed;
  if (t) {
    const p = view.project({ x: t.x, y: t.y + 3, z: t.z });
    // Keep the marker clear of the readouts and the buttons.
    const top = $('top').getBoundingClientRect().bottom + 54, buttons = $('actions').getBoundingClientRect(), half = mk.offsetWidth / 2 + 8;
    const tall = innerHeight > innerWidth, right = (tall ? innerWidth : buttons.left) - half, low = tall ? buttons.top - 8 : innerHeight * 0.75;
    const x = Math.min(right, Math.max(half + (tall ? 64 : innerHeight < 560 ? 244 : 64), p.x)), y = Math.max(top, Math.min(low, p.y));
    // The readouts beside the helicopter come first: the marker's words move over to their left.
    const by = $('callout').hidden ? null : $('callout').getBoundingClientRect(), hits = by && x + half > by.left && x - half < by.right && y > by.top && y - mk.offsetHeight < by.bottom;
    mk.style.translate = `${hits ? (by.left - half > (tall ? 64 : 244) ? by.left - half : by.right + half) : x}px ${y}px`;
    num('markText', t.heavy ? `${t.label}, too heavy for the ${AIRCRAFT[game.craft].name}` : t.label); mk.classList.toggle('heavy', !!t.heavy); num('markDist', lengthText(Math.hypot(t.x - (game.walk ?? h).x, t.z - (game.walk ?? h).z)), true);
  }
  if ((toastFor -= dt) < 0) $('toast').classList.remove('on');
}

/** Around the middle of the view while filming the fire: a ring of its sides, green where they are on film. The pilot is always at the bottom, facing the fire. */
function drawSides(game) {
  const w = $('sight').hidden || vr.on ? null : filmed(game), box = $('sides'); box.toggleAttribute('hidden', !w); if (!w) return;
  const ring = box.querySelector('g');
  if (!ring.firstChild) ring.innerHTML = w.sides.map((_, i) => { const at = k => `${(44 * Math.sin((i + k) * Math.PI * 2 / SIDES)).toFixed(2)} ${(44 * Math.cos((i + k) * Math.PI * 2 / SIDES)).toFixed(2)}`; return `<path d="M${at(0.06)}A44 44 0 0 0 ${at(0.94)}"/>`; }).join('');
  w.sides.forEach((s, i) => ring.children[i].classList.toggle('on', s >= 1)); ring.setAttribute('transform', `rotate(${(w.angle * 180 / Math.PI).toFixed(1)})`);
}

/** The sling line in the hand: ticks over the last meter of loose line, a firm one as it goes tight, and a buzz that grows with the weight it takes. */
function feelLine(dt) {
  const left = game.crashed ? null : game.lineLeft, was = hud.left; hud.left = left; if (left === null && !(was > 0 && !game.crashed && game.carry && !game.carry.onGround)) return;
  if (left > 0) { if (was > left && left < 1 && Math.floor(was * 4) > Math.floor(left * 4)) input.rumble(0.18, 25); return; }
  if (was > 0) { input.rumble(0.45, 70); sound.tone(150, 0.09, 0.14, 'triangle', 110); hud.pull = 0.15; }
  if ((hud.pull = (hud.pull ?? 0) - dt) < 0) { hud.pull = 0.12; const share = Math.min(1, game.tension / (game.carry.mass * T.gravity)); if (share > 0.05) input.rumble(0.12 + 0.3 * share, 90); }
}

function menus(actions, moves) {
  const panel = ['start', 'pause', 'settingsPanel', 'gaugePanel', 'calPanel', 'controlsPanel', 'testPanel', 'tunePanel', 'hangar', 'jobsPanel', 'mapsPanel', 'messagesPanel', 'codexPanel', 'devPanel', 'statesPanel', 'notesPanel', 'overridePanel', 'pathPanel', 'releasePanel', 'practicePanel', 'coursePanel', 'coachPanel', 'musicPanel'].map($).find(p => !p.hidden);
  if (panel?.id === 'notesPanel' && (actions.includes('dev') || actions.includes('pause'))) return closeNotes(true);
  if (panel?.id === 'notesPanel' && moves.includes('back')) return closeNotes(false);
  if (panel?.id === 'overridePanel' && actions.includes('pause')) { only(null); return pause(false); }
  if (panel?.id === 'overridePanel' && moves.includes('back')) return $('overrideDone').click();
  if (panel?.id === 'settingsPanel' && actions.includes('pause')) { only(null); return pause(false); }
  if (panel?.id === 'settingsPanel' && moves.includes('back')) return $('settingsDone').click();
  if (panel?.id === 'musicPanel') { tunes.refresh(); if (actions.includes('pause')) { only(null); return pause(false); } if (moves.includes('back')) return $('musicDone').click(); }
  if (panel?.id === 'gaugePanel') { gauges.refresh(); if (actions.includes('pause')) { vr.pit.editor.carry = null; only(null); return pause(false); } if (moves.includes('back')) return $('gaugeDone').click(); }
  if (panel?.id === 'calPanel') { guidePanel.refresh(); if (actions.includes('pause')) { only(null); return pause(false); } if (moves.includes('back')) return $('calDone').click(); }
  if (panel?.id === 'start' && started && moves.includes('back')) return only('pause');
  if ((panel?.id === 'practicePanel' || (panel?.id === 'coursePanel' && courseFrom === 'pause')) && actions.includes('pause')) { only(null); return pause(false); }
  if (panel?.id === 'coursePanel' && moves.includes('back')) return $('courseDone').click();
  if (panel?.id === 'coachPanel' && actions.includes('pause')) return coachFly(game.drill && !game.coaching && waitInAir);
  if (panel?.id === 'coachPanel' && moves.includes('back')) return $('coachDone').click();
  if (panel?.id === 'practicePanel' && moves.includes('back')) return $('practiceDone').click();
  if (panel?.id === 'releasePanel' && (actions.includes('pause') || moves.includes('back'))) return $('releaseDone').click();
  if (panel?.id === 'pathPanel' && (actions.includes('pause') || moves.includes('back'))) return $('pathDone').click();
  if (panel?.id === 'statesPanel' && (actions.includes('dev') || actions.includes('pause') || moves.includes('back'))) return $('statesDone').click();
  if (panel?.id === 'devPanel') {
    if (actions.includes('dev') || actions.includes('pause')) { only(null); return pause(false); }
    if (moves.includes('back')) return $('devDone').click();
  }
  if (panel?.id === 'pause' && actions.includes('dev')) return paths.story ? openNotes('pause') : openDev();
  if (panel?.id === 'tunePanel') {
    tuner.tick();
    if (actions.includes('pause')) return $('tuneFly').click();
  }
  if (panel?.id === 'controlsPanel') {
    num('padNote', padText()); tuner.tick();
    if (menu.seen !== input.padState) { menu.seen = input.padState; menu.show(); }
    if (actions.includes('pause')) return $('controlsDone').click();
  } else if (panel?.id === 'hangar' && actions.includes('pause')) return closeHangar(true);
  else if (panel?.id === 'jobsPanel' && actions.includes('pause')) return closeJobs(true);
  else if (panel?.id === 'mapsPanel' && actions.includes('pause')) return closeMaps(true);
  else if (panel?.id === 'messagesPanel' && (actions.includes('pause') || actions.includes('messages'))) return closeMessages(true);
  else if (panel?.id === 'codexPanel' && actions.includes('pause')) return closeCodex(true);
  else if (panel?.id === 'testPanel' && actions.includes('pause')) return $('testDone').click();
  else if (panel && actions.includes('pause')) return (panel.id === 'pause' ? $('resume') : $('go')).click();
  if (panel?.id === 'start' && actions.includes('hook') && !moves.includes('ok')) return $('go').click();
  for (const m of moves) {
    // Nothing to pick in the log, so up and down scroll it.
    if (panel?.id === 'messagesPanel' && (m === 'up' || m === 'down')) { $('messagesList').scrollTop += m === 'up' ? -120 : 120; continue; }
    if (panel?.id === 'coachPanel' && !$('coachMenu').childElementCount && (m === 'up' || m === 'down')) { $('coachPanel').scrollTop += m === 'up' ? -120 : 120; $('coachList').scrollTop += m === 'up' ? -120 : 120; continue; }
    if (panel?.id === 'releasePanel' && (m === 'up' || m === 'down')) { $('releaseList').scrollTop += m === 'up' ? -120 : 120; continue; }
    // While reading, up and down scroll, and left and right pick a button.
    if (panel?.id === 'codexPanel' && codex.reading && 'up down left right'.includes(m)) { if (m === 'up' || m === 'down') $('codexList').scrollTop += m === 'up' ? -120 : 120; else moveFocus(panel, m === 'left' ? -1 : 1); continue; }
    if (moveGrid(panel, m)) continue;
    if (m === 'up') moveFocus(panel, -1);
    if (m === 'down') moveFocus(panel, 1);
    if (m === 'left' || m === 'right') nudge(panel, m === 'right' ? 1 : -1);
    if (m === 'ok') { const b = document.activeElement; (panel.contains(b) && /BUTTON|SUMMARY/.test(b.tagName) ? b : panel.querySelector('.main')).click(); return; }
    if (m === 'back') { if (panel.id === 'controlsPanel') $('controlsDone').click(); else if (panel.id === 'tunePanel') $('tuneBack').click(); else if (panel.id === 'testPanel') $('testDone').click(); else if (panel.id === 'hangar') $('hangarDone').click(); else if (panel.id === 'jobsPanel') $('jobsDone').click(); else if (panel.id === 'mapsPanel') $('mapsDone').click(); else if (panel.id === 'messagesPanel') $('messagesDone').click(); else if (panel.id === 'codexPanel') $('codexDone').click(); else if (panel.id === 'musicPanel') $('musicDone').click(); else if (panel.id === 'pause') $('resume').click(); return; }
  }
}

let vrWait = 0, vrFly = 0, vrSay = null; // seconds since the readouts were last worked out for the headset
/** The page's own clock. In the headset, the headset calls `frame` instead. */
function tick(now) { if (vr.on) return; requestAnimationFrame(tick); frame(now); }
function frame(now) {
  const dt = Math.min(0.1, last ? (now - last) / 1000 : 0.016);
  last = now;
  if (vr.on) vr.read(dt);
  input.live = live.open && flying(); input.walk(!!game.walk); input.canStepOut = game.canStepOut; input.canLight = !game.walk && (canLight(game) || canLock(game)); input.heading = vr.on ? vr.heading : view.foot.yaw;
  if (flying()) sync(game, input);
  const tuningHands = vr.on && vr.pit.mode === 'tune'; guide.sit(tuningHands); // before the controls, so a flight that goes on finds them as they were
  input.update(flying() || tuningHands ? dt : 0); guide.update(dt);
  game.realCenter = input.settings.realCenter; game.stickStays = vr.on && !vr.pit.force(input);
  if (game.walk) { game.walk.at = vr.on ? vr.pit.strap : -1; game.walk.hands = vr.on && flying() ? vr.hands() : null; } // in VR the hands say which strap, and carry things
  const actions = input.take().filter(a => !(a === 'keep' ? (saveControls(), tuner.refresh(), 1) : a === 'centre' && (vr.fresh = true))), moves = input.takeMenu();
  if (flying()) {
    for (const a of actions) {
      if (a === 'pause') { pause(true); break; }
      if (a === 'hook') game.toggleHook();
      if (a === 'out') door(game);
      if (a === 'light') vr.on ? switchLamp(game) : toggleLight(game);
      if (a === 'heat') goggles();
      if (a === 'tablet') { input.settings.vrTablet = !input.settings.vrTablet; menu.save(); }
      // While the coach flies, the hands are free, and the buttons that trim or freeze set how fast time goes.
      if (game.coaching && ['freeze', 'trimmed', 'slower'].includes(a)) { if (a === 'trimmed') input.clearTrim(); slower(); continue; }
      if (a === 'freeze') { reply(freeze(game, input)); sound.tone(game.frozen ? 520 : 700, 0.07, 0.08); }
      if (a === 'mirror') { input.settings.vrMirror = !input.settings.vrMirror; menu.save(); }
      if (a === 'messages') { openMessages(null); break; }
      if (a === 'dev') { openTools(); break; }
      if (paths.story && ['jump', 'again', 'nextTest'].includes(a)) { reply('That is a testing shortcut. In the story, use Pause, then Developer override.'); continue; }
      if (a === 'jump') dev.app.jump();
      if (a === 'again') dev.app.again();
      if (a === 'nextTest') nextTest();
      if (a === 'live') live.show();
      if (a === 'view') changeView();
      if (a === 'shorter' || a === 'longer') pullStrap(game, a === 'longer' ? 1 : -1);
      if (a === 'sling') toggleSling();
      if (a === 'recentre') { if (game.walk) view.foot.yaw = game.walk.face; else view.recentre(game.heli.yaw); }
      if (a === 'trimmed') { reply({ trim: input.assist ? 'Trim set' : 'Cyclic and tail rotor trimmed', trimPedal: 'Tail rotor trimmed', trimCyclic: 'Cyclic trimmed' }[input.trimWhich]); sound.tone(700, 0.04, 0.08); }
      if (a === 'assisted') reply('Tail rotor assist is on, so it needs no trim');
      if (a === 'cleared') { reply({ trim: 'Trim cleared', trimPedal: 'Tail rotor trim cleared', trimCyclic: 'Cyclic trim cleared', center: 'Cyclic centered' }[input.trimWhich]); sound.tone(420, 0.06, 0.08); }
    }
  } else menus(actions, moves);
  if (flying() && live.open) { for (const m of moves) live.move(m); tuner.tick(); if (!vr.on) $('live').style.setProperty('--under', $('top').getBoundingClientRect().bottom + 8 + 'px'); }
  if (flying()) {
    // Test flights that begin in the air wait for the first touch of a control.
    takeOver();
    if (game.held && !((game.wait -= dt) > 0) && (Math.hypot(input.fwd, input.right, input.yaw) > 0.05 || Math.abs(input.lever - game.heli.lever) > 0.01)) game.held = false;
    bank = game.held || game.frozen ? 0 : bank + dt * dev.speed * (game.coaching ? input.settings.coachPace : 1);
    // A mistake in the rules must never stop the picture: skip the rest of this frame and say so.
    if (game.field || game.light) { if (vr.on) vr.aim(game, dt); game.sight = view.sight(game.heli); game.crewLight = input.device === 'touch'; }
    game.autoFuel = input.settings.autoFuel;
    try { while (bank >= STEP && !game.held && !game.frozen) { game.step(input, STEP); bank -= STEP; } } catch (e) { bank = 0; report(e); }
    if (paths.story) past.watch(game);
    handleEvents();
    if ((saveIn -= dt) < 0) { saveIn = 5; saveGame(); }
  }
  // With a camera stick in hand, nothing else may turn the camera.
  view.follows = input.device !== 'gamepad' || input.settings.cameraFollows;
  view.level = input.settings.cockpitLevel;
  view.turnCamera(input.look, input.feel.lookSpeed, flying() ? dt : 0);
  if (input.drag.x || input.drag.y) { if (flying()) view.drag(input.drag.x, input.drag.y); input.drag = { x: 0, y: 0 }; }
  view.mirror = input.settings.slingMirror && !vr.on; view.feel = input.feel; view.hands = input;
  const look = view.insetFor(game), box = $('inset'), on = input.settings.slingView;
  $('sling').hidden = !look.name;
  // Like the button under it, this one says what it does next.
  const next = slingNext(input.settings, !!look.sling), does = next === 'camera' ? look.name : next === 'mirror' ? 'Mirror' : `Close ${look.mirror ? 'mirror' : 'view'}`;
  if (look.name) num('sling', does); $('sling').classList.toggle('open', on);
  box.hidden = !(running && on && look.name); box.classList.toggle('mirror', !!look.mirror); box.style.setProperty('--size', input.feel.slingSize); view.noseCue = input.settings.noseCue; view.inset = null;
  if (!box.hidden && !vr.on) { num('insetName', look.title); num('insetHint', `${slingKey()}: ${next === 'mirror' ? 'mirror' : 'close'}`); const r = box.getBoundingClientRect(); view.inset = { x: r.left + 2, y: r.top + 2, w: r.width - 4, h: r.height - 4 }; }
  if (vr.on) {
    // Nobody sees the page, so its readouts only have to keep up with the gauges' texts.
    view.inset = null; vrWait += dt; vrFly += flying() ? dt : 0;
    if (vrWait > 0.1) { hud(vrFly); vrSay = vr.say(game); vrWait = vrFly = 0; }
    vr.show(game, dt, vrSay ??= vr.say(game));
  }
  view.update(game, flying() ? dt : 0);
  if (!vr.on) hud(flying() ? dt : 0);
}

// Anything that breaks shows next to the version number, so it can be read out.
function report(e) { const text = e?.message ?? String(e); if (text === told) return; told = text; console.error(e); $('version').textContent = `v${VERSION} error: ${text}`; }
addEventListener('error', e => report(e.error ?? e.message));
document.body.dataset.device = input.device;
setInterval(() => { document.body.dataset.device = input.device; }, 300);
showHome();
showPath();
$('go').disabled = false;
self.claude?.hot?.snapshot?.(() => { saveGame(); return {}; });
// For the browser console and the automated checks.
self.heliGame = { get game() { return game; }, vr, input, view, JOBS, dev };
requestAnimationFrame(tick);
self.gameStarted?.(); // the page stops watching over the start
