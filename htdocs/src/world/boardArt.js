/* =========================================================
   Board faces — one painter per board type, drawn on a 2D
   canvas. Shared by the 3D world (as textures) and the admin
   panel (live preview), so what you design is what you ride by.
   Types: holo · classic · stele · banner · neon
   ========================================================= */

export const BOARD_TYPES = {
  holo:    { label: "Holo shrine",       w: 2048, h: 1152, note: "Floating glass panel over a carved stone plinth" },
  classic: { label: "Classic billboard", w: 2048, h: 1024, note: "Roadside billboard on steel legs with lamps" },
  stele:   { label: "Stone stele",       w: 1152, h: 1536, note: "Carved stone tablet with gold-leaf lettering" },
  banner:  { label: "Cloth banner",      w: 1024, h: 1792, note: "Hanging cloth on a bamboo pole, waves in the wind" },
  neon:    { label: "Neon sign",         w: 2048, h: 1152, note: "Glowing tubes on a dark sign — best at night" },
};
export const MIX_ORDER = ["holo", "stele", "classic", "banner", "neon", "holo"];

const FONT = { sans: "'Inter Tight', system-ui, sans-serif", serif: "'Instrument Serif', Georgia, serif", mono: "'JetBrains Mono', ui-monospace, monospace" };

/** Loads the fonts the painters use (resolves even if a font fails). */
export function ensureBoardFonts() {
  if (!document.fonts?.load) return Promise.resolve();
  return Promise.allSettled([
    document.fonts.load(`700 100px ${FONT.sans}`), document.fonts.load(`500 50px ${FONT.sans}`), document.fonts.load(`600 40px ${FONT.mono}`),
    document.fonts.load(`italic 400 80px ${FONT.serif}`), document.fonts.load(`400 80px ${FONT.serif}`),
  ]);
}

