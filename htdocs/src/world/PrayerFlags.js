import * as THREE from "three";
import { flagTexture } from "../utils/textures.js";

const COLORS = [0x1f5fbf, 0xf4f1ea, 0xc0392b, 0x2e8b57, 0xf2c230]; // lungta order: blue, white, red, green, yellow

/** All prayer-flag strings in the world as one instanced, wind-animated mesh. */
export function buildPrayerFlags(env) {
  const lines = env.flagLines, items = [];
  const v = new THREE.Vector3();
  const linePts = [];
  for (const L of lines) {
    const len = L.a.distanceTo(L.b), n = Math.max(2, Math.floor(len / 0.62));
    let prev = null;
    for (let k = 0; k <= n; k++) {
      const t = k / n;
      if (L.along) { const f = t * (L.along.length - 1), i = Math.floor(f); v.copy(L.along[i]).lerp(L.along[Math.min(i + 1, L.along.length - 1)], f - i); }
      else v.lerpVectors(L.a, L.b, t);
      v.y -= Math.sin(t * Math.PI) * (L.sag || 1);
      if (prev) linePts.push(prev.x, prev.y, prev.z, v.x, v.y, v.z);
      prev = v.clone();
      if (k > 0 && k < n) items.push({ p: v.clone(), dir: new THREE.Vector3().subVectors(L.b, L.a).setY(0).normalize(), c: COLORS[k % 5] });
    }
  }
  const geo = new THREE.PlaneGeometry(0.42, 0.34, 3, 2); geo.translate(0, -0.2, 0);
  const mat = new THREE.MeshStandardMaterial({ map: flagTexture(), side: THREE.DoubleSide, roughness: 0.9, envMapIntensity: 0.5 });
  const uTime = { value: 0 };
  mat.onBeforeCompile = sh => {
    sh.uniforms.uTime = uTime;
    sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nuniform float uTime;")
      .replace("#include <begin_vertex>", `#include <begin_vertex>
        float ph = instanceMatrix[3].x * 0.7 + instanceMatrix[3].z * 0.5;
        float hang = clamp(-position.y / 0.4, 0.0, 1.0);
        transformed.z += sin(uTime * 6.0 + ph + position.x * 4.0) * 0.09 * hang;
        transformed.x += cos(uTime * 4.0 + ph) * 0.03 * hang;`);
  };
  const inst = new THREE.InstancedMesh(geo, mat, items.length);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), c = new THREE.Color(), one = new THREE.Vector3(1, 1, 1), X = new THREE.Vector3(1, 0, 0);
  items.forEach((it, i) => { q.setFromUnitVectors(X, it.dir); m.compose(it.p, q, one); inst.setMatrixAt(i, m); inst.setColorAt(i, c.setHex(it.c)); });
  inst.castShadow = false; inst.receiveShadow = true; inst.computeBoundingSphere(); inst.name = "prayer-flags";
  env.group.add(inst);
  const lg = new THREE.BufferGeometry(); lg.setAttribute("position", new THREE.Float32BufferAttribute(linePts, 3));
  const strings = new THREE.LineSegments(lg, new THREE.LineBasicMaterial({ color: 0x3a3632 })); env.group.add(strings);
  // poles
  for (const p of env.poles) {
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.1, p.y - env.terrain.height(p.x, p.z) + 0.4, 6), new THREE.MeshStandardMaterial({ color: 0x5a4632, roughness: 0.9 }));
    pole.position.set(p.x, (p.y + env.terrain.height(p.x, p.z)) / 2, p.z); pole.castShadow = true; env.group.add(pole);
  }
  return { update: t => (uTime.value = t) };
}
