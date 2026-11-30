import * as THREE from "three";
import { mulberry32 } from "../utils/noise.js";
import { Builder } from "./Builder.js";

/**
 * A Newar / hill village built procedurally around the road:
 * brick houses with carved windows, whitewashed hill houses, a three-tier
 * pagoda temple, a stupa with Buddha eyes, a chautara (resting platform
 * under a pipal tree), a roadside tea shop, stone steps and prayer flags.
 */
export function buildVillage(env) {
  const { terrain, road, mats } = env;
  const B = new Builder(), rnd = mulberry32(404);
  const V = terrain.village;
  const placed = [];
  const free = (x, z, r) => placed.every(p => (p.x - x) ** 2 + (p.z - z) ** 2 > (p.r + r) ** 2);
  const facing = (x, z) => { const nr = road.nearest(x, z, 300); if (!nr) return 0; const i3 = nr.i * 3; return Math.atan2(road.pos[i3] - x, road.pos[i3 + 2] - z); };
  const tmp = {};
  const roadClear = (x, z, r) => { const nr = road.nearest(x, z, r + 12, tmp); return !nr || nr.dist > road.width[nr.i] / 2 + r + 2.5; };

  // --- landmark positions (relative to the road through the village)
  const sV = road.sOf(V.x, V.y);
  const at = (ds, lat) => { const i = Math.max(0, Math.min(road.n - 1, sV + ds)), i3 = i * 3; return new THREE.Vector3(road.pos[i3] + road.right[i3] * lat, 0, road.pos[i3 + 2] + road.right[i3 + 2] * lat); };
  const templePos = at(-25, 24), stupaPos = at(55, -48), teaPos = at(-70, -10.5), chautaraPos = at(20, 15), shikharaPos = at(-5, -24), dharaPos = at(-60, 17);
  for (const p of [templePos, stupaPos, teaPos, chautaraPos, shikharaPos, dharaPos]) p.y = terrain.height(p.x, p.z);
  placed.push({ x: templePos.x, z: templePos.z, r: 13 }, { x: stupaPos.x, z: stupaPos.z, r: 16 }, { x: teaPos.x, z: teaPos.z, r: 6 }, { x: chautaraPos.x, z: chautaraPos.z, r: 7 }, { x: shikharaPos.x, z: shikharaPos.z, r: 9 }, { x: dharaPos.x, z: dharaPos.z, r: 6 });
  env.vegetation.exclude(templePos.x, templePos.z, 16); env.vegetation.exclude(stupaPos.x, stupaPos.z, 20); env.vegetation.exclude(chautaraPos.x, chautaraPos.z, 6);

  // --- houses on the terraces
  let houses = 0;
  for (let k = 0; k < 1400 && houses < 42; k++) {
    const a = rnd() * Math.PI * 2, d = 16 + Math.sqrt(rnd()) * 115;
    const x = V.x + Math.cos(a) * d, z = V.y + Math.sin(a) * d * 1.3;
    const w = 6 + rnd() * 3, dp = 5.5 + rnd() * 2.5, r = Math.max(w, dp) * 0.62;
    if (!free(x, z, r + 1.5) || !roadClear(x, z, r)) continue;
    // reject steep spots
    const h0 = terrain.height(x, z), h1 = terrain.height(x + w / 2, z + dp / 2), h2 = terrain.height(x - w / 2, z - dp / 2);
    if (Math.abs(h1 - h2) > 3.2) continue;
    placed.push({ x, z, r }); env.vegetation.exclude(x, z, r + 2);
    const y = Math.min(h0, h1, h2) - 0.2, ry = facing(x, z);
    house(B, B.mat(null, x, y, z, 0, ry, 0), { w, d: dp, floors: rnd() < 0.55 ? 3 : 2, style: rnd() < 0.5 ? "newari" : "hill", roof: rnd() < 0.5 ? "tin" : rnd() < 0.6 ? "tile" : "slate", rnd });
    houses++;
  }

  // --- pagoda temple (three-tier)
  {
    const p = templePos, m = B.mat(null, p.x, p.y - 0.4, p.z, 0, facing(p.x, p.z), 0);
    for (let k = 0; k < 4; k++) B.box("stone", m, 11 - k * 1.6, 0.8, 11 - k * 1.6, 0, 0.4 + k * 0.8, 0);
    B.box("brick", m, 4.6, 4.2, 4.6, 0, 3.2 + 2.1, 0);
    for (const s of [-1, 1]) B.box("wood", m, 1.3, 2.6, 0.35, s * 0, 3.2 + 1.3, 2.35 * s); // doors front/back
    for (let t = 0; t < 3; t++) {
      const yb = 7.4 + t * 2.9, size = 9.2 - t * 2.3;
      B.box("wood", m, size * 0.62, 0.3, size * 0.62, 0, yb - 0.2, 0);
      B.pyramid("tile", m, size, size, 1.9, 0, yb, 0);
      if (t < 2) B.box("brick", m, size * 0.42, 1.2, size * 0.42, 0, yb + 1.7, 0);
      for (let s = 0; s < 8; s++) { const a = (s / 8) * Math.PI * 2; B.box("wood", m, 0.14, 1.6, 0.14, Math.cos(a) * size * 0.3, yb - 0.9, Math.sin(a) * size * 0.3, Math.sin(a) * 0.6, 0, -Math.cos(a) * 0.6); } // struts
    }
    B.cyl("gold", m, 0.05, 0.38, 1.4, 12, 0, 16.7, 0); B.add("gold", new THREE.SphereGeometry(0.28, 14, 10), B.mat(m, 0, 17.5, 0));
    B.cyl("gold", m, 0.32, 0.32, 0.08, 12, 0, 16.0, 0);
    env.landmarks.push({ id: "temple", label: "Pagoda temple", pos: new THREE.Vector3(p.x, p.y + 10, p.z), radius: 9, dest: "roots" });
  }

  // --- stupa with Buddha eyes
  {
    const p = stupaPos, m = B.mat(null, p.x, p.y - 0.6, p.z, 0, facing(p.x, p.z), 0);
    for (let k = 0; k < 3; k++) B.box("white", m, 16 - k * 2.6, 1.0, 16 - k * 2.6, 0, 0.5 + k, 0);
    B.add("white", new THREE.SphereGeometry(5.2, 40, 20, 0, Math.PI * 2, 0, Math.PI / 2), B.mat(m, 0, 3, 0));
    B.box("white", m, 2.6, 0.25, 2.6, 0, 8.3, 0);
    // harmika with eyes on four faces
    const eyes = new THREE.Mesh(new THREE.BoxGeometry(2.3, 2.0, 2.3), [mats.eyes, mats.eyes, mats.gold, mats.gold, mats.eyes, mats.eyes]);
    eyes.applyMatrix4(B.mat(m, 0, 9.4, 0)); eyes.castShadow = true; env.group.add(eyes);
    for (let r = 0; r < 13; r++) B.cyl("gold", m, 1.05 - r * 0.07, 1.12 - r * 0.07, 0.3, 16, 0, 10.6 + r * 0.32, 0);
    B.cyl("gold", m, 1.4, 1.2, 0.25, 18, 0, 15, 0); B.cyl("gold", m, 0.05, 0.35, 1.5, 10, 0, 15.9, 0);
    // flags radiating from the spire
    const top = new THREE.Vector3(0, 15.3, 0).applyMatrix4(m);
    for (let k = 0; k < 10; k++) {
      const a = (k / 10) * Math.PI * 2, gx = p.x + Math.cos(a) * 15, gz = p.z + Math.sin(a) * 15;
      env.flagLines.push({ a: top.clone(), b: new THREE.Vector3(gx, terrain.height(gx, gz) + 1.6, gz), sag: 1.2 });
    }
    env.landmarks.push({ id: "stupa", label: "Stupa", pos: new THREE.Vector3(p.x, p.y + 8, p.z), radius: 9, dest: "roots" });
  }

  // --- chautara: stone resting platform around a pipal tree
  {
    const p = chautaraPos, m = B.mat(null, p.x, p.y - 0.3, p.z, 0, facing(p.x, p.z), 0);
    B.box("stone", m, 6.5, 1.1, 6.5, 0, 0.55, 0); B.box("stone", m, 7, 0.2, 7, 0, 1.15, 0);
    B.cyl("bark", m, 0.45, 0.7, 5, 10, 0, 3.5, 0);
    for (let k = 0; k < 7; k++) { const a = k * 0.9; B.add("leaf", new THREE.IcosahedronGeometry(2.6 + (k % 3) * 0.5, 1), B.mat(m, Math.cos(a) * 2.4, 7.5 + (k % 2) * 1.2, Math.sin(a) * 2.4)); }
    B.add("leaf", new THREE.IcosahedronGeometry(3.4, 1), B.mat(m, 0, 9.2, 0));
  }

  // --- roadside tea shop (चिया पसल)
  {
    const p = teaPos, ry = facing(p.x, p.z), m = B.mat(null, p.x, p.y - 0.2, p.z, 0, ry, 0);
    B.box("ochre", m, 5, 2.8, 4, 0, 1.4, -0.5); B.box("plaster", m, 5, 2.2, 4, 0, 3.9, -0.5);
    B.box("wood", m, 5.4, 0.18, 4.4, 0, 2.85, -0.5);
    B.gable("tin", m, 5, 4, 1.4, 0, 5.0, -0.5, 0.45);
    B.box("wood", m, 3.2, 2.2, 0.2, 0, 1.1, 1.52); // open counter frame
    B.box("cloth", m, 5.6, 0.06, 2.2, 0, 2.6, 2.6, -0.28); // awning
    for (const s of [-1, 1]) B.box("wood", m, 0.1, 2.5, 0.1, s * 2.6, 1.25, 3.6);
    B.box("wood", m, 2.4, 0.45, 0.6, 1.2, 0.45, 4.2); // bench
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 0.9), mats.sign); sign.applyMatrix4(B.mat(m, 0, 3.4, 1.53)); env.group.add(sign);
    env.landmarks.push({ id: "teashop", label: "Tea shop · चिया पसल", pos: new THREE.Vector3(p.x, p.y + 3, p.z), radius: 5, dest: "roots" });
  }

  // --- stone steps from the road up to the stupa
  {
    const a = at(55, -road.width[sV] / 2 - 1), b = stupaPos, n = 26;
    for (let k = 0; k < n; k++) {
      const t = k / n, x = a.x + (b.x - a.x) * t, z = a.z + (b.z - a.z) * t, y = terrain.height(x, z);
      B.box("stone", null, 2.2, 0.3, 1.4, x, y + 0.05, z, 0, Math.atan2(b.x - a.x, b.z - a.z), 0);
    }
  }

  // --- prayer flags strung across the road at both ends of the village + between houses
  for (const ds of [-110, 0, 95]) {
    const L = at(ds, -road.width[sV] / 2 - 4), R = at(ds, road.width[sV] / 2 + 4);
    L.y = terrain.height(L.x, L.z) + 7; R.y = terrain.height(R.x, R.z) + 7;
    env.flagLines.push({ a: L, b: R, sag: 1.5 }); env.poles.push(L, R);
  }
  for (let k = 0; k < 8; k++) {
    const p1 = placed[4 + Math.floor(rnd() * Math.max(1, placed.length - 4))], p2 = placed[4 + Math.floor(rnd() * Math.max(1, placed.length - 4))];
    if (!p1 || !p2 || p1 === p2) continue;
    const dd = Math.hypot(p1.x - p2.x, p1.z - p2.z); if (dd > 40 || dd < 10) continue;
    env.flagLines.push({ a: new THREE.Vector3(p1.x, terrain.height(p1.x, p1.z) + 7.5, p1.z), b: new THREE.Vector3(p2.x, terrain.height(p2.x, p2.z) + 7.5, p2.z), sag: 1.4 });
  }

  const group = B.build(mats);
  group.name = "village";
  env.group.add(group);
  env.villageAnchors = { templePos, stupaPos, teaPos, chautaraPos, shikharaPos, dharaPos };
  return group;
}

