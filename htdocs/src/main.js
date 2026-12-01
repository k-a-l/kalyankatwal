import { World } from "./World.js";
import { PerformanceManager } from "./PerformanceManager.js";
import { cameraLabel } from "./CameraController.js";

const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const icons = () => window.lucide?.createIcons({ attrs: { "stroke-width": 1.6 } });
const show = (el, on) => { if (!el) return; if (on) { el.hidden = false; requestAnimationFrame(() => el.classList.add("is-open")); } else { if (el.contains(document.activeElement)) document.activeElement.blur(); el.classList.remove("is-open"); setTimeout(() => (el.hidden = true), 380); } };

/* ---------------- interface controller ---------------- */
const ui = {
  progress(p, label) {
    $("[data-loader-bar]").style.transform = `scaleX(${p})`;
    $("[data-loader-pct]").textContent = `${Math.round(p * 100)}%`;
    if (label) $("[data-loader-label]").textContent = label;
  },
  hud(h) {
    $("[data-hud-speed]").textContent = h.speed;
    $("[data-hud-alt]").textContent = h.alt.toLocaleString("en-US");
    $("[data-hud-time]").textContent = h.time;
    $("[data-hud-weather]").textContent = { clear: "clear", misty: "mist", cloudy: "cloudy", rain: "light rain", fog: "mountain fog" }[h.weather] || h.weather;
    $("[data-hud-progress]").style.transform = `scaleX(${h.progress})`;
    const fps = $("[data-hud-fps]"); if (!fps.hidden) fps.querySelector("strong").textContent = Math.round(h.fps);
  },
  mode(m) {
    $("[data-mode-label]").textContent = m === "guided" ? "Guided" : "Free ride";
    $("[data-mode-toggle]").setAttribute("aria-pressed", m === "manual");
    ui.toast(m === "guided" ? "Guided journey · scroll to fast-forward" : "Free ride · W A S D / arrows · Space brakes");
  },
  toast(msg) {
    const t = $("[data-toast]"); t.textContent = msg; t.classList.add("is-on");
    clearTimeout(ui._t); ui._t = setTimeout(() => t.classList.remove("is-on"), 2600);
  },
  skipLabel(nx) {
    const b = $("[data-skip]"); if (!b) return;
    b.hidden = !nx; if (nx) { $("[data-skip-name]", b).textContent = nx.name; b.setAttribute("aria-label", `Skip the ride to ${nx.name}`); }
  },
  veil(on) { const v = $("[data-veil]"); v.classList.toggle("is-on", on); return new Promise(r => setTimeout(r, on ? 520 : 60)); },
  hideIntro() { const i = $("[data-intro]"); i.classList.add("is-leaving"); setTimeout(() => (i.hidden = true), 900); document.body.classList.add("is-running"); },
  toggleMap() { const m = $("[data-bigmap-wrap]"); m.hidden ? ui.openMap() : ui.closeMap(); },
  openMap() { ui.closeAll(); show($("[data-bigmap-wrap]"), true); setTimeout(() => $("[data-bigmap-wrap] [data-go]")?.focus(), 60); },
  closeMap() { show($("[data-bigmap-wrap]"), false); },
  closeAll() { for (const s of ["[data-bigmap-wrap]", "[data-settings-sheet]", "[data-menu-sheet]"]) if (!$(s).hidden) show($(s), false); },
  action(a) {
    if (a === "start") { world.portfolio.close(); if (world.state === "intro") begin(); else { world.setMode("guided"); world.depart(); } }
    if (a === "map") { world.portfolio.close(); ui.openMap(); }
    if (a === "restart") world.restart();
    if (a === "ride") { world.portfolio.close(); if (world.bike.mode === "guided" && world.arrived) world.depart(); ui.toast(world.bike.mode === "guided" ? "Back on the road" : "Free ride · use the controls"); }
    if (a.startsWith("next:")) world.travel(a.slice(5), { open: true });
  },
};

/* ---------------- boot ---------------- */
const perf = new PerformanceManager();
document.body.classList.toggle("is-touch", perf.isTouch);
document.body.classList.toggle("reduced-motion", perf.reduced);
const world = new World($("canvas.world"), perf, ui);
window.__world = world; // handy for debugging in the console

function begin() {
  ui.hideIntro(); world.start();
}

let last = performance.now(), running = true;
function frame(now) {
  if (!running) return;
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  world.update(dt); world.render();
  requestAnimationFrame(frame);
}
document.addEventListener("visibilitychange", () => {
  if (document.hidden) { running = false; world.audio?.ctx?.suspend(); }
  else if (!running) { running = true; last = performance.now(); if (world.audio?.enabled) world.audio.ctx.resume(); requestAnimationFrame(frame); }
});

async function init() {
  icons();
  try { await world.load(); }
  catch (err) {
    console.error(err);
    $("[data-loader-label]").textContent = "3D couldn't start on this device — opening the classic site…";
    setTimeout(() => location.replace("classic/"), 1800);
    return;
  }
  requestAnimationFrame(frame);
  $("[data-loader]").classList.add("is-done");
  setTimeout(() => $("[data-loader]").remove(), 1200);
  const intro = $("[data-intro]"); intro.hidden = false; requestAnimationFrame(() => intro.classList.add("is-on"));
  $("[data-quality-current]").textContent = `${perf.mode} (${perf.presetName})`;
  $("[data-set=quality]").value = perf.mode;
  bindUI(); icons();
  // deep links: #panel-roots etc.
  const hash = location.hash.replace("#panel-", "");
  if (world.destinations.some(d => d.id === hash)) world.travel(hash, { open: true });
}

