import { World } from "./World.js";
import { PerformanceManager } from "./PerformanceManager.js";
import { cameraLabel, CAMERA_CHOICES } from "./CameraController.js";
import { SITE, loadContent, mountAnnouncement, track, trackLinks } from "./content.js";
import { mountMessageBox } from "./messagebox.js";
import { mountAssistant, assistantOn } from "./assistant.js";
import { PROFILE, DESTINATIONS } from "./config.js";

const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const icons = () => window.lucide?.createIcons({ attrs: { "stroke-width": 1.6 } });
const wait = ms => new Promise(r => setTimeout(r, ms));
const fmtDist = m => (m >= 995 ? `${(m / 1000).toFixed(m >= 9950 ? 0 : 1)} km` : `${Math.max(10, Math.round(m / 10) * 10)} m`);
const fmtTime = sec => { sec = Math.max(1, Math.round(sec)); return sec >= 600 ? `${Math.round(sec / 60)} min` : `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, "0")}`; };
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
    const fps = $("[data-hud-fps]"); if (!fps.hidden) fps.querySelector("strong").textContent = Math.round(h.fps);
    // body.is-riding while the bike moves: the assistant's floating button steps aside and is back at every stop
    const moving = h.speed > 8 ? true : h.speed < 3 ? false : ui._moving;
    if (moving !== ui._moving) { ui._moving = moving; document.body.classList.toggle("is-riding", moving); }
  },
  mode(m) {
    $("[data-mode-label]").textContent = m === "guided" ? "Guided" : "Free ride";
    $("[data-mode-toggle]").setAttribute("aria-pressed", m === "manual");
    ui.toast(m === "guided" ? (perf.isTouch ? "Guided ride · tap Next to jump to the next stop" : "Guided ride · N jumps to the next stop") : (perf.isTouch ? "Free ride · hold Gas, steer with the arrows" : "Free ride · W A S D / arrows · Space brakes"));
  },
  toast(msg) {
    const t = $("[data-toast]"); t.textContent = msg; t.classList.add("is-on");
    clearTimeout(ui._t); ui._t = setTimeout(() => t.classList.remove("is-on"), 2600);
  },
  /* ---- route navigator (next stop · distance · ETA · chapter timeline) ---- */
  route(st) {
    const r = $("[data-route]"); if (!r) return;
    const c = ui._rc || (ui._rc = {});
    if (!ui._routeBuilt) ui.buildRoute(st.stops);
    const set = (key, el, val) => { if (c[key] !== val) { c[key] = val; el.textContent = val; } };
    const nx = st.next, total = String(st.stops.length).padStart(2, "0");
    // state + copy
    if (c.state !== st.state) { r.dataset.state = st.state; c.state = st.state; }
    const leaving = st.leaving != null && !st.paused;
    const stateText = st.state === "done" ? "Journey complete" : st.state === "arriving" ? "Arriving" : leaving ? `Leaving in ${st.leaving}s` : "Next stop";
    set("stateText", $("[data-route-state]", r), stateText);
    set("dist", $("[data-route-dist]", r), nx ? fmtDist(st.dist) : `${total} / ${total}`);
    set("eta", $("[data-route-eta]", r), nx && st.eta != null && st.state !== "arriving" ? `~${fmtTime(st.eta)}` : "");
    const shown = nx || st.stops[st.stops.length - 1];
    set("index", $("[data-route-index]", r), shown.index);
    set("name", $("[data-route-name]", r), nx ? nx.name : "You made it");
    set("section", $("[data-route-section]", r), nx ? nx.section : "Thanks for riding");
    set("goLabel", $("[data-route-go-label]", r), nx ? "Next" : "Ride again");
    if (c.goId !== (nx?.id || "")) { c.goId = nx?.id || ""; r.classList.remove("is-fresh"); void r.offsetWidth; r.classList.add("is-fresh"); $("[data-skip]", r).setAttribute("aria-label", nx ? `Go to the next stop: ${nx.index} ${nx.name}` : "Ride the journey again"); $("[data-route-live]", r).textContent = nx ? `Next stop: ${nx.index}, ${nx.name}, ${nx.section}` : "Journey complete"; }
    // progress: ring = this leg, timeline = whole journey
    const seg = Math.round(st.seg * 400) / 400, line = Math.round(st.line * 1000) / 1000;
    if (c.seg !== seg) { c.seg = seg; $("[data-route-arc]", r).style.strokeDashoffset = (100 - seg * 100).toFixed(2); }
    if (c.line !== line) { c.line = line; r.style.setProperty("--line", line); }
    const key = `${st.ni}|${st.here?.id || ""}`;
    if (c.nodes !== key) {
      c.nodes = key;
      $$("[data-route-stop]", r).forEach((b, i) => {
        b.classList.toggle("is-done", i < st.ni && st.stops[i] !== st.here);
        b.classList.toggle("is-next", i === st.ni && st.state !== "done");
        b.classList.toggle("is-here", st.stops[i] === st.here);
      });
    }
    // auto-continue countdown on the title card's "Continue ride"
    const auto = st.auto ? Math.round(st.autoP * 100) / 100 : 0;
    if (c.auto !== auto) { c.auto = auto; $("[data-tc-continue]")?.style.setProperty("--auto", auto); }
  },
  buildRoute(stops) {
    ui._routeBuilt = true;
    const ol = $("[data-route-stops]"), n = stops.length;
    ol.innerHTML = stops.map((d, i) => `<li style="--x:${i / (n - 1)}"><button type="button" class="route__stop" data-route-stop="${d.id}" aria-label="Go to ${d.index} ${d.name} — ${d.section}"><i></i><span>${d.index} · ${d.section}</span></button></li>`).join("");
    $$("[data-route-stop]", ol).forEach(b => b.addEventListener("click", e => {
      e.currentTarget.blur();
      const id = b.dataset.routeStop;
      if (world.arrived?.id === id) { world.portfolio.open(id); return; } // the stop you're at → its full details
      world.portfolio.close(); if (world.bike.mode !== "guided") world.setMode("guided");
      world.travel(id);
    }));
  },
  /* ---- chapter transition between stops ---- */
  veil(on, d) {
    const v = $("[data-veil]");
    if (on) {
      v.classList.toggle("has-card", !!d);
      if (d) {
        $("[data-veil-index]", v).textContent = `${d.index} / ${String(world.destinations.length).padStart(2, "0")}`;
        $("[data-veil-section]", v).textContent = d.section || "";
        $("[data-veil-name]", v).textContent = d.name;
        $("[data-veil-kicker]", v).textContent = d.kicker || "";
      }
      v.classList.remove("is-on"); void v.offsetWidth; v.classList.add("is-on");
      if (d) world.audio?.whoosh?.();
      ui._veilAt = performance.now();
      return wait(perf.reduced ? 200 : 560);
    }
    // hold the chapter card long enough to be read, then reveal the new place
    const held = performance.now() - (ui._veilAt || 0), min = perf.reduced ? 250 : $("[data-veil]").classList.contains("has-card") ? 1150 : 600;
    return wait(Math.max(40, min - held)).then(() => { v.classList.remove("is-on"); return wait(80); });
  },
  hideIntro() { const i = $("[data-intro]"); i.classList.add("is-leaving"); setTimeout(() => (i.hidden = true), 900); document.body.classList.add("is-running"); },
  toggleMap() { const m = $("[data-bigmap-wrap]"); m.hidden ? ui.openMap() : ui.closeMap(); },
  openMap() { ui.closeAll(); show($("[data-bigmap-wrap]"), true); setTimeout(() => $("[data-bigmap-wrap] [data-go]")?.focus(), 60); },
  closeMap() { show($("[data-bigmap-wrap]"), false); },
  closeAll() { ui.closeCameraMenu?.(); for (const s of ["[data-bigmap-wrap]", "[data-settings-sheet]", "[data-menu-sheet]"]) if (!$(s).hidden) show($(s), false); },
  action(a) {
    if (a === "start") { world.portfolio.close(); if (world.state === "intro") begin(); else world.resumeRide(); }
    if (a === "map") { world.portfolio.close(); ui.openMap(); }
    if (a === "restart") world.restart();
    if (a === "ride") { const more = world.resumeRide(); if (more != null) ui.toast(more ? "Back on the road" : "End of the road · free ride, or ride it again"); }
    if (a.startsWith("next:")) world.travel(a.slice(5), { open: true });
    if (a === "message") { if (msgBox) msgBox.open(); else location.href = `mailto:${PROFILE.email}`; }
  },
};

