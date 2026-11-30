import * as THREE from "three";
import { Vegetation } from "./world/Vegetation.js";
import { buildVillage } from "./world/Village.js";
import { buildBridge, buildGallery, buildWorkshop, buildMonoliths, buildSummit, buildRoadside, structureMaterials } from "./world/Structures.js";
import { Water } from "./world/Water.js";
import { buildPrayerFlags } from "./world/PrayerFlags.js";
import { Atmosphere } from "./world/Atmosphere.js";
import { buildBoards, buildBoudha } from "./world/Landmarks.js";
import { Culture } from "./world/Culture.js";
import { Animals } from "./world/Animals.js";
import { surfaceTextures, stupaEyesTexture } from "./utils/textures.js";

/** Builds and animates everything that lives on the terrain. */
export class EnvironmentSystem {
  constructor({ scene, terrain, road, preset, noiseTex, destinations, sites }) {
    this.sites = sites;
    this.scene = scene; this.terrain = terrain; this.road = road; this.preset = preset; this.noiseTex = noiseTex; this.destinations = destinations;
    this.group = new THREE.Group(); this.group.name = "environment"; scene.add(this.group);
    this.flagLines = []; this.poles = []; this.landmarks = []; this.interactive = [];
    this.vegetation = new Vegetation(terrain, road, preset);
    const tex = surfaceTextures(); tex.eyes = stupaEyesTexture();
    this.mats = structureMaterials(tex);
  }

  /** Generator: yields progress 0..1 while building (keeps the loader responsive). */
  *build() {
    const D = Object.fromEntries(this.destinations.map(d => [d.id, d]));
    buildVillage(this); yield 0.08;
    buildBridge(this); yield 0.12;
    buildGallery(this); yield 0.14;
    buildWorkshop(this, D.workshop.s); yield 0.18;
    buildMonoliths(this, D.ascent.s); yield 0.22;
    buildSummit(this, D.summit.s); yield 0.25;
    if (this.summitCenter) this.vegetation.exclude(this.summitCenter.x, this.summitCenter.z, 70);
    buildRoadside(this); yield 0.27;
    buildBoards(this, this.sites.boards); buildBoudha(this, this.sites.boudha.center, this.sites.boudha.yaw); yield 0.29;
    this.culture = new Culture(this); this.animals = new Animals(this); yield 0.31;
    this.water = new Water(this); yield 0.3;
    this.flags = buildPrayerFlags(this); yield 0.33;
    this.atmosphere = new Atmosphere(this, this.noiseTex, this.preset); yield 0.36;
    for (const p of this.vegetation.build()) yield 0.36 + p * 0.64;
    this.group.add(this.vegetation.group);
  }

  update(dt, time, camPos, light, colors, weather) {
    this.vegetation.update(dt, time, camPos, 0.7 + weather.cloud * 0.6 + weather.rain * 0.8);
    this.water?.update(dt, time);
    this.flags?.update(time);
    this.culture?.update(dt, time, camPos);
    this.animals?.update(dt, time, camPos);
    this.atmosphere?.update(dt, time, light, colors.sun, colors.sky, colors.fog, weather);
    this.mats.glow.emissiveIntensity = light.night * 2.2 + light.golden * 0.2;
    this.mats.lamp.emissiveIntensity = 0.6 + light.night * 2.5;
    const w = this.workshop;
    if (w) {
      w.ring.rotation.y = time * 0.12;
      w.core.rotation.y = time * 0.4; w.core.rotation.x = time * 0.25;
      w.coreGlow.scale.setScalar(1 + Math.sin(time * 2) * 0.06);
      w.tiles.forEach(t => {
        t.position.y = t.userData.baseY + Math.sin(time * 0.8 + t.userData.phase) * 0.25;
        const target = t.userData.hover ? 1.12 : 1; t.scale.setScalar(t.scale.x + (target - t.scale.x) * 0.15);
        t.material.opacity = t.userData.hover ? 1 : 0.86;
      });
    }
    if (this.boardTime) this.boardTime.value = time;
    for (const b of this.boards || []) {
      const u = b.screen.userData;
      b.screen.position.y = u.baseY + Math.sin(time * 0.9 + u.phase) * 0.18;
      const s = u.hover ? 1.04 : 1; b.screen.scale.setScalar(b.screen.scale.x + (s - b.screen.scale.x) * 0.12);
      b.ring.rotation.z = time * 0.6 + u.phase; b.ring.position.y = b.center.y - 4.9 + Math.sin(time * 1.4 + u.phase) * 0.25;
    }
    for (const m of this.monoliths || []) {
      const target = m.screen.userData.hover ? 1.0 : 0.55 + light.night * 0.6;
      m.screen.material.emissiveIntensity += (target - m.screen.material.emissiveIntensity) * 0.1;
    }
  }
}
