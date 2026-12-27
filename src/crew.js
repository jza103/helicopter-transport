// People on the ground around a job. They keep clear of a load that is moving about and
// walk in to guide one that hangs low and quiet. Anything that swings into them hurts them.
import { TUNE as T } from './tuning.js';
import { groundHeight } from './terrain.js';

const far = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const DOWN = 8; // s before someone who was hit is back on their feet

export const newCrew = j => (j?.crew ?? []).map(([x, z]) => ({ home: { x, z }, x, z, y: groundHeight(x, z), face: Math.atan2(x - (j.drop?.x ?? x), z - (j.drop?.z ?? z)), down: 0, pace: 0 }));

function walk(p, to, speed, dt) {
  const d = far(p, to);
  p.pace = 0;
  if (d < 0.15) return;
  const go = Math.min(d, speed * dt);
  p.x += (to.x - p.x) / d * go; p.z += (to.z - p.z) / d * go; p.pace = speed;
  p.face = Math.atan2(p.x - to.x, p.z - to.z);
}

export function stepCrew(g, dt) {
  if (!g.crew.length) return;
  const h = g.heli, b = g.carry ?? g.hook, load = !!g.carry, drop = g.spot;
  const low = b.y - groundHeight(b.x, b.z), pace = Math.hypot(b.vx, b.vz), reach = load ? 1.7 : 0.7, hanging = g.rig !== 'none';
  // Quiet and nearly down: they step up and steady it.
  const quiet = load && g.current.guided && low < 6 && pace < T.crewKnock * 0.75 && far(b, drop) < drop.r + 5;
  g.crew.forEach((p, i) => {
    if (p.down > 0) { p.down -= dt; return; }
    const d = far(p, b);
    if (hanging && low < 1.9 && d < reach + 0.35) {
      // Only speed towards the person counts, plus coming down on top of them.
      const nx = (p.x - b.x) / (d || 1), nz = (p.z - b.z) / (d || 1), into = b.vx * nx + b.vz * nz;
      if (into > T.crewKnock || (!b.onGround && low > 0.4 && d < reach * 0.7 && b.vy < -T.crewKnock)) return hit(g, p, load ? `The ${g.carry.name}` : 'The hook');
      p.x += nx * (reach + 0.4 - d); p.z += nz * (reach + 0.4 - d);
    }
    const under = far(p, h), above = h.y - p.y;
    if (above < 2.6 && under < 2.2 * g.spec.rotorRadius / 5.35) {
      if (Math.hypot(h.vx, h.vz) > 3 || h.vy < -2) return hit(g, p, 'The helicopter');
      p.x += (p.x - h.x) / (under || 1) * 3 * dt; p.z += (p.z - h.z) / (under || 1) * 3 * dt;
    }
    if (quiet && far(p.home, drop) < 30) {
      const a = Math.atan2(p.home.z - b.z, p.home.x - b.x);
      walk(p, { x: b.x + Math.cos(a) * (reach + 0.7), z: b.z + Math.sin(a) * (reach + 0.7) }, 1.5, dt); p.face = Math.atan2(p.x - b.x, p.z - b.z);
    } else if (hanging && low < 9 && d < 6 && pace > 0.8) walk(p, { x: p.x * 2 - b.x, z: p.z * 2 - b.z }, 1.9, dt); // look out!
    else walk(p, p.home, p.brisk ?? 1.3, dt);
    p.y = groundHeight(p.x, p.z);
  });
}
function hit(g, p, what) {
  p.down = DOWN; g.run.hurt++;
  g.emit('hurt', `${what} knocked someone down. They will get up again, but this run is now bronze at best.`);
}
