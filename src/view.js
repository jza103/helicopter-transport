import * as THREE from '../vendor/three.min.js';
import { TUNE as T } from './tuning.js';
import { AIRCRAFT, downwash, specOf } from './aircraft.js';
import { windAt } from './wind.js';
import { TOURS } from './tours.js';
import { FieldView } from './fieldview.js';
import { SawView } from './sawview.js';
import { LinemanView } from './linemanview.js';
import { LogView, logModel, poseLogs } from './logview.js';
import { BLADES } from './saw.js';
import { RAMP } from './heavyjobs.js';
import { gameCamera, mirrorCamera, rampCamera, sideCamera } from './slingview.js';
import { FindsView, skyStone } from './findsview.js';
import { aimsLamp, aimsLight, darkness, fieldOf, lamp } from './field.js';
import { shot } from './cityjobs.js';
import { C, mat, box, cyl, put, cast, person, fuse, settle, Puffs, softBlob } from './parts.js';
import { CABINS } from './cabin.js';
import { CabinView } from './cabinview.js';
import { dropPoint } from './snow.js';
import { ablaze, aim, fires, onTarget, stowed, rigLine } from './missions.js';
import { RIG_YARD, HIKER, LAWN, LODGE, AMBULANCE, HOSPITAL, WATER, BASE, RIDGE, CAMP, WORKSHOP, MILL, MULE_SPOT, LANDMARKS, VALLEY, BOULDERS, groundHeight, groundSlope } from './terrain.js';
import { useWorld, clearTo, crownsNear, smooth } from './world.js';
import { floorAt } from './maps.js';
import { LakeView } from './lakeview.js';
import { landMesh, valleyPaint, forest, padDecal, shopDecal, windsock, boulders } from './landview.js';
import { CityView } from './cityview.js';
import { AirfieldView } from './airfieldview.js';
import { ArcticView } from './arcticview.js';
import { JungleView } from './jungleview.js';
import { RiggingView, jaguar } from './riggingview.js';
import { YardView, yardLoad } from './yardview.js';
import { CrewView } from './crewview.js';
import { EmbersView } from './followupsview.js';
import { CallsView } from './callsview.js';
import { fetching } from './guests.js';
import { ValleyJobsView } from './valleyjobsview.js';
import { TrucksView, truckLoad } from './trucksview.js';
import { PracticeView } from './practiceview.js';
import { RanchView } from './ranchview.js';
import { TreetopView } from './treetopview.js';
import { PEOPLE } from './story.js';
import { DRAFT, floatsModel, Spray } from './coastview.js';
import { TwinHooks, bison, longLoad } from './heavyview.js';

/** A helicopter's name, to put on its side. */
function nameplate(craft) {
  const cv = document.createElement('canvas'); cv.width = 256; cv.height = 64;
  const c = cv.getContext('2d'); c.fillStyle = '#fff6e6'; c.font = 'bold 60px "Arial Narrow", Arial, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(AIRCRAFT[craft].name.toUpperCase(), 128, 34);
  const paint = new THREE.CanvasTexture(cv); paint.colorSpace = THREE.SRGBColorSpace;
  return (w, h) => new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshLambertMaterial({ map: paint, transparent: true, polygonOffset: true, polygonOffsetFactor: -2 }));
}
const HOIST = { x: 1.6, y: 2.3, z: -0.3 }; // where the cable leaves the winch, before the helicopter's size
function helicopter(craft) {
  if (AIRCRAFT[craft].rotors) return bison(nameplate(craft));
  const { scale, body, blades } = AIRCRAFT[craft].look, R = specOf(craft).rotorRadius / scale;
  const g = new THREE.Group(), red = mat(body), cream = mat(C.cream), dark = mat(C.dark), glass = mat(0x24404d, { emissive: 0x182c36 });
  const hull = new THREE.Mesh(new THREE.SphereGeometry(1, 12, 9), red); hull.scale.set(1.15, 1.15, 2.1); put(g, hull, 0, 1.6, -0.4);
  const nose = new THREE.Mesh(new THREE.SphereGeometry(1, 12, 9), glass); nose.scale.set(1.02, 0.95, 1.25); put(g, nose, 0, 1.75, -1.45);
  const band = new THREE.Mesh(new THREE.SphereGeometry(1, 12, 5, 0, Math.PI * 2, 1.35, 0.5), cream); band.scale.set(1.18, 1.18, 2.14); put(g, band, 0, 1.6, -0.4);
  const engine = put(g, box(1.1, 0.7, 2.2, dark), 0, 2.65, 0.1);
  const boom = cyl(0.16, 0.42, 5.4, red, 8); boom.rotation.x = Math.PI / 2; put(g, boom, 0, 1.95, 4);
  // Its name on both sides of the tail.
  const sign = nameplate(craft);
  for (const s of [-1, 1]) { put(g, sign(2.6, 0.65), s * 0.45, 2, 3).rotation.y = s * Math.PI / 2; }
  put(g, box(0.12, 1.7, 0.9, cream), 0, 2.6, 6.5).rotation.x = 0.35;
  put(g, box(2, 0.08, 0.5, cream), 0, 2, 5.4);
  for (const s of [-1, 1]) {
    const skid = cyl(0.06, 0.06, 3.8, dark, 6); skid.rotation.x = Math.PI / 2; put(g, skid, s * 1.15, 0.08, -0.3);
    for (const z of [-1.3, 0.8]) { const leg = cyl(0.05, 0.05, 1, dark, 6); leg.rotation.z = s * 0.45; put(g, leg, s * 0.95, 0.5, z); }
  }
  put(g, cyl(0.1, 0.1, 0.6, dark, 6), 0, 3, 0);
  const rotor = new THREE.Group(); put(g, rotor, 0, 3.3, 0);
  for (let i = 0; i < blades; i++) {
    const arm = new THREE.Group(); arm.rotation.y = i * Math.PI * 2 / blades;
    put(arm, box(0.26, 0.04, R, dark), 0, 0, R / 2);
    put(arm, box(0.27, 0.05, 0.5, cream), 0, 0, R - 0.4);
    rotor.add(arm);
  }
  // The winch on its arm over the right-hand door. The cable runs from the end of the arm.
  const hoist = put(g, new THREE.Group(), 0, 0, HOIST.z), jib = cyl(0.07, 0.07, 1.15, cream, 6), drum = cyl(0.15, 0.15, 0.42, dark, 10); jib.rotation.z = Math.PI / 2; drum.rotation.z = Math.PI / 2;
  put(hoist, jib, HOIST.x - 0.5, HOIST.y + 0.12, 0); put(hoist, drum, HOIST.x - 0.12, HOIST.y + 0.12, 0); hoist.visible = false;
  const strut = cyl(0.045, 0.045, 0.95, dark, 6); strut.rotation.z = -0.95; put(hoist, strut, HOIST.x - 0.5, HOIST.y - 0.18, 0);
  const floats = AIRCRAFT[craft].floats ? put(g, floatsModel()) : null, shell = [hull, nose, band, engine];
  fuse(rotor); fuse(g, [...shell, rotor, hoist, floats]); cast(g);
  const blur = new THREE.Mesh(new THREE.CircleGeometry(R, 40), new THREE.MeshBasicMaterial({ color: C.dark, transparent: true, opacity: 0.13, side: THREE.DoubleSide, depthWrite: false }));
  blur.rotation.x = -Math.PI / 2; put(g, blur, 0, 3.32, 0);
  const tail = new THREE.Group(); put(g, tail, 0.25, 2.6, 6.6);
  tail.add(box(0.04, 1.7, 0.14, dark), box(0.04, 0.14, 1.7, dark));
  g.scale.setScalar(scale);
  return { g, rotor, tail, band, floats, hoist, shell };
}

