import * as THREE from "three";
import { createNoise2D, fbm, mulberry32 } from "./noise.js";

const cv = (w, h) => { const c = document.createElement("canvas"); c.width = w; c.height = h; return c; };
const tex = (c, { repeat = false, srgb = true, aniso = 8 } = {}) => {
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = aniso; t.needsUpdate = true;
  return t;
};

/** Tileable RGB value noise at three frequencies (R low, G mid, B high). */
export function noiseTexture(size = 256) {
  const c = cv(size, size), g = c.getContext("2d"), img = g.createImageData(size, size);
  const rnd = mulberry32(9);
  const layer = cells => {
    const grid = new Float32Array(cells * cells).map(() => rnd());
    return (x, y) => {
      const fx = (x / size) * cells, fy = (y / size) * cells, ix = Math.floor(fx), iy = Math.floor(fy), tx = fx - ix, ty = fy - iy;
      const s = t => t * t * (3 - 2 * t), at = (i, j) => grid[((j + cells) % cells) * cells + ((i + cells) % cells)];
      const a = at(ix, iy), b = at(ix + 1, iy), c2 = at(ix, iy + 1), d = at(ix + 1, iy + 1);
      return (a + (b - a) * s(tx)) * (1 - s(ty)) + (c2 + (d - c2) * s(tx)) * s(ty);
    };
  };
  const L = [[layer(4), layer(8), layer(16)], [layer(16), layer(32)], [layer(64), layer(128)]];
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const i = (y * size + x) * 4;
    img.data[i] = (L[0][0](x, y) * 0.5 + L[0][1](x, y) * 0.3 + L[0][2](x, y) * 0.2) * 255;
    img.data[i + 1] = (L[1][0](x, y) * 0.6 + L[1][1](x, y) * 0.4) * 255;
    img.data[i + 2] = (L[2][0](x, y) * 0.6 + L[2][1](x, y) * 0.4) * 255;
    img.data[i + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  return tex(c, { repeat: true, srgb: false });
}

function grain(g, w, h, alpha, seed = 1, scale = 1) {
  const r = mulberry32(seed), img = g.getImageData(0, 0, w, h);
  for (let i = 0; i < img.data.length; i += 4) {
    const n = (r() - 0.5) * 255 * alpha * scale;
    img.data[i] += n; img.data[i + 1] += n; img.data[i + 2] += n;
  }
  g.putImageData(img, 0, 0);
}

/** Asphalt with Nepali-highway markings. u = across (0..1), v = along. */
export function asphaltTextures() {
  const W = 256, H = 1024, c = cv(W, H), g = c.getContext("2d");
  g.fillStyle = "#3b3c3f"; g.fillRect(0, 0, W, H);
  const r = mulberry32(3);
  for (let k = 0; k < 90; k++) { // repair patches & wear
    g.fillStyle = `rgba(${r() < 0.5 ? "20,20,22" : "80,80,82"},${0.08 + r() * 0.12})`;
    g.beginPath(); g.ellipse(r() * W, r() * H, 10 + r() * 50, 20 + r() * 120, r() * 3, 0, 7); g.fill();
  }
  // tyre tracks
  for (const x of [0.28, 0.4, 0.6, 0.72]) { const grd = g.createLinearGradient(x * W - 14, 0, x * W + 14, 0); grd.addColorStop(0, "rgba(0,0,0,0)"); grd.addColorStop(0.5, "rgba(15,15,16,0.22)"); grd.addColorStop(1, "rgba(0,0,0,0)"); g.fillStyle = grd; g.fillRect(x * W - 14, 0, 28, H); }
  grain(g, W, H, 0.22, 5);
  // edge lines + dashed centre
  g.fillStyle = "rgba(235,232,220,0.85)";
  g.fillRect(W * 0.035, 0, 5, H); g.fillRect(W * 0.965 - 5, 0, 5, H);
  g.fillStyle = "rgba(240,236,220,0.9)";
  for (let y = 0; y < H; y += 256) g.fillRect(W / 2 - 3, y + 40, 6, 130);
  grain(g, W, H, 0.08, 6);
  const map = tex(c, { repeat: true });
  // roughness
  const c2 = cv(128, 512), g2 = c2.getContext("2d");
  g2.fillStyle = "#e4e4e4"; g2.fillRect(0, 0, 128, 512);
  g2.fillStyle = "#9a9a9a"; g2.fillRect(2, 0, 3, 512); g2.fillRect(123, 0, 3, 512);
  for (let y = 0; y < 512; y += 128) g2.fillRect(62, y + 20, 4, 65);
  grain(g2, 128, 512, 0.25, 7);
  const rough = tex(c2, { repeat: true, srgb: false });
  return { map, rough };
}

export function gravelTexture() {
  const c = cv(256, 256), g = c.getContext("2d"), r = mulberry32(12);
  g.fillStyle = "#8b8072"; g.fillRect(0, 0, 256, 256);
  for (let k = 0; k < 1600; k++) { const s = 1 + r() * 3.5, v = 90 + r() * 90; g.fillStyle = `rgb(${v},${v * 0.94},${v * 0.86})`; g.beginPath(); g.arc(r() * 256, r() * 256, s, 0, 7); g.fill(); }
  grain(g, 256, 256, 0.15, 13);
  return tex(c, { repeat: true });
}

/** Generic material textures */
export function surfaceTextures() {
  const r = mulberry32(21);
  // Newari brick
  const b = cv(256, 256), gb = b.getContext("2d");
  gb.fillStyle = "#5a2a1d"; gb.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 16) for (let x = (y / 16) % 2 ? -16 : 0; x < 256; x += 32) {
    const v = 0.8 + r() * 0.35; gb.fillStyle = `rgb(${150 * v},${66 * v},${44 * v})`; gb.fillRect(x + 1, y + 1, 30, 14);
  }
  grain(gb, 256, 256, 0.12, 22);
  // dark carved wood
  const w = cv(128, 128), gw = w.getContext("2d");
  gw.fillStyle = "#3a2417"; gw.fillRect(0, 0, 128, 128);
  for (let k = 0; k < 60; k++) { gw.strokeStyle = `rgba(${20 + r() * 40},${12 + r() * 20},8,0.5)`; gw.beginPath(); const x = r() * 128; gw.moveTo(x, 0); gw.bezierCurveTo(x + 6, 40, x - 6, 80, x + 3, 128); gw.stroke(); }
  for (let y = 8; y < 128; y += 24) { gw.fillStyle = "rgba(0,0,0,0.25)"; gw.fillRect(0, y, 128, 3); }
  // stone
  const s = cv(256, 256), gs = s.getContext("2d");
  gs.fillStyle = "#6f6a62"; gs.fillRect(0, 0, 256, 256);
  for (let k = 0; k < 140; k++) { const v = 90 + r() * 70; gs.fillStyle = `rgb(${v},${v * 0.97},${v * 0.92})`; gs.strokeStyle = "rgba(30,28,25,0.6)"; gs.beginPath(); gs.ellipse(r() * 256, r() * 256, 10 + r() * 22, 7 + r() * 14, r() * 3, 0, 7); gs.fill(); gs.stroke(); }
  grain(gs, 256, 256, 0.18, 23);
  // corrugated tin roof
  const t = cv(128, 128), gt = t.getContext("2d");
  for (let x = 0; x < 128; x++) { const v = 150 + Math.sin(x / 128 * Math.PI * 16) * 45; gt.fillStyle = `rgb(${v * 0.75},${v * 0.82},${v * 0.9})`; gt.fillRect(x, 0, 1, 128); }
  grain(gt, 128, 128, 0.12, 24);
  // whitewash plaster
  const p = cv(128, 128), gp = p.getContext("2d");
  gp.fillStyle = "#e9e3d6"; gp.fillRect(0, 0, 128, 128); grain(gp, 128, 128, 0.1, 25);
  return { brick: tex(b, { repeat: true }), wood: tex(w, { repeat: true }), stone: tex(s, { repeat: true }), tin: tex(t, { repeat: true }), plaster: tex(p, { repeat: true }) };
}