/* ---------- colour helpers ---------- */
const hex = (h, d = "#000000") => (/^#[0-9a-f]{6}$/i.test(h || "") ? h : d);
const rgb = h => { const n = parseInt(hex(h).slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
const rgba = (h, a) => { const [r, g, b] = rgb(h); return `rgba(${r},${g},${b},${a})`; };
const mix = (a, b, t) => { const A = rgb(a), B = rgb(b); return "#" + A.map((v, i) => Math.round(v + (B[i] - v) * t).toString(16).padStart(2, "0")).join(""); };
const lum = h => { const [r, g, b] = rgb(h); return (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255; };

/* ---------- text helpers ---------- */
function rr(g, x, y, w, h, r) { r = Math.min(r, w / 2, h / 2); g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
function fit(g, text, maxW) {
  text = String(text ?? "");
  if (g.measureText(text).width <= maxW) return text;
  let t = text; while (t.length > 2 && g.measureText(t + "…").width > maxW) t = t.slice(0, -1);
  return t.trimEnd() + "…";
}
function wrap(g, text, maxW, maxLines = 3) {
  const words = String(text ?? "").split(/\s+/).filter(Boolean), out = [];
  let cur = "";
  for (const w of words) {
    const next = cur ? cur + " " + w : w;
    if (g.measureText(next).width <= maxW || !cur) cur = next; else { out.push(cur); cur = w; }
    if (out.length === maxLines) break;
  }
  if (out.length < maxLines && cur) out.push(cur);
  if (out.length === maxLines && words.join(" ") !== out.join(" ")) out[maxLines - 1] = fit(g, out[maxLines - 1] + " …", maxW);
  return out.map(l => fit(g, l, maxW));
}
/** Largest font size (from `max` down to `min`) at which `text` fits in maxW. */
function sizeToFit(g, text, weight, family, max, min, maxW) {
  let s = max; for (; s > min; s -= 4) { g.font = `${weight} ${s}px ${family}`; if (g.measureText(text).width <= maxW) break; }
  g.font = `${weight} ${s}px ${family}`; return s;
}
function noise(g, w, h, n, color, size = 2) {
  g.fillStyle = color;
  for (let i = 0; i < n; i++) g.fillRect(Math.random() * w, Math.random() * h, size, size);
}

/** Normalises a board spec (missing values → sensible defaults). */
export function boardSpec(s = {}) {
  const lines = (s.lines || []).filter(Boolean).slice(0, 6), chips = (s.chips || []).filter(Boolean).slice(0, 8);
  return {
    type: BOARD_TYPES[s.type] ? s.type : "holo",
    accent: hex(s.accent, "#f4c45f"), accent2: hex(s.accent2, "#8fb3ff"), bg: hex(s.bg, "#0e1828"), text: hex(s.text, "#ffffff"),
    label: s.label || "", title: s.title || "", sub: s.sub || "", lines, chips,
    kicker: s.kicker || "", footer: s.footer ?? "TAP / CLICK FOR FULL DETAILS", brand: s.brand ?? "KK. · BEYOND THE HORIZON",
    link: !!s.link,
  };
}

/**
 * Paints a board face and returns the canvas.
 * @param {object} spec  {type, accent, bg, text, label, title, sub, lines[], chips[], kicker, footer, brand}
 * @param {object} [o]   {scale: 1, canvas}
 */
export function paintBoard(spec, o = {}) {
  const S = boardSpec(spec), T = BOARD_TYPES[S.type], k = o.scale || 1;
  const c = o.canvas || document.createElement("canvas");
  c.width = Math.round(T.w * k); c.height = Math.round(T.h * k);
  const g = c.getContext("2d");
  g.setTransform(k, 0, 0, k, 0, 0);
  g.clearRect(0, 0, T.w, T.h);
  g.textBaseline = "alphabetic";
  PAINT[S.type](g, S, T.w, T.h);
  return c;
}

const PAINT = {
  /* ---------------- holo: frosted glass, faint grid, cool glow ---------------- */
  holo(g, S, W, H) {
    rr(g, 6, 6, W - 12, H - 12, 64); g.save(); g.clip();
    const bg = g.createLinearGradient(0, 0, W, H);
    bg.addColorStop(0, rgba(S.bg, 0.86)); bg.addColorStop(0.6, rgba(mix(S.bg, "#000000", 0.4), 0.8)); bg.addColorStop(1, rgba(mix(S.bg, S.accent2, 0.12), 0.86));
    g.fillStyle = bg; g.fillRect(0, 0, W, H);
    g.strokeStyle = rgba(S.accent2, 0.06); g.lineWidth = 2;
    for (let x = 0; x < W; x += 64) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, H); g.stroke(); }
    for (let y = 0; y < H; y += 64) { g.beginPath(); g.moveTo(0, y); g.lineTo(W, y); g.stroke(); }
    const glow = g.createRadialGradient(W * 0.85, H * 0.1, 0, W * 0.85, H * 0.1, W * 0.6);
    glow.addColorStop(0, rgba(mix(S.accent2, "#3d7bff", 0.5), 0.3)); glow.addColorStop(1, rgba(S.accent2, 0));
    g.fillStyle = glow; g.fillRect(0, 0, W, H);
    g.restore();
    rr(g, 6, 6, W - 12, H - 12, 64); g.strokeStyle = rgba(S.accent, 0.9); g.lineWidth = 8; g.stroke();
    g.fillStyle = S.accent; g.fillRect(60, 110, 10, 230);
    const L = 120, maxW = W - L * 2;
    g.fillStyle = S.accent; g.font = `600 46px ${FONT.mono}`;
    g.fillText(fit(g, [S.kicker, S.label].filter(Boolean).join(" · ").toUpperCase(), maxW), L, 150);
    g.fillStyle = S.text; sizeToFit(g, S.title, 700, FONT.sans, 136, 72, maxW);
    g.fillText(fit(g, S.title, maxW), L, 320);
    let y = 320;
    if (S.sub) { g.fillStyle = mix(S.text, S.bg, 0.22); g.font = `italic 400 86px ${FONT.serif}`; y += 110; g.fillText(fit(g, S.sub, maxW), L, y); }
    y += 60;
    const room = Math.max(1, Math.floor((H - 150 - y - (S.chips.length ? 110 : 0)) / 86));
    g.font = `500 52px ${FONT.sans}`;
    for (const line of S.lines.slice(0, room)) {
      y += 86; g.fillStyle = S.accent; g.fillText("→", L, y); g.fillStyle = mix(S.text, S.bg, 0.1);
      g.fillText(fit(g, line, maxW - 80), L + 80, y);
    }
    if (S.chips.length) {
      let x = L; y += 70; g.font = `600 44px ${FONT.sans}`;
      for (const chip of S.chips) {
        const w = Math.min(g.measureText(chip).width + 70, maxW);
        if (x + w > W - L) { x = L; y += 104; if (y > H - 220) break; }
        rr(g, x, y, w, 80, 40); g.fillStyle = rgba(S.text, 0.06); g.fill(); g.strokeStyle = rgba(S.accent2, 0.55); g.lineWidth = 3; g.stroke();
        g.fillStyle = S.text; g.fillText(fit(g, chip, w - 70), x + 35, y + 56); x += w + 22;
      }
    }
    footer(g, S, W, H, L, rgba(S.accent2, 0.95), rgba(S.text, 0.45));
  },

  /* ---------------- classic: pasted paper billboard ---------------- */
  classic(g, S, W, H) {
    const paper = S.bg, ink = S.text, dark = lum(paper) < 0.45;
    g.fillStyle = paper; g.fillRect(0, 0, W, H);
    noise(g, W, H, 9000, rgba(dark ? "#ffffff" : "#000000", 0.035), 3);
    // poster sheets (the seams of a pasted billboard)
    g.strokeStyle = rgba(dark ? "#000000" : "#000000", 0.18); g.lineWidth = 3;
    for (let i = 1; i < 4; i++) { g.beginPath(); g.moveTo((W / 4) * i, 0); g.lineTo((W / 4) * i + 6, H); g.stroke(); }
    // header band
    g.fillStyle = S.accent; g.fillRect(0, 0, W, 150);
    g.fillStyle = mix(S.accent, "#000000", 0.25); g.fillRect(0, 150, W, 10);
    g.fillStyle = lum(S.accent) > 0.55 ? "#0b0d12" : "#ffffff"; g.font = `700 60px ${FONT.mono}`;
    g.fillText(fit(g, (S.label || " ").toUpperCase(), W * 0.6), 90, 98);
    g.textAlign = "right"; g.font = `600 44px ${FONT.mono}`; g.fillText(fit(g, S.kicker.toUpperCase(), W * 0.32), W - 90, 96); g.textAlign = "left";
    const L = 110, maxW = W - L * 2;
    g.fillStyle = ink; sizeToFit(g, S.title, 800, FONT.sans, 150, 80, maxW);
    g.fillText(fit(g, S.title, maxW), L, 330);
    let y = 330;
    if (S.sub) { g.fillStyle = S.accent; g.font = `italic 400 92px ${FONT.serif}`; y += 110; g.fillText(fit(g, S.sub, maxW), L, y); }
    y += 40;
    const room = Math.max(1, Math.floor((H - 130 - y - (S.chips.length ? 100 : 0)) / 76));
    g.font = `600 50px ${FONT.sans}`;
    for (const line of S.lines.slice(0, room)) {
      y += 76; g.fillStyle = S.accent; g.beginPath(); g.arc(L + 14, y - 16, 12, 0, 7); g.fill();
      g.fillStyle = mix(ink, paper, 0.12); g.fillText(fit(g, line, maxW - 60), L + 50, y);
    }
    if (S.chips.length) {
      let x = L; y += 50; g.font = `700 40px ${FONT.sans}`;
      for (const chip of S.chips) {
        const w = Math.min(g.measureText(chip).width + 60, maxW);
        if (x + w > W - L) break;
        rr(g, x, y, w, 70, 12); g.fillStyle = S.accent; g.fill();
        g.fillStyle = lum(S.accent) > 0.55 ? "#0b0d12" : "#ffffff"; g.fillText(fit(g, chip, w - 60), x + 30, y + 50); x += w + 18;
      }
    }
    g.fillStyle = rgba("#000000", 0.35); g.fillRect(0, H - 110, W, 110);
    g.fillStyle = rgba("#ffffff", 0.9); g.font = `600 38px ${FONT.mono}`;
    g.fillText(fit(g, S.footer ? S.footer + (S.link ? "  ↗" : "") : "", W * 0.6), L, H - 42);
    g.textAlign = "right"; g.fillStyle = rgba("#ffffff", 0.6); g.fillText(S.brand, W - L, H - 42); g.textAlign = "left";
    // weathering at the edges
    const v = g.createRadialGradient(W / 2, H / 2, H * 0.4, W / 2, H / 2, W * 0.62);
    v.addColorStop(0, "rgba(0,0,0,0)"); v.addColorStop(1, "rgba(0,0,0,0.28)"); g.fillStyle = v; g.fillRect(0, 0, W, H);
  },

  /* ---------------- stele: carved stone with gold leaf ---------------- */
  stele(g, S, W, H) {
    const stone = mix("#7a7266", S.bg, 0.25), arch = W / 2;
    const shape = () => { g.beginPath(); g.moveTo(0, H); g.lineTo(0, arch); g.arc(W / 2, arch, W / 2, Math.PI, 0); g.lineTo(W, H); g.closePath(); };
    shape(); g.save(); g.clip();
    const sg = g.createLinearGradient(0, 0, W, H); sg.addColorStop(0, mix(stone, "#ffffff", 0.12)); sg.addColorStop(1, mix(stone, "#000000", 0.3));
    g.fillStyle = sg; g.fillRect(0, 0, W, H);
    noise(g, W, H, 14000, "rgba(0,0,0,0.12)", 3); noise(g, W, H, 9000, "rgba(255,255,255,0.08)", 2);
    g.strokeStyle = "rgba(0,0,0,0.18)"; g.lineWidth = 2;   // hairline cracks
    for (let i = 0; i < 7; i++) { let x = Math.random() * W, y = Math.random() * H; g.beginPath(); g.moveTo(x, y); for (let j = 0; j < 6; j++) { x += (Math.random() - 0.5) * 90; y += Math.random() * 70; g.lineTo(x, y); } g.stroke(); }
    const moss = g.createLinearGradient(0, H * 0.82, 0, H); moss.addColorStop(0, "rgba(70,90,40,0)"); moss.addColorStop(1, "rgba(70,90,40,0.45)"); g.fillStyle = moss; g.fillRect(0, 0, W, H);
    g.restore();
    // carved border following the arch
    const inset = (d, col, w) => { g.beginPath(); g.moveTo(d, H - d); g.lineTo(d, arch); g.arc(W / 2, arch, W / 2 - d, Math.PI, 0); g.lineTo(W - d, H - d); g.closePath(); g.strokeStyle = col; g.lineWidth = w; g.stroke(); };
    inset(44, "rgba(0,0,0,0.45)", 8); inset(48, "rgba(255,255,255,0.18)", 3); inset(74, rgba(S.accent, 0.75), 4);
    // gold-leaf lotus emblem in the arch
    const cx = W / 2, cy = arch - 40;
    g.save(); g.translate(cx, cy); g.strokeStyle = S.accent; g.lineWidth = 6; g.shadowColor = "rgba(0,0,0,0.5)"; g.shadowOffsetY = 3;
    for (let i = 0; i < 8; i++) { g.rotate(Math.PI / 4); g.beginPath(); g.moveTo(0, -40); g.quadraticCurveTo(34, -100, 0, -150); g.quadraticCurveTo(-34, -100, 0, -40); g.stroke(); }
    g.beginPath(); g.arc(0, 0, 30, 0, 7); g.fillStyle = S.accent; g.fill(); g.restore();
    const engrave = (text, y, font, color, max) => {
      g.font = font; g.textAlign = "center"; const t = fit(g, text, max);
      g.fillStyle = "rgba(0,0,0,0.55)"; g.fillText(t, W / 2 + 3, y + 4); g.fillStyle = "rgba(255,255,255,0.22)"; g.fillText(t, W / 2 - 2, y - 2);
      g.fillStyle = color; g.fillText(t, W / 2, y); g.textAlign = "left";
    };
    const maxW = W - 220;
    let y = arch + 150;
    engrave([S.kicker, S.label].filter(Boolean).join(" · ").toUpperCase(), y, `600 40px ${FONT.mono}`, mix(S.accent, "#ffffff", 0.15), maxW);
    g.font = `400 112px ${FONT.serif}`;
    const tl = wrap(g, S.title, maxW, 2);
    for (const l of tl) { y += 120; engrave(l, y, `400 112px ${FONT.serif}`, S.accent, maxW); }
    if (S.sub) { y += 90; engrave(S.sub, y, `italic 400 72px ${FONT.serif}`, mix(S.text, stone, 0.15), maxW); }
    y += 30;
    g.fillStyle = rgba(S.accent, 0.8); g.fillRect(W / 2 - 120, y, 240, 4); y += 20;
    g.font = `600 42px ${FONT.sans}`;
    const chipLines = S.chips.length ? wrap(g, S.chips.slice(0, 4).join("  ·  "), maxW, 2) : [];
    const budget = Math.max(1, Math.floor((H - 170 - y - chipLines.length * 60) / 66));
    g.font = `500 50px ${FONT.sans}`;
    let used = 0;
    for (const line of S.lines) { const parts = wrap(g, line, maxW, 2); if (used + parts.length > budget) break; y += 12; for (const l of parts) { y += 64; engrave(l, y, `500 50px ${FONT.sans}`, mix(S.text, stone, 0.08), maxW); } used += parts.length; }
    if (chipLines.length) { y += 24; for (const l of chipLines) { y += 60; engrave(l, y, `600 42px ${FONT.sans}`, S.accent, maxW); } }
    engrave(S.footer ? S.footer + (S.link ? " ↗" : "") : "", H - 110, `600 34px ${FONT.mono}`, mix(S.text, stone, 0.3), maxW);
  },

  /* ---------------- banner: hanging cloth with prayer-flag stripes ---------------- */
  banner(g, S, W, H) {
    const cut = 150, cloth = S.bg;
    const shape = () => { g.beginPath(); g.moveTo(0, 0); g.lineTo(W, 0); g.lineTo(W, H - 40); g.lineTo(W / 2, H - 40 - cut); g.lineTo(0, H - 40); g.closePath(); };
    shape(); g.save(); g.clip();
    g.fillStyle = cloth; g.fillRect(0, 0, W, H);
    g.strokeStyle = rgba(lum(cloth) < 0.5 ? "#ffffff" : "#000000", 0.05); g.lineWidth = 1;   // weave
    for (let x = 0; x < W; x += 6) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, H); g.stroke(); }
    for (let y = 0; y < H; y += 6) { g.beginPath(); g.moveTo(0, y); g.lineTo(W, y); g.stroke(); }
    for (let i = 0; i < 7; i++) {   // soft vertical folds
      const x = (W / 7) * i + W / 14, f = g.createLinearGradient(x - 70, 0, x + 70, 0);
      f.addColorStop(0, "rgba(0,0,0,0)"); f.addColorStop(0.5, i % 2 ? "rgba(0,0,0,0.16)" : "rgba(255,255,255,0.07)"); f.addColorStop(1, "rgba(0,0,0,0)");
      g.fillStyle = f; g.fillRect(x - 70, 0, 140, H);
    }
    ["#2f6fdc", "#f3f3ef", "#d8343a", "#2e9a52", "#f2c230"].forEach((c, i) => { g.fillStyle = c; g.fillRect(0, 70 + i * 22, W, 22); });
    g.fillStyle = mix(cloth, "#000000", 0.35); g.fillRect(0, 0, W, 70);   // top hem
    g.restore();
    for (let i = 0; i < 5; i++) { const x = 90 + i * ((W - 180) / 4); g.beginPath(); g.arc(x, 36, 16, 0, 7); g.fillStyle = "#c9b27a"; g.fill(); g.beginPath(); g.arc(x, 36, 8, 0, 7); g.fillStyle = "#1a1a1a"; g.fill(); }
    g.strokeStyle = S.accent; g.lineWidth = 6; g.globalAlpha = 0.9;   // tassel fringe along the swallowtail
    for (let t = 0; t <= 1.0001; t += 1 / 24) {
      const side = t < 0.5, u = side ? t * 2 : (t - 0.5) * 2;
      const x = side ? u * (W / 2) : W / 2 + u * (W / 2), y = side ? H - 40 - u * cut : H - 40 - cut + u * cut;
      g.beginPath(); g.moveTo(x, y); g.lineTo(x, y + 34); g.stroke();
    }
    g.globalAlpha = 1;
    const cx = W / 2, maxW = W - 160; g.textAlign = "center";
    let y = 330;
    g.fillStyle = S.accent; g.font = `600 44px ${FONT.mono}`; g.fillText(fit(g, [S.kicker, S.label].filter(Boolean).join(" · ").toUpperCase(), maxW), cx, y);
    g.fillStyle = S.text; g.font = `800 132px ${FONT.sans}`;
    for (const l of wrap(g, S.title, maxW, 3)) { y += 146; g.fillText(l, cx, y); }
    if (S.sub) { g.fillStyle = S.accent; g.font = `italic 400 84px ${FONT.serif}`; for (const l of wrap(g, S.sub, maxW, 2)) { y += 96; g.fillText(l, cx, y); } }
    y += 40; g.fillStyle = rgba(S.accent, 0.9); g.fillRect(cx - 90, y, 180, 5); y += 10;
    g.font = `500 54px ${FONT.sans}`; g.fillStyle = mix(S.text, cloth, 0.12);
    const budget = Math.max(1, Math.floor((H - cut - 230 - y - (S.chips.length ? 180 : 0)) / 70));
    let used = 0;
    for (const line of S.lines) { const parts = wrap(g, line, maxW, 2); if (used + parts.length > budget) break; y += 18; for (const l of parts) { y += 70; g.fillText(l, cx, y); } used += parts.length; }
    if (S.chips.length) {
      g.font = `700 42px ${FONT.sans}`; y += 46;
      for (const chip of S.chips.slice(0, 3)) {
        if (y + 82 > H - cut - 150) break;
        y += 82; const w = Math.min(g.measureText(chip).width + 64, maxW);
        rr(g, cx - w / 2, y - 54, w, 72, 36); g.strokeStyle = S.accent; g.lineWidth = 3; g.stroke(); g.fillStyle = S.text; g.fillText(fit(g, chip, w - 60), cx, y - 4);
      }
    }
    g.fillStyle = rgba(S.text, 0.6); g.font = `600 32px ${FONT.mono}`; g.fillText(fit(g, S.footer ? S.footer + (S.link ? " ↗" : "") : "", maxW), cx, H - cut - 100);
    g.textAlign = "left";
  },

  /* ---------------- neon: glowing tubes on a dark sign ---------------- */
  neon(g, S, W, H) {
    const wall = mix(S.bg, "#000000", 0.55);
    rr(g, 0, 0, W, H, 40); g.save(); g.clip();
    g.fillStyle = wall; g.fillRect(0, 0, W, H);
    g.strokeStyle = "rgba(255,255,255,0.035)"; g.lineWidth = 4;   // brick courses behind the sign
    for (let y = 0, r = 0; y < H; y += 72, r++) { g.beginPath(); g.moveTo(0, y); g.lineTo(W, y); g.stroke(); for (let x = (r % 2) * 90; x < W; x += 180) { g.beginPath(); g.moveTo(x, y); g.lineTo(x, y + 72); g.stroke(); } }
    const v = g.createRadialGradient(W / 2, H / 2, 100, W / 2, H / 2, W * 0.7); v.addColorStop(0, rgba(S.accent, 0.1)); v.addColorStop(1, "rgba(0,0,0,0.5)"); g.fillStyle = v; g.fillRect(0, 0, W, H);
    g.restore();
    rr(g, 18, 18, W - 36, H - 36, 34); g.strokeStyle = "#2a2d33"; g.lineWidth = 14; g.stroke();
    for (const [x, y] of [[60, 60], [W - 60, 60], [60, H - 60], [W - 60, H - 60]]) { g.beginPath(); g.arc(x, y, 12, 0, 7); g.fillStyle = "#4a4f57"; g.fill(); }
    const tube = (draw, color, blur = 34) => {
      g.save(); g.shadowColor = color; g.shadowBlur = blur; g.strokeStyle = color; g.fillStyle = color;
      draw("glow"); g.shadowBlur = blur / 3; draw("glow"); g.restore();
      g.save(); g.strokeStyle = mix(color, "#ffffff", 0.7); g.fillStyle = mix(color, "#ffffff", 0.75); draw("core"); g.restore();
    };
    const L = 130, maxW = W - L * 2;
    g.font = `600 48px ${FONT.mono}`;
    const lab = fit(g, [S.kicker, S.label].filter(Boolean).join(" · ").toUpperCase(), maxW);
    tube(() => g.fillText(lab, L, 170), S.accent2, 24);
    sizeToFit(g, S.title, 700, FONT.sans, 150, 80, maxW);
    const title = fit(g, S.title, maxW);
    g.lineJoin = "round";
    tube(m => { g.lineWidth = m === "core" ? 3 : 9; g.strokeText(title, L, 360); }, S.accent, 46);
    let y = 360;
    if (S.sub) { g.font = `italic 400 88px ${FONT.serif}`; const sub = fit(g, S.sub, maxW); y += 115; tube(() => g.fillText(sub, L, y), mix(S.accent2, "#ffffff", 0.2), 22); }
    y += 40;
    g.font = `500 50px ${FONT.sans}`;
    const room = Math.max(1, Math.floor((H - 200 - y - (S.chips.length ? 110 : 0)) / 80));
    for (const line of S.lines.slice(0, room)) { y += 80; const t = fit(g, line, maxW - 70); const yy = y; tube(() => { g.fillText("›", L, yy); g.fillText(t, L + 60, yy); }, mix(S.text, S.accent2, 0.15), 14); }
    if (S.chips.length) {
      let x = L; y += 46; g.font = `600 40px ${FONT.sans}`;
      for (const chip of S.chips) {
        const w = Math.min(g.measureText(chip).width + 60, maxW);
        if (x + w > W - L) break;
        const xx = x, yy = y;
        tube(m => { g.lineWidth = m === "core" ? 2 : 5; rr(g, xx, yy, w, 70, 35); g.stroke(); g.fillText(fit(g, chip, w - 60), xx + 30, yy + 50); }, S.accent, 18);
        x += w + 20;
      }
    }
    g.font = `600 36px ${FONT.mono}`;
    const ft = fit(g, S.footer ? S.footer + (S.link ? "  ↗" : "") : "", W * 0.55);
    tube(() => g.fillText(ft, L, H - 100), S.accent2, 14);
    g.textAlign = "right"; g.fillStyle = "rgba(255,255,255,0.35)"; g.fillText(S.brand, W - L, H - 100); g.textAlign = "left";
  },
};

function footer(g, S, W, H, L, c1, c2) {
  g.font = `600 40px ${FONT.mono}`;
  g.fillStyle = c1; g.fillText(fit(g, S.footer ? S.footer + (S.link ? "  ↗" : "") : "", W * 0.6), L, H - 90);
  g.fillStyle = c2; g.textAlign = "right"; g.fillText(S.brand, W - 80, H - 90); g.textAlign = "left";
}

/** The board type used at a stop for a given global mode ("mix" or a type) and per-board override ("auto" or a type). */
export function resolveBoardType(mode, override, index = 0) {
  if (override && override !== "auto" && BOARD_TYPES[override]) return override;
  if (mode && mode !== "mix" && BOARD_TYPES[mode]) return mode;
  return MIX_ORDER[index % MIX_ORDER.length];
}
