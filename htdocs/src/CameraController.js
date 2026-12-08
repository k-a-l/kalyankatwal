import * as THREE from "three";
import { clamp, damp, lerp } from "./utils/math.js";

/** The cameras a visitor can pick (camera menu, settings, C key). "auto" lets the director cut between shots on the guided ride. */
export const CAMERA_CHOICES = [
  { id: "auto", label: "Auto", short: "Auto", hint: "Cinematic cuts on the guided ride", icon: "clapperboard" },
  { id: "chase", label: "Third person", short: "TPP", hint: "Behind the rider", icon: "bike" },
  { id: "firstperson", label: "First person", short: "FPP", hint: "From the rider's helmet", icon: "scan-eye" },
  { id: "aerial", label: "Aerial", short: "Aerial", hint: "High drone view", icon: "plane" },
  { id: "orbit", label: "Free view", short: "Free", hint: "Orbit anywhere · scroll to zoom", icon: "orbit" },
  { id: "side", label: "Side", short: "Side", hint: "Tracking alongside", icon: "move-horizontal" },
  { id: "low", label: "Low angle", short: "Low", hint: "Down by the road", icon: "arrow-down-to-line" },
];
export const CAMERA_MODES = CAMERA_CHOICES.map(c => c.id).filter(id => id !== "auto");
const LABELS = { ...Object.fromEntries(CAMERA_CHOICES.map(c => [c.id, c.label])), cinematic: "Cinematic", intro: "Intro" };
export const cameraLabel = m => LABELS[m] || m;

const KEY = "kk-camera";
const UP = new THREE.Vector3(0, 1, 0);
const wrapAngle = a => Math.atan2(Math.sin(a), Math.cos(a));
const newFree = () => ({ yaw: 0, pitch: 0, zoom: 1, ty: 0, tp: 0, tz: 1, used: false });

/**
 * Cinematography: damped rigs with look-ahead, terrain clearance, a director that cuts between shots
 * in guided mode, and free look — drag (mouse or one finger) to turn the view in every camera,
 * pinch / ctrl+scroll to zoom, double-click / double-tap or R to reset.
 */
export class CameraController {
  constructor(camera, bike, terrain, dom) {
    this.camera = camera; this.bike = bike; this.terrain = terrain;
    this.mode = "chase"; this.userMode = "chase"; this.auto = true; this.guided = false;
    this.pos = camera.position.clone(); this.look = new THREE.Vector3(); this.fov = 55;
    this.offPos = new THREE.Vector3(0, 3, 8); this.offLook = new THREE.Vector3(); // smoothed offsets from the bike
    this.targetPos = new THREE.Vector3(); this.targetLook = new THREE.Vector3();
    this.orbit = { yaw: 0.6, pitch: 0.25, dist: 9 };
    this.freeRide = newFree(); this.freeCine = newFree(); // view turned by the visitor: on the ride, and at a stop's shot
    this.dragging = false; this.locked = true; // no free look on the title screen
    this.mouse = { x: 0, y: 0 };
    this.cinematic = null; this.director = { on: true, t: 0, shot: 0 };
    this.blend = 1; // 0 → hard follow, 1 → cinematic smoothing
    this.reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
    this.shake = 0; this.onChange = null;
    this.tmp = new THREE.Vector3(); this.tmp2 = new THREE.Vector3(); this.tmp3 = new THREE.Vector3();
    this.bindPointer(dom);
  }

  /* ---------------- choosing a camera ---------------- */
  get choice() { return this.auto ? "auto" : this.userMode; }
  get free() { return this.mode === "cinematic" ? this.freeCine : this.freeRide; }

