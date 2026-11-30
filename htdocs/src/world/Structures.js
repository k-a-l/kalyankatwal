import * as THREE from "three";
import { Builder } from "./Builder.js";
import { FLAG_BRIDGE, FLAG_TUNNEL } from "../RoadSystem.js";
import { signTexture, tileTexture, imageTexture } from "../utils/textures.js";
import { SKILLS, PROJECTS, PROFILE } from "../config.js";

const frameAt = (road, i, lat = 0) => {
  const i3 = i * 3;
  return { x: road.pos[i3] + road.right[i3] * lat, y: road.surfaceY(i, lat), z: road.pos[i3 + 2] + road.right[i3 + 2] * lat, yaw: Math.atan2(road.tan[i3], road.tan[i3 + 2]), rx: road.right[i3], rz: road.right[i3 + 2] };
};

/* ---------------- suspension bridge (The Crossing) ---------------- */
export function buildBridge(env) {
  const { road, terrain, mats } = env, B = new Builder();
  let a = -1, b = -1;
  for (let i = 0; i < road.n; i++) if (road.flags[i] & FLAG_BRIDGE) { if (a < 0) a = i; b = i; }
  if (a < 0) return;
  const towerH = 20;
  // deck girders, cross beams and side trusses
  for (let i = a - 6; i <= b + 6; i += 2) {
    const f = frameAt(road, i), hw = road.width[i] / 2;
    B.box("steel", null, hw * 2 + 2.6, 0.5, 2.1, f.x, f.y - 0.45, f.z, 0, f.yaw, 0);
    if (i % 6 === 0) B.box("steel", null, hw * 2 + 3, 0.9, 0.3, f.x, f.y - 1.3, f.z, 0, f.yaw, 0);
    for (const s of [-1, 1]) {
      const p = frameAt(road, i, s * (hw + 1.1));
      B.box("steel", null, 0.1, 1.15, 2.05, p.x, p.y + 0.55, p.z, 0, p.yaw, 0);   // railing post / mesh
      B.box("steel", null, 0.12, 0.12, 2.05, p.x, p.y + 1.15, p.z, 0, p.yaw, 0);
    }
  }
  for (const s of [-1, 1]) { // longitudinal girders
    for (let i = a - 6; i <= b + 6; i += 2) { const p = frameAt(road, i, s * (road.width[i] / 2 + 0.9)); B.box("steel", null, 0.4, 1.2, 2.1, p.x, p.y - 1.0, p.z, 0, p.yaw, 0); }
  }
  // towers at both ends + cables
  const ends = [a + 4, b - 4];
  const tops = { L: [], R: [] };
  for (const i of ends) {
    const f = frameAt(road, i), hw = road.width[i] / 2;
    for (const s of [-1, 1]) {
      const p = frameAt(road, i, s * (hw + 2.2));
      const ground = Math.min(terrain.height(p.x, p.z), p.y) - 6;
      const h = p.y + towerH - ground;
      B.box("concrete", null, 1.5, h, 1.5, p.x, ground + h / 2, p.z, 0, p.yaw, 0);
      B.box("concrete", null, 2, 0.6, 2, p.x, p.y + towerH, p.z, 0, p.yaw, 0);
      (s < 0 ? tops.L : tops.R).push(new THREE.Vector3(p.x, p.y + towerH + 0.4, p.z));
    }
    B.box("concrete", null, hw * 2 + 6, 1.4, 1.2, f.x, f.y + towerH - 1, f.z, 0, f.yaw, 0);
    B.box("concrete", null, hw * 2 + 6, 1.0, 1.0, f.x, f.y + towerH * 0.55, f.z, 0, f.yaw, 0);
    // prayer flags tied across the portal
    const pl = frameAt(road, i, -(hw + 2.2)), pr = frameAt(road, i, hw + 2.2);
    env.flagLines.push({ a: new THREE.Vector3(pl.x, pl.y + towerH * 0.5, pl.z), b: new THREE.Vector3(pr.x, pr.y + towerH * 0.5, pr.z), sag: 1.2 });
  }
  // main cables (catenary-like) + hangers
  const cablePts = [];
  for (const side of ["L", "R"]) {
    const s = side === "L" ? -1 : 1, [t0, t1] = tops[side];
    const pts = [];
    const n = 80;
    for (let k = 0; k <= n; k++) {
      const t = k / n, p = new THREE.Vector3().lerpVectors(t0, t1, t);
      p.y -= Math.sin(t * Math.PI) * (towerH - 2.2);
      pts.push(p);
    }
    // backstays to anchors on land
    for (const [top, dir] of [[t0, -1], [t1, 1]]) {
      const i = dir < 0 ? a - 30 : b + 30, f = frameAt(road, Math.max(0, Math.min(road.n - 1, i)), s * (road.width[i] / 2 + 3));
      cablePts.push([top, new THREE.Vector3(f.x, terrain.height(f.x, f.z) + 0.5, f.z)]);
      B.box("concrete", null, 3, 2, 3, f.x, terrain.height(f.x, f.z) + 0.6, f.z, 0, f.yaw, 0);
    }
    for (let k = 0; k < n; k++) cablePts.push([pts[k], pts[k + 1]]);
    // hangers every ~3 m
    for (let k = 2; k < n - 1; k += 2) {
      const p = pts[k];
      const nr = road.nearest(p.x, p.z, 20); if (!nr) continue;
      const y = road.surfaceY(nr.i, s * (road.width[nr.i] / 2 + 1.1)) + 1.1;
      if (p.y - y > 0.6) cablePts.push([p, new THREE.Vector3(p.x, y, p.z)]);
    }
    // flags along the main cable
    env.flagLines.push({ a: pts[6].clone().add(new THREE.Vector3(0, -0.3, 0)), b: pts[40].clone().add(new THREE.Vector3(0, -0.3, 0)), sag: 0.6, along: pts.slice(6, 41) });
    env.flagLines.push({ a: pts[40].clone(), b: pts[74].clone(), sag: 0.6, along: pts.slice(40, 75) });
  }
  // cables as thin tubes (one merged geometry)
  for (const [p, q] of cablePts) {
    const d = new THREE.Vector3().subVectors(q, p), len = d.length();
    const g = new THREE.CylinderGeometry(0.07, 0.07, len, 5, 1, true);
    const m = new THREE.Matrix4().compose(p.clone().addScaledVector(d, 0.5), new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()), new THREE.Vector3(1, 1, 1));
    B.add("cable", g, m);
  }
  const g = B.build(mats); g.name = "bridge"; env.group.add(g);
  const mid = frameAt(road, Math.floor((a + b) / 2));
  env.landmarks.push({ id: "bridge", label: "Suspension bridge", pos: new THREE.Vector3(mid.x, mid.y + 10, mid.z), radius: 14, dest: "crossing" });
  env.bridgeMid = new THREE.Vector3(mid.x, mid.y, mid.z);
}