/* ---------------- route navigator: dock to a side, drag anywhere (desktop) ---------------- */
function initRouteDock() {
  const r = $("[data-route]"); if (!r) return;
  const mq = matchMedia("(hover: hover) and (pointer: fine) and (min-width: 721px)");
  const KEY = "kk-route-dock", clampN = (v, a, b) => Math.min(Math.max(v, a), b);
  let dock = { side: "left", y: null };
  try { dock = { ...dock, ...JSON.parse(localStorage.getItem(KEY) || "{}") }; } catch {}
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(dock)); } catch {} };
  const gap = () => parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--pad")) || 20;
  const place = animate => {
    if (!mq.matches) { r.style.left = r.style.top = ""; r.classList.remove("is-docking"); delete r.dataset.side; return; }
    const w = r.offsetWidth || 440, h = r.offsetHeight || 104, p = gap();
    const y = dock.y == null ? null : clampN(dock.y, 76, innerHeight - h - p);
    r.classList.toggle("is-docking", !!animate);
    r.style.left = `${dock.side === "right" ? innerWidth - w - p : p}px`;
    r.style.top = y == null ? "" : `${y}px`;
    r.dataset.side = dock.side;
  };
  r.addEventListener("pointerdown", e => {
    if (!mq.matches || e.button !== 0 || e.target.closest("button, a")) return;
    const b = r.getBoundingClientRect(), ox = e.clientX - b.left, oy = e.clientY - b.top, sx = e.clientX, sy = e.clientY;
    let moved = false;
    r.setPointerCapture(e.pointerId);
    const move = ev => {
      if (!moved && Math.hypot(ev.clientX - sx, ev.clientY - sy) < 4) return;
      if (!moved) { moved = true; r.classList.remove("is-docking"); r.classList.add("is-dragging"); }
      r.style.left = `${clampN(ev.clientX - ox, 6, innerWidth - b.width - 6)}px`;
      r.style.top = `${clampN(ev.clientY - oy, 6, innerHeight - b.height - 6)}px`;
    };
    const up = () => {
      r.removeEventListener("pointermove", move); r.removeEventListener("pointerup", up); r.removeEventListener("pointercancel", up);
      if (!moved) return;
      r.classList.remove("is-dragging");
      const nb = r.getBoundingClientRect();
      dock = { side: nb.left + nb.width / 2 > innerWidth / 2 ? "right" : "left", y: Math.round(nb.top) };
      save(); requestAnimationFrame(() => place(true));
    };
    r.addEventListener("pointermove", move); r.addEventListener("pointerup", up); r.addEventListener("pointercancel", up);
  });
  // double-click the card (not a button) to put it back in its default spot
  r.addEventListener("dblclick", e => { if (!mq.matches || e.target.closest("button, a")) return; dock = { side: "left", y: null }; save(); place(true); });
  addEventListener("resize", () => place(false));
  mq.addEventListener?.("change", () => place(false));
  place(false);
}

