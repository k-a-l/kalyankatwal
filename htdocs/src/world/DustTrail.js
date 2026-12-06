import * as THREE from "three";
import { spriteTexture } from "../utils/textures.js";

/* Dust kicked up by the rear wheel on dirt roads (and a burst when the bike changes). CPU-pooled, one draw call. */
export class DustTrail {
  constructor(scene, preset) {
    this.n = Math.round(220 * Math.max(0.5, preset.particles));
    this.pos = new Float32Array(this.n * 3); this.vel = new Float32Array(this.n * 3); this.age = new Float32Array(this.n).fill(99); this.life = new Float32Array(this.n);
    this.size = new Float32Array(this.n);
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(this.pos, 3));
    g.setAttribute("aAge", new THREE.BufferAttribute(new Float32Array(this.n), 1));
    g.setAttribute("aSize", new THREE.BufferAttribute(this.size, 1));
    this.u = { uMap: { value: spriteTexture("soft") }, uCol: { value: new THREE.Color(0xb59470) }, uPx: { value: Math.min(devicePixelRatio, 2) }, uLight: { value: 1 } };
    this.points = new THREE.Points(g, new THREE.ShaderMaterial({
      uniforms: this.u, transparent: true, depthWrite: false,
      vertexShader: `attribute float aAge, aSize; uniform float uPx; varying float vA;
        void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv;
          gl_PointSize = aSize * (0.6 + aAge * 2.2) * uPx * (120.0 / -mv.z); vA = (1.0 - aAge) * smoothstep(0.0, 0.08, aAge); }`,
      fragmentShader: `uniform sampler2D uMap; uniform vec3 uCol; uniform float uLight; varying float vA;
        void main(){ gl_FragColor = vec4(uCol * uLight, texture2D(uMap, gl_PointCoord).a * vA * 0.42); }`,
    }));
    this.points.frustumCulled = false; this.points.renderOrder = 6;
    scene.add(this.points);
    this.i = 0; this.acc = 0;
  }

  emit(x, y, z, vx, vz, spread = 1, size = 1) {
    const k = this.i = (this.i + 1) % this.n, k3 = k * 3;
    this.pos[k3] = x + (Math.random() - 0.5) * 0.4 * spread; this.pos[k3 + 1] = y; this.pos[k3 + 2] = z + (Math.random() - 0.5) * 0.4 * spread;
    this.vel[k3] = vx + (Math.random() - 0.5) * 1.6 * spread; this.vel[k3 + 1] = 0.6 + Math.random() * 1.4 * spread; this.vel[k3 + 2] = vz + (Math.random() - 0.5) * 1.6 * spread;
    this.age[k] = 0; this.life[k] = 1.4 + Math.random() * 1.6; this.size[k] = (1.2 + Math.random() * 1.6) * size;
  }

  /** Swap-the-bike cloud. */
  burst(p) { for (let i = 0; i < 60; i++) this.emit(p.x, p.y + 0.3, p.z, 0, 0, 3.5, 1.8); }

  update(dt, bike, amount, color, light) {
    if (color) this.u.uCol.value.copy(color);
    this.u.uLight.value = 0.35 + 0.65 * (1 - (light?.night || 0));
    const speed = Math.abs(bike.v);
    if (amount > 0.05 && speed > 3) {
      this.acc += dt * Math.min(60, speed * 2.4) * amount;
      const back = bike.fwd, p = bike.position;
      while (this.acc > 1) {
        this.acc -= 1;
        // behind the rear wheel, thrown back and sideways
        this.emit(p.x - back.x * 0.85, p.y + 0.15, p.z - back.z * 0.85, -back.x * speed * 0.18, -back.z * speed * 0.18, 1, 0.8 + speed / 30);
      }
    }
    const aAge = this.points.geometry.attributes.aAge;
    for (let k = 0; k < this.n; k++) {
      if (this.age[k] >= 1) { aAge.array[k] = 1; continue; }
      this.age[k] += dt / this.life[k];
      const k3 = k * 3, drag = Math.exp(-dt * 1.8);
      this.vel[k3] *= drag; this.vel[k3 + 2] *= drag; this.vel[k3 + 1] = this.vel[k3 + 1] * drag + dt * 0.15;
      this.pos[k3] += this.vel[k3] * dt; this.pos[k3 + 1] += this.vel[k3 + 1] * dt; this.pos[k3 + 2] += this.vel[k3 + 2] * dt;
      aAge.array[k] = Math.min(1, this.age[k]);
    }
    aAge.needsUpdate = true; this.points.geometry.attributes.position.needsUpdate = true; this.points.geometry.attributes.aSize.needsUpdate = true;
  }
}