/* ---------------- rock gallery / tunnel near the pass ---------------- */
export function buildGallery(env) {
  const { road, mats } = env, B = new Builder();
  let a = -1, b = -1;
  for (let i = 0; i < road.n; i++) if (road.flags[i] & FLAG_TUNNEL) { if (a < 0) a = i; b = i; }
  if (a < 0) return;
  // which side faces the valley? (lower terrain)
  const mid = Math.floor((a + b) / 2), fm = frameAt(road, mid);
  const hL = env.terrain.heightRaw(fm.x - fm.rx * 14, fm.z - fm.rz * 14), hR = env.terrain.heightRaw(fm.x + fm.rx * 14, fm.z + fm.rz * 14);
  const valley = hL < hR ? -1 : 1;
  const segs = 14;
  for (let i = a; i <= b; i += 2) {
    const f = frameAt(road, i), hw = road.width[i] / 2 + 1.2, R = hw;
    for (let k = 0; k < segs; k++) {
      const t0 = (k / segs) * Math.PI, t1 = ((k + 1) / segs) * Math.PI;
      const xm = Math.cos((t0 + t1) / 2) * R, ym = Math.sin((t0 + t1) / 2) * R * 0.85;
      const len = 2 * R * Math.sin((t1 - t0) / 2) + 0.05;
      const p = frameAt(road, i, xm);
      B.box("concrete", null, len, 0.45, 2.05, p.x, f.y + ym + 0.2, p.z, 0, f.yaw, (t0 + t1) / 2 - Math.PI / 2);
    }
    // valley-side pillars, hill-side wall
    const pv = frameAt(road, i, valley * hw), ph = frameAt(road, i, -valley * hw);
    if (i % 6 === 0) B.box("concrete", null, 0.8, 4.2, 0.8, pv.x, f.y + 2.1, pv.z, 0, f.yaw, 0);
    B.box("rockwall", null, 1.2, 5.5, 2.05, ph.x, f.y + 2.6, ph.z, 0, f.yaw, 0);
    if (i % 8 === 0) { const pl = frameAt(road, i, 0); B.box("lamp", null, 0.25, 0.08, 1.2, pl.x, f.y + R * 0.85 - 0.1, pl.z, 0, f.yaw, 0); }
  }
  // portals
  for (const i of [a, b]) { const f = frameAt(road, i); B.box("stone", null, road.width[i] + 6, 1.6, 1.2, f.x, f.y + road.width[i] * 0.45 + 2.6, f.z, 0, f.yaw, 0); }
  const g = B.build(mats); g.name = "gallery"; env.group.add(g);
}

