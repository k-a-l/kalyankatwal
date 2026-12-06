import { WORLD, RIVER_BED } from "./TerrainSystem.js";
import { terai as teraiW, desert as desertW } from "./world/Biomes.js";
import { clamp } from "./utils/math.js";

/** Artistic shaded-relief maps: a north-up minimap and a full journey map. */
export class MapManager {
  constructor({ terrain, road, destinations, onSelect }) {
    this.terrain = terrain; this.road = road; this.destinations = destinations; this.onSelect = onSelect;
    this.W = 240; this.H = Math.round(240 * (WORLD.maxZ - WORLD.minZ) / (WORLD.maxX - WORLD.minX));
    this.discovered = new Set(["origin"]);
    this.mini = document.querySelector("[data-minimap]");
    this.big = document.querySelector("[data-bigmap]");
    this.bigWrap = document.querySelector("[data-bigmap-wrap]");
  }

  toPx(x, z, W = this.W, H = this.H) { return [((x - WORLD.minX) / (WORLD.maxX - WORLD.minX)) * W, ((z - WORLD.minZ) / (WORLD.maxZ - WORLD.minZ)) * H]; }

  *build() {
    const { W, H } = this, hs = new Float32Array(W * H);
    for (let j = 0; j < H; j++) {
      for (let i = 0; i < W; i++) {
        const x = WORLD.minX + (i / W) * (WORLD.maxX - WORLD.minX), z = WORLD.minZ + (j / H) * (WORLD.maxZ - WORLD.minZ);
        hs[j * W + i] = this.terrain.heightRaw(x, z);
      }
      if (j % 24 === 0) yield j / H;
    }
    const c = document.createElement("canvas"); c.width = W; c.height = H;
    const g = c.getContext("2d"), img = g.createImageData(W, H);
    const cell = (WORLD.maxX - WORLD.minX) / W;
    const ramp = [[0, [70, 104, 62]], [90, [96, 126, 72]], [200, [70, 96, 64]], [300, [142, 132, 106]], [420, [170, 165, 158]], [520, [236, 238, 242]], [1400, [255, 255, 255]]];
    const colAt = h => { for (let k = 1; k < ramp.length; k++) if (h <= ramp[k][0]) { const [h0, c0] = ramp[k - 1], [h1, c1] = ramp[k], t = (h - h0) / (h1 - h0); return c0.map((v, i) => v + (c1[i] - v) * t); } return ramp[ramp.length - 1][1]; };
    for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
      const h = hs[j * W + i];
      const hx = hs[j * W + Math.min(W - 1, i + 1)] - hs[j * W + Math.max(0, i - 1)], hz = hs[Math.min(H - 1, j + 1) * W + i] - hs[Math.max(0, j - 1) * W + i];
      const shade = clamp(0.78 + (-hx * 0.7 - hz * 0.5) / (cell * 2) * 1.6, 0.35, 1.25);
      let [r, gg, b] = colAt(h);
      // biome tints: brighter paddies on the Terai, ochre Mustang
      const z = WORLD.minZ + (j / H) * (WORLD.maxZ - WORLD.minZ), tw = teraiW(z), dw = desertW(z);
      if (tw > 0) { r += (104 - r) * tw * 0.55; gg += (146 - gg) * tw * 0.55; b += (72 - b) * tw * 0.55; }
      if (dw > 0) { const sand = h < 420 ? [196, 150, 98] : [214, 196, 170]; r += (sand[0] - r) * dw; gg += (sand[1] - gg) * dw; b += (sand[2] - b) * dw; }
      if (h < RIVER_BED + 3 && Math.abs(z - this.terrain.riverZ(WORLD.minX + (i / W) * (WORLD.maxX - WORLD.minX))) < 230) { r = 86; gg = 160; b = 170; }
      const contour = Math.abs(((h / 40) % 1) - 0.5) > 0.46 ? 0.86 : 1;
      const k = (j * W + i) * 4;
      img.data[k] = r * shade * contour; img.data[k + 1] = gg * shade * contour; img.data[k + 2] = b * shade * contour; img.data[k + 3] = 255;
    }
    g.putImageData(img, 0, 0);
    // river line
    g.strokeStyle = "rgba(120,200,210,0.9)"; g.lineWidth = 1.4; g.beginPath();
    for (let x = WORLD.minX; x <= WORLD.maxX; x += 20) { const [px, py] = this.toPx(x, this.terrain.riverZ(x)); x === WORLD.minX ? g.moveTo(px, py) : g.lineTo(px, py); }
    g.stroke();
    this.relief = c;
    // route path (in relief pixel space)
    this.route = [];
    for (let i = 0; i < this.road.n; i += 10) this.route.push(this.toPx(this.road.pos[i * 3], this.road.pos[i * 3 + 2]));
    this.drawBig();
    yield 1;
  }

  drawBig() {
    if (!this.big || !this.relief) return;
    const c = this.big, g = c.getContext("2d");
    const W = (c.width = this.W * 3), H = (c.height = this.H * 3);
    g.imageSmoothingEnabled = true; g.drawImage(this.relief, 0, 0, W, H);
    // vignette & tone
    const grd = g.createRadialGradient(W / 2, H / 2, W * 0.2, W / 2, H / 2, W); grd.addColorStop(0, "rgba(0,0,0,0)"); grd.addColorStop(1, "rgba(7,8,10,0.55)");
    g.fillStyle = grd; g.fillRect(0, 0, W, H);
    // route: glow + line
    for (const [w, s] of [[9, "rgba(244,196,95,0.25)"], [3, "#f4c45f"]]) {
      g.strokeStyle = s; g.lineWidth = w; g.lineJoin = "round"; g.beginPath();
      this.route.forEach(([x, y], k) => (k ? g.lineTo(x * 3, y * 3) : g.moveTo(x * 3, y * 3))); g.stroke();
    }
    g.fillStyle = "rgba(255,255,255,0.75)"; g.font = "600 15px 'JetBrains Mono', monospace"; g.textAlign = "center";
    g.fillText("N", W - 30, 34); g.fillRect(W - 31, 40, 2, 24);
    // place DOM markers
    const wrap = this.bigWrap?.querySelector("[data-bigmap-markers]"); if (!wrap) return;
    wrap.innerHTML = "";
    for (const d of this.destinations) {
      const [x, y] = this.toPx(d.pos.x, d.pos.z);
      const b = document.createElement("button");
      b.className = "map-marker"; b.style.left = `${(x / this.W) * 100}%`; b.style.top = `${(y / this.H) * 100}%`;
      b.dataset.dest = d.id; b.innerHTML = `<i>${d.index}</i><span>${d.name}</span>`;
      b.setAttribute("aria-label", `Travel to ${d.index} ${d.name}`);
      b.addEventListener("click", () => this.onSelect(d.id));
      wrap.appendChild(b);
    }
    this.bikeMarker = document.createElement("span"); this.bikeMarker.className = "map-bike"; wrap.appendChild(this.bikeMarker);
  }

  discover(id) { this.discovered.add(id); this.bigWrap?.querySelector(`[data-dest="${id}"]`)?.classList.add("is-found"); }

  update(bike, activeId) {
    if (!this.relief) return;
    // big map bike marker
    if (this.bikeMarker && this.bigWrap?.classList.contains("is-open")) {
      const [x, y] = this.toPx(bike.position.x, bike.position.z);
      this.bikeMarker.style.left = `${(x / this.W) * 100}%`; this.bikeMarker.style.top = `${(y / this.H) * 100}%`;
      this.bikeMarker.style.transform = `translate(-50%,-50%) rotate(${Math.atan2(bike.fwd.x, -bike.fwd.z)}rad)`;
    }
    // minimap
    const c = this.mini; if (!c) return;
    const S = c.width, g = c.getContext("2d"), zoom = 4.2;
    const [bx, by] = this.toPx(bike.position.x, bike.position.z);
    g.save(); g.clearRect(0, 0, S, S);
    g.beginPath(); g.arc(S / 2, S / 2, S / 2 - 1, 0, Math.PI * 2); g.clip();
    g.fillStyle = "#0c0e12"; g.fillRect(0, 0, S, S);
    g.translate(S / 2, S / 2); g.scale(zoom, zoom); g.translate(-bx, -by);
    g.imageSmoothingEnabled = true; g.globalAlpha = 0.95; g.drawImage(this.relief, 0, 0); g.globalAlpha = 1;
    g.strokeStyle = "#f4c45f"; g.lineWidth = 1.4 / zoom * 1.6; g.beginPath();
    this.route.forEach(([x, y], k) => (k ? g.lineTo(x, y) : g.moveTo(x, y))); g.stroke();
    for (const d of this.destinations) {
      const [x, y] = this.toPx(d.pos.x, d.pos.z);
      g.fillStyle = d.id === activeId ? "#3d7bff" : this.discovered.has(d.id) ? "#eef0f3" : "rgba(238,240,243,0.45)";
      g.beginPath(); g.arc(x, y, 3.2 / zoom * 2, 0, Math.PI * 2); g.fill();
    }
    g.restore();
    // bike arrow (always centre)
    g.save(); g.translate(S / 2, S / 2); g.rotate(Math.atan2(bike.fwd.x, -bike.fwd.z));
    g.fillStyle = "#3d7bff"; g.strokeStyle = "#fff"; g.lineWidth = 1.5;
    g.beginPath(); g.moveTo(0, -9); g.lineTo(6, 7); g.lineTo(0, 3); g.lineTo(-6, 7); g.closePath(); g.fill(); g.stroke(); g.restore();
    g.strokeStyle = "rgba(255,255,255,0.18)"; g.lineWidth = 1; g.beginPath(); g.arc(S / 2, S / 2, S / 2 - 1, 0, Math.PI * 2); g.stroke();
    g.fillStyle = "rgba(255,255,255,0.7)"; g.font = "600 10px 'JetBrains Mono', monospace"; g.textAlign = "center"; g.fillText("N", S / 2, 14);
  }
}
