import * as THREE from "three";
import { damp, smoothstep } from "./utils/math.js";

/** Presets: fog density (×1e-4 / m), fog base height, cloudiness, rain, sun dimming, wetness */
export const WEATHER = {
  clear: { fog: 2.2, base: 10, cloud: 0.05, rain: 0, sunDim: 0, wet: 0 },
  misty: { fog: 6.5, base: 40, cloud: 0.25, rain: 0, sunDim: 0.15, wet: 0.1 },
  cloudy: { fog: 4.2, base: 60, cloud: 0.75, rain: 0, sunDim: 0.55, wet: 0 },
  rain: { fog: 7.5, base: 80, cloud: 0.95, rain: 1, sunDim: 0.72, wet: 1 },
  fog: { fog: 14, base: 120, cloud: 0.6, rain: 0, sunDim: 0.5, wet: 0.3 },
};

export class WeatherSystem {
  constructor(sceneMgr, perf) {
    this.sm = sceneMgr; this.perf = perf;
    this.current = { ...WEATHER.clear };
    this.target = { ...WEATHER.clear };
    this.override = null; // user-chosen preset, or null = follow journey

    // rain: short streaks that live in a box around the camera
    const n = Math.round(4200 * perf.preset.particles);
    const pos = new Float32Array(n * 2 * 3), seed = new Float32Array(n * 2), off = new Float32Array(n * 2);
    for (let i = 0; i < n; i++) {
      const x = (Math.random() - 0.5) * 60, y = Math.random() * 40, z = (Math.random() - 0.5) * 60, s = Math.random();
      pos.set([x, y, z, x, y, z], i * 6); seed[i * 2] = s; seed[i * 2 + 1] = s; off[i * 2 + 1] = 0.9;
    }
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(pos, 3)); g.setAttribute("aSeed", new THREE.BufferAttribute(seed, 1)); g.setAttribute("aOff", new THREE.BufferAttribute(off, 1));
    this.rainMat = new THREE.ShaderMaterial({
      uniforms: { uTime: { value: 0 }, uCam: { value: new THREE.Vector3() }, uAmount: { value: 0 } },
      transparent: true, depthWrite: false,
      vertexShader: `attribute float aSeed; attribute float aOff; uniform float uTime; uniform vec3 uCam; varying float vA;
        void main(){ vec3 p = position; float fall = mod(uTime * (22.0 + aSeed * 8.0) + aSeed * 40.0, 40.0);
          p.y = mod(p.y - fall, 40.0) - 12.0 - aOff; p.xz = mod(p.xz - uCam.xz + 30.0, 60.0) - 30.0; p.x += p.y * 0.08;
          vec4 mv = viewMatrix * vec4(p + uCam, 1.0); gl_Position = projectionMatrix * mv; vA = step(aSeed, 1.0); }`,
      fragmentShader: "uniform float uAmount; varying float vA; void main(){ gl_FragColor = vec4(0.78, 0.83, 0.9, 0.32 * uAmount * vA); }",
    });
    this.rain = new THREE.LineSegments(g, this.rainMat); this.rain.frustumCulled = false; this.rain.visible = false;
    sceneMgr.scene.add(this.rain);
  }

  setTarget(name) { if (!this.override) this.target = { ...(WEATHER[name] || WEATHER.clear) }; this.auto = name; }
  setOverride(name) { this.override = name === "auto" ? null : name; this.target = { ...(WEATHER[this.override || this.auto] || WEATHER.clear) }; }

  update(dt, time, camPos) {
    const c = this.current, t = this.target;
    for (const k in c) c[k] = damp(c[k], t[k], 0.35, dt);
    const fog = this.sm.scene.fog;
    // thinner air higher up: fog slightly less dense with altitude of the camera
    fog.density = c.fog * (1 - smoothstep(250, 420, camPos.y) * 0.35);
    fog.base = c.base;
    this.rain.visible = c.rain > 0.02;
    this.rainMat.uniforms.uAmount.value = c.rain; this.rainMat.uniforms.uTime.value = time; this.rainMat.uniforms.uCam.value.copy(camPos);
    return c;
  }
}
