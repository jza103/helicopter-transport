// Draws the people of the valley who need help and what they need it with: Robin at the radio, the truck and its driver, the watchman
// and his sheet, the guests of the first tour, the box with its strap, and what your finished jobs leave behind in the world.
import * as THREE from '../vendor/three.min.js';
import { C, mat, box, cyl, put, cast, person, settle, Puffs } from './parts.js';
import { AIRCRAFT } from './aircraft.js';
import { BASE, HIKER, LANDMARKS, MILL, SEARCH, groundHeight } from './terrain.js';
import { PLACES, RADIO, inNeed, truckAt } from './calls.js';
import { boxAt, onErrand, sill, strapEnd } from './errands.js';
import { TAIL, fetching } from './guests.js';

const { sin, max } = Math;
const TOP = 16.2; // m, the platform of the tower
/** How far each arm is raised to the side and to the front, at time t. */
const ARMS = { idle: () => [0.12, 0, 0.12, 0], wave: t => { const a = 2.45 + 0.45 * sin(t * 6); return [a, 0, a, 0]; }, walk: t => [0.1, 0.5 * sin(t * 8), 0.1, -0.5 * sin(t * 8)], radio: () => [0.12, 0, 0.2, 2.2] };

/** Somebody with arms that move. The rest of the body is one mesh. */
export class Someone {
  constructor(scene, coat, hat) {
    const g = (this.g = person(coat)), sleeve = mat(coat);
    if (hat) { put(g, cyl(0.21, 0.23, 0.14, mat(hat), 8), 0, 1.84, 0); put(g, box(0.3, 0.04, 0.22, mat(hat)), 0, 1.79, -0.22); }
    this.arms = [-1, 1].map(s => { const a = put(g, new THREE.Group(), s * 0.31, 1.36, 0); put(a, box(0.14, 0.62, 0.15, sleeve), 0, -0.3, 0); return a; });
    cast(g); settle(g, { arms: this.arms }); scene.add(g); this.now = [0.1, 0, 0.1, 0];
  }
  pose(p, face, how, t, dt) {
    this.g.position.set(p.x, p.y + (how === 'walk' ? max(0, sin(t * 11)) * 0.06 : 0), p.z); this.g.rotation.y = face;
    ARMS[how](t).forEach((v, n) => { this.now[n] += (v - this.now[n]) * Math.min(1, 10 * dt + 0.02); });
    this.arms.forEach((a, n) => a.rotation.set(this.now[n * 2 + 1], 0, (n ? 1 : -1) * this.now[n * 2]));
  }
}
function truck() {
  const g = new THREE.Group(), tire = mat(C.dark), glass = mat(0x24404d), hub = mat(0xc9cfd2);
  put(g, box(2.4, 0.35, 6.8, tire), 0, 0.85, 0); put(g, box(2.5, 2.1, 4.4, mat(C.cream)), 0, 2.05, 1.15); put(g, box(2.52, 0.5, 4.42, mat(0x2f7e94)), 0, 1.7, 1.15);
  put(g, box(2.3, 1.5, 1.5, mat(C.red)), 0, 1.75, -2); put(g, box(2.2, 0.7, 0.9, mat(C.red)), 0, 1.35, -3.1); put(g, box(2.1, 0.65, 0.08, glass), 0, 2.1, -2.77); for (const s of [-1, 1]) { put(g, box(0.06, 0.6, 0.9, glass), s * 1.16, 2.1, -2); put(g, box(0.3, 0.2, 0.08, mat(0xfff2c0)), s * 0.8, 1.3, -3.56); }
  for (const x of [-1.15, 1.15]) for (const z of [-2.7, 2.2]) { const w = put(g, cyl(0.5, 0.5, 0.32, tire, 12), x, 0.5, z); w.rotation.z = Math.PI / 2; const c = put(g, cyl(0.2, 0.2, 0.34, hub, 8), x, 0.5, z); c.rotation.z = Math.PI / 2; }
  return cast(g);
}

