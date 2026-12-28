// Where the second view looks from, in its two styles. No drawing, so the tests can check it.
const sin = Math.sin, cos = Math.cos, RAD = Math.PI / 180;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

/** A direction or offset fixed to the helicopter, turned into the world. x is right, y up, z towards the tail. */
export function turned(h, x, y, z) {
  [x, y] = [x * cos(h.roll) - y * sin(h.roll), x * sin(h.roll) + y * cos(h.roll)];
  [y, z] = [y * cos(h.pitch) - z * sin(h.pitch), y * sin(h.pitch) + z * cos(h.pitch)];
  return { x: x * cos(h.yaw) + z * sin(h.yaw), y, z: z * cos(h.yaw) - x * sin(h.yaw) };
}

/**
 * The game camera: follows the load, always steady, with the nose at the top. At angle 0 it hangs
 * under the belly; more angle swings it back behind the load, which shows the height that is left.
 */
export function gameCamera(h, load, feel, saw, ground = () => -Infinity) {
  const s = sin(h.yaw), c = cos(h.yaw), side = saw ? 1.6 : 1, a = feel.slingAngle * RAD;
  // From the load to the belly, split into height and distance towards the tail, then swung back.
  const dx = h.x + c * side - load.x, dy = h.y - 0.4 - load.y, dz = h.z - s * side - load.z;
  const aft = dx * s + dz * c, right = dx * c - dz * s, up = dy * cos(a) - aft * sin(a), tail = aft * cos(a) + dy * sin(a);
  const p = { x: load.x + tail * s + right * c, y: load.y + up, z: load.z + tail * c - right * s };
  p.y = Math.max(p.y, ground(p.x, p.z) + 1);
  // Wide enough beside a power line to keep the wires in the picture.
  const half = saw ? 0.754 * feel.slingWidth / 6.5 : feel.slingWidth / Math.max(4, h.y - load.y);
  return { p, look: load, up: { x: -s, y: 0, z: -c }, fov: clamp(2 * Math.atan(half) / RAD, 10, saw ? 100 : 80) };
}

/** Over the lineman's shoulder, from behind: the wire ahead shows whether to go up, down, in or out. It turns with the nose but stays level. */
export function sideCamera(h, size, side = 1) {
  const flat = { yaw: h.yaw, pitch: 0, roll: 0 }, o = turned(flat, side * 3 * size, 2.5 * size, 3.6 * size), l = turned(flat, side * 2.3 * size, 0.9 * size, -1 * size);
  return { p: { x: h.x + o.x, y: h.y + o.y, z: h.z + o.z }, look: { x: h.x + l.x, y: h.y + l.y, z: h.z + l.z }, up: { x: 0, y: 1, z: 0 }, fov: 62 };
}

/** From behind and beside the tail, on the rear wheels: how far to the ledge, and how far down. */
export function rampCamera(h, back) {
  const flat = { yaw: h.yaw, pitch: 0, roll: 0 }, o = turned(flat, 7, 4.5, back + 8), l = turned(flat, 0, 0.2, back - 0.5);
  return { p: { x: h.x + o.x, y: h.y + o.y, z: h.z + o.z }, look: { x: h.x + l.x, y: h.y + l.y, z: h.z + l.z }, up: { x: 0, y: 1, z: 0 }, fov: 52 };
}

/**
 * The mirror: bolted ahead of the nose, facing back and down. It leans with the helicopter and never
 * follows the load. The picture is flipped when drawn, so right stays right, and forward is down.
 */
export function mirrorCamera(h, size, feel) {
  const o = turned(h, 0, 0.9 * size, -3.4 * size), a = feel.mirrorTilt * RAD, d = turned(h, 0, -cos(a), sin(a));
  const p = { x: h.x + o.x, y: h.y + o.y, z: h.z + o.z };
  return { p, look: { x: p.x + d.x, y: p.y + d.y, z: p.z + d.z }, up: turned(h, 0, sin(a), cos(a)), fov: feel.mirrorWide };
}
