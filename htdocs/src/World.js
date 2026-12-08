import * as THREE from "three";
import { SceneManager } from "./SceneManager.js";
import { RoadSystem } from "./RoadSystem.js";
import { TerrainSystem, SEASONS } from "./TerrainSystem.js";
import { EnvironmentSystem } from "./EnvironmentSystem.js";
import { DayNightSystem } from "./DayNightSystem.js";
import { WeatherSystem } from "./WeatherSystem.js";
import { ParticleSystem } from "./ParticleSystem.js";
import { MotorcycleController } from "./MotorcycleController.js";
import { CameraController, cameraLabel } from "./CameraController.js";
import { InteractionManager } from "./InteractionManager.js";
import { PortfolioManager } from "./PortfolioManager.js";
import { MapManager } from "./MapManager.js";
import { AudioManager } from "./AudioManager.js";
import { AssetManager } from "./AssetManager.js";
import { ROAD_POINTS, DESTINATIONS, JOURNEY_TIME, MODELS, PROJECTS, PROFILE, altitudeOf } from "./config.js";
import { SITE, track } from "./content.js";
import { placeRoadBoards, BOARD_WIDTH } from "./world/Boards.js";
import { buildBackdrop, buildHeroMassif } from "./world/Peaks.js";
import { DustTrail } from "./world/DustTrail.js";
import { SkyTitle } from "./world/SkyTitle.js";
import { terai as teraiW, desert as desertW, himalaya as himalayaW } from "./world/Biomes.js";
import { keyframe, clamp, damp, smoothstep, pad2 } from "./utils/math.js";
import { noiseTexture, asphaltTextures, gravelTexture } from "./utils/textures.js";

const $ = s => document.querySelector(s);

export class World {
  constructor(canvas, perf, ui) {
    this.canvas = canvas; this.perf = perf; this.ui = ui;
    this.state = "loading"; this.time = 0; this.activeDest = null; this.arrived = null; this.dwell = 0;
    this.hold = false; // when true the auto-continue countdown at a stop is paused
    this.settings = { time: "journey", weather: "auto", season: "monsoon" };
    this.dwellTime = 15;
  }

  /** Behaviour set in the admin (3D world settings). Called once the published content is loaded. */
  applySiteSettings() {
    const W = SITE.world;
    this.settings = { time: W.timeMode === "fixed" ? String(W.fixedHour) : "journey", weather: W.weather || "auto", season: W.season || "monsoon" };
    this.dwellTime = Math.max(5, Math.min(60, +W.dwell || 15));
  }

