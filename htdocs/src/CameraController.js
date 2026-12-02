import * as THREE from "three";
import { clamp, damp, lerp } from "./utils/math.js";

export const CAMERA_MODES = ["chase", "aerial", "side", "low", "firstperson", "orbit"];
const LABELS = { chase: "Chase", aerial: "Drone", side: "Tracking", low: "Low angle", firstperson: "First person", orbit: "Orbit", cinematic: "Cinematic", intro: "Intro" };
export const cameraLabel = m => LABELS[m] || m;

/**
 * Cinematography: damped rigs with look-ahead, terrain clearance,
 * orbit control and a director that cuts between shots in guided mode.
 */
export class CameraController {
  constructor(camera, bike, terrain, dom) {
    this.camera = camera; this.bike = bike; this.terrain = terrain;
    this.mode = "chase"; this.userMode = "chase";
    this.pos = camera.position.clone(); this.look = new THREE.Vector3(); this.fov = 55;
    this.offPos = new THREE.Vector3(0, 3, 8); this.offLook = new THREE.Vector3(); // smoothed offsets from the bike
    this.targetPos = new THREE.Vector3(); this.targetLook = new THREE.Vector3();
    this.orbit = { yaw: 0.6, pitch: 0.25, dist: 9, dragging: false };
    this.mouse = { x: 0, y: 0 };
    this.cinematic = null; this.director = { on: true, t: 0, shot: 0 };
    this.blend = 1; // 0 → hard follow, 1 → cinematic smoothing
    this.reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
    this.shake = 0;
    this.bindPointer(dom);
    this.tmp = new THREE.Vector3(); this.tmp2 = new THREE.Vector3();
  }

  bindPointer(dom) {
    let lx = 0, ly = 0;
    dom.addEventListener("pointerdown", e => { if (this.mode !== "orbit" && this.mode !== "cinematic") return; this.orbit.dragging = true; lx = e.clientX; ly = e.clientY; });
    window.addEventListener("pointerup", () => (this.orbit.dragging = false));
    window.addEventListener("pointermove", e => {
      this.mouse.x = (e.clientX / innerWidth) * 2 - 1; this.mouse.y = (e.clientY / innerHeight) * 2 - 1;
      if (!this.orbit.dragging) return;
      this.orbit.yaw -= (e.clientX - lx) * 0.005; this.orbit.pitch = clamp(this.orbit.pitch + (e.clientY - ly) * 0.004, -0.1, 1.2);
      lx = e.clientX; ly = e.clientY;
    });
    dom.addEventListener("wheel", e => { if (this.mode === "orbit") { this.orbit.dist = clamp(this.orbit.dist * (1 + Math.sign(e.deltaY) * 0.08), 4, 40); } }, { passive: true });
  }

  setMode(m) { this.mode = m; this.userMode = m; this.director.on = false; if (m === "orbit") this.orbit.yaw = Math.atan2(this.bike.fwd.x, this.bike.fwd.z) + Math.PI * 0.85; }
  cycle() { const i = CAMERA_MODES.indexOf(this.userMode); this.setMode(CAMERA_MODES[(i + 1) % CAMERA_MODES.length]); return this.mode; }
  autoDirect(on) { this.director.on = on && !this.reduced; if (!on) this.mode = this.userMode; }

  /** Destination cinematic: orbit / dolly around a world point */
  setCinematic(shot, center, normal) { this.cinematic = shot ? { ...shot, center: center.clone(), normal: normal ? normal.clone() : null, t: 0 } : null; this.mode = shot ? "cinematic" : this.userMode; }

  rig(mode, out, look) {
    const b = this.bike, p = b.position, f = b.fwd, r = b.right, v = Math.abs(b.v);
    const ahead = clamp(v * 0.55, 3, 16);
    switch (mode) {
      case "chase": {
        const back = 6.2 + v * 0.09, up = 2.3 + v * 0.03;
        out.copy(p).addScaledVector(f, -back).addScaledVector(r, -b.lean * 1.4 + this.mouse.x * 1.2).add(this.tmp.set(0, up - this.mouse.y * 0.6, 0));
        look.copy(p).addScaledVector(f, ahead).add(this.tmp.set(0, 1.1, 0));
        this.fov = 52 + clamp(v - 10, 0, 22) * 0.45; break;
      }
      case "aerial": {
        out.copy(p).addScaledVector(f, -26).addScaledVector(r, 14).add(this.tmp.set(0, 22, 0));
        look.copy(p).addScaledVector(f, ahead * 1.5); this.fov = 50; break;
      }
      case "side": {
        out.copy(p).addScaledVector(r, -8.5).addScaledVector(f, 1.5).add(this.tmp.set(0, 1.6, 0));
        look.copy(p).addScaledVector(f, 1.2).add(this.tmp.set(0, 0.9, 0)); this.fov = 42; break;
      }
      case "low": {
        out.copy(p).addScaledVector(f, 4.8).addScaledVector(r, 1.9).add(this.tmp.set(0, 0.35, 0));
        look.copy(p).add(this.tmp.set(0, 0.9, 0)); this.fov = 60; break;
      }
      case "firstperson": {
        out.copy(p).addScaledVector(f, -0.05).add(this.tmp.copy(b.up).multiplyScalar(1.62)).addScaledVector(r, -Math.sin(b.lean) * 1.5);
        look.copy(out).addScaledVector(f, 20).add(this.tmp.set(0, -1.2, 0)); this.fov = 68; break;
      }
      case "orbit": {
        const o = this.orbit;
        out.set(Math.sin(o.yaw) * Math.cos(o.pitch), Math.sin(o.pitch), Math.cos(o.yaw) * Math.cos(o.pitch)).multiplyScalar(o.dist).add(p).add(this.tmp.set(0, 1, 0));
        look.copy(p).add(this.tmp.set(0, 1, 0)); this.fov = 50; break;
      }
      case "cinematic": {
        const c = this.cinematic; const t = c.t;
        const base = Math.atan2(b.fwd.x, b.fwd.z);
        if (c.kind === "orbit") {
          const a = base + (c.side || 1) * (1.9 + t * c.speed) + this.orbit.yaw * 0;
          out.set(Math.sin(a) * c.radius, c.height + Math.sin(t * 0.2) * 1.5, Math.cos(a) * c.radius).add(c.center);
          look.copy(c.center).add(this.tmp.set(0, c.lookY ?? 2.5, 0));
        } else if (c.kind === "front" && c.normal) {
          const sweep = Math.sin(t * c.speed * 3) * 0.18;
          const dir = this.tmp2.copy(c.normal).applyAxisAngle(THREE.Object3D.DEFAULT_UP, sweep);
          out.copy(c.center).addScaledVector(dir, c.radius - Math.min(t, 12) * 0.1).add(this.tmp.set(0, c.height, 0));
          look.copy(c.center).add(this.tmp.set(0, c.lookY ?? 0.3, 0)).addScaledVector(this.tmp.set(c.normal.z, 0, -c.normal.x), c.shift || 0);
        } else if (c.kind === "side") {
          out.copy(c.center).addScaledVector(r, (c.side || 1) * c.radius).addScaledVector(f, -20 + t * 0.6).add(this.tmp.set(0, c.height, 0));
          look.copy(c.center).add(this.tmp.set(0, 4, 0));
        } else { // aerial
          const a = base + 2.4 + t * c.speed;
          out.set(Math.sin(a) * c.radius, c.height, Math.cos(a) * c.radius).add(c.center);
          look.copy(c.center);
        }
        this.fov = 45; break;
      }
    }
  }

