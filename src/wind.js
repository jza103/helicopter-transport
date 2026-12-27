// Mountain wind. A steady wind blows over the valley and the ground bends it:
// it is slower near the ground and faster over crests, rises on the side it hits,
// sinks and tumbles behind ridges, and follows the river inside the valley.
import { TUNE as T } from './tuning.js';
import { riverX, canyonZ, inCanyon, VALLEY } from './terrain.js';
import { landHeight, world } from './world.js';

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

// Speed is at 100 m over open ground, in m/s.
export const WEATHER = [
  { id: 'off', name: 'Off', speed: 0 },
  { id: 'light', name: 'Light', speed: 4 },
  { id: 'breezy', name: 'Breezy', speed: 8 },
  { id: 'strong', name: 'Strong', speed: 13 },
];

const RING = Array.from({ length: 8 }, (_, i) => [Math.cos(i * Math.PI / 4), Math.sin(i * Math.PI / 4)]);

/** Wind at a point, with how sheltered and how rough it is there. */
export function windAt(x, y, z, t, level) {
  const base = (WEATHER.find(w => w.id === level) ?? WEATHER[0]).speed * T.windScale;
  if (!base) return { x: 0, y: 0, z: 0, rough: 0 };
  const g = landHeight(x, z), agl = Math.max(0, y - g);
  let around = 0;
  for (const [a, b] of RING) around += landHeight(x + a * 150, z + b * 150) / 8;
  const stands = clamp((g - around) / 60, -1, 1); // 1 on a crest, -1 in a valley

  // The direction swings slowly around a wind from the west.
  let dir = 0.35 + 0.45 * Math.sin(t / 97) + 0.2 * Math.sin(t / 41 + 1);
  let dx = Math.cos(dir), dz = Math.sin(dir);

  // Low in the valley the wind turns to run along the river, and in the canyon
  // it has nowhere to go but along the walls. Where it blows straight across,
  // little of it gets in.
  const turn = (vx, vz, share) => {
    const l = Math.hypot(vx, vz), along = clamp((dx * vx + dz * vz) / l * 4, -1, 1);
    dx += (vx / l * along - dx) * share; dz += (vz / l * along - dz) * share;
  };
  const valley = world() === VALLEY, slot = valley ? inCanyon(x, z) : 0;
  if (valley) turn((riverX(z + 5) - riverX(z - 5)) / 10, 1, Math.max(0, -stands) * (1 - smooth(40, 170, agl)) * 0.85 * (1 - slot));
  if (slot) turn(1, (canyonZ(x + 5) - canyonZ(x - 5)) / 10, slot * (1 - smooth(70, 190, agl)));

  // Ground drag, and squeezing over crests.
  const height = 0.4 + 0.6 * smooth(0, 90, agl);
  let speed = base * height * (1 + 0.55 * stands * (1 - smooth(60, 260, agl)));

  // Squeezed between the walls the wind runs faster, and in surges you can feel coming.
  const deep = slot * (1 - smooth(70, 190, agl));
  if (deep) speed = base * (0.75 + 0.35 * smooth(0, 40, agl) + 0.45 * Math.sin(t * 0.33 - x / 90) * Math.sin(t * 0.21 + 1)) * deep + speed * (1 - deep);

  // Open sea and tall buildings, on the maps that have them.
  const local = world().breeze?.(x, z, y);
  if (local) speed *= local.faster;

  // Shelter: is there higher ground upwind?
  let lee = 0;
  for (const d of [70, 150, 260]) lee = Math.max(lee, clamp(((landHeight(x - dx * d, z - dz * d) - y - 5) / d - 0.1) / 0.4, 0, 1));
  // A ridge just behind you upwind also sheds rough, sinking air at its own height.
  // Air smooths over small bumps, so it feels the shape of the hill, not each rock.
  const reach = 35, climb = (landHeight(x + dx * reach, z + dz * reach) - landHeight(x - dx * reach, z - dz * reach)) / (2 * reach);
  const downwind = clamp(-climb * 2 - 0.15, 0, 1) * (1 - smooth(30, 160, agl));
  const rotor = Math.max(lee * 0.8, downwind);
  speed *= 1 - 0.55 * lee;

  // Gusts come in slow fronts that travel with the wind; rough air adds quick bumps.
  const ride = (x * dx + z * dz) / 140;
  const front = 0.5 * Math.sin(t * 0.42 - ride) + 0.3 * Math.sin(t * 0.97 - ride * 2.3 + 1) + 0.2 * Math.sin(t * 1.9 - ride * 4 + 2);
  // It piles up against the outside of each bend and spills back down the inside.
  const bend = deep * clamp(Math.sin((x - 300) / 125) * (z - canyonZ(x)) / 40, -1, 1);
  const rough = clamp(0.3 * deep + 0.18 + 0.75 * rotor + 0.25 * Math.max(0, stands) + (local?.rough ?? 0), 0, 1) * T.windRough;
  speed *= 1 + 0.35 * front * (0.5 + rough);
  const bump = f => Math.sin(t * 2.3 * f + x / 31) * 0.6 + Math.sin(t * 4.1 * f + z / 23 + f) * 0.4;

  // Air follows the slope: up on the windward side, down on the lee side.
  const lift = clamp(climb, -0.6, 0.6) * speed * Math.exp(-agl / 130) * smooth(0, 12, agl) * T.windLift;
  return {
    x: dx * speed + bump(1) * rough * base * 0.35,
    y: lift * (climb < 0 ? 1.15 : 1) + bend * speed * 0.3 * smooth(0, 12, agl) * T.windLift + bump(1.3) * rough * base * 0.22 * smooth(0, 12, agl),
    z: dz * speed + bump(0.8) * rough * base * 0.35,
    rough: rough * base / 7,
  };
}
