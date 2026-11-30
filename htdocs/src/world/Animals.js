import * as THREE from "three";
import { mulberry32 } from "../utils/noise.js";

/* =========================================================
   Wildlife of Nepal (procedural, low-poly, animated):
   one-horned rhinoceros, yak, red panda, zebu cow,
   Himalayan monal (danphe) — and, at the summit, the yeti.
   ========================================================= */

const M = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.85, metalness: 0, ...o });
const part = (geo, mat, x, y, z, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1) => {
  const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.set(rx, ry, rz); m.scale.set(sx, sy, sz); m.castShadow = true; return m;
};
const leg = (mat, r, len, x, y, z, hoof) => {
  const pivot = new THREE.Group(); pivot.position.set(x, y, z);
  pivot.add(part(new THREE.CylinderGeometry(r, r * 0.8, len, 8), mat, 0, -len / 2, 0));
  if (hoof) pivot.add(part(new THREE.CylinderGeometry(r * 0.85, r, 0.12, 8), hoof, 0, -len + 0.04, 0));
  return pivot;
};

function rhino() {
  const g = new THREE.Group(), skin = M(0x6e6a66, { roughness: 0.95 }), dark = M(0x4a4744), horn = M(0x3a332b, { roughness: 0.6 });
  const body = new THREE.Group(); body.position.y = 1.25; g.add(body);
  body.add(part(new THREE.SphereGeometry(1, 20, 14), skin, 0, 0, 0, 0, 0, 0, 0.95, 0.85, 1.75));
  // armour-plate folds (the "riveted" look of the Indian rhino)
  for (const z of [-0.7, 0.6]) { const k = Math.sqrt(1 - (z / 1.75) ** 2); body.add(part(new THREE.TorusGeometry(1, 0.045, 6, 28, Math.PI), dark, 0, 0, z, 0, 0, 0, 0.96 * k, 0.86 * k, 1)); }
  body.add(part(new THREE.SphereGeometry(0.62, 16, 12), skin, 0, 0.25, -1.55, 0, 0, 0, 0.9, 0.85, 1.1));         // shoulder hump/neck
  const head = new THREE.Group(); head.position.set(0, 0.05, -2.05); body.add(head);
  head.add(part(new THREE.SphereGeometry(0.5, 16, 12), skin, 0, -0.1, -0.35, 0.35, 0, 0, 0.8, 0.75, 1.5));
  head.add(part(new THREE.ConeGeometry(0.14, 0.55, 10), horn, 0, 0.28, -0.95, -0.35, 0, 0));                     // the single horn
  for (const s of [-1, 1]) { head.add(part(new THREE.ConeGeometry(0.1, 0.28, 8), skin, s * 0.28, 0.42, -0.05, 0, 0, s * -0.3)); head.add(part(new THREE.SphereGeometry(0.05, 8, 6), M(0x111111), s * 0.3, 0.05, -0.55)); }
  body.add(part(new THREE.ConeGeometry(0.06, 0.6, 6), dark, 0, 0.1, 1.75, -2.4, 0, 0));
  const legs = [[-0.5, -1.0], [0.5, -1.0], [-0.5, 0.95], [0.5, 0.95]].map(([x, z]) => leg(skin, 0.22, 1.1, x, 0.95, z, dark));
  legs.forEach(l => g.add(l));
  return { group: g, legs, head, body, speed: 0.9, stride: 0.35, bob: 0.03 };
}

