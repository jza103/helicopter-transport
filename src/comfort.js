// What people on board notice: how close the flying is to upsetting them, and what upsets them.
// Works on a Game; there is no rendering in here.
import { TUNE as T } from './tuning.js';

/**
 * Takes everything someone could mind, as { name, tip, now, limit, cost }, where cost is in points a second and
 * starts above the limit. Remembers the worst for the meter beside the helicopter, and returns what it costs.
 * The first moment is free, so there is time to ease off after the meter turns yellow.
 */
export function mind(g, all) {
  const worst = all.reduce((a, b) => (b.now / b.limit > a.now / a.limit ? b : a)), cost = all.reduce((n, b) => n + b.cost, 0);
  if (cost > 0) { g.roughFrom ??= g.time; g.roughTo = g.time; } else if (g.time - (g.roughTo ?? 0) > 0.6) g.roughFrom = null;
  const free = cost > 0 && g.time - g.roughFrom < T.comfortGrace;
  g.strain = { name: worst.name, tip: worst.tip, share: worst.now / worst.limit, cost: free ? 0 : cost, at: g.time };
  return g.strain.cost;
}
/** The reading for the meter, or null when nobody is there to mind. */
export const strainOf = g => (g.strain && Math.abs(g.time - g.strain.at) < 0.1 && !g.crashed ? g.strain : null);
/** What the meter says: fine below 75% of what people put up with, a warning up to the limit, then it costs. */
export const strainLevel = s => (s.share < 0.75 ? 'fine' : s.share < 1 ? 'near' : 'over');

/** Comfort that has dropped below a medal's line stays below it, so waiting in a hover wins nothing back. */
export function capMood(g, lines) {
  for (const [medal, line] of [['silver', lines[0]], ['gold', lines[1]]]) {
    if (g.mood >= line || g.moodCap < line) continue;
    g.moodCap = line - 0.1;
    g.emit('hint', `Comfort fell below ${line}%, so ${medal} is out of reach on this flight.${medal === 'gold' ? ' Silver still counts.' : ''}`);
  }
  g.mood = Math.min(g.mood, g.moodCap);
}
