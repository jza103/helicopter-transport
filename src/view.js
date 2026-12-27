import * as THREE from '../vendor/three.min.js';
import { TUNE as T } from './tuning.js';
import { CELLS, SIZE, WATER, BASE, RIDGE, gridHeight, gridPos, groundHeight, groundSlope, trees } from './terrain.js';

const C = { haze: 0xf3c9a5, zenith: 0x6fa3bd, sun: 0xffdcae, red: 0xd9412b, cream: 0xf7ecd8, dark: 0x2a2f36, wood: 0xd59a55 };
const mat = (color, more) => new THREE.MeshLambertMaterial({ color, flatShading: true, ...more });
const box = (w, h, d, m) => new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
const cyl = (a, b, h, m, n = 12) => new THREE.Mesh(new THREE.CylinderGeometry(a, b, h, n), m);
const put = (parent, o, x = 0, y = 0, z = 0) => { o.position.set(x, y, z); parent.add(o); return o; };
const cast = o => { o.traverse(m => { if (m.isMesh) m.castShadow = m.receiveShadow = true; }); return o; };

function terrain() {
  const pos = [], col = [], c = new THREE.Color();
  const grass = [0x8b8f45, 0xa39a4a, 0xb98c3f].map(v => new THREE.Color(v));
  const rock = new THREE.Color(0x8c7a70), snow = new THREE.Color(0xf6efe6), sand = new THREE.Color(0xcbb083);
  const tri = (...p) => {
    const y = (p[0][1] + p[1][1] + p[2][1]) / 3, x = (p[0][0] + p[1][0] + p[2][0]) / 3, z = (p[0][2] + p[1][2] + p[2][2]) / 3;
    const steep = Math.max(...p.map(a => a[1])) - Math.min(...p.map(a => a[1]));
    const n = Math.abs(Math.sin(x * 12.9 + z * 78.2) * 43758) % 1;
    c.copy(grass[0]).lerp(grass[y > 70 ? 2 : 1], Math.min(1, n * 0.6 + Math.max(0, y) / 160));
    if (y < 0) c.copy(sand);
    if (steep > 8.5 || y > 205) c.copy(rock).offsetHSL(0, 0, (n - 0.5) * 0.06);
    if (y > 235 + n * 25 && steep < 12) c.copy(snow);
    for (const v of p) { pos.push(...v); col.push(c.r, c.g, c.b); }
  };
  const v = (i, j) => [gridPos(i), gridHeight(i, j), gridPos(j)];
  for (let j = 0; j < CELLS; j++) for (let i = 0; i < CELLS; i++) {
    tri(v(i, j), v(i, j + 1), v(i + 1, j));
    tri(v(i + 1, j), v(i, j + 1), v(i + 1, j + 1));
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.computeVertexNormals();
  const m = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ vertexColors: true }));
  m.receiveShadow = true;
  return m;
}

function forest() {
  const group = new THREE.Group(), n = trees.length;
  const cone = new THREE.ConeGeometry(1, 1, 6); cone.translate(0, 0.5, 0);
  const a = new THREE.InstancedMesh(cone, mat(0xffffff), n), b = new THREE.InstancedMesh(cone, mat(0xffffff), n);
  const m = new THREE.Matrix4(), c = new THREE.Color(), shades = [0x3f5b45, 0x4c6a48, 0x35503f, 0xc27a30, 0xd39a3a];
  trees.forEach(([x, z, h, y], i) => {
    c.set(shades[(i * 7) % (i % 3 ? 3 : 5)]);
    m.makeScale(h * 0.27, h * 0.7, h * 0.27).setPosition(x, y, z); a.setMatrixAt(i, m); a.setColorAt(i, c);
    m.makeScale(h * 0.19, h * 0.62, h * 0.19).setPosition(x, y + h * 0.38, z); b.setMatrixAt(i, m); b.setColorAt(i, c.offsetHSL(0, 0, 0.03));
  });
  a.castShadow = b.castShadow = true;
  a.frustumCulled = b.frustumCulled = false;
  group.add(a, b);
  return group;
}