function yak() {
  const g = new THREE.Group(), fur = M(0x2a211b, { roughness: 1 }), white = M(0xe9e4dc, { roughness: 1 }), horn = M(0xe0d6c0, { roughness: 0.5 });
  const body = new THREE.Group(); body.position.y = 1.15; g.add(body);
  body.add(part(new THREE.SphereGeometry(0.85, 18, 12), fur, 0, 0, 0, 0, 0, 0, 0.9, 0.95, 1.6));
  body.add(part(new THREE.SphereGeometry(0.6, 14, 10), fur, 0, 0.4, -0.8, 0, 0, 0, 0.9, 0.8, 0.9));               // hump
  body.add(part(new THREE.CylinderGeometry(0.95, 0.75, 0.7, 16, 1, true), fur, 0, -0.62, 0, 0, 0, 0, 0.92, 1, 1.55)); // long shaggy skirt
  const head = new THREE.Group(); head.position.set(0, 0.05, -1.45); body.add(head);
  head.add(part(new THREE.SphereGeometry(0.38, 14, 10), fur, 0, -0.15, -0.2, 0.4, 0, 0, 0.85, 0.85, 1.3));
  head.add(part(new THREE.SphereGeometry(0.2, 10, 8), white, 0, -0.18, -0.6, 0, 0, 0, 1, 0.8, 1));              // pale muzzle
  for (const s of [-1, 1]) head.add(part(new THREE.TorusGeometry(0.22, 0.04, 6, 12, Math.PI * 0.8), horn, s * 0.3, 0.12, -0.15, 0, Math.PI / 2, s > 0 ? 0.3 : Math.PI - 0.3));
  body.add(part(new THREE.ConeGeometry(0.12, 0.8, 6), fur, 0, -0.1, 1.35, -2.6, 0, 0));
  const legs = [[-0.42, -0.85], [0.42, -0.85], [-0.42, 0.8], [0.42, 0.8]].map(([x, z]) => leg(fur, 0.13, 1.0, x, 0.85, z, M(0x111111)));
  legs.forEach(l => g.add(l));
  return { group: g, legs, head, body, speed: 0.7, stride: 0.3, bob: 0.03 };
}

function cow() {
  const g = new THREE.Group(), hide = M(0xe8e2d6), patch = M(0x8a6a4a), dark = M(0x2b2420);
  const body = new THREE.Group(); body.position.y = 1.0; g.add(body);
  body.add(part(new THREE.SphereGeometry(0.6, 16, 12), hide, 0, 0, 0, 0, 0, 0, 0.8, 0.85, 1.65));
  body.add(part(new THREE.SphereGeometry(0.26, 12, 10), hide, 0, 0.45, -0.55, 0, 0, 0, 1, 1, 1.1));               // zebu hump
  body.add(part(new THREE.SphereGeometry(0.3, 12, 10), patch, 0.22, 0.12, 0.35, 0, 0, 0, 0.6, 0.7, 0.9));
  const head = new THREE.Group(); head.position.set(0, 0.2, -1.0); body.add(head);
  head.add(part(new THREE.SphereGeometry(0.22, 12, 10), hide, 0, 0, -0.15, 0.5, 0, 0, 0.85, 0.85, 1.6));
  for (const s of [-1, 1]) { head.add(part(new THREE.ConeGeometry(0.04, 0.28, 6), M(0x3a332b), s * 0.14, 0.22, 0, 0, 0, s * -0.5)); head.add(part(new THREE.ConeGeometry(0.06, 0.2, 6), hide, s * 0.24, 0.05, 0.02, 0, 0, s * -1.4)); }
  body.add(part(new THREE.ConeGeometry(0.04, 0.7, 6), hide, 0, -0.1, 1.05, -2.8, 0, 0));
  const legs = [[-0.28, -0.6], [0.28, -0.6], [-0.28, 0.6], [0.28, 0.6]].map(([x, z]) => leg(hide, 0.09, 0.95, x, 0.85, z, dark));
  legs.forEach(l => g.add(l));
  return { group: g, legs, head, body, speed: 0.6, stride: 0.3, bob: 0.02 };
}

function redPanda() {
  const g = new THREE.Group(), fur = M(0xb5502a, { roughness: 0.9 }), dark = M(0x2a1a14), white = M(0xf3eee6);
  const body = new THREE.Group(); body.position.y = 0.32; g.add(body);
  body.add(part(new THREE.SphereGeometry(0.22, 14, 10), fur, 0, 0, 0, 0, 0, 0, 0.9, 0.85, 1.5));
  const head = new THREE.Group(); head.position.set(0, 0.12, -0.36); body.add(head);
  head.add(part(new THREE.SphereGeometry(0.15, 14, 10), fur));
  head.add(part(new THREE.SphereGeometry(0.08, 10, 8), white, 0, -0.03, -0.12, 0, 0, 0, 1.2, 0.8, 1));
  for (const s of [-1, 1]) { head.add(part(new THREE.ConeGeometry(0.06, 0.1, 6), white, s * 0.1, 0.14, 0)); head.add(part(new THREE.SphereGeometry(0.02, 6, 6), dark, s * 0.06, 0.03, -0.13)); }
  // ringed tail
  const tail = new THREE.Group(); tail.position.set(0, 0.04, 0.3); body.add(tail);
  for (let k = 0; k < 6; k++) tail.add(part(new THREE.SphereGeometry(0.09 - k * 0.006, 10, 8), k % 2 ? dark : fur, 0, -k * 0.02, k * 0.1));
  const legs = [[-0.1, -0.18], [0.1, -0.18], [-0.1, 0.18], [0.1, 0.18]].map(([x, z]) => leg(dark, 0.04, 0.24, x, 0.22, z));
  legs.forEach(l => g.add(l));
  return { group: g, legs, head, body, tail, speed: 0.5, stride: 0.5, bob: 0.015 };
}

