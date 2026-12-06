import * as THREE from "three";
import { createNoise2D, fbm, ridged } from "./utils/noise.js";
import { clamp, lerp, smoothstep } from "./utils/math.js";
import { FLAG_BRIDGE } from "./RoadSystem.js";
import { terai as teraiW, desert as desertW, BIOME_GLSL } from "./world/Biomes.js";

export const WORLD = { minX: -1400, maxX: 1400, minZ: -4200, maxZ: 400, chunk: 400 };
export const RIVER_BED = 6;
export const CLOUD_SEA_Y = 300;

/** Seasonal palettes — swapped through uniforms, no regeneration needed. */
export const SEASONS = {
  monsoon: { grassA: 0x4f7a2c, grassB: 0x6f9a3a, forest: 0x2f4f26, dry: 0x8a8a52, rock: 0x6b665f, snow: 0xf4f6fa, field1: 0x6f9440, field2: 0x8f9a4e, field3: 0x58803a, gravel: 0x8f8272, snowLine: 470, foliage: 0xffffff },
  autumn: { grassA: 0x8a8a3f, grassB: 0xa58b47, forest: 0x445a2c, dry: 0xa48655, rock: 0x726a60, snow: 0xf4f6fa, field1: 0xc9a64a, field2: 0xd8b85c, field3: 0x9c8a3a, gravel: 0x96887a, snowLine: 430, foliage: 0xffe2b8 },
  winter: { grassA: 0x7e8457, grassB: 0x8f8f68, forest: 0x34452e, dry: 0x9c9988, rock: 0x6e6c6a, snow: 0xf7f9fc, field1: 0x9c9670, field2: 0xa9a283, field3: 0x86865e, gravel: 0x9a958d, snowLine: 250, foliage: 0xd7e0d0 },
};

export class TerrainSystem {
  constructor(road, { seed = 7, quality = "medium" } = {}) {
    this.road = road;
    this.n1 = createNoise2D(seed); this.n2 = createNoise2D(seed + 11); this.n3 = createNoise2D(seed + 23); this.n4 = createNoise2D(seed + 41);
    this.village = new THREE.Vector2(-80, -640);
    this.summit = new THREE.Vector2(20, -3030);
    this.tmp = {};
    this.flats = []; // { x, z, r, y, fall } building pads cut into the slope
    this.chunks = [];
    this.queue = [];
    this.group = new THREE.Group(); this.group.name = "terrain";
    this.setQuality(quality);
  }

  setQuality(q) {
    this.quality = q;
    this.lods = q === "high" ? [128, 64, 26] : q === "medium" ? [96, 48, 20] : [56, 28, 12];
    this.lodDist = q === "high" ? [900, 2100] : q === "medium" ? [750, 1800] : [520, 1400];
  }

  riverZ(x) { return -1205 + 46 * Math.sin(x / 190 + 0.6) + 18 * Math.sin(x / 63); }

