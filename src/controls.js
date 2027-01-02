// Controller bindings and control settings: defaults, names, saving. No page code.
// A binding is a token: "b6" is a button or trigger, "a3-" half a stick axis,
// "s0" and "s1" are the whole left and right sticks.
import { cleanLinks } from './radio.js';
import { cleanPanel } from './panel.js';
import { cleanUnits } from './units.js';
import { cleanOwn, cleanPreset } from './presets.js';
import { changedOnly, cleanTune, freshTune } from './feel.js';

export const ACTIONS = [
  { id: 'cyclic', name: 'Cyclic', stick: true },
  { id: 'look', name: 'Camera', stick: true },
  { id: 'pedalL', name: 'Tail rotor left' },
  { id: 'pedalR', name: 'Tail rotor right' },
  { id: 'colUp', name: 'Collective up' },
  { id: 'colDown', name: 'Collective down' },
  { id: 'trim', name: 'Trim both (hold to clear)' },
  { id: 'trimPedal', name: 'Trim tail rotor only' },
  { id: 'trimCyclic', name: 'Trim cyclic only' },
  { id: 'hook', name: 'Hook or release' },
  { id: 'out', name: 'Get out or in (or hold Hook or release)' },
  { id: 'view', name: 'Change view' },
  { id: 'sling', name: 'Sling view, mirror, off (or hold Change view)' },
  { id: 'recentre', name: 'Centre the camera' },
  { id: 'light', name: 'Light on or off, or lock a searchlight in place (or hold Centre the camera)' },
  { id: 'heat', name: 'Infrared goggles on or off' },
  { id: 'live', name: 'Settings while flying' },
  { id: 'pause', name: 'Pause' },
  { id: 'dev', name: 'Developer tools, or notes in the story' },
  { id: 'jump', name: 'Testing: jump to the target' },
  { id: 'again', name: 'Testing: start the mission over' },
  { id: 'nextTest', name: 'Testing: next test flight' },
  { id: 'freeze', name: 'Testing: freeze in a steady hover, and fly on' },
];

const PEDALS_ON_TRIGGERS = { pedalL: 'b6', pedalR: 'b7', colUp: 'b5', colDown: 'b4' };
const COLLECTIVE_ON_TRIGGERS = { pedalL: 'b4', pedalR: 'b5', colUp: 'b7', colDown: 'b6' };

/** Force trim moves where a control rests. As in a helicopter, pushing against it still reaches the end of its travel, both ways. */
export const trimmed = (trim, v) => { const m = Math.min(1, Math.max(-1, v)); return Math.min(1, Math.max(-1, trim + m * (m > 0 ? 1 - trim : 1 + trim))); };

export const defaults = () => ({
  v: 1,
  bind: { cyclic: 's0', look: 's1', ...PEDALS_ON_TRIGGERS, trim: 'b2', trimPedal: 'b1', trimCyclic: 'b10', hook: 'b0', out: '', view: 'b3', sling: '', recentre: 'b11', light: '', heat: '', live: 'b8', pause: 'b9', dev: '', jump: '', again: '', nextTest: '', freeze: '' },
  dpadPedals: true, dualSense: true, medalList: true, slingView: true, slingMirror: false, noseCue: true, callout: true, autoFuel: true, invertX: false, invertY: false, cameraFollows: false, cockpitLevel: false,
  realCenter: false, assistPad: false, assistVR: false, vrLatch: false, vrWrist: false, vrSnap: false, vrLabels: true, vrMirror: true, coachPace: 0.5, vrTablet: false, vrFollow: true, assistOther: true, swapThumbs: false,
  music: true, musicRepeat: false, musicLevel: 2, musicLinks: [],
  vrCyclic: 'stay', vrPreset: 'standard', vrOwn: null, units: cleanUnits(), panel: cleanPanel(),
  tune: freshTune(),
});