/* ---------------- boot ---------------- */
const perf = new PerformanceManager();
document.body.classList.toggle("is-touch", perf.isTouch);
document.body.classList.toggle("reduced-motion", perf.reduced);
const world = new World($("canvas.world"), perf, ui);
window.__world = world; // handy for debugging in the console

function begin() {
  ui.hideIntro(); world.start();
}

/* One render loop only: switching tabs used to start a second loop (double rendering → stutter),
   and coming back to a tab while the world was still loading ran a frame before it existed. */
let last = performance.now(), running = !document.hidden, ready = false, rafId = 0, lastErr = "";
function frame(now) {
  rafId = 0;
  if (!running) return;
  const dt = Math.min(0.05, Math.max(0, now - last) / 1000); last = now;
  try { world.update(dt); world.render(); }
  catch (err) { const m = String(err?.message || err); if (m !== lastErr) { lastErr = m; console.error(err); } }
  rafId = requestAnimationFrame(frame);
}
function startLoop() { if (!ready || !running || rafId) return; last = performance.now(); rafId = requestAnimationFrame(frame); }
document.addEventListener("visibilitychange", () => {
  if (document.hidden) { running = false; if (rafId) { cancelAnimationFrame(rafId); rafId = 0; } world.audio?.ctx?.suspend(); }
  else { running = true; if (world.audio?.enabled) world.audio.ctx.resume(); startLoop(); }
});

