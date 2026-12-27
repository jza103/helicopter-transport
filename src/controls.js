// Controller bindings and control settings: defaults, names, saving. No page code.
// A binding is a token: "b6" is a button or trigger, "a3-" half a stick axis,
// "s0" and "s1" are the whole left and right sticks.
export const ACTIONS = [
  { id: 'cyclic', name: 'Cyclic', stick: true },
  { id: 'look', name: 'Camera', stick: true },
  { id: 'pedalL', name: 'Tail rotor left' },
  { id: 'pedalR', name: 'Tail rotor right' },
  { id: 'colUp', name: 'Collective up' },
  { id: 'colDown', name: 'Collective down' },
  { id: 'trim', name: 'Trim (hold to clear)' },
  { id: 'hook', name: 'Hook or release' },
  { id: 'view', name: 'Look down' },
  { id: 'recentre', name: 'Centre the camera' },
  { id: 'pause', name: 'Pause' },
];

const PEDALS_ON_TRIGGERS = { pedalL: 'b6', pedalR: 'b7', colUp: 'b5', colDown: 'b4' };
const COLLECTIVE_ON_TRIGGERS = { pedalL: 'b4', pedalR: 'b5', colUp: 'b7', colDown: 'b6' };

export const defaults = () => ({
  v: 1,
  bind: { cyclic: 's0', look: 's1', ...PEDALS_ON_TRIGGERS, trim: 'b2', hook: 'b0', view: 'b3', recentre: 'b11', pause: 'b9' },
  invertX: false, invertY: false, cameraReturns: true,
  assistPad: false, assistOther: true, swapThumbs: false,
});

export function load(saved) {
  const d = defaults();
  if (saved?.v !== 1) return d;
  const bind = { ...d.bind };
  for (const a of ACTIONS) if (/^(s[01]|b\d+|a\d+[+-])$/.test(saved.bind?.[a.id]) && !!a.stick === saved.bind[a.id].startsWith('s')) bind[a.id] = saved.bind[a.id];
  const out = { ...d, bind };
  for (const k in d) if (typeof d[k] === 'boolean' && typeof saved[k] === 'boolean') out[k] = saved[k];
  return out;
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
  if (t === 's0') return 'Left stick';
  if (t === 's1') return 'Right stick';
  const n = parseInt(t.slice(1), 10);
  if (t[0] === 'b') return BUTTONS[n] ?? 'Button ' + (n + 1);
  const dir = n % 2 ? (t.endsWith('-') ? 'up' : 'down') : t.endsWith('-') ? 'left' : 'right';
  return n < 4 ? `${n < 2 ? 'Left' : 'Right'} stick ${dir}` : `Axis ${n + 1}${t.slice(-1)}`;
}