/* ---------------- The Workshop: built into the mountainside ---------------- */
export function buildWorkshop(env, anchorS) {
  const { road, terrain, mats } = env, B = new Builder();
  const f0 = frameAt(road, anchorS);
  // mountain side = higher terrain
  const hL = terrain.heightRaw(f0.x - f0.rx * 30, f0.z - f0.rz * 30), hR = terrain.heightRaw(f0.x + f0.rx * 30, f0.z + f0.rz * 30);
  const side = hL > hR ? -1 : 1;
  const hw = road.width[anchorS] / 2;
  const base = frameAt(road, anchorS, side * (hw + 16));
  const y = f0.y - 0.1, ry = f0.yaw + (side > 0 ? Math.PI / 2 : -Math.PI / 2);
  const m = B.mat(null, base.x, y, base.z, 0, ry, 0);
  // terrace pad toward the road
  B.box("concrete", m, 22, 0.6, 18, 0, -0.3, 0);
  // stacked cantilevered volumes (back into the rock)
  B.box("concrete", m, 24, 6, 10, 0, 3, -12); B.box("glassDark", m, 22, 4.6, 0.2, 0, 2.8, -6.9);
  B.box("concrete", m, 18, 5, 12, -3, 8.5, -14); B.box("glassDark", m, 16, 3.6, 0.2, -3, 8.6, -7.9);
  B.box("concrete", m, 9, 0.5, 7, 5, 11.3, -9.5); // cantilever roof slab
  for (let k = 0; k < 6; k++) B.box("steel", m, 0.3, 6, 0.3, -10 + k * 4, 3, -6.6);
  B.box("neon", m, 22, 0.08, 0.1, 0, 5.6, -6.7); B.box("neon", m, 16, 0.08, 0.1, -3, 10.5, -7.7);
  // server racks with LEDs visible through glass
  for (let k = 0; k < 5; k++) { B.box("steel", m, 1.2, 3.2, 1.2, -8 + k * 3.6, 1.6, -8.8); B.box("neon", m, 0.9, 0.05, 0.05, -8 + k * 3.6, 2.6, -8.15); }
  // hologram plinth
  B.cyl("steel", m, 2.6, 3.0, 0.7, 40, 0, 0.35, 3); B.cyl("neon", m, 2.62, 2.62, 0.06, 40, 0, 0.72, 3, 0, 0, 0, true);
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(6, 1.6), mats.workshopSign); sign.applyMatrix4(B.mat(m, 8, 7.2, -6.75)); env.group.add(sign);
  const g = B.build(mats); g.name = "workshop"; env.group.add(g);

  // interactive hologram: rotating ring of technology tiles around a glowing core
  const holo = new THREE.Group(); holo.position.set(0, 0, 3).applyMatrix4(m); holo.rotation.y = ry; env.group.add(holo);
  const core = new THREE.Mesh(new THREE.IcosahedronGeometry(1.1, 1), new THREE.MeshBasicMaterial({ color: 0x8fb3ff, wireframe: true, transparent: true, opacity: 0.8 }));
  core.position.y = 3.2; holo.add(core);
  const coreGlow = new THREE.Mesh(new THREE.IcosahedronGeometry(0.75, 2), new THREE.MeshStandardMaterial({ color: 0x1a2a55, emissive: 0x3d7bff, emissiveIntensity: 2.2, metalness: 0.2, roughness: 0.3 }));
  coreGlow.position.y = 3.2; holo.add(coreGlow);
  const ring = new THREE.Group(); ring.position.y = 3.2; holo.add(ring);
  const tiles = [];
  SKILLS.forEach((s, i) => {
    const a = (i / SKILLS.length) * Math.PI * 2;
    const mat = new THREE.MeshBasicMaterial({ map: tileTexture(s.name, s.group), transparent: true, opacity: 0.92, side: THREE.DoubleSide, depthWrite: false });
    const tile = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 1.5), mat);
    tile.position.set(Math.sin(a) * 6.2, Math.sin(i * 1.7) * 0.9, Math.cos(a) * 6.2); tile.lookAt(0, tile.position.y, 0); tile.rotateY(Math.PI);
    tile.userData = { interactive: true, kind: "skill", skill: s, baseY: tile.position.y, phase: i };
    ring.add(tile); tiles.push(tile);
  });
  env.interactive.push(...tiles);
  env.workshop = { holo, ring, core, coreGlow, tiles, center: new THREE.Vector3().setFromMatrixPosition(m) };
  env.landmarks.push({ id: "workshop", label: "The Workshop", pos: holo.position.clone().add(new THREE.Vector3(0, 3, 0)), radius: 8, dest: "workshop" });
  env.vegetation.exclude(base.x, base.z, 30);
}