/** The sling view goes round: game camera, mirror, off. Views with no mirror only go on and off. */
export const slingNow = s => (!s.slingView ? 'off' : s.slingMirror ? 'mirror' : 'camera');
export const slingNext = (s, mirrored = true) => (!s.slingView ? 'camera' : mirrored && !s.slingMirror ? 'mirror' : 'off');
export function turnSling(s, mirrored = true) {
  const to = slingNext(s, mirrored);
  s.slingView = to !== 'off';
  if (mirrored) s.slingMirror = to === 'mirror';
  return to;
}

export function load(saved) {
  const d = defaults();
  if (saved?.v !== 1) return d;
  const bind = { ...d.bind };
  const kept = new Set();
  for (const a of ACTIONS) if (/^(s[01]|b\d+|a\d+[+-])$/.test(saved.bind?.[a.id]) && !!a.stick === saved.bind[a.id].startsWith('s')) { bind[a.id] = saved.bind[a.id]; kept.add(a.id); }
  // An action that is newer than the save must not take a button the player already uses.
  for (const a of ACTIONS) if (!kept.has(a.id) && ACTIONS.some(o => kept.has(o.id) && bind[o.id] === bind[a.id])) bind[a.id] = '';
  const out = { ...d, bind, units: cleanUnits(saved.units), panel: cleanPanel(saved.panel), vrPreset: cleanPreset(saved.vrPreset), vrOwn: cleanOwn(saved.vrOwn), tune: cleanTune(saved.tune) };
  for (const k in d) if (typeof d[k] === 'boolean' && typeof saved[k] === 'boolean') out[k] = saved[k];
  if (['stay', 'force', 'craft'].includes(saved.vrCyclic)) out.vrCyclic = saved.vrCyclic;
  if (Number.isInteger(saved.musicLevel) && saved.musicLevel >= 0 && saved.musicLevel < 5) out.musicLevel = saved.musicLevel;
  out.musicLinks = cleanLinks(saved.musicLinks);
  return out;
}

export const save = s => ({ ...s, tune: changedOnly(s.tune) });

// The text a player copies out. It carries every value, so it can become the new default.
export const exportText = s => JSON.stringify({ game: 'helicopter-transport', ...s }, null, 1);
export function importText(text) {
  const at = text.indexOf('{'), end = text.lastIndexOf('}');
  let data;
  try { data = JSON.parse(text.slice(at, end + 1)); } catch { throw new Error('That is not a settings export.'); }
  if (data?.game !== 'helicopter-transport' || data.v !== 1) throw new Error('That is not a settings export from this game.');
  return load(data);
}

// Binding something that is already in use swaps the two, so nothing is ever lost.
export function rebind(settings, id, token) {
  const b = settings.bind, other = Object.keys(b).find(k => k !== id && b[k] === token);
  if (other) b[other] = b[id];
  b[id] = token;
}

export const triggersHold = s => (s.bind.colUp === 'b7' && s.bind.colDown === 'b6' ? 'collective' : s.bind.pedalL === 'b6' && s.bind.pedalR === 'b7' ? 'pedals' : 'custom');
export const setTriggers = (s, what) => { for (const [id, t] of Object.entries(what === 'collective' ? COLLECTIVE_ON_TRIGGERS : PEDALS_ON_TRIGGERS)) rebind(s, id, t); };

const BUTTONS = ['A', 'B', 'X', 'Y', 'LB', 'RB', 'LT', 'RT', 'View', 'Menu', 'Left stick click', 'Right stick click', 'D-pad up', 'D-pad down', 'D-pad left', 'D-pad right', 'Home'];
export function tokenName(t) {
  if (!t) return 'Not set';
  if (t === 's0') return 'Left stick';
  if (t === 's1') return 'Right stick';
  const n = parseInt(t.slice(1), 10);
  if (t[0] === 'b') return BUTTONS[n] ?? 'Button ' + (n + 1);
  const dir = n % 2 ? (t.endsWith('-') ? 'up' : 'down') : t.endsWith('-') ? 'left' : 'right';
  return n < 4 ? `${n < 2 ? 'Left' : 'Right'} stick ${dir}` : `Axis ${n + 1}${t.slice(-1)}`;
}
