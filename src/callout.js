// The readouts beside the helicopter: height above the ground, the thermometer over the orchard, and what the people on board feel.
import * as THREE from '../vendor/three.min.js';
import { floorAt } from './maps.js';
import { surfaceAt } from './floats.js';
import { AIRCRAFT } from './aircraft.js';
import { inUnits, lengthText } from './units.js';
import { strainLevel, strainOf } from './comfort.js';

const LOW = 100; // m, higher up the ground is no concern
const $ = id => document.getElementById(id), num = (id, text) => { const v = inUnits(text); if ($(id).textContent !== v) $(id).textContent = v; };
const over = (g, p) => Math.max(0, p.y - Math.max(surfaceAt(g, p.x, p.z).y, floorAt(g, p.x, p.z, p.y)));

/** What hangs lowest under the helicopter, by name. */
function hanging(g) {
  if (g.carry) return ['load', g.carry];
  return g.hook && { hook: 1, bucket: 1, hoist: g.winch > 1, rope: 1 }[g.rig] ? [{ hook: 'hook', bucket: 'bucket', hoist: 'basket', rope: 'basket' }[g.rig], g.hook] : null;
}

const meters = gap => (gap < 0.15 ? 'touching' : lengthText(gap, true));
/** How far what hangs lowest is above the ground: { name, gap in m, text }, or null with nothing hanging. */
export function below(g) {
  const low = hanging(g); if (!low) return null;
  const gap = over(g, low[1]);
  // Before a lift, what counts is how much loose line is left until it takes the weight.
  if (g.lineLeft !== null) return { name: 'line', label: 'Sling line', gap, text: g.lineLeft > 0.05 ? `${lengthText(g.lineLeft, true)} loose` : 'tight' };
  return { name: low[0], label: `${low[0][0].toUpperCase()}${low[0].slice(1)} height`, gap, text: meters(gap) };
}

const at = new THREE.Vector3(), side = new THREE.Vector3();
export function drawCallout(g, view, on) {
  const box = $('callout'), h = g.heli, air = g.gauge?.air, feel = strainOf(g);
  const high = !h.grounded && (h.agl < LOW || !!air);
  box.hidden = !on || g.crashed || !!g.walk || !(high || feel || air);
  if (box.hidden) return;

  $('radar').hidden = !high;
  if (high) {
    const low = below(g);
    num('radarNow', lengthText(h.agl, true));
    $('radarLoad').hidden = !low;
    if (low) num('radarLoad', `${low.name} ${low.text}`);
  }
  $('warmth').hidden = !air;
  if (air) { num('warmthNow', air.text); num('warmthSay', air.say); $('warmthBar').style.height = `${Math.round(air.share * 100)}%`; $('warmth').classList.toggle('good', air.good); }
  $('feels').hidden = !feel;
  if (feel) {
    const level = strainLevel(feel);
    $('feels').className = level; $('feelsBar').style.width = `${Math.min(100, Math.round(feel.share * 75))}%`;
    num('feelsName', level === 'fine' && !feel.calm ? 'Passengers calm' : feel.name); num('feelsTip', level === 'fine' && !feel.calm ? '' : feel.tip);
  }

  // Beside the helicopter seen from outside, and right of the middle from the cockpit or looking down.
  let x = innerWidth * 0.62, y = innerHeight * 0.5, mid = innerWidth / 2;
  if (view.mode === 'chase') {
    at.set(h.x, h.y + 1.5, h.z); mid = view.project(at).x;
    side.setFromMatrixColumn(view.cam.matrixWorld, 0).multiplyScalar(4.5 * AIRCRAFT[h.craft].look.scale);
    const p = view.project(at.add(side)); x = p.x; y = p.y;
  }
  const w = box.offsetWidth, tall = box.offsetHeight, tight = innerWidth < 700 || innerHeight < 560, edge = tight && innerHeight > innerWidth ? 8 : $('actions').offsetWidth + 24;
  x = Math.min(innerWidth - edge - w, Math.max(8, x)); y = Math.min(innerHeight * (tight ? 0.62 : 0.75) - tall / 2, Math.max($('top').getBoundingClientRect().bottom + 8 + tall / 2, y));
  // On a phone the sling view sits where these would go, so they change sides.
  const other = $('inset').hidden ? null : $('inset').getBoundingClientRect();
  if (other && x < other.right && x + w > other.left && y - tall / 2 < other.bottom && y + tall / 2 > other.top) x = Math.max(8, Math.min(2 * mid - x - w, other.left - w - 6));
  box.style.translate = `${Math.round(x)}px ${Math.round(y - tall / 2)}px`;
}