/* ---------------- The Ascent: roadside project monoliths ---------------- */
export function buildMonoliths(env, anchorS) {
  const { road, terrain, mats } = env, B = new Builder();
  const offsets = [-150, -55, 45, 140];
  env.monoliths = [];
  PROJECTS.forEach((p, k) => {
    const i = Math.max(0, Math.min(road.n - 1, anchorS + offsets[k]));
    const f0 = frameAt(road, i), hw = road.width[i] / 2;
    const hL = terrain.heightRaw(f0.x - f0.rx * 16, f0.z - f0.rz * 16), hR = terrain.heightRaw(f0.x + f0.rx * 16, f0.z + f0.rz * 16);
    const side = hL > hR ? -1 : 1; // uphill side
    const pos = frameAt(road, i, side * (hw + 7));
    const ry = f0.yaw + (side > 0 ? Math.PI / 2 : -Math.PI / 2) - side * 0.35;
    const y = Math.max(terrain.height(pos.x, pos.z), f0.y);
    const m = B.mat(null, pos.x, y, pos.z, 0, ry, 0);
    B.box("stone", m, 8.6, 1.4, 2.4, 0, 0.3, 0);
    B.box("steel", m, 8.4, 5.6, 0.4, 0, 4.1, -0.15);
    const tex = imageTexture(p.image);
    const screen = new THREE.Mesh(new THREE.PlaneGeometry(7.9, 4.94), new THREE.MeshStandardMaterial({ map: tex, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 0.55, roughness: 0.35, metalness: 0.1 }));
    screen.applyMatrix4(B.mat(m, 0, 4.1, 0.07));
    screen.userData = { interactive: true, kind: "project", project: p, index: k };
    env.group.add(screen); env.interactive.push(screen);
    const label = new THREE.Mesh(new THREE.PlaneGeometry(5.2, 0.9), new THREE.MeshBasicMaterial({ map: signTexture([{ text: `${String(k + 1).padStart(2, "0")} — ${p.title.toUpperCase()}`, font: "700 64px 'Inter Tight', sans-serif", y: 0.5 }], { w: 768, h: 132, bg: "#0b0d12", fg: "#eef0f3", border: "#3d7bff" }), transparent: true }));
    label.applyMatrix4(B.mat(m, 0, 0.62, 1.22)); env.group.add(label);
    env.monoliths.push({ project: p, pos: new THREE.Vector3(pos.x, y + 4, pos.z), s: i, screen, normal: new THREE.Vector3(Math.sin(ry), 0, Math.cos(ry)) });
    env.vegetation.exclude(pos.x, pos.z, 8);
  });
  const g = B.build(mats); g.name = "monoliths"; env.group.add(g);
}