  /** A visitor's pick. Remembered on this device unless save is false. */
  choose(id, { save = true } = {}) {
    if (id !== "auto" && !CAMERA_MODES.includes(id)) id = "auto";
    this.auto = id === "auto";
    this.userMode = this.auto ? "chase" : id;
    this.freeRide = newFree(); this.director.t = 0; this.director.shot = 0;
    this.director.on = this.auto && this.guided && !this.reduced;
    if (this.mode !== "cinematic") { this.mode = this.userMode; this.blend = 0.25; }
    if (id === "orbit") this.alignOrbit();
    if (save) try { localStorage.setItem(KEY, id); } catch {}
    this.onChange?.(this.choice);
    return this.choice;
  }
  /** The visitor's last choice on this device, else the site's default camera. */
  restore(siteDefault = "auto") {
    let id = null; try { id = localStorage.getItem(KEY); } catch {}
    return this.choose(id || siteDefault, { save: false });
  }
  /** The C key's next camera — skipping one that would look exactly like the current view (Auto riding in chase → First person). */
  nextChoice() {
    const ids = CAMERA_CHOICES.map(c => c.id); let i = ids.indexOf(this.choice);
    for (let k = 0; k < ids.length; k++) { i = (i + 1) % ids.length; if (ids[i] === "auto" || ids[i] !== this.mode) return ids[i]; }
    return ids[0];
  }
  cycle() { return this.choose(this.nextChoice()); }
  /** kept for older callers: pick a camera without remembering it */
  setMode(m) { return this.choose(m, { save: false }); }
  autoDirect(on) {
    this.guided = on; this.director.on = on && this.auto && !this.reduced; this.director.t = 0;
    if (this.mode !== "cinematic") this.mode = this.userMode;
  }
  alignOrbit() { const f = this.bike.fwd; this.orbit.yaw = Math.atan2(f.x, f.z) + Math.PI * 0.85; this.orbit.pitch = 0.25; this.orbit.dist = 9; }

  /** Destination cinematic: orbit / dolly around a world point */
  setCinematic(shot, center, normal) {
    this.cinematic = shot ? { ...shot, center: center.clone(), normal: normal ? normal.clone() : null, t: 0 } : null;
    this.mode = shot ? "cinematic" : this.userMode;
    this.freeCine = newFree();
  }

  /* ---------------- free look ---------------- */
  bindPointer(dom) {
    const pts = new Map(); let last = null, pinch = 0, tap = { t: -1e9, x: 0, y: 0 };
    const spread = () => { const [a, b] = [...pts.values()]; return a && b ? Math.hypot(a.x - b.x, a.y - b.y) : 0; };
    dom.addEventListener("pointerdown", e => {
      if (this.locked || (e.pointerType === "mouse" && e.button !== 0)) return;
      pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
      try { dom.setPointerCapture(e.pointerId); } catch {}
      if (pts.size === 1) { last = { x: e.clientX, y: e.clientY }; this.dragging = true; } else { last = null; pinch = spread(); }
      if (e.pointerType !== "mouse") { // double-tap resets the view
        const now = e.timeStamp; // when the finger landed, even if a heavy frame delays this handler
        if (now - tap.t < 330 && Math.hypot(e.clientX - tap.x, e.clientY - tap.y) < 32) { this.resetView(); tap.t = -1e9; } else tap = { t: now, x: e.clientX, y: e.clientY };
      }
    });
    dom.addEventListener("pointermove", e => {
      const p = pts.get(e.pointerId); if (!p) return;
      p.x = e.clientX; p.y = e.clientY;
      if (pts.size >= 2) { const d = spread(); if (pinch > 0 && d > 0) this.zoomBy(pinch / d); pinch = d; return; }
      if (!last) { last = { x: e.clientX, y: e.clientY }; return; }
      this.rotateBy(e.clientX - last.x, e.clientY - last.y); last.x = e.clientX; last.y = e.clientY;
    });
    const end = e => {
      if (!pts.delete(e.pointerId)) return;
      last = null; pinch = pts.size >= 2 ? spread() : 0;
      if (!pts.size) this.dragging = false;
    };
    dom.addEventListener("pointerup", end); dom.addEventListener("pointercancel", end); dom.addEventListener("lostpointercapture", end);
    dom.addEventListener("dblclick", e => { if (this.locked) return; e.preventDefault(); this.resetView(); });
    // ctrl + wheel is also what a trackpad pinch sends; a plain wheel zooms in free view (elsewhere it fast-forwards the ride)
    dom.addEventListener("wheel", e => {
      if (this.locked || !(e.ctrlKey || this.mode === "orbit")) return;
      e.preventDefault(); this.zoomBy(Math.exp(clamp(e.deltaY, -80, 80) * (e.ctrlKey ? 0.012 : 0.0016)));
    }, { passive: false });
    // a gentle chase-camera parallax follows the mouse (not a finger: the last touch would leave the camera off-centre)
    window.addEventListener("pointermove", e => { if (e.pointerType !== "mouse") return; this.mouse.x = (e.clientX / innerWidth) * 2 - 1; this.mouse.y = (e.clientY / innerHeight) * 2 - 1; });
  }

