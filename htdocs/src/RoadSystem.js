import * as THREE from "three";
import { clamp, smoothstep, lerp } from "./utils/math.js";

const UP = new THREE.Vector3(0, 1, 0);
export const FLAG_BRIDGE = 1, FLAG_TUNNEL = 2, FLAG_GUARD_L = 4, FLAG_GUARD_R = 8, FLAG_VILLAGE = 16;

/**
 * Spline road: arc-length sampled every metre with tangent / right / bank / width,
 * a spatial grid for nearest-point queries, and mesh builders (asphalt, shoulders,
 * guardrails). Elevation, banking and width vary along the route.
 */
export class RoadSystem {
  constructor(points) {
    this.curve = new THREE.CatmullRomCurve3(points.map(p => new THREE.Vector3(p[0], p[1], p[2])), false, "centripetal", 0.5);
    this.curve.arcLengthDivisions = 6000;
    this.length = this.curve.getLength();
    const n = (this.n = Math.floor(this.length) + 1);
    this.pos = new Float32Array(n * 3);
    this.tan = new Float32Array(n * 3);
    this.right = new Float32Array(n * 3);
    this.curv = new Float32Array(n);
    this.bank = new Float32Array(n);
    this.width = new Float32Array(n);
    this.flags = new Uint8Array(n);
    this.speedLimit = new Float32Array(n);

    const p = new THREE.Vector3(), t = new THREE.Vector3(), r = new THREE.Vector3();
    for (let i = 0; i < n; i++) {
      const u = Math.min(i / this.length, 1);
      this.curve.getPointAt(u, p); this.curve.getTangentAt(u, t);
      r.crossVectors(t, UP).normalize();
      this.pos.set([p.x, p.y, p.z], i * 3); this.tan.set([t.x, t.y, t.z], i * 3); this.right.set([r.x, r.y, r.z], i * 3);
    }
    // signed horizontal curvature (rad / m), smoothed — positive = left turn
    const raw = new Float32Array(n);
    for (let i = 1; i < n - 1; i++) {
      const ax = this.tan[(i - 1) * 3], az = this.tan[(i - 1) * 3 + 2], bx = this.tan[(i + 1) * 3], bz = this.tan[(i + 1) * 3 + 2];
      raw[i] = Math.atan2(az * bx - ax * bz, ax * bx + az * bz) / 2;
    }
    const W = 12;
    for (let i = 0; i < n; i++) {
      let s = 0, c = 0;
      for (let k = -W; k <= W; k++) { const j = i + k; if (j >= 0 && j < n) { s += raw[j]; c++; } }
      this.curv[i] = s / c;
      this.bank[i] = clamp(this.curv[i] * 5.5, -0.1, 0.1);
      // corner-aware target speed (m/s): v = sqrt(a_lat / k)
      const k = Math.abs(this.curv[i]) + 1e-4;
      this.speedLimit[i] = clamp(Math.sqrt(4.2 / k), 9, 27);
    }
  }

  /** Called once destinations / features are known */
  configure({ villageRange, bridgeRange, tunnelRange, passRange }) {
    const n = this.n;
    for (let i = 0; i < n; i++) {
      const f = i / n;
      let w = 7.4;
      w = lerp(w, 8.2, 1 - smoothstep(0, 0.05, f));
      if (villageRange) w = lerp(w, 6.4, smoothstep(villageRange[0] - 40, villageRange[0], i) * (1 - smoothstep(villageRange[1], villageRange[1] + 40, i)));
      if (passRange) w = lerp(w, 6.0, smoothstep(passRange[0], passRange[0] + 80, i));
      this.width[i] = w;
      if (bridgeRange && i >= bridgeRange[0] && i <= bridgeRange[1]) this.flags[i] |= FLAG_BRIDGE;
      if (tunnelRange && i >= tunnelRange[0] && i <= tunnelRange[1]) this.flags[i] |= FLAG_TUNNEL;
      if (villageRange && i >= villageRange[0] && i <= villageRange[1]) this.flags[i] |= FLAG_VILLAGE;
    }
    // straighten bank on the bridge deck
    if (bridgeRange) for (let i = bridgeRange[0] - 20; i <= bridgeRange[1] + 20; i++) if (i >= 0 && i < n) this.bank[i] *= 0.2;
    this.buildGrid();
  }

