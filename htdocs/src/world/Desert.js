import * as THREE from "three";
import { mulberry32 } from "../utils/noise.js";
import { desert as desertW } from "./Biomes.js";

/* Mustang's "sky caves": rows of dark openings cut high into the layered cliffs above the road. */
export function buildSkyCaves(env) {
  const { terrain, road } = env, r = mulberry32(57);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), nrm = new THREE.Vector3(), pos = new THREE.Vector3(), sc = new THREE.Vector3();
  const caves = [];
  const s0 = Math.floor(road.n * 0.47), s1 = Math.floor(road.n * 0.68);
  for (let tries = 0; tries < 900 && caves.length < 150; tries++) {
    const s = s0 + Math.floor(r() * (s1 - s0)), i3 = s * 3, lat = (r() < 0.5 ? -1 : 1) * (45 + r() * 380);
    const x = road.pos[i3] + road.right[i3] * lat, z = road.pos[i3 + 2] + road.right[i3 + 2] * lat;
    if (desertW(z) < 0.6) continue;
    const e = 2.5, h0 = terrain.height(x, z), hx = terrain.height(x + e, z) - terrain.height(x - e, z), hz = terrain.height(x, z + e) - terrain.height(x, z - e);
    const slope = Math.hypot(hx, hz) / (2 * e);
    if (slope < 1.1) continue;                       // only on real cliffs
    nrm.set(-hx, 0, -hz).normalize();                  // horizontal direction the cliff faces
    const yaw = Math.atan2(nrm.x, nrm.z), rowN = 3 + Math.floor(r() * 5), gap = 2.6 + r() * 1.4;
    const side = new THREE.Vector3(nrm.z, 0, -nrm.x);
    for (let k = 0; k < rowN; k++) {
      const cx = x + side.x * (k - rowN / 2) * gap, cz = z + side.z * (k - rowN / 2) * gap;
      const ch = terrain.height(cx, cz); if (Math.abs(ch - h0) > 6) continue;
      const w = 1.1 + r() * 0.7, h = 1.3 + r() * 0.9;
      pos.set(cx - nrm.x * 0.35, ch + h * 0.5 + 0.2, cz - nrm.z * 0.35);
      q.setFromAxisAngle(up, yaw); sc.set(w, h, 1.6);
      caves.push(m4.compose(pos, q, sc).clone());
    }
  }
  if (!caves.length) return null;
  const mat = new THREE.MeshStandardMaterial({ color: 0x1b130d, roughness: 1, metalness: 0 });
  const inst = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), mat, caves.length);
  caves.forEach((mm, i) => inst.setMatrixAt(i, mm));
  inst.computeBoundingSphere(); inst.name = "sky-caves"; inst.receiveShadow = true;
  env.group.add(inst);
  return inst;
}