/* ---------------- The Summit: viewpoint above the clouds ---------------- */
export function buildSummit(env, anchorS) {
  const { road, terrain, mats } = env, B = new Builder();
  const i = Math.min(road.n - 1, anchorS), f = frameAt(road, i);
  const fwd = new THREE.Vector3(road.tan[i * 3], 0, road.tan[i * 3 + 2]).normalize();
  const c = new THREE.Vector3(f.x, f.y, f.z).addScaledVector(fwd, 10);
  const m = B.mat(null, c.x, f.y - 0.25, c.z, 0, f.yaw, 0);
  // octagonal stone platform + railing
  B.cyl("stone", m, 11, 11.5, 1.2, 8, 0, -0.4, 6);
  for (let k = 0; k < 16; k++) { const a = (k / 16) * Math.PI * 2; if (Math.abs(Math.sin(a) + 1) < 0.05) continue; B.box("steel", m, 0.12, 1.1, 0.12, Math.cos(a) * 10.6, 0.75, 6 + Math.sin(a) * 10.6); }
  for (let k = 0; k < 16; k++) { const a0 = (k / 16) * Math.PI * 2, a1 = ((k + 1) / 16) * Math.PI * 2, am = (a0 + a1) / 2; if (k === 11 || k === 12) continue; B.box("steel", m, 4.2, 0.08, 0.08, Math.cos(am) * 10.6, 1.25, 6 + Math.sin(am) * 10.6, 0, -am + Math.PI / 2, 0); }
  // chorten
  const cm = B.mat(m, -6, 0.2, 9);
  B.box("white", cm, 3, 0.8, 3, 0, 0.4, 0); B.box("white", cm, 2.4, 0.6, 2.4, 0, 1.1, 0);
  B.add("white", new THREE.SphereGeometry(1.2, 20, 12, 0, Math.PI * 2, 0, Math.PI / 2), B.mat(cm, 0, 1.4, 0));
  for (let r = 0; r < 8; r++) B.cyl("gold", cm, 0.38 - r * 0.035, 0.42 - r * 0.035, 0.2, 12, 0, 2.7 + r * 0.21, 0);
  // engraved stone marker
  B.box("stone", m, 4.8, 3.2, 0.9, 5.5, 1.6, 12.5, 0, -0.3, 0);
  const plaque = new THREE.Mesh(new THREE.PlaneGeometry(4.2, 2.4), mats.summitPlaque);
  plaque.applyMatrix4(B.mat(m, 5.36, 1.75, 12.03, 0, -0.3 + Math.PI, 0)); env.group.add(plaque);
  // prayer flags radiating from a tall pole
  const pole = new THREE.Vector3(0, 9, 6).applyMatrix4(m);
  B.cyl("wood", m, 0.09, 0.12, 9.2, 8, 0, 4.6, 6);
  for (let k = 0; k < 9; k++) {
    const a = (k / 9) * Math.PI * 2, gx = c.x + Math.cos(a) * 17, gz = c.z + Math.sin(a) * 17 + 6;
    env.flagLines.push({ a: pole.clone(), b: new THREE.Vector3(gx, Math.max(terrain.height(gx, gz), f.y - 6) + 1.2, gz), sag: 1.4 });
  }
  const g = B.build(mats); g.name = "summit"; env.group.add(g);
  env.landmarks.push({ id: "summit-marker", label: "Summit marker", pos: new THREE.Vector3(c.x, f.y + 3, c.z), radius: 8, dest: "summit" });
  env.summitCenter = new THREE.Vector3(c.x, f.y, c.z).addScaledVector(fwd, 4);
}

