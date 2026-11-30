import * as THREE from "three";
import { mulberry32 } from "../utils/noise.js";
import { Builder } from "./Builder.js";

/* =========================================================
   Nepali cultural set pieces:
   - Shikhara temple (Krishna Mandir style) in the village
   - Prayer-wheel walls (mani lhakhor) that spin as you pass
   - Dhunge dhara: sunken stone water spout
   - Kani gate (chorten gateway) over the road before the pass
   - Mani stones, chortens, and the double-pennant Nepal flag
   ========================================================= */

function wheelTexture() {
  const c = document.createElement("canvas"); c.width = 512; c.height = 128; const g = c.getContext("2d");
  g.fillStyle = "#9c1f1a"; g.fillRect(0, 0, 512, 128);
  g.fillStyle = "#d9a43a"; g.fillRect(0, 0, 512, 16); g.fillRect(0, 112, 512, 16);
  g.fillStyle = "#f2d27a"; g.font = "600 46px 'Noto Sans Devanagari', serif"; g.textBaseline = "middle";
  const s = "ॐ मणि पद्मे हूँ  "; let x = 6; while (x < 512) { g.fillText(s, x, 66); x += g.measureText(s).width; }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = THREE.RepeatWrapping; t.anisotropy = 4; return t;
}

function flagTexture() {
  const c = document.createElement("canvas"); c.width = 256; c.height = 320; const g = c.getContext("2d");
  const shape = (ins) => { g.beginPath(); g.moveTo(ins, ins); g.lineTo(256 - ins * 2.4, 150 - ins * 0.6); g.lineTo(80 + ins * 0.3, 150 - ins * 0.6); g.lineTo(256 - ins * 2.4, 320 - ins); g.lineTo(ins, 320 - ins); g.closePath(); };
  g.fillStyle = "#003893"; shape(0); g.fill();
  g.fillStyle = "#dc143c"; shape(12); g.fill();
  g.fillStyle = "#fff";
  // moon (upper pennant)
  g.beginPath(); g.arc(70, 84, 30, 0, Math.PI); g.fill(); g.fillStyle = "#dc143c"; g.beginPath(); g.arc(70, 74, 30, 0, Math.PI); g.fill();
  g.fillStyle = "#fff"; g.beginPath(); g.arc(70, 92, 14, Math.PI, 0); g.fill();
  for (let k = 0; k < 8; k++) { const a = (k / 8) * Math.PI; g.beginPath(); g.moveTo(70 + Math.cos(Math.PI + a) * 20, 92 + Math.sin(Math.PI + a) * 20); g.lineTo(70 + Math.cos(Math.PI + a + 0.2) * 14, 92 + Math.sin(Math.PI + a + 0.2) * 14); g.lineTo(70 + Math.cos(Math.PI + a - 0.2) * 14, 92 + Math.sin(Math.PI + a - 0.2) * 14); g.fill(); }
  // sun (lower pennant)
  g.beginPath(); g.arc(76, 250, 22, 0, Math.PI * 2); g.fill();
  for (let k = 0; k < 12; k++) { const a = (k / 12) * Math.PI * 2; g.beginPath(); g.moveTo(76 + Math.cos(a) * 36, 250 + Math.sin(a) * 36); g.lineTo(76 + Math.cos(a + 0.22) * 22, 250 + Math.sin(a + 0.22) * 22); g.lineTo(76 + Math.cos(a - 0.22) * 22, 250 + Math.sin(a - 0.22) * 22); g.fill(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

function flagGeometry(h) {
  // double-pennant outline, 1 unit wide at the base; UV maps straight onto the texture
  const w = h * 0.82, s = new THREE.Shape();
  s.moveTo(0, h); s.lineTo(w, h * 0.53); s.lineTo(w * 0.31, h * 0.53); s.lineTo(w, 0); s.lineTo(0, 0); s.closePath();
  const g = new THREE.ShapeGeometry(s, 1), p = g.attributes.position, uv = g.attributes.uv;
  for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / w, p.getY(i) / h);
  return g;
}

export class Culture {
  constructor(env) {
    this.env = env; this.wheels = []; this.flags = [];
    const { road, terrain, mats } = env, B = new Builder(), rnd = mulberry32(977);
    const D = Object.fromEntries(env.destinations.map(d => [d.id, d]));
    const at = (s, lat) => { const i = Math.max(0, Math.min(road.n - 1, Math.round(s))), i3 = i * 3; const v = new THREE.Vector3(road.pos[i3] + road.right[i3] * lat, 0, road.pos[i3 + 2] + road.right[i3 + 2] * lat); v.y = terrain.height(v.x, v.z); return v; };
    const yawAt = s => { const i = Math.max(0, Math.min(road.n - 1, Math.round(s))) * 3; return Math.atan2(road.tan[i], road.tan[i + 2]); };
    const face = (p, s) => { const i = Math.max(0, Math.min(road.n - 1, Math.round(s))) * 3; return Math.atan2(road.pos[i] - p.x, road.pos[i + 2] - p.z); };
    const halfW = s => road.width[Math.max(0, Math.min(road.n - 1, Math.round(s)))] / 2;

    this.wheelMat = new THREE.MeshStandardMaterial({ map: wheelTexture(), metalness: 0.35, roughness: 0.45 });
    this.wheelGeo = new THREE.CylinderGeometry(0.28, 0.28, 0.72, 20, 1, true);
    this.capGeo = new THREE.CylinderGeometry(0.3, 0.3, 0.06, 20);
    this.group = new THREE.Group(); this.group.name = "culture"; env.group.add(this.group);

    const sV = env.villageAnchors ? road.sOf(env.villageAnchors.stupaPos.x, env.villageAnchors.stupaPos.z) : D.roots.s;

    // ---------- Shikhara temple (stone, Krishna Mandir style) ----------
    {
      const p = env.villageAnchors?.shikharaPos || at(D.roots.s - 20, -22), m = B.mat(null, p.x, p.y - 0.4, p.z, 0, face(p, D.roots.s - 20), 0);
      env.vegetation.exclude(p.x, p.z, 10);
      for (let k = 0; k < 3; k++) B.box("stone", m, 9 - k * 1.2, 0.6, 9 - k * 1.2, 0, 0.3 + k * 0.6, 0);
      // colonnaded ground floor (pillared mandapa)
      B.box("stone", m, 6.2, 0.4, 6.2, 0, 2.0, 0);
      for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) if (i === 0 || j === 0 || i === 3 || j === 3) B.cyl("stone", m, 0.18, 0.2, 2.4, 8, -2.6 + i * 1.73, 3.4, -2.6 + j * 1.73);
      B.box("brick", m, 3.8, 2.4, 3.8, 0, 3.4, 0);
      B.box("stone", m, 6.4, 0.45, 6.4, 0, 4.8, 0);
      // corner pavilions
      for (const [x, z] of [[-2.6, -2.6], [2.6, -2.6], [-2.6, 2.6], [2.6, 2.6]]) { B.box("stone", m, 1.1, 1.2, 1.1, x, 5.6, z); B.pyramid("stone", m, 1.5, 1.5, 1.6, x, 6.2, z); B.cyl("gold", m, 0.03, 0.12, 0.5, 8, x, 8.0, z); }
      // the tall curvilinear tower (stacked tapering rings)
      for (let k = 0; k < 14; k++) { const t = k / 14, w = 4.2 * (1 - t * t * 0.78); B.box("stone", m, w, 0.62, w, 0, 5.4 + k * 0.6, 0, 0, (k % 2) * 0.0, 0); B.box("stone", m, w * 0.72, 0.62, w * 1.04, 0, 5.4 + k * 0.6, 0); B.box("stone", m, w * 1.04, 0.62, w * 0.72, 0, 5.4 + k * 0.6, 0); }
      B.add("stone", new THREE.CylinderGeometry(0.9, 1.1, 0.45, 18), B.mat(m, 0, 13.9, 0)); // amalaka
      B.cyl("gold", m, 0.04, 0.32, 1.6, 10, 0, 15.0, 0); B.add("gold", new THREE.SphereGeometry(0.22, 12, 10), B.mat(m, 0, 15.9, 0));
      B.box("wood", m, 1.2, 1.9, 0.12, 0, 3.0, 1.92); // door
      env.landmarks.push({ id: "shikhara", label: "Shikhara temple · शिखर मन्दिर", pos: new THREE.Vector3(p.x, p.y + 8, p.z), radius: 7, dest: "roots" });
      // tall brass flag pole with Nepal flag beside it
      this.flagPole(B, at(D.roots.s - 20, -15.5), 8);
    }

    // ---------- Dhunge dhara: sunken stone water spout ----------
    {
      const p = env.villageAnchors?.dharaPos || at(sV - 70, 15), m = B.mat(null, p.x, p.y, p.z, 0, face(p, sV - 70), 0);
      env.vegetation.exclude(p.x, p.z, 7);
      for (let k = 0; k < 4; k++) { const r = 5 - k * 0.9; for (const s of [-1, 1]) { B.box("stone", m, r * 2, 0.35, 0.8, 0, -k * 0.4, s * (r - 0.4)); B.box("stone", m, 0.8, 0.35, r * 2, s * (r - 0.4), -k * 0.4, 0); } }
      B.box("stone", m, 3.2, 0.2, 3.2, 0, -1.7, 0);
      B.box("brick", m, 3, 2.2, 0.6, 0, -0.6, -1.8);
      for (const x of [-0.8, 0.8]) { B.add("gold", new THREE.ConeGeometry(0.14, 0.7, 8), B.mat(m, x, -0.5, -1.35, Math.PI / 2 + 0.4, 0, 0)); B.add("goldDark", new THREE.SphereGeometry(0.22, 10, 8), B.mat(m, x, -0.25, -1.45)); } // makara spouts
      const water = new THREE.Mesh(new THREE.PlaneGeometry(2.8, 2.8), new THREE.MeshStandardMaterial({ color: 0x3a6a78, metalness: 0.2, roughness: 0.1, transparent: true, opacity: 0.85 }));
      water.rotation.x = -Math.PI / 2; water.position.set(p.x, p.y - 1.58, p.z); this.group.add(water);
      // two thin falling streams
      const stream = new THREE.MeshBasicMaterial({ color: 0xcfe9f2, transparent: true, opacity: 0.55 });
      for (const x of [-0.8, 0.8]) { const s = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.05, 1.0, 6), stream); s.applyMatrix4(B.mat(m, x, -1.1, -1.05)); this.group.add(s); }
      env.landmarks.push({ id: "dhara", label: "Dhunge dhara · ढुङ्गे धारा", pos: new THREE.Vector3(p.x, p.y + 1, p.z), radius: 5, dest: "roots" });
    }

    // ---------- Prayer-wheel walls ----------
    const wheelWall = (s0, lat, count) => {
      const yaw = yawAt(s0), base = at(s0, lat), m = B.mat(null, base.x, base.y, base.z, 0, yaw, 0), len = count * 0.75 + 0.6;
      env.vegetation.exclude(base.x, base.z, len / 2 + 2);
      B.box("white", m, 1.1, 0.6, len, 0, 0.3, 0); B.box("white", m, 1.1, 2.4, 0.4, 0, 1.2, -len / 2); B.box("white", m, 1.1, 2.4, 0.4, 0, 1.2, len / 2);
      B.box("tinRed", m, 1.6, 0.12, len + 0.6, 0, 2.45, 0, 0, 0, 0); B.box("wood", m, 0.12, 1.8, len, -0.45, 1.5, 0);
      for (let k = 0; k < count; k++) {
        const z = -len / 2 + 0.6 + k * 0.75, g = new THREE.Group();
        g.add(new THREE.Mesh(this.wheelGeo, this.wheelMat)); const c1 = new THREE.Mesh(this.capGeo, mats.gold); c1.position.y = 0.38; const c2 = c1.clone(); c2.position.y = -0.38; g.add(c1, c2);
        g.applyMatrix4(B.mat(m, 0.1, 1.35, z)); g.userData.phase = rnd() * 6; g.traverse(o => (o.castShadow = true));
        this.group.add(g); this.wheels.push(g);
      }
    };
    wheelWall(sV + 30, -(halfW(sV + 30) + 2.4), 12);
    wheelWall(road.n - 40, halfW(road.n - 40) + 2.6, 16);

    // ---------- Kani gate over the road before the high pass ----------
    {
      const s = D.ascent.s - 420, yaw = yawAt(s), i3 = Math.round(s) * 3, hw = halfW(s) + 1.6;
      const c = new THREE.Vector3(road.pos[i3], road.pos[i3 + 1], road.pos[i3 + 2]), m = B.mat(null, c.x, c.y, c.z, 0, yaw, 0);
      for (const sd of [-1, 1]) { const gy = terrain.height(c.x + road.right[i3] * hw * sd, c.z + road.right[i3 + 2] * hw * sd) - c.y; B.box("white", m, 2.2, 6.5 - gy, 3.2, sd * (hw + 1.1), (6.5 + gy) / 2 - 0.3, 0); B.box("red", m, 2.3, 0.4, 3.3, sd * (hw + 1.1), 5.9, 0); }
      B.box("white", m, hw * 2 + 4.6, 1.4, 3.4, 0, 6.6, 0);
      B.box("red", m, hw * 2 + 4.8, 0.3, 3.6, 0, 7.4, 0);
      B.box("slate", m, hw * 2 + 5.4, 0.25, 4.2, 0, 7.6, 0);
      // three small chortens on the roof
      for (const x of [-hw, 0, hw]) { B.box("white", m, 1.4, 0.6, 1.4, x, 8.0, 0); B.add("white", new THREE.SphereGeometry(0.6, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), B.mat(m, x, 8.3, 0)); B.cyl("gold", m, 0.12, 0.3, 1.0, 10, x, 9.3, 0); B.add("gold", new THREE.SphereGeometry(0.12, 8, 6), B.mat(m, x, 9.9, 0)); }
      // painted mandala ceiling
      const ceil = new THREE.Mesh(new THREE.PlaneGeometry(hw * 2, 3), env.boardMandala || mats.goldDark); ceil.applyMatrix4(B.mat(m, 0, 5.88, 0, Math.PI / 2, 0, 0)); this.group.add(ceil);
      env.flagLines.push({ a: new THREE.Vector3().setFromMatrixPosition(B.mat(m, -hw - 1, 9.5, 0)), b: at(s + 18, -hw - 9).add(new THREE.Vector3(0, 1.5, 0)), sag: 1 });
      env.flagLines.push({ a: new THREE.Vector3().setFromMatrixPosition(B.mat(m, hw + 1, 9.5, 0)), b: at(s - 18, hw + 9).add(new THREE.Vector3(0, 1.5, 0)), sag: 1 });
      env.landmarks.push({ id: "kani", label: "Kani gate · काने ढोका", pos: c.clone().setY(c.y + 7), radius: 6, dest: "ascent" });
    }

    // ---------- Mani stone walls + chortens along the high road ----------
    for (const s of [D.ascent.s - 360, D.ascent.s - 200, D.ascent.s + 240, road.n - 160]) {
      const sd = rnd() < 0.5 ? -1 : 1, p = at(s, sd * (halfW(s) + 3.5)), yaw = yawAt(s), m = B.mat(null, p.x, p.y - 0.2, p.z, 0, yaw, 0);
      env.vegetation.exclude(p.x, p.z, 7);
      B.box("rockwall", m, 1.6, 1.2, 9, 0, 0.6, 0);
      for (let k = 0; k < 14; k++) B.box(k % 3 ? "slate" : "white", m, 0.12, 0.5 + rnd() * 0.2, 0.5, sd * -0.82, 0.7 + (rnd() - 0.5) * 0.3, -4 + k * 0.6, 0, 0, (rnd() - 0.5) * 0.3, 0.6); // carved mani tablets
      const q = at(s + 9, sd * (halfW(s) + 5)), mq = B.mat(null, q.x, q.y - 0.2, q.z, 0, yaw, 0);
      B.box("white", mq, 2.6, 1.2, 2.6, 0, 0.6, 0); B.box("white", mq, 2, 0.8, 2, 0, 1.6, 0); B.add("white", new THREE.SphereGeometry(1, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2), B.mat(mq, 0, 2, 0));
      B.cyl("red", mq, 0.35, 0.5, 1.4, 10, 0, 3.4, 0); B.add("gold", new THREE.SphereGeometry(0.2, 10, 8), B.mat(mq, 0, 4.3, 0));
    }

    // ---------- Nepal flags at the origin and the summit ----------
    this.flagPole(B, at(D.origin.s + 6, -(halfW(D.origin.s) + 4)), 9);
    if (env.boudha) { const c = env.boudha.center; for (const a of [0.6, 2.2]) this.flagPole(B, new THREE.Vector3(c.x + Math.cos(a) * 30, 0, c.z + Math.sin(a) * 30).setY(terrain.height(c.x + Math.cos(a) * 30, c.z + Math.sin(a) * 30)), 10); }

    const built = B.build(mats); built.name = "culture-static"; this.group.add(built);
  }

  flagPole(B, p, h) {
    B.cyl("steel", null, 0.07, 0.1, h, 10, p.x, p.y + h / 2, p.z); B.add("gold", new THREE.SphereGeometry(0.16, 10, 8), B.mat(null, p.x, p.y + h + 0.1, p.z));
    B.cyl("stone", null, 0.6, 0.7, 0.5, 12, p.x, p.y + 0.2, p.z);
    this.flagTex ||= flagTexture();
    this.flagMat ||= new THREE.MeshStandardMaterial({ map: this.flagTex, side: THREE.DoubleSide, roughness: 0.8 });
    const geo = flagGeometry(2.2); const pos = geo.attributes.position;
    // subdivide-free waving: store base x to displace per frame
    const flag = new THREE.Mesh(geo, this.flagMat); flag.position.set(p.x, p.y + h - 2.3, p.z); flag.castShadow = true;
    flag.userData.base = Float32Array.from(pos.array); this.group.add(flag); this.flags.push(flag);
  }

  update(dt, t, camPos) {
    for (const w of this.wheels) {
      const d = (w.position.x - camPos.x) ** 2 + (w.position.z - camPos.z) ** 2; if (d > 250 ** 2) continue;
      w.rotateY(dt * (0.9 + Math.sin(w.userData.phase) * 0.3));
    }
    for (const f of this.flags) {
      const d = (f.position.x - camPos.x) ** 2 + (f.position.z - camPos.z) ** 2; if (d > 400 ** 2) continue;
      f.rotation.y = Math.sin(t * 0.3 + f.position.x) * 0.5;
      const pos = f.geometry.attributes.position, b = f.userData.base;
      for (let i = 0; i < pos.count; i++) { const x = b[i * 3]; pos.setZ(i, Math.sin(t * 4 + x * 2.2) * 0.12 * x); }
      pos.needsUpdate = true;
    }
  }
}
