import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

/** Collects transformed geometries per material key and merges them into a few draw calls. */
export class Builder {
  constructor() { this.parts = {}; this.m = new THREE.Matrix4(); this.q = new THREE.Quaternion(); this.e = new THREE.Euler(); this.v = new THREE.Vector3(); this.s = new THREE.Vector3(); }

  add(key, geo, matrix) {
    let g = geo.index ? geo.toNonIndexed() : geo;
    if (!g.attributes.uv) g.setAttribute("uv", new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
    for (const k of Object.keys(g.attributes)) if (!["position", "normal", "uv"].includes(k)) g.deleteAttribute(k);
    if (matrix) g.applyMatrix4(matrix);
    (this.parts[key] ||= []).push(g);
    return g;
  }

  /** matrix from position / euler / scale relative to a parent matrix */
  mat(parent, x, y, z, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1) {
    this.e.set(rx, ry, rz); this.q.setFromEuler(this.e);
    const m = new THREE.Matrix4().compose(this.v.set(x, y, z), this.q, this.s.set(sx, sy, sz));
    return parent ? new THREE.Matrix4().multiplyMatrices(parent, m) : m;
  }

  /** Box with UVs scaled to world size (texture tile = `tile` metres) */
  box(key, parent, w, h, d, x, y, z, rx = 0, ry = 0, rz = 0, tile = 2.4) {
    const g = new THREE.BoxGeometry(w, h, d);
    const uv = g.attributes.uv, dims = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
    for (let f = 0; f < 6; f++) for (let k = 0; k < 4; k++) { const i = f * 4 + k; uv.setXY(i, uv.getX(i) * dims[f][0] / tile, uv.getY(i) * dims[f][1] / tile); }
    return this.add(key, g, this.mat(parent, x, y, z, rx, ry, rz));
  }

  cyl(key, parent, rt, rb, h, seg, x, y, z, rx = 0, ry = 0, rz = 0, open = false) {
    return this.add(key, new THREE.CylinderGeometry(rt, rb, h, seg, 1, open), this.mat(parent, x, y, z, rx, ry, rz));
  }

  /** Gable / pyramid roofs */
  pyramid(key, parent, w, d, h, x, y, z, ry = 0) {
    const g = new THREE.ConeGeometry(Math.SQRT1_2, 1, 4, 1); g.rotateY(Math.PI / 4);
    return this.add(key, g, this.mat(parent, x, y + h / 2, z, 0, ry, 0, w, h, d));
  }

  gable(key, parent, w, d, h, x, y, z, overhang = 0.5) {
    const shape = new THREE.Shape([new THREE.Vector2(-w / 2 - overhang, 0), new THREE.Vector2(w / 2 + overhang, 0), new THREE.Vector2(0, h)]);
    const g = new THREE.ExtrudeGeometry(shape, { depth: d + overhang * 2, bevelEnabled: false });
    g.translate(0, 0, -(d + overhang * 2) / 2);
    const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / 2.4, uv.getY(i) / 2.4);
    return this.add(key, g, this.mat(parent, x, y, z));
  }

  build(materials, { shadows = true } = {}) {
    const group = new THREE.Group();
    for (const key in this.parts) {
      const geo = mergeGeometries(this.parts[key]);
      if (!geo) continue;
      geo.computeBoundingSphere();
      const mesh = new THREE.Mesh(geo, materials[key]);
      mesh.castShadow = shadows && key !== "glow"; mesh.receiveShadow = true; mesh.name = key;
      group.add(mesh);
    }
    this.parts = {};
    return group;
  }
}