  async load() {
    this.applySiteSettings();
    const assets = new AssetManager((p, label) => this.ui.progress(p, label));
    this.ui.progress(0.01, "Preparing the road");
    await assets.fonts();

    // --- road & destinations
    const road = (this.road = new RoadSystem(ROAD_POINTS));
    road.buildGrid();
    this.destinations = DESTINATIONS.map(d => ({ ...d, s: road.sOf(d.anchor[0], d.anchor[1]) }));
    this.destinations[this.destinations.length - 1].s = road.n - 14;
    this.destinations[0].s = Math.max(this.destinations[0].s, 60);
    const D = Object.fromEntries(this.destinations.map(d => [d.id, d]));
    const bridgeA = road.sOf(152, -1085), bridgeB = road.sOf(148, -1318);
    const tunnel = road.sOf(-95, -2635);
    road.configure({ villageRange: [D.roots.s - 130, D.roots.s + 130], bridgeRange: [bridgeA, bridgeB], tunnelRange: [tunnel - 45, tunnel + 45], passRange: [D.ascent.s + 200, road.n] });
    for (const d of this.destinations) { const i3 = Math.floor(d.s) * 3; d.pos = new THREE.Vector3(road.pos[i3], road.pos[i3 + 1], road.pos[i3 + 2]); }
    this.ui.progress(0.04, "Shaping the mountains");

    // --- renderer & core systems
    const sm = (this.sm = new SceneManager(this.canvas, this.perf));
    assets.renderer = sm.renderer;
    const terrain = (this.terrain = new TerrainSystem(road, { quality: this.perf.presetName }));
    const noiseTex = noiseTexture();
    terrain.createMaterial(noiseTex); terrain.initChunks();
    sm.scene.add(terrain.group);
    sm.scene.add(buildBackdrop(13, this.perf.presetName)); sm.scene.add((this.heroMassif = buildHeroMassif({ quality: this.perf.presetName })));

    const asp = asphaltTextures();
    const roadGroup = road.buildMeshes({ asphalt: asp.map, asphaltRough: asp.rough, gravel: gravelTexture() }, terrain, this.perf.preset);
    sm.scene.add(roadGroup);

    // pads for buildings cut into the mountainside
    const site = (s, offset, r, fall) => {
      const i3 = s * 3, hw = road.width[s] / 2, rx = road.right[i3], rz = road.right[i3 + 2], x = road.pos[i3], z = road.pos[i3 + 2];
      const side = terrain.heightRaw(x - rx * 30, z - rz * 30) > terrain.heightRaw(x + rx * 30, z + rz * 30) ? -1 : 1;
      terrain.flats.push({ x: x + rx * side * (hw + offset), z: z + rz * side * (hw + offset), r, y: road.pos[i3 + 1] - 0.4, fall });
    };
    site(D.workshop.s, 24, 22, 26);
    for (const o of PROJECTS.map((_, k) => Math.round((k - (PROJECTS.length - 1) / 2) * 72))) site(D.ascent.s + o, 7, 5.5, 8);
    // destination billboards (left side, angled toward approaching riders) + the great stupa
    const sites = { boards: [] };
    for (const d of this.destinations) {
      const sb = Math.max(20, Math.min(road.n - 3, d.id === "summit" ? d.s - 30 : d.s + 16)), i3 = sb * 3, hw = road.width[sb] / 2;
      const t = new THREE.Vector3(road.tan[i3], 0, road.tan[i3 + 2]).normalize(), r = new THREE.Vector3(road.right[i3], 0, road.right[i3 + 2]);
      const pos = new THREE.Vector3(road.pos[i3], 0, road.pos[i3 + 2]).addScaledVector(r, -(hw + 9));
      const normal = t.clone().negate().multiplyScalar(Math.cos(0.5)).addScaledVector(r, Math.sin(0.5)).normalize();
      sites.boards.push({ dest: d, pos, yaw: Math.atan2(normal.x, normal.z) });
      terrain.flats.push({ x: pos.x, z: pos.z, r: 6, y: road.pos[i3 + 1] - 0.3, fall: 10 });
    }
    {
      const e = road.n - 1, e3 = e * 3, f = new THREE.Vector3(road.tan[e3], 0, road.tan[e3 + 2]).normalize();
      const c = new THREE.Vector3(road.pos[e3], road.pos[e3 + 1] - 0.4, road.pos[e3 + 2]).addScaledVector(f, 74);
      sites.boudha = { center: c, yaw: Math.atan2(f.x, f.z) };
      terrain.flats.push({ x: c.x, z: c.z, r: 47, y: c.y, fall: 45 });
      terrain.flats.push({ x: (c.x + road.pos[e3]) / 2, z: (c.z + road.pos[e3 + 2]) / 2, r: 24, y: c.y, fall: 30 });
    }
    sites.roadBoards = placeRoadBoards(road, this.destinations.map(d => d.s), [[bridgeA, bridgeB], [tunnel - 45, tunnel + 45], [D.roots.s - 130, D.roots.s + 130], [D.workshop.s - 40, D.workshop.s + 60]]);
    for (const rb of sites.roadBoards) terrain.flats.push({ x: rb.pos.x, z: rb.pos.z, r: Math.max(3.5, BOARD_WIDTH[rb.spec.type] * rb.spec.scale * 0.6), y: rb.y - 0.3, fall: 10 });
    this.sites = sites;
    const startS = D.origin.s;
    const sx = road.pos[startS * 3], sz = road.pos[startS * 3 + 2];
    await assets.run(terrain.warmup(sx, sz), 0.05, 0.3, "Shaping the mountains");

    this.dayNight = new DayNightSystem(sm, this.perf);
    this.weather = new WeatherSystem(sm, this.perf);

    this.env = new EnvironmentSystem({ scene: sm.scene, terrain, road, preset: this.perf.preset, noiseTex, destinations: this.destinations, sites: this.sites });
    await assets.run(this.env.build(), 0.3, 0.82, "Growing forests & building villages");

    this.particles = new ParticleSystem(sm.scene, this.perf.preset);
    if (this.env.water) this.particles.addMist(this.env.water.fallBase, this.perf.preset);

    // --- bike, camera, input, UI
    this.bike = new MotorcycleController(road, sm.scene);
    this.bike.cruise = Math.max(8, Math.min(40, (+SITE.world.cruiseKmh || 75) / 3.6));
    this.bike.setColors?.(SITE.world);
    this.bike.teleport(this.destinations[0].s); // the journey starts at the first stop
    this.bike.teleport(startS);
    const gltf = MODELS.motorcycle ? await assets.optionalModel(MODELS.motorcycle) : null;
    if (gltf) this.bike.useModel(gltf);
    this.dust = new DustTrail(sm.scene, this.perf.preset);
    this.dustCol = new THREE.Color(); this.bike.setStyle(this.bikeStyleAt(this.bike.position.z));
    this.cam = new CameraController(sm.camera, this.bike, terrain, this.canvas);
    this.cam.restore(SITE.world.camera); // the visitor's last camera on this device, else the site's default
    this.audio = new AudioManager();

    this.map = new MapManager({ terrain, road, destinations: this.destinations, onSelect: id => { this.ui.closeMap(); this.travel(id, { open: true }); } });
    await assets.run(this.map.build(), 0.82, 0.95, "Drawing the map");

    this.portfolio = new PortfolioManager(this.destinations, {
      action: a => this.ui.action(a),
      opened: id => { this.bike.paused = true; this.portfolio.setActiveNav(id); this.map.discover(id); track("panel", id); },
      closed: () => { this.bike.paused = false; if (this.arrived) this.dwell = Math.min(this.dwell, 2.5); },
    });

    // clickable landmarks: invisible spheres
    const lmMat = new THREE.MeshBasicMaterial({ visible: false });
    this.landmarkMeshes = this.env.landmarks.map(lm => { const m = new THREE.Mesh(new THREE.SphereGeometry(lm.radius, 8, 6), lmMat); m.position.copy(lm.pos); m.userData = { interactive: true, kind: "landmark", landmark: lm }; sm.scene.add(m); return m; });

    this.input = new InteractionManager({
      canvas: this.canvas, camera: sm.camera, bike: this.bike,
      handlers: {
        camera: () => this.ui.toast(`Camera · ${cameraLabel(this.chooseCamera(this.cam.nextChoice()))}`),
        resetView: () => { if (this.state === "running" && this.cam.resetView()) this.ui.toast("View reset"); },
        explore: () => this.explore(),
        map: () => this.ui.toggleMap(),
        toggleMode: () => this.setMode(this.bike.mode === "guided" ? "manual" : "guided"),
        escape: () => { if (this.portfolio.openId) this.portfolio.close(); else this.ui.closeAll(); },
        jump: i => this.travel(this.destinations[i].id, { open: true }),
        driveInput: () => { if (this.state === "running" && this.bike.mode === "guided" && !this.portfolio.openId) this.setMode("manual"); },
        isOrbit: () => this.cam.mode === "orbit",
        select: obj => this.select(obj),
        hover: obj => {},
      },
    });
    this.input.setTargets([...this.env.interactive, ...this.landmarkMeshes]);

    // the intro title written into the sky behind the Himalaya
    if (SITE.world.title3d !== false) {
      const b = this.bike; b.update(0, 0);
      const from = b.position.clone().addScaledVector(b.fwd, -55).addScaledVector(b.right, 26).add(new THREE.Vector3(0, 30, 0));
      const dir = b.position.clone().addScaledVector(b.fwd, 260).addScaledVector(b.right, -40).sub(from);
      const text = (SITE.world.introTitle || PROFILE.name || "").trim().toUpperCase();
      if (text) {
        this.skyTitle = new SkyTitle(sm.scene, { text, from, dir, colors: { accent: SITE.theme?.accent, accent3: SITE.theme?.accent3 } });
        addEventListener("resize", () => this.skyTitle.layout(innerWidth / innerHeight));
      }
    }
    this.perf.onChange((preset, kind) => this.applyQuality(kind));
    if (this.settings.season !== "monsoon" && SEASONS[this.settings.season]) this.setSeason(this.settings.season);
    this.ui.progress(1, "Ready");
    this.state = "intro";
    this.cam.update(0.016, 0, { intro: true }); this.cam.snap();
  }

