import * as THREE from "three";
import { Builder } from "./Builder.js";

/* =========================================================
   Boudhanath-style great stupa at the summit:
   three mandala terraces, whitewashed dome with saffron
   lotus arcs, gilded harmika with the Buddha's eyes,
   thirteen-step spire, canopy, and a forest of prayer flags.
   ========================================================= */
function domeTexture() {
  const W = 2048, H = 1024, c = document.createElement("canvas"); c.width = W; c.height = H;
  const g = c.getContext("2d");
  g.fillStyle = "#f6f2ea"; g.fillRect(0, 0, W, H);
  // weathering
  for (let k = 0; k < 600; k++) { g.fillStyle = `rgba(150,140,120,${Math.random() * 0.05})`; g.fillRect(Math.random() * W, Math.random() * H * 0.5, 2 + Math.random() * 40, 1 + Math.random() * 6); }
  // saffron lotus arcs (top half of the canvas = the hemisphere)
  g.strokeStyle = "rgba(214,142,58,0.8)"; g.lineCap = "round"; g.shadowColor = "rgba(214,142,58,0.6)"; g.shadowBlur = 14;
  const n = 16, top = H * 0.06, bottom = H * 0.4;
  for (let k = 0; k < n; k++) {
    const x0 = (k / n) * W, x1 = ((k + 1) / n) * W, xm = (x0 + x1) / 2;
    g.lineWidth = 16; g.beginPath(); g.moveTo(x0, top); g.bezierCurveTo(x0, bottom * 0.9, xm - (x1 - x0) * 0.2, bottom, xm, bottom); g.bezierCurveTo(xm + (x1 - x0) * 0.2, bottom, x1, bottom * 0.9, x1, top); g.stroke();
    g.lineWidth = 8; g.beginPath(); g.moveTo(xm, top + 30); g.lineTo(xm, bottom - 60); g.stroke();
  }
  g.shadowBlur = 0; g.fillStyle = "rgba(214,142,58,0.85)"; g.fillRect(0, 0, W, top * 0.6);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}

function goldEyesTexture() {
  const c = document.createElement("canvas"); c.width = 1024; c.height = 640;
  const g = c.getContext("2d");
  const grd = g.createLinearGradient(0, 0, 0, 640); grd.addColorStop(0, "#e9c25a"); grd.addColorStop(1, "#b8862c");
  g.fillStyle = grd; g.fillRect(0, 0, 1024, 640);
  for (let y = 0; y < 640; y += 80) { g.fillStyle = "rgba(120,80,20,0.25)"; g.fillRect(0, y, 1024, 3); }
  g.lineCap = "round";
  for (const cx of [340, 684]) {
    g.strokeStyle = "#1a1a1a"; g.lineWidth = 16; g.beginPath(); g.moveTo(cx - 150, 270); g.quadraticCurveTo(cx, 170, cx + 150, 270); g.stroke(); // brow
    g.beginPath(); g.moveTo(cx - 130, 350); g.quadraticCurveTo(cx, 280, cx + 130, 350); g.quadraticCurveTo(cx, 400, cx - 130, 350); g.fillStyle = "#fbfaf6"; g.fill(); g.lineWidth = 10; g.stroke();
    g.fillStyle = "#2b6bd6"; g.beginPath(); g.arc(cx, 345, 34, 0, 7); g.fill(); g.fillStyle = "#0b0b0b"; g.beginPath(); g.arc(cx, 345, 15, 0, 7); g.fill();
  }
  g.fillStyle = "#c0392b"; g.beginPath(); g.arc(512, 230, 18, 0, 7); g.fill();
  g.strokeStyle = "#1a1a1a"; g.lineWidth = 18; g.beginPath(); g.moveTo(488, 400); g.quadraticCurveTo(552, 404, 524, 456); g.quadraticCurveTo(494, 500, 540, 540); g.stroke();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}

