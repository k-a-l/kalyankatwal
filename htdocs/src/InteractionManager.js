import * as THREE from "three";
import { clamp } from "./utils/math.js";

/** Keyboard, touch controls, scroll-to-ride and world picking (hover + click). */
export class InteractionManager {
  constructor({ canvas, camera, bike, handlers }) {
    this.canvas = canvas; this.camera = camera; this.bike = bike; this.h = handlers;
    this.keys = new Set(); this.touch = { throttle: 0, brake: 0, steer: 0 };
    this.ray = new THREE.Raycaster(); this.ndc = new THREE.Vector2(); this.targets = []; this.hovered = null;
    this.boost = 0;
    this.bindKeys(); this.bindTouch(); this.bindPointer(); this.bindWheel();
  }

  setTargets(list) { this.targets = list; }

  bindKeys() {
    const typing = e => /input|textarea|select/i.test(e.target.tagName);
    window.addEventListener("keydown", e => {
      if (typing(e) || e.metaKey || e.ctrlKey || e.altKey) return;
      const k = e.key.toLowerCase();
      if (["arrowup", "arrowdown", "arrowleft", "arrowright", " "].includes(k) && !document.body.classList.contains("panel-open") && !document.querySelector("dialog[open]")) e.preventDefault();
      this.keys.add(k);
      if (e.repeat) return;
      if (k === "c") this.h.camera?.();
      else if (k === "e" || k === "enter" && document.activeElement === document.body) this.h.explore?.();
      else if (k === "m") this.h.map?.();
      else if (k === "g") this.h.toggleMode?.();
      else if (k === "escape") this.h.escape?.();
      else if (/^[1-6]$/.test(k)) this.h.jump?.(+k - 1);
      else if (["w", "a", "s", "d", "arrowup", "arrowdown", "arrowleft", "arrowright"].includes(k)) this.h.driveInput?.();
    });
    window.addEventListener("keyup", e => this.keys.delete(e.key.toLowerCase()));
    window.addEventListener("blur", () => this.keys.clear());
  }

  bindTouch() {
    const hold = (sel, on, off) => {
      const el = document.querySelector(sel); if (!el) return;
      const start = e => { e.preventDefault(); el.classList.add("is-down"); on(); this.h.driveInput?.(); };
      const end = () => { el.classList.remove("is-down"); off(); };
      el.addEventListener("pointerdown", start); el.addEventListener("pointerup", end); el.addEventListener("pointercancel", end); el.addEventListener("pointerleave", end);
    };
    hold("[data-touch=left]", () => (this.touch.steer = -1), () => this.touch.steer === -1 && (this.touch.steer = 0));
    hold("[data-touch=right]", () => (this.touch.steer = 1), () => this.touch.steer === 1 && (this.touch.steer = 0));
    hold("[data-touch=gas]", () => (this.touch.throttle = 1), () => (this.touch.throttle = 0));
    hold("[data-touch=brake]", () => (this.touch.brake = 1), () => (this.touch.brake = 0));
    // swipe on the world to ride forward/back in guided mode
    let sy = null;
    this.canvas.addEventListener("touchstart", e => { sy = e.touches[0].clientY; }, { passive: true });
    this.canvas.addEventListener("touchmove", e => { if (sy == null) return; const y = e.touches[0].clientY; this.boost = clamp(this.boost + (sy - y) * 0.12, -18, 26); sy = y; }, { passive: true });
    this.canvas.addEventListener("touchend", () => (sy = null), { passive: true });
  }

  bindWheel() {
    this.canvas.addEventListener("wheel", e => { if (this.h.isOrbit?.()) return; this.boost = clamp(this.boost + e.deltaY * 0.02, -18, 26); }, { passive: true });
  }

  bindPointer() {
    let down = null;
    this.canvas.addEventListener("pointermove", e => { this.ndc.set((e.clientX / innerWidth) * 2 - 1, -(e.clientY / innerHeight) * 2 + 1); this.pointerMoved = true; });
    this.canvas.addEventListener("pointerdown", e => (down = { x: e.clientX, y: e.clientY }));
    this.canvas.addEventListener("pointerup", e => {
      if (!down || Math.hypot(e.clientX - down.x, e.clientY - down.y) > 6) return;
      this.ndc.set((e.clientX / innerWidth) * 2 - 1, -(e.clientY / innerHeight) * 2 + 1);
      const hit = this.pick(); if (hit) this.h.select?.(hit.object);
    });
  }

  pick() {
    if (!this.targets.length) return null;
    this.ray.setFromCamera(this.ndc, this.camera); this.ray.far = 160;
    const hits = this.ray.intersectObjects(this.targets, false);
    return hits[0] || null;
  }

  /** Returns driving input merged from keyboard and touch. */
  input() {
    const k = this.keys, t = this.touch;
    const throttle = Math.max(k.has("w") || k.has("arrowup") ? 1 : 0, t.throttle);
    const brake = Math.max(k.has("s") || k.has("arrowdown") || k.has(" ") ? 1 : 0, t.brake);
    const steer = clamp((k.has("d") || k.has("arrowright") ? 1 : 0) - (k.has("a") || k.has("arrowleft") ? 1 : 0) + t.steer, -1, 1);
    return { throttle, brake, steer };
  }

  update(dt) {
    this.boost *= Math.exp(-dt * 1.4);
    if (this.pointerMoved && this.targets.length) {
      this.pointerMoved = false;
      const hit = this.pick(), obj = hit?.object || null;
      if (obj !== this.hovered) {
        if (this.hovered) this.hovered.userData.hover = false;
        this.hovered = obj; if (obj) obj.userData.hover = true;
        this.canvas.style.cursor = obj ? "pointer" : "";
        this.h.hover?.(obj);
      }
    }
  }
}