  /** Natural terrain (no road blending). */
  heightRaw(x, z) {
    const p = clamp((120 - z) / 3150, 0, 1);
    const n1 = fbm(this.n1, x / 540, z / 540, 5);
    const r1 = ridged(this.n2, x / 360 + 3.1, z / 360 - 1.7, 5);
    const dRoad = this.road.approxDistance(x, z);
    const valley = smoothstep(30, 620, dRoad);
    let h = 10 + p * 352;
    h += n1 * (14 + 36 * p) + (r1 - 0.4) * 22 * (0.4 + p);
    h += valley * (55 + 360 * p) * (0.5 + 0.55 * r1) + valley * valley * 120 * fbm(this.n3, x / 900, z / 900, 3);
    // Terai: flat alluvial plain (paddies, sal forest), the Chure hills rising only far from the road
    const tw = teraiW(z);
    if (tw > 0) {
      const chure = smoothstep(650, 1350, dRoad);
      const plain = 11.5 + n1 * 1.8 + fbm(this.n3, x / 260, z / 260, 2) * 1.4 + chure * (40 + 170 * (0.5 + 0.5 * r1));
      h = lerp(h, plain, tw);
    }
    // Mustang: wind-carved layered cliffs and flat-topped mesas away from the road
    const dw = desertW(z);
    if (dw > 0) {
      const step = 7 + 9 * (fbm(this.n4, x / 330, z / 330, 2) * 0.5 + 0.5), k = h / step, f = k - Math.floor(k);
      const layered = (Math.floor(k) + smoothstep(0.45, 0.95, f)) * step;
      h = lerp(h, layered, dw * 0.32 * smoothstep(40, 160, dRoad) * smoothstep(-0.2, 0.5, this.n3(x / 520, z / 520)));
      h += dw * smoothstep(80, 300, dRoad) * ridged(this.n2, x / 120, z / 120, 3) * 18;
    }

    // the cloud basin north of the pass: lower land the cloud sea can fill
    const basin = smoothstep(-2900, -3060, z) * (1 - smoothstep(-3600, -3800, z));
    if (basin > 0) h = lerp(h, 215 + n1 * 50 + r1 * 30, basin * smoothstep(60, 260, Math.hypot(x - this.summit.x, z - this.summit.y)));
    // summit: drop everything around it below the cloud sea so the peak stands alone
    const dS = Math.hypot(x - this.summit.x, z - this.summit.y);
    const clear = (1 - smoothstep(1100, 1900, dS)) * smoothstep(-2480, -2760, z);
    if (clear > 0) h = lerp(h, Math.min(h, 225 + n1 * 45 + r1 * 30), clear);
    // great Himalayan range to the north (rises out of the clouds)
    const north = smoothstep(-3750, -4180, z);
    // beyond the pass the land falls away under the sea of clouds; only a few summits break through (the great peaks stand further north)
    if (north > 0) { const m = fbm(this.n4, x / 900, z / 900, 3) * 0.5 + 0.5, rg = ridged(this.n4, x / 420, z / 420, 5); h = lerp(h, 200 + 240 * Math.pow(m, 2.2) + 70 * rg, north); }
    h = Math.max(h, 374 - Math.max(0, dS - 34) * 0.95 + n1 * 6);

    // river gorge
    const dz = Math.abs(z - this.riverZ(x));
    if (dz < 190) {
      const g = 1 - smoothstep(18, 150, dz);
      const bed = RIVER_BED + Math.max(0, dz - 12) * 0.25 + n1 * 2;
      h = lerp(h, bed, Math.pow(g, 0.55));
    }
    // village terraces
    const dV = Math.hypot(x - this.village.x, z - this.village.y);
    if (dV < 340) {
      const m = 1 - smoothstep(130, 290, dV);
      const flat = lerp(h, 34 + (h - 34) * 0.55, m);
      const step = 3.1, k = flat / step, f = k - Math.floor(k);
      const terr = (Math.floor(k) + smoothstep(0.78, 1, f)) * step;
      h = lerp(flat, terr, m * 0.92);
    }
    return h;
  }

  /** Terrain including road cut-and-fill, used by meshes and object placement. */
  height(x, z) {
    let raw = this.heightRaw(x, z);
    for (const f of this.flats) { const d = Math.hypot(x - f.x, z - f.z); if (d < f.r + f.fall) raw = lerp(raw, f.y, 1 - smoothstep(f.r, f.r + f.fall, d)); }
    if (this.road.approxDistance(x, z) > 70) return raw;
    const nr = this.road.nearest(x, z, 72, this.tmp); if (!nr) return raw;
    const i = nr.i, hw = this.road.width[i] / 2;
    const ry = this.road.surfaceY(i, nr.lateral) - 0.55;
    if (this.road.flags[i] & FLAG_BRIDGE) return Math.min(raw, ry - 3);
    const fall = clamp(12 + Math.abs(raw - ry) * 0.85, 12, 50);
    const t = 1 - smoothstep(hw + 3.4, hw + 3.4 + fall, nr.dist);
    return lerp(raw, ry, t);
  }

