import * as THREE from "three";
import { Builder } from "./Builder.js";
import { paintBoard, resolveBoardType } from "./boardArt.js";
import { SITE } from "../content.js";
import { PROFILE, EXPERIENCE, SKILLS, SKILL_GROUPS, PROJECTS } from "../config.js";

/* =========================================================
   Billboards in the world — five kinds, each with its own
   structure: holo shrine · classic billboard · stone stele ·
   cloth banner · neon sign. Stop boards carry the portfolio;
   road boards are placed anywhere along the route from the
   admin. Faces are painted by boardArt.js.
   ========================================================= */

/** Width in metres of each type at size 1 (the admin preview uses the same numbers). */
export const BOARD_WIDTH = { holo: 13, classic: 12, stele: 4.3, banner: 2.6, neon: 10 };

/** Built-in stop text (used when no published content is available). */
function builtinText(id) {
  const gh = PROFILE.socials.find(s => s.label === "GitHub"), li = PROFILE.socials.find(s => s.label === "LinkedIn");
  const grp = k => SKILLS.filter(s => s.group === k).slice(0, 5).map(s => s.name).join(" · ");
  switch (id) {
    case "origin": return { label: "Introduction", title: PROFILE.name, sub: PROFILE.title, lines: [PROFILE.location, ...SKILL_GROUPS.slice(0, 2).map(g => grp(g.key)).filter(Boolean), PROFILE.availability] };
    case "roots": return { label: "About me", title: "Rooted in curiosity.", sub: "Driven by discovery.", lines: PROFILE.interests.slice(0, 3), chips: PROFILE.stats.map(s => `${s.value} ${s.label}`) };
    case "crossing": return { label: "Experience", title: "The journey so far.", lines: EXPERIENCE.slice(0, 4).map(x => `${x.role} — ${x.org} · ${x.period}`) };
    case "workshop": return { label: "Skills", title: "Tools of the trade.", lines: SKILL_GROUPS.map(g => (grp(g.key) ? `${g.label} — ${grp(g.key)}` : "")).filter(Boolean).slice(0, 4) };
    case "ascent": return { label: "Projects", title: "Things I've built.", lines: PROJECTS.slice(0, 5).map((p, i) => `${String(i + 1).padStart(2, "0")}  ${p.title} — ${p.category}${p.ai ? "  · AI" : ""}`) };
    case "summit": return { label: "Contact", title: "Let's build something real.", lines: [PROFILE.email, gh ? `github.com/${gh.handle.replace("@", "")}` : "", li ? `LinkedIn · ${li.handle}` : "", PROFILE.availability].filter(Boolean) };
  }
  return { label: "", title: "", lines: [] };
}

/** Full spec for the board at a stop (null when the admin removed it). */
export function stopBoardSpec(dest, index) {
  const B = SITE.boards;
  let s;
  if (SITE.loaded && B) { s = B.stops?.[dest.id]; if (!s) return null; }
  else s = { type: "auto", ...builtinText(dest.id) };
  return {
    type: resolveBoardType(B?.mode || "mix", s.type, index), scale: (+s.scale || 1) * (+B?.scale || 1),
    accent: s.accent || B?.accent, bg: s.bg || B?.bg, text: s.text || B?.text, glow: s.glow !== false,
    label: s.label, title: s.title, sub: s.sub, lines: s.lines || [], chips: s.chips || [],
    kicker: `${dest.index} — ${dest.name}`, footer: B?.footer ?? "TAP / CLICK FOR FULL DETAILS", link: true,
  };
}
/** Boards placed along the road in the admin (empty when switched off). */
export function roadBoardSpecs() {
  const B = SITE.boards;
  if (!SITE.loaded || !B || B.road === false) return [];
  return (B.roadBoards || []).map((s, i) => {
    let footer = "";
    if (s.link?.type === "url") { try { footer = new URL(s.link.value).host.replace(/^www\./, "").toUpperCase(); } catch { footer = ""; } }
    else if (s.link?.type === "destination") footer = "TAP TO RIDE THERE";
    return {
      id: s.id, at: +s.at, side: s.side === "left" ? -1 : 1, distance: +s.distance || 8,
      type: resolveBoardType(B.mode || "mix", s.type, i + 1), scale: (+s.scale || 1) * (+B.scale || 1),
      accent: s.accent || B.accent, bg: s.bg || B.bg, text: s.text || B.text, glow: s.glow !== false,
      label: s.label, title: s.title, sub: s.sub, lines: s.lines || [], chips: s.chips || [], footer, link: s.link?.type !== "none" && !!s.link?.value, linkSpec: s.link,
    };
  });
}

