import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { mulberry32 } from "../utils/noise.js";
import { smoothstep, clamp } from "../utils/math.js";
import { WORLD, RIVER_BED } from "../TerrainSystem.js";
import { terai as teraiW, desert as desertW } from "./Biomes.js";

const col = (g, c, jitter = 0, rnd = Math.random) => {
  const n = g.attributes.position.count, arr = new Float32Array(n * 3), base = new THREE.Color(c), t = new THREE.Color();
  for (let i = 0; i < n; i++) { t.copy(base).offsetHSL(0, 0, (rnd() - 0.5) * jitter); arr.set([t.r, t.g, t.b], i * 3); }
  g.setAttribute("color", new THREE.BufferAttribute(arr, 3)); return g;
};
const prep = g => { g = g.index ? g.toNonIndexed() : g; g.deleteAttribute("uv"); return g; };
const hash = (x, y, z, k) => { const v = Math.sin(x * 127.1 + y * 311.7 + z * 74.7 + k * 19.3) * 43758.5453; return v - Math.floor(v) - 0.5; };
// position-hashed jitter: shared vertices move together, so meshes never tear
const wobble = (g, amt) => { const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i); const k = Math.round(x * 1e4) / 1e4, l = Math.round(y * 1e4) / 1e4, m = Math.round(z * 1e4) / 1e4; p.setXYZ(i, x + hash(k, l, m, 1) * amt, y + hash(k, l, m, 2) * amt * 0.6, z + hash(k, l, m, 3) * amt); } g.computeVertexNormals(); return g; };