export class CallsView {
  constructor(land) {
    const g = (this.g = put(land, new THREE.Group())), group = () => put(g, new THREE.Group());
    this.robin = new Someone(g, 0x4f9d6a); this.driver = new Someone(g, 0x3a6ea5, C.red); this.watchman = new Someone(g, 0x8a6d3b, 0x5c4a2a);
    this.guests = [0xf2c230, 0x8a5fa8].map(c => new Someone(g, c, c === 0xf2c230 ? C.cream : undefined));
    // Robin's table with the radio.
    const desk = group(); desk.position.set(RADIO.x - 1.2, RADIO.y, RADIO.z - 0.4); put(desk, box(0.8, 0.08, 1.5, mat(C.wood)), 0, 0.85, 0); for (const z of [-0.6, 0.6]) put(desk, box(0.6, 0.85, 0.08, mat(0x7a4d2c)), 0, 0.42, z); put(desk, box(0.4, 0.35, 0.6, mat(C.dark)), 0, 1.06, 0.2); put(desk, cyl(0.015, 0.02, 1.8, mat(C.dark), 4), 0, 2, 0.4); cast(desk); settle(desk, {});
    this.truck = group(); this.truck.add(truck()); this.hood = put(this.truck, box(2.1, 0.08, 0.95, mat(C.red)), 0, 2.05, -2.75); this.hood.rotation.x = 1.0; settle(this.truck, { hood: this.hood });
    // The tower: a sheet for help, later a flag.
    const { tower } = LANDMARKS, base = groundHeight(tower.x, tower.z) - 0.5; this.top = base + TOP;
    this.sheet = put(g, box(3.4, 2.6, 0.06, new THREE.MeshLambertMaterial({ color: 0xff7a1f, emissive: 0x6b2500 })), tower.x - 0.4, base + 14.9, tower.z + 2.95);
    this.sheet2 = put(g, box(0.06, 2.6, 3.4, this.sheet.material), tower.x - 2.95, base + 14.9, tower.z);
    this.flag = group(); this.flag.position.set(tower.x + 2.5, base + TOP, tower.z + 2.5); put(this.flag, cyl(0.05, 0.05, 5.5, mat(C.cream), 5), 0, 2.75, 0); this.cloth = put(this.flag, box(1.7, 1, 0.05, mat(0x2f7e94)), 0.88, 4.9, 0); settle(this.flag, { cloth: this.cloth });
    // Traces of the other jobs: a sign for tours at the base, a rescue shelter on the ledge above the lake, and a lamp where people got lost.
    const at = (x, z, make) => { const o = group(); o.position.set(x, groundHeight(x, z), z); make(o); cast(o); settle(o, {}); return o; };
    this.sign = at(BASE.x + 15, BASE.z + 9, o => { for (const x of [-1, 1]) put(o, box(0.12, 2.2, 0.12, mat(0x7a4d2c)), x, 1.1, 0); put(o, box(2.6, 1.2, 0.1, mat(0x2f7e94)), 0, 1.9, 0); put(o, box(1.8, 0.16, 0.12, mat(C.cream)), 0, 2.15, 0); put(o, box(1.2, 0.16, 0.12, mat(0xf2c230)), 0, 1.75, 0); put(o, box(2.2, 0.1, 0.5, mat(C.wood)), 0, 0.5, 1); });
    this.shelter = at(HIKER.x + 3, HIKER.z + 3, o => { put(o, box(2, 1.3, 1.5, mat(C.red)), 0, 0.65, 0); put(o, box(2.2, 0.16, 1.7, mat(C.cream)), 0, 1.38, 0); put(o, box(0.16, 0.7, 0.05, mat(C.cream)), 0, 0.7, 0.77); put(o, box(0.7, 0.16, 0.05, mat(C.cream)), 0, 0.7, 0.78); });
    this.lamp = at(SEARCH.x, SEARCH.z, o => { put(o, cyl(0.08, 0.12, 4, mat(C.dark), 6), 0, 2, 0); put(o, box(0.5, 0.5, 0.5, mat(0xffd27a, { emissive: 0xffa030 })), 0, 4.1, 0); });
    // The box, with the step at the side of the cabin it is loaded on.
    this.crate = group(); this.pump = put(this.crate, new THREE.Group()); put(this.pump, box(0.62, 0.42, 0.44, mat(C.wood))); put(this.pump, box(0.64, 0.08, 0.46, mat(0x7a4d2c)), 0, 0.1, 0);
    this.battery = put(this.crate, new THREE.Group()); put(this.battery, box(0.62, 0.42, 0.42, mat(0x2a2f36))); put(this.battery, box(0.64, 0.1, 0.44, mat(0x2f7e94)), 0, 0.1, 0); for (const s of [-1, 1]) put(this.battery, cyl(0.05, 0.05, 0.1, mat(s < 0 ? C.red : 0xc9cfd2), 6), s * 0.2, 0.25, 0); cast(this.crate);
    this.door = group(); put(this.door, box(0.95, 0.06, 1.3, mat(0x9aa0a0)), -0.1, -0.03, 0); for (const z of [-0.55, 0.55]) put(this.door, box(0.95, 0.12, 0.08, mat(C.dark)), -0.1, -0.1, z); put(this.door, box(0.05, 0.1, 1.3, mat(C.red)), 0.36, 0.02, 0); cast(this.door); settle(this.door, {});
    const orange = mat(0xf2a22e), glow = new THREE.MeshBasicMaterial({ color: 0xffb347 });
    this.strap = group(); put(this.strap, box(0.5, 0.03, 0.09, orange), 0, 0.45, 0); for (const s of [-1, 1]) put(this.strap, box(0.03, 0.45, 0.09, orange), s * 0.32, 0.22, 0);
    this.end = put(g, new THREE.Mesh(new THREE.SphereGeometry(0.07, 8, 6), glow)); this.smoke = new Puffs(g, 40, 0xe9e4dc, 7, 0.5, true);
    settle(this.strap, {});
    // While guests are fetched, the ground behind the tail is marked red.
    const wide = TAIL.half * 2, long = TAIL.to - TAIL.from;
    this.tail = put(g, new THREE.Mesh(new THREE.PlaneGeometry(wide, long).rotateX(-Math.PI / 2).translate(0, 0, TAIL.from + long / 2), new THREE.MeshBasicMaterial({ color: C.red, transparent: true, opacity: 0.35, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 })));
  }
  update(game, dt) {
    const t = game.time, w = game.walk, h = game.heli, who = w ?? h, face = p => Math.atan2(p.x - who.x, p.z - who.z), did = id => game.did(id), need = new Set(inNeed(game).map(j => j.id)), doing = game.current?.id;
    // Robin sits in the helicopter during the lessons.
    this.robin.g.visible = game.current?.kind !== 'teach'; if (this.robin.g.visible) this.robin.pose(RADIO, Math.hypot(who.x - RADIO.x, who.z - RADIO.z) < 40 ? face(RADIO) : 1.2, game.calls.ring ? 'radio' : 'idle', t, dt);
    const truck = truckAt(game), stuck = need.has('stranded') || doing === 'stranded';
    this.truck.visible = !!truck; if (truck) { this.truck.position.set(truck.x, truck.y, truck.z); this.truck.rotation.y = truck.yaw; } this.hood.visible = stuck;
    this.driver.g.visible = stuck; if (stuck) { const p = PLACES.stranded, near = Math.hypot(p.x - who.x, p.z - who.z); this.driver.pose(p, face(p), near < 14 || near > 420 ? 'idle' : 'wave', t, dt); }
    // The watchman waves from the platform, and comes down once somebody has landed.
    const help = need.has('watch') || doing === 'watch', p = PLACES.watch, down = help && h.grounded && Math.hypot(p.x - h.x, p.z - h.z) < 90;
    this.sheet.visible = this.sheet2.visible = help; this.flag.visible = did('watch') && doing !== 'watch'; this.cloth.rotation.y = 0.25 * sin(t * 2.2);
    this.watchman.g.visible = did('survey'); this.watchman.pose(down ? p : { x: LANDMARKS.tower.x - 2.3, y: this.top, z: LANDMARKS.tower.z + 2.2 }, face(p), help && !(down && w && Math.hypot(p.x - w.x, p.z - w.z) < 12) ? 'wave' : 'idle', t + 1, dt);
    const q = fetching(game) ? game.guests : null;
    this.guests.forEach((o, i) => { const g = q?.all[i]; o.g.visible = !!g && q.at !== 'in'; if (g) o.pose(g, g.face, g.pace ? 'walk' : 'idle', t + i, dt); });
    this.sign.visible = did('scenic'); this.shelter.visible = did('rescue') && doing !== 'rescue'; this.lamp.visible = did('search') && doing !== 'search';
    if (did('survey') && Math.random() < dt * 3) this.smoke.add({ life: 7, x: MILL.x - 31, y: MILL.y + 9.5, z: MILL.z + 8, vx: 0, vy: 2.2, vz: 0 }); this.smoke.update(dt, 0, { x: game.wind.x * 0.4, z: game.wind.z * 0.4 });

    const b = onErrand(game) ? game.field.box : null, goat = game.current?.kind === 'goats', at = b && boxAt(game), k = AIRCRAFT[h.craft].look.scale, open = !!w && Math.hypot(w.x - h.x, w.z - h.z) < 30 && (!!q || (!!b && b.at !== 'gone'));
    this.crate.visible = !!b && !goat && b.at !== 'gone' && (b.at !== 'cabin' || !!w); this.pump.visible = game.current?.id === 'stranded'; this.battery.visible = !this.pump.visible;
    if (at) { this.crate.position.set(at.x, at.y, at.z); this.crate.rotation.y = at.yaw; }
    const edge = sill(game), turn = h.yaw + ((game.side ?? 1) < 0 ? Math.PI : 0), place = (o, p) => { o.position.set(p.x, p.y, p.z); o.rotation.y = turn; };
    this.door.visible = open; place(this.door, edge); this.door.scale.setScalar(k);
    this.strap.visible = open && !goat && b?.at === 'cabin' && b.tight > 0; if (this.strap.visible) { place(this.strap, edge); this.strap.position.y += b.tight < 1 ? 0.12 : 0.02; }
    this.end.visible = open && b?.at === 'cabin' && b.tight < 1; if (this.end.visible) { const e = strapEnd(game), hand = game.field.pull && w.hands?.[game.field.pull.i]; place(this.end, hand ?? e); }
    this.tail.visible = !!q && q.at !== 'in' && h.grounded; if (this.tail.visible) { this.tail.position.set(h.x, h.y + 0.12, h.z); this.tail.rotation.y = h.yaw; this.tail.scale.setScalar(k); this.tail.material.opacity = game.time - q.stopped < 1.5 ? 0.6 : 0.3; }
  }
}
