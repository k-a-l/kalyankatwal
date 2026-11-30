import * as THREE from "three";
import { mulberry32 } from "../utils/noise.js";
import { spriteTexture } from "../utils/textures.js";
import { CLOUD_SEA_Y } from "../TerrainSystem.js";

/** Sea of clouds below the summit, drifting cloud puffs around the peaks, forest light shafts. */
export class Atmosphere {
  constructor(env, noiseTex, preset) {
    this.env = env;
    const u = (this.u = {
      uTime: { value: 0 }, uNoise: { value: noiseTex }, uSun: { value: new THREE.Color(1, 0.9, 0.8) }, uSky: { value: new THREE.Color(0.7, 0.8, 0.95) },
      uFog: { value: new THREE.Color(0.8, 0.85, 0.9) }, uOpacity: { value: 1 }, uNight: { value: 0 }, uSunDir: { value: new THREE.Vector3(0, 1, 0) },
    });
    const seaMat = new THREE.ShaderMaterial({
      uniforms: u, transparent: true, depthWrite: false,
      vertexShader: "varying vec3 vW; void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }",
      fragmentShader: `uniform float uTime, uOpacity, uNight; uniform sampler2D uNoise; uniform vec3 uSun, uSky, uFog, uSunDir; varying vec3 vW;
        void main(){
          float n1 = texture2D(uNoise, vW.xz * 0.00045 + vec2(uTime * 0.0012, 0.0)).r;
          float n2 = texture2D(uNoise, vW.xz * 0.0019 + vec2(-uTime * 0.002, uTime * 0.001)).g;
          float n3 = texture2D(uNoise, vW.xz * 0.008 + uTime * 0.003).b;
          float d = n1 * 0.55 + n2 * 0.33 + n3 * 0.12;
          float a = smoothstep(0.3, 0.58, d);
          a *= smoothstep(-2560.0, -2900.0, vW.z) * uOpacity;
          float dist = length(vW.xz - cameraPosition.xz);
          a *= 1.0 - smoothstep(7000.0, 11000.0, dist);
          vec3 lit = mix(uSky * 0.85 + 0.25, vec3(1.02), 0.45) * (0.72 + 0.4 * d);
          lit += uSun * smoothstep(0.45, 0.85, d) * 0.45 * (1.0 - uNight);
          lit = mix(lit, vec3(0.08, 0.1, 0.16), uNight * 0.85);
          lit = mix(lit, uFog, smoothstep(1500.0, 9000.0, dist) * 0.65);
          gl_FragColor = vec4(lit, a);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    });
    this.sea = new THREE.Group();
    for (const [dy, s] of [[0, 1], [9, 1.3], [-8, 0.8]]) {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(16000, 9000), seaMat);
      m.rotation.x = -Math.PI / 2; m.position.set(0, CLOUD_SEA_Y + dy, -6000); m.scale.setScalar(s); m.renderOrder = 3; this.sea.add(m);
    }
    env.group.add(this.sea);

    // drifting puffs
    const tex = spriteTexture("cloud");
    const puffMat = new THREE.ShaderMaterial({
      uniforms: { ...u, uMap: { value: tex } }, transparent: true, depthWrite: false,
      vertexShader: `uniform float uTime; varying vec2 vUv; varying float vD; varying float vH;
        void main(){ vUv = uv; vec3 c = instanceMatrix[3].xyz; float s = length(instanceMatrix[0].xyz);
          c.x += sin(uTime * 0.01 + c.z * 0.001) * 60.0 + uTime * 0.8;
          vec3 right = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]), up = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
          vec3 w = c + (right * position.x + up * position.y * 0.55) * s; vH = position.y;
          vD = length(w - cameraPosition); gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.0); }`,
      fragmentShader: `uniform sampler2D uMap; uniform vec3 uSun, uSky, uFog; uniform float uOpacity, uNight; varying vec2 vUv; varying float vD; varying float vH;
        void main(){ float a = texture2D(uMap, vUv).a * 0.75 * uOpacity * smoothstep(40.0, 260.0, vD);
          vec3 col = mix(uSky * 0.7 + 0.2, vec3(1.0), 0.5) + uSun * 0.25 * (vH + 0.5);
          col = mix(col, vec3(0.1, 0.12, 0.18), uNight * 0.85);
          col = mix(col, uFog, smoothstep(1500.0, 7000.0, vD) * 0.6);
          gl_FragColor = vec4(col, a);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    });
    const count = preset.clouds, r = mulberry32(8);
    const puffs = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), puffMat, count);
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion();
    for (let i = 0; i < count; i++) {
      const z = -400 - r() * 3600, x = (r() < 0.5 ? -1 : 1) * (250 + r() * 900);
      const y = 260 + r() * 420 + Math.max(0, -z - 2500) * 0.2, s = 180 + r() * 260;
      m4.compose(new THREE.Vector3(x, y, z), q, new THREE.Vector3(s, s, s)); puffs.setMatrixAt(i, m4);
    }
    puffs.frustumCulled = false; puffs.renderOrder = 4; this.puffs = puffs;
    env.group.add(puffs);

    // light shafts in the alpine forest
    this.shafts = null;
    if (preset.shafts) {
      const shaftMat = new THREE.MeshBasicMaterial({ map: spriteTexture("shaft"), color: 0xfff0d0, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false });
      const g = new THREE.Group(), road = env.road;
      for (let k = 0; k < 26; k++) {
        const i = Math.floor(road.n * (0.42 + r() * 0.16)), i3 = i * 3, lat = (r() < 0.5 ? -1 : 1) * (8 + r() * 40);
        const x = road.pos[i3] + road.right[i3] * lat, z = road.pos[i3 + 2] + road.right[i3 + 2] * lat, y = env.terrain.height(x, z);
        const sh = new THREE.Mesh(new THREE.PlaneGeometry(6 + r() * 6, 46), shaftMat);
        sh.position.set(x, y + 18, z); sh.rotation.set(0, r() * Math.PI, 0.35); g.add(sh);
      }
      this.shafts = g; this.shaftMat = shaftMat; env.group.add(g);
    }
  }

  update(dt, time, light, sunColor, skyColor, fogColor, weather) {
    const u = this.u;
    u.uTime.value = time; u.uNight.value = light.night;
    u.uSun.value.copy(sunColor); u.uSky.value.copy(skyColor); u.uFog.value.copy(fogColor);
    u.uOpacity.value = 0.9 + weather.cloud * 0.1;
    if (this.shafts) {
      const e = light.elevation;
      this.shaftMat.opacity = Math.max(0, Math.min(1, (e - 6) / 12)) * (1 - Math.max(0, (e - 40) / 20)) * (0.06 + weather.fog * 0.012) * (1 - weather.cloud * 0.7);
    }
  }
}
