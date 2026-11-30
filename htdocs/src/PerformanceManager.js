/* Quality presets, device detection and runtime adaptation. */

export const PRESETS = {
  low: { name: "low", maxDpr: 2, shadows: 0, post: false, bloom: false, msaa: 0, msaaNative: true, vegetation: 0.32, grass: 0, drawDistance: 5200, particles: 0.35, clouds: 10, shafts: false, transmission: false },
  medium: { name: "medium", maxDpr: 1.5, shadows: 1024, post: true, bloom: false, msaa: 2, msaaNative: false, vegetation: 0.62, grass: 0.45, drawDistance: 7500, particles: 0.7, clouds: 22, shafts: true, transmission: false },
  high: { name: "high", maxDpr: 2, shadows: 2048, post: true, bloom: true, msaa: 4, msaaNative: false, vegetation: 1, grass: 1, drawDistance: 11000, particles: 1, clouds: 34, shafts: true, transmission: true },
};

export class PerformanceManager {
  constructor() {
    this.isTouch = matchMedia("(pointer: coarse)").matches || navigator.maxTouchPoints > 1;
    this.isMobile = this.isTouch && Math.min(screen.width, screen.height) < 820;
    this.reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
    let saved = null; try { saved = localStorage.getItem("kk-quality"); } catch {}
    const q = new URLSearchParams(location.search).get("quality");
    this.mode = ["low", "medium", "high"].includes(q) ? q : saved && saved !== "auto" ? saved : "auto";
    this.presetName = this.mode === "auto" ? this.detect() : this.mode;
    this.preset = PRESETS[this.presetName];
    this.dprScale = 1;
    this.samples = []; this.lastAdapt = performance.now(); this.listeners = [];
    this.fps = 60;
  }

  detect() {
    if (this.isMobile) return "low";
    let gpu = "";
    try {
      const gl = document.createElement("canvas").getContext("webgl");
      const ext = gl && gl.getExtension("WEBGL_debug_renderer_info");
      gpu = ext ? String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL)).toLowerCase() : "";
    } catch {}
    const cores = navigator.hardwareConcurrency || 4, mem = navigator.deviceMemory || 8;
    if (/swiftshader|llvmpipe|software|basic render/.test(gpu)) return "low";
    if (this.isTouch) return "low"; // tablets
    if (/nvidia|geforce|rtx|radeon rx|apple m[1-9] (pro|max|ultra)|apple m[2-9]/.test(gpu) && cores >= 8) return "high";
    if (/intel|uhd|iris|mali|adreno|powervr/.test(gpu) || mem <= 4 || cores <= 4) return "medium";
    return cores >= 8 ? "high" : "medium";
  }

  get pixelRatio() { return Math.max(0.6, Math.min(window.devicePixelRatio || 1, this.preset.maxDpr) * this.dprScale); }

  set(mode) {
    this.mode = mode; try { localStorage.setItem("kk-quality", mode); } catch {}
    const name = mode === "auto" ? this.detect() : mode;
    this.presetName = name; this.preset = PRESETS[name]; this.dprScale = 1;
    this.listeners.forEach(fn => fn(this.preset, "preset"));
  }
  onChange(fn) { this.listeners.push(fn); }

  /** Call every frame; adapts pixel ratio (auto mode) to hold ~50+ fps. */
  tick(dt) {
    if (dt <= 0 || dt > 0.5) return;
    this.samples.push(dt); if (this.samples.length > 90) this.samples.shift();
    const avg = this.samples.reduce((a, b) => a + b, 0) / this.samples.length;
    this.fps = 1 / avg;
    if (this.mode !== "auto" || this.samples.length < 90) return;
    const now = performance.now(); if (now - this.lastAdapt < 3000 || document.hidden) return;
    if (this.fps < 38 && this.dprScale > 0.65) { this.dprScale = Math.max(0.65, this.dprScale - 0.15); this.lastAdapt = now; this.samples.length = 0; this.listeners.forEach(fn => fn(this.preset, "dpr")); }
    else if (this.fps < 26 && this.presetName !== "low") { const n = this.presetName === "high" ? "medium" : "low"; this.presetName = n; this.preset = PRESETS[n]; this.dprScale = 1; this.lastAdapt = now; this.samples.length = 0; this.listeners.forEach(fn => fn(this.preset, "preset")); }
    else if (this.fps > 57 && this.dprScale < 1) { this.dprScale = Math.min(1, this.dprScale + 0.1); this.lastAdapt = now; this.samples.length = 0; this.listeners.forEach(fn => fn(this.preset, "dpr")); }
  }
}