function monal() {
  const g = new THREE.Group(), iri = new THREE.MeshStandardMaterial({ color: 0x1f6a6a, metalness: 0.6, roughness: 0.3, emissive: 0x0b2a3a, emissiveIntensity: 0.3 }), cop = M(0xc0602a, { metalness: 0.4, roughness: 0.4 }), blue = M(0x2a3fae, { metalness: 0.5, roughness: 0.35 });
  const body = new THREE.Group(); body.position.y = 0.35; g.add(body);
  body.add(part(new THREE.SphereGeometry(0.2, 14, 10), blue, 0, 0, 0, 0, 0, 0, 0.9, 0.9, 1.3));
  const head = new THREE.Group(); head.position.set(0, 0.2, -0.2); body.add(head);
  head.add(part(new THREE.SphereGeometry(0.1, 12, 8), iri));
  head.add(part(new THREE.ConeGeometry(0.015, 0.14, 5), iri, 0, 0.14, 0.02, 0.3, 0, 0)); // crest
  body.add(part(new THREE.ConeGeometry(0.16, 0.35, 8), cop, 0, 0.02, 0.32, -1.9, 0, 0));    // copper tail fan
  const legs = [[-0.06, 0], [0.06, 0]].map(([x, z]) => leg(M(0x555555), 0.015, 0.2, x, 0.2, z));
  legs.forEach(l => g.add(l));
  return { group: g, legs, head, body, speed: 0.35, stride: 0.6, bob: 0.02 };
}

function yeti() {
  const g = new THREE.Group(), fur = M(0xeef2f6, { roughness: 1 }), shade = M(0xc9d3de, { roughness: 1 }), face = M(0x4b5468, { roughness: 0.75 }), dark = M(0x10141c, { emissive: 0x6fa8ff, emissiveIntensity: 0.5 });
  const r = mulberry32(3);
  // shaggy coat: overlapping downward-pointing locks over a base shape
  const shag = (parent, rx, ry, rz, y0, y1, n) => { for (let k = 0; k < n; k++) { const a = r() * Math.PI * 2, t = r(), y = y0 + (y1 - y0) * t, f = Math.sqrt(Math.max(0.15, 1 - (2 * t - 1) ** 2)); parent.add(part(new THREE.ConeGeometry(0.11 + r() * 0.06, 0.5 + r() * 0.3, 5), r() < 0.6 ? fur : shade, Math.cos(a) * rx * f, y, Math.sin(a) * rz * f, Math.PI + Math.sin(a) * 0.35, 0, -Math.cos(a) * 0.35)); } };
  const body = new THREE.Group(); body.position.y = 1.75; body.rotation.x = 0.22; g.add(body); // hunched forward
  body.add(part(new THREE.SphereGeometry(0.8, 20, 16), fur, 0, 0.35, 0, 0, 0, 0, 1, 1.45, 0.82));
  shag(body, 0.78, 0, 0.64, -0.7, 1.3, 70);
  const head = new THREE.Group(); head.position.set(0, 1.55, -0.28); body.add(head);
  head.add(part(new THREE.SphereGeometry(0.4, 18, 14), fur, 0, 0.05, 0, 0, 0, 0, 1, 1.25, 1));
  head.add(part(new THREE.ConeGeometry(0.3, 0.4, 10), fur, 0, 0.5, 0.05));                       // sagittal crest
  head.add(part(new THREE.SphereGeometry(0.27, 16, 12), face, 0, -0.05, -0.22, 0, 0, 0, 1, 1.05, 0.65));
  head.add(part(new THREE.BoxGeometry(0.46, 0.08, 0.12), shade, 0, 0.12, -0.36, 0.25, 0, 0));    // heavy brow
  for (const sd of [-1, 1]) head.add(part(new THREE.SphereGeometry(0.045, 8, 6), dark, sd * 0.1, 0.04, -0.4));
  head.add(part(new THREE.BoxGeometry(0.14, 0.03, 0.02), M(0x2a2f3a), 0, -0.17, -0.4));
  shag(head, 0.36, 0, 0.32, -0.3, 0.35, 16);
  const arms = [-1, 1].map(sd => { const p = new THREE.Group(); p.position.set(sd * 0.82, 1.05, -0.05); p.rotation.z = sd * 0.12;
    p.add(part(new THREE.CapsuleGeometry(0.2, 1.45, 4, 10), fur, 0, -0.85, 0)); shag(p, 0.22, 0, 0.22, -1.5, -0.1, 14);
    p.add(part(new THREE.BoxGeometry(0.28, 0.34, 0.16), face, 0, -1.75, -0.04)); body.add(p); return p; });
  const legs = [-0.38, 0.38].map(x => { const p = new THREE.Group(); p.position.set(x, 1.05, 0); p.add(part(new THREE.CapsuleGeometry(0.27, 0.62, 4, 10), fur, 0, -0.5, 0)); shag(p, 0.28, 0, 0.28, -0.75, 0, 10); p.add(part(new THREE.BoxGeometry(0.38, 0.14, 0.62), face, 0, -1.0, -0.12)); g.add(p); return p; });
  g.scale.setScalar(1.25);
  return { group: g, legs, arms, head, body, speed: 0.75, stride: 0.45, bob: 0.06, biped: true };
}