  /** Per-vertex data: moisture, terrace mask, field id, gravel */
  dataAt(x, z, h) {
    const moist = fbm(this.n3, x / 160, z / 160, 3) * 0.5 + 0.5;
    const dV = Math.hypot(x - this.village.x, z - this.village.y);
    let terr = (1 - smoothstep(110, 240, dV)) * smoothstep(-0.2, 0.4, this.n2(x / 90, z / 90));
    const tw = teraiW(z);
    if (tw > 0) terr = Math.max(terr, tw * (1 - smoothstep(300, 760, this.road.approxDistance(x, z))) * smoothstep(-0.35, 0.05, this.n2(x / 140, z / 140)) * (h < 24 ? 1 : 0));
    const field = (this.n4(Math.floor(x / 26) * 0.37, Math.floor(z / 18) * 0.41) * 0.5 + 0.5);
    let gravel = 0;
    if (this.road.approxDistance(x, z) < 20) {
      const nr = this.road.nearest(x, z, 22, this.tmp);
      if (nr) { const hw = this.road.width[nr.i] / 2; gravel = (1 - smoothstep(hw + 2, hw + 6, nr.dist)) * 0.85; }
    }
    if (h < RIVER_BED + 7 && Math.abs(z - this.riverZ(x)) < 230) gravel = Math.max(gravel, 1 - smoothstep(RIVER_BED + 2, RIVER_BED + 7, h));
    return [moist, terr, field, gravel];
  }