/** Buddha eyes for the stupa harmika */
export function stupaEyesTexture() {
  const c = cv(512, 256), g = c.getContext("2d");
  g.fillStyle = "#f3efe6"; g.fillRect(0, 0, 512, 256);
  g.strokeStyle = "#1c2b4a"; g.fillStyle = "#1c2b4a"; g.lineCap = "round"; g.lineWidth = 9;
  for (const cx of [170, 342]) {
    g.beginPath(); g.moveTo(cx - 70, 108); g.quadraticCurveTo(cx, 60, cx + 70, 108); g.stroke(); // brow
    g.beginPath(); g.moveTo(cx - 62, 140); g.quadraticCurveTo(cx, 108, cx + 62, 140); g.quadraticCurveTo(cx, 156, cx - 62, 140); g.fillStyle = "#fbfaf6"; g.fill(); g.lineWidth = 6; g.stroke();
    g.fillStyle = "#1c2b4a"; g.beginPath(); g.arc(cx, 136, 15, 0, 7); g.fill(); g.lineWidth = 9;
  }
  g.fillStyle = "#c0392b"; g.beginPath(); g.arc(256, 78, 9, 0, 7); g.fill(); // urna
  g.strokeStyle = "#1c2b4a"; g.lineWidth = 10; g.beginPath(); // stylised nose (Nepali numeral one)
  g.moveTo(244, 150); g.quadraticCurveTo(278, 152, 262, 178); g.quadraticCurveTo(246, 200, 270, 222); g.stroke();
  return tex(c);
}

