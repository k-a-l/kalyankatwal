/**
 * Loading orchestration: weighted progress across async tasks and generator
 * steps, fonts for canvas text, and optional GLTF overrides (assets/models/*.glb)
 * with DRACO / KTX2 decoders loaded only when a model actually exists.
 */
export class AssetManager {
  constructor(onProgress) { this.onProgress = onProgress; this.tasks = []; this.done = 0; }

  async fonts() {
    try {
      await Promise.race([
        Promise.all(["700 64px 'Inter Tight'", "500 24px 'JetBrains Mono'", "700 64px 'Noto Sans Devanagari'"].map(f => document.fonts.load(f))),
        new Promise(r => setTimeout(r, 2500)),
      ]);
    } catch {}
  }

  /** Runs a generator that yields 0..1, reporting into [from, to] of overall progress; yields to the browser between steps. */
  async run(gen, from, to, label) {
    let last = performance.now();
    for (const p of gen) {
      this.onProgress(from + (to - from) * p, label);
      if (performance.now() - last > 30) { await new Promise(r => requestAnimationFrame(() => r())); last = performance.now(); }
    }
    this.onProgress(to, label);
  }

  /** Optional: drop a GLTF at assets/models/motorcycle.glb to replace the procedural bike. */
  async optionalModel(url) {
    try {
      const head = await fetch(url, { method: "HEAD" });
      if (!head.ok || !/model|octet|gltf/.test(head.headers.get("content-type") || "")) return null;
      const [{ GLTFLoader }, { DRACOLoader }, { KTX2Loader }] = await Promise.all([
        import("three/addons/loaders/GLTFLoader.js"), import("three/addons/loaders/DRACOLoader.js"), import("three/addons/loaders/KTX2Loader.js"),
      ]);
      const loader = new GLTFLoader();
      const draco = new DRACOLoader(); draco.setDecoderPath("https://cdn.jsdelivr.net/npm/three@0.160.0/examples/jsm/libs/draco/gltf/");
      loader.setDRACOLoader(draco);
      if (this.renderer) { const ktx2 = new KTX2Loader().setTranscoderPath("https://cdn.jsdelivr.net/npm/three@0.160.0/examples/jsm/libs/basis/").detectSupport(this.renderer); loader.setKTX2Loader(ktx2); }
      const gltf = await loader.loadAsync(url);
      return gltf.scene;
    } catch { return null; }
  }
}