  /* ---------------- material ---------------- */
  createMaterial(noiseTex) {
    const u = (this.uniforms = {
      uNoise: { value: noiseTex },
      uGrassA: { value: new THREE.Color() }, uGrassB: { value: new THREE.Color() }, uForest: { value: new THREE.Color() },
      uDry: { value: new THREE.Color() }, uRock: { value: new THREE.Color() }, uSnow: { value: new THREE.Color() },
      uField1: { value: new THREE.Color() }, uField2: { value: new THREE.Color() }, uField3: { value: new THREE.Color() },
      uGravel: { value: new THREE.Color() }, uSnowLine: { value: 470 }, uWet: { value: 0 },
      uSandA: { value: new THREE.Color(0xbf8a55) }, uSandB: { value: new THREE.Color(0x9b5a3c) }, uSandC: { value: new THREE.Color(0xcdb48a) },
    });
    this.setSeason("monsoon");
    const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.95, metalness: 0, envMapIntensity: 0.55 });
    mat.onBeforeCompile = sh => {
      Object.assign(sh.uniforms, u);
      sh.vertexShader = sh.vertexShader
        .replace("#include <common>", "#include <common>\nattribute vec4 aData; varying vec4 vData; varying vec3 vTW; varying vec3 vTN;")
        .replace("#include <fog_vertex>", "#include <fog_vertex>\nvData = aData; vTW = (modelMatrix * vec4(transformed, 1.0)).xyz; vTN = normalize(mat3(modelMatrix) * objectNormal);");
      sh.fragmentShader = sh.fragmentShader
        .replace("#include <common>", `#include <common>
          uniform sampler2D uNoise; uniform vec3 uGrassA, uGrassB, uForest, uDry, uRock, uSnow, uField1, uField2, uField3, uGravel;
          uniform float uSnowLine, uWet; uniform vec3 uSandA, uSandB, uSandC; varying vec4 vData; varying vec3 vTW; varying vec3 vTN;
          ${BIOME_GLSL}`)
        .replace("#include <color_fragment>", `
          float nA = texture2D(uNoise, vTW.xz * 0.0045).r;
          float nB = texture2D(uNoise, vTW.xz * 0.041).g;
          float nC = texture2D(uNoise, vTW.xz * 0.23).b;
          float slope = 1.0 - clamp(vTN.y, 0.0, 1.0);
          float h = vTW.y;
          vec3 col = mix(uGrassA, uGrassB, clamp(vData.x + (nA - 0.5) * 0.6, 0.0, 1.0));
          col = mix(col, uForest, smoothstep(110.0, 210.0, h + nA * 60.0) * 0.75);
          col = mix(col, uDry, smoothstep(250.0, 360.0, h + nA * 50.0));
          // meadow variation: darker hollows, sunlit tops, worn earth patches
          col *= 0.8 + nB * 0.35;
          col = mix(col, col * vec3(0.72, 0.8, 0.62), smoothstep(0.55, 0.75, vData.x) * 0.6);
          col = mix(col, vec3(0.42, 0.34, 0.24), smoothstep(0.62, 0.8, nA * 0.6 + nC * 0.4) * 0.45 * (1.0 - vData.y));
          // terraced fields around the village
          float fid = vData.z;
          vec3 field = fid < 0.33 ? uField1 : (fid < 0.66 ? uField2 : uField3);
          field *= 0.8 + nB * 0.3 + nC * 0.1;
          col = mix(col, field, vData.y * 0.85 * (1.0 - smoothstep(0.32, 0.5, slope)));
          // exposed rock on steep slopes
          float rockMask = smoothstep(0.34 + nB * 0.12, 0.55 + nB * 0.1, slope) * (1.0 - kkDesert(vTW.z) * 0.85);
          col = mix(col, uRock * (0.72 + nC * 0.5) * (0.86 + 0.14 * sin(h * 0.42 + nA * 9.0)) * mix(vec3(1.0), vec3(0.92, 0.95, 1.04), smoothstep(200.0, 600.0, h)), rockMask);
          // field bunds (earth ridges between paddies and terraces)
          vec2 fq = abs(fract(vTW.xz / vec2(26.0, 18.0)) - 0.5);
          float bund = smoothstep(0.455, 0.49, max(fq.x, fq.y));
          col = mix(col, vec3(0.36, 0.3, 0.2) * (0.9 + nB * 0.2), bund * vData.y * 0.55);
          // Terai: a few flooded paddies reflecting the sky, warmer lush greens
          float tw = kkTerai(vTW.z);
          float flood = step(fid, 0.24) * vData.y * tw * (1.0 - bund);
          col = mix(col, vec3(0.42, 0.55, 0.56) * (0.85 + nA * 0.2), flood * 0.55);
          col = mix(col, col * vec3(1.04, 1.06, 0.9), tw * 0.5);
          // Mustang desert: ochre & red layered cliffs, pale sand on the flats, dark varnish streaks
          float dw = kkDesert(vTW.z);
          if (dw > 0.001) {
            float warp = nA * 6.0 + nB * 2.0;
            float band = sin(h * 0.45 + vTW.x * 0.004 + warp) * 0.5 + 0.5;
            float fine = sin(h * 1.9 + warp * 2.0) * 0.5 + 0.5;
            vec3 cliff = mix(uSandA, uSandB, smoothstep(0.35, 0.92, band) * 0.65);
            cliff *= 0.88 + fine * 0.14;
            float flute = texture2D(uNoise, vec2((vTW.x + vTW.z) * 0.07, h * 0.012)).r;
            cliff *= 0.8 + flute * 0.32;
            vec3 flat_ = mix(uSandC, uSandA, 0.3 + nB * 0.45) * (0.86 + nC * 0.16);
            vec3 desertCol = mix(flat_, cliff, smoothstep(0.14, 0.4, slope + (nB - 0.5) * 0.15));
            desertCol = mix(desertCol, desertCol * vec3(0.8, 0.86, 0.62), smoothstep(0.62, 0.8, vData.x) * 0.22 * (1.0 - slope));
            col = mix(col, desertCol, dw);
            flood *= 0.0;
          }
          // gravel: road shoulders and riverbeds
          col = mix(col, uGravel * (0.85 + nC * 0.3), vData.w);
          // snow
          float sl = uSnowLine + (nA - 0.5) * 90.0;
          float snow = smoothstep(sl, sl + 45.0, h) * (1.0 - smoothstep(0.5, 0.78, slope + (nB - 0.5) * 0.2));
          col = mix(col, uSnow, snow);
          col *= 0.86 + nC * 0.22 + (nB - 0.5) * 0.12;
          diffuseColor.rgb *= col;`)
        .replace("#include <roughnessmap_fragment>", `#include <roughnessmap_fragment>
          roughnessFactor = mix(roughnessFactor, 0.55, snow * 0.6);
          roughnessFactor = mix(roughnessFactor, 0.35, uWet * (1.0 - snow));
          roughnessFactor = mix(roughnessFactor, 0.18, flood);`)
        .replace("#include <normal_fragment_maps>", `#include <normal_fragment_maps>
          // procedural detail normals: rock gets craggy, meadows get gentle undulation
          float dS1 = 0.028, dS2 = 0.13, dE = 0.5;
          float hC = texture2D(uNoise, vTW.xz * dS1).r + texture2D(uNoise, vTW.xz * dS2).g * 0.35;
          float hX = texture2D(uNoise, (vTW.xz + vec2(dE, 0.0)) * dS1).r + texture2D(uNoise, (vTW.xz + vec2(dE, 0.0)) * dS2).g * 0.35;
          float hZ = texture2D(uNoise, (vTW.xz + vec2(0.0, dE)) * dS1).r + texture2D(uNoise, (vTW.xz + vec2(0.0, dE)) * dS2).g * 0.35;
          vec3 pw = vec3(hC - hX, 0.0, hC - hZ) * (3.0 + rockMask * 16.0) * (1.0 - snow * 0.7);
          normal = normalize(normal + (viewMatrix * vec4(pw, 0.0)).xyz);`);
    };
    mat.customProgramCacheKey = () => "kk-terrain";
    this.material = mat;
    return mat;
  }

  setSeason(name) {
    const s = SEASONS[name] || SEASONS.monsoon, u = this.uniforms; if (!u) return;
    u.uGrassA.value.setHex(s.grassA); u.uGrassB.value.setHex(s.grassB); u.uForest.value.setHex(s.forest);
    u.uDry.value.setHex(s.dry); u.uRock.value.setHex(s.rock); u.uSnow.value.setHex(s.snow);
    u.uField1.value.setHex(s.field1); u.uField2.value.setHex(s.field2); u.uField3.value.setHex(s.field3);
    u.uGravel.value.setHex(s.gravel); u.uSnowLine.value = s.snowLine;
    this.season = name;
  }

  /* ---------------- chunks ---------------- */
  initChunks() {
    const { minX, maxX, minZ, maxZ, chunk } = WORLD;
    const nx = Math.ceil((maxX - minX) / chunk), nz = Math.ceil((maxZ - minZ) / chunk);
    for (let cz = 0; cz < nz; cz++) for (let cx = 0; cx < nx; cx++) {
      const x0 = minX + cx * chunk, z0 = minZ + cz * chunk;
      this.chunks.push({ cx, cz, x0, z0, cxw: x0 + chunk / 2, czw: z0 + chunk / 2, geos: [null, null, null], used: [0, 0, 0], lod: -1, mesh: null, pending: -1 });
    }
  }

  buildGeometry(c, seg) {
    const size = WORLD.chunk, st = size / seg, G = seg + 3;
    const hs = new Float32Array(G * G);
    for (let j = 0; j < G; j++) for (let i = 0; i < G; i++) hs[j * G + i] = this.height(c.x0 + (i - 1) * st, c.z0 + (j - 1) * st);
    const V = (seg + 1) * (seg + 1), skirtV = 4 * (seg + 1);
    const pos = new Float32Array((V + skirtV) * 3), nor = new Float32Array((V + skirtV) * 3), dat = new Float32Array((V + skirtV) * 4);
    const nv = new THREE.Vector3();
    for (let j = 0; j <= seg; j++) for (let i = 0; i <= seg; i++) {
      const gi = (j + 1) * G + (i + 1), k = j * (seg + 1) + i;
      const x = c.x0 + i * st, z = c.z0 + j * st, h = hs[gi];
      pos[k * 3] = x; pos[k * 3 + 1] = h; pos[k * 3 + 2] = z;
      nv.set(hs[gi - 1] - hs[gi + 1], 2 * st, hs[gi - G] - hs[gi + G]).normalize();
      nor[k * 3] = nv.x; nor[k * 3 + 1] = nv.y; nor[k * 3 + 2] = nv.z;
      const d = this.dataAt(x, z, h); dat.set(d, k * 4);
    }
    const idx = [];
    for (let j = 0; j < seg; j++) for (let i = 0; i < seg; i++) {
      const a = j * (seg + 1) + i, b = a + 1, c2 = a + seg + 1, d = c2 + 1;
      idx.push(a, c2, b, b, c2, d);
    }
    // skirts (both windings) to hide LOD cracks
    let sv = V;
    const sides = [[], [], [], []];
    for (let i = 0; i <= seg; i++) { sides[0].push(i); sides[1].push(seg * (seg + 1) + i); sides[2].push(i * (seg + 1)); sides[3].push(i * (seg + 1) + seg); }
    for (const side of sides) {
      const start = sv;
      for (const k of side) { pos.set([pos[k * 3], pos[k * 3 + 1] - 14, pos[k * 3 + 2]], sv * 3); nor.set([nor[k * 3], nor[k * 3 + 1], nor[k * 3 + 2]], sv * 3); dat.set(dat.subarray(k * 4, k * 4 + 4), sv * 4); sv++; }
      for (let m = 0; m < side.length - 1; m++) {
        const a = side[m], b = side[m + 1], la = start + m, lb = start + m + 1;
        idx.push(a, la, b, b, la, lb, a, b, la, b, lb, la);
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    g.setAttribute("normal", new THREE.BufferAttribute(nor, 3));
    g.setAttribute("aData", new THREE.BufferAttribute(dat, 4));
    g.setIndex(idx); g.computeBoundingSphere();
    return g;
  }

  ensure(c, lod) {
    if (!c.geos[lod]) c.geos[lod] = this.buildGeometry(c, this.lods[lod]);
    return c.geos[lod];
  }

  apply(c, lod) {
    const geo = this.ensure(c, lod);
    if (!c.mesh) { c.mesh = new THREE.Mesh(geo, this.material); c.mesh.receiveShadow = true; c.mesh.matrixAutoUpdate = false; this.group.add(c.mesh); }
    else c.mesh.geometry = geo;
    c.lod = lod; c.used[lod] = performance.now();
  }

  desiredLod(c, px, pz) {
    const dx = Math.max(Math.abs(px - c.cxw) - WORLD.chunk / 2, 0), dz = Math.max(Math.abs(pz - c.czw) - WORLD.chunk / 2, 0);
    const d = Math.hypot(dx, dz);
    return d < this.lodDist[0] ? 0 : d < this.lodDist[1] ? 1 : 2;
  }

  /** Build everything needed for a view position (used while loading). */
  *warmup(px, pz) {
    for (const c of this.chunks) { this.apply(c, 2); }
    yield 0.4;
    const list = this.chunks.map(c => ({ c, l: this.desiredLod(c, px, pz) })).filter(o => o.l < 2);
    let k = 0;
    for (const o of list) { this.apply(o.c, o.l); k++; yield 0.4 + 0.6 * (k / list.length); }
  }

  /** Streaming: called every frame with a time budget in ms. */
  update(camPos, budget = 6) {
    const t0 = performance.now();
    if (!this._lastScan || t0 - this._lastScan > 250) {
      this._lastScan = t0;
      this.queue.length = 0;
      for (const c of this.chunks) {
        const l = this.desiredLod(c, camPos.x, camPos.z);
        if (l !== c.lod) { if (c.geos[l]) this.apply(c, l); else this.queue.push({ c, l, d: Math.hypot(camPos.x - c.cxw, camPos.z - c.czw) }); }
        else c.used[l] = t0;
      }
      this.queue.sort((a, b) => a.d - b.d);
      // dispose high-detail geometry not used for 40 s
      for (const c of this.chunks) for (let l = 0; l < 2; l++) if (c.geos[l] && l !== c.lod && t0 - c.used[l] > 40000) { c.geos[l].dispose(); c.geos[l] = null; }
    }
    while (this.queue.length && performance.now() - t0 < budget) {
      const { c, l } = this.queue.shift();
      if (this.desiredLod(c, camPos.x, camPos.z) === l) this.apply(c, l);
    }
  }

  /** Build full detail around a point immediately (used behind the travel veil). */
  forceAround(x, z) {
    for (const c of this.chunks) { const l = this.desiredLod(c, x, z); if (l < 2 && c.lod !== l) this.apply(c, l); }
    this._lastScan = 0;
  }

  regenerate() {
    for (const c of this.chunks) for (let l = 0; l < 2; l++) if (c.geos[l] && c.lod !== l) { c.geos[l].dispose(); c.geos[l] = null; }
  }
}