/** Unit-height species geometries (vertex coloured). */
function speciesGeometries() {
  const r = mulberry32(5);
  const out = {};
  // Himalayan pine / deodar
  {
    const parts = [col(prep(new THREE.CylinderGeometry(0.018, 0.035, 0.35, 6).translate(0, 0.17, 0)), 0x4a3424, 0.1, r)];
    const tiers = 5;
    for (let k = 0; k < tiers; k++) {
      const y = 0.18 + k * 0.16, rad = 0.26 * (1 - k / (tiers + 0.6)) + 0.03, h = 0.3;
      const c = new THREE.Color(0x24452a).offsetHSL(0, 0, k * 0.025);
      parts.push(col(prep(wobble(new THREE.ConeGeometry(rad, h, 9, 1, true).translate(0, y + h / 2, 0), 0.03, r)), c, 0.08, r));
    }
    out.pine = mergeGeometries(parts);
  }
  // broadleaf (sal / chilaune) and rhododendron (laligurans, Nepal's national flower)
  for (const kind of ["broad", "rhodo"]) {
    const parts = [col(prep(new THREE.CylinderGeometry(0.03, 0.05, 0.45, 6).translate(0, 0.22, 0)), 0x4b3626, 0.1, r)];
    const blobs = kind === "broad" ? 5 : 6;
    for (let k = 0; k < blobs; k++) {
      const a = (k / blobs) * Math.PI * 2, rr = k === 0 ? 0 : 0.17;
      const s = k === 0 ? 0.3 : 0.2 + r() * 0.06;
      const g = prep(wobble(new THREE.IcosahedronGeometry(s, 1).translate(Math.cos(a) * rr, 0.62 + (k === 0 ? 0.12 : r() * 0.1), Math.sin(a) * rr), 0.07, r));
      const n = g.attributes.position.count, c = new Float32Array(n * 3), t = new THREE.Color();
      for (let i = 0; i < n; i++) {
        if (kind === "rhodo" && r() < 0.32) t.setHex(r() < 0.7 ? 0xc81e3a : 0xe8577a); else t.setHex(kind === "rhodo" ? 0x2f5a2a : 0x3e6b2c).offsetHSL(0, 0, (r() - 0.5) * 0.12);
        c.set([t.r, t.g, t.b], i * 3);
      }
      g.setAttribute("color", new THREE.BufferAttribute(c, 3)); parts.push(g);
    }
    out[kind] = mergeGeometries(parts);
  }
  // bamboo clump
  {
    const parts = [];
    for (let k = 0; k < 9; k++) {
      const a = r() * Math.PI * 2, d = r() * 0.08, h = 0.75 + r() * 0.25;
      const g = prep(new THREE.CylinderGeometry(0.008, 0.012, h, 5).translate(0, h / 2, 0));
      g.rotateZ((r() - 0.5) * 0.25); g.rotateX((r() - 0.5) * 0.25); g.translate(Math.cos(a) * d, 0, Math.sin(a) * d);
      parts.push(col(g, 0x5f7a2e, 0.12, r));
      const leaf = prep(wobble(new THREE.ConeGeometry(0.09, 0.3, 6).rotateX(Math.PI).translate(Math.cos(a) * d * 2, h * 0.92, Math.sin(a) * d * 2), 0.06, r));
      parts.push(col(leaf, 0x4d7a2a, 0.1, r));
      const leaf2 = prep(wobble(new THREE.ConeGeometry(0.07, 0.24, 6).rotateX(Math.PI).rotateZ(0.6).translate(Math.cos(a) * d * 2 + 0.05, h * 0.7, Math.sin(a) * d * 2), 0.05, r));
      parts.push(col(leaf2, 0x557f2c, 0.1, r));
    }
    out.bamboo = mergeGeometries(parts);
  }
  // shrub / juniper
  {
    const parts = [];
    for (let k = 0; k < 3; k++) parts.push(col(prep(wobble(new THREE.IcosahedronGeometry(0.32 + r() * 0.12, 1).translate((r() - 0.5) * 0.4, 0.22, (r() - 0.5) * 0.4), 0.08, r)), 0x3f5e2b, 0.12, r));
    out.bush = mergeGeometries(parts);
  }
  // rock
  {
    const g0 = new THREE.IcosahedronGeometry(0.5, 1);
    const p = g0.attributes.position;
    for (let i = 0; i < p.count; i++) { const v = new THREE.Vector3().fromBufferAttribute(p, i); const k = 0.75 + Math.sin(v.x * 7) * 0.1 + Math.cos(v.z * 9 + v.y * 4) * 0.12; p.setXYZ(i, v.x * k, v.y * k * 0.7, v.z * k); }
    const g = prep(g0); g.computeVertexNormals();
    out.rock = col(g, 0x7a756d, 0.18, r);
  }
  // grass tuft (three crossed blades, tip lighter)
  {
    const parts = [];
    for (let k = 0; k < 3; k++) {
      const g = new THREE.PlaneGeometry(0.5, 1, 1, 2).translate(0, 0.5, 0);
      const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i); p.setX(i, p.getX(i) * (1 - y * 0.85)); }
      g.rotateY((k / 3) * Math.PI);
      const n = p.count, c = new Float32Array(n * 3), t = new THREE.Color();
      for (let i = 0; i < n; i++) { t.setHex(0x3c5f22).lerp(new THREE.Color(0xa5b85a), p.getY(i)); c.set([t.r, t.g, t.b], i * 3); }
      g.setAttribute("color", new THREE.BufferAttribute(c, 3)); g.deleteAttribute("uv");
      parts.push(g.toNonIndexed());
    }
    out.grass = mergeGeometries(parts);
  }
  // wildflowers
  {
    const parts = [];
    for (let k = 0; k < 5; k++) {
      const g = prep(new THREE.IcosahedronGeometry(0.06, 0).translate((r() - 0.5) * 0.6, 0.25 + r() * 0.15, (r() - 0.5) * 0.6));
      parts.push(col(g, [0xf2c94c, 0xb57edc, 0xf4f1ea, 0xe8577a, 0xf2994a][k], 0.05, r));
      parts.push(col(prep(new THREE.CylinderGeometry(0.006, 0.006, 0.3, 3).translate(g.boundingSphere ? 0 : 0, 0.15, 0)), 0x4b6b2a, 0, r));
    }
    out.flowers = mergeGeometries(parts);
  }
  return out;
}

