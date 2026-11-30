import * as THREE from "three";
import { Builder } from "./Builder.js";
import { PROFILE, EXPERIENCE, SKILLS, PROJECTS } from "../config.js";

/* =========================================================
   Destination billboards — every stop shows its portfolio
   content in the world. Clicking a board opens full details.
   ========================================================= */

function boardContent(id) {
  const email = PROFILE.email, gh = PROFILE.socials.find(s => s.label === "GitHub"), li = PROFILE.socials.find(s => s.label === "LinkedIn");
  switch (id) {
    case "origin": return { label: "Introduction", title: PROFILE.name, sub: PROFILE.title, lines: [PROFILE.location, "Java · Spring Boot · PostgreSQL · AWS", "Python & applied AI · Three.js", PROFILE.availability] };
    case "roots": return { label: "About me", title: "Rooted in curiosity.", sub: "Driven by discovery.", lines: ["Backend engineer from Nepal — APIs, data and pipelines", "Python & open-source AI: Whisper, local LLMs, TTS", "Years of teaching Java, Python and Spring Boot"], chips: PROFILE.stats.map(s => `${s.value} ${s.label}`) };
    case "crossing": return { label: "Experience", title: "The journey so far.", lines: EXPERIENCE.slice(0, 4).map(x => `${x.role} — ${x.org} · ${x.period}`) };
    case "workshop": return { label: "Skills", title: "Tools of the trade.", lines: ["Backend — Java · Spring Boot · PostgreSQL · Kafka · Redis", "AI — Python · Whisper · Local LLMs · Document analysis", "Cloud — AWS · Docker · CI/CD", "Frontend & 3D — JavaScript · Flutter · Three.js"] };
    case "ascent": return { label: "Projects", title: "Things I've built.", lines: PROJECTS.slice(0, 5).map((p, i) => `${String(i + 1).padStart(2, "0")}  ${p.title} — ${p.category}${p.ai ? "  · AI" : ""}`) };
    case "summit": return { label: "Contact", title: "Let's build something real.", lines: [email, gh ? `github.com/${gh.handle.replace("@", "")}` : "", li ? `LinkedIn · ${li.handle}` : "", PROFILE.availability].filter(Boolean) };
  }
  return { label: "", title: "", lines: [] };
}

function roundRect(g, x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }

export function boardTexture(d) {
  const W = 2048, H = 1152, c = document.createElement("canvas"); c.width = W; c.height = H;
  const g = c.getContext("2d"), C = boardContent(d.id);
  // frosted glass: translucent, rounded, with a faint grid and a cool glow
  roundRect(g, 6, 6, W - 12, H - 12, 64); g.save(); g.clip();
  const bg = g.createLinearGradient(0, 0, W, H); bg.addColorStop(0, "rgba(14,24,40,0.86)"); bg.addColorStop(0.6, "rgba(8,12,20,0.8)"); bg.addColorStop(1, "rgba(20,30,52,0.86)");
  g.fillStyle = bg; g.fillRect(0, 0, W, H);
  g.strokeStyle = "rgba(143,179,255,0.06)"; g.lineWidth = 2;
  for (let x = 0; x < W; x += 64) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, H); g.stroke(); }
  for (let y = 0; y < H; y += 64) { g.beginPath(); g.moveTo(0, y); g.lineTo(W, y); g.stroke(); }
  const glow = g.createRadialGradient(W * 0.85, H * 0.1, 0, W * 0.85, H * 0.1, W * 0.6); glow.addColorStop(0, "rgba(61,123,255,0.3)"); glow.addColorStop(1, "rgba(61,123,255,0)");
  g.fillStyle = glow; g.fillRect(0, 0, W, H);
  g.restore();
  roundRect(g, 6, 6, W - 12, H - 12, 64); g.strokeStyle = "rgba(244,196,95,0.9)"; g.lineWidth = 8; g.stroke();
  g.fillStyle = "#f4c45f"; g.fillRect(60, 110, 10, 230);
  const L = 120;
  g.fillStyle = "#f4c45f"; g.font = "600 46px 'JetBrains Mono', monospace";
  g.fillText(`${d.index} — ${d.name.toUpperCase()} · ${C.label.toUpperCase()}`, L, 150);
  g.fillStyle = "#ffffff"; g.font = `700 ${C.title.length > 22 ? 112 : 136}px 'Inter Tight', sans-serif`;
  g.fillText(C.title, L, 320);
  let y = 320;
  if (C.sub) { g.fillStyle = "#c9ced6"; g.font = "italic 400 86px 'Instrument Serif', Georgia, serif"; y += 110; g.fillText(C.sub, L, y); }
  y += 60;
  g.font = "500 52px 'Inter Tight', sans-serif";
  for (const line of C.lines || []) {
    y += 86; g.fillStyle = "#f4c45f"; g.fillText("→", L, y); g.fillStyle = "#e7eaee";
    let t = line; while (g.measureText(t).width > W - L * 2 - 80 && t.length > 4) t = t.slice(0, -2);
    g.fillText(t === line ? t : t + "…", L + 80, y);
  }
  if (C.chips) {
    let x = L; y += 70; g.font = "600 44px 'Inter Tight', sans-serif";
    for (const chip of C.chips) {
      const w = g.measureText(chip).width + 70;
      if (x + w > W - L) { x = L; y += 104; }
      roundRect(g, x, y, w, 80, 40); g.fillStyle = "rgba(255,255,255,0.06)"; g.fill(); g.strokeStyle = "rgba(143,179,255,0.55)"; g.lineWidth = 3; g.stroke();
      g.fillStyle = "#ffffff"; g.fillText(chip, x + 35, y + 56); x += w + 22;
    }
  }
  g.fillStyle = "rgba(143,179,255,0.95)"; g.font = "600 40px 'JetBrains Mono', monospace";
  g.fillText("TAP / CLICK FOR FULL DETAILS  ↗", L, H - 90);
  g.fillStyle = "rgba(255,255,255,0.45)"; g.textAlign = "right"; g.fillText("KK. · BEYOND THE HORIZON", W - 80, H - 90);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return t;
}