  /* ---------------- flow ---------------- */
  start() {
    this.state = "running";
    this.setMode("guided");
    this.cam.locked = false; this.cam.restore(SITE.world.camera); this.cam.autoDirect(true); this.cam.blend = 0;
    // the ride begins AT the first stop: show its info straight away instead of rolling up to it
    const first = this.destinations[0];
    if (Math.abs(this.bike.s - first.s) > 2) { this.bike.teleport(first.s); this.update(0.016, true); this.cam.snap(); }
    this.bike.stopAt = first.s; this.arrive(first); this.cam.update(0.016, this.time || 0); this.cam.snap();
  }

  /** Next stop after where we are now (or after the stop we are parked at). */
  nextDest() {
    const s = this.arrived ? this.arrived.s : this.bike.s;
    return this.destinations.find(d => d.s > s + 8) || null;
  }
  /** The stop the journey is heading to right now (the guided ride's target while it brakes in, otherwise the next one ahead). */
  upcoming() {
    const b = this.bike;
    if (!this.arrived && b.mode === "guided" && b.stopAt != null) { const d = this.destinations.find(x => x.s === b.stopAt); if (d && d.s >= b.s - 2) return d; }
    return this.nextDest();
  }
  /** Skip the ride: jump straight to the next stop and show its info. */
  async skipNext() {
    // pressed again while still on the way: chain to the stop after the one we're already heading to
    const D = this.destinations, pending = this._queued ? D.find(x => x.id === this._queued.id) : this._traveling ? this._travelTarget : null;
    const nx = pending ? D[D.indexOf(pending) + 1] : this.upcoming();
    if (!nx) return;
    track("skip", nx.id);
    this.portfolio.close(); if (this.bike.mode !== "guided") this.setMode("guided");
    await this.travel(nx.id);
  }

