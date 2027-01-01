// Where the gauges stand on the VR panel: the layouts to start from, and moving gauges by hand. No drawing in here.
// Places are the middle of a gauge in meters, x right and y up, from the pilot's eyes. The player's own layout is part of the
// settings: `panel: { use, own }`, where `use` is one of LAYOUTS or 'own'.

export const PANEL_Z = -0.668; // m, how far ahead of the eyes the panel is
/** What can be moved, with its width and height in meters. */
export const GAUGES = {
  speed: { name: 'Speed', w: 0.116, h: 0.116 }, horizon: { name: 'Horizon', w: 0.116, h: 0.116 }, height: { name: 'Height', w: 0.116, h: 0.116 },
  climb: { name: 'Climb', w: 0.116, h: 0.116 }, compass: { name: 'Compass', w: 0.134, h: 0.134 }, power: { name: 'Torque', w: 0.116, h: 0.116 },
  inputs: { name: 'Controls', w: 0.112, h: 0.112 }, pedals: { name: 'Pedals, skids', w: 0.46, h: 0.024 }, screen: { name: 'Mission screen', w: 0.49, h: 0.112 },
};
/** Where gauges may stand: right of the buttons and below the strip with the warnings. Below the panel they get a plate of their own. */
export const AREA = { left: -0.305, right: 0.33, top: -0.318, bottom: -0.765 };
export const LAYOUTS = {
  // The FAA's order (14 CFR 29.1321): the horizon top center, the compass right below it, speed on its left, height on its
  // right. The climb gauge is at the lower right, as in the standard six. That set's turn coordinator, lower left, is not in
  // this game, so the controls stand there. Torque and rotor are on the side of the collective.
  faa: { name: 'FAA standard', about: 'Horizon at the top center, compass below it, speed left, height right, climb at the lower right.', at: {
    speed: [-0.122, -0.409], horizon: [0.005, -0.409], height: [0.132, -0.409], climb: [0.132, -0.538], compass: [0.005, -0.538], inputs: [-0.122, -0.538], power: [-0.243, -0.409], pedals: [-0.053, -0.335], screen: [0.005, -0.683] } },
  climb: { name: 'Climb in the middle', about: 'The layout of version 0.74: climb front and center, controls and compass beside it.', at: {
    speed: [-0.235, -0.415], inputs: [-0.115, -0.415], climb: [0.005, -0.415], compass: [0.1325, -0.415], height: [0.262, -0.415], power: [0.262, -0.54], horizon: [0.262, -0.682], pedals: [-0.053, -0.335], screen: [-0.05, -0.541] } },
};
const IDS = Object.keys(GAUGES), STEP = 0.005, LINE = 0.01; // m: the grid, and how near to another gauge's middle it falls in line with it
const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), round = v => Math.round(v * 1e4) / 1e4;

/** The places in use. The same object comes back until something has moved. */
export const placesOf = panel => (panel.use === 'own' && panel.own) || LAYOUTS[panel.use]?.at || LAYOUTS.faa.at;
const inside = (id, [x, y]) => { const { w, h } = GAUGES[id]; return [round(clamp(x, AREA.left + w / 2, AREA.right - w / 2)), round(clamp(y, AREA.bottom + h / 2, AREA.top - h / 2))]; };
/** Which gauges would be covered if this one stood there. */
export const covers = (places, id, [x, y]) => IDS.filter(o => o !== id && places[o] && Math.abs(places[o][0] - x) < (GAUGES[o].w + GAUGES[id].w) / 2 - 1e-4 && Math.abs(places[o][1] - y) < (GAUGES[o].h + GAUGES[id].h) / 2 - 1e-4);
/** The free place nearest to this one, or nothing when the panel is full. */
function nearest(places, id, at) {
  const from = inside(id, at); if (!covers(places, id, from).length) return from;
  const { w, h } = GAUGES[id]; let best = null, least = Infinity;
  for (let x = AREA.left + w / 2; x <= AREA.right - w / 2 + 1e-9; x += STEP) for (let y = AREA.top - h / 2; y >= AREA.bottom + h / 2 - 1e-9; y -= STEP) {
    const d = Math.hypot(x - from[0], y - from[1]); if (d < least && !covers(places, id, [x, y]).length) { least = d; best = [round(x), round(y)]; }
  }
  return best;
}
/**
 * The layout after a gauge is put down somewhere. It falls in line with others nearby. On the middle of another gauge the two
 * change places, and a place that is partly taken becomes the nearest free one, so gauges never cover each other.
 */
