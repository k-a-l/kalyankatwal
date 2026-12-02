import * as THREE from "three";
import { Sky } from "three/addons/objects/Sky.js";
import { clamp, lerp, smoothstep } from "./utils/math.js";

const C = (r, g, b) => new THREE.Color(r, g, b);
/** Colour keys by sun elevation (degrees). */
const KEYS = [
  { e: -18, sun: C(0, 0, 0), sky: C(0.03, 0.045, 0.1), ground: C(0.02, 0.02, 0.03), fog: C(0.025, 0.035, 0.07), hemi: 0.35, exp: 0.95 },
  { e: -6, sun: C(0.2, 0.25, 0.5), sky: C(0.16, 0.22, 0.42), ground: C(0.05, 0.05, 0.07), fog: C(0.2, 0.25, 0.4), hemi: 0.55, exp: 0.85 },
  { e: -1, sun: C(1, 0.42, 0.25), sky: C(0.55, 0.5, 0.66), ground: C(0.2, 0.15, 0.14), fog: C(0.7, 0.54, 0.55), hemi: 0.95, exp: 0.86 },
  { e: 5, sun: C(1, 0.62, 0.38), sky: C(0.66, 0.68, 0.8), ground: C(0.32, 0.26, 0.2), fog: C(0.88, 0.74, 0.64), hemi: 1.1, exp: 0.74 },
  { e: 16, sun: C(1, 0.84, 0.66), sky: C(0.62, 0.74, 0.92), ground: C(0.34, 0.3, 0.22), fog: C(0.76, 0.8, 0.86), hemi: 1.05, exp: 0.56 },
  { e: 45, sun: C(1, 0.97, 0.92), sky: C(0.58, 0.72, 0.95), ground: C(0.36, 0.33, 0.26), fog: C(0.72, 0.8, 0.9), hemi: 1.15, exp: 0.52 },
];