/* Published content → the page's own text (nav, menus, intro). */
function applyContentToDom() {
  const D = Object.fromEntries(DESTINATIONS.map(d => [d.id, d]));
  const set = (el, txt) => { if (el && txt != null) el.textContent = txt; };
  $$("[data-nav-dest]").forEach(a => { const d = D[a.dataset.navDest]; if (!d) return; a.title = `${d.index} — ${d.name}`; a.innerHTML = `<i>${d.index}</i>`; a.append(d.section); });
  $$("[data-menu-sheet] [data-go]").forEach(b => { const d = D[b.dataset.go]; if (!d) return; b.innerHTML = `<i>${d.index}</i>`; b.append(d.name); const sm = document.createElement("small"); sm.textContent = d.section; b.append(sm); });
  $$(".bigmap__list [data-go]").forEach(b => { const d = D[b.dataset.go]; if (!d) return; const sp = document.createElement("span"), sm = document.createElement("small"); sp.append(d.name); sm.textContent = [d.kicker, d.section].filter(Boolean).join(" · "); sp.append(sm); b.innerHTML = `<i>${d.index}</i>`; b.append(sp); });
  const o = DESTINATIONS[0];
  set($("[data-intro-kicker]"), `${o.index} — ${o.name}${o.kicker ? " · " + o.kicker : ""}`);
  const title = (SITE.world.introTitle || PROFILE.name || "").trim();
  if (title) { const w = title.split(/\s+/); const h = $("[data-intro-title]"); h.innerHTML = ""; const a = document.createElement("span"), b = document.createElement("span"); a.textContent = w[0]; b.textContent = w.slice(1).join(" "); h.append(a, " ", b); }
  set($("[data-intro-sub]"), PROFILE.tagline);
  if (SITE.loaded && PROFILE.intro) set($("[data-intro-lede]"), PROFILE.intro);
  // the settings sheet starts from the published world settings
  const pick = (sel, v) => { const el = $(sel); if (el && [...el.options].some(o2 => o2.value === v)) el.value = v; };
  pick("[data-set=time]", world.settings.time); pick("[data-set=weather]", world.settings.weather); pick("[data-set=season]", world.settings.season);
}