/* ---------------- small roadside details ---------------- */
export function buildRoadside(env) {
  const { road, terrain, mats } = env, B = new Builder();
  // milestones every 400 m (white with a yellow cap, as on Nepali highways)
  for (let i = 100; i < road.n - 60; i += 400) {
    if (road.flags[i] & (FLAG_BRIDGE | FLAG_TUNNEL)) continue;
    const p = frameAt(road, i, -(road.width[i] / 2 + 1.4)), y = terrain.height(p.x, p.z);
    B.box("white", null, 0.5, 0.75, 0.22, p.x, y + 0.37, p.z, 0, p.yaw, 0); B.box("yellow", null, 0.5, 0.3, 0.22, p.x, y + 0.9, p.z, 0, p.yaw, 0);
  }
  // chortens and a mani wall on the way to the pass
  for (const [ds, lat] of [[-2440, 1], [-2620, -1], [-2860, 1]]) {
    const i = road.sOf(lat > 0 ? 0 : 0, ds) ; // approx by z
    const p = frameAt(road, i, lat * (road.width[i] / 2 + 4.5)), y = terrain.height(p.x, p.z);
    const m = B.mat(null, p.x, y - 0.1, p.z, 0, p.yaw, 0);
    B.box("white", m, 2.2, 1.2, 2.2, 0, 0.6, 0); B.add("white", new THREE.SphereGeometry(0.9, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2), B.mat(m, 0, 1.2, 0));
    for (let r = 0; r < 6; r++) B.cyl("gold", m, 0.28 - r * 0.03, 0.31 - r * 0.03, 0.16, 10, 0, 2.2 + r * 0.17, 0);
    B.box("stone", m, 0.9, 1.3, 9, lat * 2.6, 0.65, 0);
  }
  // origin stone
  const o = frameAt(road, 60, -(road.width[60] / 2 + 3)), oy = terrain.height(o.x, o.z);
  const om = B.mat(null, o.x, oy, o.z, 0, o.yaw + Math.PI / 2, 0);
  B.box("stone", om, 3.4, 2.2, 0.8, 0, 1.1, 0);
  const plate = new THREE.Mesh(new THREE.PlaneGeometry(3, 1.6), mats.originPlaque); plate.applyMatrix4(B.mat(om, 0, 1.15, 0.41)); env.group.add(plate);
  const g = B.build(mats); g.name = "roadside"; env.group.add(g);
}