export function signTexture(lines, { w = 512, h = 192, bg = "#7a1f14", fg = "#f6d98a", border = "#f6d98a" } = {}) {
  const c = cv(w, h), g = c.getContext("2d");
  g.fillStyle = bg; g.fillRect(0, 0, w, h);
  g.strokeStyle = border; g.lineWidth = 6; g.strokeRect(8, 8, w - 16, h - 16);
  g.fillStyle = fg; g.textAlign = "center"; g.textBaseline = "middle";
  lines.forEach((l, i) => { g.font = l.font; g.fillText(l.text, w / 2, h * l.y); });
  return tex(c);
}

/** Soft round sprite / cloud puff */
export function spriteTexture(kind = "soft") {
  const s = 128, c = cv(s, s), g = c.getContext("2d");
  if (kind === "soft") {
    const grd = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    grd.addColorStop(0, "rgba(255,255,255,1)"); grd.addColorStop(0.35, "rgba(255,255,255,0.6)"); grd.addColorStop(1, "rgba(255,255,255,0)");
    g.fillStyle = grd; g.fillRect(0, 0, s, s);
  } else if (kind === "cloud") {
    const n = createNoise2D(31), img = g.createImageData(s, s);
    for (let y = 0; y < s; y++) for (let x = 0; x < s; x++) {
      const dx = (x - 64) / 64, dy = (y - 64) / 64, d = Math.sqrt(dx * dx + dy * dy);
      const v = Math.max(0, (fbm(n, x / 30, y / 30, 4) * 0.5 + 0.6) * (1 - d * d * 1.1));
      const i = (y * s + x) * 4; img.data[i] = img.data[i + 1] = img.data[i + 2] = 255; img.data[i + 3] = Math.min(255, v * 255);
    }
    g.putImageData(img, 0, 0);
  } else if (kind === "shaft") {
    const grd = g.createLinearGradient(0, 0, s, 0);
    grd.addColorStop(0, "rgba(255,255,255,0)"); grd.addColorStop(0.5, "rgba(255,255,255,0.9)"); grd.addColorStop(1, "rgba(255,255,255,0)");
    g.fillStyle = grd; g.fillRect(0, 0, s, s);
    const v = g.createLinearGradient(0, 0, 0, s); v.addColorStop(0, "rgba(0,0,0,0)"); v.addColorStop(0.25, "rgba(0,0,0,1)"); v.addColorStop(1, "rgba(0,0,0,0)");
    g.globalCompositeOperation = "destination-in"; g.fillStyle = v; g.fillRect(0, 0, s, s);
  }
  return tex(c, { srgb: true });
}

/** Prayer-flag cloth: subtle printed lines over white (tinted per instance). */
export function flagTexture() {
  const c = cv(64, 64), g = c.getContext("2d");
  g.fillStyle = "#fff"; g.fillRect(0, 0, 64, 64);
  g.fillStyle = "rgba(0,0,0,0.22)";
  for (let y = 10; y < 56; y += 6) g.fillRect(8, y, 48 - (y % 12), 2);
  g.strokeStyle = "rgba(0,0,0,0.25)"; g.lineWidth = 2; g.strokeRect(20, 16, 24, 22);
  return tex(c);
}

/** Text panel used by the workshop hologram tiles */
export function tileTexture(title, sub) {
  const c = cv(512, 320), g = c.getContext("2d");
  const grd = g.createLinearGradient(0, 0, 512, 320); grd.addColorStop(0, "rgba(20,32,60,0.92)"); grd.addColorStop(1, "rgba(8,12,22,0.92)");
  g.fillStyle = grd; g.fillRect(0, 0, 512, 320);
  g.strokeStyle = "rgba(143,179,255,0.9)"; g.lineWidth = 3; g.strokeRect(6, 6, 500, 308);
  g.fillStyle = "rgba(143,179,255,0.9)"; g.font = "500 24px 'JetBrains Mono', monospace"; g.fillText(sub.toUpperCase(), 34, 64);
  g.fillStyle = "#ffffff"; g.font = "700 64px 'Inter Tight', system-ui, sans-serif"; g.fillText(title, 32, 190);
  g.fillStyle = "rgba(255,255,255,0.15)"; g.fillRect(34, 236, 444, 2);
  g.fillStyle = "rgba(255,255,255,0.55)"; g.font = "400 22px 'JetBrains Mono', monospace"; g.fillText("TAP / CLICK TO INSPECT", 34, 276);
  return tex(c);
}

/** Load an image (SVG ok) into a canvas texture */
export function imageTexture(url, w = 1600, h = 1000) {
  const c = cv(w, h), g = c.getContext("2d");
  g.fillStyle = "#0b0d12"; g.fillRect(0, 0, w, h);
  const t = tex(c);
  const img = new Image();
  const done = new Promise(res => {
    img.onload = () => { g.drawImage(img, 0, 0, w, h); t.needsUpdate = true; res(t); };
    img.onerror = () => res(t);
  });
  img.src = url;
  t.userData.ready = done;
  return t;
}