export function drop(places, id, x, y) {
  const others = IDS.filter(o => o !== id), line = (v, i) => others.map(o => places[o][i]).filter(p => Math.abs(p - v) < LINE).sort((a, b) => Math.abs(a - v) - Math.abs(b - v))[0] ?? Math.round(v / STEP) * STEP;
  const exact = inside(id, [x, y]), at = inside(id, [line(x, 0), line(y, 1)]);
  for (const p of [at, exact]) if (!covers(places, id, p).length) return { ...places, [id]: p };
  const other = others.find(o => Math.abs(places[o][0] - x) < GAUGES[o].w * 0.3 && Math.abs(places[o][1] - y) < GAUGES[o].h * 0.3);
  if (other) {
    const rest = { ...places }; delete rest[other]; delete rest[id];
    const a = nearest(rest, id, places[other]), b = a && nearest({ ...rest, [id]: a }, other, places[id]), far = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1]);
    if (b && far(a, places[other]) < 0.03 && far(b, places[id]) < 0.03) return { ...rest, [id]: a, [other]: b };
  }
  const free = nearest(places, id, exact); return free ? { ...places, [id]: free } : places;
}

/** A layout as it was stored, made safe. A gauge that is newer than the layout goes to the free place nearest to its usual one. */
export function cleanPanel(saved) {
  const own = {}, ok = p => Array.isArray(p) && p.length === 2 && p.every(Number.isFinite);
  if (IDS.some(id => ok(saved?.own?.[id]))) for (const id of [...IDS].sort((a, b) => ok(saved.own[b]) - ok(saved.own[a]))) { const p = nearest(own, id, ok(saved.own[id]) ? saved.own[id] : LAYOUTS.faa.at[id]); if (p) own[id] = p; }
  const whole = IDS.every(id => own[id]) ? own : null;
  return { use: (saved?.use === 'own' && whole) || Object.hasOwn(LAYOUTS, saved?.use ?? '') ? saved.use : 'faa', own: whole };
}

/** Moving gauges, for a hand in the headset and for a pointer on the page. `settings` gives the player's settings. */
export class GaugeEditor {
  constructor(settings) { this.settings = settings; this.past = []; this.carry = null; this.over = null; }
  get places() { return placesOf(this.settings().panel); }
  /** The gauge at a point on the panel. */
  find(x, y) { const at = this.places; return IDS.find(id => Math.abs(at[id][0] - x) < GAUGES[id].w / 2 && Math.abs(at[id][1] - y) < GAUGES[id].h / 2 + (id === 'pedals' ? 0.008 : 0)) ?? null; }
  take(x, y) {
    const id = this.find(x, y); if (!id) return null;
    const p = this.places[id]; this.carry = { id, dx: p[0] - x, dy: p[1] - y, from: [x, y], at: p, next: this.places, moved: false }; return id;
  }
  /** The gauge in hand goes along, and `next` is how the panel would be if it were let go now. */
  move(x, y) {
    const c = this.carry; if (!c) return; if (!c.moved && Math.hypot(x - c.from[0], y - c.from[1]) < STEP) return; // a tap moves nothing
    c.moved = true; const at = inside(c.id, [x + c.dx, y + c.dy]); if (at[0] === c.at[0] && at[1] === c.at[1]) return;
    c.at = at; c.next = drop(this.places, c.id, ...at);
  }
  /** Lets go. Says whether anything has changed. */
  drop() {
    const c = this.carry; this.carry = null; if (!c?.moved || IDS.every(id => c.next[id][0] === this.places[id][0] && c.next[id][1] === this.places[id][1])) return false;
    this.keep({ use: 'own', own: c.next }); return true;
  }
  keep(panel) { this.past.push(this.settings().panel); if (this.past.length > 50) this.past.shift(); this.settings().panel = panel; }
  /** Another layout. The player's own one is kept. */
  use(id) { const p = this.settings().panel; this.carry = null; if (p.use === id || (id === 'own' && !p.own)) return false; this.keep({ use: id, own: p.own }); return true; }
  undo() { this.carry = null; if (!this.past.length) return false; this.settings().panel = this.past.pop(); return true; }
}