function helicopter() {
  const g = new THREE.Group(), red = mat(C.red), cream = mat(C.cream), dark = mat(C.dark), glass = mat(0x24404d, { emissive: 0x182c36 });
  const hull = new THREE.Mesh(new THREE.SphereGeometry(1, 12, 9), red); hull.scale.set(1.15, 1.15, 2.1); put(g, hull, 0, 1.6, -0.4);
  const nose = new THREE.Mesh(new THREE.SphereGeometry(1, 12, 9), glass); nose.scale.set(1.02, 0.95, 1.25); put(g, nose, 0, 1.75, -1.45);
  const band = new THREE.Mesh(new THREE.SphereGeometry(1, 12, 5, 0, Math.PI * 2, 1.35, 0.5), cream); band.scale.set(1.18, 1.18, 2.14); put(g, band, 0, 1.6, -0.4);
  put(g, box(1.1, 0.7, 2.2, dark), 0, 2.65, 0.1);
  const boom = cyl(0.16, 0.42, 5.4, red, 8); boom.rotation.x = Math.PI / 2; put(g, boom, 0, 1.95, 4);
  put(g, box(0.12, 1.7, 0.9, cream), 0, 2.6, 6.5).rotation.x = 0.35;
  put(g, box(2, 0.08, 0.5, cream), 0, 2, 5.4);
  for (const s of [-1, 1]) {
    const skid = cyl(0.06, 0.06, 3.8, dark, 6); skid.rotation.x = Math.PI / 2; put(g, skid, s * 1.15, 0.08, -0.3);
    for (const z of [-1.3, 0.8]) { const leg = cyl(0.05, 0.05, 1, dark, 6); leg.rotation.z = s * 0.45; put(g, leg, s * 0.95, 0.5, z); }
  }
  put(g, cyl(0.1, 0.1, 0.6, dark, 6), 0, 3, 0);
  const rotor = new THREE.Group(); put(g, rotor, 0, 3.3, 0);
  for (let i = 0; i < 3; i++) {
    const arm = new THREE.Group(); arm.rotation.y = i * Math.PI * 2 / 3;
    put(arm, box(0.26, 0.04, T.rotorRadius, dark), 0, 0, T.rotorRadius / 2);
    put(arm, box(0.27, 0.05, 0.5, cream), 0, 0, T.rotorRadius - 0.4);
    rotor.add(arm);
  }
  cast(g);
  const blur = new THREE.Mesh(new THREE.CircleGeometry(T.rotorRadius, 40), new THREE.MeshBasicMaterial({ color: C.dark, transparent: true, opacity: 0.13, side: THREE.DoubleSide, depthWrite: false }));
  blur.rotation.x = -Math.PI / 2; put(g, blur, 0, 3.32, 0);
  const tail = new THREE.Group(); put(g, tail, 0.25, 2.6, 6.6);
  tail.add(box(0.04, 1.7, 0.14, dark), box(0.04, 0.14, 1.7, dark));
  return { g, rotor, tail };
}

function cargoModel(kind) {
  const g = new THREE.Group();
  if (kind === 'lumber') {
    const wood = [mat(C.wood), mat(0xc4873f), mat(0xe2ae6b)];
    for (let y = 0; y < 3; y++) for (let x = 0; x < 4; x++) put(g, box(0.5, 0.34, 4, wood[(x + y * 2) % 3]), (x - 1.5) * 0.54, 0.2 + y * 0.37, 0);
    for (const z of [-1.2, 1.2]) put(g, box(2.24, 1.16, 0.12, mat(C.red)), 0, 0.57, z);
  } else {
    const blue = mat(0x2f7e94), lid = mat(C.cream);
    put(g, box(2.5, 0.15, 2.5, mat(C.wood)), 0, 0.08, 0);
    for (const x of [-0.6, 0.6]) for (const z of [-0.6, 0.6]) { put(g, cyl(0.55, 0.55, 1.05, blue), x, 0.68, z); put(g, cyl(0.56, 0.56, 0.12, lid), x, 0.75, z); }
  }
  return cast(g);
}

function decal(draw, size) {
  const cv = document.createElement('canvas'); cv.width = cv.height = 256;
  const c = cv.getContext('2d'); c.translate(128, 128); draw(c);
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace;
  const m = new THREE.Mesh(new THREE.CircleGeometry(size, 40), new THREE.MeshLambertMaterial({ map: tex, transparent: true, polygonOffset: true, polygonOffsetFactor: -2 }));
  m.rotation.x = -Math.PI / 2; m.receiveShadow = true;
  return m;
}
const padDecal = () => decal(c => {
  c.fillStyle = '#4a4d50'; c.beginPath(); c.arc(0, 0, 127, 0, 7); c.fill();
  c.strokeStyle = '#f7ecd8'; c.lineWidth = 8; c.beginPath(); c.arc(0, 0, 108, 0, 7); c.stroke();
  c.lineWidth = 17; c.beginPath(); c.moveTo(-34, -52); c.lineTo(-34, 52); c.moveTo(34, -52); c.lineTo(34, 52); c.moveTo(-34, 0); c.lineTo(34, 0); c.stroke();
}, 9);