/* ---------- textures & materials ---------- */
function faceTexture(spec, quality) {
  const c = paintBoard({ ...spec, brand: "KK. · BEYOND THE HORIZON" }, { scale: quality });
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return t;
}
function mandalaTexture() {
  const S = 512, c = document.createElement("canvas"); c.width = c.height = S;
  const g = c.getContext("2d"), cx = S / 2;
  g.fillStyle = "#3a3631"; g.fillRect(0, 0, S, S);
  g.strokeStyle = "#f4c45f"; g.lineWidth = 4;
  for (const r of [240, 200, 150, 90, 40]) { g.beginPath(); g.arc(cx, cx, r, 0, 7); g.stroke(); }
  for (let k = 0; k < 8; k++) { const a = (k / 8) * Math.PI * 2; g.save(); g.translate(cx, cx); g.rotate(a); g.beginPath(); g.moveTo(0, -95); g.quadraticCurveTo(38, -150, 0, -196); g.quadraticCurveTo(-38, -150, 0, -95); g.stroke(); g.restore(); }
  g.strokeRect(cx - 120, cx - 120, 240, 240);
  for (let k = 0; k < 4; k++) { g.save(); g.translate(cx, cx); g.rotate((k * Math.PI) / 2); g.strokeRect(-26, -150, 52, 30); g.restore(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
function glowTexture() {
  const c = document.createElement("canvas"); c.width = c.height = 128;
  const g = c.getContext("2d"), r = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  r.addColorStop(0, "rgba(255,255,255,0.9)"); r.addColorStop(0.35, "rgba(255,255,255,0.35)"); r.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = r; g.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(c);
}

export class BoardSet {
  /**
   * @param env  EnvironmentSystem
   * @param stopSites  [{dest, pos, yaw}]
   * @param roadSites  [{spec, pos, yaw, y}]
   */
  constructor(env, stopSites, roadSites = []) {
    this.env = env; this.items = [];
    this.uTime = { value: 0 };
    this.quality = env.preset?.name === "high" ? 1 : env.preset?.name === "medium" ? 0.75 : 0.6;
    this.B = new Builder();
    this.glowTex = glowTexture();
    this.shared = {
      mandala: mandalaTexture(),
      ringMat: new THREE.MeshBasicMaterial({ color: 0xf4c45f, transparent: true, opacity: 0.85 }),
      beamMat: new THREE.MeshBasicMaterial({ color: 0x8fb3ff, transparent: true, opacity: 0.22, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }),
      lampMat: new THREE.MeshStandardMaterial({ color: 0x222222, emissive: 0xfff1d6, emissiveIntensity: 0.4 }),
      bamboo: new THREE.MeshStandardMaterial({ color: 0xb59a63, roughness: 0.7 }),
      darkMetal: new THREE.MeshStandardMaterial({ color: 0x23262b, metalness: 0.7, roughness: 0.45 }),
    };
    this.shared.plinthTop = new THREE.MeshStandardMaterial({ map: this.shared.mandala, emissive: 0xf4c45f, emissiveMap: this.shared.mandala, emissiveIntensity: 0.6, roughness: 0.8 });
    env.boards = [];
    stopSites.forEach((site, i) => {
      const spec = stopBoardSpec(site.dest, i); if (!spec) return;
      const b = this.build(spec, site.pos, site.yaw, { kind: "board", dest: site.dest.id });
      env.boards.push({ dest: site.dest.id, screen: b.face, center: b.center, normal: b.normal, width: b.width, height: b.height });
    });
    for (const r of roadSites) this.build(r.spec, r.pos, r.yaw, { kind: "roadboard", spec: r.spec });
    const g = this.B.build(env.mats); g.name = "boards"; env.group.add(g);
  }

  build(spec, pos, yaw, data) {
    const env = this.env, gy = env.terrain.height(pos.x, pos.z);
    const m = this.B.mat(null, pos.x, gy, pos.z, 0, yaw, 0);
    const item = this[spec.type](spec, m, pos, gy, yaw);
    item.face.userData = { interactive: true, hover: false, phase: Math.random() * 6, ...data, title: spec.title };
    env.interactive.push(item.face);
    item.normal = new THREE.Vector3(Math.sin(yaw), 0, Math.cos(yaw));
    item.center = item.face.getWorldPosition(new THREE.Vector3());
    item.glow = spec.glow;
    env.vegetation.exclude(pos.x, pos.z, Math.max(6, item.width * 0.7));
    this.items.push(item);
    return item;
  }

  face(spec, w, h, matrix, opts = {}) {
    const tex = faceTexture(spec, this.quality);
    const geo = new THREE.PlaneGeometry(w, h, opts.segX || 1, opts.segY || 1);
    const mat = opts.basic
      ? new THREE.MeshBasicMaterial({ map: tex, transparent: !!opts.transparent, alphaTest: opts.alphaTest || 0, side: THREE.DoubleSide, depthWrite: !opts.transparent })
      : new THREE.MeshStandardMaterial({ map: tex, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 0.06, roughness: opts.rough ?? 0.85, metalness: 0, alphaTest: opts.alphaTest || 0, side: opts.alphaTest ? THREE.DoubleSide : THREE.FrontSide });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.applyMatrix4(matrix);
    mesh.castShadow = !opts.transparent; mesh.receiveShadow = !opts.basic;
    this.env.group.add(mesh);
    return mesh;
  }
  /** A soft additive glow behind a sign (brighter at night). */
  halo(matrix, w, h, color) {
    const mat = new THREE.MeshBasicMaterial({ map: this.glowTex, color: new THREE.Color(color || "#f4c45f"), transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false });
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
    mesh.applyMatrix4(matrix); mesh.renderOrder = 4;
    this.env.group.add(mesh);
    return mesh;
  }

  /* ---------------- holo shrine ---------------- */
  holo(spec, m) {
    const B = this.B, k = spec.scale, W = BOARD_WIDTH.holo * k, H = W * (1152 / 2048);
    const r = Math.max(2.4, 3.6 * Math.min(1.3, k));
    B.add("stone", new THREE.CylinderGeometry(r, r * 1.08, 0.6, 8), B.mat(m, 0, 0.3, 0, 0, Math.PI / 8, 0));
    B.add("stone", new THREE.CylinderGeometry(r * 0.83, r * 0.89, 0.5, 8), B.mat(m, 0, 0.85, 0, 0, Math.PI / 8, 0));
    const top = new THREE.Mesh(new THREE.CircleGeometry(r * 0.8, 48), this.shared.plinthTop); top.rotation.x = -Math.PI / 2; top.position.set(0, 1.11, 0); top.applyMatrix4(m); this.env.group.add(top);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(r * 0.92, 0.05, 8, 96), this.shared.ringMat); ring.rotation.x = Math.PI / 2; ring.position.set(0, 1.5, 0); ring.applyMatrix4(m); this.env.group.add(ring);
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.06, r * 0.45, 2.3, 24, 1, true), this.shared.beamMat); beam.position.set(0, 2.3, 0); beam.applyMatrix4(m); this.env.group.add(beam);
    const face = this.face(spec, W, H, this.B.mat(m, 0, 2.6 + H / 2, 0), { basic: true, transparent: true });
    const uTime = this.uTime;
    face.material.onBeforeCompile = sh => {
      sh.uniforms.uTime = uTime;
      sh.fragmentShader = sh.fragmentShader.replace("#include <common>", "#include <common>\nuniform float uTime;")
        .replace("#include <map_fragment>", `#include <map_fragment>
          float scan = 0.94 + 0.06 * sin(vMapUv.y * 900.0 - uTime * 4.0);
          float sweep = smoothstep(0.0, 0.04, abs(fract(vMapUv.y - uTime * 0.08) - 0.5) - 0.46);
          diffuseColor.rgb *= scan * 1.35;
          diffuseColor.rgb += vec3(0.25, 0.35, 0.6) * (1.0 - sweep) * 0.25 * diffuseColor.a;`);
    };
    face.material.customProgramCacheKey = () => "kk-holo";
    face.renderOrder = 5;
    return { type: "holo", face, ring, width: W, height: H, baseY: face.position.y, ringY: ring.position.y };
  }

  /* ---------------- classic billboard ---------------- */
  classic(spec, m) {
    const B = this.B, k = spec.scale, W = BOARD_WIDTH.classic * k, H = W / 2, lift = 3.4 * Math.max(0.7, k);
    const legX = W * 0.3;
    for (const x of [-legX, legX]) {
      B.box("steel", m, 0.34, lift + H * 0.7, 0.34, x, (lift + H * 0.7) / 2, -0.35);
      B.box("concrete", m, 1.1, 0.5, 1.1, x, 0.25, -0.35);
    }
    B.box("steel", m, W + 0.5, H + 0.5, 0.22, 0, lift + H / 2, -0.2, 0, 0, 0, 1.5);               // frame
    B.box("steel", m, W * 0.96, 0.08, 0.9, 0, lift - 0.35, 0.25);                                 // catwalk
    for (let i = 0; i <= 8; i++) B.cyl("steel", m, 0.025, 0.025, 0.9, 6, -W * 0.48 + (W * 0.96 * i) / 8, lift + 0.1, 0.66); // railing posts
    B.box("steel", m, W * 0.96, 0.05, 0.05, 0, lift + 0.55, 0.66);
    const lamps = [];
    for (let i = 0; i < 3; i++) {                                                                    // lamps on arms over the top edge
      const x = -W * 0.33 + (W * 0.33 * i);
      B.box("steel", m, 0.08, 0.08, 1.3, x, lift + H + 0.45, 0.4);
      const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.16, 0.3), this.shared.lampMat);
      lamp.applyMatrix4(B.mat(m, x, lift + H + 0.4, 1.05, -0.5, 0, 0)); this.env.group.add(lamp); lamps.push(lamp);
    }
    const face = this.face(spec, W, H, B.mat(m, 0, lift + H / 2, -0.05), { rough: 0.8 });
    const halo = this.halo(B.mat(m, 0, lift + H * 0.75, 0.2), W * 1.15, H * 1.3, "#fff1d6");
    return { type: "classic", face, halo, lamps, width: W, height: H };
  }

  /* ---------------- stone stele ---------------- */
  stele(spec, m) {
    const B = this.B, k = spec.scale, W = BOARD_WIDTH.stele * k, H = W * (1536 / 1152), r = W / 2, base = 0.7;
    const shape = new THREE.Shape();
    shape.moveTo(-r, 0); shape.lineTo(r, 0); shape.lineTo(r, H - r); shape.absarc(0, H - r, r, 0, Math.PI, false); shape.lineTo(-r, 0);
    const body = new THREE.ExtrudeGeometry(shape, { depth: 0.55 * k, bevelEnabled: true, bevelSize: 0.06, bevelThickness: 0.06, bevelSegments: 2, curveSegments: 24 });
    body.translate(0, 0, -0.55 * k - 0.02);
    const tilt = -0.05;
    B.add("rockwall", body, B.mat(m, 0, base, 0, tilt, 0, 0));
    B.box("stone", m, W * 1.35, base, 1.6 * k, 0, base / 2, -0.25 * k);
    B.box("stone", m, W * 1.6, 0.25, 2.0 * k, 0, 0.12, -0.25 * k);
    // the carved face: a flat shape whose UVs span the painted canvas
    const fg = new THREE.ShapeGeometry(shape, 24), pa = fg.attributes.position, uv = fg.attributes.uv;
    for (let i = 0; i < pa.count; i++) uv.setXY(i, (pa.getX(i) + r) / W, pa.getY(i) / H);
    const tex = faceTexture(spec, this.quality);
    const mat = new THREE.MeshStandardMaterial({ map: tex, alphaTest: 0.5, roughness: 0.92, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 0.03 });
    const face = new THREE.Mesh(fg, mat);
    face.applyMatrix4(B.mat(m, 0, base, 0.06, tilt, 0, 0)); face.castShadow = false; face.receiveShadow = true;
    this.env.group.add(face);
    // butter lamps at the foot (glow at night)
    const lamps = [];
    for (const x of [-W * 0.42, W * 0.42]) { const l = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.12, 0.12, 10), this.shared.lampMat); l.applyMatrix4(B.mat(m, x, base + 0.06, 0.45 * k)); this.env.group.add(l); lamps.push(l); }
    const halo = this.halo(B.mat(m, 0, base + H * 0.35, 0.5), W * 1.6, H * 0.9, "#ffcf7a");
    return { type: "stele", face, halo, lamps, width: W, height: H };
  }

  /* ---------------- cloth banner ---------------- */
  banner(spec, m) {
    const B = this.B, k = spec.scale, W = BOARD_WIDTH.banner * k, H = W * (1792 / 1024), top = H + 1.6 * Math.max(0.8, k);
    for (const x of [-W / 2 - 0.25, W / 2 + 0.25]) {
      this.B.add("bark", new THREE.CylinderGeometry(0.07 * k + 0.02, 0.09 * k + 0.02, top + 0.6, 10), B.mat(m, x, (top + 0.6) / 2, 0));
      for (let n = 1; n < 6; n++) this.B.add("bark", new THREE.TorusGeometry(0.085 * k + 0.02, 0.015, 6, 12), B.mat(m, x, (top * n) / 6, 0, Math.PI / 2, 0, 0)); // bamboo nodes
    }
    const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, W + 0.9, 10), this.shared.bamboo); bar.applyMatrix4(B.mat(m, 0, top, 0.02, 0, 0, Math.PI / 2)); this.env.group.add(bar);
    const face = this.face(spec, W, H, B.mat(m, 0, top - H / 2 - 0.05, 0.05), { segX: 6, segY: 18, alphaTest: 0.5, rough: 0.95 });
    const uTime = this.uTime, phase = Math.random() * 6;
    face.material.onBeforeCompile = sh => {
      sh.uniforms.uTime = uTime;
      sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nuniform float uTime;")
        .replace("#include <begin_vertex>", `#include <begin_vertex>
          float hang = 1.0 - uv.y;
          transformed.z += sin(uv.y * 5.0 + uTime * 1.7 + ${phase.toFixed(2)}) * 0.16 * hang + sin(uv.x * 6.0 + uTime * 2.3) * 0.05 * hang;
          transformed.x += sin(uTime * 0.9 + ${phase.toFixed(2)}) * 0.06 * hang;`);
    };
    face.material.customProgramCacheKey = () => "kk-banner-" + phase.toFixed(2);
    face.castShadow = true;
    return { type: "banner", face, width: W, height: H };
  }

  /* ---------------- neon sign ---------------- */
  neon(spec, m) {
    const B = this.B, k = spec.scale, W = BOARD_WIDTH.neon * k, H = W * (1152 / 2048), lift = 2.6 * Math.max(0.7, k);
    for (const x of [-W * 0.35, W * 0.35]) { B.cyl("steel", m, 0.14, 0.17, lift + H * 0.5, 10, x, (lift + H * 0.5) / 2, -0.3); B.box("concrete", m, 0.8, 0.4, 0.8, x, 0.2, -0.3); }
    const back = new THREE.Mesh(new THREE.BoxGeometry(W + 0.35, H + 0.35, 0.3), this.shared.darkMetal); back.applyMatrix4(B.mat(m, 0, lift + H / 2, -0.2)); back.castShadow = true; this.env.group.add(back);
    const face = this.face(spec, W, H, B.mat(m, 0, lift + H / 2, -0.02), { basic: true });
    face.material.color.setScalar(0.85);
    const halo = this.halo(B.mat(m, 0, lift + H / 2, 0.15), W * 1.5, H * 1.8, spec.accent || "#f4c45f");
    return { type: "neon", face, halo, width: W, height: H };
  }

  /** Per-frame: hover feedback, holo float & ring, banners wave, night glow. */
  update(dt, time, light) {
    this.uTime.value = time;
    const night = light?.night || 0;
    for (const it of this.items) {
      const u = it.face.userData, f = it.face;
      const target = u.hover ? 1.04 : 1;
      if (it.type === "holo") {
        f.position.y = it.baseY + Math.sin(time * 0.9 + u.phase) * 0.18;
        it.ring.rotation.z = time * 0.6 + u.phase; it.ring.position.y = it.ringY + Math.sin(time * 1.4 + u.phase) * 0.25;
      }
      if (it.type !== "banner") f.scale.setScalar(f.scale.x + (target - f.scale.x) * 0.12);
      const glow = it.glow ? night : 0;
      if (it.halo) it.halo.material.opacity = (it.type === "neon" ? 0.12 + glow * 0.5 : glow * 0.32) * (u.hover ? 1.3 : 1);
      if (it.type === "neon") f.material.color.setScalar(0.82 + glow * 0.45);
      else if (f.material.emissiveIntensity !== undefined) f.material.emissiveIntensity = (it.type === "classic" ? 0.05 + glow * 0.55 : 0.03 + glow * 0.25) + (u.hover ? 0.12 : 0);
    }
    this.shared.lampMat.emissiveIntensity = 0.3 + night * 3.2;
  }
}

