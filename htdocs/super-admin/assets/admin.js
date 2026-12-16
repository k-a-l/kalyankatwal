/* =========================================================
   KK. Admin — single-page app for /super-admin.
   Schema-driven: the server describes every editable section
   (app/lib/Resources.php) and this file renders forms, lists
   and previews from those descriptions.
   ========================================================= */
import { paintBoard, ensureBoardFonts, BOARD_TYPES, resolveBoardType } from "../../src/world/boardArt.js";
import { ROAD_POINTS, DESTINATIONS as BUILTIN_DESTS } from "../../src/config.js";

const BOOT = JSON.parse(document.getElementById("kk-boot").textContent);
const S = { data: null, unread: 0, dirty: null, cleanup: null, publish: null, route: "" };

/* ---------------- utilities ---------------- */
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const esc = (v = "") => String(v ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const ic = (name, cls = "") => `<i data-lucide="${name}"${cls ? ` class="${cls}"` : ""}></i>`;
const icons = () => { try { window.lucide?.createIcons({ attrs: { "stroke-width": 1.8 } }); } catch { /* icons are decoration */ } };
const debounce = (fn, ms = 200) => { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); }; };
const can = cap => S.data?.user?.caps?.includes(cap);
const parseTime = s => (s ? new Date(String(s).replace(" ", "T") + (/[zZ]|[+-]\d\d:?\d\d$/.test(s) ? "" : "Z")) : null);
function ago(s) {
  const d = parseTime(s); if (!d || isNaN(d)) return "—";
  const sec = (Date.now() - d.getTime()) / 1000;
  if (sec < 45) return "just now";
  if (sec < 3600) return `${Math.round(sec / 60)} min ago`;
  if (sec < 86400) return `${Math.round(sec / 3600)} h ago`;
  if (sec < 86400 * 6) return `${Math.round(sec / 86400)} d ago`;
  return d.toLocaleDateString(undefined, { day: "numeric", month: "short", year: d.getFullYear() === new Date().getFullYear() ? undefined : "numeric" });
}
const fullTime = s => { const d = parseTime(s); return d && !isNaN(d) ? d.toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" }) : ""; };
const bytes = n => (n > 1048576 ? (n / 1048576).toFixed(1) + " MB" : Math.max(1, Math.round(n / 1024)) + " KB");
const initials = n => String(n || "?").trim().split(/\s+/).slice(0, 2).map(w => w[0]?.toUpperCase() || "").join("") || "?";
const siteUrl = p => (!p ? "" : /^(https?:|mailto:|tel:|data:)/i.test(p) ? p : BOOT.site + String(p).replace(/^\/+/, ""));
const fmtNum = n => new Intl.NumberFormat().format(n || 0);
function uaLabel(ua = "") {
  const b = /Edg\//.test(ua) ? "Edge" : /OPR\//.test(ua) ? "Opera" : /Firefox\//.test(ua) ? "Firefox" : /Chrome\//.test(ua) ? "Chrome" : /Safari\//.test(ua) ? "Safari" : "Browser";
  const o = /iPhone|iPad/.test(ua) ? "iOS" : /Android/.test(ua) ? "Android" : /Mac OS X/.test(ua) ? "macOS" : /Windows/.test(ua) ? "Windows" : /Linux/.test(ua) ? "Linux" : "";
  return o ? `${b} on ${o}` : b;
}
const flag = cc => (cc && /^[A-Z]{2}$/.test(cc) ? String.fromCodePoint(...[...cc].map(c => 127397 + c.charCodeAt(0))) : "");

/* ---------------- API ---------------- */
class ApiError extends Error { constructor(msg, status, fields) { super(msg); this.status = status; this.fields = fields || null; } }
async function api(action, data = {}, { form } = {}) {
  let res;
  try {
    if (form) {
      form.append("action", action);
      res = await fetch(BOOT.api, { method: "POST", headers: { "X-CSRF-Token": BOOT.csrf }, body: form, credentials: "same-origin" });
    } else {
      res = await fetch(BOOT.api, { method: "POST", headers: { "Content-Type": "application/json", "X-CSRF-Token": BOOT.csrf }, body: JSON.stringify({ action, ...data }), credentials: "same-origin" });
    }
  } catch { throw new ApiError("Can't reach the server. Check your connection and try again.", 0); }
  let j = null;
  try { j = await res.json(); } catch { throw new ApiError(res.status >= 500 ? "The server had a problem (" + res.status + "). Try again in a moment." : "The server sent an unexpected response.", res.status); }
  if (j.reauth) { sessionEnded(); throw new ApiError(j.error || "Please sign in again.", res.status); }
  if (!j.ok) throw new ApiError(j.error || "Something went wrong.", res.status, j.fields);
  if (j.data && typeof j.data === "object") {
    if ("unread" in j.data && typeof j.data.unread === "number") setUnread(j.data.unread);
    if (j.data.published) setPublished(j.data.published);
  }
  return j.data;
}
function sessionEnded() {
  if ($(".modal[data-reauth]")) return;
  S.dirty = null;
  const m = modal({ title: "You've been signed out", body: `<p>Your session ended (or your password was changed somewhere else). Sign in again to keep working.</p>`, actions: `<a class="btn" href="login.php?m=expired">Sign in again</a>`, closable: false });
  m.el.dataset.reauth = "1";
}

/* ---------------- toasts & modals ---------------- */
function toast(text, kind = "ok", ms = 3800) {
  const t = document.createElement("div");
  t.className = `toast toast--${kind}`;
  t.innerHTML = `${ic(kind === "ok" ? "check-circle-2" : kind === "err" ? "alert-circle" : "info")}<div>${esc(text)}</div>`;
  $("[data-toasts]").appendChild(t); icons();
  setTimeout(() => { t.classList.add("is-leaving"); setTimeout(() => t.remove(), 300); }, kind === "err" ? Math.max(ms, 6000) : ms);
}
const fail = e => toast(e?.message || String(e), "err");

function modal({ title, body = "", actions = "", wide = false, closable = true, onClose } = {}) {
  const el = document.createElement("div");
  el.className = "modal";
  el.innerHTML = `<div class="modal__box${wide ? " modal__box--wide" : ""}" role="dialog" aria-modal="true" aria-label="${esc(title)}">
    <div class="modal__head"><h3>${esc(title)}</h3>${closable ? `<button class="btn btn--quiet btn--icon" data-close aria-label="Close">${ic("x")}</button>` : ""}</div>
    <div class="modal__body">${body}</div>${actions ? `<div class="modal__foot">${actions}</div>` : ""}</div>`;
  document.body.appendChild(el); icons();
  const prev = document.activeElement;
  const close = () => { el.remove(); document.removeEventListener("keydown", onKey); prev?.focus?.(); onClose?.(); };
  const onKey = e => { if (e.key === "Escape" && closable) close(); };
  document.addEventListener("keydown", onKey);
  el.addEventListener("click", e => { if (closable && (e.target === el || e.target.closest("[data-close]"))) close(); });
  setTimeout(() => ($("input, textarea, select, button:not([data-close])", el) || $(".modal__box", el))?.focus(), 30);
  return { el, close, body: $(".modal__body", el) };
}
function confirmBox(title, text, { ok = "Delete", danger = true } = {}) {
  return new Promise(resolve => {
    let done = false;
    const m = modal({ title, body: `<p>${text}</p>`, actions: `<button class="btn btn--ghost" data-close>Cancel</button><button class="btn ${danger ? "btn--danger" : ""}" data-ok>${esc(ok)}</button>`, onClose: () => { if (!done) resolve(false); } });
    $("[data-ok]", m.el).addEventListener("click", () => { done = true; m.close(); resolve(true); });
  });
}
function askPassword(title, text) {
  return new Promise(resolve => {
    let done = false;
    const m = modal({ title, body: `<p class="muted">${text}</p><div class="field field--wide"><label for="pw-confirm">Your password</label><input id="pw-confirm" type="password" autocomplete="current-password"><span class="err" data-err></span></div>`,
      actions: `<button class="btn btn--ghost" data-close>Cancel</button><button class="btn" data-ok>Continue</button>`, onClose: () => { if (!done) resolve(null); } });
    const go = () => { const v = $("#pw-confirm", m.el).value; if (!v) return; done = true; m.close(); resolve(v); };
    $("[data-ok]", m.el).addEventListener("click", go);
    $("#pw-confirm", m.el).addEventListener("keydown", e => { if (e.key === "Enter") go(); });
  });
}
async function busy(btn, fn) {
  if (btn) { btn.disabled = true; btn.classList.add("is-busy"); }
  try { return await fn(); } finally { if (btn) { btn.disabled = false; btn.classList.remove("is-busy"); } }
}
async function copy(text, label = "Copied") {
  try { await navigator.clipboard.writeText(text); toast(label); }
  catch { const t = document.createElement("textarea"); t.value = text; document.body.appendChild(t); t.select(); document.execCommand("copy"); t.remove(); toast(label); }
}
function download(name, text, type = "text/plain") {
  const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([text], { type })); a.download = name; document.body.appendChild(a); a.click();
  setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500);
}

/* ---------------- publish status & unread badge ---------------- */
function setPublished(p) {
  S.publish = p;
  const el = $("[data-live]"); if (!el) return;
  el.classList.remove("is-busy", "is-error");
  if (p?.error) { el.classList.add("is-error"); el.title = p.error; $("span", el).textContent = "Not published"; toast("Saved, but publishing failed: " + p.error, "err"); return; }
  el.title = p?.at ? "Your changes are live — " + fullTime(p.at) : "";
  $("span", el).textContent = p?.at ? `Live · ${ago(p.at)}` : (S.data?.lastPublish ? `Live · ${ago(S.data.lastPublish.created_at)}` : "Not published yet");
}
function setUnread(n) {
  S.unread = n;
  $$("[data-unread]").forEach(b => { b.textContent = n; b.hidden = !n; });
  document.title = (n ? `(${n}) ` : "") + (S.title ? `${S.title} · ` : "") + "KK. Admin";
}

/* ---------------- navigation ---------------- */
function navModel() {
  const R = S.data.resources, G = S.data.settingsGroups, out = [];
  const res = id => ({ href: `#/r/${id}`, label: R[id].label, icon: R[id].icon, key: `r/${id}` });
  const set = id => ({ href: `#/settings/${id}`, label: G[id].label, icon: G[id].icon, key: `settings/${id}`, cap: G[id].cap });
  out.push({ group: "Overview", items: [
    { href: "#/", label: "Dashboard", icon: "layout-dashboard", key: "" },
    { href: "#/inbox", label: "Inbox", icon: "inbox", key: "inbox", cap: "messages", badge: true },
    { href: "#/analytics", label: "Visitors", icon: "bar-chart-3", key: "analytics", cap: "analytics" },
  ] });
  const byGroup = g => Object.keys(R).filter(k => R[k].group === g).map(res);
  out.push({ group: "Portfolio", cap: "content", items: byGroup("Content") });
  out.push({ group: "The ride", items: [...byGroup("Journey").map(i => ({ ...i, cap: "content" })), set("boards"), set("world")] });
  out.push({ group: "Classic site", cap: "content", items: byGroup("Classic site") });
  out.push({ group: "Site", items: [set("appearance"), set("site"), set("chat"), { href: "#/media", label: "Media library", icon: "image", key: "media", cap: "media" }] });
  out.push({ group: "Assistant", items: [{ ...set("assistant"), label: "Name & behaviour" }, ...byGroup("Assistant").map(i => ({ ...i, cap: "content" })),
    { href: "#/assistant", label: "Visitor questions", icon: "message-circle-question", key: "assistant", cap: "analytics" }] });
  out.push({ group: "Admin", items: [set("mail"), set("security"), { href: "#/keys", label: "API keys", icon: "key-round", key: "keys", cap: "keys" }, { href: "#/users", label: "Users", icon: "users", key: "users", cap: "users" }, { href: "#/audit", label: "Activity log", icon: "scroll-text", key: "audit", cap: "audit" }] });
  return out.map(g => ({ ...g, items: g.items.filter(i => can(i.cap || g.cap || "content") || (!i.cap && !g.cap)) })).filter(g => (!g.cap || can(g.cap)) && g.items.length);
}
function renderShell() {
  const u = S.data.user;
  $("[data-app]").innerHTML = `
    <aside class="side" data-side>
      <a class="brand" href="#/"><img src="../assets/brand/logo-mark.svg" alt="" width="34" height="34"><span><strong>KK.</strong><small>Admin</small></span></a>
      <nav class="nav" aria-label="Admin">${navModel().map(g => `<div class="nav__group">${esc(g.group)}</div>` + g.items.map(i => `<a href="${i.href}" data-key="${esc(i.key)}">${ic(i.icon || "circle")}<span>${esc(i.label)}</span>${i.badge ? `<span class="badge" data-unread hidden>0</span>` : ""}</a>`).join("")).join("")}</nav>
      <div class="side__foot">
        <button class="btn btn--quiet" type="button" data-pwa-install style="width:100%;justify-content:flex-start">${ic("download")} Install admin app</button>
        <a class="me" href="#/account"><span class="avatar">${esc(initials(u.name))}</span><span><b>${esc(u.name)}</b><small>${esc(S.data.roles[u.role] || u.role)}</small></span></a>
        <form method="post" action="logout.php"><input type="hidden" name="csrf" value="${esc(BOOT.csrf)}"><button class="btn btn--quiet" type="submit" style="width:100%;justify-content:flex-start">${ic("log-out")} Sign out</button></form>
      </div>
    </aside>
    <div class="main">
      <header class="top">
        <button class="btn btn--quiet btn--icon burger" data-burger aria-label="Menu">${ic("menu")}</button>
        <h1 data-title>Dashboard</h1>
        <div class="top__right">
          <span class="live" data-live><i></i><span>…</span></span>
          ${can("publish") ? `<button class="btn btn--ghost btn--sm" data-publish title="Rebuild the public content now">${ic("upload-cloud")}<span>Publish</span></button>` : ""}
          <button class="btn btn--ghost btn--sm" type="button" data-pwa-install title="Install KK Admin as an app">${ic("download")}<span>Install app</span></button>
          <a class="btn btn--ghost btn--sm" href="${esc(BOOT.site)}" target="_blank" rel="noopener">${ic("external-link")}<span>View site</span></a>
        </div>
      </header>
      <main id="view" tabindex="-1"></main>
    </div>`;
  icons();
  setUnread(S.data.unread || 0);
  setPublished(null);
  $("[data-burger]").addEventListener("click", () => $("[data-app]").classList.toggle("is-nav-open"));
  $("[data-app]").addEventListener("click", e => { if (e.target === $("[data-app]") || e.target.closest(".nav a, .me")) $("[data-app]").classList.remove("is-nav-open"); });
  $("[data-publish]")?.addEventListener("click", e => busy(e.currentTarget, async () => {
    $("[data-live]").classList.add("is-busy");
    try { await api("publish"); toast("Published — the site shows your latest content."); } catch (err) { $("[data-live]").classList.remove("is-busy"); fail(err); }
  }));
}
function setTitle(main, crumb = "") {
  $("[data-title]").innerHTML = crumb ? `<span class="crumb">${esc(crumb)} /</span> ${esc(main)}` : esc(main);
  S.title = main;
  document.title = (S.unread ? `(${S.unread}) ` : "") + `${main} · KK. Admin`;
}
function markNav(key) {
  $$(".nav a").forEach(a => {
    const k = a.dataset.key;
    a.classList.toggle("is-active", key === k || (k && key.startsWith(k + "/")));
  });
}