function bindUI() {
  $("[data-start]").addEventListener("click", begin);
  $("[data-explore-map]").addEventListener("click", () => ui.openMap());
  const soundBtns = [$("[data-sound]"), $("[data-sound-intro]")];
  const setSound = on => {
    on ? world.audio.enable() : world.audio.disable();
    soundBtns.forEach(b => b.setAttribute("aria-pressed", on));
    $("[data-sound]").innerHTML = `<i data-lucide="${on ? "volume-2" : "volume-x"}" aria-hidden="true"></i>`;
    $("[data-sound-intro]").innerHTML = `<i data-lucide="${on ? "volume-2" : "volume-x"}" aria-hidden="true"></i>${on ? "Sound on" : "Sound off"}`;
    icons(); ui.toast(on ? "Sound on" : "Sound off");
  };
  $("[data-sound-intro]").innerHTML = `<i data-lucide="volume-x" aria-hidden="true"></i>Enable sound`;
  soundBtns.forEach(b => b.addEventListener("click", () => setSound(!world.audio.enabled)));
  $("[data-mode-toggle]").addEventListener("click", () => { if (world.state === "intro") begin(); world.setMode(world.bike.mode === "guided" ? "manual" : "guided"); });
  $("[data-camera]").addEventListener("click", () => ui.toast(`Camera · ${cameraLabel(world.cam.cycle())}`));
  $("[data-map]").addEventListener("click", ui.toggleMap);
  $("[data-minimap]").addEventListener("click", ui.openMap);
  $("[data-minimap]").addEventListener("keydown", e => (e.key === "Enter" || e.key === " ") && ui.openMap());
  $("[data-close-map]").addEventListener("click", ui.closeMap);
  $("[data-settings]").addEventListener("click", () => { const s = $("[data-settings-sheet]"); const open = s.hidden; ui.closeAll(); if (open) { show(s, true); setTimeout(() => s.querySelector("select").focus(), 60); } });
  $("[data-close-settings]").addEventListener("click", () => show($("[data-settings-sheet]"), false));
  $("[data-menu]").addEventListener("click", () => { const s = $("[data-menu-sheet]"); const open = s.hidden; ui.closeAll(); if (open) show(s, true); $("[data-menu]").setAttribute("aria-expanded", open); });
  $("[data-home]").addEventListener("click", e => { e.preventDefault(); world.travel("origin", { open: true }); });
  $$("[data-go]").forEach(b => b.addEventListener("click", () => { ui.closeAll(); world.travel(b.dataset.go, { open: true }); }));
  $$("[data-nav-dest]").forEach(a => a.addEventListener("click", e => { e.preventDefault(); world.travel(a.dataset.navDest, { open: true }); }));
  // title card
  $("[data-tc-explore]").addEventListener("click", () => world.explore());
  $("[data-tc-continue]").addEventListener("click", () => { world.portfolio.close(); if (world.bike.mode !== "guided") world.setMode("guided"); world.depart(); });
  $("[data-tc-restart]").addEventListener("click", () => world.restart());
  $("[data-skip]")?.addEventListener("click", e => { e.currentTarget.blur(); world.skipNext(); });
  $("[data-prompt]").addEventListener("click", () => world.explore());
  // tilt-to-steer (gyroscope) on phones
  const tiltBtn = $("[data-tilt]");
  tiltBtn?.addEventListener("click", async () => {
    if (world.input.tilt.enabled) { world.input.disableTilt(); tiltBtn.setAttribute("aria-pressed", "false"); document.body.classList.remove("tilt-on"); ui.toast("Tilt steering off"); return; }
    const ok = await world.input.enableTilt();
    if (!ok) { ui.toast("Tilt isn't available — use the arrows"); return; }
    tiltBtn.setAttribute("aria-pressed", "true"); document.body.classList.add("tilt-on");
    if (world.bike.mode !== "manual") world.setMode("manual");
    ui.toast("Tilt your phone to steer · hold Gas to ride");
  });
  // settings
  $("[data-set=quality]").addEventListener("change", e => { perf.set(e.target.value); $("[data-quality-current]").textContent = `${perf.mode} (${perf.presetName})`; ui.toast(`Graphics · ${perf.presetName}`); });
  $("[data-set=time]").addEventListener("change", e => (world.settings.time = e.target.value));
  $("[data-set=weather]").addEventListener("change", e => { world.settings.weather = e.target.value; world.weather.setOverride(e.target.value); });
  $("[data-set=season]").addEventListener("change", e => world.setSeason(e.target.value));
  $("[data-set=camera]").addEventListener("change", e => { world.cam.setMode(e.target.value); ui.toast(`Camera · ${cameraLabel(e.target.value)}`); });
  $("[data-set=volume]").addEventListener("input", e => world.audio.setVolume(+e.target.value));
  $("[data-set=fps]").addEventListener("change", e => ($("[data-hud-fps]").hidden = !e.target.checked));
  // close sheets with Escape / outside click
  document.addEventListener("keydown", e => { if (e.key === "Escape") ui.closeAll();
    if ((e.key === "n" || e.key === "N") && world.state === "running" && !world.portfolio.openId && !/INPUT|SELECT|TEXTAREA/.test(document.activeElement?.tagName)) world.skipNext(); });
  for (const s of ["[data-bigmap-wrap]"]) $(s).addEventListener("click", e => { if (e.target === $(s)) ui.closeMap(); });
}

init();