export const MAKERS = { rhino, yak, cow, redPanda, monal, yeti };

class Animal {
  constructor(kind, home, radius, terrain, rnd) {
    Object.assign(this, MAKERS[kind]());
    this.kind = kind; this.home = home.clone(); this.radius = radius; this.terrain = terrain; this.rnd = rnd;
    this.pos = home.clone(); this.heading = rnd() * Math.PI * 2; this.target = null; this.idle = rnd() * 5; this.phase = rnd() * 10;
    this.group.position.copy(this.pos);
  }
  pickTarget() {
    const a = this.rnd() * Math.PI * 2, d = this.rnd() * this.radius;
    this.target = new THREE.Vector3(this.home.x + Math.cos(a) * d, 0, this.home.z + Math.sin(a) * d);
  }
  update(dt, t) {
    let moving = false;
    if (this.idle > 0) { this.idle -= dt; if (this.idle <= 0) this.pickTarget(); }
    else if (this.target) {
      const dx = this.target.x - this.pos.x, dz = this.target.z - this.pos.z, d = Math.hypot(dx, dz);
      if (d < 0.6) { this.target = null; this.idle = 3 + this.rnd() * 8; }
      else {
        const want = Math.atan2(-dx, -dz); // model faces -z
        let diff = ((want - this.heading + Math.PI) % (Math.PI * 2)) - Math.PI; if (diff < -Math.PI) diff += Math.PI * 2;
        this.heading += diff * Math.min(1, dt * 1.5);
        const step = this.speed * dt * (Math.abs(diff) < 0.8 ? 1 : 0.3);
        this.pos.x -= Math.sin(this.heading) * step; this.pos.z -= Math.cos(this.heading) * step; moving = true;
      }
    }
    this.pos.y = this.terrain.height(this.pos.x, this.pos.z);
    this.group.position.copy(this.pos); this.group.rotation.y = this.heading;
    this.phase += dt * (moving ? this.speed * 6 / Math.max(0.3, this.stride * 2) : 0);
    const sw = moving ? Math.sin(this.phase) * this.stride : 0;
    if (this.biped) { this.legs[0].rotation.x = sw; this.legs[1].rotation.x = -sw; this.arms[0].rotation.x = -sw * 0.8; this.arms[1].rotation.x = sw * 0.8; }
    else this.legs.forEach((l, i) => (l.rotation.x = (i === 0 || i === 3 ? sw : -sw)));
    this.body.position.y = (this.body.userData.y ??= this.body.position.y) + (moving ? Math.abs(Math.sin(this.phase)) * this.bob : Math.sin(t * 1.5 + this.phase) * 0.008);
    // grazing: head dips while idle
    if (this.head && !this.biped) this.head.rotation.x = moving ? 0 : Math.max(0, Math.sin(t * 0.4 + this.phase)) * 0.5;
    if (this.tail) this.tail.rotation.y = Math.sin(t * 2 + this.phase) * 0.3;
  }
}