  /** Everything the route navigator shows: next stop, distance, ETA, chapter progress, auto-continue countdown. */
  routeState() {
    const D = this.destinations, n = D.length, b = this.bike, s = b.s;
    const nx = this.upcoming(), ni = nx ? D.indexOf(nx) : n;
    const prev = D[Math.max(0, ni - 1)];
    const seg = !nx ? 1 : ni === 0 ? 0 : clamp((s - prev.s) / Math.max(1, nx.s - prev.s), 0, 1);
    const line = !nx ? 1 : clamp((ni - 1 + seg) / (n - 1), 0, 1); // chapters are evenly spaced on the timeline
    const dist = nx ? Math.max(0, nx.s - s) : 0, guided = b.mode === "guided", speed = Math.abs(b.v);
    const eta = !nx ? null : guided ? dist / Math.max(8, this.arrived ? b.cruise : Math.max(speed, b.cruise * 0.85)) : speed > 2 ? dist / speed : null;
    const state = !nx ? "done" : this.arrived ? "here" : dist < 90 ? "arriving" : "riding";
    const auto = state === "here" && guided && !this.arrived.engaged && this.arrived.id !== "summit";
    return { stops: D, next: nx, ni, seg, line, dist, eta, state, here: this.arrived, auto, leaving: auto ? Math.max(0, Math.ceil(this.dwell)) : null,
      autoP: auto ? clamp(1 - this.dwell / this.dwellTime, 0, 1) : 0, paused: auto && this.hold, mode: b.mode };
  }

