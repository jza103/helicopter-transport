// The control presets for VR: how finely the cyclic, the pedals and the collective answer the player's hands. They belong
// to the player and go along to every helicopter. What makes each helicopter fly its own way is in aircraft.js and
// tuning.js, and no preset here touches that. Only numbers with a slider are in them, so each can be tuned further.
import { FEEL_DEFAULTS, GROUPS } from './feel.js';

/** What a preset sets. The heights, the seat, vibration and the switches suit a body and a chair, so they stay. */
export const PRESET_KEYS = ['vrReach', 'vrTilt', 'vrSlide', 'vrCyclicCurve', 'vrCyclicDead', 'vrSmooth', 'vrSteady', 'vrSteadyFrom', 'vrTwist', 'vrTwistDead', 'vrTwistCurve', 'vrPedalTrim', 'vrTravel', 'vrLeverDead'];
/** `feel` holds what differs from the defaults. */
export const HAND_PRESETS = [
  { id: 'standard', name: 'Standard', about: 'As the game comes: 12 cm for full cyclic, a little finer near the center.', feel: {} },
  { id: 'steady', name: 'Steady hand', about: 'Small, slow moves of the cyclic are three times finer, wherever you hold it. Big moves stay normal. Calmer pedals and collective.', feel: {
    vrSteady: 3, vrReach: 0.14, vrTilt: 32, vrCyclicCurve: 1.2, vrSmooth: 0.05, vrTwist: 45, vrTwistDead: 5, vrTwistCurve: 1.8, vrTravel: 0.34 } },
  { id: 'extra', name: 'Extra steady', about: 'Steady hand and more: longer travel, more smoothing, larger dead zones. Start here if everything feels too sensitive.', feel: {
    vrSteady: 4, vrSteadyFrom: 0.35, vrReach: 0.18, vrTilt: 40, vrCyclicCurve: 1.2, vrSmooth: 0.08, vrTwist: 55, vrTwistDead: 6, vrTwistCurve: 2, vrPedalTrim: 0.14, vrTravel: 0.42, vrLeverDead: 0.005 } },
  { id: 'long', name: 'Long stick', about: 'Like a stick extension: 22 cm for full cyclic. Everything is finer because your hand travels further, and it always answers the same.', feel: {
    vrReach: 0.22, vrTilt: 45, vrCyclicCurve: 1, vrTwist: 60, vrTwistCurve: 1.2, vrTravel: 0.42 } },
  { id: 'real', name: 'Real stick', about: 'Travel as in a Black Hawk, about 13 cm each way, in a straight line with no dead zone on the cyclic. Your hand does all the work.', feel: {
    vrReach: 0.13, vrTilt: 30, vrCyclicCurve: 1, vrCyclicDead: 0, vrSmooth: 0.02, vrTwist: 45, vrTwistDead: 3, vrTwistCurve: 1, vrTravel: 0.3 } },
  { id: 'quick', name: 'Quick', about: 'Short travel and little smoothing, for calm hands and hard turns.', feel: {
    vrReach: 0.09, vrTilt: 22, vrCyclicCurve: 1.2, vrSmooth: 0.02, vrTwist: 28, vrTwistDead: 3, vrTravel: 0.22 } },
];
const find = id => HAND_PRESETS.find(p => p.id === id);
export const nameOf = id => find(id).name;
export const valueIn = (id, key) => find(id).feel[key] ?? FEEL_DEFAULTS[key];
const same = (a, b) => PRESET_KEYS.every(k => Math.abs(a(k) - b(k)) < 1e-9);

/** The preset that the settings are exactly, or null when the player has changed something. */
export const presetNow = s => HAND_PRESETS.find(p => same(k => s.tune.feel[k], k => valueIn(p.id, k)))?.id ?? null;
/** How many settings differ from the preset that was picked last. */
export const ownChanges = s => PRESET_KEYS.filter(k => Math.abs(s.tune.feel[k] - valueIn(s.vrPreset, k)) > 1e-9).length;
/** Settings that are no preset are kept, so that the player can always go back to them. */
const keep = s => { if (!presetNow(s)) s.vrOwn = { base: s.vrPreset, feel: Object.fromEntries(PRESET_KEYS.map(k => [k, s.tune.feel[k]])) }; };
export function pickPreset(s, id) { keep(s); s.vrPreset = id; for (const k of PRESET_KEYS) s.tune.feel[k] = valueIn(id, k); }
/** Whether there are settings of the player's own to go back to. */
export const hasOwn = s => !!s.vrOwn && !same(k => s.tune.feel[k], k => s.vrOwn.feel[k]);
export function backToOwn(s) { const own = s.vrOwn; if (!own) return; keep(s); s.vrPreset = own.base; Object.assign(s.tune.feel, own.feel); }
/** One button that goes round: every preset, then the player's own settings. */
export function nextPreset(s) {
  const at = HAND_PRESETS.findIndex(p => p.id === presetNow(s)), next = HAND_PRESETS[at + 1];
  if (!next && hasOwn(s)) backToOwn(s); else pickPreset(s, (next ?? HAND_PRESETS[0]).id);
}
export const presetText = s => { const now = presetNow(s); return now ? nameOf(now) : s.vrPreset === 'standard' ? 'Your own' : `${nameOf(s.vrPreset)}, changed`; };

/** What was stored, made safe. */
export const cleanPreset = id => (find(id) ? id : 'standard');
export function cleanOwn(own) {
  if (!own || typeof own !== 'object') return null;
  const items = GROUPS.flatMap(g => g.items), feel = {};
  for (const k of PRESET_KEYS) { const i = items.find(i => i.key === k), v = own.feel?.[k]; feel[k] = typeof v === 'number' && Number.isFinite(v) ? Math.min(i.max / i.scale, Math.max(i.min / i.scale, v)) : FEEL_DEFAULTS[k]; }
  return { base: cleanPreset(own.base), feel };
}