function mandalaTexture() {
  const S = 512, c = document.createElement("canvas"); c.width = c.height = S;
  const g = c.getContext("2d"), cx = S / 2;
  g.fillStyle = "#3a3631"; g.fillRect(0, 0, S, S);
  g.strokeStyle = "#f4c45f"; g.lineWidth = 4;
  for (const r of [240, 200, 150, 90, 40]) { g.beginPath(); g.arc(cx, cx, r, 0, 7); g.stroke(); }
  for (let k = 0; k < 8; k++) { // lotus petals
    const a = (k / 8) * Math.PI * 2; g.save(); g.translate(cx, cx); g.rotate(a);
    g.beginPath(); g.moveTo(0, -95); g.quadraticCurveTo(38, -150, 0, -196); g.quadraticCurveTo(-38, -150, 0, -95); g.stroke(); g.restore();
  }
  g.strokeRect(cx - 120, cx - 120, 240, 240);
  for (let k = 0; k < 4; k++) { g.save(); g.translate(cx, cx); g.rotate((k * Math.PI) / 2); g.strokeRect(-26, -150, 52, 30); g.restore(); } // gates
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

/**
 * Holo-shrines: one per destination. A carved stone plinth with a glowing mandala,
 * a slowly turning light ring, and a floating translucent glass panel that carries
 * the portfolio content. Tap/click the panel for full details.
 */
export function buildBoards(env, sites) {
  const { terrain, mats } = env, B = new Builder();
  env.boards = [];
  const W = 13, H = 7.3;
  const mandala = mandalaTexture();
  const plinthTop = new THREE.MeshStandardMaterial({ map: mandala, emissive: 0xf4c45f, emissiveMap: mandala, emissiveIntensity: 0.6, roughness: 0.8 });
  const ringMat = new THREE.MeshBasicMaterial({ color: 0xf4c45f, transparent: true, opacity: 0.85 });
  const beamMat = new THREE.MeshBasicMaterial({ color: 0x8fb3ff, transparent: true, opacity: 0.22, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
  const uTime = { value: 0 };
  env.boardTime = uTime;
  for (const site of sites) {
    const { dest, pos, yaw } = site;
    const gy = terrain.height(pos.x, pos.z);
    const m = B.mat(null, pos.x, gy, pos.z, 0, yaw, 0);
    // stepped stone plinth (like a temple base)
    B.add("stone", new THREE.CylinderGeometry(3.6, 3.9, 0.6, 8), B.mat(m, 0, 0.3, 0, 0, Math.PI / 8, 0));
    B.add("stone", new THREE.CylinderGeometry(3.0, 3.2, 0.5, 8), B.mat(m, 0, 0.85, 0, 0, Math.PI / 8, 0));
    const top = new THREE.Mesh(new THREE.CircleGeometry(2.9, 48), plinthTop); top.rotation.x = -Math.PI / 2; top.position.set(0, 1.11, 0); top.applyMatrix4(m); env.group.add(top);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(3.3, 0.05, 8, 96), ringMat); ring.rotation.x = Math.PI / 2; ring.position.set(pos.x, gy + 1.5, pos.z); env.group.add(ring);
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 1.6, 2.3, 24, 1, true), beamMat); beam.position.set(0, 2.3, 0); beam.applyMatrix4(m); env.group.add(beam);
    // floating glass panel
    const tex = boardTexture(dest);
    const mat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, side: THREE.DoubleSide, depthWrite: false });
    mat.onBeforeCompile = sh => {
      sh.uniforms.uTime = uTime;
      sh.fragmentShader = sh.fragmentShader.replace("#include <common>", "#include <common>\nuniform float uTime;")
        .replace("#include <map_fragment>", `#include <map_fragment>
          float scan = 0.94 + 0.06 * sin(vMapUv.y * 900.0 - uTime * 4.0);
          float sweep = smoothstep(0.0, 0.04, abs(fract(vMapUv.y - uTime * 0.08) - 0.5) - 0.46);
          diffuseColor.rgb *= scan * 1.35;
          diffuseColor.rgb += vec3(0.25, 0.35, 0.6) * (1.0 - sweep) * 0.25 * diffuseColor.a;`);
    };
    mat.customProgramCacheKey = () => "kk-holo";
    const screen = new THREE.Mesh(new THREE.PlaneGeometry(W, H), mat);
    const baseY = 1.1 + 1.5 + H / 2;
    screen.applyMatrix4(B.mat(m, 0, baseY, 0));
    screen.renderOrder = 5;
    screen.userData = { interactive: true, kind: "board", dest: dest.id, baseY: screen.position.y, phase: Math.random() * 6 };
    env.group.add(screen); env.interactive.push(screen);
    const center = screen.position.clone();
    env.boards.push({ dest: dest.id, screen, ring, center, normal: new THREE.Vector3(Math.sin(yaw), 0, Math.cos(yaw)) });
    env.vegetation.exclude(pos.x, pos.z, 10);
  }
  const g = B.build(mats); g.name = "holo-shrines"; env.group.add(g);
}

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