export class View {
  constructor(canvas) {
    this.r = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.r.shadowMap.enabled = true;
    this.s = new THREE.Scene();
    this.s.fog = new THREE.Fog(C.haze, 260, 1500);
    this.cam = new THREE.PerspectiveCamera(60, 1, 0.5, 3000);
    this.s.add(new THREE.HemisphereLight(0xcfe3ee, 0x8a6a48, 1.7));
    this.sun = new THREE.DirectionalLight(C.sun, 3);
    this.sun.castShadow = true; this.sun.shadow.mapSize.set(1024, 1024); this.sun.shadow.bias = -0.002;
    Object.assign(this.sun.shadow.camera, { left: -50, right: 50, top: 50, bottom: -50, near: 10, far: 300 });
    this.s.add(this.sun, this.sun.target);
    this.sky(); this.s.add(terrain(), forest()); this.river(); this.base(); this.ridge();

    this.heli = helicopter(); this.s.add(this.heli.g);
    this.hook = new THREE.Group();
    put(this.hook, cyl(0.28, 0.28, 0.4, mat(C.red), 8), 0, 0.45, 0);
    const claw = new THREE.Mesh(new THREE.TorusGeometry(0.25, 0.07, 6, 12, 4.6), mat(C.dark)); put(this.hook, claw, 0, 0.1, 0);
    this.s.add(this.hook);
    this.rope = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial({ color: 0x23272c, side: THREE.DoubleSide }));
    this.rope.geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(17 * 4 * 3), 3));
    const idx = []; for (let i = 0; i < 16; i++) { const a = i * 4; idx.push(a, a + 4, a + 1, a + 1, a + 4, a + 5, a + 2, a + 6, a + 3, a + 3, a + 6, a + 7); }
    this.rope.geometry.setIndex(idx); this.rope.frustumCulled = false; this.s.add(this.rope);

    // Depth cue: a ring on the ground directly under the load.
    this.under = new THREE.Mesh(new THREE.RingGeometry(1.1, 1.45, 28), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.85, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4 }));
    this.under.rotation.x = -Math.PI / 2; this.s.add(this.under);
    this.zone = new THREE.Group();
    this.zoneRing = new THREE.Mesh(new THREE.RingGeometry(0.93, 1, 48), new THREE.MeshBasicMaterial({ color: C.red, side: THREE.DoubleSide, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4 }));
    this.zoneRing.rotation.x = -Math.PI / 2;
    this.beam = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 60, 32, 1, true), new THREE.MeshBasicMaterial({ color: C.red, transparent: true, opacity: 0.12, side: THREE.DoubleSide, depthWrite: false }));
    this.zone.add(this.zoneRing); put(this.zone, this.beam, 0, 30, 0); this.s.add(this.zone);

    this.dustN = 90; this.dust = Array.from({ length: this.dustN }, () => ({ life: 0 }));
    const dg = new THREE.BufferGeometry(); dg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(this.dustN * 3).fill(-999), 3));
    this.dustPts = new THREE.Points(dg, new THREE.PointsMaterial({ color: 0xe9cfa6, size: 0.7, transparent: true, opacity: 0.5, depthWrite: false }));
    this.dustPts.frustumCulled = false; this.s.add(this.dustPts);

    this.cargo = []; this.camYaw = 0; this.orbit = { yaw: 0, pitch: 0, idle: 0 }; this.mode = 'chase'; this.eye = null; this.shown = {};
    this.resize();
  }

  sky() {
    const m = new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, fog: false,
      uniforms: { a: { value: new THREE.Color(C.haze) }, b: { value: new THREE.Color(C.zenith) }, sun: { value: new THREE.Vector3(-0.62, 0.42, -0.66).normalize() } },
      vertexShader: 'varying vec3 d;void main(){d=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: 'varying vec3 d;uniform vec3 a,b,sun;void main(){vec3 n=normalize(d);vec3 c=mix(a,b,smoothstep(0.,.55,n.y));float s=max(0.,dot(n,sun));c+=vec3(1.,.75,.45)*(pow(s,350.)*.9+pow(s,9.)*.22);gl_FragColor=vec4(c,1.);\n#include <colorspace_fragment>\n}',
    });
    this.dome = new THREE.Mesh(new THREE.SphereGeometry(2200, 24, 14), m);
    this.dome.frustumCulled = false; this.s.add(this.dome);
  }

  river() {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(SIZE, SIZE), mat(0x3f8d98, { transparent: true, opacity: 0.88 }));
    m.rotation.x = -Math.PI / 2; m.position.y = WATER; this.s.add(m);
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
    put(g, cyl(0.12, 0.16, 9, dark, 6), 12, 4.5, -16);
    this.sock = new THREE.Group(); put(g, this.sock, 12, 8.8, -16);
    for (let i = 0; i < 4; i++) { const s = cyl(0.55 - i * 0.08, 0.63 - i * 0.08, 1, mat(i % 2 ? C.cream : C.red), 8); s.rotation.x = Math.PI / 2; put(this.sock, s, 0, 0, -0.6 - i); }
    this.s.add(cast(g));
  }

  ridge() {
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
    g.add(this.before, this.built, this.depot); this.s.add(cast(g));
  }

  resize() {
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

  update(game, dt) {
    const h = game.heli, t = game.time, { g, rotor, tail } = this.heli;
    g.visible = !game.crashed || Math.floor(t * 8) % 2 === 0;
    g.position.set(h.x, h.y, h.z); g.rotation.set(h.pitch, h.yaw, h.roll, 'YXZ');
    if (game.crashed) g.rotation.z += 0.9;
    rotor.rotation.y += dt * 34 * h.rpm; tail.rotation.x += dt * 50;

    // Cargo
    if (this.cargoOf !== game.cargo) {
      this.cargo.forEach(m => this.s.remove(m)); this.cargoOf = game.cargo;
      this.cargo = game.cargo.map(c => { const m = cargoModel(c.kind); this.s.add(m); return m; });
    }
    game.cargo.forEach((c, i) => {
      const m = this.cargo[i]; m.position.set(c.x, c.y, c.z);
      if (c === game.carry) { m.rotation.x = (h.z - c.z) * 0.06; m.rotation.z = -(h.x - c.x) * 0.06; } else { const s = groundSlope(c.x, c.z); m.rotation.x = c.onGround ? Math.atan(s.z) : 0; m.rotation.z = c.onGround ? -Math.atan(s.x) : 0; }
    });
    this.hook.position.set(game.hook.x, game.hook.y, game.hook.z);
    this.drawRope(h, game.hook);
    this.rope.visible = this.mode !== 'down'; // it would run straight into the lens

    const low = game.carry ?? game.hook, lg = Math.max(WATER, groundHeight(low.x, low.z));
    this.under.position.set(low.x, lg + 0.25, low.z);
    this.under.visible = !h.grounded && !game.crashed && low.y - lg > 0.8;
    this.under.scale.setScalar(1 + Math.min(2.2, (low.y - lg) / 40));
    this.under.material.color.set(game.hookable() ? 0x9dff8a : 0xffffff);

    const j = game.current;
    this.zone.visible = !!j;
    if (j) { this.zone.position.set(j.drop.x, groundHeight(j.drop.x, j.drop.z) + 0.3, j.drop.z); this.zoneRing.scale.setScalar(j.drop.r); this.beam.scale.set(j.drop.r, 1, j.drop.r); }
    this.before.visible = game.job < 1; this.built.visible = game.job >= 1; this.depot.visible = game.job >= 2;
    // New buildings rise out of the ground.
    this.grow ??= { built: this.built.visible ? 1 : 0, depot: this.depot.visible ? 1 : 0 };
    for (const k of ['built', 'depot']) { this.grow[k] = this[k].visible ? Math.min(1, this.grow[k] + dt * 0.6) : 0; this[k].scale.y = Math.max(0.01, this.grow[k]); }

    this.sock.rotation.y = Math.atan2(-game.wind.x, -game.wind.z);
    this.sock.rotation.x = -0.9 + Math.min(0.85, Math.hypot(game.wind.x, game.wind.z) * 0.2);
    this.blowDust(h, dt);
    this.moveCamera(game, h, dt);
    this.sun.target.position.set(h.x, lg, h.z);
    this.sun.position.copy(this.sun.target.position).add(new THREE.Vector3(-62, 95, -40));
    this.dome.position.copy(this.cam.position);
    this.r.render(this.s, this.cam);
  }

  drawRope(h, k) {
    const p = this.rope.geometry.attributes.position, d = Math.hypot(h.x - k.x, h.y - k.y, h.z - k.z);
    const slack = Math.max(0, T.lineLength - d) * 0.35, w = 0.045;
    for (let i = 0; i <= 16; i++) {
      const u = i / 16, sag = Math.sin(u * Math.PI) * slack;
      const x = h.x + (k.x - h.x) * u, z = h.z + (k.z - h.z) * u;
      const y = Math.max(groundHeight(x, z) + 0.06, h.y + 0.3 + (k.y + 0.6 - h.y - 0.3) * u - sag);
      p.setXYZ(i * 4, x - w, y, z); p.setXYZ(i * 4 + 1, x + w, y, z); p.setXYZ(i * 4 + 2, x, y, z - w); p.setXYZ(i * 4 + 3, x, y, z + w);
    }
    p.needsUpdate = true;
  }

  blowDust(h, dt) {
    const p = this.dustPts.geometry.attributes.position, g = groundHeight(h.x, h.z), agl = h.y - g;
    const strength = agl < 16 && g > WATER ? h.lever * (1 - agl / 16) : 0;
    this.dust.forEach((d, i) => {
      d.life -= dt;
      if (d.life <= 0 && strength > 0.12 && Math.random() < strength * 0.25) {
        const a = Math.random() * 6.283, v = 7 + Math.random() * 7;
        Object.assign(d, { life: 0.9 + Math.random() * 0.5, x: h.x + Math.cos(a) * 4, z: h.z + Math.sin(a) * 4, vx: Math.cos(a) * v, vz: Math.sin(a) * v, up: Math.random() * 1.6 });
      }
      if (d.life > 0) { d.x += d.vx * dt; d.z += d.vz * dt; d.up += dt * 1.4; p.setXYZ(i, d.x, groundHeight(d.x, d.z) + d.up, d.z); } else p.setY(i, -999);
    });
    p.needsUpdate = true;
  }

  /** look: { x, y } in -1..1, right and up positive. */
  turnCamera(look, returns, speed, dt) {
    const o = this.orbit;
    if (look.x || look.y) {
      o.idle = 0;
      o.yaw -= look.x * speed * dt;
      o.pitch = Math.min(0.95, Math.max(-0.5, o.pitch - look.y * speed * 0.62 * dt));
    } else if ((o.idle += dt) > 1.5 && returns) this.recentre(1 - Math.exp(-2.5 * dt));
  }
  recentre(k = 1) {
    const o = this.orbit;
    o.yaw = Math.atan2(Math.sin(o.yaw), Math.cos(o.yaw)) * (1 - k); o.pitch *= 1 - k;
  }

  moveCamera(game, h, dt) {
    const k = 1 - Math.exp(-3.2 * dt), v = new THREE.Vector3();
    let turn = h.yaw - this.camYaw; turn = Math.atan2(Math.sin(turn), Math.cos(turn));
    this.camYaw += turn * k;
    const s = Math.sin(this.camYaw + this.orbit.yaw), c = Math.cos(this.camYaw + this.orbit.yaw);
    if (this.mode === 'down') {
      // Looks past the load at the ground, with the nose at the top of the screen.
      this.cam.up.set(-Math.sin(h.yaw), 0, -Math.cos(h.yaw));
      this.cam.position.set(h.x, h.y - 0.6, h.z);
      this.cam.lookAt(h.x, h.y - 50, h.z);
      this.heli.g.visible = false; this.eye = null;
    } else {
      this.cam.up.set(0, 1, 0);
      const out = Math.min(1, (h.y - groundHeight(h.x, h.z)) / 14), r = Math.hypot(19 + 9 * out, 7 + 6 * out);
      const rise = Math.atan2(7 + 6 * out, 19 + 9 * out) + this.orbit.pitch, back = r * Math.cos(rise), up = r * Math.sin(rise);
      v.set(h.x + s * back, h.y + up, h.z + c * back);
      v.y = Math.max(v.y, groundHeight(v.x, v.z) + 3);
      if (!this.eye || this.eye.distanceTo(v) > 120) this.eye = v.clone();
      this.eye.x = v.x; this.eye.z = v.z; this.eye.y += (v.y - this.eye.y) * (1 - Math.exp(-6 * dt));
      this.cam.position.copy(this.eye);
      if (h.vrs > 0.1) this.cam.position.y += Math.sin(game.time * 43) * 0.22 * h.vrs;
      this.cam.lookAt(h.x - s * 5, h.y + 1.5 - 9.5 * out, h.z - c * 5);
    }
    this.cam.updateMatrixWorld();
  }
}
