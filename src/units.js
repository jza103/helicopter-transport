// Units of measure, as the player wants to read them. The rules and every text in the code stay metric: what goes on the
// screen passes through here. No page code.

/** What can be picked for each quantity: how much one metric unit is in it, and how it is written. The first is the default. */
export const CHOICES = {
  speed: { name: 'Speed', list: { kmh: ['km/h', 1], mph: ['mph', 1 / 1.609344], kn: ['knots', 1 / 1.852] } },
  climb: { name: 'Climb and sink rate', list: { ms: ['m/s', 1], fpm: ['ft/min', 60 / 0.3048], kn: ['knots', 3.6 / 1.852] } },
  length: { name: 'Height and distance', list: { m: ['Meters', 1], ft: ['Feet', 1 / 0.3048] } },
  mass: { name: 'Weight', list: { kg: ['kg', 1], lb: ['lb', 1 / 0.45359237] } },
  heat: { name: 'Temperature', list: { c: ['°C', 1], f: ['°F', 1.8] } },
};
const METRIC = { speed: 'kmh', climb: 'ms', length: 'm', mass: 'kg', heat: 'c' };
export const SETS = [
  { name: 'Metric', units: METRIC },
  { name: 'Imperial', units: { speed: 'mph', climb: 'fpm', length: 'ft', mass: 'lb', heat: 'f' } },
  { name: 'Aviation', units: { speed: 'kn', climb: 'fpm', length: 'ft', mass: 'kg', heat: 'c' } },
];

/** The units in use. Filled from the saved controls, and read by everything that shows a number. */
export const units = { ...METRIC };
/** Only what can be picked, and the default for everything else. */
export function cleanUnits(saved) {
  const out = { ...METRIC };
  for (const k in out) if (Object.hasOwn(CHOICES[k].list, saved?.[k] ?? '')) out[k] = saved[k];
  return out;
}
let same = true; // everything is metric, so texts can go through as they are
export function useUnits(from) { Object.assign(units, cleanUnits(from)); same = Object.keys(units).every(k => units[k] === METRIC[k]); }
/** The next choice of one quantity. */
export const nextUnit = (from, k) => { const all = Object.keys(CHOICES[k].list); return all[(all.indexOf(from[k]) + 1) % all.length]; };
const setOf = from => SETS.findIndex(s => Object.keys(METRIC).every(k => s.units[k] === from[k]));
export const setName = from => SETS[setOf(from)]?.name ?? 'Your own mix';
export const nextSet = from => ({ ...SETS[(setOf(from) + 1) % SETS.length].units });

const pick = k => CHOICES[k].list[units[k]], comma = n => n.toLocaleString('en-US');
const MILE = 5280; // ft

/* ---- Readouts: exact, from the numbers of the rules ---- */
export const speedText = ms => `${Math.round(ms * 3.6 * pick('speed')[1])} ${pick('speed')[0]}`;
export function climbText(ms) {
  const [name, k] = pick('climb'), fine = units.climb === 'ms', step = { ms: 0.1, fpm: 10, kn: 0.1 }[units.climb], v = Math.round(Math.abs(ms) * k / step) * step;
  return `${v < step / 2 ? '' : ms > 0 ? '+' : '−'}${fine || units.climb === 'kn' ? v.toFixed(1) : Math.round(v)} ${name}`;
}
/** `fine` shows tenths of a meter for what is close. A foot is fine enough by itself. */
export function lengthText(m, fine = false) {
  if (units.length === 'm') return `${fine && m < 10 ? m.toFixed(1) : Math.round(m)} m`;
  const ft = m * pick('length')[1]; return ft < MILE ? `${Math.round(ft)} ft` : `${(ft / MILE).toFixed(1)} mi`;
}
export const mass = kg => Math.round(kg * pick('mass')[1]);
export const massUnit = () => pick('mass')[0];

/* ---- Texts ---- */
// Up and down has units of its own. Any other speed in m/s is a slow movement, of a load or a hand.
const VERTICAL = /\b(sink|climb|descen|rises?\b|rising|fall|touch|land|lower|winch|crane|hitting the ground)/i;
/** What one metric unit becomes: [name, factor], or nothing when it stays. */
function other(unit, about) {
  const ft = units.length === 'ft', lb = units.mass === 'lb', F = 1 / 0.3048;
  switch (unit) {
    case 'km/h': return units.speed !== 'kmh' && pick('speed');
    case 'm/s': return VERTICAL.test(about) ? units.climb !== 'ms' && pick('climb') : ft && ['ft/s', F];
    case 'm/s²': return ft && ['ft/s²', F];
    case 'm': return ft && ['ft', F];
    case 'cm': return ft && ['in', 1 / 2.54];
    case 'km': return ft && ['mi', 1 / 1.609344];
    case 'hectares': return ft && ['acres', 2.47105];
    case 'kg': return lb && pick('mass');
    case 'kg/s': return lb && ['lb/s', pick('mass')[1]];
    case 'tonnes': return lb && ['lb', 1000 * pick('mass')[1]];
    case '°C': return units.heat === 'f' && ['°F', 1.8, 32];
  }
}
/** For a slider: what its unit is called now, and the factor. Temperatures have none. */
export const unitOf = (unit, about) => other(unit, about) || [unit, 1];

const PARTS = /([-−]?)(\d[\d,]*(?:\.\d+)?)(?:( to | or | and |–)(\d[\d,]*(?:\.\d+)?))?( ?)(km\/h|m\/s²|m\/s|kg\/s|kg|km|cm|tonnes|hectares|m|°C)(?![\w/²])/g;
/** As round as the number it comes from: “about 30 km/h” must not become “about 18.64 mph”. */
function round(src, [name, k, add = 0], sign) {
  const n = Number(src.replace(/,/g, '')) * (sign ? -1 : 1), x = n * k + add;
  if (add) return (src.includes('.') ? x.toFixed(1) : `${Math.round(x)}`).replace('-', '−');
  const figures = Math.max(2, src.replace(/[,.]/g, '').replace(/^0+|0+$/g, '').length), y = Number(Math.abs(x).toPrecision(figures));
  const fine = src.includes('.') || ['mph', 'knots', 'mi', 'in', 'ft/s'].includes(name);
  return sign + (y < 10 && fine ? `${Math.round(y * 10) / 10}` : comma(Math.round(y)));
}
/** Rewrites every measure in a text. Everything else in it stays, and so does a text that was rewritten before. */
export function inUnits(text) {
  if (same || typeof text !== 'string' || !/\d/.test(text)) return text;
  return text.replace(PARTS, (all, sign, a, between, b, gap, unit) => {
    const to = other(unit, text); if (!to) return all;
    // A dash between two numbers or after a letter is no minus.
    const one = round(a, to, sign);
    if (to[0] === 'ft' && !b && Number(a.replace(/,/g, '')) * to[1] >= MILE) return `${sign}${(Number(a.replace(/,/g, '')) * to[1] / MILE).toFixed(1)} mi`;
    return `${one}${b ? between + round(b, to, '') : ''}${gap || ' '}${to[0]}`;
  });
}