  update(dt, time, opts = {}) {
    const b = this.bike;
    // director: rotate between shots while cruising in guided mode
    if (this.director.on && this.mode !== "cinematic" && !opts.intro) {
      this.director.t += dt;
      const seq = ["chase", "aerial", "chase", "side", "chase", "low"];
      const dur = this.mode === "chase" ? 11 : 5.5;
      if (this.director.t > dur) { this.director.t = 0; this.director.shot = (this.director.shot + 1) % seq.length; this.mode = seq[this.director.shot]; this.blend = 0.08; }
    }
    if (this.cinematic) this.cinematic.t += dt;
    if (opts.intro) { this.introRig(time, this.targetPos, this.targetLook); }
    else this.rig(this.mode, this.targetPos, this.targetLook);

    // terrain clearance
    const g = this.terrain.height(this.targetPos.x, this.targetPos.z) + (this.mode === "low" ? 0.25 : 1.2);
    if (this.targetPos.y < g) this.targetPos.y = g;

    // smoothing: tight for first-person/chase, cinematic glide on cuts
    this.blend = Math.min(1, this.blend + dt * 0.35);
    const hard = this.mode === "firstperson" ? 30 : this.mode === "chase" ? 7 : this.mode === "orbit" ? 10 : 3.2;
    const k = lerp(1.4, hard, this.blend * this.blend);
    // Smooth the rig's OFFSET from the bike rather than its world position: a world-space lag behind a moving
    // bike changes with every frame's dt, which made the bike judder on screen whenever the frame rate wobbled.
    const bp = b.position, t = this.tmp;
    t.subVectors(this.targetPos, bp);
    this.offPos.set(damp(this.offPos.x, t.x, k, dt), damp(this.offPos.y, t.y, k, dt), damp(this.offPos.z, t.z, k, dt));
    t.subVectors(this.targetLook, bp);
    this.offLook.set(damp(this.offLook.x, t.x, k * 1.4, dt), damp(this.offLook.y, t.y, k * 1.4, dt), damp(this.offLook.z, t.z, k * 1.4, dt));
    if (this.mode === "firstperson") this.offPos.subVectors(this.targetPos, bp);
    this.pos.copy(bp).add(this.offPos); this.look.copy(bp).add(this.offLook);
    const floor = this.terrain.height(this.pos.x, this.pos.z) + (this.mode === "low" ? 0.2 : 0.8);
    if (this.pos.y < floor) this.pos.y = floor;

    const cam = this.camera;
    cam.position.copy(this.pos);
    cam.lookAt(this.look);
    if (this.mode === "firstperson") cam.rotateZ(-b.lean * 0.6);
    cam.fov = damp(cam.fov, this.fov, 2, dt); cam.updateProjectionMatrix();
  }

  /** Slow drone flight over the foothills toward the bike for the title screen */
  introRig(time, out, look) {
    // high, slow drone shot looking up the valley toward the Himalaya
    const b = this.bike, sway = Math.sin(time * 0.06);
    out.copy(b.position).addScaledVector(b.fwd, -55 + sway * 10).addScaledVector(b.right, 26 + sway * 14).add(this.tmp2.set(0, 30 + Math.sin(time * 0.09) * 4, 0));
    look.copy(b.position).addScaledVector(b.fwd, 260).addScaledVector(b.right, -40).add(this.tmp2.set(0, 55, 0));
    this.fov = 50;
  }

  snap() {
    this.blend = 1; this.rig(this.mode, this.targetPos, this.targetLook); this.pos.copy(this.targetPos); this.look.copy(this.targetLook);
    this.offPos.subVectors(this.pos, this.bike.position); this.offLook.subVectors(this.look, this.bike.position);
  }
}
