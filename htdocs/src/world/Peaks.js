import * as THREE from "three";
import { mulberry32, createNoise2D, fbm, ridged } from "../utils/noise.js";
import { smoothstep } from "../utils/math.js";

/* =========================================================
   The high Himalaya on the horizon.
   · a ring of distant ranges: broad pyramidal massifs with
     snow fields, rock faces and couloirs (not needles)
   · a hero massif to the north — an Everest-like pyramid
     with its neighbours, catching alpenglow at sunrise/sunset
   ========================================================= */

const SNOW = new THREE.Color(0.95, 0.97, 1.0), SNOW_SHADE = new THREE.Color(0.78, 0.84, 0.94);
const ROCK = new THREE.Color(0.24, 0.23, 0.24), ROCK_WARM = new THREE.Color(0.33, 0.29, 0.26), HAZE = new THREE.Color(0.45, 0.52, 0.62);

function shade(geo, snowAt, opts = {}) {
  geo.computeVertexNormals();
  const pos = geo.attributes.position, nor = geo.attributes.normal, n = createNoise2D(opts.seed || 3);
  const out = new Float32Array(pos.count * 3), c = new THREE.Color(), rock = new THREE.Color();
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i), ny = nor.getY(i);
    const nA = n(x / 160, z / 160) * 0.5 + 0.5, nB = n(x / 37 + 9, y / 23) * 0.5 + 0.5;
    const line = snowAt(x, z) + (nA - 0.5) * 260;
    // snow sticks to gentler faces; steep faces and rib lines stay as dark rock
    const snow = smoothstep(line - 60, line + 120, y) * smoothstep(0.32, 0.62, ny + (nB - 0.5) * 0.35);
    rock.copy(ROCK).lerp(ROCK_WARM, nA * 0.6).multiplyScalar(0.8 + nB * 0.45);
    c.copy(rock).lerp(SNOW_SHADE, smoothstep(0.2, 0.9, ny) * 0.25 * smoothstep(line - 400, line, y));
    c.lerp(SNOW, snow).lerp(SNOW_SHADE, snow * (1 - ny) * 0.5);
    c.lerp(HAZE, (1 - smoothstep(opts.hazeBase ?? 150, (opts.hazeBase ?? 150) + 500, y)) * 0.55);
    out.set([c.r, c.g, c.b], i * 3);
  }
  geo.setAttribute("color", new THREE.BufferAttribute(out, 3));
  return geo;
}

/** Distant ranges all around (a ring 6 km out; tallest to the north). */
export function buildBackdrop(seed = 13, quality = "high") {
  const r = mulberry32(seed), n = createNoise2D(seed + 4);
  const peaks = [];
  for (let i = 0; i < 44; i++) {
    const a = r() * Math.PI * 2, north = Math.max(0, -Math.sin(a)) ** 0.8;
    const h = 180 + north * (650 + r() * 1150) + r() * 240;
    peaks.push({ a, h, w: (0.09 + r() * 0.1) * (0.6 + h / 1500) });   // broad massifs: base half-width ≈ 0.7–1.2 × height
  }
  const angDist = (a, b) => { const d = Math.abs(a - b) % (Math.PI * 2); return d > Math.PI ? Math.PI * 2 - d : d; };
  const skyline = a => {
    let h = 150 + (fbm(n, Math.cos(a) * 4, Math.sin(a) * 4, 3) * 0.5 + 0.5) * 120;
    for (const p of peaks) { const t = 1 - angDist(a, p.a) / p.w; if (t > 0) h = Math.max(h, p.h * Math.pow(t, 1.12)); }
    return h + ridged(n, Math.cos(a) * 30, Math.sin(a) * 30, 3) * 40;
  };
  const SEG = quality === "low" ? 520 : 900, ROWS = quality === "low" ? 30 : 46, R = 6200, CZ = -1500;
  const g = new THREE.CylinderGeometry(R, R, 1, SEG, ROWS, true), pos = g.attributes.position, v = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    const a = Math.atan2(v.z, v.x), t = v.y + 0.5, top = skyline(a);
    // each column leans inward as it rises → pyramidal faces; ribs from ridged noise give couloirs
    const rib = ridged(n, Math.cos(a) * 60 + t * 3, Math.sin(a) * 60, 3);
    const y = -220 + Math.pow(t, 0.92) * (top + 220) + rib * 26 * Math.sin(t * Math.PI);
    const rr = R - t * (top + 220) * 0.62 + rib * 30;
    pos.setXYZ(i, Math.cos(a) * rr, y, Math.sin(a) * rr + CZ);
  }
  shade(g, () => 520, { seed: seed + 1, hazeBase: 80 });
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92, metalness: 0, side: THREE.BackSide, envMapIntensity: 0.45 });
  const m = new THREE.Mesh(g, mat); m.name = "backdrop";
  return m;
}

