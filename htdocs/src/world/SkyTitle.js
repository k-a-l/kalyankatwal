import * as THREE from "three";
import { spriteTexture } from "../utils/textures.js";

/* =========================================================
   The intro title, written into the sky behind the
   Himalaya: gradient letters far away, partly hidden by the
   peaks, with drifting cloud in front. Shown on the intro
   (landscape screens) and fades out when the ride starts.
   ========================================================= */
function titleTexture(text, colors) {
  const W = 4096, H = 1024, c = document.createElement("canvas"); c.width = W; c.height = H;
  const g = c.getContext("2d");
  let size = 600;
  const font = s => `800 ${s}px 'Inter Tight', 'Helvetica Neue', Arial, sans-serif`;
  g.font = font(size);
  if ("letterSpacing" in g) g.letterSpacing = "-12px";
  while (g.measureText(text).width > W * 0.94 && size > 120) { size -= 10; g.font = font(size); }
  g.textAlign = "center"; g.textBaseline = "alphabetic";
  const base = H * 0.5 + size * 0.36;
  const grad = g.createLinearGradient(0, base - size * 0.75, 0, base + size * 0.08);
  grad.addColorStop(0, colors.top); grad.addColorStop(0.45, colors.mid); grad.addColorStop(1, colors.bottom);
  // soft halo so the letters read against the sky
  g.shadowColor = "rgba(30,40,70,0.35)"; g.shadowBlur = 40; g.shadowOffsetY = 10;
  g.fillStyle = grad; g.fillText(text, W / 2, base);
  g.shadowBlur = 0;
  g.fillText(text, W / 2, base);
  // the lower part dissolves into the haze
  g.globalCompositeOperation = "destination-in";
  const fade = g.createLinearGradient(0, base - size * 0.8, 0, base + size * 0.1);
  fade.addColorStop(0, "rgba(0,0,0,1)"); fade.addColorStop(0.62, "rgba(0,0,0,0.92)"); fade.addColorStop(1, "rgba(0,0,0,0.25)");
  g.fillStyle = fade; g.fillRect(0, 0, W, H);
  g.globalCompositeOperation = "source-over";
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
}

export class SkyTitle {
  /**
   * @param {THREE.Scene} scene
   * @param {{text:string, from:THREE.Vector3, dir:THREE.Vector3, colors?:object}} o  from/dir: the intro camera position and horizontal view direction
   */
  constructor(scene, o) {
    this.group = new THREE.Group(); this.group.name = "sky-title";
    this.opacity = 0; this.target = 1;
    const colors = { top: "#ffe3a0", mid: o.colors?.accent || "#f4c45f", bottom: o.colors?.accent3 || "#8fb3ff" };
    this.mat = new THREE.MeshBasicMaterial({ map: titleTexture(o.text, colors), transparent: true, depthWrite: false, fog: false, opacity: 0, toneMapped: false });
    this.D = 8200;
    this.plane = new THREE.Mesh(new THREE.PlaneGeometry(1, 0.25), this.mat);
    this.plane.renderOrder = 1;
    this.group.add(this.plane);
    // cloud banks drifting in front of the lower letters
    const cloudMat = new THREE.SpriteMaterial({ map: spriteTexture("cloud"), color: 0xf4f1ec, transparent: true, depthWrite: false, fog: false, opacity: 0 });
    this.cloudMat = cloudMat; this.clouds = [];
    for (let i = 0; i < 7; i++) { const s = new THREE.Sprite(cloudMat); s.renderOrder = 2; s.userData.k = i; this.group.add(s); this.clouds.push(s); }
    this.from = o.from.clone(); this.dir = o.dir.clone().setY(0).normalize();
    scene.add(this.group);
    this.layout(innerWidth / innerHeight);
  }

  /** Size and place the title for the current screen shape (landscape only). */
  layout(aspect) {
    this.enabled = aspect >= 1.1;
    const D = this.D, side = new THREE.Vector3(-this.dir.z, 0, this.dir.x);
    const width = D * 2 * Math.tan((Math.min(58, 30 + aspect * 14) * Math.PI) / 360);
    const center = this.from.clone().addScaledVector(this.dir, D);
    center.y = this.from.y + D * Math.tan((17.5 * Math.PI) / 180);
    this.plane.scale.set(width, width, 1);
    this.plane.position.copy(center);
    this.plane.lookAt(this.from.x, center.y, this.from.z);
    this.clouds.forEach((s, i) => {
      const t = (i / (this.clouds.length - 1) - 0.5) * 1.2, d = D * 0.72;
      s.position.copy(this.from).addScaledVector(this.dir, d).addScaledVector(side, t * width * 0.62);
      s.position.y = this.from.y + d * Math.tan(((12.5 + Math.sin(i * 2.3) * 1.6) * Math.PI) / 180);
      s.scale.set(width * (0.22 + (i % 3) * 0.05), width * 0.075, 1);
      s.userData.base = s.position.clone(); s.userData.side = side.clone();
    });
  }

  show(on) { this.target = on && this.enabled ? 1 : 0; }

  update(dt, time, light) {
    this.opacity += (this.target - this.opacity) * (1 - Math.exp(-dt * (this.target ? 2.2 : 2.6)));
    const vis = this.opacity > 0.01;
    this.group.visible = vis;
    if (!vis) return;
    const day = 1 - (light?.night || 0) * 0.75;
    this.mat.opacity = this.opacity * 0.96;
    this.mat.color.setScalar(0.55 + 0.45 * day);
    this.cloudMat.opacity = this.opacity * 0.5;
    this.cloudMat.color.setScalar(0.45 + 0.55 * day);
    for (const s of this.clouds) s.position.copy(s.userData.base).addScaledVector(s.userData.side, Math.sin(time * 0.04 + s.userData.k) * 260);
  }
}