let msgBox = null;
async function init() {
  icons();
  await loadContent("", "ride");
  world.applySiteSettings();
  applyContentToDom();
  try { await world.load(); }
  catch (err) {
    console.error(err);
    $("[data-loader-label]").textContent = "3D couldn't start on this device — opening the classic site…";
    setTimeout(() => location.replace("classic/"), 1800);
    return;
  }
  ready = true; running = !document.hidden; startLoop();
  $("[data-loader]").classList.add("is-done");
  setTimeout(() => $("[data-loader]").remove(), 1200);
  const intro = $("[data-intro]"); intro.hidden = false; requestAnimationFrame(() => intro.classList.add("is-on"));
  const skyTitle = () => document.body.classList.toggle("has-sky-title", !!world.skyTitle?.enabled);
  skyTitle(); addEventListener("resize", skyTitle);
  $("[data-quality-current]").textContent = `${perf.mode} (${perf.presetName})`;
  $("[data-set=quality]").value = perf.mode;
  bindUI(); icons(); initRouteDock();
  // one button for the assistant ("Ask Saathi") and the message box ("Message Kalyan"): on computers it floats
  // in a bottom corner (or sits in the top bar — set in the admin); phones and tablets keep it in the top bar,
  // because the riding controls fill the bottom of the screen there
  const ask = assistantOn("ride"), want = SITE.assistant?.ridePosition;
  const pos = ask && !perf.isTouch && want !== "top" ? (want === "bottom-left" ? "bottom-left" : "bottom-right") : "top";
  const topBtn = $("[data-msgbox]");
  msgBox = mountMessageBox({ trigger: pos === "top" ? topBtn : null, placement: pos === "top" ? "top" : "fab", manual: ask });
  if (pos !== "top") topBtn.hidden = true;
  // while it's open, a stop's "Continue ride" countdown waits
  mountAssistant({ trigger: pos === "top" ? topBtn : null, placement: pos, messages: msgBox, go: id => world.travel(id, { open: true }), onToggle: open => (world.hold = open) });
  mountAnnouncement(() => msgBox?.open());
  trackLinks(document); track("view");
  // deep links: #panel-roots etc.
  const hash = location.hash.replace("#panel-", "");
  if (world.destinations.some(d => d.id === hash)) world.travel(hash, { open: true });
}

