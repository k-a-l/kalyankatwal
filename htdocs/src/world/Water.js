import * as THREE from "three";
import { createNoise2D, fbm } from "../utils/noise.js";
import { RIVER_BED, WORLD } from "../TerrainSystem.js";

function normalMapTexture() {
  const s = 256, c = document.createElement("canvas"); c.width = c.height = s;
  const g = c.getContext("2d"), img = g.createImageData(s, s), n = createNoise2D(5);
  const H = (x, y) => fbm(n, Math.cos((x / s) * Math.PI * 2) * 2 + Math.sin((y / s) * Math.PI * 2) * 1.3, Math.sin((x / s) * Math.PI * 2) * 2 + Math.cos((y / s) * Math.PI * 2) * 1.7, 4);
  for (let y = 0; y < s; y++) for (let x = 0; x < s; x++) {
    const dx = H(x + 1, y) - H(x - 1, y), dy = H(x, y + 1) - H(x, y - 1);
    const v = new THREE.Vector3(-dx * 3, -dy * 3, 1).normalize(), i = (y * s + x) * 4;
    img.data[i] = (v.x * 0.5 + 0.5) * 255; img.data[i + 1] = (v.y * 0.5 + 0.5) * 255; img.data[i + 2] = v.z * 255; img.data[i + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
}

function streakTexture() {
  const c = document.createElement("canvas"); c.width = 128; c.height = 512;
  const g = c.getContext("2d");
  g.fillStyle = "rgba(255,255,255,0.35)"; g.fillRect(0, 0, 128, 512);
  for (let k = 0; k < 220; k++) { const x = Math.random() * 128, h = 20 + Math.random() * 120; g.fillStyle = `rgba(255,255,255,${0.3 + Math.random() * 0.6})`; g.fillRect(x, Math.random() * 512, 1 + Math.random() * 3, h); }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
}

/** Glacial river along the gorge + a cascading waterfall down the gorge wall. */
export class Water {
  constructor(env) {
    this.env = env;
    const { terrain } = env;
    this.normal = normalMapTexture();
    this.normal2 = this.normal.clone(); this.normal2.needsUpdate = true;
    this.mat = new THREE.MeshStandardMaterial({ color: 0x5aa3a6, roughness: 0.06, metalness: 0.05, normalMap: this.normal, normalScale: new THREE.Vector2(0.6, 0.6), transparent: true, opacity: 0.93, envMapIntensity: 1.1, vertexColors: true });
    // river ribbon
    const pos = [], colr = [], uv = [], idx = [];
    const step = 8, W = 30;
    let row = 0;
    for (let x = WORLD.minX - 200; x <= WORLD.maxX + 200; x += step, row++) {
      const z = terrain.riverZ(x), dz = (terrain.riverZ(x + 1) - terrain.riverZ(x - 1)) / 2;
      const nx = -dz, nz = 1, l = Math.hypot(nx, nz);
      const w = W * (0.8 + 0.3 * Math.sin(x / 90));
      for (const s of [-1, -0.5, 0, 0.5, 1]) {
        pos.push(x + (nx / l) * w * 0.5 * s, RIVER_BED + 1.4, z + (nz / l) * w * 0.5 * s);
        const foam = Math.abs(s) > 0.9 ? 1 : 0.0;
        colr.push(0.75 + foam * 0.5, 0.85 + foam * 0.4, 0.85 + foam * 0.35);
        uv.push((s + 1) * 2, x / 24);
      }
      if (row > 0) for (let k = 0; k < 4; k++) { const a = (row - 1) * 5 + k, b = a + 5; idx.push(a, a + 1, b, a + 1, b + 1, b); }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("color", new THREE.Float32BufferAttribute(colr, 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(idx); g.computeVertexNormals();
    this.river = new THREE.Mesh(g, this.mat); this.river.receiveShadow = true; this.river.name = "river";
    env.group.add(this.river);

    // waterfall: follow the gorge wall down from the rim into the river
    this.fallTex = streakTexture();
    this.fallMat = new THREE.MeshStandardMaterial({ color: 0xe6f2f4, map: this.fallTex, alphaMap: this.fallTex, transparent: true, opacity: 0.9, roughness: 0.2, emissive: 0x9fb8bf, emissiveIntensity: 0.15, depthWrite: false, side: THREE.DoubleSide });
    const fx = -40, zr = terrain.riverZ(fx);
    const pts = [];
    for (let d = 165; d >= 8; d -= 3) { const z = zr - d; pts.push(new THREE.Vector3(fx, terrain.heightRaw(fx, z) + 0.6, z)); }
    const fp = [], fu = [], fi = [], fw = 7;
    pts.forEach((p, k) => {
      fp.push(p.x - fw / 2, p.y, p.z, p.x + fw / 2, p.y, p.z);
      const v = k / 8; fu.push(0, v, 1, v);
      if (k > 0) { const a = (k - 1) * 2; fi.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
    });
    const fg = new THREE.BufferGeometry();
    fg.setAttribute("position", new THREE.Float32BufferAttribute(fp, 3)); fg.setAttribute("uv", new THREE.Float32BufferAttribute(fu, 2)); fg.setIndex(fi); fg.computeVertexNormals();
    this.fall = new THREE.Mesh(fg, this.fallMat); this.fall.renderOrder = 2; env.group.add(this.fall);
    this.fallBase = pts[pts.length - 1].clone(); this.fallTop = pts[0].clone();
    env.landmarks.push({ id: "waterfall", label: "Waterfall", pos: this.fallBase.clone().add(new THREE.Vector3(0, 20, 0)), radius: 18, dest: "crossing" });
  }

  update(dt, time) {
    this.normal.offset.set(time * 0.01, -time * 0.09);
    this.fallTex.offset.y = -time * 0.9;
  }
}