function foliageMaterial(uniforms, sway) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.88, metalness: 0, envMapIntensity: 0.5, side: sway > 1 ? THREE.DoubleSide : THREE.FrontSide });
  m.onBeforeCompile = sh => {
    sh.uniforms.uTime = uniforms.uTime; sh.uniforms.uWind = uniforms.uWind;
    sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nuniform float uTime; uniform float uWind;")
      .replace("#include <begin_vertex>", `#include <begin_vertex>
        #ifdef USE_INSTANCING
          float ph = instanceMatrix[3].x * 0.13 + instanceMatrix[3].z * 0.09;
        #else
          float ph = 0.0;
        #endif
        float sw = max(position.y, 0.0) * ${sway.toFixed(2)};
        transformed.x += sin(uTime * 1.3 + ph) * 0.03 * sw * uWind;
        transformed.z += cos(uTime * 1.1 + ph * 1.3) * 0.022 * sw * uWind;`);
  };
  m.customProgramCacheKey = () => "kk-foliage-" + sway;
  return m;
}

/**
 * Biome-driven scattering into 800 m cells (frustum culled, distance culled).
 * Species: pine, broadleaf, rhododendron, bamboo, shrubs, rocks, grass, wildflowers.
 */
export class Vegetation {
  constructor(terrain, road, preset) {
    this.terrain = terrain; this.road = road; this.preset = preset;
    this.uniforms = { uTime: { value: 0 }, uWind: { value: 1 } };
    this.geos = speciesGeometries();
    this.mats = {
      tree: foliageMaterial(this.uniforms, 0.6), bamboo: foliageMaterial(this.uniforms, 1.2), grass: foliageMaterial(this.uniforms, 3),
      rock: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, metalness: 0, envMapIntensity: 0.4 }),
    };
    this.group = new THREE.Group(); this.group.name = "vegetation";
    this.cells = []; this.grassCells = [];
    this.excl = []; // exclusion circles {x, z, r} (buildings, plazas)
  }

  exclude(x, z, r) { this.excl.push({ x, z, r }); }
  excluded(x, z) { for (const e of this.excl) if ((x - e.x) ** 2 + (z - e.z) ** 2 < e.r * e.r) return true; return false; }

  /** returns { type, scale } or null for a candidate point */
  pick(x, z, h, slope, dRoad, rnd) {
    const p = clamp((120 - z) / 3150, 0, 1);
    if (h < RIVER_BED + 3 && Math.abs(z - this.terrain.riverZ(x)) < 230) return null;
    const snowLine = this.terrain.uniforms ? this.terrain.uniforms.uSnowLine.value : 470;
    if (h > snowLine - 20) return rnd() < 0.18 ? { t: "rock", s: 0.8 + rnd() * 3.2 } : null;
    const dV = Math.hypot(x - this.terrain.village.x, z - this.terrain.village.y);
    const n = this.terrain.n3(x / 140, z / 140) * 0.5 + 0.5; // forest patches
    const steep = slope > 0.62;
    if (steep) return rnd() < 0.3 ? { t: "rock", s: 0.6 + rnd() * 2.6 } : null;
    const alt = h;
    // village terraces: mostly open fields, bamboo & a few trees at the edges
    if (dV < 250) {
      if (dV < 120) return null;
      const u = rnd();
      if (u < 0.12) return { t: "bamboo", s: 6 + rnd() * 5 };
      if (u < 0.2) return { t: "broad", s: 7 + rnd() * 5 };
      if (u < 0.26) return { t: "bush", s: 1 + rnd() };
      return null;
    }
    const forest = smoothstep(0.35, 0.65, n);
    // Mustang desert: almost bare — scattered junipers, thorny shrubs and boulders; poplars only by water
    const dw = desertW(z);
    if (dw > 0.5 || (dw > 0 && rnd() < dw)) {
      const u = rnd();
      if (u < 0.035) return { t: "bush", s: 0.8 + rnd() * 1.4 };
      if (u < 0.05 && dRoad < 260) return { t: "pine", s: 4 + rnd() * 3 };
      if (u < 0.12) return { t: "rock", s: 0.6 + rnd() * 3.4 };
      return null;
    }
    // Terai: sal forest patches, mango & bamboo groves, open paddy plains near the road
    const tw = teraiW(z);
    if (tw > 0.5 || (tw > 0 && rnd() < tw)) {
      const u = rnd(), open = 1 - smoothstep(60, 420, dRoad) * 0.65;
      if (u < (0.55 * forest + 0.08) * (1 - open * 0.75)) return rnd() < 0.8 ? { t: "broad", s: 11 + rnd() * 9 } : { t: "bamboo", s: 8 + rnd() * 5 };
      if (u < 0.07 + 0.05 * forest) return { t: "broad", s: 7 + rnd() * 6 };
      if (u < 0.1) return { t: "bush", s: 1 + rnd() * 1.4 };
      return null;
    }
    if (alt < 120) { // foothills: broadleaf + rhododendron, bamboo near water
      const u = rnd();
      if (u < 0.45 * forest + 0.05) return rnd() < 0.45 ? { t: "rhodo", s: 5 + rnd() * 4 } : { t: "broad", s: 8 + rnd() * 7 };
      if (u < 0.6 && h < 40) return { t: "bamboo", s: 7 + rnd() * 5 };
      if (u < 0.68) return { t: "bush", s: 1 + rnd() * 1.2 };
      if (u < 0.72) return { t: "rock", s: 0.4 + rnd() * 1.4 };
      return null;
    }
    if (alt < 300) { // alpine forest
      const u = rnd();
      const dense = 0.75 * forest + 0.12;
      if (u < dense) return rnd() < 0.84 ? { t: "pine", s: 11 + rnd() * 12 } : { t: "rhodo", s: 5 + rnd() * 4 };
      if (u < dense + 0.07) return { t: "rock", s: 0.6 + rnd() * 2 };
      if (u < dense + 0.12) return { t: "bush", s: 0.9 + rnd() };
      return null;
    }
    // high pass: thinning conifers, juniper shrubs, scree
    const u = rnd(), thin = 1 - smoothstep(300, snowLine - 40, alt);
    if (u < 0.35 * thin * forest) return { t: "pine", s: 7 + rnd() * 8 };
    if (u < 0.45) return { t: "bush", s: 0.6 + rnd() * 0.8 };
    if (u < 0.6) return { t: "rock", s: 0.6 + rnd() * 2.8 };
    return null;
  }

  *build() {
    const { minX, maxX, minZ, maxZ } = WORLD, C = 800;
    const density = this.preset.vegetation;
    const rnd = mulberry32(77);
    const cellsX = Math.ceil((maxX - minX) / C), cellsZ = Math.ceil((maxZ - minZ) / C);
    const total = cellsX * cellsZ; let done = 0;
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), sc = new THREE.Vector3(), ps = new THREE.Vector3(), cl = new THREE.Color();
    for (let cz = 0; cz < cellsZ; cz++) for (let cx = 0; cx < cellsX; cx++) {
      const x0 = minX + cx * C, z0 = minZ + cz * C;
      const lists = { pine: [], broad: [], rhodo: [], bamboo: [], bush: [], rock: [] };
      // denser sampling near the road where it's seen up close
      const N = Math.round(7600 * density);
      for (let k = 0; k < N; k++) {
        const x = x0 + rnd() * C, z = z0 + rnd() * C;
        const dRoad = this.road.approxDistance(x, z);
        if (dRoad > 700 && rnd() < 0.62) continue;
        if (dRoad < 7 || this.excluded(x, z)) continue;
        if (dRoad < 30) { const nr = this.road.nearest(x, z, 32); if (nr && nr.dist < this.road.width[nr.i] / 2 + 4) continue; }
        const h = this.terrain.height(x, z);
        const hx = this.terrain.heightRaw(x + 3, z), hz = this.terrain.heightRaw(x, z + 3), h0 = this.terrain.heightRaw(x, z);
        const slope = Math.min(1, Math.hypot(hx - h0, hz - h0) / 3 * 0.7);
        const o = this.pick(x, z, h, slope, dRoad, rnd); if (!o) continue;
        lists[o.t].push([x, h - (o.t === "rock" ? o.s * 0.25 : 0.15), z, o.s, rnd()]);
      }
      const group = new THREE.Group(); group.userData.center = new THREE.Vector3(x0 + C / 2, 0, z0 + C / 2);
      for (const t in lists) {
        const L = lists[t]; if (!L.length) continue;
        const mat = t === "rock" ? this.mats.rock : t === "bamboo" ? this.mats.bamboo : this.mats.tree;
        const inst = new THREE.InstancedMesh(this.geos[t], mat, L.length);
        L.forEach(([x, y, z, s, rr], i) => {
          e.set(t === "rock" ? rr * 3 : (rr - 0.5) * 0.06, rr * Math.PI * 2, t === "rock" ? rr * 2 : (rr - 0.5) * 0.06);
          q.setFromEuler(e); ps.set(x, y, z);
          sc.set(s * (0.85 + rr * 0.3), s * (t === "rock" ? 0.8 + rr * 0.6 : 1), s * (0.85 + (1 - rr) * 0.3));
          m4.compose(ps, q, sc); inst.setMatrixAt(i, m4);
          inst.setColorAt(i, cl.setHSL(0, 0, 0.82 + rr * 0.3));
        });
        inst.castShadow = t !== "bush" && t !== "rock"; inst.receiveShadow = true;
        inst.computeBoundingSphere(); inst.name = t;
        group.add(inst);
      }
      this.group.add(group); this.cells.push(group);
      done++; yield done / total;
    }
    if (this.preset.grass > 0) yield* this.buildGrass();
  }

  *buildGrass() {
    // grass & flowers in strips along the road (where the camera actually is)
    const rnd = mulberry32(91), step = 60, perStep = Math.round(260 * this.preset.grass);
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), sc = new THREE.Vector3(), ps = new THREE.Vector3(), cl = new THREE.Color();
    for (let s0 = 0; s0 < this.road.n; s0 += step * 4) {
      const grass = [], flowers = [];
      for (let s = s0; s < Math.min(this.road.n, s0 + step * 4); s += step) {
        for (let k = 0; k < perStep; k++) {
          const i = Math.min(this.road.n - 1, Math.floor(s + rnd() * step)), i3 = i * 3;
          const side = rnd() < 0.5 ? -1 : 1, lat = side * (this.road.width[i] / 2 + 2.2 + rnd() * 26);
          const x = this.road.pos[i3] + this.road.right[i3] * lat + (rnd() - 0.5) * 4, z = this.road.pos[i3 + 2] + this.road.right[i3 + 2] * lat + (rnd() - 0.5) * 4;
          const h = this.terrain.height(x, z);
          if (h > 330 || (h < RIVER_BED + 4 && Math.abs(z - this.terrain.riverZ(x)) < 230) || this.excluded(x, z) || desertW(z) > rnd() * 1.4) continue;
          (rnd() < 0.08 && h < 200 ? flowers : grass).push([x, h - 0.05, z, rnd()]);
        }
      }
      const group = new THREE.Group();
      for (const [L, geo, scale] of [[grass, this.geos.grass, 0.55], [flowers, this.geos.flowers, 1]]) {
        if (!L.length) continue;
        const inst = new THREE.InstancedMesh(geo, this.mats.grass, L.length);
        L.forEach(([x, y, z, rr], i) => { e.set(0, rr * 6.28, 0); q.setFromEuler(e); ps.set(x, y, z); sc.setScalar(scale * (0.6 + rr * 0.8)); m4.compose(ps, q, sc); inst.setMatrixAt(i, m4); inst.setColorAt(i, cl.setHSL(0.0, 0, 0.75 + rr * 0.4)); });
        inst.computeBoundingSphere(); inst.receiveShadow = true; group.add(inst);
      }
      const i3 = Math.min(this.road.n - 1, s0 + step * 2) * 3;
      group.userData.center = new THREE.Vector3(this.road.pos[i3], 0, this.road.pos[i3 + 2]);
      this.group.add(group); this.grassCells.push(group);
      yield s0 / this.road.n;
    }
  }

  update(dt, time, camPos, wind = 1) {
    this.uniforms.uTime.value = time; this.uniforms.uWind.value = wind;
    const far = this.preset.vegetation >= 1 ? 2300 : this.preset.vegetation > 0.5 ? 1700 : 1150;
    for (const c of this.cells) { const d = Math.hypot(camPos.x - c.userData.center.x, camPos.z - c.userData.center.z); c.visible = d < far + 570; }
    for (const c of this.grassCells) { const d = Math.hypot(camPos.x - c.userData.center.x, camPos.z - c.userData.center.z); c.visible = d < 320; }
  }

  setSeasonTint(hex) { this.mats.tree.color.setHex(hex); this.mats.bamboo.color.setHex(hex); this.mats.grass.color.setHex(hex); }

  dispose() { Object.values(this.geos).forEach(g => g.dispose()); Object.values(this.mats).forEach(m => m.dispose()); }
}