  buildGrid() {
    this.cell = 16;
    this.grid = new Map();
    for (let i = 0; i < this.n; i += 2) {
      const key = this.key(this.pos[i * 3], this.pos[i * 3 + 2]);
      let arr = this.grid.get(key); if (!arr) this.grid.set(key, (arr = [])); arr.push(i);
    }
    // coarse x-extent per z band (for fast "is far from road" tests)
    this.bandSize = 20;
    this.zMax = -Infinity; this.zMin = Infinity;
    for (let i = 0; i < this.n; i++) { const z = this.pos[i * 3 + 2]; if (z > this.zMax) this.zMax = z; if (z < this.zMin) this.zMin = z; }
    const bands = Math.ceil((this.zMax - this.zMin) / this.bandSize) + 1;
    this.bandMinX = new Float32Array(bands).fill(Infinity); this.bandMaxX = new Float32Array(bands).fill(-Infinity);
    for (let i = 0; i < this.n; i++) {
      const b = Math.floor((this.pos[i * 3 + 2] - this.zMin) / this.bandSize), x = this.pos[i * 3];
      if (x < this.bandMinX[b]) this.bandMinX[b] = x; if (x > this.bandMaxX[b]) this.bandMaxX[b] = x;
    }
  }

  key(x, z) { return (Math.floor(x / this.cell) + 4096) * 8192 + (Math.floor(z / this.cell) + 4096); }

  /** Approximate horizontal distance to the road (cheap, for far-field terrain shaping). */
  approxDistance(x, z) {
    let best = Infinity;
    const b0 = Math.floor((z - this.zMin) / this.bandSize);
    for (let b = b0 - 2; b <= b0 + 2; b++) {
      if (b < 0 || b >= this.bandMinX.length || this.bandMinX[b] === Infinity) continue;
      const dz = Math.max(0, Math.abs(z - (this.zMin + (b + 0.5) * this.bandSize)) - this.bandSize / 2);
      const dx = Math.max(0, this.bandMinX[b] - x, x - this.bandMaxX[b]);
      best = Math.min(best, Math.hypot(dx, dz));
    }
    if (best === Infinity) best = z > this.zMax ? z - this.zMax : this.zMin - z;
    return best;
  }

  /** Nearest road sample within radius → { i, dist, lateral } or null */
  nearest(x, z, radius = 64, out = {}) {
    const c = this.cell, r = Math.ceil(radius / c);
    const cx = Math.floor(x / c), cz = Math.floor(z / c);
    let bi = -1, bd = radius * radius;
    for (let gx = cx - r; gx <= cx + r; gx++) for (let gz = cz - r; gz <= cz + r; gz++) {
      const arr = this.grid.get((gx + 4096) * 8192 + (gz + 4096)); if (!arr) continue;
      for (let k = 0; k < arr.length; k++) {
        const i = arr[k], dx = this.pos[i * 3] - x, dz = this.pos[i * 3 + 2] - z, d = dx * dx + dz * dz;
        if (d < bd) { bd = d; bi = i; }
      }
    }
    if (bi < 0) return null;
    // refine to 1 m samples around bi
    for (let i = Math.max(0, bi - 2); i <= Math.min(this.n - 1, bi + 2); i++) {
      const dx = this.pos[i * 3] - x, dz = this.pos[i * 3 + 2] - z, d = dx * dx + dz * dz;
      if (d <= bd) { bd = d; bi = i; }
    }
    const i3 = bi * 3;
    out.i = bi; out.dist = Math.sqrt(bd);
    out.lateral = (x - this.pos[i3]) * this.right[i3] + (z - this.pos[i3 + 2]) * this.right[i3 + 2];
    return out;
  }

  /** Surface height of the road at sample i and lateral offset (banked) */
  surfaceY(i, lateral) {
    const hw = this.width[i] / 2;
    return this.pos[i * 3 + 1] + Math.sin(this.bank[i]) * clamp(lateral, -hw - 2, hw + 2);
  }

  /** Interpolated frame at distance s (metres) */
  frameAt(s, out) {
    s = clamp(s, 0, this.n - 1.001);
    const i = Math.floor(s), f = s - i, a = i * 3, b = (i + 1) * 3;
    out.pos.set(lerp(this.pos[a], this.pos[b], f), lerp(this.pos[a + 1], this.pos[b + 1], f), lerp(this.pos[a + 2], this.pos[b + 2], f));
    out.tan.set(lerp(this.tan[a], this.tan[b], f), lerp(this.tan[a + 1], this.tan[b + 1], f), lerp(this.tan[a + 2], this.tan[b + 2], f)).normalize();
    out.right.set(lerp(this.right[a], this.right[b], f), 0, lerp(this.right[a + 2], this.right[b + 2], f)).normalize();
    out.bank = lerp(this.bank[i], this.bank[i + 1], f);
    out.curv = lerp(this.curv[i], this.curv[i + 1], f);
    out.width = lerp(this.width[i], this.width[i + 1], f);
    out.limit = lerp(this.speedLimit[i], this.speedLimit[i + 1], f);
    out.flags = this.flags[i];
    return out;
  }

  sOf(x, z) { const r = this.nearest(x, z, 400); return r ? r.i : 0; }