  setMode(m) {
    this.bike.setMode(m);
    document.body.dataset.mode = m;
    if (m === "guided") { this.cam.autoDirect(true); this.nextStop(); }
    else { this.cam.setCinematic(null); this.cam.autoDirect(false); this.portfolio.hideTitle(); this.arrived = null; }
    this.ui.mode(m);
  }

  /** A camera picked from the menu, the settings or the C key. At a stop it takes over from the stop's shots until the next stop. */
  chooseCamera(id) {
    const c = this.cam.choose(id);
    if (this.cam.cinematic && c !== "auto") {
      this.cam.setCinematic(null); this.shotDismissed = true; this.phase = "free";
      document.querySelector("[data-titlecard]")?.classList.remove("is-board");
    }
    return c;
  }

  nextStop() {
    const s = this.bike.s;
    const next = this.destinations.find(d => d.s > s + 8);
    this.bike.stopAt = next ? next.s : null;
    this.arrived = null;
  }

  arrive(d) {
    d.engaged = false; this.arrived = d; this.dwell = this.dwellTime; this.phase = "board"; this.shotDismissed = false;
    if (this._trackedStop !== d.id) { this._trackedStop = d.id; track("stop", d.id); }
    this.map.discover(d.id); this.portfolio.setActiveNav(d.id);
    this.showBoard(d);
    this.portfolio.showTitle(d, { last: d.id === "summit" });
    this.audio.tick();
  }

  /** Shot 1: frame the destination's information board. */
  showBoard(d) {
    const b = this.env.boards?.find(x => x.dest === d.id);
    if (!b) return this.showLandmark(d);
    const aspect = innerWidth / innerHeight, wide = aspect > 1.15;
    // fit the board (13 m holo … 2.6 m banner) to the screen on any device; on wide screens it sits right of the title card
    const W = b.width || 13, H = b.height || 7.3, halfV = Math.tan((45 * Math.PI) / 360), halfH = halfV * aspect;
    const shift = wide ? -Math.min(4.6, W * 0.35) : 0;
    const needW = (W / 2 + Math.abs(shift) + (wide ? 1.6 : 1.4)) / halfH, needH = (H / 2 + 2.5) / halfV;
    const radius = Math.min(70, Math.max(9, needW, needH));
    const lift = Math.min(1, W / 9);
    // on tall phone screens aim below the board so it sits in the upper half, clear of the title card and controls
    this.cam.setCinematic({ kind: "front", radius, height: (wide ? -1.0 : 1.5) * lift, speed: 0.04, shift, lookY: aspect < 0.6 ? -0.155 * radius : aspect < 0.8 ? -0.12 * radius : 0.3 }, b.center, b.normal);
    document.querySelector("[data-titlecard]")?.classList.add("is-board");
  }
  /** Shot 2: the landmark itself. */
  showLandmark(d) {
    this.phase = "landmark";
    document.querySelector("[data-titlecard]")?.classList.remove("is-board");
    this.cam.setCinematic(d.shot, this.landmarkCenter(d), d.id === "ascent" ? this.env.monoliths?.[Math.floor(this.env.monoliths.length / 2)]?.normal : null);
    if (d.id === "summit" && !this.yetiSeen && SITE.world.yeti !== false) {
      this.yetiSeen = true;
      setTimeout(() => { if (this.env.animals?.yetiMoment(this.sm.camera.position)) this.ui.toast("Was that… a yeti? 👣  Legends walk these heights."); }, 2500);
    }
  }