function house(B, m, { w, d, floors, style, roof, rnd }) {
  const fh = 2.7, H = floors * fh;
  for (let f = 0; f < floors; f++) {
    const key = style === "newari" ? "brick" : f === 0 ? "ochre" : "plaster";
    B.box(key, m, w, fh, d, 0, f * fh + fh / 2, 0);
    B.box("wood", m, w + 0.24, 0.2, d + 0.24, 0, (f + 1) * fh - 0.1, 0);
    // windows on front and back; carved lattice on top floor of Newari houses
    const nWin = Math.max(2, Math.floor(w / 2.4));
    for (const side of [1, -1]) for (let k = 0; k < nWin; k++) {
      const x = -w / 2 + (k + 0.5) * (w / nWin);
      if (f === 0 && side === 1 && k === Math.floor(nWin / 2)) { B.box("wood", m, 1.1, 2.1, 0.22, x, 1.05, side * (d / 2 + 0.05)); continue; } // door
      const big = style === "newari" && f === floors - 1;
      B.box("wood", m, big ? 1.5 : 1.0, big ? 1.4 : 1.15, 0.26, x, f * fh + 1.45, side * (d / 2 + 0.06));
      B.box("glow", m, big ? 1.1 : 0.7, big ? 1.0 : 0.85, 0.05, x, f * fh + 1.45, side * (d / 2 + 0.2));
      if (big) for (let l = -1; l <= 1; l++) B.box("wood", m, 0.05, 1.0, 0.06, x + l * 0.32, f * fh + 1.45, side * (d / 2 + 0.24));
    }
    for (const side of [1, -1]) B.box("wood", m, 0.26, 1.1, 0.9, side * (w / 2 + 0.06), f * fh + 1.45, 0);
  }
  if (style === "newari" && floors >= 2) { // balcony
    B.box("wood", m, w * 0.7, 0.15, 1.2, 0, fh * (floors - 1), d / 2 + 0.6);
    B.box("wood", m, w * 0.7, 0.8, 0.08, 0, fh * (floors - 1) + 0.45, d / 2 + 1.18);
  }
  const rkey = roof === "tin" ? (rnd() < 0.5 ? "tin" : "tinRed") : roof === "tile" ? "tile" : "slate";
  B.gable(rkey, m, w, d, 1.6 + rnd() * 0.6, 0, H, 0, 0.6);
  B.box("wood", m, w * 0.12, 0.6, 0.6, w * 0.3, H + 0.6, 0); // chimney/vent
}