function cargoModel(kind, c) {
  if (kind === 'skystone') return skyStone(c.mark);
  if (kind === 'roofing' || kind === 'bundle') return truckLoad(kind);
  const g = new THREE.Group();
  if (kind === 'lumber') {
    const wood = [mat(C.wood), mat(0xc4873f), mat(0xe2ae6b)];
    for (let y = 0; y < 3; y++) for (let x = 0; x < 4; x++) put(g, box(0.5, 0.34, 4, wood[(x + y * 2) % 3]), (x - 1.5) * 0.54, 0.2 + y * 0.37, 0);
    for (const z of [-1.2, 1.2]) put(g, box(2.24, 1.16, 0.12, mat(C.red)), 0, 0.57, z);
  } else if (kind === 'trees') {
    const green = [mat(0x35503f), mat(0x4c6a48)];
    for (let i = 0; i < 6; i++) { const t = new THREE.Mesh(new THREE.ConeGeometry(0.42, 2.6, 6), green[i % 2]); t.rotation.x = i % 2 ? Math.PI / 2 : -Math.PI / 2; put(g, t, (i % 3 - 1) * 0.55, 0.45 + Math.floor(i / 3) * 0.5, i % 2 ? 0.2 : -0.2); }
    for (const z of [-0.6, 0.6]) put(g, box(1.8, 1.15, 0.08, mat(C.red)), 0, 0.68, z);
  } else if (kind === 'crate') {
    put(g, box(1.5, 1, 1.5, mat(C.cream)), 0, 0.5, 0); for (const x of [-0.5, 0.5]) put(g, box(0.14, 1.04, 1.54, mat(0xe0a526)), x, 0.5, 0);
  } else if (kind === 'generator') {
    put(g, box(2.4, 0.3, 4.4, mat(C.dark)), 0, 0.15, 0); put(g, box(2.2, 1.7, 3.2, mat(0xe0a526)), 0, 1.15, 0.4);
    for (const z of [-0.4, 0.2, 0.8, 1.4]) put(g, box(2.24, 0.9, 0.16, mat(C.dark)), 0, 1.2, z);
    put(g, cyl(0.12, 0.12, 0.8, mat(C.dark), 8), 0.6, 2.3, 1.4); put(g, box(1.6, 0.9, 1, mat(0x2f7e94)), 0, 0.75, -1.6);
  } else if (kind === 'aircon') {
    put(g, box(2.6, 1.6, 2, mat(0xdfe5e6)), 0, 0.95, 0); put(g, box(2.7, 0.18, 2.1, mat(C.dark)), 0, 0.09, 0);
    for (const x of [-0.65, 0.65]) put(g, cyl(0.52, 0.52, 0.16, mat(0x39454d), 12), x, 1.82, 0);
    for (const y of [0.6, 0.95, 1.3]) put(g, box(2.64, 0.12, 2.04, mat(0xa9b7bc)), 0, y, 0);
  } else if (kind === 'tower') {
    const steel = mat(0xb9c1c2), red = mat(C.red), dark = mat(C.dark);
    put(g, box(1.8, 0.3, 1.8, dark), 0, 0.15, 0); put(g, cyl(0.28, 0.45, 9, steel, 8), 0, 4.6, 0); put(g, box(5.6, 0.35, 0.5, red), 0, 9.1, 0);
    for (const s of [-1, 1]) { put(g, box(0.35, 0.5, 2.6, dark), s * 2.6, 9.4, 0); put(g, box(0.1, 5, 0.1, dark), s * 0.5, 2.8, 0); } for (let y = 1; y < 8; y += 0.8) put(g, box(1, 0.06, 0.08, dark), 0, y, 0.42);
    put(g, cyl(0.06, 0.06, 0.8, dark, 5), 0, 9.65, 0);
  } else if (kind === 'pump') {
    put(g, box(1.8, 0.25, 3.6, mat(C.dark)), 0, 0.13, 0); const body = cyl(0.62, 0.62, 1.9, mat(0x2f7e94)); body.rotation.x = Math.PI / 2; put(g, body, 0, 0.9, 0.6);
    put(g, cyl(0.75, 0.75, 1, mat(C.red)), 0, 0.8, -0.9); put(g, cyl(0.24, 0.24, 0.8, mat(C.cream), 8), 0, 1.6, -0.9);
  } else if (kind === 'tent') {
    for (const [y, x, c] of [[0.35, -0.5, 0x6b8f5a], [0.35, 0.5, 0xb98c3f], [0.95, 0, 0x6b8f5a]]) { const r = cyl(0.42, 0.42, 2.4, mat(c), 8); r.rotation.x = Math.PI / 2; put(g, r, x, y, 0); }
    for (const z of [-0.8, 0.8]) put(g, box(1.7, 1.2, 0.09, mat(C.red)), 0, 0.62, z);
  } else if (kind === 'net') {
    // Sacks in a cargo net.
    const sack = [mat(0xe6d3a8), mat(0xd4bd8b), mat(C.cream)], cord = mat(0xe8782a);
    for (let i = 0; i < 9; i++) { const s = box(0.8, 0.42, 1, sack[i % 3]); s.rotation.y = (i % 2) * 0.12; put(g, s, (i % 3 - 1) * 0.72 * (i > 5 ? 0.7 : 1), 0.22 + Math.floor(i / 3) * 0.4, (i % 2 - 0.5) * 0.3); }
    for (const x of [-0.85, 0, 0.85]) put(g, box(0.06, 1.24, 1.5, cord), x, 0.6, 0); for (const y of [0.35, 0.8]) put(g, box(2.3, 0.06, 1.5, cord), 0, y, 0);
  } else if (kind === 'tapir') {
    // Asleep on a mat, black in front and behind with a white saddle, in a net gathered above it.
    const black = mat(0x2b2a2e), white = mat(0xe9e6df), cord = mat(0xe8782a), part = (w, h, d, m, x, y, z) => put(g, box(w, h, d, m), x, y, z);
    part(1.6, 0.12, 2.9, mat(0x6b8f5a), 0, 0.06, 0); part(0.95, 0.62, 0.75, black, 0, 0.45, 0.75); part(1, 0.66, 0.95, white, 0, 0.47, -0.05); part(0.9, 0.6, 0.55, black, 0, 0.44, -0.72);
    part(0.46, 0.42, 0.6, black, 0.08, 0.35, 1.3); part(0.2, 0.18, 0.34, black, 0.08, 0.24, 1.68); for (const s of [-1, 1]) part(0.14, 0.16, 0.08, white, 0.08 + s * 0.2, 0.62, 1.16);
    for (const z of [-0.75, 0.75]) part(0.75, 0.2, 0.22, black, 0.62, 0.22, z);
    for (const s of [-1, 1]) for (const z of [-1.3, 0, 1.3]) { const l = cyl(0.03, 0.03, 1.55, cord, 4); l.position.set(s * 0.4, 0.75, z / 2); l.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(-s * 0.8, 1.25, -z).normalize()); g.add(l); }
  } else if (kind === 'ropeend') {
    put(g, box(0.5, 0.25, 0.5, mat(C.dark)), 0, 0.13, 0); put(g, cyl(0.16, 0.22, 0.45, mat(0xe0a526), 8), 0, 0.45, 0);
  } else if (kind === 'dip') {
    // An open tank with a steel frame, wide enough for a bucket.
    const wall = mat(0xe8782a, { side: THREE.DoubleSide }), steel = mat(0xb9c1c2);
    put(g, new THREE.Mesh(new THREE.CylinderGeometry(2.7, 2.7, 1.4, 20, 1, true), wall), 0, 0.75, 0); put(g, cyl(2.7, 2.7, 0.1, mat(0x2f7e94), 20), 0, 0.08, 0);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(2.72, 0.11, 6, 24), steel); rim.rotation.x = Math.PI / 2; put(g, rim, 0, 1.46, 0);
    for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; put(g, box(0.14, 1.45, 0.14, steel), Math.cos(a) * 2.78, 0.73, Math.sin(a) * 2.78); }
  } else if (kind === 'spreader') {
    const drum = mat(0x6b8f5a), dark = mat(C.dark);
    put(g, cyl(0.8, 0.8, 0.8, drum, 12), 0, 1.3, 0); put(g, cyl(0.8, 0.25, 0.6, drum, 12), 0, 0.6, 0); put(g, cyl(0.7, 0.7, 0.08, mat(0xe0a526), 10), 0, 0.22, 0);
    for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + 0.785; put(g, box(0.1, 1.1, 0.1, dark), Math.cos(a) * 0.85, 0.55, Math.sin(a) * 0.85); }
    const mix = cyl(0.72, 0.72, 0.06, mat(0xe9d9a0), 10); put(g, mix, 0, 1.6, 0); g.userData.mix = mix;
  } else if (kind === 'satellite') {
    const gold = mat(0xe0a526), blue = mat(0x2b4f86), dark = mat(C.dark);
    put(g, box(1.5, 1.7, 1.5, gold), 0, 1, 0); put(g, box(1.6, 0.15, 1.6, dark), 0, 0.12, 0); put(g, cyl(0.7, 0.25, 0.45, mat(0xf4f1ea), 12), 0.2, 2, 0.1).rotation.z = 0.3;
    const wing = put(g, new THREE.Group(), 0.8, 1.2, 0); put(wing, box(3, 0.08, 1.3, blue), 1.6, 0, 0); for (let i = 0; i < 4; i++) put(wing, box(0.05, 0.1, 1.32, mat(C.cream)), 0.4 + i * 0.8, 0, 0); wing.rotation.z = 0.12;
    const bent = put(g, new THREE.Group(), -0.8, 1.2, 0); put(bent, box(1.6, 0.08, 1.3, blue), -0.8, 0, 0); bent.rotation.z = 0.75; // the other wing broke in the fall
    for (const [x, z] of [[0.5, 0.76], [-0.4, 0.76], [0.2, -0.76]]) put(g, box(0.4, 0.5, 0.05, dark), x, 1, z);
  } else if (kind === 'idol') return jaguar();
  else if (['bench', 'engine', 'windows', 'girder', 'beam', 'pump'].includes(kind)) return yardLoad(kind);
  else if (kind === 'skip') {
    const steel = mat(0xe0a526), dark = mat(C.dark);
    put(g, cyl(0.85, 0.85, 0.75, steel, 10), 0, 1.25, 0); put(g, cyl(0.85, 0.3, 0.7, steel, 10), 0, 0.53, 0); put(g, cyl(0.28, 0.28, 0.2, dark, 8), 0, 0.12, 0);
    const mix = cyl(0.78, 0.78, 0.06, mat(0x9b9a94), 10); put(g, mix, 0, 1.6, 0); g.userData.mix = mix;
    for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + 0.785; put(g, box(0.1, 1, 0.1, dark), Math.cos(a) * 0.8, 0.5, Math.sin(a) * 0.8); }
  } else {
    const blue = mat(0x2f7e94), lid = mat(C.cream);
    put(g, box(2.5, 0.15, 2.5, mat(C.wood)), 0, 0.08, 0);
    for (const x of [-0.6, 0.6]) for (const z of [-0.6, 0.6]) { put(g, cyl(0.55, 0.55, 1.05, blue), x, 0.68, z); put(g, cyl(0.56, 0.56, 0.12, lid), x, 0.75, z); }
  }
  return cast(g);
}

function bucketModel() {
  const g = new THREE.Group(), shell = mat(0xe8782a, { side: THREE.DoubleSide });
  put(g, new THREE.Mesh(new THREE.CylinderGeometry(0.95, 0.7, 1.5, 12, 1, true), shell), 0, 0.75, 0);
  put(g, new THREE.Mesh(new THREE.CircleGeometry(0.7, 12), shell), 0, 0.03, 0).rotation.x = -Math.PI / 2;
  const water = new THREE.Mesh(new THREE.CircleGeometry(0.88, 16), new THREE.MeshLambertMaterial({ color: 0x4fb0c4 }));
  water.rotation.x = -Math.PI / 2; put(g, water, 0, 1, 0);
  for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2, l = cyl(0.03, 0.03, 1.5, mat(C.dark), 4); put(g, l, Math.cos(a) * 0.45, 2.05, Math.sin(a) * 0.45); l.rotation.set(-Math.sin(a) * 0.62, 0, Math.cos(a) * 0.62); }
  g.userData.water = water;
  return cast(g);
}
function basketModel() {
  const g = new THREE.Group(), rim = mat(C.red);
  put(g, box(0.95, 0.16, 2.6, mat(C.cream)), 0, 0.12, 0);
  for (const s of [-1, 1]) { put(g, box(0.1, 0.36, 2.7, rim), s * 0.5, 0.3, 0); put(g, box(1.1, 0.36, 0.1, rim), 0, 0.3, s * 1.32); }
  for (const s of [-1, 1]) { const l = cyl(0.025, 0.025, 1.65, mat(C.dark), 4); put(g, l, 0, 1, s * 0.62); l.rotation.x = -s * 0.86; }
  const p = person(0x2f7e94); p.rotation.x = -Math.PI / 2; put(g, p, 0, 0.35, 0.9);
  g.userData.patient = p;
  return cast(g);
}

// Maps other than the valley, built the first time they are shown.
const VIEWS = { city: CityView, arctic: ArcticView, jungle: JungleView, airfield: AirfieldView };
const VALLEY_TONES = { haze: C.haze, zenith: C.zenith, sun: C.sun, above: 0xcfe3ee, below: 0x8a6a48, near: 260, far: 1500 };

/** The parts of the valley that never move or hide by themselves, with their middle and reach. */
function farParts(land, not) {
  land.updateMatrixWorld(true);
  const parts = land.children.flatMap(o => (o.isGroup && (o.children[0]?.receiveShadow || o.children[0]?.isInstancedMesh) && o.children.every(m => m.isMesh) && !o.position.lengthSq() ? o.children : [o])).filter(o => !not.includes(o));
  return parts.map(o => { const s = new THREE.Box3().setFromObject(o).getBoundingSphere(new THREE.Sphere()); return { o, c: s.center, r: s.radius }; });
}

const HOOK_FOOT = { x: 0.45, z: 0.45 }, FLAT = { x: 0, z: 0 }, UPWARD = new THREE.Vector3(0, 1, 0);

