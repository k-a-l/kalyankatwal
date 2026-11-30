import * as THREE from "three";
import { spriteTexture } from "./utils/textures.js";

/** Lightweight ambient life: bird flocks, drifting motes / snow, waterfall spray. */
export class ParticleSystem {
  constructor(scene, preset) {
    this.scene = scene;
    // --- birds (instanced V-shapes, flapping in the vertex shader)
    const flocks = 4, per = 14;
    const bg = new THREE.BufferGeometry();
    bg.setAttribute("position", new THREE.Float32BufferAttribute([-0.9, 0, 0.1, 0, 0, -0.2, 0, 0, 0.2, 0.9, 0, 0.1, 0, 0, -0.2, 0, 0, 0.2], 3));
    bg.setAttribute("aWing", new THREE.Float32BufferAttribute([1, 0, 0, 1, 0, 0], 1));
    this.birdU = { uTime: { value: 0 } };
    const bm = new THREE.MeshBasicMaterial({ color: 0x1c1d22, side: THREE.DoubleSide });
    bm.onBeforeCompile = sh => {
      sh.uniforms.uTime = this.birdU.uTime;
      sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nuniform float uTime; attribute float aWing;")
        .replace("#include <begin_vertex>", "#include <begin_vertex>\n float ph = instanceMatrix[3].x * 3.1 + instanceMatrix[3].z; transformed.y += aWing * sin(uTime * 9.0 + ph) * 0.55;");
    };
    this.birds = new THREE.InstancedMesh(bg, bm, flocks * per); this.birds.frustumCulled = false;
    this.flock = [];
    for (let f = 0; f < flocks; f++) this.flock.push({ c: new THREE.Vector3(), r: 60 + f * 25, h: 40 + f * 12, sp: 0.12 + f * 0.03, off: f * 1.7, members: Array.from({ length: per }, () => new THREE.Vector3((Math.random() - 0.5) * 14, (Math.random() - 0.5) * 5, (Math.random() - 0.5) * 14)) });
    scene.add(this.birds);

    // --- motes around the camera: pollen in the lowlands, snow up high
    const n = Math.round(900 * preset.particles);
    const p = new Float32Array(n * 3); for (let i = 0; i < n; i++) p.set([(Math.random() - 0.5) * 80, Math.random() * 40, (Math.random() - 0.5) * 80], i * 3);
    const mg = new THREE.BufferGeometry(); mg.setAttribute("position", new THREE.BufferAttribute(p, 3));
    this.moteU = { uTime: { value: 0 }, uCam: { value: new THREE.Vector3() }, uSnow: { value: 0 }, uAmount: { value: 0.5 }, uMap: { value: spriteTexture("soft") }, uPx: { value: Math.min(devicePixelRatio, 2) } };
    this.motes = new THREE.Points(mg, new THREE.ShaderMaterial({
      uniforms: this.moteU, transparent: true, depthWrite: false,
      vertexShader: `uniform float uTime, uSnow, uPx; uniform vec3 uCam; varying float vA;
        void main(){ vec3 q = position; float fall = uTime * mix(0.25, 1.6, uSnow);
          q.y = mod(q.y - fall, 40.0) - 14.0; q.x += sin(uTime * 0.3 + position.z) * 1.5; q.xz = mod(q.xz - uCam.xz + 40.0, 80.0) - 40.0;
          vec4 mv = viewMatrix * vec4(q + uCam, 1.0); gl_Position = projectionMatrix * mv; gl_PointSize = mix(2.0, 5.0, uSnow) * uPx * (30.0 / -mv.z); vA = smoothstep(80.0, 10.0, -mv.z); }`,
      fragmentShader: `uniform sampler2D uMap; uniform float uSnow, uAmount; varying float vA;
        void main(){ float a = texture2D(uMap, gl_PointCoord).a; gl_FragColor = vec4(mix(vec3(1.0, 0.95, 0.75), vec3(1.0), uSnow), a * vA * uAmount * mix(0.35, 0.9, uSnow)); }`,
    }));
    this.motes.frustumCulled = false; scene.add(this.motes);

    this.m4 = new THREE.Matrix4(); this.q = new THREE.Quaternion(); this.v = new THREE.Vector3(); this.s = new THREE.Vector3(1.4, 1.4, 1.4);
  }

  /** Spray at the bottom of the waterfall */
  addMist(pos, preset) {
    const n = Math.round(260 * preset.particles), p = new Float32Array(n * 3), s = new Float32Array(n);
    for (let i = 0; i < n; i++) { p.set([(Math.random() - 0.5) * 14, Math.random() * 10, (Math.random() - 0.5) * 14], i * 3); s[i] = Math.random(); }
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(p, 3)); g.setAttribute("aS", new THREE.BufferAttribute(s, 1));
    this.mistU = { uTime: { value: 0 }, uMap: this.moteU.uMap, uPx: this.moteU.uPx };
    const pts = new THREE.Points(g, new THREE.ShaderMaterial({
      uniforms: this.mistU, transparent: true, depthWrite: false,
      vertexShader: "attribute float aS; uniform float uTime, uPx; varying float vA; void main(){ vec3 q = position; float t = fract(uTime * (0.08 + aS * 0.1) + aS); q.y = t * 14.0; q.xz *= 0.6 + t; vec4 mv = modelViewMatrix * vec4(q,1.0); gl_Position = projectionMatrix * mv; gl_PointSize = (40.0 + aS * 60.0) * uPx * (20.0 / -mv.z); vA = (1.0 - t) * 0.22; }",
      fragmentShader: "uniform sampler2D uMap; varying float vA; void main(){ gl_FragColor = vec4(vec3(0.92, 0.96, 1.0), texture2D(uMap, gl_PointCoord).a * vA); }",
    }));
    pts.position.copy(pos); this.scene.add(pts);
  }

  update(dt, time, camPos, ctx) {
    this.birdU.uTime.value = time;
    let k = 0;
    this.flock.forEach((f, fi) => {
      // flocks circle above the valley ahead of the camera
      f.c.set(camPos.x + Math.sin(time * f.sp * 0.3 + f.off) * 220, camPos.y + f.h, camPos.z - 160 - fi * 90);
      const a = time * f.sp + f.off;
      for (const m of f.members) {
        this.v.set(f.c.x + Math.cos(a) * f.r + m.x, f.c.y + Math.sin(time * 0.5 + m.x) * 3 + m.y, f.c.z + Math.sin(a) * f.r + m.z);
        this.q.setFromAxisAngle(THREE.Object3D.DEFAULT_UP, -a);
        this.m4.compose(this.v, this.q, this.s); this.birds.setMatrixAt(k++, this.m4);
      }
    });
    this.birds.instanceMatrix.needsUpdate = true;
    this.birds.visible = ctx.night < 0.5 && ctx.rain < 0.3;
    const mu = this.moteU; mu.uTime.value = time; mu.uCam.value.copy(camPos);
    mu.uSnow.value = ctx.snow; mu.uAmount.value = ctx.snow > 0.5 ? 1 : (1 - ctx.night) * 0.6;
    if (this.mistU) this.mistU.uTime.value = time;
  }
}