export class Animals {
  constructor(env) {
    this.env = env; this.list = []; this.group = new THREE.Group(); this.group.name = "animals"; env.group.add(this.group);
    const { road, terrain } = env, rnd = mulberry32(2024);
    const near = (s, lat) => { const i = Math.max(0, Math.min(road.n - 1, Math.round(s))), i3 = i * 3; return new THREE.Vector3(road.pos[i3] + road.right[i3] * lat, 0, road.pos[i3 + 2] + road.right[i3 + 2] * lat); };
    const D = Object.fromEntries(env.destinations.map(d => [d.id, d]));
    const add = (kind, home, radius) => { const a = new Animal(kind, home, radius, terrain, rnd); this.list.push(a); this.group.add(a.group); return a; };
    // Terai-style meadow in the foothills: a rhino and her calf
    const r1 = add("rhino", near(D.origin.s + 260, 34), 18); const calf = add("rhino", near(D.origin.s + 268, 40), 12); calf.group.scale.setScalar(0.6); calf.speed = 0.7;
    add("rhino", near(D.origin.s + 520, -42), 22);
    // sacred cows wandering through the village
    add("cow", near(D.roots.s - 40, -6.5), 6); add("cow", near(D.roots.s + 30, 9), 10); const lying = add("cow", near(D.roots.s + 70, -12), 4); lying.idle = 1e9; lying.body.position.y = 0.55; lying.legs.forEach(l => (l.visible = false));
    // red pandas in the forest near the workshop
    add("redPanda", near(D.workshop.s - 90, -9), 8); add("redPanda", near(D.workshop.s + 60, 10), 6);
    // monal pheasants by the rocks
    add("monal", near(D.workshop.s + 220, -8), 5); add("monal", near(D.ascent.s - 320, 9), 5);
    // yaks grazing on the high pass
    for (const [o, lat] of [[-120, 16], [-100, 22], [160, -18], [300, 20], [520, -16]]) add("yak", near(D.ascent.s + o, lat), 14);
    // the yeti — hidden until the summit
    const b = env.boudha;
    this.yeti = add("yeti", b ? b.center.clone().add(new THREE.Vector3(48, 0, 30)) : near(road.n - 20, 30), 4);
    this.yeti.group.visible = false; this.yeti.idle = 1e9; this.yetiState = "hidden";
    this.tmp = new THREE.Vector3();
  }

  /** The yeti moment: appears on the plateau edge, crosses, looks at you, and walks off into the clouds. */
  yetiMoment(cameraPos) {
    const y = this.yeti, c = this.env.boudha?.center; if (!y || !c) return;
    // walk along the rim of the summit plateau on the side facing the camera, in full view
    const toCam = this.tmp.subVectors(cameraPos, c).setY(0).normalize();
    const side = new THREE.Vector3(-toCam.z, 0, toCam.x);
    const start = c.clone().addScaledVector(toCam, 36).addScaledVector(side, -30);
    y.pos.copy(start); y.home.copy(start); y.group.scale.setScalar(2.1);
    y.target = c.clone().addScaledVector(toCam, 36).addScaledVector(side, 8);
    y.idle = 0; y.speed = 2.2; y.heading = Math.atan2(-(y.target.x - start.x), -(y.target.z - start.z));
    y.group.visible = true; this.yetiState = "crossing"; this.yetiT = 0;
    return true;
  }

  update(dt, t, camPos) {
    for (const a of this.list) {
      const d = Math.hypot(camPos.x - a.pos.x, camPos.z - a.pos.z);
      const vis = a === this.yeti ? a.group.visible : d < 450;
      if (a !== this.yeti) a.group.visible = vis;
      if (vis && d < 600) a.update(dt, t);
    }
    // yeti choreography
    const y = this.yeti; if (!y || this.yetiState === "hidden") return;
    this.yetiT += dt;
    if (this.yetiState === "crossing" && !y.target) { this.yetiState = "looking"; this.yetiT = 0; y.idle = 1e9; }
    if (this.yetiState === "looking") {
      const want = Math.atan2(-(camPos.x - y.pos.x), -(camPos.z - y.pos.z));
      y.heading += (want - y.heading) * Math.min(1, dt * 2);
      y.arms[1].rotation.z = -Math.abs(Math.sin(this.yetiT * 4)) * 1.6 - 0.4; // a wave
      if (this.yetiT > 4.5) { this.yetiState = "leaving"; y.arms[1].rotation.z = 0; const away = this.tmp.subVectors(y.pos, camPos).setY(0).normalize(); y.target = y.pos.clone().addScaledVector(away, 30); y.idle = 0; }
    }
    if (this.yetiState === "leaving" && !y.target) { y.group.visible = false; this.yetiState = "hidden"; }
  }
}
