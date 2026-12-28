// Scanning the jungle for ruins with a laser that sees through the leaves. Works on a Game
// through `g.field`; there is no rendering here.
import { TUNE as T } from './tuning.js';
import { SCAN } from './jungle.js';
import { groundHeight } from './world.js';

const CELL = 20, WIDE = 13, LEAN = 0.3, WET = 0.4; // m along a line, m to either side, rad, how much rain blinds the laser
const N = SCAN.long / CELL;
export const lineZ = i => SCAN.z + (i - (SCAN.lines - 1) / 2) * SCAN.gap;
const kmh = v => Math.round(v * 3.6 / 5) * 5;
const left = f => f.cells.filter(c => !c.done).length;
const clean = f => 100 * (f.cells.length - left(f)) / Math.max(1, f.cells.length - left(f) + f.gaps);
/** The end of a line with work left that is nearest to the helicopter, the current line first. */
function next(g, f) {
  const h = g.heli; let best = null, least = Infinity;
  for (let i = 0; i < SCAN.lines; i++) {
    const open = f.cells.filter(c => c.line === i && !c.done);
    if (!open.length) continue;
    // Along the line in the direction of flight; otherwise from whichever end is closer.
    const on = Math.abs(h.z - lineZ(i)) < WIDE, way = Math.sign(h.vx) || 1, ahead = on ? open.filter(c => (c.x - h.x) * way > -CELL / 2) : [];
    const pick = ahead.length ? ahead.sort((a, b) => Math.abs(a.x - h.x) - Math.abs(b.x - h.x))[0] : [open[0], open.at(-1)].sort((a, b) => Math.abs(a.x - h.x) - Math.abs(b.x - h.x))[0];
    const d = Math.hypot(pick.x - h.x, (pick.z - h.z) * 1.5) - (ahead.length ? 200 : 0);
    if (d < least) { least = d; best = pick; }
  }
  return best;
}
/** What keeps the scanner from seeing the ground right now, or nothing. */
export function blind(g) {
  const h = g.heli;
  return g.rain.here > WET ? 'rain' : h.agl < T.scanLow ? 'low' : h.agl > T.scanHigh ? 'high' : Math.hypot(h.vx, h.vz) > T.scanFast ? 'fast' : Math.max(Math.abs(h.pitch), Math.abs(h.roll)) > LEAN ? 'lean' : '';
}
export const scan = {
  dark: () => 0,
  start: () => ({ gaps: 0, begun: false, at: null, cells: Array.from({ length: SCAN.lines * N }, (_, n) => { const line = Math.floor(n / N), x = SCAN.x - SCAN.long / 2 + (n % N + 0.5) * CELL, z = lineZ(line); return { line, x, z, y: groundHeight(x, z), done: false, gap: false }; }) }),
  step(g, f) {
    const h = g.heli, v = Math.hypot(h.vx, h.vz), along = v > 5 && Math.abs(h.vx) > 0.85 * v;
    f.why = blind(g);
    const c = along ? f.cells.find(c => Math.abs(h.x - c.x) < CELL / 2 && Math.abs(h.z - c.z) < WIDE) ?? null : null;
    f.on = !!c && !f.why;
    if (c === f.at) return;
    f.at = c;
    if (!c || c.done) return;
    // Rain is nobody's fault: that part just has to be flown again.
    if (f.why) { if (f.begun && f.why !== 'rain') { f.gaps++; c.gap = true; if ((f.told ?? -99) < g.time - 10) { f.told = g.time; g.emit('missed', 'A gap in the scan. Fly that part again.'); } } return; }
    f.begun = true; c.done = true; c.gap = false;
    const n = f.cells.filter(o => o.line === c.line && !o.done).length;
    g.emit(n ? 'click-off' : 'delivered', n || !left(f) ? '' : `Line finished. ${new Set(f.cells.filter(o => !o.done).map(o => o.line)).size} to go. There are walls down there!`);
  },
  zone: () => null,
  done: (g, f) => !left(f),
  care: (g, f) => clean(f),
  result: (g, f) => `${Math.round(clean(f))}% clean, with ${f.gaps} ${f.gaps === 1 ? 'gap' : 'gaps'} flown again.`,
  target(g, f) { const c = next(g, f); return c && { x: c.x, y: c.y + (T.scanLow + T.scanHigh) / 2, z: c.z, label: f.at ? 'Follow the line' : 'Next line' }; },
  brief(g, f) {
    const h = g.heli, c = next(g, f);
    if (!c) return '';
    if (Math.hypot(h.x - c.x, h.z - c.z) > 150) return 'The scanner is under the belly. Fly to the blue markers above the forest, north-west of the trading post.';
    const why = { rain: 'The laser cannot see through this rain. Wait until it has moved on.', low: `Too low. Climb to between ${T.scanLow} and ${T.scanHigh} m above the ground.`, high: `Too high. Come down to between ${T.scanLow} and ${T.scanHigh} m above the ground.`, fast: `Too fast. Stay under ${kmh(T.scanFast)} km/h.`, lean: 'Leaning too far. Keep it level.' }[f.why];
    if (why) return why;
    return f.at ? 'Scanning. Follow the ground as it rises and falls.' : 'Line up with the next row of markers, then fly straight along it.';
  },
  gauge: (g, f) => (f.begun ? { name: 'Clean scan', text: `${Math.round(clean(f))}%`, bad: !!f.why, extra: ['Scanned', `${Math.round(100 * (f.cells.length - left(f)) / f.cells.length)}%`] } : null),
};