/** An Everest-like massif with two neighbours, standing north of the summit above the cloud sea. */
export function buildHeroMassif({ x = 900, z = -6900, scale = 1, seed = 21, quality = "high" } = {}) {
  const n = createNoise2D(seed), n2 = createNoise2D(seed + 7);
  const S = 7600 * scale, SEG = quality === "low" ? 130 : quality === "medium" ? 180 : 230, H = 2350 * scale;
  const peaks = [
    { x: 0, z: 0, h: H, r: 2300 * scale, ridges: [0.35, 2.4, 4.3], sharp: 1.6 },               // the main pyramid
    { x: 1350 * scale, z: 700 * scale, h: H * 0.82, r: 1500 * scale, ridges: [1.0, 3.0, 5.0], sharp: 1.25 },   // a Lhotse-like neighbour
    { x: -1500 * scale, z: 500 * scale, h: H * 0.66, r: 1700 * scale, ridges: [0.2, 1.9, 3.6], sharp: 1.2 },   // a long Nuptse-like wall
    { x: -2700 * scale, z: -300 * scale, h: H * 0.5, r: 1500 * scale, ridges: [0.8, 2.8], sharp: 1.15 },
    { x: 2800 * scale, z: -200 * scale, h: H * 0.48, r: 1400 * scale, ridges: [1.4, 3.9], sharp: 1.15 },
  ];
  const height = (px, pz) => {
    let h = 0;
    for (const p of peaks) {
      const dx = px - p.x, dz = pz - p.z, d = Math.hypot(dx, dz), a = Math.atan2(dz, dx);
      let lobe = 0; for (const ra of p.ridges) lobe = Math.max(lobe, Math.pow(Math.max(0, Math.cos(a - ra)), 10));
      const t = 1 - d / (p.r * (1 + 0.55 * lobe));
      if (t > 0) h = Math.max(h, p.h * Math.pow(t, p.sharp));
    }
    const k = h / H;
    h += ridged(n, px / 520, pz / 520, 5) * (50 + 170 * k * (1 - k * 0.6)) + fbm(n2, px / 160, pz / 160, 3) * 30 * k;
    return h - 120;
  };
  const g = new THREE.PlaneGeometry(S, S, SEG, SEG); g.rotateX(-Math.PI / 2);
  const pos = g.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const px = pos.getX(i), pz = pos.getZ(i);
    const edge = smoothstep(S * 0.5, S * 0.36, Math.max(Math.abs(px), Math.abs(pz)));   // sink the borders below the clouds
    pos.setY(i, height(px, pz) * edge - (1 - edge) * 200);
  }
  shade(g, () => 900 * scale, { seed: seed + 3, hazeBase: 250 });
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.88, metalness: 0, envMapIntensity: 0.5 });
  const m = new THREE.Mesh(g, mat); m.name = "hero-massif";
  m.position.set(x, 180, z);
  m.rotation.y = 0.35;
  return m;
}