  landmarkCenter(d) {
    const e = this.env;
    if (d.id === "roots") { const v = this.terrain.village; return new THREE.Vector3(v.x, this.terrain.height(v.x, v.y) + 4, v.y); }
    if (d.id === "ascent" && e.monoliths?.length) return e.monoliths[Math.floor(e.monoliths.length / 2)].pos.clone();
    if (d.id === "crossing" && e.bridgeMid) return e.bridgeMid.clone();
    if (d.id === "workshop" && e.workshop) return e.workshop.holo.position.clone().lerp(this.bike.position, 0.3);
    if (d.id === "summit" && e.boudha) return e.boudha.center.clone();
    if (d.id === "ascent") return d.pos.clone();
    return this.bike.position.clone();
  }

  /** "Continue ride": back on the road towards the next stop, from any stop and either ride mode. */
  resumeRide() {
    if (this.state !== "running") return null;
    this.portfolio.close();
    if (!this.destinations.some(d => d.s > this.bike.s + 8)) { this.freeRide(); return false; } // past the last stop
    if (this.bike.mode !== "guided") this.setMode("guided");
    this.depart();
    return true;
  }

  /** End of the road: nowhere left to ride to, so hand the controls and the camera back to the rider. */
  freeRide() {
    if (this.bike.mode !== "manual") this.setMode("manual");
    else { this.cam.setCinematic(null); this.portfolio.hideTitle(); this.arrived = null; }
    this.cam.blend = 0;
  }

  depart() {
    this.portfolio.hideTitle(); this.cam.setCinematic(null); this.cam.blend = 0;
    // at the summit there is no next stop — leaving the shot used to re-trigger the arrival at once (stuck on the board)
    if (this.arrived?.id === "summit") { this.freeRide(); return; }
    this.nextStop();
  }

  explore() {
    if (this.state !== "running") return;
    const d = this.arrived || this.nearDest;
    if (d) this.portfolio.open(d.id);
  }

  async travel(id, { open = false } = {}) {
    const d = this.destinations.find(x => x.id === id); if (!d) return;
    if (this._traveling) { this._queued = { id, open }; return this._traveling; } // latest request wins once this jump lands
    this._traveling = this._travel(d, open).finally(() => { this._traveling = null; });
    await this._traveling;
    if (this._queued) { const q = this._queued; this._queued = null; return this.travel(q.id, { open: q.open }); }
  }
  async _travel(d, open) {
    this._travelTarget = d;
    if (this.state === "intro") this.ui.hideIntro(), this.start();
    // arriving at a stop (board shot, title card, Continue ride) belongs to the guided ride: leave free ride first,
    // otherwise "Continue ride" had nothing to resume and the camera stayed on the board
    if (this.bike.mode !== "guided") this.setMode("guided");
    await this.ui.veil(true, d);
    this.bike.teleport(Math.max(14, d.s));
    this.bike.stopAt = d.s; this.weather.current = { ...this.weather.target };
    { const i3 = Math.floor(d.s) * 3; this.terrain.forceAround(this.road.pos[i3], this.road.pos[i3 + 2]); }
    this.update(0.016, true); this.cam.snap();
    this.arrive(d);
    this.cam.update(0.016, this.time); this.cam.snap(); // cut straight to the board shot
    this.cam.blend = 1;
    await this.ui.veil(false);
    if (open) this.portfolio.open(d.id);
  }

  select(obj) {
    const u = obj.userData;
    if (u.kind === "skill") { this.portfolio.showSkill(u.skill); this.audio.tick(); }
    else if (u.kind === "project") { this.portfolio.openProject(u.index); this.audio.tick(); }
    else if (u.kind === "board") { this.portfolio.open(u.dest); this.audio.tick(); track("board", u.title || u.dest); }
    else if (u.kind === "roadboard") { this.audio.tick(); track("board", u.title || "road board"); this.portfolio.showRoadBoard(u.spec, id => this.travel(id, { open: true })); }
    else if (u.kind === "landmark") this.portfolio.showLandmark(u.landmark, id => this.travel(id, { open: true }));
  }