export class DayNightSystem {
  constructor(sceneMgr, perf) {
    this.sm = sceneMgr; this.perf = perf;
    const scene = sceneMgr.scene;
    this.hour = 7; this.sunDir = new THREE.Vector3();
    this._lx = new THREE.Vector3(); this._ly = new THREE.Vector3(); this._lz = new THREE.Vector3(); this._snap = new THREE.Vector3();
    this.state = { night: 0, golden: 0, elevation: 0 };

    this.sky = new Sky(); this.sky.scale.setScalar(12000); scene.add(this.sky);
    const u = this.sky.material.uniforms;
    u.turbidity.value = 4.5; u.rayleigh.value = 1.6; u.mieCoefficient.value = 0.004; u.mieDirectionalG.value = 0.82;

    // separate scene to bake sky lighting into an environment map
    this.envScene = new THREE.Scene(); this.envSky = new Sky(); this.envSky.material = this.sky.material; this.envSky.scale.setScalar(1000); this.envScene.add(this.envSky);
    this.pmrem = new THREE.PMREMGenerator(sceneMgr.renderer);
    this.envRT = null; this.lastEnvHour = -99;

    this.sun = new THREE.DirectionalLight(0xffffff, 3);
    this.sun.castShadow = perf.preset.shadows > 0;
    this.configureShadow();
    scene.add(this.sun, this.sun.target);
    this.hemi = new THREE.HemisphereLight(0xbcd2ee, 0x5a4a38, 1); scene.add(this.hemi);
    this.moon = new THREE.DirectionalLight(0x8fa6d6, 0); scene.add(this.moon, this.moon.target);

    // stars
    const n = 2200, p = new Float32Array(n * 3), s = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const th = Math.random() * Math.PI * 2, ph = Math.acos(Math.random() * 0.95);
      p.set([Math.sin(ph) * Math.cos(th) * 9000, Math.cos(ph) * 9000, Math.sin(ph) * Math.sin(th) * 9000], i * 3); s[i] = Math.random();
    }
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(p, 3)); g.setAttribute("aS", new THREE.BufferAttribute(s, 1));
    this.starMat = new THREE.ShaderMaterial({
      uniforms: { uOpacity: { value: 0 }, uTime: { value: 0 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      vertexShader: "attribute float aS; uniform float uTime; varying float vA; void main(){ vec4 mv = modelViewMatrix * vec4(position,1.0); gl_Position = projectionMatrix * mv; gl_PointSize = 1.0 + aS * 2.2; vA = 0.45 + 0.55 * sin(uTime * (0.6 + aS * 2.0) + aS * 40.0); }",
      fragmentShader: "uniform float uOpacity; varying float vA; void main(){ float d = length(gl_PointCoord - 0.5); if (d > 0.5) discard; gl_FragColor = vec4(vec3(0.85, 0.9, 1.0), (1.0 - d * 2.0) * vA * uOpacity); }",
    });
    this.stars = new THREE.Points(g, this.starMat); this.stars.frustumCulled = false; this.stars.renderOrder = -1; scene.add(this.stars);
    this.tmpA = new THREE.Color(); this.tmpB = new THREE.Color();
  }

  configureShadow() {
    const size = this.perf.preset.shadows || 1024, sh = this.sun.shadow;
    sh.mapSize.set(size, size); sh.bias = -0.0004; sh.normalBias = 0.6;
    const c = sh.camera; c.left = -70; c.right = 70; c.top = 70; c.bottom = -70; c.near = 10; c.far = 700;
    sh.map?.dispose(); sh.map = null;
    this.sun.castShadow = this.perf.preset.shadows > 0;
  }

  sample(e, key) {
    for (let i = 1; i < KEYS.length; i++) if (e <= KEYS[i].e || i === KEYS.length - 1) {
      const a = KEYS[i - 1], b = KEYS[i], t = clamp((e - a.e) / (b.e - a.e), 0, 1);
      if (typeof a[key] === "number") return lerp(a[key], b[key], t);
      return this.tmpA.copy(a[key]).lerp(b[key], t).clone();
    }
  }

  /** hour: 0..48 (wraps); weather: { cloud, turbidity, sunDim } ; focus: world point for shadows */
  update(hour, weather, focus, time) {
    this.hour = hour;
    const h = ((hour % 24) + 24) % 24;
    const th = ((h - 6) / 12) * Math.PI; // 0 = east (+x), π/2 = south (+z), π = west
    const elev = Math.sin(th) * 62 * (Math.PI / 180); // radians
    const e = elev * 180 / Math.PI;
    this.sunDir.set(Math.cos(th) * Math.cos(elev), Math.sin(elev), Math.sin(th) * Math.cos(elev) * 0.55 + 0.25).normalize();
    // sky
    const u = this.sky.material.uniforms;
    u.sunPosition.value.copy(this.sunDir).multiplyScalar(1000);
    u.turbidity.value = lerp(4.2, 9.5, weather.cloud);
    u.rayleigh.value = lerp(1.6, 0.9, weather.cloud) + (e < 8 ? 0.6 : 0);
    u.mieCoefficient.value = lerp(0.004, 0.012, weather.cloud);

    const night = 1 - smoothstep(-10, 2, e);
    const golden = smoothstep(-2, 4, e) * (1 - smoothstep(8, 22, e));
    this.state.night = night; this.state.golden = golden; this.state.elevation = e;

    const sunCol = this.sample(e, "sun"), skyCol = this.sample(e, "sky"), gCol = this.sample(e, "ground"), fogCol = this.sample(e, "fog");
    const dim = 1 - weather.sunDim;
    this.sun.color.copy(sunCol);
    this.sun.intensity = smoothstep(-3, 9, e) * 3.6 * dim;
    // the shadow frustum follows the rider, but snapped to whole shadow-map texels in light space,
    // so shadow edges on the bike and road don't crawl / shimmer from frame to frame
    const sc = this.sun.shadow.camera, texel = (sc.right - sc.left) / (this.sun.shadow.mapSize.x || 1024);
    const lz = this._lz.copy(this.sunDir), lx = this._lx.crossVectors(THREE.Object3D.DEFAULT_UP, lz).normalize(), ly = this._ly.crossVectors(lz, lx);
    const snap = this._snap.copy(lx).multiplyScalar(Math.round(focus.dot(lx) / texel) * texel)
      .addScaledVector(ly, Math.round(focus.dot(ly) / texel) * texel).addScaledVector(lz, focus.dot(lz));
    this.sun.position.copy(snap).addScaledVector(this.sunDir, 380);
    this.sun.target.position.copy(snap);
    this.hemi.color.copy(skyCol); this.hemi.groundColor.copy(gCol);
    this.hemi.intensity = this.sample(e, "hemi") * lerp(1, 1.15, weather.cloud);
    // moonlight from high in the north-west at night
    this.moon.intensity = night * 0.35;
    this.moon.position.copy(focus).add(new THREE.Vector3(-300, 500, -200)); this.moon.target.position.copy(focus);

    // fog colour = horizon, greyed by cloud
    const fog = this.sm.scene.fog;
    fog.color.copy(fogCol).lerp(this.tmpB.setRGB(0.62, 0.66, 0.7).multiplyScalar(lerp(1, 0.25, night)), weather.cloud * 0.55);
    this.sm.renderer.toneMappingExposure = this.sample(e, "exp") * lerp(1, 1.12, weather.cloud);

    this.starMat.uniforms.uOpacity.value = night * (1 - weather.cloud * 0.85);
    this.starMat.uniforms.uTime.value = time;

    // re-bake environment lighting when the sun has moved enough
    if (Math.abs(hour - this.lastEnvHour) > 0.2 || this._envCloud !== Math.round(weather.cloud * 10)) {
      this.lastEnvHour = hour; this._envCloud = Math.round(weather.cloud * 10);
      const rt = this.pmrem.fromScene(this.envScene, 0, 1, 2000);
      this.envRT?.dispose(); this.envRT = rt;
      this.sm.scene.environment = rt.texture;
    }
    return this.state;
  }

  dispose() { this.pmrem.dispose(); this.envRT?.dispose(); }
}