/**
 * Picks spots for the road boards (World calls this before the terrain is generated so the
 * ground under each board can be levelled). Boards are nudged off bridges, villages, the tunnel
 * and the stops.
 */
export function placeRoadBoards(road, stopsS, avoid) {
  const out = [];
  const blocked = s => s < 40 || s > road.n - 60 || stopsS.some(x => Math.abs(x - s) < 70) || avoid.some(([a, b]) => s > a - 25 && s < b + 25) || out.some(o => Math.abs(o.s - s) < 45);
  for (const spec of roadBoardSpecs()) {
    let s0 = Math.round(Math.min(0.995, Math.max(0, spec.at)) * (road.n - 1)), s = null;
    for (let d = 0; d <= 400 && s === null; d += 5) for (const c of [s0 + d, s0 - d]) if (c > 0 && c < road.n - 1 && !blocked(c)) { s = c; break; }
    if (s === null) continue;
    const i3 = s * 3, hw = road.width[s] / 2;
    const t = new THREE.Vector3(road.tan[i3], 0, road.tan[i3 + 2]).normalize(), r = new THREE.Vector3(road.right[i3], 0, road.right[i3 + 2]).normalize();
    const pos = new THREE.Vector3(road.pos[i3], 0, road.pos[i3 + 2]).addScaledVector(r, spec.side * (hw + spec.distance + BOARD_WIDTH[spec.type] * spec.scale * 0.15));
    // face riders coming up the road, angled slightly toward the tarmac
    const normal = t.clone().negate().multiplyScalar(Math.cos(0.45)).addScaledVector(r, -spec.side * Math.sin(0.45)).normalize();
    out.push({ s, spec, pos, yaw: Math.atan2(normal.x, normal.z), y: road.pos[i3 + 1] });
  }
  return out;
}