  restart() { this.portfolio.close(); this.travel("origin").then(() => { this.depart(); this.setMode("guided"); }); }

  applyQuality(kind) {
    if (kind === "dpr") { this.sm.resize(); return; }
    this.sm.applyQuality(); this.dayNight.configureShadow();
    this.terrain.setQuality(this.perf.presetName);
    for (const c of this.terrain.chunks) { for (let l = 0; l < 3; l++) if (c.geos[l] && c.mesh?.geometry !== c.geos[l]) { c.geos[l].dispose(); c.geos[l] = null; } c.lod = -1; c.geos = [null, null, null]; }
    this.terrain._lastScan = 0;
  }

  setSeason(name) {
    this.settings.season = name;
    this.terrain.setSeason(name); this.env.vegetation.setSeasonTint(SEASONS[name].foliage);
  }

  /** Tourer on the Terai tarmac, dirt bike in the hills, the desert and the mountains (unless the admin fixes one). */
  bikeStyleAt(z) {
    const st = SITE.world.bikeStyle;
    if (st === "tourer" || st === "dirt") return st;
    return teraiW(z) > 0.5 ? "tourer" : "dirt";
  }

  /* ---------------- frame ---------------- */
  update(dt, silent = false) {
    this.time += dt;
    const t = this.time, bike = this.bike;
    this.perf.tick(dt);
    this.input.update(dt);

    if (this.state === "running") {
      if (bike.mode === "manual") bike.input = this.portfolio.openId ? { throttle: 0, brake: 0, steer: 0, hold: true } : this.input.input();
      bike.boost = this.input.boost;
    } else { bike.input = { throttle: 0, brake: 0, steer: 0, hold: true }; bike.paused = true; }
    if (this.state === "running" && !this.portfolio.openId) bike.paused = false;
    if (this.state === "running" && bike.mode === "manual" && this.cam.cinematic && !this.portfolio.openId) {
      const i = bike.input || {};
      if (i.throttle > 0 || i.brake > 0 || Math.abs(i.steer || 0) > 0.1 || Math.abs(bike.v) > 1.5) { this.cam.setCinematic(null); this.cam.blend = 0; this.portfolio.hideTitle(); this.arrived = null; }
    }
    bike.update(dt, t);
    { // the bike changes at the edge of the Terai, hidden in a cloud of dust
      const style = this.bikeStyleAt(bike.position.z);
      if (style !== bike.style && bike.setStyle(style) && !silent) this.dust?.burst(bike.position);
    }

    const f = bike.s / this.road.n;
    // which destination are we near?
    let near = null;
    for (const d of this.destinations) if (Math.abs(bike.s - d.s) < 55) near = d;
    this.nearDest = near;
    // guided arrivals & departures
    if (this.state === "running" && bike.mode === "guided") {
      if (!this.arrived && bike.stopAt != null && Math.abs(bike.s - bike.stopAt) < 2 && Math.abs(bike.v) < 0.8) this.arrive(this.destinations.find(d => d.s === bike.stopAt));
      if (this.arrived && this.portfolio.openId) this.arrived.engaged = true; // they read the details → wait for "Continue ride"
      if (this.arrived && !this.portfolio.openId) {
        if (!this.hold || this.arrived.engaged) this.dwell -= dt;
        if (this.phase === "board" && !this.shotDismissed && !this.cam.exploring && this.dwell < Math.min(8, this.dwellTime * 0.55)) this.showLandmark(this.arrived);
        if (this.dwell <= 0 && this.arrived.id !== "summit" && !this.arrived.engaged) this.depart();
      }
      if (this.input.boost > 6 && this.arrived && this.arrived.id !== "summit") this.depart();
    }
    // prompts in manual mode
    if (this.state === "running" && bike.mode === "manual" && near && !this.portfolio.openId) {
      if (this._prompted !== near.id) { this._prompted = near.id; this.portfolio.showPrompt(`Open ${near.name}`, this.perf.isTouch ? "TAP" : "E"); this.portfolio.showTitle(near, { last: near.id === "summit" }); this.map.discover(near.id); this.portfolio.setActiveNav(near.id); }
    } else if (this._prompted) { this._prompted = null; this.portfolio.hidePrompt(); if (bike.mode === "manual") this.portfolio.hideTitle(); }
    if (near) this.activeDest = near.id;

    // time & weather
    const hour = this.settings.time === "journey" ? keyframe(JOURNEY_TIME, f) : +this.settings.time;
    const autoWeather = (near || this.destinations.reduce((a, d) => (Math.abs(d.s - bike.s) < Math.abs(a.s - bike.s) ? d : a))).weather;
    if (this.settings.weather === "auto") this.weather.setTarget(autoWeather); else this.weather.setOverride(this.settings.weather);
    const w = this.weather.update(silent ? 10 : dt, t, this.sm.camera.position);
    const light = this.dayNight.update(hour, w, bike.position, t);
    bike.setNight(light.night);
    this.terrain.uniforms.uWet.value = w.wet;
    this.road.asphaltMat.roughness = 0.92 - w.wet * 0.55; this.road.asphaltMat.color.setScalar(1 - w.wet * 0.35);

    if (!silent) this.terrain.update(this.sm.camera.position, 5);
    const colors = { sun: this.dayNight.sun.color, sky: this.dayNight.hemi.color, fog: this.sm.scene.fog.color };
    this.env.update(dt, t, this.sm.camera.position, light, colors, w);
    this.particles.update(dt, t, this.sm.camera.position, { night: light.night, rain: w.rain, snow: this.settings.season === "winter" || bike.position.y > 330 ? 1 : 0 });
    if (this.dust) {
      const z = bike.position.z, dw = desertW(z), hw = himalayaW(z), dirt = (1 - teraiW(z)) * (0.35 + 0.65 * Math.max(dw, hw * 0.6)) * (1 - w.wet * 0.8);
      this.dustCol.setRGB(0.55, 0.47, 0.38).lerp(this.dustCol.clone().setRGB(0.74, 0.6, 0.42), dw).lerp(this.dustCol.clone().setRGB(0.7, 0.7, 0.72), hw);
      this.dust.update(silent ? 0 : dt, bike, dirt, this.dustCol, light);
    }

    if (this.skyTitle) { this.skyTitle.show(this.state === "intro"); this.skyTitle.update(dt, t, light); }
    this.cam.update(dt, t, { intro: this.state === "intro" });

    // HUD (throttled)
    this._hud = (this._hud || 0) + dt;
    if (this._hud > 0.12 && !silent) {
      this._hud = 0;
      const h24 = ((hour % 24) + 24) % 24;
      this.ui.hud({
        speed: Math.round(Math.abs(bike.v) * 3.6), alt: altitudeOf(bike.position.y), time: `${pad2(Math.floor(h24))}:${pad2(Math.floor((h24 % 1) * 60))}`,
        progress: f, weather: this.settings.weather === "auto" ? autoWeather : this.settings.weather, dest: near, fps: this.perf.fps,
      });
      if (this.state === "running") this.ui.route?.(this.routeState());
      this.map.update(bike, near?.id);
    }
    // audio
    const dRiver = Math.abs(bike.position.z - this.terrain.riverZ(bike.position.x));
    this.audio.update({
      speed: bike.v, throttle: bike.mode === "manual" ? bike.input.throttle : clamp(bike.v / 20, 0, 1) * 0.5, altitude: smoothstep(150, 380, bike.position.y),
      river: 1 - smoothstep(40, 300, dRiver), forest: f > 0.05 && f < 0.75 ? 1 : 0.3, village: near?.id === "roots" ? 1 : 0, night: light.night,
    });
  }

  render() { this.sm.render(this.time); }
}