/* shared, text-bearing materials */
export function structureMaterials(tex) {
  const std = (o) => new THREE.MeshStandardMaterial({ roughness: 0.85, metalness: 0, envMapIntensity: 0.6, ...o });
  const rep = (t, r = 1) => { const c = t.clone(); c.needsUpdate = true; c.repeat.set(r, r); return c; };
  return {
    brick: std({ map: tex.brick }), plaster: std({ map: tex.plaster }), ochre: std({ map: tex.plaster, color: 0xb0583c }),
    wood: std({ map: tex.wood, roughness: 0.75 }), tin: std({ map: tex.tin, color: 0x8aa3b8, metalness: 0.5, roughness: 0.45 }),
    tinRed: std({ map: tex.tin, color: 0xb04a38, metalness: 0.4, roughness: 0.5 }), tile: std({ map: tex.brick, color: 0x9c4a35, roughness: 0.8 }),
    slate: std({ map: tex.stone, color: 0x5d6066 }), stone: std({ map: tex.stone }), rockwall: std({ map: tex.stone, color: 0x8a8378 }),
    white: std({ map: tex.plaster, color: 0xfaf7f0 }), yellow: std({ color: 0xe8b828 }),
    gold: new THREE.MeshStandardMaterial({ color: 0xd4a23c, metalness: 1, roughness: 0.28, envMapIntensity: 1.2 }),
    glow: new THREE.MeshStandardMaterial({ color: 0x18120c, emissive: 0xffa94d, emissiveIntensity: 0, roughness: 0.4 }),
    cloth: std({ color: 0x2f6fb3, side: THREE.DoubleSide }), bark: std({ color: 0x5a4632 }), leaf: std({ color: 0x3f6a2c, flatShading: true }),
    concrete: std({ map: tex.stone, color: 0x8d8a85, roughness: 0.9 }), steel: new THREE.MeshStandardMaterial({ color: 0x5a5f66, metalness: 0.8, roughness: 0.4 }),
    cable: new THREE.MeshStandardMaterial({ color: 0x2c2f33, metalness: 0.7, roughness: 0.5 }),
    glassDark: new THREE.MeshPhysicalMaterial({ color: 0x1a2534, metalness: 0.5, roughness: 0.05, emissive: 0x2a5bb8, emissiveIntensity: 0.55, envMapIntensity: 1.4 }),
    neon: new THREE.MeshStandardMaterial({ color: 0x0a1020, emissive: 0x6f9dff, emissiveIntensity: 2.4 }),
    lamp: new THREE.MeshStandardMaterial({ color: 0x222, emissive: 0xffd9a0, emissiveIntensity: 2.0 }),
    eyes: std({ map: tex.eyes }),
    sign: new THREE.MeshStandardMaterial({ map: signTexture([{ text: "चिया पसल", font: "700 78px 'Noto Sans Devanagari', sans-serif", y: 0.42 }, { text: "CHIYA PASAL · TEA", font: "600 30px 'Inter Tight', sans-serif", y: 0.8 }]), roughness: 0.7, side: THREE.DoubleSide }),
    workshopSign: new THREE.MeshBasicMaterial({ map: signTexture([{ text: "04 — THE WORKSHOP", font: "700 58px 'Inter Tight', sans-serif", y: 0.5 }], { w: 768, h: 200, bg: "#0b0d12", fg: "#eef0f3", border: "#3d7bff" }) }),
    summitPlaque: new THREE.MeshStandardMaterial({ map: signTexture([{ text: PROFILE.name.toUpperCase(), font: "700 54px 'Inter Tight', sans-serif", y: 0.3 }, { text: "THE JOURNEY DOESN'T END HERE", font: "500 30px 'JetBrains Mono', monospace", y: 0.58 }, { text: "ALT 5,070 m", font: "400 26px 'JetBrains Mono', monospace", y: 0.8 }], { w: 768, h: 440, bg: "#3d3a36", fg: "#efe6d2", border: "#b89b62" }), roughness: 0.9 }),
    originPlaque: new THREE.MeshStandardMaterial({ map: signTexture([{ text: "BEYOND THE HORIZON", font: "700 50px 'Inter Tight', sans-serif", y: 0.34 }, { text: "क्षितिज पारि", font: "600 44px 'Noto Sans Devanagari', sans-serif", y: 0.62 }, { text: "01 · THE ORIGIN · 1,470 m", font: "400 24px 'JetBrains Mono', monospace", y: 0.85 }], { w: 768, h: 400, bg: "#3d3a36", fg: "#efe6d2", border: "#b89b62" }), roughness: 0.9 }),
  };
}