  /** Turn the view by a drag of dx, dy pixels: the scene follows the finger. */
  rotateBy(dx, dy) {
    if (this.locked) return;
    if (this.mode === "orbit") { this.orbit.yaw -= dx * 0.005; this.orbit.pitch = clamp(this.orbit.pitch + dy * 0.004, -0.08, 1.4); return; }
    const F = this.free;
    if (this.mode === "firstperson") { F.ty += dx * 0.0042; F.tp += dy * 0.0036; }
    else { F.ty -= dx * 0.005; F.tp += dy * 0.004; }
    F.used = true;
  }
  /** Zoom in (f < 1) or out (f > 1) around the rider / the stop. */
  zoomBy(f) {
    if (this.locked || !isFinite(f) || f <= 0) return;
    if (this.mode === "orbit") { this.orbit.dist = clamp(this.orbit.dist * f, 3, 60); return; }
    if (this.mode === "firstperson") return;
    const F = this.free; F.tz = clamp(F.tz * f, 0.35, 3.2); F.used = true;
  }
  /** Back to the camera's own framing. Returns false when there was nothing to reset. */
  resetView() {
    if (this.mode === "orbit") { this.alignOrbit(); return true; }
    const F = this.free, had = F.used || Math.abs(F.yaw) > 0.01 || Math.abs(F.pitch) > 0.01 || Math.abs(F.zoom - 1) > 0.01;
    F.yaw = wrapAngle(F.yaw); F.ty = 0; F.tp = 0; F.tz = 1; F.used = false;
    this.director.t = 0;
    return had;
  }
  /** Is the visitor looking around at a stop? (the stop then keeps its current shot) */
  get exploring() { return this.freeCine.used; }

  /** Apply the visitor's free look to a rig's position and target. */
  applyFree(mode, out, look) {
    if (mode === "orbit") return;
    const F = this.free;
    if (!F.used && Math.abs(F.yaw) < 1e-4 && Math.abs(F.pitch) < 1e-4 && Math.abs(F.zoom - 1) < 1e-4) return;
    if (mode === "firstperson") { // turn the head: yaw around the vertical, pitch up / down
      const d = this.tmp3.subVectors(look, out), len = d.length() || 1;
      const yaw0 = Math.atan2(d.x, d.z), el0 = Math.asin(clamp(d.y / len, -1, 1)), lo = -1.3, hi = 1.2;
      F.tp = clamp(F.tp, lo - el0, hi - el0);
      const yaw = yaw0 + F.yaw, el = clamp(el0 + F.pitch, lo, hi);
      look.set(Math.sin(yaw) * Math.cos(el), Math.sin(el), Math.cos(yaw) * Math.cos(el)).multiplyScalar(len).add(out);
      return;
    }
    // third person and stop shots: swing the camera around the rider (or around what the stop shot frames)
    const pivot = mode === "cinematic" ? this.tmp2.copy(look) : this.tmp2.copy(this.bike.position).add(this.tmp.set(0, 1, 0));
    const v = this.tmp3.subVectors(out, pivot), len = v.length() || 1;
    const yaw0 = Math.atan2(v.x, v.z), el0 = Math.asin(clamp(v.y / len, -1, 1)), lo = -0.06, hi = 1.45;
    F.tp = clamp(F.tp, lo - el0, hi - el0); // keep the target reachable, so dragging back responds at once
    const yaw = yaw0 + F.yaw, el = clamp(el0 + F.pitch, lo, hi), r = clamp(len * F.zoom, 2.2, 120);
    out.set(Math.sin(yaw) * Math.cos(el), Math.sin(el), Math.cos(yaw) * Math.cos(el)).multiplyScalar(r).add(pivot);
    if (mode !== "cinematic") { // the look-ahead point turns with the camera, so the rider keeps their place in the frame
      const w = this.tmp3.subVectors(look, pivot).applyAxisAngle(UP, F.yaw).multiplyScalar(Math.min(1, F.zoom));
      look.copy(pivot).add(w);
    }
  }