export function buildBoudha(env, center, yaw) {
  const { mats } = env, B = new Builder();
  const m = B.mat(null, center.x, center.y, center.z, 0, yaw, 0);
  // mandala terraces (12-sided, stepped) with stairs on four sides
  const tiers = [[42, 2.4], [35, 2.2], [28.5, 2.0]];
  let y = 0;
  for (const [r, h] of tiers) {
    B.add("white", new THREE.CylinderGeometry(r, r + 0.6, h, 12, 1), B.mat(m, 0, y + h / 2, 0, 0, Math.PI / 12, 0));
    B.add("white", new THREE.CylinderGeometry(r + 0.4, r + 0.4, 0.35, 12, 1), B.mat(m, 0, y + h, 0, 0, Math.PI / 12, 0));
    y += h;
    for (let k = 0; k < 4; k++) { const a = k * Math.PI / 2; B.box("white", m, 6, h, 5, Math.sin(a) * (r + 1.5), y - h / 2, Math.cos(a) * (r + 1.5), 0, a, 0); }
  }
  // dome plinth rings with prayer-wheel niches
  B.cyl("white", m, 22.5, 23, 1.4, 48, 0, y + 0.7, 0); y += 1.4;
  B.cyl("red", m, 22.1, 22.1, 0.5, 48, 0, y + 0.25, 0); y += 0.5;
  for (let k = 0; k < 108; k++) { const a = (k / 108) * Math.PI * 2; B.box("gold", m, 0.9, 1.1, 0.5, Math.sin(a) * 23.3, y - 1.3, Math.cos(a) * 23.3, 0, a, 0); }
  // dome
  const domeR = 20.5;
  const dome = new THREE.Mesh(new THREE.SphereGeometry(domeR, 96, 48, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshStandardMaterial({ map: domeTexture(), roughness: 0.85, envMapIntensity: 0.7 }));
  dome.scale.set(1, 0.78, 1); dome.applyMatrix4(B.mat(m, 0, y, 0)); dome.castShadow = true; dome.receiveShadow = true; env.group.add(dome);
  y += domeR * 0.78;
  // harmika: gilded cube with painted eyes on four faces
  const hs = 9.4, hh = 6.2;
  B.cyl("white", m, 6.4, 7.2, 1, 24, 0, y + 0.2, 0); y += 0.7;
  const eyesMat = new THREE.MeshStandardMaterial({ map: goldEyesTexture(), metalness: 0.55, roughness: 0.35, envMapIntensity: 1.1 });
  const harm = new THREE.Mesh(new THREE.BoxGeometry(hs, hh, hs), [eyesMat, eyesMat, mats.gold, mats.gold, eyesMat, eyesMat]);
  harm.applyMatrix4(B.mat(m, 0, y + hh / 2, 0)); harm.castShadow = true; env.group.add(harm);
  y += hh;
  B.box("gold", m, hs + 0.8, 0.6, hs + 0.8, 0, y + 0.3, 0); y += 0.6;
  // coloured cloth skirts (red / yellow / blue / white)
  for (const [key, h] of [["red", 0.9], ["yellow", 0.5], ["blue", 0.45], ["white", 0.35]]) { B.box(key, m, hs + 1.4, h, hs + 1.4, 0, y + h / 2, 0); y += h; }
  // thirteen-step gilded spire
  const base = 8.6, topS = 3.2;
  for (let k = 0; k < 13; k++) { const s = base - (base - topS) * (k / 12); B.box("gold", m, s, 1.05, s, 0, y + 0.52, 0); B.box("goldDark", m, s + 0.14, 0.12, s + 0.14, 0, y + 1.02, 0); y += 1.08; }
  // canopy, cloth, finial
  B.box("red", m, 4.2, 1.1, 4.2, 0, y + 0.55, 0); y += 1.1;
  B.cyl("gold", m, 0.6, 4.6, 1.6, 32, 0, y + 0.8, 0); y += 1.6;
  B.cyl("gold", m, 1.6, 1.8, 2.2, 24, 0, y + 1.1, 0); y += 2.2;
  B.cyl("gold", m, 0.12, 0.9, 3.2, 16, 0, y + 1.6, 0);
  B.add("gold", new THREE.SphereGeometry(0.55, 16, 12), B.mat(m, 0, y + 3.4, 0)); y += 4;
  const top = new THREE.Vector3(0, y - 6, 0).applyMatrix4(m);
  // prayer flags from the spire to the outer terrace in every direction
  for (let k = 0; k < 28; k++) {
    const a = (k / 28) * Math.PI * 2 + 0.05, r = 41;
    const g = new THREE.Vector3(Math.sin(a) * r, 2.6, Math.cos(a) * r).applyMatrix4(m);
    env.flagLines.push({ a: top.clone(), b: g, sag: 3.2 });
  }
  const group = B.build(mats); group.name = "boudha"; env.group.add(group);
  env.boudha = { center: center.clone(), height: y, top };
  env.landmarks.push({ id: "boudha", label: "The great stupa", pos: new THREE.Vector3(center.x, center.y + 22, center.z), radius: 24, dest: "summit" });
  env.vegetation.exclude(center.x, center.z, 70);
}
