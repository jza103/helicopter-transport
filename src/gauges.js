// The scales of the round gauges in the cockpit, in every unit that can be picked, and where a needle points. No drawing in here.
import { CHOICES, units } from './units.js';

const GRAY = '#5b6a72', GOLD = '#ffc861', RED = '#d9412b', GREEN = '#58c777';
const KMH = 3.6, FT = 1 / 0.3048;
const even = (step, n) => Array.from({ length: n + 1 }, (_, i) => [i * step, i === n ? '' : `${i * step}`]);
const both = (a, b, c, by = 1) => [-c, -b, -a, 0, a, b, c].map(v => [v, `${Math.abs(v) / by}`]);

// Each gauge: marks are [value, label], evenly spaced round the face, so a scale can be finer near its start. `k` turns the
// number of the rules (SI) into the scale's. `from` and `span` are where the scale starts and how far it goes, clockwise from the top.
const ROUND = { from: -2.36, span: 4.72 };
// Level flight points to 9 o'clock, so the needle goes up in a climb and down in a descent. The far ends meet at 3 o'clock.
const SIDE = { from: -Math.PI / 2 - 2.75, span: 5.5 };
const arcs = (k, list) => list.map(([a, b, color]) => [a * k, b * k, color]);

export const SCALES = {
  speed: {
    kmh: { k: KMH, marks: even(40, 6) },
    mph: { k: KMH * CHOICES.speed.list.mph[1], marks: even(25, 6) },
    kn: { k: KMH * CHOICES.speed.list.kn[1], marks: even(20, 7) },
  },
  length: {
    m: { k: 1, marks: [[0, '0'], [5, '5'], [10, '10'], [20, '20'], [50, '50'], [100, '100'], [200, '200'], [400, '']] },
    ft: { k: FT, marks: [[0, '0'], [10, '10'], [25, '25'], [50, '50'], [100, '100'], [250, '250'], [500, '500'], [1000, '']] },
  },
  climb: {
    ms: { k: 1, marks: both(2, 5, 10), unit: 'm/s' },
    fpm: { k: CHOICES.climb.list.fpm[1], marks: both(500, 1000, 2000, 100), unit: '100 ft/min' },
    kn: { k: CHOICES.climb.list.kn[1], marks: both(5, 10, 20), unit: 'knots' },
  },
};
/** The scale a gauge has in the units in use: { k, unit, marks, arcs, from, span }. */
export function scaleOf(gauge) {
  if (gauge === 'power') return { ...ROUND, k: 100, unit: '%', marks: [[0, '0'], [25, ''], [50, '50'], [75, ''], [100, '100'], [125, '']], arcs: [[88, 100, GOLD], [100, 125, RED]], inner: [[92, 104, GREEN]] };
  const s = SCALES[gauge][units[gauge]], last = s.marks.at(-1)[0];
  if (gauge === 'speed') return { ...ROUND, ...s, unit: CHOICES.speed.list[units.speed][0], arcs: [...arcs(s.k / KMH, [[0, 25, GRAY]]), [200 * s.k / KMH, last, RED]] };
  if (gauge === 'length') return { ...ROUND, ...s, unit: units.length, arcs: arcs(s.k, [[0, 3, GOLD]]) };
  return { ...SIDE, ...s, arcs: [[-last, -5 * s.k, RED]] };
}
/** Where the needle points, clockwise from the top, for a number on the scale. */
export function turnOn({ marks, from, span }, v) {
  const last = marks.length - 1; let share = v <= marks[0][0] ? 0 : 1;
  for (let i = 1; i <= last && v > marks[0][0]; i++) if (v <= marks[i][0]) { share = (i - 1 + (v - marks[i - 1][0]) / (marks[i][0] - marks[i - 1][0])) / last; break; }
  return from + span * share;
}
/** The height above the ground as the digits show it, four places with a point before the last one when `dot` is true. */
export function radarDigits(agl) {
  const ft = units.length === 'ft', v = Math.max(0, agl) * (ft ? FT : 1), dot = !ft && v < 9.95, n = Math.min(9999, Math.round(dot ? v * 10 : v));
  return { dot, text: String(n).padStart(dot ? 2 : 1, '0').padStart(4, ' ') };
}
const ON = { 0: 'abcdef', 1: 'bc', 2: 'abged', 3: 'abgcd', 4: 'fgbc', 5: 'afgcd', 6: 'afgedc', 7: 'abc', 8: 'abcdefg', 9: 'abcdfg', ' ': '' };
/** Whether a stroke (a to g, clockwise from the top, g in the middle) of a digit is lit. */
export const lit = (digit, stroke) => ON[digit].includes(stroke);