/* ---------------- camera menu: pick a camera; drag the scene to look around in any of them ---------------- */
function initCameraMenu() {
  const btn = $("[data-camera]"), menu = $("[data-cam-menu]"), list = $("[data-cam-list]"), sel = $("[data-set=camera]");
  if (!btn || !menu || !list) return;
  const esc = t => String(t).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
  list.setAttribute("role", "group");
  const named = c => (/^[A-Z]{3}$/.test(c.short || "") ? `${c.label} (${c.short})` : c.label); // "Third person (TPP)"
  list.innerHTML = CAMERA_CHOICES.map(c => `<button class="cam-menu__item" type="button" role="menuitemradio" aria-checked="false" data-cam-choice="${c.id}"><i data-lucide="${c.icon}" aria-hidden="true"></i><span><b>${esc(named(c))}</b><small>${esc(perf.isTouch ? c.hint.replace("scroll to zoom", "pinch to zoom") : c.hint)}</small></span><i class="cam-menu__check" data-lucide="check" aria-hidden="true"></i></button>`).join("");
  if (perf.isTouch) {
    $("[data-cam-hint]").textContent = "Drag the scene to look around in any camera · pinch to zoom · double-tap to reset";
    menu.querySelector("[data-cam-reset] kbd")?.remove(); menu.querySelector(".cam-menu__title span")?.remove(); // no keyboard shortcuts on touch
  }
  const items = () => $$('[role^="menuitem"]', menu);
  const sync = choice => {
    const c = CAMERA_CHOICES.find(x => x.id === choice) || CAMERA_CHOICES[0];
    $("[data-cam-label]").textContent = c.short || c.label;
    btn.setAttribute("aria-label", `Camera: ${c.label}. Change camera (C)`);
    btn.dataset.choice = c.id;
    $$("[data-cam-choice]", menu).forEach(b => b.setAttribute("aria-checked", String(b.dataset.camChoice === c.id)));
    if (sel) sel.value = c.id;
  };
  const open = (focusItem = false) => {
    ui.closeAll(); menu.hidden = false; btn.setAttribute("aria-expanded", "true"); btn.closest(".topbar")?.classList.add("has-menu");
    requestAnimationFrame(() => menu.classList.add("is-open"));
    if (focusItem) (menu.querySelector('[aria-checked="true"]') || items()[0])?.focus();
  };
  const close = (refocus = false) => {
    if (menu.hidden) return;
    menu.classList.remove("is-open"); menu.hidden = true; btn.setAttribute("aria-expanded", "false"); btn.closest(".topbar")?.classList.remove("has-menu");
    if (refocus) btn.focus();
  };
  ui.closeCameraMenu = close;
  btn.addEventListener("click", () => (menu.hidden ? open(false) : close()));
  btn.addEventListener("keydown", e => {
    if (["Enter", " ", "ArrowDown", "ArrowUp"].includes(e.key)) { e.preventDefault(); e.stopPropagation(); open(true); }
  });
  menu.addEventListener("click", e => {
    const it = e.target.closest("[data-cam-choice], [data-cam-reset]"); if (!it) return;
    if (it.dataset.camChoice) ui.toast(`Camera · ${cameraLabel(world.chooseCamera(it.dataset.camChoice))}`);
    else ui.toast(world.cam.resetView() ? "View reset" : "Already at the camera's own angle");
    close(true);
  });
  // keyboard inside the menu: arrows / Home / End move, Escape or Tab closes; keys never reach the ride while it's open
  menu.addEventListener("keydown", e => {
    const list = items(), i = list.indexOf(document.activeElement);
    if (e.key === "ArrowDown" || e.key === "ArrowUp") { e.preventDefault(); list[(i + (e.key === "ArrowDown" ? 1 : -1) + list.length) % list.length]?.focus(); }
    else if (e.key === "Home" || e.key === "End") { e.preventDefault(); list[e.key === "Home" ? 0 : list.length - 1]?.focus(); }
    else if (e.key === "Escape") { e.preventDefault(); close(true); }
    else if (e.key === "Tab") close();
    else if (e.key === " " || e.key === "Enter") { e.preventDefault(); document.activeElement?.click(); }
    e.stopPropagation();
  });
  document.addEventListener("pointerdown", e => { if (!menu.hidden && !e.target.closest("[data-cam]")) close(); }, true);
  world.cam.onChange = sync;
  sync(world.cam.choice);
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
  initCameraMenu();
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
  $("[data-tc-continue]").addEventListener("click", () => world.resumeRide());
  $("[data-tc-restart]").addEventListener("click", () => world.restart());
  // route navigator: one tap to the next stop (or ride again at the end); the ring opens the journey map
  $("[data-skip]")?.addEventListener("click", e => { e.currentTarget.blur(); navigator.vibrate?.(12); if (world.upcoming()) world.skipNext(); else world.restart(); });
  $("[data-route-map]")?.addEventListener("click", () => ui.openMap());
  // exploring a stop (touching the scene or the title card) cancels the auto-continue — the ride then waits for "Continue ride"
  const engage = () => { if (world.arrived && world.arrived.id !== "summit") world.arrived.engaged = true; };
  $("canvas.world").addEventListener("pointerdown", engage);
  $("[data-titlecard]").addEventListener("pointerdown", e => { if (!e.target.closest("[data-tc-continue]")) engage(); });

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
  $("[data-set=camera]").addEventListener("change", e => ui.toast(`Camera · ${cameraLabel(world.chooseCamera(e.target.value))}`));
  $("[data-set=volume]").addEventListener("input", e => world.audio.setVolume(+e.target.value));
  $("[data-set=fps]").addEventListener("change", e => ($("[data-hud-fps]").hidden = !e.target.checked));
  // close sheets with Escape / outside click
  document.addEventListener("keydown", e => { if (e.key === "Escape") ui.closeAll();
    if ((e.key === "n" || e.key === "N") && world.state === "running" && !world.portfolio.openId && !/INPUT|SELECT|TEXTAREA/.test(document.activeElement?.tagName)) world.skipNext(); });
  for (const s of ["[data-bigmap-wrap]"]) $(s).addEventListener("click", e => { if (e.target === $(s)) ui.closeMap(); });
}

init();
