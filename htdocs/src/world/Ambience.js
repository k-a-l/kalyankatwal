import * as THREE from "three";
import { mulberry32 } from "../utils/noise.js";
import { spriteTexture } from "../utils/textures.js";
import { desert as desertW, terai as teraiW, hills as hillsW } from "./Biomes.js";
import { smoothstep } from "../utils/math.js";

/* =========================================================
   Biome ambience:
   · valley mist that pools between the green hills (and a
     low dawn haze over the Terai paddies)
   · low clouds drifting along the hillsides
   · Mustang: wind-blown sand streaks, dust devils, ochre haze
   ========================================================= */
export class Ambience {
  constructor(env, noiseTex, preset, opts = {}) {
    this.env = env; this.preset = preset;
    this.opts = { mist: opts.mist !== false, sand: opts.sand !== false };
    const r = mulberry32(31);
    this.u = { uTime: { value: 0 }, uNoise: { value: noiseTex }, uLight: { value: new THREE.Color(1, 1, 1) }, uShade: { value: new THREE.Color(0.6, 0.66, 0.74) }, uFog: { value: new THREE.Color(0.8, 0.85, 0.9) }, uMist: { value: 0.8 }, uNight: { value: 0 } };
    this.group = new THREE.Group(); this.group.name = "ambience";
    env.group.add(this.group);

    /* ---------- valley mist sheets ---------- */
    if (this.opts.mist) {
      // ground heights under the mist (x −1400…1400, z −1500…100), so the mist thins where it meets the slopes
      const HW = 224, HH = 128, hm = new Uint8Array(HW * HH * 4);
      for (let j = 0; j < HH; j++) for (let i = 0; i < HW; i++) {
        const x = -1400 + (i / (HW - 1)) * 2800, z = -1500 + (j / (HH - 1)) * 1600, v = Math.max(0, Math.min(65535, Math.round((env.terrain.heightRaw(x, z) + 20) * 200)));
        hm.set([v >> 8, v & 255, 0, 255], (j * HW + i) * 4);
      }
      const hTex = new THREE.DataTexture(hm, HW, HH, THREE.RGBAFormat); hTex.magFilter = THREE.LinearFilter; hTex.needsUpdate = true;
      this.u.uHeight = { value: hTex };
      const mistMat = new THREE.ShaderMaterial({
        uniforms: this.u, transparent: true, depthWrite: false, side: THREE.DoubleSide,
        vertexShader: "varying vec3 vW; varying vec2 vUv; void main(){ vUv = uv; vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }",
        fragmentShader: `uniform float uTime, uMist, uNight; uniform sampler2D uNoise, uHeight; uniform vec3 uLight, uShade, uFog; varying vec3 vW; varying vec2 vUv;
          float hillsW(float z){ float t = smoothstep(-460.0, -250.0, z); float d = smoothstep(-1380.0, -1540.0, z); return clamp(1.0 - t - d, 0.0, 1.0); }
          void main(){
            float n1 = texture2D(uNoise, vW.xz * 0.0011 + vec2(uTime * 0.0016, uTime * 0.0006)).r;
            float n2 = texture2D(uNoise, vW.xz * 0.0047 + vec2(-uTime * 0.003, uTime * 0.0012)).g;
            float n3 = texture2D(uNoise, vW.xz * 0.019 + uTime * 0.004).b;
            float d = n1 * 0.55 + n2 * 0.32 + n3 * 0.13;
            float a = smoothstep(0.26, 0.6, d);
            // where it lives: hill valleys (and a thinner dawn haze over the Terai)
            float zone = max(hillsW(vW.z), smoothstep(-470.0, -260.0, vW.z) * 0.45);
            a *= zone * uMist;
            // depth of air below the sheet: thin where it touches a slope, thicker over deep valleys
            vec4 hs = texture2D(uHeight, vec2((vW.x + 1400.0) / 2800.0, (vW.z + 1500.0) / 1600.0));
            float ground = (hs.r * 65280.0 + hs.g * 255.0) / 200.0 - 20.0;
            float below = vW.y - ground;
            a *= smoothstep(0.0, 16.0, below) * (0.55 + 0.45 * smoothstep(10.0, 60.0, below));
            vec2 e = min(vUv, 1.0 - vUv); a *= smoothstep(0.0, 0.18, min(e.x, e.y));
            // never a hard edge around the rider: fade close to the camera and when riding through the layer
            float dist = length(vW.xz - cameraPosition.xz);
            a *= smoothstep(25.0, 170.0, dist) * smoothstep(4.0, 22.0, abs(cameraPosition.y - vW.y) + dist * 0.02);
            a *= 1.0 - smoothstep(2600.0, 4200.0, dist);
            vec3 col = mix(uShade, uLight, 0.45 + 0.55 * smoothstep(0.35, 0.8, d));
            col = mix(col, uFog, smoothstep(600.0, 3000.0, dist) * 0.55);
            col = mix(col, vec3(0.06, 0.08, 0.13), uNight * 0.82);
            gl_FragColor = vec4(col, a * 0.78);
            #include <tonemapping_fragment>
            #include <colorspace_fragment>
          }`,
      });
      // layered sheets: valleys fill at different heights; ridges poke through (the terrain hides the sheet where it's higher)
      const sheets = [[13, 0, -150, 2600, 900], [24, 0, -700, 2800, 1000], [36, 60, -880, 2800, 1300], [50, -80, -1120, 2800, 1000], [64, 120, -1250, 2600, 800], [86, 0, -1000, 3000, 1500]];
      const low = preset.name === "low";
      for (const [y, x, z, w, h] of low ? sheets.filter((_, i) => i % 2 === 1) : sheets) {
        const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mistMat);
        m.rotation.x = -Math.PI / 2; m.position.set(x, y, z); m.renderOrder = 2; this.group.add(m);
      }
      this.mistMat = mistMat;

      // low clouds hugging the hillsides
      const tex = spriteTexture("cloud");
      const puffMat = new THREE.ShaderMaterial({
        uniforms: { ...this.u, uMap: { value: tex } }, transparent: true, depthWrite: false,
        vertexShader: `uniform float uTime; varying vec2 vUv; varying float vD;
          void main(){ vUv = uv; vec3 c = instanceMatrix[3].xyz; float s = length(instanceMatrix[0].xyz);
            c.x += sin(uTime * 0.02 + c.z * 0.003) * 25.0 + mod(uTime * 1.6 + c.z, 260.0) - 130.0;
            vec3 right = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]), up = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
            vec3 w = c + (right * position.x + up * position.y * 0.42) * s;
            vD = length(w - cameraPosition); gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.0); }`,
        fragmentShader: `uniform sampler2D uMap; uniform vec3 uLight, uShade, uFog; uniform float uMist, uNight; varying vec2 vUv; varying float vD;
          void main(){ float a = texture2D(uMap, vUv).a * 0.55 * uMist * smoothstep(50.0, 220.0, vD) * (1.0 - smoothstep(2500.0, 4000.0, vD));
            vec3 col = mix(uShade, uLight, 0.25 + vUv.y * 0.75);
            col = mix(col, uFog, smoothstep(500.0, 2600.0, vD) * 0.5);
            col = mix(col, vec3(0.07, 0.09, 0.14), uNight * 0.82);
            gl_FragColor = vec4(col, a);
            #include <tonemapping_fragment>
            #include <colorspace_fragment>
          }`,
      });
      const count = Math.round(46 * Math.max(0.6, preset.particles));
      const puffs = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), puffMat, count);
      const m4 = new THREE.Matrix4(), q = new THREE.Quaternion();
      for (let i = 0; i < count; i++) {
        const z = -380 - r() * 1050, x = (r() < 0.5 ? -1 : 1) * (90 + r() * 650);
        const ground = env.terrain.heightRaw(x, z), y = Math.max(ground + 10, 28 + r() * 70), s = 110 + r() * 190;
        m4.compose(new THREE.Vector3(x, y, z), q, new THREE.Vector3(s, s, s)); puffs.setMatrixAt(i, m4);
      }
      puffs.frustumCulled = false; puffs.renderOrder = 3; this.group.add(puffs);
    }

    /* ---------- Mustang: blowing sand & dust devils ---------- */
    if (this.opts.sand) {
      const n = Math.round(700 * preset.particles);
      const p = new Float32Array(n * 3), s = new Float32Array(n);
      for (let i = 0; i < n; i++) { p.set([(r() - 0.5) * 90, r() * 7, (r() - 0.5) * 90], i * 3); s[i] = r(); }
      const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(p, 3)); g.setAttribute("aS", new THREE.BufferAttribute(s, 1));
      this.sandU = { uTime: { value: 0 }, uCam: { value: new THREE.Vector3() }, uGround: { value: 0 }, uAmount: { value: 0 }, uPx: { value: Math.min(devicePixelRatio, 2) }, uCol: { value: new THREE.Color(0xd7b27a) } };
      this.sand = new THREE.Points(g, new THREE.ShaderMaterial({
        uniforms: this.sandU, transparent: true, depthWrite: false,
        vertexShader: `attribute float aS; uniform float uTime, uGround, uPx; uniform vec3 uCam; varying float vA;
          void main(){ vec3 q = position; float sp = 9.0 + aS * 10.0;
            q.x = mod(q.x + uTime * sp - uCam.x + 45.0, 90.0) - 45.0;
            q.z = mod(q.z + uTime * sp * 0.35 - uCam.z + 45.0, 90.0) - 45.0;
            q.y = uGround + q.y * (0.4 + aS) + sin(uTime * 2.0 + aS * 30.0) * 0.4;
            vec4 mv = viewMatrix * vec4(q + vec3(uCam.x, 0.0, uCam.z), 1.0);
            gl_Position = projectionMatrix * mv; gl_PointSize = (3.0 + aS * 5.0) * uPx * (24.0 / -mv.z);
            vA = smoothstep(70.0, 6.0, -mv.z) * (0.35 + aS * 0.65); }`,
        fragmentShader: `uniform float uAmount; uniform vec3 uCol; varying float vA;
          void main(){ vec2 c = gl_PointCoord - 0.5; float a = smoothstep(0.5, 0.0, length(c * vec2(0.35, 2.2)));
            gl_FragColor = vec4(uCol, a * vA * uAmount * 0.55); }`,
      }));
      this.sand.frustumCulled = false; this.group.add(this.sand);

      // dust devils: spiralling columns that wander across the desert flats
      const per = Math.round(240 * Math.max(0.5, preset.particles)), devils = 3;
      const dp = new Float32Array(per * devils * 3), ds = new Float32Array(per * devils * 2);
      for (let d = 0; d < devils; d++) for (let i = 0; i < per; i++) { const k = d * per + i; dp.set([d, 0, 0], k * 3); ds.set([r(), r()], k * 2); }
      const dg = new THREE.BufferGeometry(); dg.setAttribute("position", new THREE.BufferAttribute(dp, 3)); dg.setAttribute("aS", new THREE.BufferAttribute(ds, 2));
      this.devilU = { uTime: { value: 0 }, uPos: { value: [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()] }, uAmount: { value: 0 }, uMap: { value: spriteTexture("soft") }, uPx: this.sandU.uPx, uCol: { value: new THREE.Color(0xc9a06a) } };
      this.devils = new THREE.Points(dg, new THREE.ShaderMaterial({
        uniforms: this.devilU, transparent: true, depthWrite: false,
        vertexShader: `attribute vec2 aS; uniform float uTime, uPx; uniform vec3 uPos[3]; varying float vA;
          void main(){ int id = int(position.x + 0.5); vec3 base = id == 0 ? uPos[0] : (id == 1 ? uPos[1] : uPos[2]);
            float t = fract(aS.x + uTime * (0.05 + aS.y * 0.05)); float hgt = t * 46.0;
            float rad = 1.2 + pow(t, 1.6) * 11.0 + aS.y * 2.0; float ang = aS.y * 40.0 + uTime * (2.6 - t * 1.2);
            vec3 q = base + vec3(cos(ang) * rad, hgt, sin(ang) * rad) + vec3(sin(uTime * 0.7 + hgt * 0.1), 0.0, cos(uTime * 0.6 + hgt * 0.08)) * hgt * 0.12;
            vec4 mv = viewMatrix * vec4(q, 1.0); gl_Position = projectionMatrix * mv;
            gl_PointSize = (14.0 + t * 30.0) * uPx * (60.0 / -mv.z); vA = (1.0 - t) * smoothstep(0.0, 0.1, t); }`,
        fragmentShader: `uniform sampler2D uMap; uniform float uAmount; uniform vec3 uCol; varying float vA;
          void main(){ gl_FragColor = vec4(uCol, texture2D(uMap, gl_PointCoord).a * vA * uAmount * 0.32); }`,
      }));
      this.devils.frustumCulled = false; this.group.add(this.devils);
      this.devilSpots = [0, 1, 2].map(() => ({ s: -1, t: 0 }));
      this.hazeCol = new THREE.Color(0xd9b98c);
    }
  }

  /** Puts dust devils on open ground ahead of the rider, now and then. */
  placeDevil(i, camPos) {
    const road = this.env.road, terrain = this.env.terrain;
    for (let tries = 0; tries < 12; tries++) {
      const s = Math.floor(road.n * (0.5 + Math.random() * 0.17)), i3 = s * 3;
      const lat = (Math.random() < 0.5 ? -1 : 1) * (60 + Math.random() * 260);
      const x = road.pos[i3] + road.right[i3] * lat, z = road.pos[i3 + 2] + road.right[i3 + 2] * lat;
      if (desertW(z) < 0.7) continue;
      const d = Math.hypot(x - camPos.x, z - camPos.z); if (d < 90 || d > 900) continue;
      this.devilU.uPos.value[i].set(x, terrain.height(x, z) - 1, z);
      this.devilSpots[i] = { x, z, vx: (Math.random() - 0.5) * 4, vz: (Math.random() - 0.5) * 4, t: 25 + Math.random() * 30 };
      return;
    }
    this.devilU.uPos.value[i].set(0, -9999, 0);
    this.devilSpots[i] = { t: 4 };
  }

  update(dt, time, camPos, light, colors, weather, scene) {
    const u = this.u;
    u.uTime.value = time; u.uNight.value = light.night;
    u.uLight.value.copy(colors.sun).lerp(new THREE.Color(1, 1, 1), 0.55);
    u.uShade.value.copy(colors.sky).multiplyScalar(0.82).lerp(new THREE.Color(0.75, 0.8, 0.86), 0.4);
    u.uFog.value.copy(colors.fog);
    // mist is thickest at dawn and dusk, thins under a high sun, grows in misty/foggy weather
    const e = light.elevation ?? 30;
    u.uMist.value = (0.55 + 0.45 * (1 - smoothstep(10, 40, e)) + (weather.fog || 0) * 0.04 + (weather.cloud || 0) * 0.25) * (1 - (weather.rain || 0) * 0.3);
    const dw = desertW(camPos.z);
    if (this.sandU) {
      this.sandU.uTime.value = time; this.sandU.uCam.value.copy(camPos);
      this.sandU.uGround.value = this.env.terrain.height(camPos.x, camPos.z) + 0.2;
      this.sandU.uAmount.value = dw * (1 - light.night * 0.6);
      this.sand.visible = dw > 0.02;
      this.devilU.uTime.value = time; this.devilU.uAmount.value = dw * (1 - light.night * 0.85);
      this.devils.visible = dw > 0.05;
      if (this.devils.visible) this.devilSpots.forEach((sp, i) => {
        sp.t -= dt;
        if (sp.t <= 0) this.placeDevil(i, camPos);
        else if (sp.x !== undefined) { sp.x += sp.vx * dt; sp.z += sp.vz * dt; this.devilU.uPos.value[i].set(sp.x, this.env.terrain.height(sp.x, sp.z) - 1, sp.z); }
      });
      // dusty ochre air in the desert
      if (dw > 0 && scene?.fog) { scene.fog.color.lerp(this.hazeCol.clone().multiplyScalar(0.35 + 0.65 * (1 - light.night)), dw * 0.45); scene.fog.density *= 1 + dw * 0.35; }
    }
  }
}