export class View {
  constructor(canvas) {
    this.r = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.r.shadowMap.enabled = true;
    this.s = new THREE.Scene();
    this.s.fog = new THREE.Fog(C.haze, 260, 1500);
    this.cam = new THREE.PerspectiveCamera(60, 1, 0.5, 3000);
    this.hemi = new THREE.HemisphereLight(0xcfe3ee, 0x8a6a48, 1.7); this.s.add(this.hemi); this.dark = 0;
    this.sun = new THREE.DirectionalLight(C.sun, 3);
    this.sun.castShadow = true; this.sun.shadow.mapSize.set(1024, 1024); this.sun.shadow.bias = -0.002;
    Object.assign(this.sun.shadow.camera, { left: -50, right: 50, top: 50, bottom: -50, near: 10, far: 300 });
    this.s.add(this.sun, this.sun.target);
    this.sky(); this.socks = []; this.finds = new FindsView(this.s); this.tip = 0;
    // Everything that belongs to one map hangs under its own group, shown only on that map.
    useWorld(VALLEY); this.land = new THREE.Group(); this.s.add(this.land); this.maps = { valley: { group: this.land, socks: this.socks } };
    this.land.add(landMesh(VALLEY, valleyPaint()), forest(VALLEY.trees), boulders(BOULDERS)); this.lake = new LakeView(this.land, (x, z, at) => this.sock(x, z, at)); this.river(); this.base(); this.mill(); this.ridge(); this.camp(); this.hospital(); this.landmarks(); this.yard = new YardView(this.land, this.s); settle(this.land, this, this.lake, this.yard); this.distant = farParts(this.land, [this.before, this.built, this.depot, this.sick]); this.field = new FieldView(this.s, this.land); this.embers = new EmbersView(this.land); this.valleyJobs = new ValleyJobsView(this.land); this.calls = new CallsView(this.land); this.trucks = new TrucksView(this.land); this.treetop = new TreetopView(this.land); this.ranch = new RanchView(this.land); this.sawView = new SawView(this.land); this.linemanView = new LinemanView(this.land); new LogView(this.land);

    this.hook = new THREE.Group();
    put(this.hook, cyl(0.28, 0.28, 0.4, mat(C.red), 8), 0, 0.45, 0);
    const claw = new THREE.Mesh(new THREE.TorusGeometry(0.25, 0.07, 6, 12, 4.6), mat(C.dark)); put(this.hook, claw, 0, 0.1, 0);
    this.s.add(this.hook);
    this.rope = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial({ color: 0x23272c, side: THREE.DoubleSide }));
    this.rope.geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(17 * 4 * 3), 3));
    const idx = []; for (let i = 0; i < 16; i++) { const a = i * 4; idx.push(a, a + 4, a + 1, a + 1, a + 4, a + 5, a + 2, a + 6, a + 3, a + 3, a + 6, a + 7); }
    this.rope.geometry.setIndex(idx); this.rope.frustumCulled = false; this.s.add(this.rope);
    this.twin = new TwinHooks(this.s, this.hook, () => { const m = new THREE.Mesh(this.rope.geometry.clone(), this.rope.material); m.frustumCulled = false; this.s.add(m); return m; });

    this.practice = new PracticeView(this.s); this.cabin = new CabinView(); this.cabin.g.visible = false; this.s.add(this.cabin.g); this.jib = new THREE.Vector3(); this.rigging = new RiggingView(this.s); this.normal = new THREE.Vector3(); this.turn = new THREE.Quaternion(); this.marshals = new CrewView(this.s); this.foot = { yaw: 0, pitch: 0, inside: false };

    // Depth cues under the load: its shadow straight down, whatever the sun does, and a ring that closes in on it.
    const flatBlob = new THREE.PlaneGeometry(1, 1); flatBlob.rotateX(-Math.PI / 2);
    this.shade = new THREE.Mesh(flatBlob, new THREE.MeshBasicMaterial({ map: softBlob(), color: 0x000000, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -6 }));
    this.shade.renderOrder = 1; this.s.add(this.shade);
    this.under = new THREE.Mesh(new THREE.RingGeometry(1.1, 1.45, 28), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.85, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4 }));
    this.under.rotation.x = -Math.PI / 2; this.s.add(this.under);
    // Shows where the bucket's water would land.
    this.aimRing = new THREE.Mesh(new THREE.RingGeometry(0.88, 1, 40), new THREE.MeshBasicMaterial({ color: 0x6fd6f0, transparent: true, opacity: 0.95, depthTest: false, depthWrite: false, fog: false }));
    this.aimRing.rotation.x = -Math.PI / 2; this.aimRing.renderOrder = 5; this.s.add(this.aimRing);
    this.steam = new Puffs(this.s, 90, 0xffffff, 6, 0.6);
    this.zone = new THREE.Group();
    this.zoneRing = new THREE.Mesh(new THREE.RingGeometry(0.93, 1, 48), new THREE.MeshBasicMaterial({ color: C.red, side: THREE.DoubleSide, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4 }));
    this.zoneRing.rotation.x = -Math.PI / 2;
    this.beam = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 60, 32, 1, true), new THREE.MeshBasicMaterial({ color: C.red, transparent: true, opacity: 0.12, side: THREE.DoubleSide, depthWrite: false }));
    this.zone.add(this.zoneRing); put(this.zone, this.beam, 0, 30, 0); this.s.add(this.zone);

    this.dustN = 90; this.dust = Array.from({ length: this.dustN }, () => ({ life: 0 }));
    const dg = new THREE.BufferGeometry(); dg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(this.dustN * 3).fill(-999), 3));
    this.dustPts = new THREE.Points(dg, new THREE.PointsMaterial({ color: 0xe9cfa6, size: 0.7, transparent: true, opacity: 0.5, depthWrite: false }));
    this.dustPts.frustumCulled = false; this.s.add(this.dustPts);

    this.bucket = bucketModel(); this.basket = basketModel(); this.s.add(this.bucket, this.basket);
    this.hiker = person(0xf2c230); put(this.s, this.hiker, HIKER.x + 1.6, HIKER.y, HIKER.z); cast(this.hiker);
    this.smoke = new Puffs(this.s, 150, 0x6b6460, 9, 0.34); this.flare = new Puffs(this.s, 100, 0xff7a3c, 3.2, 0.5);
    this.water = new Puffs(this.s, 220, 0xbfe6ee, 0.7, 0.75);
    const flame = new THREE.ConeGeometry(1, 1, 5); flame.translate(0, 0.5, 0);
    this.flames = [0xf2622a, 0xffc861].map(c => { const m = new THREE.InstancedMesh(flame, new THREE.MeshBasicMaterial({ color: c }), 70); m.frustumCulled = false; this.s.add(m); return m; });
    this.chips = new Puffs(this.s, 60, 0xe2ae6b, 0.45, 0.9);
    // Points where the nose points, for when the camera looks another way.
    const tri = new THREE.Shape(); tri.moveTo(0, 2.1); tri.lineTo(1.25, 0); tri.lineTo(0, 0.55); tri.lineTo(-1.25, 0);
    this.nose = new THREE.Group(); this.noseMat = new THREE.MeshBasicMaterial({ color: 0xffc861, transparent: true, side: THREE.DoubleSide, depthTest: false, depthWrite: false, fog: false });
    for (let i = 0; i < 3; i++) { const m = new THREE.Mesh(new THREE.ShapeGeometry(tri), this.noseMat); m.rotation.x = -Math.PI / 2; m.renderOrder = 6; m.scale.setScalar(1 - i * 0.14); put(this.nose, m, 0, 1.4, -4.2 - i * 2.1); const up = m.clone(); up.rotation.set(-Math.PI / 2, Math.PI / 2, 0); this.nose.add(up); }
    this.s.add(this.nose); this.noseCue = true; this.small = new THREE.PerspectiveCamera(40, 1, 0.3, 2500);
    this.spray = new Spray(this.s);
    this.motes = new Puffs(this.s, 110, 0xfff6e6, 0.42, 0.55);
    this.cargo = []; this.camYaw = 0; this.orbit = { yaw: 0, pitch: 0 }; this.head = { yaw: 0, pitch: 0 }; this.level = false; this.follows = true; this.mode = 'chase'; this.eye = null; this.shown = {};
    this.resize();
  }

  sky() {
    const m = new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, fog: false,
      uniforms: { a: { value: new THREE.Color(C.haze) }, b: { value: new THREE.Color(C.zenith) }, glow: { value: 1 }, sun: { value: new THREE.Vector3(-0.62, 0.42, -0.66).normalize() } },
      vertexShader: 'varying vec3 d;void main(){d=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: 'varying vec3 d;uniform vec3 a,b,sun;uniform float glow;void main(){vec3 n=normalize(d);vec3 c=mix(a,b,smoothstep(0.,.55,n.y));float s=max(0.,dot(n,sun));c+=glow*vec3(1.,.75,.45)*(pow(s,350.)*.9+pow(s,9.)*.22);gl_FragColor=vec4(c,1.);\n#include <colorspace_fragment>\n}',
    });
    this.dome = new THREE.Mesh(new THREE.SphereGeometry(2200, 24, 14), m);
    this.dome.frustumCulled = false; this.s.add(this.dome);
  }

  river() {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(2150, 2800), mat(0x3f8d98, { transparent: true, opacity: 0.88 }));
    m.rotation.x = -Math.PI / 2; m.position.set(225, WATER, -550); this.land.add(m);
  }

  base() {
    const g = new THREE.Group(); g.position.set(BASE.x, BASE.y, BASE.z);
    put(g, padDecal(), 0, 0.06, 0);
    const wall = mat(C.cream), roof = mat(C.red), dark = mat(C.dark);
    put(g, box(14, 6, 16, wall), -27, 3, 4);
    const gable = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 11.4, 3.4, 4), roof); gable.rotation.y = Math.PI / 4; put(g, gable, -27, 7.7, 4);
    put(g, box(0.2, 4.6, 10, dark), -19.95, 2.3, 4);
    for (const z of [-16, -20]) { const t = cyl(1.8, 1.8, 6, mat(0xe8e2d4)); t.rotation.z = Math.PI / 2; put(g, t, -24, 2, z); put(g, box(5, 0.5, 0.5, dark), -24, 0.3, z); }
    put(g, box(9, 0.12, 34, mat(0xa8946f)), 26, 0.05, 0);
    this.sock(12, -16, BASE);
    // The workshop pad, with an open-sided shelter and tool chests.
    put(g, shopDecal(), WORKSHOP.x - BASE.x, 0.07, WORKSHOP.z - BASE.z);
    put(g, box(7, 0.3, 8, roof), -15, 4.4, 31); for (const x of [-18, -12]) for (const z of [27.5, 34.5]) put(g, cyl(0.12, 0.12, 4.4, dark, 6), x, 2.2, z);
    put(g, box(1, 1.3, 3, mat(0xe0a526)), -16.5, 0.65, 31); put(g, box(1.4, 0.9, 1.4, dark), -13.6, 0.45, 29);
    this.ambulance(g, AMBULANCE.x - BASE.x, AMBULANCE.z - BASE.z);
    // People waiting for a flight.
    this.waiting = new THREE.Group(); put(g, this.waiting, 11, 0.05, 5);
    [0x2f7e94, 0xf2c230, 0xd9412b, 0x6b8f5a, 0xe8e2d4].forEach((c, i) => { put(this.waiting, person(c), i * 0.9, 0, (i % 2) * 0.8).rotation.y = i; });
    this.land.add(cast(g));
  }

  ambulance(g, x, z) {
    const white = mat(0xf4f1ea), red = mat(C.red), dark = mat(C.dark), glass = mat(0x24404d);
    put(g, box(16, 0.1, 16, mat(0xa8946f)), x, 0.05, z);
    const van = new THREE.Group(); put(g, van, x + 10, 0, z); van.rotation.y = -0.35;
    put(van, box(2.3, 2.3, 4.2, white), 0, 1.65, 0.7); put(van, box(2.2, 1.5, 1.7, white), 0, 1.25, -2.1); put(van, box(2.1, 0.75, 0.9, glass), 0, 1.75, -2.2);
    put(van, box(2.34, 0.4, 5, red), 0, 1.3, 0.3); put(van, box(1.4, 0.25, 0.4, mat(0x4aa3ff, { emissive: 0x1f5fd0 })), 0, 2.95, -1.1);
    for (const s of [-1, 1]) { put(van, box(0.04, 0.9, 0.3, red), s * 1.16, 2.15, 1); put(van, box(0.04, 0.3, 0.9, red), s * 1.16, 2.15, 1); for (const w of [-1.9, 1.6]) { const c = cyl(0.45, 0.45, 0.3, dark, 10); c.rotation.z = Math.PI / 2; put(van, c, s * 1.05, 0.45, w); } }
    for (const [a, b] of [[7.2, 2.6], [7.6, -3.4]]) put(g, person(0xd9412b), x + a, 0.05, z + b).rotation.y = -1.6;
  }

  mill() {
    const g = new THREE.Group(), wood = mat(C.wood), pale = mat(0xe2ae6b), dark = mat(C.dark), bark = mat(0x6d4a30), steel = mat(0xc9cfd2); g.position.set(MILL.x, MILL.y, MILL.z);
    put(g, padDecal(), 0, 0.1, 0); put(g, box(16, 0.1, 13, mat(0xa8946f)), 27, 0.06, -6); put(g, box(15, 0.1, 15, mat(0xa8946f)), 4, 0.05, 27);
    put(g, box(12, 5, 15, wood), -31, 2.5, 4); const roof = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 10.4, 3, 4), mat(0x3c7a86)); roof.rotation.y = Math.PI / 4; put(g, roof, -31, 6.4, 4); put(g, box(0.2, 3.6, 7, dark), -24.95, 1.8, 4);
    // Logs on the left, sawn planks on the right, and the saw between them.
    for (let i = 0; i < 9; i++) { const row = i < 4 ? 0 : i < 7 ? 1 : 2, at = i - [0, 4, 7][row], l = cyl(0.55, 0.62, 9, bark, 8); l.rotation.x = Math.PI / 2; put(g, l, -21 + (at + row / 2) * 1.2, 0.6 + row, -17); }
    put(g, box(1.6, 0.9, 7, dark), -19, 0.45, 5); this.saw = cyl(1.3, 1.3, 0.08, steel, 18); this.saw.rotation.z = Math.PI / 2; put(g, this.saw, -19, 1.1, 5);
    for (let i = 0; i < 4; i++) put(g, box(3, 0.4, 5, i % 2 ? wood : pale), 31, 0.3 + i * 0.42, -9);
    // The Mule waits here until it is yours.
    this.mule = helicopter('medium').g; put(g, this.mule, MULE_SPOT.x - MILL.x, 0, MULE_SPOT.z - MILL.z).rotation.y = MULE_SPOT.yaw;
    this.land.add(cast(g)); this.sock(-12, 14, MILL);
  }

  /** A windsock on a pole that shows the wind where it stands. */
  sock(x, z, at) {
    const px = at.x + x, pz = at.z + z, y = groundHeight(px, pz);
    put(this.land, cast(cyl(0.12, 0.16, 9, mat(C.dark), 6)), px, y + 4.5, pz);
    const s = cast(windsock()); put(this.land, s, px, y + 8.8, pz); this.socks.push(s);
  }

  landmarks() {
    const at = (l, g) => { put(this.land, cast(g), l.x, groundHeight(l.x, l.z) - 0.5, l.z); return g; };
    const { tower, spires, arch } = LANDMARKS, wood = mat(C.wood), dark = mat(0x7a4d2c), rock = mat(0xb4573a), pale = mat(0xd98c58);
    const t = new THREE.Group();
    for (const [x, z] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const leg = cyl(0.16, 0.22, 16.6, dark, 5); put(t, leg, x * 2, 8, z * 2); leg.rotation.set(-z * 0.06, 0, x * 0.06); }
    for (const y of [4, 8, 12]) for (const s of [-1, 1]) { put(t, box(4.2, 0.14, 0.14, dark), 0, y, s * 2.1); put(t, box(0.14, 0.14, 4.2, dark), s * 2.1, y, 0); }
    put(t, box(5.6, 0.3, 5.6, wood), 0, 16, 0); put(t, box(3.6, 2.6, 3.6, mat(C.cream)), 0, 17.4, 0); put(t, box(3.7, 0.9, 3.7, mat(0x24404d)), 0, 17.9, 0);
    const roof = new THREE.Mesh(new THREE.ConeGeometry(3.9, 2.2, 4), mat(C.red)); roof.rotation.y = Math.PI / 4; put(t, roof, 0, 19.8, 0);
    at(tower, t);
    const pillar = (g, x, z, h, r) => { for (let i = 0; i < 5; i++) { const k = i / 5, m = cyl(r * (0.95 - 0.55 * k) * (i % 2 ? 1.12 : 0.94), r * (1.1 - 0.55 * k), h / 5 + 0.1, i % 2 ? pale : rock, 7); m.rotation.y = i; put(g, m, x + Math.sin(i * 2 + x) * 0.3, h * (k + 0.1), z); } };
    const sp = new THREE.Group(); pillar(sp, -3.4, 0, 34, 3.6); pillar(sp, 3.8, 1, 26, 3); at(spires, sp);
    const ar = new THREE.Group(), ring = new THREE.Mesh(new THREE.TorusGeometry(8.5, 2.3, 6, 12, Math.PI), pale); ring.scale.set(1, 1.75, 1.2);
    put(ar, ring, 0, 1, 0); for (const s of [-1, 1]) put(ar, cyl(2.4, 3.6, 5, rock, 7), s * 8.5, 1.5, 0); ar.rotation.y = 0.5; at(arch, ar);
  }

  camp() {
    const g = new THREE.Group(); g.position.set(CAMP.x, CAMP.y, CAMP.z);
    put(g, padDecal(), 0, 0.1, 0);
    [[16, -12, 0xf2c230], [21, -4, 0x2f7e94], [20, 6, 0xd9412b]].forEach(([x, z, c]) => { const t = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 2.6, 2.4, 4), mat(c)); t.rotation.y = Math.PI / 4; put(g, t, x, 1.2, z); });
    put(g, cyl(0.5, 0.7, 0.4, mat(C.dark), 8), 15, 0.2, -2);
    this.lights = new THREE.Group(); g.add(this.lights);
    for (let i = 0; i < 8; i++) put(this.lights, box(0.3, 0.3, 0.3, mat(0xffd27a, { emissive: 0xffa030 })), Math.cos(i * Math.PI / 4) * 9.4, 0.15, Math.sin(i * Math.PI / 4) * 9.4);
    put(this.lights, cargoModel('generator'), -17, 0, 4);
    this.land.add(cast(g)); this.sock(-13, -13, CAMP);
  }

  hospital() {
    const g = new THREE.Group(), white = mat(0xf4f1ea), red = mat(C.red), glass = mat(0x24404d); g.position.set(HOSPITAL.x, HOSPITAL.y, HOSPITAL.z);
    put(g, padDecal(), 0, 0.08, 0);
    put(g, box(12, 9, 22, white), 23, 4.5, 0); put(g, box(9, 5, 9, white), 23, 2.5, 15);
    for (const y of [2.6, 5.2, 7.8]) put(g, box(0.1, 1.2, 19, glass), 16.96, y, 0);
    put(g, box(0.3, 4.4, 1.4, red), 16.9, 6.6, 0); put(g, box(0.3, 1.4, 4.4, red), 16.9, 6.6, 0); put(g, box(12.4, 0.5, 22.4, red), 23, 9.1, 0);
    put(g, box(7, 0.1, 3, mat(0xa8946f)), 12.6, 0.06, 0);
    this.medics = new THREE.Group(); g.add(this.medics);
    [-1, 1].forEach(s => { put(this.medics, person(0x2f7e94), 11.5, 0.05, s * 1.2).rotation.y = -1.6; });
    this.land.add(cast(g)); this.sock(-12, -12, HOSPITAL);
    // The patient and a medic wait beside the lodge pad.
    this.sick = new THREE.Group(); put(this.land, this.sick, LODGE.x + 10.5, LODGE.y, LODGE.z + 3);
    put(this.sick, basketModel(), 0, 0, 0); put(this.sick, person(0xd9412b), 1.4, 0, 0.6).rotation.y = -1.6; cast(this.sick);
  }

  // Specks in the air that ride the local wind, so rising and sinking air can be seen.
  blowMotes(game, dt) {
    const h = game.heli, level = game.options.wind;
    if (level === 'off' || !dt) return this.motes.update(dt || 1e-6);
    if (Math.random() < dt * 45) {
      const x = h.x + h.vx * 1.2 + (Math.random() - 0.5) * 90, z = h.z + h.vz * 1.2 + (Math.random() - 0.5) * 90;
      const y = Math.max(groundHeight(x, z) + 1.5, h.y + (Math.random() - 0.55) * 34), w = windAt(x, y, z, game.time, level);
      this.motes.add({ life: 2.4, x, y, z, vx: w.x, vy: w.y, vz: w.z });
    }
    this.motes.update(dt);
  }

  ridge() {
    this.sock(-13, 9, RIDGE);
    const g = (this.ridgeG = new THREE.Group()); g.position.set(RIDGE.x, RIDGE.y, RIDGE.z);
    this.before = new THREE.Group();
    for (const [x, z] of [[-7, -7], [7, -7], [7, 7], [-7, 7]]) { put(this.before, box(0.2, 1.8, 0.2, mat(C.wood)), x, 0.9, z); put(this.before, box(0.6, 0.35, 0.05, mat(C.red)), x + 0.35, 1.6, z); }
    this.built = new THREE.Group();
    put(this.built, padDecal(), 0, 0.12, 0);
    for (let i = 0; i < 8; i++) put(this.built, box(0.3, 0.3, 0.3, mat(0xffd27a, { emissive: 0xffa030 })), Math.cos(i * Math.PI / 4) * 9.4, 0.15, Math.sin(i * Math.PI / 4) * 9.4);
    const cabin = new THREE.Group(); put(this.built, cabin, -17, 0, -5);
    put(cabin, box(6, 3, 5, mat(C.wood)), 0, 1.5, 0); const rf = new THREE.Mesh(new THREE.ConeGeometry(5.2, 2.4, 4), mat(C.red)); rf.rotation.y = Math.PI / 4; put(cabin, rf, 0, 4.2, 0);
    put(cabin, box(0.1, 1.9, 1.1, mat(C.dark)), 3.05, 0.95, 0.8);
    this.depot = new THREE.Group();
    const tank = cyl(1.6, 1.6, 5, mat(C.cream)); tank.rotation.z = Math.PI / 2; put(this.depot, tank, 15, 2.1, -9); put(this.depot, box(4.4, 0.5, 2, mat(C.dark)), 15, 0.4, -9);
    const drums = cargoModel('drums'); put(this.depot, drums, 15, 0, 6);
    g.add(this.before, this.built, this.depot); this.land.add(cast(g));
  }

  resize() {
    if (this.vr) return; // the headset sets the size, and leaving it calls this again
    const w = innerWidth, h = innerHeight;
    this.r.setPixelRatio(Math.min(devicePixelRatio, w < 900 ? 1.75 : 1.5));
    this.r.setSize(w, h, false);
    this.cam.aspect = w / h; this.cam.fov = w < h ? 74 : 58; this.cam.updateProjectionMatrix();
  }

  // Screen position of a world point, for the marker. z < 0 means behind.
  project(p) {
    const v = new THREE.Vector3(p.x, p.y, p.z).applyMatrix4(this.cam.matrixWorldInverse), behind = v.z > 0;
    v.applyMatrix4(this.cam.projectionMatrix);
    if (behind) { v.x = -v.x * 9; v.y = -Math.abs(v.y) - 9; }
    return { x: (v.x * 0.5 + 0.5) * innerWidth, y: (0.5 - v.y * 0.5) * innerHeight, behind };
  }

  /** Shows the map this game is on, building it the first time. */
  showMap(game) {
    useWorld(game.place.world);
    if (this.map === game.map) return;
    this.map = game.map;
    if (!this.maps[this.map]) { const m = (this.maps[this.map] = new VIEWS[this.map]()); settle(m.group, m); }
    for (const k in this.maps) this.maps[k].group.visible = k === this.map;
    if (!this.maps[this.map].group.parent) this.s.add(this.maps[this.map].group);
    this.socks = this.maps[this.map].socks; this.tones = this.maps[this.map].tones ?? VALLEY_TONES;
    this.dustPts.material.color.set(this.tones.dust ?? 0xe9cfa6);
    this.eye = null; this.close = 1;
  }

  /** A small picture from just outside the helicopter, out of the side the sight is on. Not in VR. */
  snapshot(game, at, side = 'right') {
    if (this.vr || !this.heli) return null;
    const h = game.heli, out = side === 'left' ? -1 : 1;
    const cam = (this.photoCam ??= new THREE.PerspectiveCamera(42, 1, 0.5, 3000));
    cam.position.set(h.x + Math.cos(h.yaw) * out * 2.5, h.y + 2.2, h.z - Math.sin(h.yaw) * out * 2.5);
    cam.lookAt(at ? new THREE.Vector3(at.x, groundHeight(at.x, at.z) + (at.h ?? 6), at.z) : new THREE.Vector3(h.x + Math.cos(h.yaw) * out * 80, h.y - 15, h.z - Math.sin(h.yaw) * out * 80));
    const seen = this.heli.g.visible, size = this.r.getSize(new THREE.Vector2());
    this.heli.g.visible = false; this.dome.position.copy(cam.position);
    const c = document.createElement('canvas'); c.width = 384; c.height = 216;
    // The middle of the screen, cut to the shape of the picture.
    const from = this.r.domElement, w = Math.min(from.width, from.height * 16 / 9), t = w * 9 / 16;
    cam.aspect = size.x / size.y; cam.updateProjectionMatrix(); this.r.render(this.s, cam);
    c.getContext('2d').drawImage(from, (from.width - w) / 2, (from.height - t) / 2, w, t, 0, 0, 384, 216);
    this.heli.g.visible = seen; this.dome.position.copy(this.cam.position);
    this.r.render(this.s, this.cam);
    return c.toDataURL('image/jpeg', 0.8);
  }

  update(game, dt) {
    this.showMap(game);
    const h = game.heli, t = game.time;
    if (this.craft !== h.craft) { if (this.heli) this.s.remove(this.heli.g); this.craft = h.craft; this.heli = helicopter(h.craft); this.heli.cabin = this.cabin.g; this.s.add(this.heli.g); }
    const { g, rotor, tail, band } = this.heli;
    // A gold medal on any passenger flight earns the operator a gold stripe.
    band.material.color.set(['scenic', 'peaks', 'canyon'].some(id => game.medals[id] === 3) ? 0xffc02e : C.cream);
    g.visible = !game.crashed || Math.floor(t * 8) % 2 === 0;
    // The model turns about a point between the skids, so a lean on the ground would push one of them into it.
    const lift = h.grounded && !h.afloat ? (Math.abs(Math.sin(h.roll)) * 1.15 + Math.abs(Math.sin(h.pitch)) * 1.9) * AIRCRAFT[h.craft].look.scale : 0;
    g.position.set(h.x, h.y + lift - (h.afloat ? DRAFT : 0), h.z); if (this.heli.floats) this.heli.floats.visible = h.floats; g.rotation.set(h.pitch, h.yaw, h.roll, 'YXZ');
    if (game.crashed) g.rotation.z += 0.9;
    rotor.rotation.y += dt * 34 * h.rpm; tail.rotation.x += dt * 50; if (this.heli.aft) this.heli.aft.rotation.y -= dt * 34 * h.rpm;
    const door = g.userData.ramp; if (door) door.rotation.x += ((game.current?.kind === 'ramp' && (game.field.high < 6 || game.field.held > 0) ? 0.3 : -0.75) - door.rotation.x) * Math.min(1, dt * 2);

    const left = game.parked;
    if (left && !this.left) { this.left = helicopter(left.craft).g; this.s.add(this.left); }
    if (this.left) { this.left.visible = !!left && this.map === 'valley'; if (left) { this.left.position.set(left.x, groundHeight(left.x, left.z), left.z); this.left.rotation.y = left.yaw; } }
    this.mule.visible = !game.did('lumber') && h.craft !== 'medium'; if (game.did('survey')) this.saw.rotation.x += dt * 9;

    // Cargo
    if (this.cargoOf !== game.cargo) {
      this.cargo.forEach(m => this.s.remove(m, ...(m.userData.flag ? [m.userData.flag] : []))); this.cargoOf = game.cargo;
      this.cargo = game.cargo.map(c => { const m = c.kind === 'logs' ? logModel(c) : c.long ? longLoad(c) : cargoModel(c.kind, c); this.s.add(m); if (m.userData.flag) this.s.add(m.userData.flag); return m; });
      // Half the width and length of each load, as it is built.
      this.feet = this.cargo.map(m => { const s = new THREE.Box3().setFromObject(m).getSize(new THREE.Vector3()); return { x: Math.max(0.3, s.x / 2), z: Math.max(0.3, s.z / 2) }; });
    }
    // Ground crews: a small bob when they walk, flat on the ground when they were hit.
    if (this.crewOf !== game.crew) { this.crew?.forEach(m => this.s.remove(m)); this.crewOf = game.crew; this.crew = game.crew.map((_, i) => { const m = cast(person(i % 2 ? 0xe8782a : 0xf2c230)); put(m, new THREE.Mesh(new THREE.SphereGeometry(0.23, 8, 5, 0, 7, 0, 1.6), mat(C.cream)), 0, 1.7, 0); this.s.add(m); return m; }); }
    game.crew.forEach((p, i) => { const m = this.crew[i], down = p.down > 1; m.position.set(p.x, p.y + (down ? 0.2 : p.pace ? Math.abs(Math.sin(t * 9 + i)) * 0.09 : 0), p.z); m.rotation.set(down ? -Math.PI / 2 : 0, p.face, 0, 'YXZ'); });
    game.cargo.forEach((c, i) => {
      const m = this.cargo[i]; if (m.userData.logs) return poseLogs(m, c, c === game.carry); if (c.straps) return this.rigging.pose(m, c);
      m.position.set(c.x, c.y, c.z); if (c.long) { m.rotation.y = c.yaw; if (c === game.carry) m.rotation.x = -Math.min(0.2, h.pitch * 0.4); if (c.floats && dt && game.field?.pours) for (let k = 0; k < 4; k++) this.water.add({ life: 2.2, x: c.x + (Math.random() - 0.5) * 5, y: c.y + 0.6, z: c.z + (Math.random() - 0.5) * 5, vx: c.vx, vy: -1, vz: c.vz }); return; }
      if (game.current?.kind === 'loading') { m.rotation.set(0, c.yaw, 0); m.userData.legs?.forEach(l => { l.visible = c === game.carry || !c.delivered; }); return; }
      if (m.userData.mix) { const full = game.field?.mix / 400 || 0; m.userData.mix.visible = full > 0.02; m.userData.mix.position.y = 0.9 + 0.7 * full; }
      if (c === game.carry && !c.onGround) { m.rotation.x = (h.z - c.z) * 0.06; m.rotation.z = -(h.x - c.x) * 0.06; } else { const s = groundSlope(c.x, c.z); m.rotation.x = c.onGround ? Math.atan(s.z) : 0; m.rotation.z = c.onGround ? -Math.atan(s.x) : 0; }
    });
    this.hook.position.set(game.hook.x, game.hook.y, game.hook.z);
    this.hook.visible = game.rig === 'hook'; this.bucket.visible = game.rig === 'bucket';
    const inside = stowed(game), hoist = game.rig === 'hoist'; this.basket.visible = (hoist || game.rig === 'rope') && !inside;
    this.bucket.position.copy(this.hook.position); this.basket.position.copy(this.hook.position); this.basket.rotation.y = game.angle;
    // The winch sits over the right-hand door, where the crew pulls the basket in.
    const size = AIRCRAFT[h.craft].look.winch ?? AIRCRAFT[h.craft].look.scale, near = hoist ? Math.min(1, Math.max(0, 1 - (game.winch - 3) / 14)) : 0, load = game.loading, side = 1.75 * size * near - 0.9 * load;
    if (this.heli.hoist) this.heli.hoist.visible = hoist;
    const tip = hoist && this.heli.hoist && this.heli.g.localToWorld(this.jib.set(HOIST.x, HOIST.y, HOIST.z));
    const arm = tip ? { x: tip.x - h.x, y: tip.y - h.y, z: tip.z - h.z } : hoist ? { x: Math.cos(h.yaw) * 1.6 * size, y: 2.4 * size, z: -Math.sin(h.yaw) * 1.6 * size } : { x: 0, y: 0, z: 0 };
    this.basket.position.x += Math.cos(h.yaw) * side; this.basket.position.z -= Math.sin(h.yaw) * side; this.basket.position.y += 2.6 * load;
    const pail = Math.cbrt(game.spec.bucketSize / 700); this.bucket.scale.setScalar(pail);
    const fill = game.water / game.spec.bucketSize; this.bucket.userData.water.visible = fill > 0.02;
    this.bucket.userData.water.position.y = 0.1 + fill * 1.25; this.bucket.userData.water.scale.setScalar(0.8 + fill * 0.24);
    this.basket.userData.patient.visible = game.aboard;
    this.hiker.visible = game.current?.kind === 'rescue' && !game.aboard; { const p = game.resting ? LAWN : HIKER; this.hiker.position.set(p.x + 1.6, groundHeight(p.x + 1.6, p.z), p.z); }
    this.missionEffects(game, dt);
    const tied = this.rigging.ringAt(game.carry); if (tied) this.hook.position.set(tied.x, tied.y - 0.1, tied.z);
    const end = this.basket.visible ? this.basket.position : tied ?? game.hook;
    this.drawRope(this.rope, { x: h.x + arm.x, y: h.y + arm.y, z: h.z + arm.z }, { x: end.x, y: end.y + ({ hook: 0, bucket: 2 * pail }[game.rig] ?? 0.9), z: end.z }, game.line + arm.y);
    const two = this.twin.update(game, (...a) => this.drawRope(...a)); if (two) this.hook.visible = false;
    this.rope.visible = (this.mode !== 'down' || !!game.walk) && !inside && game.rig !== 'saw' && !two; // it would run straight into the lens

    const low = game.carry ?? game.hook, lg = Math.max(WATER, floorAt(game, low.x, low.z, low.y)), gap = Math.max(0, low.y - lg);
    const foot = (game.carry && this.feet[game.cargo.indexOf(game.carry)]) || HOOK_FOOT, round = Math.min(3.2, Math.max(1.3, Math.max(foot.x, foot.z) * 1.1));
    const hung = !h.grounded && !inside && !game.crashed && game.rig !== 'saw';
    this.under.position.set(low.x, lg + 0.25, low.z);
    this.under.visible = hung && gap > 0.15;
    this.under.scale.setScalar((round + Math.min(4, gap * 0.25)) / 1.1);
    this.under.material.color.set(game.hookable() ? 0x9dff8a : 0xffffff);
    // The shadow lies on the slope, turns with the load, and grows darker and sharper as the load comes down.
    this.shade.visible = hung && gap < 60;
    const slope = lg > WATER ? groundSlope(low.x, low.z, low.y) : FLAT, spread = 1.35 + Math.min(1, gap / 20);
    this.shade.quaternion.setFromUnitVectors(UPWARD, this.normal.set(-slope.x, 1, -slope.z).normalize()).multiply(this.turn.setFromAxisAngle(UPWARD, game.carry?.yaw ?? 0));
    this.shade.position.set(low.x, lg + 0.12, low.z); this.shade.scale.set(foot.x * 2 * spread, 1, foot.z * 2 * spread);
    this.shade.material.opacity = 0.75 - 0.6 * Math.min(1, gap / 30);

    const zone = game.zone;
    this.zone.visible = !!zone;
    if (zone) { this.zone.position.set(zone.x, (zone.y !== undefined && game.movers.length ? floorAt(game, zone.x, zone.z, zone.y + 1) : Math.max(WATER, groundHeight(zone.x, zone.z))) + 0.3, zone.z); this.zoneRing.scale.setScalar(zone.r); this.beam.scale.set(zone.r, 1, zone.r); }
    this.before.visible = !game.did('lumber'); this.built.visible = game.did('lumber'); this.depot.visible = game.did('fuel') && game.current?.id !== 'fuel'; this.sick.visible = game.current?.tour === 'patient' && !game.tour; this.lights.visible = game.did('power') && game.current?.id !== 'power';
    const party = game.tour || fetching(game) || TOURS[game.current?.tour]?.from ? 0 : TOURS[game.current?.tour]?.people ?? 0;
    this.waiting.children.forEach((p, i) => { p.visible = i < party; });
    // New buildings rise out of the ground.
    this.grow ??= { built: this.built.visible ? 1 : 0, depot: this.depot.visible ? 1 : 0 };
    for (const k of ['built', 'depot']) { this.grow[k] = this[k].visible ? Math.min(1, this.grow[k] + dt * 0.6) : 0; this[k].scale.y = Math.max(0.01, this.grow[k]); }

    for (const s of this.socks) {
      const p = s.position, w = windAt(p.x, p.y, p.z, t, game.options.wind);
      s.rotation.order = 'YXZ'; s.rotation.y = Math.atan2(-w.x, -w.z); s.rotation.x = -1.2 + Math.min(1.15, Math.hypot(w.x, w.z) * 0.2);
    }
    this.daylight(game, dt);
    this.maps[this.map].update?.(game, dt, this.dark);
    this.field.update(game, dt, this.dark, this.ir, this.foot); this.finds.update(game, dt);
    this.yard.g.visible = this.map === 'valley' && Math.hypot(h.x - RIG_YARD.x, h.z - RIG_YARD.z) < 700;
    if (this.map === 'valley') { this.sawView.update(game, dt, this.chips); this.linemanView.update(game, dt); this.embers.update(game, dt); this.valleyJobs.update(game, dt); this.calls.update(game, dt); this.trucks.update(game, dt); this.treetop.update(game, dt, this.cabin.g.visible); this.yard.update(game, dt); this.ranch.update(game, dt); } this.practice.update(game); this.chips.update(dt, 9.8);
    this.blowMotes(game, dt);
    this.blowDust(h, dt); this.spray.update(game, dt, groundHeight(h.x, h.z));
    if (this.vr) this.vr.place(game, h, dt, this.heli); else this.moveCamera(game, h, dt);
    this.cabin.update(game, dt, game.given ?? this.hands, !!this.vr);
    this.rigging.update(game, dt, this.cam, this.foot.inside || !!this.vr); this.marshals.update(game, dt);
    this.sun.target.position.set(h.x, lg, h.z);
    this.sun.position.copy(this.sun.target.position).add(new THREE.Vector3(-62, 95, -40));
    this.dome.position.copy(this.cam.position);
    // The haze hides everything further away than this, so there is no point in drawing it.
    if (this.map === 'valley') for (const { o, c, r } of this.distant) o.visible = Math.hypot(c.x - this.cam.position.x, c.z - this.cam.position.z) - r < VALLEY_TONES.far;
    const off = h.yaw - this.camYaw - this.orbit.yaw, apart = Math.abs(Math.atan2(Math.sin(off), Math.cos(off)));
    const show = this.noseCue && this.mode === 'chase' && !game.crashed && !game.walk ? Math.min(1, Math.max(0, (apart - 0.4) / 0.5)) : 0;
    this.nose.visible = show > 0; this.noseMat.opacity = 0.9 * show; this.nose.position.set(h.x, h.y, h.z); this.nose.rotation.y = h.yaw; this.nose.scale.setScalar(AIRCRAFT[h.craft].look.scale);
    if (this.vr) return this.vr.render(game);
    this.r.render(this.s, this.cam);
    if (this.inset) this.renderInset(game, h);
  }

  lineman(game) { return game.current?.kind === 'lineman' && game.field.phase === 'fly' && !!game.heli.cabin; }
  leaning(game) { return game.current?.kind === 'treetop' && game.field.phase === 'reach' && !!game.heli.cabin; }
  ramp(game) { return game.current?.kind === 'ramp' && game.field.phase === 'up' && !!AIRCRAFT[game.craft].ramp; }
  /** The small second view right now: its name on the button, its title and whether it has a mirror (`sling`), or why there is none. */
  insetFor(game) {
    if (game.crashed || game.heli.grounded) return { none: 'The second view opens once you are in the air' };
    if (aimsLamp(game)) return { name: 'Zoom view', title: game.ir ? 'Infrared, zoomed' : fieldOf(game).noLight ? 'Camera, zoomed' : 'Spotlight, zoomed' };
    if (aimsLight(game)) return { name: 'Zoom view', title: 'Light, zoomed' };
    if (fieldOf(game)?.camera) return { name: 'Camera view', title: game.field.live ? (game.field.on ? 'Live' : 'Live, bad picture') : 'Camera' };
    if (this.lineman(game)) return { name: 'Lineman view', title: 'Lineman, at the wire' };
    if (this.leaning(game)) return { name: 'Passenger view', title: `${PEOPLE.modeler.name}, at the door` };
    if (this.ramp(game)) return { name: 'Ramp view', title: 'Crew, at the ramp' };
    if (stowed(game)) return { none: 'Nothing hangs below you, so there is no sling view' };
    if (this.mode === 'down') return { none: 'You are already looking down. Change the view to use the sling view' };
    const name = game.rig === 'saw' ? 'Saw view' : 'Sling view';
    return { name, title: this.mirror ? 'Mirror' : name, mirror: this.mirror, sling: true };
  }
  // A camera that follows the load, a mirror on the nose, or a camera beside the searchlight
  // that zooms in on what it lights.
  renderInset(game, h) {
    const { x, y, w, h: tall } = this.inset, c = this.small, r = this.r;
    if (this.insetFor(game).mirror) return this.renderMirror(game, h);
    const hidden = this.aimSmall(game, h);
    c.aspect = w / tall; c.updateProjectionMatrix();
    const were = hidden.map(o => o.visible); hidden.forEach(o => { o.visible = false; });
    // From the pilot's seat the hull is not drawn, but a view of the door needs it.
    const hull = this.leaning(game) ? this.heli.shell : [], bare = hull.map(o => o.visible); hull.forEach(o => { o.visible = true; });
    const low = innerHeight - y - tall; this.dome.position.copy(c.position); r.shadowMap.autoUpdate = false;
    r.setScissorTest(true); r.setScissor(x, low, w, tall); r.setViewport(x, low, w, tall);
    r.render(this.s, c);
    r.setScissorTest(false); r.setViewport(0, 0, innerWidth, innerHeight); r.shadowMap.autoUpdate = true;
    hidden.forEach((o, i) => { o.visible = were[i]; }); hull.forEach((o, i) => { o.visible = bare[i]; });
  }
  place(v) { const c = this.small; c.up.copy(v.up); c.position.copy(v.p); c.lookAt(v.look.x, v.look.y, v.look.z); c.fov = v.fov; }
  /** Points the second camera at what matters now, and returns what would be in its way. */
  aimSmall(game, h) {
    const c = this.small, place = v => this.place(v);
    let hidden = [this.heli.g, this.heli.cabin, this.nose, this.beam];
    if (this.lineman(game)) { place(sideCamera(h, AIRCRAFT[h.craft].look.scale)); hidden = [this.heli.cabin, this.nose, this.beam]; }
    else if (this.leaning(game)) { place(sideCamera(h, AIRCRAFT[h.craft].look.scale, -1)); this.treetop.show(true); hidden = [this.heli.cabin, this.cabin.g, this.nose, this.beam]; }
    else if (this.ramp(game)) { place(rampCamera(h, RAMP)); hidden = [this.heli.cabin, this.nose, this.beam]; }
    else if (aimsLamp(game) || aimsLight(game)) {
      const l = lamp(game); c.up.set(0, 1, 0); c.position.set(h.x, h.y - 0.5, h.z); c.lookAt(l.x, l.y + 0.8, l.z);
      c.fov = Math.min(60, Math.max(3, 2 * Math.atan(l.r * 1.15 / l.d) * 180 / Math.PI)); hidden = [this.heli.g, this.heli.cabin, this.nose];
    } else if (fieldOf(game)?.camera) {
      // The operator holds the story in the frame once it is close to the middle.
      // In VR the picture is what the pilot aims by, so there it always shows where the camera really points.
      const o = shot(game), s = (this.vr || o.wrong === 'frame') && game.sight ? game.sight : o;
      c.up.set(0, 1, 0); c.position.set(h.x, h.y - 0.5, h.z); c.lookAt(s.x, s.y, s.z); 
      // It zooms out as far as it takes to have the story in the picture again.
      const close = 2 * Math.atan(o.r * 1.3 / o.d) * 180 / Math.PI, want = Math.min(60, Math.max(8, close, o.wrong === 'frame' ? o.off * 2.3 + 8 : 0)); this.zoom = c.fov = (this.zoom ?? want) + (want - (this.zoom ?? want)) * 0.2; hidden = [this.heli.g, this.heli.cabin, this.nose];
    } else {
      const b = game.carry ?? (this.basket.visible ? this.basket.position : game.hook), saw = game.rig === 'saw';
      place(gameCamera(h, { x: b.x, y: b.y + (saw ? BLADES / 2 : 0), z: b.z }, this.feel, saw, (x, z) => Math.max(WATER, groundHeight(x, z))));
      if (saw) hidden = [...hidden ?? [], this.sawView.smoke.pts]; // its exhaust would cover the blades from above
    }
    return hidden;
  }

  // Drawn to a texture first, then flipped and bent like a round convex mirror. The helicopter's own
  // belly and line show in it, and the red ring of the target. The game's other markers do not.
  renderMirror(game, h) {
    const { x, y, w, h: tall } = this.inset, c = this.small, r = this.r, low = innerHeight - y - tall, size = Math.round(w * r.getPixelRatio() * 1.4);
    if (!this.glass) {
      this.glass = new THREE.WebGLRenderTarget(size, size, { type: THREE.HalfFloatType, samples: 4 });
      this.pane = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
        uniforms: { map: { value: this.glass.texture }, bend: { value: 1 } }, depthTest: false, depthWrite: false, transparent: true,
        vertexShader: 'varying vec2 at; void main() { at = position.xy; gl_Position = vec4(position.xy, 0.0, 1.0); }',
        fragmentShader: `uniform sampler2D map; uniform float bend; varying vec2 at;
          void main() {
            float d = length(at); if (d > 1.0) discard;
            vec2 p = d > 0.0 ? at / d * tan(d * bend) / tan(bend) : at; p.x = -p.x;
            gl_FragColor = vec4(texture2D(map, p * 0.5 + 0.5).rgb * vec3(0.93, 0.97, 0.98) * (1.0 - 0.35 * smoothstep(0.8, 1.0, d)), 1.0);
            #include <tonemapping_fragment>
            #include <colorspace_fragment>
          }` }));
      this.pane.frustumCulled = false;
    }
    if (this.glass.width !== size) this.glass.setSize(size, size);
    this.place(mirrorCamera(h, AIRCRAFT[h.craft].look.mirror ?? AIRCRAFT[h.craft].look.scale, this.feel));
    this.pane.material.uniforms.bend.value = c.fov * Math.PI / 360;
    c.aspect = 1; c.updateProjectionMatrix(); this.dome.position.copy(c.position);
    // From the pilot's seat the hull is not drawn, but the mirror still sees it.
    const show = [...this.heli.shell.map(o => [o, true]), ...[this.heli.cabin, this.nose, this.beam, this.under, this.aimRing].map(o => [o, false])], were = show.map(([o]) => o.visible);
    show.forEach(([o, on]) => { o.visible = on; });
    r.shadowMap.autoUpdate = false; r.setRenderTarget(this.glass); r.render(this.s, c); r.setRenderTarget(null); r.shadowMap.autoUpdate = true;
    show.forEach(([o], i) => { o.visible = were[i]; });
    r.autoClear = false; r.setViewport(x, low, w, tall); r.render(this.pane, c); r.setViewport(0, 0, innerWidth, innerHeight); r.autoClear = true;
  }

  missionEffects(game, dt) {
    const t = game.time, burning = ablaze(game), list = fires(game), n = list.length, m = new THREE.Matrix4(), rnd = n => (Math.random() - 0.5) * n;
    this.flames.forEach((mesh, layer) => {
      for (let i = 0; i < 70; i++) {
        const f = list[i % n], k = Math.floor(i / n), heat = burning && k < 5 ? f.heat / 100 : 0, a = i * 2.4;
        const r = k ? 3.6 : 0, x = f.x + Math.cos(a) * r, z = f.z + Math.sin(a) * r;
        const size = heat > 0 ? (0.35 + 0.65 * heat) * (0.8 + 0.25 * Math.sin(t * 9 + i * 1.7)) * (layer ? 0.55 : 1) : 0;
        m.makeScale(size * 2.1 + 1e-4, size * (k ? 6 : 9) + 1e-4, size * 2.1 + 1e-4).setPosition(x, groundHeight(x, z), z); mesh.setMatrixAt(i, m);
      }
      mesh.instanceMatrix.needsUpdate = true;
    });
    if (burning) for (const f of list) if (Math.random() < dt * 5 * f.heat / 100) this.smoke.add({ life: 4 + Math.random() * 2, x: f.x + rnd(5), y: f.y + 7, z: f.z + rnd(5), vx: rnd(2), vy: 8 + Math.random() * 3, vz: rnd(2) });
    for (const f of list) if (f.steam > 0 && Math.random() < dt * 22) this.steam.add({ life: 1.6 + Math.random(), x: f.x + rnd(7), y: f.y + 1, z: f.z + rnd(7), vx: rnd(4), vy: 7 + Math.random() * 5, vz: rnd(4) });
    this.steam.update(dt, 1.5, game.wind);
    const aiming = burning && game.rig === 'bucket' && (game.water > 20 || game.open) && !game.dipped && !game.crashed;
    // An avalanche charge gets the same ring, over the spot where it would come down.
    const f0 = ['blast', 'gullies'].includes(game.current?.kind) && !game.crashed && fieldOf(game).tool(game, game.field) && game.field.slabs.some(s => !s.gone) ? dropPoint(game) : null;
    this.aimRing.visible = aiming || !!f0;
    if (f0) { this.aimRing.position.set(f0.x, f0.y + 1, f0.z); this.aimRing.scale.setScalar(5); this.aimRing.material.color.set(fieldOf(game).ready(game, game.field) ? 0x8dff7a : 0x2f9fe0); }
    if (aiming) { const a = aim(game); this.aimRing.position.set(a.x, groundHeight(a.x, a.z) + 1, a.z); this.aimRing.scale.setScalar(a.r); this.aimRing.material.color.set(onTarget(game, a) ? 0x8dff7a : 0x6fd6f0); }
    this.smoke.update(dt, 0.8, game.wind);
    if (game.current?.kind === 'rescue' && !game.aboard && !game.resting && Math.random() < dt * 8) this.flare.add({ life: 11, x: HIKER.x + 3.2, y: HIKER.y + 0.5, z: HIKER.z - 1, vx: rnd(0.6), vy: 7, vz: rnd(0.6) });
    this.flare.update(dt, 0.08, { x: game.wind.x * 0.35, z: game.wind.z * 0.35 });
    const b = game.hook;
    if (dt && game.open) for (let i = 0; i < 5; i++) this.water.add({ life: 2.6, x: b.x + rnd(1.2), y: b.y, z: b.z + rnd(1.2), vx: b.vx + rnd(5), vy: b.vy - 2 - Math.random() * 3, vz: b.vz + rnd(5) });
    else if (dt && game.dipped && game.water < game.spec.bucketSize) this.water.add({ life: 0.6, x: b.x + rnd(2), y: WATER, z: b.z + rnd(2), vx: rnd(3), vy: 3.5, vz: rnd(3) });
    for (const o of this.water.p) if (o.life > 0 && o.y < Math.max(WATER, groundHeight(o.x, o.z)) - 0.3) o.life = 0;
    this.water.update(dt, 9.8);
  }

  drawRope(rope, h, k, line) {
    const p = rope.geometry.attributes.position, d = Math.hypot(h.x - k.x, h.y - k.y, h.z - k.z);
    const slack = Math.max(0, line - d) * 0.35, w = 0.045;
    for (let i = 0; i <= 16; i++) {
      const u = i / 16, sag = Math.sin(u * Math.PI) * slack;
      const x = h.x + (k.x - h.x) * u, z = h.z + (k.z - h.z) * u;
      const y = Math.max(groundHeight(x, z, h.y + 0.5) + 0.06, h.y + 0.3 + (k.y + 0.6 - h.y - 0.3) * u - sag);
      p.setXYZ(i * 4, x - w, y, z); p.setXYZ(i * 4 + 1, x + w, y, z); p.setXYZ(i * 4 + 2, x, y, z - w); p.setXYZ(i * 4 + 3, x, y, z + w);
    }
    p.needsUpdate = true;
  }

  blowDust(h, dt) {
    const p = this.dustPts.geometry.attributes.position, g = groundHeight(h.x, h.z, h.y + 0.5), agl = h.y - g;
    const high = 16 * downwash(h.craft), wide = Math.max(1, downwash(h.craft)), strength = agl < high && g > WATER ? h.lever * (1 - agl / high) : 0;
    this.dust.forEach((d, i) => {
      d.life -= dt;
      if (d.life <= 0 && strength > 0.12 && Math.random() < strength * 0.25) {
        const a = Math.random() * 6.283, v = (7 + Math.random() * 7) * wide;
        Object.assign(d, { life: 0.9 + Math.random() * 0.5, x: h.x + Math.cos(a) * 4 * wide, z: h.z + Math.sin(a) * 4 * wide, vx: Math.cos(a) * v, vz: Math.sin(a) * v, up: Math.random() * 1.6 });
      }
      if (d.life > 0) { d.x += d.vx * dt; d.z += d.vz * dt; d.up += dt * 1.4; p.setXYZ(i, d.x, groundHeight(d.x, d.z) + d.up, d.z); } else p.setY(i, -999);
    });
    p.needsUpdate = true;
  }

  // Night falls and lifts over a few seconds. Infrared turns the picture gray and lifts the shadows.
  daylight(game, dt) {
    const want = darkness(game); this.ir = !!game.ir;
    if (this.last !== game) { this.last = game; this.dark = want; } else this.dark += Math.sign(want - this.dark) * Math.min(Math.abs(want - this.dark), dt * 0.3);
    this.tint ??= new THREE.Color();
    const tone = this.tones, k = this.dark, mix = (c, day, night) => c.set(day).lerp(this.tint.set(night), k);
    this.hemi.intensity = this.ir ? 1.7 : 1.7 - 1.35 * k; mix(this.hemi.color, tone.above, 0x6f8fd0); mix(this.hemi.groundColor, tone.below, 0x1c2740);
    this.sun.intensity = 3 - 2.55 * k; mix(this.sun.color, tone.sun, 0x9fbcf0);
    const u = this.dome.material.uniforms; mix(u.a.value, tone.haze, 0x1b2a44); mix(u.b.value, tone.zenith, 0x070c18); u.glow.value = 1 - 0.93 * k;
    mix(this.s.fog.color, tone.haze, 0x142036);
    // In a whiteout only what is close shows. The helicopter itself stays visible from behind.
    const cloud = game.snow.cloud ** 0.7, inside = this.mode === 'cockpit', veil = c => c.lerp(this.tint.set(0xeef3f7), cloud);
    this.s.fog.near = tone.near + ((inside ? 1 : 11) - tone.near) * cloud ** 0.25; this.s.fog.far = tone.far + ((inside ? 30 : 50) - tone.far) * cloud ** 0.25;
    if (cloud > 0.01) { veil(this.s.fog.color); veil(u.a.value); veil(u.b.value); u.glow.value *= 1 - cloud; }
    // A downpour is a gray curtain: less light, and only the near trees show.
    const wet = Math.min(1, game.rain.here * T.rainThick), curtain = Math.min(1.5, game.rain.here * T.rainThick);
    if (wet > 0.01) { for (const c of [this.s.fog.color, u.a.value, u.b.value]) c.lerp(this.tint.set(0x82929a), wet * 0.9); u.glow.value *= 1 - wet; this.sun.intensity *= 1 - 0.75 * wet; this.hemi.intensity *= 1 - 0.25 * wet; this.s.fog.near += (20 - this.s.fog.near) * wet ** 0.5; this.s.fog.far += (260 / Math.max(1, curtain) - this.s.fog.far) * wet ** 0.5; }
    if (this.ir) { for (const c of [this.s.fog.color, u.a.value, u.b.value]) c.setScalar(c.r * 0.3 + c.g * 0.59 + c.b * 0.11); u.glow.value = 0; }
    const f = this.ir ? 'grayscale(1) contrast(1.05) brightness(1.15)' : ''; if (this.filter !== f) { this.filter = f; this.r.domElement.style.filter = f; }
  }

  /** The point on the ground in the middle of the view, where the searchlight goes. In VR its own handle points it. */
  sight(h) {
    const { p, d } = this.vr?.ray(h) ?? { p: this.cam.position, d: this.cam.getWorldDirection(new THREE.Vector3()) }, from = Math.hypot(h.x - p.x, h.y - p.y, h.z - p.z);
    const hits = t => p.y + d.y * t < Math.max(WATER, groundHeight(p.x + d.x * t, p.z + d.z * t));
    let t = from;
    for (; t < from + 420; t += 3) if (hits(t)) break;
    if (t > from) for (let k = 1.5; k > 0.1; k /= 2) t += hits(t) ? -k : k; // on the surface, not up to 3 m behind it
    return { x: p.x + d.x * t, y: p.y + d.y * t, z: p.z + d.z * t, from: { x: p.x, y: p.y, z: p.z }, screen: !!this.vr?.byHand(h) };
  }

  /** Mouse drag, in pixels. */
  drag(x, y) { this.turnCamera({ x: -x / 300, y: y / 190 }, 1, 1); }

  /** look: { x, y } in -1..1, right and up positive. */
  turnCamera(look, speed, dt) {
    if (this.walking) {
      this.foot.yaw -= look.x * speed * dt; this.foot.pitch = Math.min(0.6, Math.max(-1.2, this.foot.pitch + look.y * speed * 0.62 * dt));
      return;
    }
    if (this.mode === 'cockpit') {
      this.head.yaw = Math.min(2.5, Math.max(-2.5, this.head.yaw - look.x * speed * dt));
      this.head.pitch = Math.min(0.7, Math.max(-1.3, this.head.pitch + look.y * speed * 0.62 * dt));
      return;
    }
    const o = this.orbit;
    o.yaw -= look.x * speed * dt;
    o.pitch = Math.min(0.95, Math.max(-0.5, o.pitch - look.y * speed * 0.62 * dt));
  }
  // Puts the camera straight behind the helicopter, only when asked.
  recentre(yaw) { this.camYaw = yaw; this.orbit = { yaw: 0, pitch: 0 }; this.head = { yaw: 0, pitch: 0 }; }

  /** Behind the pilot's shoulder, or through their eyes. Only the player turns it, except for the first look at the load. */
  walkCamera(game) {
    const w = game.walk, f = this.foot;
    if (this.walking !== w) { this.walking = w; f.yaw = w.look; f.pitch = -0.25; }
    // Sitting down turns the view once, out over the land.
    if (this.seated !== w.sit) { this.seated = w.sit; if (w.sit) { f.yaw = w.face; f.pitch = -0.08; } }
    const flat = Math.cos(f.pitch), d = { x: -Math.sin(f.yaw) * flat, y: Math.sin(f.pitch), z: -Math.cos(f.yaw) * flat }, eye = { x: w.x, y: w.y + (f.inside ? 1.65 : 1.9) - (w.sit ? 0.3 : 0), z: w.z };
    this.heli.cabin.visible = false; for (const m of this.heli.shell) m.visible = true;
    const fov = innerWidth < innerHeight ? 74 : 60; if (this.cam.fov !== fov || this.cam.near !== 0.5) { this.cam.fov = fov; this.cam.near = 0.5; this.cam.updateProjectionMatrix(); }
    this.cam.up.set(0, 1, 0); this.eye = null;
    if (f.inside) this.cam.position.set(eye.x, eye.y, eye.z);
    else {
      const back = new THREE.Vector3(eye.x - d.x * 5.5, eye.y - d.y * 5.5, eye.z - d.z * 5.5); back.lerp(new THREE.Vector3(eye.x, eye.y, eye.z), 1 - Math.max(0.2, clearTo(eye, back) * 0.95));
      back.y = Math.max(back.y, groundHeight(back.x, back.z, back.y + 1) + 0.6); this.cam.position.copy(back);
    }
    this.cam.lookAt(this.cam.position.x + d.x, this.cam.position.y + d.y, this.cam.position.z + d.z);
    this.cam.updateMatrixWorld();
  }

  moveCamera(game, h, dt) {
    if (game.walk) return this.walkCamera(game);
    this.walking = null;
    const k = 1 - Math.exp(-3.2 * dt), v = new THREE.Vector3();
    let turn = h.yaw - this.camYaw; turn = Math.atan2(Math.sin(turn), Math.cos(turn));
    if (this.follows) this.camYaw += turn * k;
    const s = Math.sin(this.camYaw + this.orbit.yaw), c = Math.cos(this.camYaw + this.orbit.yaw);
    const inside = this.mode === 'cockpit' && !game.crashed;
    this.heli.cabin.visible = inside; for (const m of this.heli.shell) m.visible = !inside;
    const fov = innerWidth < innerHeight ? (inside ? 84 : 74) : inside ? 70 : 58;
    const near = inside ? 0.2 : 0.5; if (this.cam.fov !== fov || this.cam.near !== near) { this.cam.fov = fov; this.cam.near = near; this.cam.updateProjectionMatrix(); }
    if (inside) {
      // The pilot's right-hand seat. The view rides with the helicopter; only the head turns freely.
      const { g, cabin } = this.heli; cabin.rotation.copy(g.rotation); this.cam.position.set(...CABINS[h.craft].eye).applyEuler(g.rotation).add(g.position); cabin.position.copy(this.cam.position);
      this.cam.quaternion.setFromEuler(this.level ? new THREE.Euler(0, h.yaw, 0) : g.rotation).multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(this.head.pitch - 0.12, this.head.yaw, 0, 'YXZ')));
      if (h.shake > 0.05) this.cam.position.y += Math.sin(game.time * 43) * 0.05 * h.shake;
      this.eye = null;
    } else if (this.mode === 'down') {
      // Looks past the load at the ground, with the nose at the top of the screen.
      this.cam.up.set(-Math.sin(h.yaw), 0, -Math.cos(h.yaw));
      this.cam.position.set(h.x, h.y - 0.6, h.z);
      this.cam.lookAt(h.x, h.y - 50, h.z);
      this.heli.g.visible = false; this.eye = null;
    } else {
      this.cam.up.set(0, 1, 0);
      // Backing off with height tilts the view, so a hand-held camera keeps one distance.
      const out = this.follows ? Math.min(1, Math.max(0, h.y - floorAt(game, h.x, h.z, h.y)) / 14) : 0.7, size = 0.6 + 0.4 * AIRCRAFT[h.craft].look.scale, r = Math.hypot(19 + 9 * out, 7 + 6 * out) * size;
      const rise = Math.atan2(7 + 6 * out, 19 + 9 * out) + this.orbit.pitch, back = r * Math.cos(rise), up = r * Math.sin(rise);
      v.set(h.x + s * back, h.y + up, h.z + c * back);
      // Between buildings and under wide crowns the camera comes closer instead of looking through a wall.
      const from = { x: h.x, y: h.y + 2, z: h.z }, free = clearTo(from, v, [...game.movers, ...crownsNear(h.x, h.z)]), room = Math.max(0.3, free * 0.92 + (free >= 1 ? 0.08 : 0));
      this.close = room < (this.close ?? 1) ? room : Math.min(room, this.close + dt * 0.5);
      if (this.close < 1) v.lerp(from, 1 - this.close);
      v.y = Math.max(v.y, floorAt(game, v.x, v.z, v.y) + 3);
      if (!this.eye || this.eye.distanceTo(v) > 120) this.eye = v.clone();
      this.eye.x = v.x; this.eye.z = v.z; this.eye.y += (v.y - this.eye.y) * (this.follows ? 1 - Math.exp(-6 * dt) : 1);
      this.cam.position.copy(this.eye);
      if (h.shake > 0.05) this.cam.position.y += Math.sin(game.time * 43) * 0.22 * h.shake;
      // Jobs that aim a light or a camera keep the usual view: its middle passes under the helicopter.
      // The player's own light tips the view over gently when it is switched on.
      const own = aimsLight(game) ? 1 : 0;
      this.tip += Math.max(-dt * 1.5, Math.min(dt * 1.5, own - this.tip));
      const k = smooth(0, 1, this.tip), mix = (a, b) => a + (b - a) * k, sr = Math.sin(rise);
      const drop = 10 - 5 * smooth(0, 0.45, -this.orbit.pitch); // looking up, it can light a wall nearly level
      this.cam.lookAt(mix(h.x - s * 5, h.x + s * 10 * sr), h.y + 1.5 - mix(9.5 * out, drop * Math.cos(rise)), mix(h.z - c * 5, h.z + c * 10 * sr));
    }
    this.cam.updateMatrixWorld();
  }
}