  /* ---------------- rigs ---------------- */
  rig(mode, out, look) {
    const b = this.bike, p = b.position, f = b.fwd, r = b.right, v = Math.abs(b.v);
    const ahead = clamp(v * 0.55, 3, 16);
    switch (mode) {
      case "chase": {
        const back = 6.2 + v * 0.09, up = 2.3 + v * 0.03, mx = this.dragging ? 0 : this.mouse.x, my = this.dragging ? 0 : this.mouse.y;
        out.copy(p).addScaledVector(f, -back).addScaledVector(r, -b.lean * 1.4 + mx * 1.2).add(this.tmp.set(0, up - my * 0.6, 0));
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
        // the rider's eyes, carried by the leaning bike (the helmet, torso and upper arms are hidden in this view)
        const h = 1.62, c = Math.cos(b.lean), s = Math.sin(b.lean);
        out.copy(p).addScaledVector(b.up, h * c).addScaledVector(r, -h * s).addScaledVector(f, -0.05);
        look.copy(out).addScaledVector(f, 20).addScaledVector(b.up, -1.3);
        this.fov = 68; break;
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
          const a = base + (c.side || 1) * (1.9 + t * c.speed);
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
    // director: rotate between shots while cruising in guided mode (held while the visitor looks around)
    if (this.director.on && !this.freeRide.used && this.mode !== "cinematic" && !opts.intro) {
      this.director.t += dt;
      const seq = ["chase", "aerial", "chase", "side", "chase", "low"];
      const dur = this.mode === "chase" ? 11 : 5.5;
      if (this.director.t > dur) { this.director.t = 0; this.director.shot = (this.director.shot + 1) % seq.length; this.mode = seq[this.director.shot]; this.blend = 0.08; }
    }
    if (this.cinematic) this.cinematic.t += dt;
    const F = this.free, rate = this.dragging ? 24 : 9;
    F.yaw = damp(F.yaw, F.ty, rate, dt); F.pitch = damp(F.pitch, F.tp, rate, dt); F.zoom = damp(F.zoom, F.tz, 10, dt);
    if (opts.intro) { this.introRig(time, this.targetPos, this.targetLook); }
    else { this.rig(this.mode, this.targetPos, this.targetLook); this.applyFree(this.mode, this.targetPos, this.targetLook); }
    const fpp = this.mode === "firstperson" && !opts.intro;
    b.setFirstPerson?.(fpp);

    // terrain clearance
    const g = this.terrain.height(this.targetPos.x, this.targetPos.z) + (this.mode === "low" ? 0.25 : 1.2);
    if (this.targetPos.y < g) this.targetPos.y = g;

    // smoothing: tight for first-person/chase, cinematic glide on cuts
    this.blend = Math.min(1, this.blend + dt * 0.35);
    const hard = fpp ? 30 : this.mode === "chase" ? 7 : this.mode === "orbit" ? 10 : 3.2;
    let k = lerp(1.4, hard, this.blend * this.blend);
    if (this.dragging && !opts.intro) k = Math.max(k, 14); // follow the hand while dragging
    // Smooth the rig's OFFSET from the bike rather than its world position: a world-space lag behind a moving
    // bike changes with every frame's dt, which made the bike judder on screen whenever the frame rate wobbled.
    const bp = b.position, t = this.tmp;
    t.subVectors(this.targetPos, bp);
    this.offPos.set(damp(this.offPos.x, t.x, k, dt), damp(this.offPos.y, t.y, k, dt), damp(this.offPos.z, t.z, k, dt));
    t.subVectors(this.targetLook, bp);
    this.offLook.set(damp(this.offLook.x, t.x, k * 1.4, dt), damp(this.offLook.y, t.y, k * 1.4, dt), damp(this.offLook.z, t.z, k * 1.4, dt));
    if (fpp) this.offPos.subVectors(this.targetPos, bp);
    this.pos.copy(bp).add(this.offPos); this.look.copy(bp).add(this.offLook);
    const floor = this.terrain.height(this.pos.x, this.pos.z) + (this.mode === "low" ? 0.2 : 0.8);
    if (this.pos.y < floor) this.pos.y = floor;

    const cam = this.camera;
    cam.position.copy(this.pos);
    // first person: the head leans with the bike, a little less than the bike does
    if (fpp) { const a = b.lean * 0.55; cam.up.copy(b.up).multiplyScalar(Math.cos(a)).addScaledVector(b.right, -Math.sin(a)); }
    else cam.up.copy(UP);
    cam.lookAt(this.look);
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
    const mode = this.locked && this.mode !== "cinematic" ? "chase" : this.mode; // the title screen always opens from behind the rider
    this.blend = 1; this.rig(mode, this.targetPos, this.targetLook); this.applyFree(mode, this.targetPos, this.targetLook);
    this.pos.copy(this.targetPos); this.look.copy(this.targetLook);
    this.offPos.subVectors(this.pos, this.bike.position); this.offLook.subVectors(this.look, this.bike.position);
  }
}