/* ---------------- router ---------------- */
const ROUTES = [
  [/^$/, () => viewDashboard()],
  [/^inbox(?:\/(\d+))?$/, m => viewInbox(m[1] ? +m[1] : null)],
  [/^analytics$/, () => viewAnalytics()],
  [/^assistant$/, () => viewQuestions()],
  [/^r\/([a-z_]+)$/, m => viewList(m[1])],
  [/^r\/([a-z_]+)\/(new|[\w-]+)$/, m => viewForm(m[1], m[2] === "new" ? null : m[2])],
  [/^settings\/([a-z]+)$/, m => viewSettings(m[1])],
  [/^media$/, () => viewMedia()],
  [/^keys$/, () => viewKeys()],
  [/^users$/, () => viewUsers()],
  [/^audit$/, () => viewAudit()],
  [/^account$/, () => viewAccount()],
];
let skipNextHash = false;
async function route() {
  if (skipNextHash) { skipNextHash = false; return; }
  const path = location.hash.replace(/^#\/?/, "").replace(/\/$/, "");
  if (S.dirty && path !== S.route) {
    if (!window.confirm("You have unsaved changes. Leave without saving?")) { skipNextHash = true; location.hash = "#/" + S.route; return; }
    S.dirty = null;
  }
  S.route = path;
  S.cleanup?.(); S.cleanup = null;
  const view = $("#view");
  view.innerHTML = `<div class="page"><div class="skeleton" style="width:40%;height:26px;margin-bottom:18px"></div><div class="skeleton" style="width:70%"></div></div>`;
  markNav(path.split("/").slice(0, 2).join("/").replace(/^r\/([a-z_]+).*/, "r/$1").replace(/^inbox.*/, "inbox"));
  const hit = ROUTES.find(([re]) => re.test(path));
  try {
    if (!hit) { view.innerHTML = `<div class="page"><div class="empty">${ic("compass")}<p>That page doesn't exist.</p><a class="btn btn--ghost" href="#/">Go to the dashboard</a></div></div>`; icons(); return; }
    await hit[1](path.match(hit[0]));
  } catch (e) {
    if (e.status === 403) view.innerHTML = `<div class="page"><div class="empty">${ic("lock")}<p>${esc(e.message)}</p></div></div>`;
    else view.innerHTML = `<div class="page"><div class="alert alert--err">${ic("alert-triangle")}<div>${esc(e.message || e)}</div><button class="btn btn--ghost btn--sm" data-retry>Try again</button></div></div>`;
    $("[data-retry]", view)?.addEventListener("click", route);
    icons();
  }
  view.focus({ preventScroll: true });
  window.scrollTo(0, 0);
}
window.addEventListener("hashchange", route);
window.addEventListener("beforeunload", e => { if (S.dirty) { e.preventDefault(); e.returnValue = ""; } });

/* ---------------- field renderers ---------------- */
const WIDE = new Set(["textarea", "list", "tags", "lines", "image", "file", "boardtype"]);
function fmtRange(f, v) {
  if (v === null || v === undefined || v === "") return "—";
  const n = +v;
  if (f.unit === "%") return (n * 100).toFixed(1) + "%";
  if (f.unit === "h") { const h = ((n % 24) + 24) % 24; return `${String(Math.floor(h)).padStart(2, "0")}:${String(Math.round((h % 1) * 60) % 60).padStart(2, "0")}${n >= 24 ? " +1d" : ""}`; }
  if (f.unit === "×") return n.toFixed(2) + "×";
  return `${+n.toFixed(2)}${f.unit ? " " + f.unit : ""}`;
}
function optionsFor(f) {
  if (f.source) return (S.data.sources[f.source] || []).map(o => [String(o.value), o.label]);
  return Object.entries(f.options || {});
}

/** Builds one form field. Returns {el, get, set, name, def}. */
function makeField(f, value, ctx = {}) {
  const id = "f-" + f.name.replace(/[^a-z0-9_-]/gi, "-");
  const el = document.createElement("div");
  el.className = "field" + (WIDE.has(f.type) || f.wide ? " field--wide" : "");
  el.dataset.field = f.name;
  const optional = !f.required && (["text", "textarea", "lines", "url", "email", "image", "file", "list", "tags", "number", "slug"].includes(f.type) || (f.type === "color" && f.nullable));
  const label = `<label class="field__label" for="${id}">${esc(f.label)}${optional ? ` <span class="opt">${f.type === "slug" ? "auto" : "optional"}</span>` : ""}</label>`;
  const help = f.help ? `<small class="help">${esc(f.help)}</small>` : "";
  const err = `<span class="err" data-err hidden></span>`;
  let get, set;
  const fire = () => el.dispatchEvent(new Event("field-change", { bubbles: true }));
  switch (f.type) {
    case "bool": {
      el.innerHTML = `<label class="switch"><input id="${id}" type="checkbox"><i></i><span>${esc(f.label)}</span></label>${help}${err}`;
      const i = $("input", el); get = () => (i.checked ? 1 : 0); set = v => { i.checked = v === true || v === 1 || v === "1"; };
      i.addEventListener("change", fire); break;
    }
    case "textarea": case "lines": {
      const rows = f.rows || (f.type === "lines" ? 5 : 4);
      el.innerHTML = `${label}<textarea id="${id}" rows="${rows}" ${f.max ? `maxlength="${f.max}"` : ""} placeholder="${f.type === "lines" ? "One per line" : ""}"></textarea>${help}${err}`;
      const t = $("textarea", el); get = () => t.value; set = v => { t.value = v ?? ""; };
      t.addEventListener("input", fire); break;
    }
    case "number": {
      el.innerHTML = `${label}<input id="${id}" type="number" ${f.min !== undefined ? `min="${f.min}"` : ""} ${f.max !== undefined ? `max="${f.max}"` : ""} step="${f.step || 1}">${help}${err}`;
      const i = $("input", el); get = () => i.value; set = v => { i.value = v ?? ""; };
      i.addEventListener("input", fire); break;
    }
    case "range": {
      const nullable = !!f.nullable;
      el.innerHTML = `${label}<div class="range">${nullable ? `<label class="switch switch--sm" title="Use a value"><input type="checkbox" data-on><i></i></label>` : ""}<input id="${id}" type="range" min="${f.min}" max="${f.max}" step="${f.step || 1}"><output></output></div>${help}${err}`;
      const i = $("input[type=range]", el), o = $("output", el), on = $("[data-on]", el);
      const show = () => { o.textContent = on && !on.checked ? "Not set" : fmtRange(f, i.value); i.disabled = !!(on && !on.checked); };
      get = () => (on && !on.checked ? null : +i.value);
      set = v => { if (on) on.checked = v !== null && v !== undefined && v !== ""; i.value = v ?? f.default ?? f.min; show(); };
      i.addEventListener("input", () => { show(); fire(); }); on?.addEventListener("change", () => { show(); fire(); }); break;
    }
    case "color": {
      const nullable = !!f.nullable;
      el.innerHTML = `${label}<div class="color"><input type="color" aria-label="${esc(f.label)}"><input id="${id}" type="text" maxlength="7" placeholder="${nullable ? "Global" : "#000000"}" spellcheck="false">${nullable ? `<button type="button" class="btn btn--quiet btn--sm" data-clear>Use global</button>` : ""}</div>${help}${err}`;
      const c = $("input[type=color]", el), t = $("input[type=text]", el);
      get = () => { const v = t.value.trim().toLowerCase(); return v === "" && nullable ? null : v; };
      set = v => { t.value = v || ""; c.value = /^#[0-9a-f]{6}$/i.test(v || "") ? v : (ctx.colorFallback?.(f.name) || "#000000"); c.style.opacity = v ? 1 : 0.45; };
      c.addEventListener("input", () => { t.value = c.value; c.style.opacity = 1; fire(); });
      t.addEventListener("input", () => { if (/^#[0-9a-f]{6}$/i.test(t.value)) { c.value = t.value; c.style.opacity = 1; } fire(); });
      $("[data-clear]", el)?.addEventListener("click", () => { set(null); fire(); }); break;
    }
    case "select": {
      const opts = optionsFor(f);
      el.innerHTML = `${label}<select id="${id}">${f.required || f.source ? "" : ""}${opts.map(([v, l]) => `<option value="${esc(v)}">${esc(l)}</option>`).join("")}</select>${help}${err}`;
      const s = $("select", el);
      if (f.source && !f.required) s.insertAdjacentHTML("afterbegin", `<option value="">— Choose —</option>`);
      get = () => s.value; set = v => { s.value = v ?? (f.default ?? (f.source ? "" : opts[0]?.[0] ?? "")); if (s.selectedIndex < 0) s.selectedIndex = 0; };
      s.addEventListener("change", fire); break;
    }
    case "boardtype": {
      const types = [["auto", "Automatic"], ...Object.entries(BOARD_TYPES).map(([k, t]) => [k, t.label])];
      el.innerHTML = `${label}<div class="typepick" role="radiogroup">${types.map(([k, l]) => `<button type="button" role="radio" data-type="${k}"><canvas width="240" height="112"></canvas><span>${esc(l)}</span></button>`).join("")}</div>${help}${err}`;
      let val = "auto";
      const paintTiles = () => $$("[data-type]", el).forEach(b => {
        const t = b.dataset.type, cv = $("canvas", b), spec = ctx.tileSpec?.(t) || { type: t === "auto" ? "holo" : t, title: "Aa", label: "Label" };
        const art = paintBoard({ ...spec, lines: ["—", "—"], chips: [] }, { scale: 0.12 });
        const g = cv.getContext("2d"); g.clearRect(0, 0, cv.width, cv.height);
        const k = Math.min(cv.width / art.width, cv.height / art.height); g.drawImage(art, (cv.width - art.width * k) / 2, (cv.height - art.height * k) / 2, art.width * k, art.height * k);
        if (t === "auto") { g.fillStyle = "rgba(9,11,15,.55)"; g.fillRect(0, 0, cv.width, cv.height); g.fillStyle = "#f4c45f"; g.font = "600 15px 'JetBrains Mono', monospace"; g.textAlign = "center"; g.fillText("GLOBAL STYLE", cv.width / 2, cv.height / 2 + 5); }
      });
      const mark = () => $$("[data-type]", el).forEach(b => { b.classList.toggle("is-on", b.dataset.type === val); b.setAttribute("aria-checked", b.dataset.type === val); });
      get = () => val; set = v => { val = v || "auto"; mark(); };
      el.addEventListener("click", e => { const b = e.target.closest("[data-type]"); if (b) { val = b.dataset.type; mark(); fire(); } });
      ensureBoardFonts().then(paintTiles);
      el.repaint = paintTiles; break;
    }
    case "list": {
      el.innerHTML = `${label}<div class="listed" data-list></div><div><button type="button" class="btn btn--ghost btn--sm" data-add>${ic("plus")} Add</button></div>${help}${err}`;
      const box = $("[data-list]", el);
      const addRow = (v = "") => {
        const r = document.createElement("div"); r.className = "listed__row";
        r.innerHTML = `<span class="grip" title="Drag to reorder">${ic("grip-vertical")}</span>${f.multiline ? `<textarea rows="3" maxlength="${f.max || 500}"></textarea>` : `<input type="text" maxlength="${f.max || 500}">`}<button type="button" class="btn btn--quiet btn--icon btn--sm" data-del aria-label="Remove">${ic("x")}</button>`;
        $("input, textarea", r).value = v; box.appendChild(r); icons(); return r;
      };
      get = () => $$("input, textarea", box).map(i => i.value.trim()).filter(Boolean);
      set = v => { box.innerHTML = ""; (Array.isArray(v) ? v : []).forEach(x => addRow(x)); };
      $("[data-add]", el).addEventListener("click", () => { $("input, textarea", addRow()).focus(); fire(); });
      box.addEventListener("click", e => { if (e.target.closest("[data-del]")) { e.target.closest(".listed__row").remove(); fire(); } });
      box.addEventListener("input", fire);
      sortable(box, ".listed__row", ".grip", fire);
      break;
    }
    case "tags": {
      const listId = id + "-sugg";
      el.innerHTML = `${label}<div class="tags" data-tags><input id="${id}" type="text" list="${listId}" placeholder="Type and press Enter"></div><datalist id="${listId}">${(S.data.sources.tags || []).map(t => `<option value="${esc(t.value)}">`).join("")}</datalist>${help}${err}`;
      const box = $("[data-tags]", el), input = $("input", box);
      let tags = [];
      const draw = () => { $$(".tag", box).forEach(t => t.remove()); tags.forEach((t, i) => input.insertAdjacentHTML("beforebegin", `<span class="tag">${esc(t)}<button type="button" data-i="${i}" aria-label="Remove ${esc(t)}">×</button></span>`)); };
      const add = v => { v = v.trim().replace(/,$/, "").trim(); if (v && !tags.some(t => t.toLowerCase() === v.toLowerCase())) { tags.push(v.slice(0, f.max || 80)); draw(); fire(); } input.value = ""; };
      get = () => [...tags]; set = v => { tags = Array.isArray(v) ? [...v] : []; draw(); };
      input.addEventListener("keydown", e => {
        if (e.key === "Enter" || e.key === ",") { e.preventDefault(); add(input.value); }
        else if (e.key === "Backspace" && !input.value && tags.length) { tags.pop(); draw(); fire(); }
      });
      input.addEventListener("change", () => { if (input.value && (S.data.sources.tags || []).some(t => t.value === input.value)) add(input.value); });
      input.addEventListener("blur", () => add(input.value));
      box.addEventListener("click", e => { const b = e.target.closest("[data-i]"); if (b) { tags.splice(+b.dataset.i, 1); draw(); fire(); } else input.focus(); });
      break;
    }
    case "image": case "file": {
      const isImg = f.type === "image";
      el.innerHTML = `${label}<div class="media-field"><div class="preview${isImg ? "" : " preview--doc"}" data-prev>${ic(isImg ? "image" : "file-text")}</div><div class="stack"><input id="${id}" type="text" placeholder="${isImg ? "assets/… or https://…" : "Path to a PDF, e.g. uploads/…"}"><div class="input-group" style="gap:6px">${can("media") ? `<button type="button" class="btn btn--ghost btn--sm" data-pick>${ic("folder-open")} Choose or upload</button>` : ""}<button type="button" class="btn btn--quiet btn--sm" data-clear>Clear</button></div></div></div>${help}${err}`;
      const i = $("input", el), p = $("[data-prev]", el);
      const show = () => {
        const v = i.value.trim();
        if (isImg && v) { p.style.backgroundImage = `url("${siteUrl(v).replace(/"/g, "%22")}")`; p.innerHTML = ""; }
        else { p.style.backgroundImage = ""; p.innerHTML = ic(isImg ? "image" : v ? "file-check-2" : "file-text"); icons(); }
      };
      get = () => i.value.trim(); set = v => { i.value = v ?? ""; show(); };
      i.addEventListener("input", debounce(() => { show(); fire(); }, 250));
      $("[data-clear]", el).addEventListener("click", () => { set(""); fire(); });
      $("[data-pick]", el)?.addEventListener("click", async () => { const m = await pickMedia(isImg ? "image" : "pdf"); if (m) { set(m.path); fire(); } });
      break;
    }
    case "secret": {
      el.innerHTML = `${label}<div class="input-group"><input id="${id}" type="password" autocomplete="new-password"><button type="button" class="btn btn--ghost btn--sm" data-show>Show</button></div><label class="switch switch--sm" data-remove-wrap hidden><input type="checkbox" data-remove><i></i><span class="muted">Remove the saved value</span></label>${help}${err}`;
      const i = $("input", el), rm = $("[data-remove]", el), wrap = $("[data-remove-wrap]", el);
      let saved = false;
      get = () => (rm.checked ? "__clear__" : i.value === "" ? (saved ? "__set__" : "") : i.value);
      set = v => { saved = v === "__set__"; i.value = ""; i.placeholder = saved ? "Saved — type to replace" : "Not set"; wrap.hidden = !saved; rm.checked = false; };
      i.addEventListener("input", fire); rm.addEventListener("change", fire);
      $("[data-show]", el).addEventListener("click", e => { i.type = i.type === "password" ? "text" : "password"; e.currentTarget.textContent = i.type === "password" ? "Show" : "Hide"; });
      break;
    }
    default: { // text, email, url, slug
      const type = f.type === "email" ? "email" : f.type === "url" ? "url" : "text";
      el.innerHTML = `${label}<input id="${id}" type="${type}" ${f.max ? `maxlength="${f.max}"` : ""} ${f.type === "slug" ? `pattern="[a-z0-9-]+" spellcheck="false"` : ""} placeholder="${f.type === "url" ? "https://…" : f.type === "slug" ? "auto" : ""}">${help}${err}`;
      const i = $("input", el); get = () => i.value; set = v => { i.value = v ?? ""; };
      i.addEventListener("input", () => { if (f.type === "slug") i.dataset.touched = "1"; fire(); });
    }
  }
  set(value);
  return { el, get, set, name: f.name, def: f };
}

/** A set of fields with showIf handling, dirty tracking and server error display. */
function makeForm(defs, values, ctx = {}) {
  const fields = defs.map(f => makeField(f, values[f.name] !== undefined ? values[f.name] : f.default, ctx));
  const wrap = document.createElement("div"); wrap.className = "fields";
  let lastSection = null;
  for (const fl of fields) {
    if (fl.def.section && fl.def.section !== lastSection) { wrap.insertAdjacentHTML("beforeend", `<div class="section-title">${esc(fl.def.section)}</div>`); lastSection = fl.def.section; }
    wrap.appendChild(fl.el);
  }
  const vals = () => Object.fromEntries(fields.map(f => [f.name, f.get()]));
  const applyShowIf = () => {
    const v = vals();
    for (const f of fields) {
      if (!f.def.showIf) continue;
      const [k, want] = f.def.showIf, cur = String(v[k] === true ? 1 : v[k] === false ? 0 : v[k] ?? ""), w = String(want);
      f.el.hidden = w.startsWith("!") ? cur === w.slice(1) : cur !== w; // "!x" = shown for anything but x
    }
  };
  // slugs follow their source field until edited by hand
  for (const f of fields) if (f.def.type === "slug" && f.def.from) {
    const src = fields.find(x => x.name === f.def.from), input = $("input", f.el);
    if (src && !f.get()) src.el.addEventListener("field-change", () => { if (!input.dataset.touched) input.value = src.get().toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, f.def.max || 60); });
  }
  let snapshot = JSON.stringify(vals());
  wrap.addEventListener("field-change", () => { applyShowIf(); ctx.onChange?.(vals()); });
  applyShowIf();
  return {
    el: wrap, fields, values: vals,
    isDirty: () => JSON.stringify(vals()) !== snapshot,
    reset: () => { snapshot = JSON.stringify(vals()); },
    errors(map) {
      fields.forEach(f => { f.el.classList.remove("has-error"); const e = $("[data-err]", f.el); e.hidden = true; e.textContent = ""; });
      if (!map) return;
      let first = null;
      for (const [k, msg] of Object.entries(map)) {
        const f = fields.find(x => x.name === k); if (!f) continue;
        f.el.classList.add("has-error"); const e = $("[data-err]", f.el); e.textContent = msg; e.hidden = false;
        if (f.el.hidden) f.el.hidden = false;
        first ||= f.el;
      }
      first?.scrollIntoView({ behavior: "smooth", block: "center" });
    },
  };
}

/** Pointer-based drag-to-reorder (works with mouse and touch). */
function sortable(container, itemSel, handleSel, onDrop) {
  container.addEventListener("pointerdown", e => {
    const handle = e.target.closest(handleSel); if (!handle || !container.contains(handle)) return;
    const item = handle.closest(itemSel); if (!item) return;
    e.preventDefault();
    item.classList.add("is-dragging");
    const move = ev => {
      const over = document.elementFromPoint(ev.clientX, ev.clientY)?.closest(itemSel);
      if (!over || over === item || over.parentElement !== container) return;
      const r = over.getBoundingClientRect();
      container.insertBefore(item, ev.clientY < r.top + r.height / 2 ? over : over.nextSibling);
    };
    const up = () => { item.classList.remove("is-dragging"); window.removeEventListener("pointermove", move); window.removeEventListener("pointerup", up); window.removeEventListener("pointercancel", up); onDrop?.(); };
    window.addEventListener("pointermove", move); window.addEventListener("pointerup", up); window.addEventListener("pointercancel", up);
  });
}

/** Watches a form for unsaved changes (route guard + "Unsaved changes" note). */
function guard(form, page) {
  const upd = () => { const d = form.isDirty(); S.dirty = d ? form : null; page.classList.toggle("is-dirty", d); };
  form.el.addEventListener("field-change", upd);
  form.el.addEventListener("input", upd);
  return upd;
}

/* =========================================================
   Dashboard
   ========================================================= */
async function viewDashboard() {
  setTitle("Dashboard");
  const d = await api("dashboard");
  const u = S.data.user, h = new Date().getHours();
  const hello = h < 5 ? "Working late" : h < 12 ? "Good morning" : h < 18 ? "Good afternoon" : "Good evening";
  const c = d.counts;
  const stat = (n, label, icon, href) => `<a class="stat" href="${href}"><b>${fmtNum(n)}</b><span>${ic(icon)}${esc(label)}</span></a>`;
  $("#view").innerHTML = `<div class="page">
    <div class="page__head"><div><h2>${hello}, ${esc(u.name.split(" ")[0])}.</h2><p>Everything you change here goes live on both sites the moment you save.</p></div>
      <div class="actions"><a class="btn btn--ghost" href="${esc(BOOT.site)}" target="_blank" rel="noopener">${ic("bike")} Ride it</a><a class="btn btn--ghost" href="${esc(BOOT.site)}classic/" target="_blank" rel="noopener">${ic("layout-template")} Classic site</a></div></div>
    ${d.warnings.map(w => `<div class="alert">${ic("alert-triangle")}<div>${esc(w.text)}</div>${w.link ? `<a class="btn btn--ghost btn--sm" href="${esc(w.link)}">Fix</a>` : w.action === "publish" && can("publish") ? `<button class="btn btn--ghost btn--sm" data-act-publish>Publish now</button>` : ""}</div>`).join("")}
    <div class="grid grid--stats" style="margin:18px 0">
      ${can("messages") ? stat(c.unread, c.unread === 1 ? "unread message" : "unread messages", "inbox", "#/inbox") : ""}
      ${stat(c.projects, "projects", "folder", "#/r/projects")}${stat(c.experience, "roles", "briefcase", "#/r/experiences")}
      ${stat(c.skills, "skills", "cpu", "#/r/skills")}${stat(c.boards, "billboards", "presentation", "#/r/billboards")}
      ${can("media") ? stat(c.media, "files", "image", "#/media") : ""}
    </div>
    <div class="grid grid--2">
      <div class="card">${d.analytics ? `<div class="card__head"><h3>Visitors · last 14 days</h3><div class="actions"><a class="btn btn--quiet btn--sm" href="#/analytics">Details ${ic("arrow-right")}</a></div></div>
        <div class="legend"><span style="--c:rgba(244,196,95,.75)">${fmtNum(d.analytics.totals.views)} page views</span><span style="--c:#8fb3ff">${fmtNum(d.analytics.totals.visitors)} visits</span></div>${chartSvg(d.analytics.daily)}`
        : `<h3>Your site</h3><p class="muted">Visitor statistics are available to admins.</p>`}</div>
      <div class="card"><div class="card__head"><h3>Latest messages</h3><div class="actions"><a class="btn btn--quiet btn--sm" href="#/inbox">Inbox ${ic("arrow-right")}</a></div></div>
        ${d.recentChats.length ? d.recentChats.map(convItem).join("") : `<div class="empty" style="padding:28px">${ic("message-circle")}<p>No open conversations.</p></div>`}</div>
    </div>
    <div class="grid grid--2" style="margin-top:16px">
      <div class="card"><h3>Quick actions</h3><div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:12px">
        ${can("content") ? `<a class="btn btn--ghost btn--sm" href="#/r/projects/new">${ic("plus")} Add a project</a><a class="btn btn--ghost btn--sm" href="#/r/billboards/new">${ic("presentation")} Place a billboard</a><a class="btn btn--ghost btn--sm" href="#/r/profile/1">${ic("user")} Edit profile</a>` : ""}
        ${can("settings") ? `<a class="btn btn--ghost btn--sm" href="#/settings/world">${ic("mountain")} 3D world</a><button class="btn btn--ghost btn--sm" data-export>${ic("download")} Download a backup</button>` : ""}
      </div><p class="muted" style="margin:14px 0 0;font-size:13px">Last published ${d.lastPublish ? `${esc(ago(d.lastPublish.created_at))}${d.lastPublish.name ? " by " + esc(d.lastPublish.name) : ""}` : "— never"}.</p></div>
      <div class="card"><h3>Recent sign-ins</h3><div class="table-wrap"><table class="table"><tbody>${d.recentLogins.map(l => `<tr><td>${l.success ? `<span class="pill pill--ok">OK</span>` : `<span class="pill pill--err">${esc(humanReason(l.reason))}</span>`}</td><td>${esc(l.name || "—")}</td><td class="mono faint">${esc(l.ip || "")}</td><td class="muted" title="${esc(fullTime(l.created_at))}">${esc(ago(l.created_at))}</td></tr>`).join("") || `<tr><td class="muted">No sign-ins yet.</td></tr>`}</tbody></table></div></div>
    </div></div>`;
  icons();
  $("[data-act-publish]")?.addEventListener("click", e => busy(e.currentTarget, async () => { await api("publish"); toast("Published."); route(); }).catch(fail));
  $("[data-export]")?.addEventListener("click", e => busy(e.currentTarget, async () => {
    const r = await api("export"); download(`kalyankatwal-content-${new Date().toISOString().slice(0, 10)}.json`, JSON.stringify(r, null, 2), "application/json"); toast("Backup downloaded.");
  }).catch(fail));
}
const humanReason = r => ({ bad_password: "Wrong password", unknown_email: "Unknown email", locked: "Locked", disabled: "Disabled", ip_limited: "Rate limited", bad_2fa: "Wrong code", password: "OK", totp: "OK · 2FA", recovery_code: "Recovery code" }[r] || r || "Failed");
function convItem(c) {
  const name = c.visitor_name || c.visitor_email || "Visitor";
  return `<a class="conv${c.unread_admin > 0 ? " is-unread" : ""}" href="#/inbox/${c.id}" data-conv="${c.id}"><span class="avatar">${esc(initials(name))}</span><span style="min-width:0"><span class="conv__top"><b>${esc(name)}</b>${c.unread_admin > 0 ? `<span class="badge">${c.unread_admin}</span>` : ""}<time title="${esc(fullTime(c.last_message_at))}">${esc(ago(c.last_message_at))}</time></span>
    <p>${c.last_sender === "admin" ? `<span class="faint">You:</span>` : c.last_sender === "ai" ? `<span class="faint">AI:</span>` : ""}${esc((c.last_body || "").slice(0, 140))}</p></span></a>`;
}
function chartSvg(daily, h = 220) {
  if (!daily?.length) return "";
  const W = 640, H = h, P = { l: 30, r: 8, t: 10, b: 24 }, n = daily.length;
  const max = Math.max(4, ...daily.map(d => Math.max(d.views, d.visitors)));
  const nice = Math.ceil(max / 4) * 4, bw = (W - P.l - P.r) / n;
  const y = v => H - P.b - (v / nice) * (H - P.t - P.b);
  const grid = [0, 0.25, 0.5, 0.75, 1].map(f => `<line x1="${P.l}" x2="${W - P.r}" y1="${y(nice * f)}" y2="${y(nice * f)}"/><text x="${P.l - 6}" y="${y(nice * f) + 3}" text-anchor="end">${Math.round(nice * f)}</text>`).join("");
  const bars = daily.map((d, i) => `<rect class="bar" x="${P.l + i * bw + bw * 0.18}" y="${y(d.views)}" width="${bw * 0.64}" height="${Math.max(0, H - P.b - y(d.views))}" rx="2"><title>${d.day}: ${d.views} views, ${d.visitors} visits</title></rect>`).join("");
  const line = daily.map((d, i) => `${i ? "L" : "M"}${(P.l + i * bw + bw / 2).toFixed(1)},${y(d.visitors).toFixed(1)}`).join("");
  const step = Math.ceil(n / 7);
  const labels = daily.map((d, i) => (i % step === 0 || i === n - 1 ? `<text x="${P.l + i * bw + bw / 2}" y="${H - 6}" text-anchor="middle">${new Date(d.day + "T00:00:00Z").toLocaleDateString(undefined, { month: "short", day: "numeric", timeZone: "UTC" })}</text>` : "")).join("");
  return `<svg class="chart" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" role="img" aria-label="Daily views and visits"><g class="grid">${grid}</g>${bars}<path class="line" d="${line}"/>${labels}</svg>`;
}

/* =========================================================
   Resource lists
   ========================================================= */
function cellHtml(def, col, row) {
  if (col === "position") return `<span class="mono">${esc(String(row.position).padStart(2, "0"))}</span>`;
  const f = def.fields.find(x => x.name === col); const v = row[col];
  if (!f) return esc(v ?? "");
  switch (f.type) {
    case "image": return v ? `<img class="thumb" src="${esc(siteUrl(v))}" alt="" loading="lazy">` : `<span class="thumb"></span>`;
    case "bool": return `<label class="switch switch--sm" data-toggle="${esc(col)}" title="${esc(f.label)}"><input type="checkbox" ${+v ? "checked" : ""}><i></i></label>`;
    case "color": return v ? `<span class="swatch" style="background:${esc(v)}"></span><span class="mono">${esc(v)}</span>` : `<span class="faint">—</span>`;
    case "select": { const o = optionsFor(f).find(([k]) => String(k) === String(v)); return o ? esc(o[1]) : `<span class="faint">${esc(v ?? "—")}</span>`; }
    case "range": return `<span class="mono">${esc(fmtRange(f, v))}</span>`;
    default: return esc(String(v ?? "").slice(0, 160));
  }
}
async function viewList(res) {
  const def = S.data.resources[res];
  if (!def) throw new Error("Unknown section.");
  if (def.single) { location.replace(`#/r/${res}/1`); return; }
  setTitle(def.label);
  const sortable_ = !def.noSort && !def.order;
  const st = { q: "", filter: {}, rows: [] };
  const cols = def.columns;
  const tmpl = `${sortable_ ? "26px " : ""}${cols.map(c => (["image"].includes(def.fields.find(f => f.name === c)?.type) ? "64px" : ["visible", "featured", "position"].includes(c) || def.fields.find(f => f.name === c)?.type === "bool" ? "86px" : "minmax(0,1fr)")).join(" ")} 74px`;
  const titleCol = def.title;
  $("#view").innerHTML = `<div class="page">
    <div class="page__head"><div><h2>${esc(def.label)}</h2>${def.help ? `<p>${esc(def.help)}</p>` : ""}</div>
      <div class="actions">${def.noCreate ? "" : `<a class="btn" href="#/r/${res}/new">${ic("plus")} New</a>`}</div></div>
    <div class="toolbar"><div class="search">${ic("search")}<input type="search" placeholder="Search ${esc(def.label.toLowerCase())}…" data-q></div>
      ${def.filter ? `<select data-filter style="max-width:220px"><option value="">All ${esc(def.fields.find(f => f.name === def.filter).label.toLowerCase())}s</option>${optionsFor(def.fields.find(f => f.name === def.filter)).map(([v, l]) => `<option value="${esc(v)}">${esc(l)}</option>`).join("")}</select>` : ""}
      <span class="muted" data-count></span>${sortable_ ? `<span class="faint" style="margin-left:auto;font-size:12.5px">${ic("grip-vertical")} Drag to reorder</span>` : ""}</div>
    <div class="rows" data-rows style="--cols:${tmpl}"></div></div>`;
  icons();
  const box = $("[data-rows]");
  const load = async () => { st.rows = (await api("list", { resource: res, filter: st.filter })).rows; draw(); };
  const draw = () => {
    const q = st.q.toLowerCase();
    const rows = q ? st.rows.filter(r => Object.values(r).some(v => typeof v === "string" && v.toLowerCase().includes(q))) : st.rows;
    $("[data-count]").textContent = `${rows.length} item${rows.length === 1 ? "" : "s"}`;
    box.innerHTML = `<div class="row row--head">${sortable_ ? "<span></span>" : ""}${cols.map(c => `<span>${esc(c === "position" ? "#" : def.fields.find(f => f.name === c)?.label || c)}</span>`).join("")}<span></span></div>`
      + (rows.length ? rows.map(r => {
        const id = r[def.pk || "id"];
        return `<div class="row" data-id="${esc(id)}">${sortable_ && !q ? `<span class="grip" title="Drag to reorder">${ic("grip-vertical")}</span>` : sortable_ ? "<span></span>" : ""}
          ${cols.map(c => `<span class="cell${c === titleCol ? " cell--title" : ""}${c !== titleCol && !["visible"].includes(c) ? " cell--hide-sm" : ""}">${cellHtml(def, c, r)}</span>`).join("")}
          <span class="row__actions"><a class="btn btn--quiet btn--icon btn--sm" href="#/r/${res}/${encodeURIComponent(id)}" aria-label="Edit">${ic("pencil")}</a>${def.noDelete ? "" : `<button class="btn btn--quiet btn--icon btn--sm" data-del aria-label="Delete">${ic("trash-2")}</button>`}</span></div>`;
      }).join("") : `<div class="empty">${ic("inbox")}<p>${st.q ? "Nothing matches your search." : "Nothing here yet."}</p>${def.noCreate || st.q ? "" : `<a class="btn btn--ghost" href="#/r/${res}/new">${ic("plus")} Add the first one</a>`}</div>`);
    icons();
  };
  box.addEventListener("click", async e => {
    const row = e.target.closest(".row[data-id]"); if (!row) return;
    const id = row.dataset.id, rec = st.rows.find(r => String(r[def.pk || "id"]) === id);
    const tog = e.target.closest("[data-toggle]");
    if (tog) {
      if (e.target.tagName !== "INPUT") return;   // the label forwards the click to its checkbox
      e.stopPropagation();
      try { const r = await api("toggle", { resource: res, id, field: tog.dataset.toggle }); Object.assign(rec, r.record); toast("Updated."); } catch (err) { fail(err); }
      draw(); return;
    }
    if (e.target.closest("[data-del]")) {
      if (!(await confirmBox("Delete this item?", `“${esc(rec?.[titleCol] || "This item")}” will be removed from both sites. This can't be undone.`))) return;
      try { await api("delete", { resource: res, id }); st.rows = st.rows.filter(r => r !== rec); draw(); toast("Deleted."); } catch (err) { fail(err); }
      return;
    }
    if (e.target.closest("a, button, .grip")) return;
    location.hash = `#/r/${res}/${encodeURIComponent(id)}`;
  });
  if (sortable_) sortable(box, ".row[data-id]", ".grip", async () => {
    const ids = $$(".row[data-id]", box).map(r => r.dataset.id);
    st.rows.sort((a, b) => ids.indexOf(String(a.id)) - ids.indexOf(String(b.id)));
    try { await api("reorder", { resource: res, ids }); toast("Order saved."); } catch (err) { fail(err); load(); }
  });
  $("[data-q]").addEventListener("input", debounce(e => { st.q = e.target.value.trim(); draw(); }, 120));
  $("[data-filter]")?.addEventListener("change", e => { st.filter = { [def.filter]: e.target.value }; load().catch(fail); });
  await load();
}

/* =========================================================
   Resource editor
   ========================================================= */
async function viewForm(res, id) {
  const def = S.data.resources[res];
  if (!def) throw new Error("Unknown section.");
  const isNew = id === null;
  const pre = isNew && S.prefill?.res === res ? S.prefill.values : null;
  S.prefill = null;
  const rec = isNew ? { ...(pre || {}) } : (await api("get", { resource: res, id })).record;
  const defs = def.fields.map(f => (res === "billboards" && f.name === "board_type" ? { ...f, type: "boardtype" } : f));
  const name = isNew ? `New ${def.label.replace(/s$/, "").toLowerCase()}` : rec[def.title] || def.label;
  setTitle(def.single ? def.label : name, def.single ? "" : def.label);
  const preview = def.preview === "billboard";
  $("#view").innerHTML = `<div class="page${preview ? " page--wide" : ""}">
    <div class="page__head"><div>${def.single ? "" : `<a class="muted" href="#/r/${res}">${ic("arrow-left")} ${esc(def.label)}</a>`}<h2>${esc(def.single ? def.label : name)}</h2>${def.help && (def.single || isNew) ? `<p>${esc(def.help)}</p>` : ""}</div></div>
    <div class="form-layout${preview ? "" : " form-layout--plain"}"><div><form class="card form" data-form novalidate></form>
      <div class="formbar"><button class="btn" data-save>${ic("save")} ${isNew ? "Create" : "Save changes"}</button>${def.single ? "" : `<a class="btn btn--ghost" href="#/r/${res}">Cancel</a>`}
        <span class="dirty-note">${ic("circle-dot")} Unsaved changes</span><span class="spacer"></span>
        ${!isNew && !def.noDelete && !def.single ? `<button class="btn btn--danger" data-delete>${ic("trash-2")} Delete</button>` : ""}</div></div>
      ${preview ? `<div class="sticky-side" data-preview></div>` : ""}</div></div>`;
  icons();
  const page = $("#view .page");
  let pv = null;
  const ctx = preview ? {
    onChange: v => pv?.update(v),
    colorFallback: n => ({ accent_color: S.data.settings["boards.accent"], bg_color: S.data.settings["boards.bg"], text_color: S.data.settings["boards.text"] }[n]),
    tileSpec: t => ({ type: t === "auto" ? resolveBoardType(S.data.settings["boards.mode"], "auto", 0) : t, title: "Aa", label: "Board", accent: S.data.settings["boards.accent"], bg: S.data.settings["boards.bg"], text: S.data.settings["boards.text"], footer: "", brand: "" }),
  } : {};
  const form = makeForm(defs, rec, ctx);
  $("[data-form]").appendChild(form.el);
  const upd = guard(form, page);
  if (preview) { pv = boardPreview($("[data-preview]"), rec); pv.update(form.values()); }
  const save = () => busy($("[data-save]"), async () => {
    form.errors(null);
    try {
      const r = await api("save", { resource: res, id: isNew ? null : id, values: form.values() });
      form.reset(); upd();
      toast(isNew ? "Created and published." : "Saved — it's live.");
      if (isNew) { S.route = `r/${res}/${r.record[def.pk || "id"]}`; location.replace(`#/r/${res}/${encodeURIComponent(r.record[def.pk || "id"])}`); }
      else if (r.record[def.title]) $(".page__head h2").textContent = def.single ? def.label : r.record[def.title];
      if (["skill_groups", "destinations"].includes(res)) S.data.sources = (await api("boot")).sources;
    } catch (e) { if (e.fields) { form.errors(e.fields); toast(e.message, "err"); } else fail(e); }
  });
  $("[data-save]").addEventListener("click", e => { e.preventDefault(); save(); });
  $("[data-form]").addEventListener("submit", e => { e.preventDefault(); save(); });
  $("[data-form]").addEventListener("keydown", e => { if ((e.metaKey || e.ctrlKey) && e.key === "s") { e.preventDefault(); save(); } });
  $("[data-delete]")?.addEventListener("click", async () => {
    if (!(await confirmBox("Delete this item?", `“${esc(rec[def.title] || "This item")}” will be removed from both sites. This can't be undone.`))) return;
    try { await api("delete", { resource: res, id }); S.dirty = null; toast("Deleted."); location.hash = `#/r/${res}`; } catch (e) { fail(e); }
  });
}

/* ---------- billboard preview: the board at real scale next to a rider, plus where it sits on the route ---------- */
const BOARD_SIZE = { holo: 13, classic: 12, stele: 4.3, banner: 2.6, neon: 10 };   // metres wide in the world
const BIOMES = [{ name: "Terai plains", z: 120, c: "#7fae4e" }, { name: "Hill villages", z: -330, c: "#4f8a3c" }, { name: "Mustang desert", z: -1450, c: "#c99a5b" }, { name: "Himalaya", z: -2050, c: "#c9d6e6" }];
const ROUTE = (() => {
  const P = ROAD_POINTS.map(p => [p[0], p[2]]), cum = [0];
  for (let i = 1; i < P.length; i++) cum.push(cum[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]));
  const total = cum[cum.length - 1];
  const at = (x, z) => { let best = Infinity, f = 0; for (let i = 1; i < P.length; i++) { const [ax, az] = P[i - 1], [bx, bz] = P[i], dx = bx - ax, dz = bz - az, L2 = dx * dx + dz * dz; const t = L2 ? Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / L2)) : 0; const d = Math.hypot(ax + dx * t - x, az + dz * t - z); if (d < best) { best = d; f = (cum[i - 1] + t * (cum[i] - cum[i - 1])) / total; } } return f; };
  const zAt = z => { for (let i = 1; i < P.length; i++) if (P[i][1] <= z) { const t = (P[i - 1][1] - z) / Math.max(1e-6, P[i - 1][1] - P[i][1]); return (cum[i - 1] + t * (cum[i] - cum[i - 1])) / total; } return 1; };
  return { stops: BUILTIN_DESTS.map(d => ({ id: d.id, index: d.index, f: at(d.anchor[0], d.anchor[1]) })), bands: BIOMES.map((b, i) => ({ ...b, from: i ? zAt(b.z) : 0, to: i < BIOMES.length - 1 ? zAt(BIOMES[i + 1].z) : 1 })) };
})();
const autoCache = {};
function boardPreview(host, rec) {
  host.innerHTML = `<div class="card board-preview"><div class="card__head"><h3>Preview</h3><div class="actions"><button type="button" class="btn btn--quiet btn--sm" data-night>${ic("moon")} Night</button></div></div>
    <div class="scene" data-scene><div class="scene__board" data-board><canvas></canvas><div class="legs" data-legs></div></div>
      <svg class="scene__rider" viewBox="0 0 40 46" fill="currentColor" aria-hidden="true"><circle cx="9" cy="38" r="7" fill="none" stroke="currentColor" stroke-width="3"/><circle cx="32" cy="38" r="7" fill="none" stroke="currentColor" stroke-width="3"/><path d="M9 38 18 26h9l5 12M18 26l-3-6h8l4 6"/><circle cx="21" cy="6" r="4"/><path d="M19 11h5l3 10-5 1-3-5z"/></svg>
      <span class="scene__label" data-scale-label></span></div>
    <p class="muted" style="margin:0;font-size:12.5px" data-type-note></p>
    <div data-route-wrap hidden><div class="field__label" style="margin-top:6px">Where it stands on the route</div>
      <div class="route"><div class="route__line"></div>${ROUTE.bands.map(b => `<div class="route__band" style="left:${b.from * 100}%;width:${(b.to - b.from) * 100}%;background:${b.c};opacity:.55"></div>`).join("")}
        ${ROUTE.stops.map(s => `<div class="route__stop" style="left:${s.f * 100}%" title="Stop ${s.index}">${+s.index}</div>`).join("")}
        <svg class="route__pin" data-pin viewBox="0 0 16 22"><path d="M8 0C3.6 0 0 3.5 0 7.9 0 13.8 8 22 8 22s8-8.2 8-14.1C16 3.5 12.4 0 8 0z" fill="currentColor"/><circle cx="8" cy="8" r="3" fill="#0d1015"/></svg></div>
      <div class="route__labels"><span>Start</span><span data-pos-label></span><span>Summit</span></div>
      <div class="route__legend">${BIOMES.map(b => `<span style="--c:${b.c}">${esc(b.name)}</span>`).join("")}</div>
      <p class="muted" style="font-size:12px;margin:8px 0 0">Boards are moved off bridges, villages and the stops automatically if they'd land on one.</p></div></div>`;
  icons();
  const scene = $("[data-scene]", host), cv = $("[data-board] canvas", host), board = $("[data-board]", host);
  $("[data-night]", host).addEventListener("click", () => scene.classList.toggle("is-night"));
  let last = null, seq = 0;
  const destInfo = id => (S.data.sources.destinations || []).find(d => d.value === id);
  const paint = async v => {
    const my = ++seq, set = S.data.settings, isStop = v.placement === "stop";
    const di = isStop ? destInfo(v.destination_id) : null;
    const stopIndex = di ? Math.max(0, parseInt(di.label, 10) - 1) : (rec.id || 0);
    const type = resolveBoardType(set["boards.mode"], v.board_type, stopIndex);
    let text = { label: v.label, title: v.title, sub: v.subtitle, lines: String(v.body || "").split("\n").map(s => s.trim()).filter(Boolean), chips: String(v.chips || "").split("\n").map(s => s.trim()).filter(Boolean) };
    if (isStop && v.content_mode === "auto" && v.destination_id) {
      try {
        const a = autoCache[v.destination_id] ||= await api("board.preview", { destination: v.destination_id });
        if (my !== seq) return;
        text = { label: v.label || a.auto.label, title: v.title || a.auto.title, sub: v.subtitle || a.auto.sub || "", lines: a.auto.lines || [], chips: a.auto.chips || [] };
      } catch { /* preview only */ }
    }
    const spec = { type, ...text, accent: v.accent_color || set["boards.accent"], bg: v.bg_color || set["boards.bg"], text: v.text_color || set["boards.text"],
      kicker: di ? di.label.replace(/^(\d+) · /, (m, n) => String(n).padStart(2, "0") + " — ") : "",
      footer: isStop ? set["boards.footer"] : v.link_type === "url" ? (() => { try { return new URL(v.link_value).host.toUpperCase(); } catch { return ""; } })() : v.link_type === "destination" ? "TAP TO RIDE THERE" : "",
      link: v.link_type !== "none" || isStop };
    await ensureBoardFonts(); if (my !== seq) return;
    paintBoard(spec, { scale: 0.36, canvas: cv });
    const meters = BOARD_SIZE[type] * (+v.scale || 1) * (+set["boards.scale"] || 1), sceneMeters = 30;
    board.style.width = Math.min(96, (meters / sceneMeters) * 100) + "%";
    $("[data-legs]", host).hidden = !["classic", "neon"].includes(type);
    $("[data-scale-label]", host).textContent = `${BOARD_TYPES[type].label} · about ${meters.toFixed(1)} m wide${v.board_type === "auto" ? " (global style)" : ""}`;
    $("[data-type-note]", host).textContent = BOARD_TYPES[type].note + (type === "neon" ? " — switch the preview to night." : "");
    const road = v.placement === "road";
    $("[data-route-wrap]", host).hidden = !road;
    if (road) { $("[data-pin]", host).style.left = (+v.road_position || 0) * 100 + "%"; $("[data-pos-label]", host).textContent = `${(+v.road_position * 100).toFixed(1)}% · ${v.side === "left" ? "left" : "right"} side · ${(+v.distance || 8).toFixed(1)} m out`; }
  };
  const update = debounce(v => { last = v; paint(v); }, 90);
  return { update };
}

/* =========================================================
   Settings
   ========================================================= */
async function viewSettings(group) {
  const g = S.data.settingsGroups[group];
  if (!g) throw new Error("Unknown settings section.");
  if (!can(g.cap)) throw Object.assign(new Error("You don't have permission to change these settings."), { status: 403 });
  setTitle(g.label, "Settings");
  const extra = { mail: `<div class="card"><h3>Send a test email</h3><p class="muted">Save first, then send a test to make sure password resets and message notifications arrive.</p><div class="input-group" style="max-width:520px"><input type="email" data-test-to value="${esc(S.data.user.email)}"><button class="btn btn--ghost" data-test-mail>${ic("send")} Send test</button></div></div>`,
    chat: `<div class="card"><h3>AI assistant</h3><p class="muted">When it's on and you're not active in the admin, the assistant answers visitors instantly using only your portfolio content. Add the provider's key in <a href="#/keys">API keys</a> under the name set above (it stays encrypted on the server).</p><button class="btn btn--ghost" data-test-ai>${ic("sparkles")} Test the assistant</button><div data-ai-out style="margin-top:10px"></div></div>`,
    boards: `<div class="card"><div class="card__head"><h3>All board types with these colours</h3></div><div class="allboards" data-allboards></div></div><div class="card"><h3>Stop by stop</h3><p class="muted">With the style above, each stop gets this board (a board's own type wins when it isn't “Automatic”).</p><div data-stops-plan class="table-wrap"></div></div>`,
    assistant: `<div class="card"><div class="card__head"><h3>${ic("bot")} How it looks</h3></div>
        <div class="face-preview" data-face-preview aria-label="Preview of the assistant's avatar and button"></div>
        <p class="muted" style="margin-top:10px">The robot blinks now and then and looks around while it's thinking. On phones the button is round, without the text. Changes show here as you edit — save to put them live.</p></div>
      <div class="card"><div class="card__head"><h3>${ic("sparkles")} Try it</h3><div class="actions"><a class="btn btn--ghost btn--sm" href="${esc(BOOT.site)}classic/" target="_blank" rel="noopener">${ic("external-link")} Classic site</a><a class="btn btn--ghost btn--sm" href="${esc(BOOT.site)}" target="_blank" rel="noopener">${ic("external-link")} 3D ride</a></div></div>
        <p class="muted">The assistant answers from your published content: profile, experience, skills, projects, “Where I use AI” and the services on the classic site. To teach it anything else, add <a href="#/r/assistant_answers">Custom answers</a> — and see what people ask in <a href="#/assistant">Visitor questions</a>.</p></div>
      <div class="card"><h3>${ic("cpu")} Free open-source AI (optional)</h3>
        <ol class="steps"><li>Create a free account at <a href="https://console.groq.com/keys" target="_blank" rel="noopener">console.groq.com</a> → <b>API Keys</b> → <b>Create API key</b> (no card needed).</li>
          <li>In <a href="#/keys">API keys</a>, add a key named <code>${esc(S.data.settings["assistant.ai_key_name"] || "assistant-ai")}</code> and paste it — it's stored encrypted and never leaves the server.</li>
          <li>Above: switch on <b>Smarter answers</b>, keep <b>Groq</b>, save — then press <b>Test</b>.</li></ol>
        <p class="muted">The default models are open-weight (OpenAI gpt-oss-120b, Qwen3.8 27B, gpt-oss-20b). Free plans have daily limits; when they run out — or for simple questions — the instant answers take over. OpenRouter, Cloudflare Workers AI, Hugging Face and your own Ollama server work too.</p>
        <div class="actions" style="margin-top:6px"><button class="btn btn--ghost" data-test-assistant>${ic("sparkles")} Test the AI</button><span class="muted" data-ai-usage></span></div><div data-assistant-out style="margin-top:10px"></div></div>`,
    security: `<div class="card"><h3>Cloudflare Turnstile</h3><p class="muted">Free bot protection for sign-in and messages. In Cloudflare: Turnstile → Add widget → your domain → copy the site key and secret key here.</p></div>`,
  }[group] || "";
  $("#view").innerHTML = `<div class="page"><div class="page__head"><div><h2>${esc(g.label)}</h2>${g.help ? `<p>${esc(g.help)}</p>` : ""}</div></div>
    <div class="form-layout form-layout--plain"><div><form class="card form" data-form novalidate></form>
      <div class="formbar"><button class="btn" data-save>${ic("save")} Save</button><span class="dirty-note">${ic("circle-dot")} Unsaved changes</span></div>${extra}</div></div></div>`;
  icons();
  const page = $("#view .page");
  const form = makeForm(g.fields, S.data.settings, { onChange: v => { if (group === "boards") drawBoards(v); if (group === "assistant") drawFace(v); } });
  $("[data-form]").appendChild(form.el);
  const upd = guard(form, page);
  const save = () => busy($("[data-save]"), async () => {
    form.errors(null);
    try {
      const r = await api("settings.save", { group, values: form.values() });
      S.data.settings = r.settings; S.data.mailConfigured = r.mailConfigured;
      for (const f of form.fields) if (f.def.type === "secret") f.set(r.settings[f.name]);
      form.reset(); upd(); toast("Settings saved — they're live.");
    } catch (e) { if (e.fields) { form.errors(e.fields); toast(e.message, "err"); } else fail(e); }
  });
  $("[data-save]").addEventListener("click", e => { e.preventDefault(); save(); });
  $("[data-form]").addEventListener("submit", e => { e.preventDefault(); save(); });
  $("[data-test-mail]")?.addEventListener("click", e => busy(e.currentTarget, async () => {
    if (form.isDirty()) return toast("Save your changes first.", "err");
    try { const r = await api("mail.test", { to: $("[data-test-to]").value }); toast(`Test email sent to ${r.to}. Check the inbox (and spam).`); } catch (err) { fail(err); }
  }));
  $("[data-test-assistant]")?.addEventListener("click", e => busy(e.currentTarget, async () => {
    if (form.isDirty()) return toast("Save your changes first.", "err");
    const out = $("[data-assistant-out]");
    try { const r = await api("assistant.test"); out.innerHTML = `<div class="alert alert--ok">${ic("check-circle-2")}<div><b>${esc(r.model)} answered:</b><br>${esc(r.reply)}<br><small class="muted">Question: ${esc(r.question)}</small></div></div>`; }
    catch (err) { out.innerHTML = `<div class="alert alert--err">${ic("alert-circle")}<div>${esc(err.message)}</div></div>`; }
    icons();
  }));
  if (group === "assistant" && can("analytics")) api("assistant.questions", { filter: "none" }).then(q => {
    const u = $("[data-ai-usage]"); if (!u) return;
    u.textContent = q.ai.ready ? `AI answers today: ${fmtNum(q.ai.used)}${q.ai.cap ? ` of ${fmtNum(q.ai.cap)}` : ""}` : "AI is off — the instant answers are working.";
  }).catch(() => {});
  $("[data-test-ai]")?.addEventListener("click", e => busy(e.currentTarget, async () => {
    if (form.isDirty()) return toast("Save your changes first.", "err");
    const out = $("[data-ai-out]");
    try { const r = await api("ai.test"); out.innerHTML = `<div class="alert alert--ok">${ic("check-circle-2")}<div><b>The assistant replied:</b><br>${esc(r.reply)}</div></div>`; }
    catch (err) { out.innerHTML = `<div class="alert alert--err">${ic("alert-circle")}<div>${esc(err.message)}</div></div>`; }
    icons();
  }));
  // the assistant's avatar and floating button, as visitors will see them (src/assistant-face.js draws the robot)
  let face = null;
  async function drawFace(v = form.values()) {
    const host = $("[data-face-preview]"); if (!host) return;
    face ||= await import("../../src/assistant-face.js").catch(() => null);
    if (!face) { host.innerHTML = `<p class="muted">Preview unavailable.</p>`; return; }
    if (!document.getElementById("kka-face-css")) document.head.insertAdjacentHTML("beforeend", `<style id="kka-face-css">${face.FACE_CSS}</style>`);
    const skin = face.SKINS[v["assistant.skin"]] ? v["assistant.skin"] : "gold", name = String(v["assistant.name"] || "").trim() || "Saathi";
    const own = String(v["assistant.avatar"] || "").trim();
    const pic = () => (own ? `<img class="kka-img" src="${esc(siteUrl(own))}" alt="">` : face.head(skin));
    const text = String(v["assistant.button_label"] ?? "").replace(/\{bot\}/gi, name).trim().slice(0, 30);
    host.style.setProperty("--ring", face.SKINS[skin].r);
    host.innerHTML = `<span class="face-preview__big${own ? " is-photo" : ""}">${pic()}</span>
      <div class="face-preview__btns"><span class="face-preview__fab">${`<span class="face-preview__ava">${pic()}</span>`}${text ? `<span class="face-preview__label">${esc(text)}</span>` : ""}</span>
        <span class="face-preview__fab face-preview__fab--round" title="On phones"><span class="face-preview__ava">${pic()}</span></span></div>`;
  }
  if (group === "assistant") drawFace();
  let boards = null;
  async function drawBoards(v = form.values()) {
    const host = $("[data-allboards]"); if (!host) return;
    await ensureBoardFonts();
    const base = { accent: v["boards.accent"], bg: v["boards.bg"], text: v["boards.text"], footer: v["boards.footer"], label: "Projects", kicker: "05 — The Ascent", title: "Things I've built.", sub: "Shipped and open source.", lines: ["Clipper — open-source AI video clipper", "FixVo — repair marketplace"], chips: ["Python", "Spring Boot"] };
    host.innerHTML = Object.entries(BOARD_TYPES).map(([k, t]) => `<figure><canvas data-k="${k}"></canvas><figcaption><b>${esc(t.label)}${v["boards.mode"] === k ? " · in use" : ""}</b>${esc(t.note)}</figcaption></figure>`).join("");
    $$("canvas", host).forEach(c => paintBoard({ ...base, type: c.dataset.k }, { scale: 0.22, canvas: c }));
    const plan = $("[data-stops-plan]");
    if (plan) {
      boards ||= (await api("list", { resource: "billboards" }).catch(() => ({ rows: [] }))).rows;
      const dests = S.data.sources.destinations || [];
      plan.innerHTML = `<table class="table"><tbody>${dests.map((d, i) => { const b = boards.find(x => x.placement === "stop" && x.destination_id === d.value); const t = resolveBoardType(v["boards.mode"], b?.board_type || "auto", i); return `<tr><td>${esc(d.label)}</td><td><span class="pill ${b && b.board_type !== "auto" ? "pill--blue" : "pill--gold"}">${esc(BOARD_TYPES[t].label)}</span></td><td class="muted">${b ? (b.board_type !== "auto" ? "Set on the board" : "Global style") : "No board"}</td><td class="actions">${b ? `<a class="btn btn--quiet btn--sm" href="#/r/billboards/${b.id}">Edit board</a>` : ""}</td></tr>`; }).join("")}</tbody></table>`;
    }
  }
  if (group === "boards") drawBoards();
}

/* ---------- media picker (used by image & file fields) ---------- */
function pickMedia(kind = "image") {
  return new Promise(resolve => {
    let chosen = null, items = [];
    const m = modal({ title: kind === "pdf" ? "Choose a PDF" : "Choose an image", wide: true,
      body: `<label class="drop" data-drop>${ic("upload-cloud")}<div>Drop a file here or <u>browse</u> — ${kind === "pdf" ? "PDF up to 10 MB" : "JPG, PNG, WebP, GIF or AVIF up to 6 MB"}</div><input type="file" accept="${kind === "pdf" ? "application/pdf" : "image/*"}" hidden data-file></label><div class="mediagrid" data-grid><div class="skeleton"></div></div>`,
      actions: `<button class="btn btn--ghost" data-close>Cancel</button><button class="btn" data-use disabled>Use this file</button>`, onClose: () => resolve(chosen) });
    const grid = $("[data-grid]", m.el);
    const draw = () => {
      const list = items.filter(x => (kind === "pdf" ? x.mime === "application/pdf" : x.mime.startsWith("image/")));
      grid.innerHTML = list.length ? list.map(x => mediaCard(x)).join("") : `<p class="muted">No ${kind === "pdf" ? "PDFs" : "images"} uploaded yet.</p>`; icons();
    };
    const load = async () => { items = (await api("media.list")).media; draw(); };
    grid.addEventListener("click", e => { const b = e.target.closest("[data-media]"); if (!b) return; $$("[data-media]", grid).forEach(x => x.classList.toggle("is-on", x === b)); chosen = items.find(x => String(x.id) === b.dataset.media); $("[data-use]", m.el).disabled = !chosen; });
    grid.addEventListener("dblclick", e => { if (e.target.closest("[data-media]") && chosen) m.close(); });
    $("[data-use]", m.el).addEventListener("click", () => m.close());
    wireUpload(m.el, async x => { await load(); chosen = items.find(i => i.id === x.id) || null; draw(); const b = $(`[data-media="${x.id}"]`, grid); b?.classList.add("is-on"); $("[data-use]", m.el).disabled = !chosen; });
    load().catch(fail);
  });
}
function mediaCard(x) {
  const img = x.mime.startsWith("image/");
  return `<button type="button" class="mediaitem" data-media="${x.id}"><span class="img" ${img ? `style="background-image:url('${esc(siteUrl(x.path))}')"` : ""}>${img ? "" : ic("file-text")}</span><span class="info"><b>${esc(x.filename)}</b><span>${img && x.width ? `${x.width}×${x.height} · ` : ""}${bytes(x.size_bytes)}</span></span></button>`;
}
function wireUpload(root, onDone) {
  const drop = $("[data-drop]", root), input = $("[data-file]", root);
  const send = async files => {
    for (const file of files) {
      const fd = new FormData(); fd.append("file", file);
      drop.classList.add("is-over");
      try { const r = await api("media.upload", {}, { form: fd }); toast(`Uploaded ${file.name}.`); await onDone?.(r.media); }
      catch (e) { fail(e); }
      finally { drop.classList.remove("is-over"); }
    }
  };
  drop.addEventListener("click", e => { if (e.target !== input) input.click(); });
  input.addEventListener("change", () => { send([...input.files]); input.value = ""; });
  ["dragenter", "dragover"].forEach(t => drop.addEventListener(t, e => { e.preventDefault(); drop.classList.add("is-over"); }));
  ["dragleave", "drop"].forEach(t => drop.addEventListener(t, e => { e.preventDefault(); drop.classList.remove("is-over"); }));
  drop.addEventListener("drop", e => send([...e.dataTransfer.files]));
}

/* =========================================================
   Inbox — visitor messages. Nothing refreshes constantly
   (InfinityFree forbids live-chat scripts); the list checks
   for new messages every couple of minutes while you look.
   ========================================================= */
async function viewInbox(openId) {
  setTitle("Inbox");
  const st = { status: "open", q: "", list: [], openId };
  $("#view").innerHTML = `<div class="inbox${openId ? " has-thread" : ""}" data-inbox>
    <div class="inbox__list"><div class="inbox__tools"><div class="tabs" role="tablist">${["open", "closed", "spam", "all"].map(s => `<button role="tab" data-status="${s}" class="${s === "open" ? "is-on" : ""}">${s[0].toUpperCase() + s.slice(1)}</button>`).join("")}</div>
      <div class="input-group"><div class="search" style="max-width:none">${ic("search")}<input type="search" placeholder="Search messages…" data-q></div><button class="btn btn--ghost btn--icon" data-refresh title="Check for new messages">${ic("refresh-cw")}</button></div></div>
      <div class="convs" data-convs></div></div>
    <section class="thread" data-thread><div class="inbox__empty">${ic("messages-square")}<p>Choose a conversation.</p><p class="faint" style="font-size:13px;max-width:44ch">Visitors write from the message bubble on the 3D ride and the classic site, or the contact form at the summit. If they leave an email, your reply is sent to them too.</p></div></section></div>`;
  icons();
  const loadList = async () => {
    const r = await api("chat.list", { status: st.status, q: st.q });
    st.list = r.conversations;
    $("[data-convs]").innerHTML = st.list.length ? st.list.map(convItem).join("") : `<div class="empty">${ic("inbox")}<p>${st.q ? "No matches." : st.status === "open" ? "No open conversations — you're all caught up." : "Nothing here."}</p></div>`;
    $$("[data-conv]").forEach(a => a.classList.toggle("is-active", +a.dataset.conv === st.openId));
    icons();
  };
  const loadThread = async (id, quiet) => {
    st.openId = id;
    $("[data-inbox]").classList.toggle("has-thread", !!id);
    $$("[data-conv]").forEach(a => a.classList.toggle("is-active", +a.dataset.conv === id));
    if (!id) return;
    const box = $("[data-thread]");
    const draft = $("[data-reply]", box)?.value || "";
    const r = await api("chat.thread", { id });
    const c = r.conversation, name = c.visitor_name || c.visitor_email || "Visitor";
    const canEmail = !!c.visitor_email && r.mailConfigured;
    const scrolledToEnd = (() => { const m = $(".msgs", box); return !m || m.scrollHeight - m.scrollTop - m.clientHeight < 60; })();
    box.innerHTML = `<div class="thread__head"><button class="btn btn--quiet btn--icon" data-back aria-label="Back to the list">${ic("arrow-left")}</button>
        <div><h3>${esc(name)} ${c.status !== "open" ? `<span class="pill ${c.status === "spam" ? "pill--err" : ""}">${esc(c.status)}</span>` : ""}</h3>
        <div class="meta">${c.visitor_email ? `<a href="mailto:${esc(c.visitor_email)}">${esc(c.visitor_email)}</a>` : `<span>No email left</span>`}<span>${esc({ ride: "3D ride", classic: "Classic site", contact: "Contact form" }[c.source] || c.source)}</span>${c.country ? `<span>${flag(c.country)} ${esc(c.country)}</span>` : ""}<span title="${esc(c.user_agent || "")}">${esc(uaLabel(c.user_agent || ""))}</span><span>Started ${esc(ago(c.created_at))}</span></div></div>
        <div class="actions"><label class="switch switch--sm" title="Let the AI assistant answer in this conversation when you're away"><input type="checkbox" data-ai ${+c.ai_enabled ? "checked" : ""}><i></i><span class="muted" style="font-size:13px">AI</span></label>
          ${c.status === "open" ? `<button class="btn btn--ghost btn--sm" data-status="closed">${ic("check")} Close</button>` : `<button class="btn btn--ghost btn--sm" data-status="open">${ic("rotate-ccw")} Reopen</button>`}
          ${c.status !== "spam" ? `<button class="btn btn--quiet btn--sm" data-status="spam" title="Mark as spam">${ic("shield-alert")}</button>` : ""}
          <button class="btn btn--quiet btn--sm" data-delete title="Delete conversation">${ic("trash-2")}</button></div></div>
      <div class="msgs" data-msgs>${r.messages.map(m => `<div class="msg msg--${m.sender}"><div class="msg__bubble">${esc(m.body)}</div><div class="msg__meta"><span>${m.sender === "admin" ? esc(m.author || "You") : m.sender === "ai" ? "AI assistant" : m.sender === "visitor" ? esc(name) : "System"}</span><span title="${esc(fullTime(m.created_at))}">${esc(ago(m.created_at))}</span>${+m.emailed ? `<span>${ic("mail-check")} emailed</span>` : ""}</div></div>`).join("")}</div>
      <form class="compose" data-compose><textarea data-reply placeholder="Write a reply… (Ctrl + Enter to send)" maxlength="5000"></textarea>
        <div class="compose__bar"><label class="switch switch--sm" ${canEmail ? "" : `title="${c.visitor_email ? "Set up email in Settings → Email to send replies" : "This visitor didn't leave an email"}"`}><input type="checkbox" data-email ${canEmail ? "checked" : "disabled"}><i></i><span class="muted" style="font-size:13px">Also email this reply${c.visitor_email ? ` to ${esc(c.visitor_email)}` : ""}</span></label>
          <span class="faint" style="font-size:12.5px">${c.visitor_seen_at ? `Visitor last checked ${esc(ago(c.visitor_seen_at))}` : ""}</span><button class="btn" type="submit">${ic("send")} Send</button></div></form>`;
    icons();
    $("[data-reply]", box).value = draft;
    const msgs = $("[data-msgs]", box); if (!quiet || scrolledToEnd) msgs.scrollTop = msgs.scrollHeight;
    const conv = st.list.find(x => x.id === id); if (conv) { conv.unread_admin = 0; $(`[data-conv="${id}"]`)?.classList.remove("is-unread"); $(`[data-conv="${id}"] .badge`)?.remove(); }
    $("[data-back]", box).addEventListener("click", () => { location.hash = "#/inbox"; });
    $("[data-ai]", box).addEventListener("change", e => api("chat.ai", { id, on: e.target.checked }).then(() => toast(e.target.checked ? "The assistant may answer here when you're away." : "The assistant won't answer here.")).catch(fail));
    $$("[data-status]", box).forEach(b => b.addEventListener("click", () => busy(b, async () => { await api("chat.status", { id, status: b.dataset.status }); toast({ closed: "Closed.", open: "Reopened.", spam: "Marked as spam." }[b.dataset.status]); await loadList(); await loadThread(id); }).catch(fail)));
    $("[data-delete]", box).addEventListener("click", async () => {
      if (!(await confirmBox("Delete this conversation?", "All its messages will be removed permanently."))) return;
      try { await api("chat.delete", { id }); toast("Deleted."); location.hash = "#/inbox"; } catch (e) { fail(e); }
    });
    const send = () => busy($("button[type=submit]", box), async () => {
      const body = $("[data-reply]", box).value.trim(); if (!body) return;
      try {
        const r2 = await api("chat.reply", { id, body, email: $("[data-email]", box).checked });
        $("[data-reply]", box).value = "";
        toast(r2.emailed ? "Reply sent and emailed." : r2.mailError ? "Reply saved, but the email failed: " + r2.mailError : "Reply sent — they'll see it when they open the message box.", r2.mailError ? "err" : "ok");
        await loadThread(id); loadList().catch(() => {});
      } catch (e) { fail(e); }
    });
    $("[data-compose]", box).addEventListener("submit", e => { e.preventDefault(); send(); });
    $("[data-reply]", box).addEventListener("keydown", e => { if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) { e.preventDefault(); send(); } });
  };
  $$("[data-status]", $(".tabs")).forEach(b => b.addEventListener("click", () => { $$(".tabs button").forEach(x => x.classList.toggle("is-on", x === b)); st.status = b.dataset.status; loadList().catch(fail); }));
  $("[data-q]").addEventListener("input", debounce(e => { st.q = e.target.value.trim(); loadList().catch(fail); }, 300));
  $("[data-refresh]").addEventListener("click", e => busy(e.currentTarget, async () => { await loadList(); if (st.openId) await loadThread(st.openId, true); }).catch(fail));
  await loadList();
  if (openId) await loadThread(openId);
  // gentle refresh while the page is visible: list every 2 minutes, open thread every 60 s
  let n = 0;
  const timer = setInterval(() => {
    if (document.hidden) return;
    n++;
    if (st.openId && !$("[data-reply]")?.value) loadThread(st.openId, true).catch(() => {});
    if (n % 2 === 0) loadList().catch(() => {});
  }, 60000);
  S.cleanup = () => clearInterval(timer);
}

/* =========================================================
   Visitors (analytics)
   ========================================================= */
async function viewAnalytics(days = 30) {
  setTitle("Visitors");
  const a = await api("analytics", { days });
  const t = a.totals;
  const list = (title, rows, fmt = x => x) => { const max = Math.max(1, ...rows.map(r => +r.n)); return `<div class="card"><h3>${esc(title)}</h3><div class="toplist" style="margin-top:10px">${rows.length ? rows.map(r => `<div style="--w:${(r.n / max) * 100}%"><span>${esc(fmt(r.name))}</span><b>${fmtNum(r.n)}</b></div>`).join("") : `<p class="muted" style="margin:0">No data yet.</p>`}</div></div>`; };
  const destName = id => (S.data.sources.destinations || []).find(d => d.value === id)?.label || id;
  $("#view").innerHTML = `<div class="page"><div class="page__head"><div><h2>Visitors</h2><p>Private, cookie-free statistics: no IP addresses are stored and nobody is tracked across days.</p></div>
      <div class="actions"><div class="tabs">${[7, 30, 90].map(d => `<button data-days="${d}" class="${d === days ? "is-on" : ""}">${d} days</button>`).join("")}</div></div></div>
    <div class="grid grid--stats" style="margin-bottom:16px">
      <div class="stat"><b>${fmtNum(t.views)}</b><span>${ic("eye")}page views</span></div><div class="stat"><b>${fmtNum(t.visitors)}</b><span>${ic("users")}visits</span></div>
      <div class="stat"><b>${fmtNum(t.projects)}</b><span>${ic("folder-open")}projects opened</span></div><div class="stat"><b>${fmtNum(t.chats + t.contacts)}</b><span>${ic("message-circle")}messages started</span></div>
      <div class="stat"><b>${fmtNum(t.resume)}</b><span>${ic("file-down")}resume downloads</span></div>
      <div class="stat"><b>${fmtNum(t.appInstalls || 0)}</b><span>${ic("download")}app installs</span></div><div class="stat"><b>${fmtNum(t.appOpens || 0)}</b><span>${ic("smartphone")}app opens</span></div></div>
    <div class="card"><div class="card__head"><h3>Daily</h3><div class="legend" style="margin-left:auto"><span style="--c:rgba(244,196,95,.75)">Page views</span><span style="--c:#8fb3ff">Visits</span></div></div>${chartSvg(a.daily, 240)}</div>
    <div class="grid grid--3" style="margin-top:16px">${list("Stops reached", a.stops, destName)}${list("Projects opened", a.projects)}${list("Billboards clicked", a.boards)}
      ${list("Where visitors come from", a.referrers)}${list("Countries", a.countries, c => `${flag(c)} ${c}`)}${list("Devices", a.devices, d => d[0].toUpperCase() + d.slice(1))}
      ${list("Links followed", a.outbound)}${list("Site", a.sites, s => (s === "ride" ? "3D ride" : "Classic site"))}</div></div>`;
  icons();
  $$("[data-days]").forEach(b => b.addEventListener("click", () => viewAnalytics(+b.dataset.days).catch(fail)));
}

/* =========================================================
   Assistant — what visitors ask
   ========================================================= */
async function viewQuestions(filter = "") {
  setTitle("Visitor questions", "Assistant");
  const BY = { builtin: ["Instant answer", "pill--ok"], ai: ["AI answer", "pill--blue"], none: ["Didn't know", "pill--warn"] };
  let data = await api("assistant.questions", { filter });
  const draw = () => {
    const c = data.counts, rows = data.rows;
    $("#view").innerHTML = `<div class="page"><div class="page__head"><div><h2>Visitor questions</h2><p>What people ask the assistant — anonymous: no names, IP addresses or cookies. Teach it an answer for anything it didn't know.</p></div>
        <div class="actions"><a class="btn btn--ghost" href="#/settings/assistant">${ic("settings")} Settings</a><a class="btn btn--ghost" href="#/r/assistant_answers">${ic("message-square-text")} Custom answers</a></div></div>
      ${data.logging ? "" : `<div class="alert alert--info" style="margin-bottom:16px">${ic("info")}<div>Saving questions is switched off in <a href="#/settings/assistant">Assistant settings</a>.</div></div>`}
      <div class="grid grid--stats" style="margin-bottom:16px">
        <div class="stat"><b>${fmtNum(c.today)}</b><span>${ic("message-circle-question")}today</span></div><div class="stat"><b>${fmtNum(c.week)}</b><span>${ic("calendar")}last 7 days</span></div>
        <div class="stat"><b>${fmtNum(c.month)}</b><span>${ic("calendar-range")}last 30 days</span></div><div class="stat"><b>${fmtNum(c.unanswered)}</b><span>${ic("circle-help")}didn't know (30 days)</span></div>
        <div class="stat"><b>${data.ai.ready ? `${fmtNum(data.ai.used)}${data.ai.cap ? ` / ${fmtNum(data.ai.cap)}` : ""}` : "off"}</b><span>${ic("sparkles")}AI answers today</span></div></div>
      <div class="card"><div class="card__head"><div class="tabs">${[["", "All"], ["none", "Didn't know"], ["ai", "AI"], ["builtin", "Instant"]].map(([k, l]) => `<button data-filter="${k}" class="${k === filter ? "is-on" : ""}" style="white-space:nowrap">${l}</button>`).join("")}</div>
        <div class="actions">${rows.length ? `<button class="btn btn--quiet btn--sm" data-clear>${ic("trash-2")} Clear all</button>` : ""}</div></div>
        ${rows.length ? `<div class="table-wrap"><table class="table"><thead><tr><th>Question</th><th>Answer</th><th>Site</th><th>When</th><th></th></tr></thead><tbody>${rows.map(r => `<tr data-id="${r.id}">
          <td style="max-width:520px;white-space:normal">${esc(r.question)}</td><td><span class="pill ${BY[r.answered_by][1]}">${BY[r.answered_by][0]}</span></td>
          <td class="muted">${r.site === "classic" ? "Classic" : "3D ride"}</td><td class="muted" title="${esc(fullTime(r.created_at))}">${esc(ago(r.created_at))}</td>
          <td class="actions"><button class="btn btn--quiet btn--sm" data-teach title="Teach the assistant an answer">${ic("graduation-cap")} Teach</button><button class="btn btn--quiet btn--sm btn--icon" data-del aria-label="Delete">${ic("x")}</button></td></tr>`).join("")}</tbody></table></div>`
        : `<div class="empty">${ic("message-circle-question")}<p>${filter ? "Nothing here." : "No questions yet — they appear here as visitors use the assistant."}</p></div>`}</div></div>`;
    icons();
    $$("[data-filter]").forEach(b => b.addEventListener("click", () => viewQuestions(b.dataset.filter).catch(fail)));
    $("[data-clear]")?.addEventListener("click", async () => {
      if (!(await confirmBox("Clear all questions?", "Every saved visitor question is removed. This can't be undone."))) return;
      try { data = await api("assistant.questions.delete", { all: 1, filter }); draw(); toast("Cleared."); } catch (e) { fail(e); }
    });
    $("#view table")?.addEventListener("click", async e => {
      const tr = e.target.closest("tr[data-id]"); if (!tr) return;
      const row = data.rows.find(r => String(r.id) === tr.dataset.id); if (!row) return;
      if (e.target.closest("[data-teach]")) { S.prefill = { res: "assistant_answers", values: { question: row.question.slice(0, 255), visible: 1 } }; location.hash = "#/r/assistant_answers/new"; }
      if (e.target.closest("[data-del]")) { try { data = await api("assistant.questions.delete", { id: row.id, filter }); draw(); } catch (err) { fail(err); } }
    });
  };
  draw();
}

/* =========================================================
   Media library
   ========================================================= */
async function viewMedia() {
  setTitle("Media library");
  $("#view").innerHTML = `<div class="page"><div class="page__head"><div><h2>Media library</h2><p>Images for projects, your portrait and share image — and your resume PDF.</p></div></div>
    <label class="drop" data-drop>${ic("upload-cloud")}<div><b>Drop files here</b> or <u>browse</u> — images up to 6 MB, PDFs up to 10 MB</div><input type="file" multiple accept="image/*,application/pdf" hidden data-file></label>
    <div class="mediagrid" data-grid></div></div>`;
  icons();
  let items = [];
  const draw = () => { $("[data-grid]").innerHTML = items.length ? items.map(mediaCard).join("") : `<div class="empty" style="grid-column:1/-1">${ic("image")}<p>No files yet.</p></div>`; icons(); };
  const load = async () => { items = (await api("media.list")).media; draw(); };
  wireUpload($("#view"), load);
  $("[data-grid]").addEventListener("click", e => {
    const b = e.target.closest("[data-media]"); if (!b) return;
    const x = items.find(i => String(i.id) === b.dataset.media), img = x.mime.startsWith("image/");
    const m = modal({ title: x.filename, wide: img, body: `${img ? `<img src="${esc(siteUrl(x.path))}" alt="" style="max-width:100%;max-height:60vh;border-radius:12px;display:block;margin:auto">` : `<p>${ic("file-text")} PDF · ${bytes(x.size_bytes)}</p>`}
        <dl class="kv"><dt>Path</dt><dd><code>${esc(x.path)}</code></dd><dt>Size</dt><dd>${bytes(x.size_bytes)}${x.width ? ` · ${x.width} × ${x.height}px` : ""}</dd><dt>Uploaded</dt><dd>${esc(fullTime(x.created_at))}${x.uploader ? " by " + esc(x.uploader) : ""}</dd></dl>`,
      actions: `<button class="btn btn--danger" data-del>${ic("trash-2")} Delete</button><span style="flex:1"></span><a class="btn btn--ghost" href="${esc(siteUrl(x.path))}" target="_blank" rel="noopener">Open</a><button class="btn" data-copy>${ic("copy")} Copy path</button>` });
    $("[data-copy]", m.el).addEventListener("click", () => copy(x.path, "Path copied — paste it into any image or file field."));
    $("[data-del]", m.el).addEventListener("click", async () => {
      if (!(await confirmBox("Delete this file?", "Anything still using it will show a broken image."))) return;
      try { await api("media.delete", { id: x.id }); m.close(); toast("Deleted."); load(); } catch (err) { fail(err); }
    });
  });
  await load();
}

/* =========================================================
   API keys
   ========================================================= */
async function viewKeys() {
  setTitle("API keys");
  $("#view").innerHTML = `<div class="page"><div class="page__head"><div><h2>API keys</h2><p>Keys are encrypted with your site's secret key before they're stored in MySQL. Private keys never leave the server; only keys marked <b>public</b> are published with the site (for browser keys such as a maps key).</p></div>
    <div class="actions"><button class="btn" data-add>${ic("plus")} Add a key</button></div></div><div class="card"><div class="table-wrap" data-table></div></div>
    <div class="alert alert--info" style="margin-top:16px">${ic("info")}<div>The portfolio assistant uses the key named in <a href="#/settings/assistant">Assistant</a> (default <code>assistant-ai</code>); the message box's away-replies use the one in <a href="#/settings/chat">Messages &amp; contact</a> (default <code>chat-ai</code>).</div></div></div>`;
  icons();
  let keys = [];
  const load = async () => {
    keys = (await api("keys.list")).keys;
    $("[data-table]").innerHTML = keys.length ? `<table class="table"><thead><tr><th>Name</th><th>Provider</th><th>Key</th><th>Visibility</th><th>Last used</th><th></th></tr></thead><tbody>${keys.map(k => `<tr><td><b class="mono">${esc(k.name)}</b>${k.notes ? `<br><small class="muted">${esc(k.notes)}</small>` : ""}</td><td>${esc(k.provider || "—")}</td><td class="mono">${esc(k.key_hint || "")}</td><td>${+k.is_public ? `<span class="pill pill--warn">Public</span>` : `<span class="pill pill--ok">Private</span>`}</td><td class="muted">${k.last_used_at ? esc(ago(k.last_used_at)) : "Never"}</td><td class="actions"><button class="btn btn--quiet btn--sm" data-edit="${k.id}">${ic("pencil")}</button><button class="btn btn--quiet btn--sm" data-del="${k.id}">${ic("trash-2")}</button></td></tr>`).join("")}</tbody></table>` : `<div class="empty">${ic("key-round")}<p>No keys yet.</p></div>`;
    icons();
  };
  const edit = k => {
    const m = modal({ title: k ? `Edit ${k.name}` : "Add an API key", body: `<div class="fields">
      <div class="field"><label>Name</label><input data-v="name" value="${esc(k?.name || "chat-ai")}" spellcheck="false"><small class="help">Lowercase, e.g. chat-ai</small><span class="err" data-err="name"></span></div>
      <div class="field"><label>Provider</label><input data-v="provider" value="${esc(k?.provider || "")}" placeholder="Anthropic, OpenAI, Google…"></div>
      <div class="field field--wide"><label>Key ${k ? `<span class="opt">leave empty to keep ${esc(k.key_hint)}</span>` : ""}</label><input data-v="value" type="password" autocomplete="off" spellcheck="false"><span class="err" data-err="value"></span></div>
      <div class="field field--wide"><label>Notes</label><input data-v="notes" value="${esc(k?.notes || "")}"></div>
      <div class="field field--wide"><label class="switch"><input type="checkbox" data-v="is_public" ${+k?.is_public ? "checked" : ""}><i></i><span>Public — publish this key with the site</span></label><small class="help">Only for keys that are designed to be used in browsers. Never make an AI or email key public.</small></div></div>`,
      actions: `<button class="btn btn--ghost" data-close>Cancel</button><button class="btn" data-save>${ic("lock")} Save encrypted</button>` });
    $("[data-save]", m.el).addEventListener("click", e => busy(e.currentTarget, async () => {
      const v = Object.fromEntries($$("[data-v]", m.el).map(i => [i.dataset.v, i.type === "checkbox" ? i.checked : i.value]));
      $$("[data-err]", m.el).forEach(x => (x.textContent = ""));
      try { await api("keys.save", { id: k?.id || null, ...v }); m.close(); toast("Key saved (encrypted)."); load(); }
      catch (err) { if (err.fields) for (const [f, msg] of Object.entries(err.fields)) { const x = $(`[data-err="${f}"]`, m.el); if (x) x.textContent = msg; } else fail(err); }
    }));
  };
  $("[data-add]").addEventListener("click", () => edit(null));
  $("[data-table]").addEventListener("click", async e => {
    const ed = e.target.closest("[data-edit]"), del = e.target.closest("[data-del]");
    if (ed) edit(keys.find(k => k.id == ed.dataset.edit));
    if (del) { const k = keys.find(x => x.id == del.dataset.del); if (await confirmBox(`Delete ${k.name}?`, "Anything that uses this key stops working until you add it again.")) { try { await api("keys.delete", { id: k.id }); toast("Deleted."); load(); } catch (err) { fail(err); } } }
  });
  await load();
}

/* =========================================================
   Users
   ========================================================= */
async function viewUsers() {
  setTitle("Users");
  $("#view").innerHTML = `<div class="page"><div class="page__head"><div><h2>Users</h2><p><b>Editors</b> manage content, messages and media. <b>Admins</b> also change settings, email and publishing. <b>Super admins</b> also manage users, security, API keys and the activity log.</p></div>
    <div class="actions"><button class="btn" data-add>${ic("user-plus")} Invite someone</button></div></div><div class="card"><div class="table-wrap" data-table></div></div></div>`;
  icons();
  let users = [];
  const load = async () => {
    users = (await api("users.list")).users;
    const me = S.data.user.id;
    $("[data-table]").innerHTML = `<table class="table"><thead><tr><th>Name</th><th>Role</th><th>Status</th><th>2-step</th><th>Last active</th><th></th></tr></thead><tbody>${users.map(u => {
      const locked = u.locked_until && parseTime(u.locked_until) > new Date();
      return `<tr><td><b>${esc(u.name)}</b>${u.id === me ? ` <span class="pill pill--gold">You</span>` : ""}<br><small class="muted">${esc(u.email)}</small></td><td><span class="pill ${u.role === "super_admin" ? "pill--gold" : u.role === "admin" ? "pill--blue" : ""}">${esc(S.data.roles[u.role])}</span></td>
        <td>${u.status === "active" ? (locked ? `<span class="pill pill--warn">Locked</span>` : `<span class="pill pill--ok">Active</span>`) : `<span class="pill pill--err">Disabled</span>`}</td><td>${+u.totp_enabled ? `<span class="pill pill--ok">On</span>` : `<span class="pill">Off</span>`}</td>
        <td class="muted">${u.last_seen_at ? esc(ago(u.last_seen_at)) : u.last_login_at ? esc(ago(u.last_login_at)) : "Never signed in"}</td>
        <td class="actions"><button class="btn btn--quiet btn--sm" data-edit="${u.id}" title="Edit">${ic("pencil")}</button>${locked ? `<button class="btn btn--quiet btn--sm" data-unlock="${u.id}" title="Unlock">${ic("unlock")}</button>` : ""}<button class="btn btn--quiet btn--sm" data-reset="${u.id}" title="Send a password reset link">${ic("key")}</button>${u.id !== me ? `<button class="btn btn--quiet btn--sm" data-del="${u.id}" title="Delete">${ic("trash-2")}</button>` : ""}</td></tr>`;
    }).join("")}</tbody></table>`;
    icons();
  };
  const showLink = (title, link, emailed, err) => modal({ title, body: emailed ? `<div class="alert alert--ok">${ic("mail-check")}<div>Email sent. The link works ${title.includes("Invite") ? "for 72 hours" : "for 60 minutes"}.</div></div>` : `<div class="alert">${ic("alert-triangle")}<div>The email couldn't be sent${err ? ` (${esc(err)})` : ""}. Share this one-time link privately instead:</div></div><div class="secret">${esc(link)}</div>`, actions: emailed ? `<button class="btn" data-close>Done</button>` : `<button class="btn btn--ghost" data-close>Close</button><button class="btn" data-copy-link>${ic("copy")} Copy link</button>` })
    .el.querySelector("[data-copy-link]")?.addEventListener("click", () => copy(link, "Link copied."));
  const edit = u => {
    const roles = Object.entries(S.data.roles);
    const m = modal({ title: u ? `Edit ${u.name}` : "Invite someone", body: `<div class="fields">
      <div class="field"><label>Name</label><input data-v="name" value="${esc(u?.name || "")}"><span class="err" data-err="name"></span></div>
      <div class="field"><label>Email</label><input data-v="email" type="email" value="${esc(u?.email || "")}"><span class="err" data-err="email"></span></div>
      <div class="field"><label>Role</label><select data-v="role">${roles.map(([k, l]) => `<option value="${k}" ${(u?.role || "editor") === k ? "selected" : ""}>${esc(l)}</option>`).join("")}</select><span class="err" data-err="role"></span></div>
      ${u ? `<div class="field"><label>Status</label><select data-v="status"><option value="active" ${u.status === "active" ? "selected" : ""}>Active</option><option value="disabled" ${u.status === "disabled" ? "selected" : ""}>Disabled</option></select><span class="err" data-err="status"></span></div>` : ""}</div>
      ${u ? "" : `<p class="muted" style="margin:0">They'll get an email with a link to choose their password${S.data.mailConfigured ? "" : " — email isn't set up, so you'll get the link to share instead"}.</p>`}`,
      actions: `<button class="btn btn--ghost" data-close>Cancel</button><button class="btn" data-save>${u ? "Save" : "Send invite"}</button>` });
    $("[data-save]", m.el).addEventListener("click", e => busy(e.currentTarget, async () => {
      const v = Object.fromEntries($$("[data-v]", m.el).map(i => [i.dataset.v, i.value]));
      $$("[data-err]", m.el).forEach(x => (x.textContent = ""));
      try {
        const r = await api("users.save", { id: u?.id || null, status: "active", ...v });
        m.close(); toast(u ? "Saved." : "Invited."); load();
        if (!u && r.invite) showLink("Invite sent", r.invite.url, r.invite.emailed, r.invite.error);
      } catch (err) { if (err.fields) for (const [f, msg] of Object.entries(err.fields)) { const x = $(`[data-err="${f}"]`, m.el); if (x) x.textContent = msg; } else fail(err); }
    }));
  };
  $("[data-add]").addEventListener("click", () => edit(null));
  $("[data-table]").addEventListener("click", async e => {
    const b = e.target.closest("button"); if (!b) return;
    const u = users.find(x => String(x.id) === (b.dataset.edit || b.dataset.reset || b.dataset.unlock || b.dataset.del));
    try {
      if (b.dataset.edit) edit(u);
      if (b.dataset.unlock) { await api("users.unlock", { id: u.id }); toast("Unlocked."); load(); }
      if (b.dataset.reset && await confirmBox(`Reset ${u.name}'s password?`, "They'll get a one-time link to choose a new password, and their “remember me” devices are signed out.", { ok: "Send link", danger: false })) { const r = await api("users.reset", { id: u.id }); showLink("Password reset", r.link.url, r.link.emailed, r.link.error); }
      if (b.dataset.del && await confirmBox(`Delete ${u.name}?`, "They lose access immediately. Their past activity stays in the log.")) { await api("users.delete", { id: u.id }); toast("Deleted."); load(); }
    } catch (err) { fail(err); }
  });
  await load();
}

/* =========================================================
   Activity log
   ========================================================= */
const ACTIONS = { login: "Signed in", logout: "Signed out", create: "Created", update: "Updated", delete: "Deleted", reorder: "Reordered", toggle: "Switched", publish: "Published", settings_save: "Changed settings", export: "Downloaded a backup",
  password_change: "Changed password", password_reset_email: "Reset password (email link)", password_reset_recovery_code: "Reset password (recovery code)", password_set_invite: "Accepted invite", password_reset_requested: "Asked for a reset link", invite_sent: "Invite sent",
  account_locked: "Account locked", "2fa_enabled": "Turned on 2-step verification", "2fa_disabled": "Turned off 2-step verification", recovery_codes_generated: "New recovery codes", recovery_code_used: "Used a recovery code", sessions_revoked: "Signed out devices",
  key_create: "Added an API key", key_update: "Updated an API key", key_delete: "Deleted an API key", media_upload: "Uploaded a file", media_delete: "Deleted a file", user_create: "Added a user", user_update: "Updated a user", user_delete: "Deleted a user", user_unlock: "Unlocked a user",
  chat_reply: "Replied to a message", chat_closed: "Closed a conversation", chat_open: "Reopened a conversation", chat_spam: "Marked spam", chat_delete: "Deleted a conversation", mail_test: "Sent a test email", ai_error: "AI assistant error", installed: "Installed the site", account_update: "Updated account" };
async function viewAudit(tab = "activity") {
  setTitle("Activity log");
  const r = await api("audit.list");
  $("#view").innerHTML = `<div class="page"><div class="page__head"><div><h2>Activity log</h2><p>Every change and sign-in, newest first.</p></div><div class="actions"><div class="tabs"><button data-tab="activity" class="${tab === "activity" ? "is-on" : ""}">Changes</button><button data-tab="logins" class="${tab === "logins" ? "is-on" : ""}">Sign-ins</button></div></div></div>
    <div class="card"><div class="table-wrap">${tab === "activity"
      ? `<table class="table"><thead><tr><th>When</th><th>Who</th><th>What</th><th>Item</th><th>IP</th></tr></thead><tbody>${r.entries.map(e => `<tr><td class="muted" title="${esc(fullTime(e.created_at))}">${esc(ago(e.created_at))}</td><td>${esc(e.name || "System")}</td><td>${esc(ACTIONS[e.action] || e.action)}${e.details && e.details !== "null" ? `<br><small class="faint mono">${esc(String(e.details).slice(0, 120))}</small>` : ""}</td><td class="muted">${esc([e.entity, e.entity_id].filter(Boolean).join(" #"))}</td><td class="mono faint">${esc(e.ip || "")}</td></tr>`).join("")}</tbody></table>`
      : `<table class="table"><thead><tr><th>When</th><th>Email</th><th>Result</th><th>IP</th><th>Device</th></tr></thead><tbody>${r.logins.map(l => `<tr><td class="muted" title="${esc(fullTime(l.created_at))}">${esc(ago(l.created_at))}</td><td>${esc(l.email || "—")}</td><td>${+l.success ? `<span class="pill pill--ok">${esc(humanReason(l.reason))}</span>` : `<span class="pill pill--err">${esc(humanReason(l.reason))}</span>`}</td><td class="mono faint">${esc(l.ip || "")}</td><td class="muted">${esc(uaLabel(l.user_agent || ""))}</td></tr>`).join("")}</tbody></table>`}</div></div></div>`;
  icons();
  $$("[data-tab]").forEach(b => b.addEventListener("click", () => viewAudit(b.dataset.tab).catch(fail)));
}

/* =========================================================
   My account: profile, password, 2-step verification,
   recovery codes and signed-in devices
   ========================================================= */
function strength(pw) {
  let s = 0; if (pw.length >= 10) s++; if (pw.length >= 14) s++; if (/[a-z]/.test(pw) && /[A-Z]/.test(pw)) s++; if (/\d/.test(pw)) s++; if (/[^a-zA-Z\d]/.test(pw)) s++;
  return [[0, "#ff6363", "Too short"], [1, "#ff6363", "Weak"], [2, "#f5a524", "Fair"], [3, "#f5a524", "Good"], [4, "#3ecf8e", "Strong"], [5, "#3ecf8e", "Very strong"]][s];
}
function showCodes(codes) {
  const text = codes.join("\n");
  const m = modal({ title: "Your recovery codes", body: `<p>Each code works <b>once</b> — to finish signing in without your phone, or to reset your password if email isn't working. Store them somewhere safe (a password manager is ideal). They won't be shown again.</p><div class="codes">${codes.map(c => `<code>${esc(c)}</code>`).join("")}</div>`,
    actions: `<button class="btn btn--ghost" data-dl>${ic("download")} Download</button><button class="btn btn--ghost" data-cp>${ic("copy")} Copy</button><button class="btn" data-close>I've saved them</button>` });
  $("[data-cp]", m.el).addEventListener("click", () => copy(text, "Codes copied."));
  $("[data-dl]", m.el).addEventListener("click", () => download("kk-admin-recovery-codes.txt", `Recovery codes for ${location.host} admin (${S.data.user.email})\nEach code works once.\n\n${text}\n`));
}
async function viewAccount() {
  setTitle("My account");
  const a = await api("account.get"), u = a.user;
  $("#view").innerHTML = `<div class="page"><div class="page__head"><div><h2>My account</h2><p>Signed in as ${esc(u.email)} · ${esc(S.data.roles[u.role])}${u.last_login_at ? ` · last sign-in ${esc(ago(u.last_login_at))}${u.last_login_ip ? " from " + esc(u.last_login_ip) : ""}` : ""}</p></div></div>
    ${+u.must_change_password ? `<div class="alert" style="margin-bottom:16px">${ic("key")}<div>Please choose a new password before you continue.</div></div>` : ""}
    <div class="grid grid--2">
      <div class="card"><h3>Profile</h3><div class="fields" style="margin-top:14px" data-profile>
        <div class="field field--wide"><label>Name</label><input data-v="name" value="${esc(u.name)}"><span class="err" data-err="name"></span></div>
        <div class="field field--wide"><label>Email (for sign-in and resets)</label><input data-v="email" type="email" value="${esc(u.email)}"><span class="err" data-err="email"></span></div>
        <div class="field field--wide" data-pw-wrap hidden><label>Current password (needed to change your email)</label><input data-v="password" type="password" autocomplete="current-password"><span class="err" data-err="password"></span></div></div>
        <div style="margin-top:14px"><button class="btn" data-save-profile>Save profile</button></div></div>
      <div class="card"><h3>Password</h3><div class="fields" style="margin-top:14px" data-pass>
        ${+u.must_change_password ? "" : `<div class="field field--wide"><label>Current password</label><input data-v="current" type="password" autocomplete="current-password"><span class="err" data-err="current"></span></div>`}
        <div class="field field--wide"><label>New password</label><input data-v="new" type="password" autocomplete="new-password"><div class="strength"><i data-meter></i></div><small class="help" data-meter-text>10+ characters — mix upper and lower case, numbers and symbols, or use a long passphrase.</small><span class="err" data-err="new"></span></div>
        <div class="field field--wide"><label>Repeat new password</label><input data-v="again" type="password" autocomplete="new-password"><span class="err" data-err="again"></span></div></div>
        <div style="margin-top:14px"><button class="btn" data-save-pass>Change password</button></div></div>
      <div class="card" data-2fa><h3>Two-step verification</h3>${+u.totp_enabled
        ? `<p><span class="pill pill--ok">On</span> You enter a code from your authenticator app after your password.</p><button class="btn btn--danger" data-2fa-off>Turn off</button>`
        : `<p class="muted">Protect your admin with a 6-digit code from an authenticator app (Google Authenticator, Microsoft Authenticator, 1Password, Authy…).</p><button class="btn" data-2fa-on>${ic("smartphone")} Set up</button>`}</div>
      <div class="card"><h3>Recovery codes</h3><p class="muted">You have <b>${u.recoveryLeft}</b> unused code${u.recoveryLeft === 1 ? "" : "s"}. Use one at <a href="forgot.php?with=code">Forgot password → use a recovery code</a> if you lose access to your email or phone.</p><button class="btn btn--ghost" data-codes>${ic("refresh-cw")} Generate new codes</button></div>
    </div>
    <div class="card" style="margin-top:16px"><div class="card__head"><h3>Devices that stay signed in</h3><div class="actions">${a.sessions.length ? `<button class="btn btn--ghost btn--sm" data-revoke-all>Sign out all</button>` : ""}</div></div>
      <p class="muted" style="margin-top:0">Devices where you ticked “Keep me signed in”. Changing your password signs them all out.</p>
      ${a.sessions.length ? `<div class="table-wrap"><table class="table"><tbody>${a.sessions.map(s => `<tr><td>${ic(/iPhone|Android/.test(s.user_agent || "") ? "smartphone" : "monitor")} ${esc(uaLabel(s.user_agent || ""))}</td><td class="mono faint">${esc(s.ip || "")}</td><td class="muted">Last used ${esc(ago(s.last_used_at || s.created_at))}</td><td class="muted">Expires ${esc(ago(s.expires_at)).replace(" ago", "")}</td><td class="actions"><button class="btn btn--quiet btn--sm" data-revoke="${s.id}">Sign out</button></td></tr>`).join("")}</tbody></table></div>` : `<p class="faint">None.</p>`}</div></div>`;
  icons();
  const vals = sel => Object.fromEntries($$(`${sel} [data-v]`).map(i => [i.dataset.v, i.value]));
  const showErr = (sel, fields) => { $$(`${sel} [data-err]`).forEach(x => (x.textContent = "")); for (const [k, m] of Object.entries(fields || {})) { const x = $(`${sel} [data-err="${k}"]`); if (x) x.textContent = m; } };
  $("[data-profile] [data-v=email]").addEventListener("input", e => { $("[data-pw-wrap]").hidden = e.target.value.trim().toLowerCase() === u.email; });
  $("[data-save-profile]").addEventListener("click", e => busy(e.currentTarget, async () => {
    showErr("[data-profile]");
    try { await api("account.save", vals("[data-profile]")); toast("Profile saved."); S.data.user.name = $("[data-profile] [data-v=name]").value; S.data.user.email = $("[data-profile] [data-v=email]").value; renderShell(); markNav("account"); viewAccount(); }
    catch (err) { err.fields ? showErr("[data-profile]", err.fields) : fail(err); }
  }));
  const meter = () => { const [w, c, t] = strength($("[data-pass] [data-v=new]").value); const m = $("[data-meter]"); m.style.setProperty("--w", (w / 5) * 100 + "%"); m.style.setProperty("--c", c); $("[data-meter-text]").textContent = $("[data-pass] [data-v=new]").value ? t : "10+ characters — mix upper and lower case, numbers and symbols, or use a long passphrase."; };
  $("[data-pass] [data-v=new]").addEventListener("input", meter);
  $("[data-save-pass]").addEventListener("click", e => busy(e.currentTarget, async () => {
    const v = vals("[data-pass]"); showErr("[data-pass]");
    if (v.new !== v.again) return showErr("[data-pass]", { again: "The passwords don't match." });
    try { await api("account.password", v); toast("Password changed. Other devices were signed out."); viewAccount(); }
    catch (err) { err.fields ? showErr("[data-pass]", err.fields) : fail(err); }
  }));
  $("[data-2fa-on]")?.addEventListener("click", e => busy(e.currentTarget, async () => {
    const r = await api("account.2fa.begin");
    let qr = "";
    try { const q = window.qrcode(0, "M"); q.addData(r.uri); q.make(); qr = q.createSvgTag({ cellSize: 4, margin: 2, scalable: true }); } catch { qr = `<p class="muted" style="color:#333;font-size:12px">QR unavailable — type the key instead.</p>`; }
    const m = modal({ title: "Set up two-step verification", body: `<div class="qr"><div class="qr__img">${qr}</div><div><p>1. Scan this with your authenticator app, or type the key:</p><div class="secret">${esc(r.secret.replace(/(.{4})/g, "$1 ").trim())}</div></div></div>
      <div class="field field--wide"><label for="totp">2. Enter the 6-digit code it shows</label><input id="totp" inputmode="numeric" autocomplete="one-time-code" maxlength="7" placeholder="123456"><span class="err" data-err></span></div>`,
      actions: `<button class="btn btn--ghost" data-close>Cancel</button><button class="btn" data-ok>Turn on</button>` });
    const go = () => busy($("[data-ok]", m.el), async () => {
      try { const res = await api("account.2fa.enable", { code: $("#totp", m.el).value }); m.close(); toast("Two-step verification is on."); if (res.codes) showCodes(res.codes); viewAccount(); }
      catch (err) { $("[data-err]", m.el).textContent = err.fields?.code || err.message; }
    });
    $("[data-ok]", m.el).addEventListener("click", go);
    $("#totp", m.el).addEventListener("keydown", ev => { if (ev.key === "Enter") go(); });
  }).catch(fail));
  $("[data-2fa-off]")?.addEventListener("click", async () => {
    const pw = await askPassword("Turn off two-step verification?", "Your account will be protected by your password only.");
    if (!pw) return;
    try { await api("account.2fa.disable", { password: pw }); toast("Two-step verification is off."); viewAccount(); } catch (err) { fail(err.fields?.password ? new Error(err.fields.password) : err); }
  });
  $("[data-codes]").addEventListener("click", async () => {
    const pw = await askPassword("Generate new recovery codes?", "Your old codes stop working.");
    if (!pw) return;
    try { const r = await api("account.recovery", { password: pw }); showCodes(r.codes); viewAccount(); } catch (err) { fail(err.fields?.password ? new Error(err.fields.password) : err); }
  });
  $$("[data-revoke]").forEach(b => b.addEventListener("click", () => api("account.revoke", { id: b.dataset.revoke }).then(() => { toast("Signed out that device."); viewAccount(); }).catch(fail)));
  $("[data-revoke-all]")?.addEventListener("click", () => api("account.revoke", { id: "all" }).then(() => { toast("Signed out all remembered devices."); viewAccount(); }).catch(fail));
}

/* =========================================================
   Start
   ========================================================= */
async function start() {
  try {
    S.data = await api("boot");
  } catch (e) {
    $("[data-boot]").innerHTML = `<p>${esc(e.message)}</p><a class="btn" href="login.php">Sign in</a>`;
    return;
  }
  $("[data-boot]").remove();
  $("[data-app]").hidden = false;
  renderShell();
  if (S.data.lastPublish) setPublished({ at: (S.data.lastPublish.created_at || "").replace(" ", "T") + "Z" });
  if (+S.data.user.must_change_password && !location.hash.startsWith("#/account")) location.hash = "#/account";
  await route();
  // keep the unread badge and "live" time fresh without hammering free hosting
  setInterval(() => {
    if (document.hidden) return;
    if (S.publish?.at) setPublished(S.publish);
    if (can("messages") && !S.route.startsWith("inbox")) api("chat.unread").catch(() => {});
  }, 120000);
}
start();