  /* ---------------- meshes ---------------- */
  buildMeshes(textures, terrain, quality) {
    const group = new THREE.Group(); group.name = "road";
    const step = 2, rows = Math.floor((this.n - 1) / step) + 1;

    const strip = (inner, outer, yOff, uvScaleV, vAcross) => {
      const lr = outer(1) > inner(1);
      const pos = new Float32Array(rows * 2 * 3), uv = new Float32Array(rows * 2 * 2), nor = new Float32Array(rows * 2 * 3), idx = [];
      for (let r = 0; r < rows; r++) {
        const i = Math.min(r * step, this.n - 1), i3 = i * 3, hw = this.width[i] / 2;
        const rx = this.right[i3], rz = this.right[i3 + 2];
        const cb = Math.cos(this.bank[i]), sb = Math.sin(this.bank[i]);
        for (let k = 0; k < 2; k++) {
          const lat = (k === 0 ? inner : outer)(hw);
          const x = this.pos[i3] + rx * lat * cb, z = this.pos[i3 + 2] + rz * lat * cb;
          let y = this.pos[i3 + 1] + sb * lat + yOff(lat, hw);
          const o = (r * 2 + k);
          pos.set([x, y, z], o * 3); nor.set([-rx * sb, cb, -rz * sb], o * 3);
          uv.set([vAcross[k], i / uvScaleV], o * 2);
        }
        if (r < rows - 1) { const a = r * 2; if (lr) idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); else idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute("position", new THREE.BufferAttribute(pos, 3)); g.setAttribute("normal", new THREE.BufferAttribute(nor, 3));
      g.setAttribute("uv", new THREE.BufferAttribute(uv, 2)); g.setIndex(idx); g.computeBoundingSphere();
      return g;
    };

    // asphalt
    this.asphaltMat = new THREE.MeshStandardMaterial({ map: textures.asphalt, roughnessMap: textures.asphaltRough, roughness: 0.92, metalness: 0, envMapIntensity: 0.6 });
    // the tarmac gives way to dirt: patchy in the hills, packed ochre earth in Mustang, grey gravel up high
    this.asphaltMat.onBeforeCompile = sh => {
      sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vRW;")
        .replace("#include <fog_vertex>", "#include <fog_vertex>\nvRW = (modelMatrix * vec4(transformed, 1.0)).xyz;");
      sh.fragmentShader = sh.fragmentShader.replace("#include <common>", `#include <common>
          varying vec3 vRW;
          float rH(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
          float rN(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
            return mix(mix(rH(i), rH(i + vec2(1, 0)), f.x), mix(rH(i + vec2(0, 1)), rH(i + vec2(1, 1)), f.x), f.y); }`)
        .replace("#include <map_fragment>", `#include <map_fragment>
          float zz = vRW.z;
          float tw = smoothstep(-460.0, -250.0, zz), dw = smoothstep(-1380.0, -1540.0, zz) * (1.0 - smoothstep(-1990.0, -2140.0, zz)), hw = smoothstep(-2000.0, -2160.0, zz);
          float nA = rN(vRW.xz * 0.06), nB = rN(vRW.xz * 0.55), nC = rN(vRW.xz * 2.3);
          float patchy = smoothstep(0.42, 0.62, nA * 0.75 + nB * 0.25);
          float dirt = clamp((1.0 - tw) * mix(patchy * 0.85, 1.0, max(dw, hw * 0.9)), 0.0, 1.0);
          vec3 earth = mix(vec3(0.42, 0.36, 0.28), vec3(0.62, 0.47, 0.31), dw);
          earth = mix(earth, vec3(0.5, 0.49, 0.47), hw);
          earth *= 0.78 + nB * 0.25 + nC * 0.12;
          diffuseColor.rgb = mix(diffuseColor.rgb, earth, dirt);`)
        .replace("#include <roughnessmap_fragment>", "#include <roughnessmap_fragment>\n          roughnessFactor = mix(roughnessFactor, 1.0, dirt);");
    };
    this.asphaltMat.customProgramCacheKey = () => "kk-road-dirt";
    const asphalt = new THREE.Mesh(strip(hw => -hw, hw => hw, () => 0.16, 10, [0, 1]), this.asphaltMat);
    asphalt.receiveShadow = true; asphalt.name = "asphalt"; group.add(asphalt);

    // gravel shoulders (slightly lower, fading into terrain)
    const shoulderMat = new THREE.MeshStandardMaterial({ map: textures.gravel, roughness: 1, metalness: 0, color: 0xb9ab95 });
    shoulderMat.onBeforeCompile = sh => {
      sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nvarying float vSZ;").replace("#include <fog_vertex>", "#include <fog_vertex>\nvSZ = (modelMatrix * vec4(transformed, 1.0)).z;");
      sh.fragmentShader = sh.fragmentShader.replace("#include <common>", "#include <common>\nvarying float vSZ;").replace("#include <map_fragment>", `#include <map_fragment>
        float sdw = smoothstep(-1380.0, -1540.0, vSZ) * (1.0 - smoothstep(-1990.0, -2140.0, vSZ));
        diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(1.18, 0.98, 0.74), sdw);`);
    };
    shoulderMat.customProgramCacheKey = () => "kk-shoulder";
    for (const side of [-1, 1]) {
      const g = strip(hw => side * hw, hw => side * (hw + 1.9), (lat, hw) => 0.1 - Math.max(0, Math.abs(lat) - hw) * 0.18, 4, [0, 1]);
      const m = new THREE.Mesh(g, shoulderMat); m.receiveShadow = true; group.add(m);
    }

    // guardrails on the exposed side (and both sides at the bridge approaches)
    this.computeGuardrails(terrain);
    group.add(this.buildGuardrails(quality));
    return group;
  }

  computeGuardrails(terrain) {
    const n = this.n, runL = new Uint8Array(n), runR = new Uint8Array(n);
    for (let i = 0; i < n; i += 2) {
      if (this.flags[i] & (FLAG_BRIDGE | FLAG_TUNNEL | FLAG_VILLAGE)) continue;
      const i3 = i * 3, hw = this.width[i] / 2, y = this.pos[i3 + 1];
      for (const side of [-1, 1]) {
        const d = hw + 6;
        const x = this.pos[i3] + this.right[i3] * d * side, z = this.pos[i3 + 2] + this.right[i3 + 2] * d * side;
        const drop = y - terrain.heightRaw(x, z);
        if (drop > 5) (side < 0 ? runL : runR)[i] = 1;
      }
    }
    // close small gaps, drop tiny runs
    for (const [arr, flag] of [[runL, FLAG_GUARD_L], [runR, FLAG_GUARD_R]]) {
      for (let i = 0; i < n; i++) if (arr[i]) for (let k = 1; k < 24 && i + k < n; k++) if (arr[i + k]) { for (let j = 1; j < k; j++) arr[i + j] = 1; break; }
      let start = -1;
      for (let i = 0; i <= n; i++) {
        if (i < n && arr[i]) { if (start < 0) start = i; continue; }
        if (start >= 0) { if (i - start > 30) for (let j = start; j < i; j++) this.flags[j] |= flag; start = -1; }
      }
    }
  }

  buildGuardrails() {
    const group = new THREE.Group();
    const postGeo = new THREE.BoxGeometry(0.14, 0.95, 0.14); postGeo.translate(0, 0.47, 0);
    const posts = [];
    const railPos = [], railNor = [], railIdx = [];
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
    for (const [flag, side] of [[FLAG_GUARD_L, -1], [FLAG_GUARD_R, 1]]) {
      let prev = -1;
      for (let i = 0; i < this.n; i += 2) {
        const on = this.flags[i] & flag;
        const i3 = i * 3;
        if (on) {
          const lat = side * (this.width[i] / 2 + 1.2);
          const x = this.pos[i3] + this.right[i3] * lat, z = this.pos[i3 + 2] + this.right[i3 + 2] * lat, y = this.surfaceY(i, lat) + 0.05;
          if (i % 4 === 0) { e.set(0, Math.atan2(this.tan[i3], this.tan[i3 + 2]), 0); q.setFromEuler(e); m.compose(new THREE.Vector3(x, y, z), q, new THREE.Vector3(1, 1, 1)); posts.push(m.clone()); }
          const base = railPos.length / 3;
          railPos.push(x, y + 0.62, z, x, y + 0.9, z);
          railNor.push(-this.right[i3] * side, 0, -this.right[i3 + 2] * side, -this.right[i3] * side, 0, -this.right[i3 + 2] * side);
          if (prev === i - 2) railIdx.push(base - 2, base, base - 1, base - 1, base, base + 1);
          prev = i;
        }
      }
    }
    const metal = new THREE.MeshStandardMaterial({ color: 0xc4c9cf, metalness: 0.85, roughness: 0.35, side: THREE.DoubleSide });
    if (posts.length) {
      const inst = new THREE.InstancedMesh(postGeo, new THREE.MeshStandardMaterial({ color: 0x8d9298, metalness: 0.6, roughness: 0.5 }), posts.length);
      posts.forEach((mm, k) => inst.setMatrixAt(k, mm)); inst.castShadow = true; inst.computeBoundingSphere(); group.add(inst);
      const g = new THREE.BufferGeometry();
      g.setAttribute("position", new THREE.Float32BufferAttribute(railPos, 3)); g.setAttribute("normal", new THREE.Float32BufferAttribute(railNor, 3)); g.setIndex(railIdx);
      const rail = new THREE.Mesh(g, metal); rail.castShadow = true; group.add(rail);
    }
    return group;
  }
}
