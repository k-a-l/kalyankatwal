/* =========================================================
   Published content → the site.
   The admin publishes one JSON snapshot (data/content.json).
   index.php inlines it into the page; otherwise it's fetched.
   It is merged into the built-in defaults in config.js, so the
   site still works (with those defaults) if anything fails.
   ========================================================= */
import * as C from "./config.js";

const WORLD_DEFAULTS = {
  bikeStyle: "auto", bikePaint: "#1d3f6e", bikeTrim: "#d9dde3", dirtPaint: "#e8641c", riderAccent: "#3d7bff",
  season: "monsoon", weather: "auto", timeMode: "journey", fixedHour: 10, cruiseKmh: 75, dwell: 15,
  animals: true, yeti: true, mist: true, sand: true, title3d: true, introTitle: "", camera: "auto",
};

/** Everything that isn't portfolio content: theme, world behaviour, boards, messages, banner… */
export const SITE = {
  loaded: false, base: "", site: "ride",
  theme: null, world: { ...WORLD_DEFAULTS }, boards: null,
  chat: { enabled: false, contact: false }, assistant: null, announcement: { enabled: false }, analytics: { enabled: false },
  classic: null, seo: null, keys: {}, publishedAt: null,
};

/** The assistant's defaults (same as the admin's), for content published before the assistant existed. */
const ASSISTANT_DEFAULTS = {
  enabled: true, name: "Saathi", subtitle: "Your guide to {first}'s work", avatar: "", pronoun: "he",
  greeting: "Namaste! I'm {bot}, {first}'s assistant. Ask me anything about {first}'s work, skills and projects — or how to get in touch.",
  suggestions: ["Who is {first}?", "Show me the projects", "What's the tech stack?", "Available for work?", "How do I get in touch?"],
  fallback: "I don't know that one — it isn't in {first}'s portfolio. Ask {first} directly and you'll get a real answer.",
  ride: true, classic: true, nudge: true, log: true, ai: false, aiMode: "smart", answers: [],
  skin: "gold", ridePosition: "bottom-right", classicPosition: "bottom-right", hideRiding: true, fabLabel: "Ask {bot}",
};

const isHex = v => typeof v === "string" && /^#[0-9a-f]{6}$/i.test(v);
const str = (v, d = "") => (typeof v === "string" ? v : d);
const arr = v => (Array.isArray(v) ? v : []);
const replace = (target, items) => { target.splice(0, target.length, ...items); };

function inlineContent() {
  const el = document.getElementById("kk-content");
  if (!el) return null;
  try { return JSON.parse(el.textContent); } catch { return null; }
}
async function fetchJson(url, ms) {
  const ctrl = typeof AbortController === "function" ? new AbortController() : null;
  const t = setTimeout(() => ctrl?.abort(), ms);
  try {
    const r = await fetch(url, { cache: "no-cache", credentials: "same-origin", signal: ctrl?.signal });
    if (!r.ok) throw new Error(r.status);
    return await r.json();
  } finally { clearTimeout(t); }
}

/**
 * Loads the published content and merges it into config.js.
 * @param {string} base  path prefix to the site root ("" for the ride, "../" for the classic site)
 * @param {"ride"|"classic"} site
 */
export async function loadContent(base = "", site = "ride") {
  SITE.base = base; SITE.site = site;
  let c = inlineContent();
  if (!c) {
    try { c = await fetchJson(base + "data/content.json", 2500); }
    catch { try { c = await fetchJson(base + "api/content.php", 2500); } catch { c = null; } }
  }
  if (c && c.version) {
    try { apply(c, site); SITE.loaded = true; }
    catch (e) { console.warn("[content] using built-in content:", e); }
  }
  applyTheme();
  return SITE;
}

function apply(c, site) {
  /* ---- profile ---- */
  const p = c.profile || {}, P = C.PROFILE;
  for (const k of ["name", "firstName", "title", "tagline", "email", "phone", "location", "timezone", "availability", "portrait", "resume", "intro"]) if (typeof p[k] === "string") P[k] = p[k];
  P.classicRole = str(p.classicRole, P.title);
  P.available = p.available !== false;
  if (p.bio?.length) P.bio = arr(p.bio).map(String);
  if (p.interests) P.interests = arr(p.interests).map(String);
  if (p.stats) P.stats = arr(p.stats).map(s => ({ value: str(s.value), label: str(s.label) }));
  if (p.socials) P.socials = arr(p.socials).map(s => ({ label: str(s.label), handle: str(s.handle), url: str(s.url), icon: str(s.icon, "link") }));

  /* ---- lists ---- */
  if (c.experience) replace(C.EXPERIENCE, arr(c.experience).map(x => ({ period: str(x.period), type: str(x.type), kind: str(x.kind), role: str(x.role), org: str(x.org), orgUrl: str(x.orgUrl), place: str(x.place), desc: str(x.desc), points: arr(x.points), tags: arr(x.tags) })));
  if (c.skillGroups?.length) replace(C.SKILL_GROUPS, arr(c.skillGroups).map(g => ({ key: str(g.key), label: str(g.label, g.key), color: isHex(g.color) ? g.color : "#8fb3ff" })));
  if (c.skills) replace(C.SKILLS, arr(c.skills).map(s => ({ name: str(s.name), group: str(s.group), desc: str(s.desc), level: s.level ?? null })));
  if (c.projects) {
    const list = arr(c.projects).filter(x => (site === "classic" ? x.classic !== false : x.world !== false));
    replace(C.PROJECTS, list.map(x => ({ id: str(x.id), title: str(x.title), category: str(x.category), status: str(x.status), image: str(x.image), desc: str(x.desc), ai: str(x.ai), features: arr(x.features), stack: arr(x.stack), demo: str(x.demo), github: str(x.github), note: str(x.note), featured: !!x.featured })));
  }
  if (c.aiWork) replace(C.AI_WORK, arr(c.aiWork).map(a => ({ where: str(a.where), what: str(a.what) })));
  if (c.archive) replace(C.ARCHIVE, arr(c.archive).map(a => ({ name: str(a.name), desc: str(a.desc), stack: str(a.stack), url: str(a.url) })));

  /* ---- journey stops: text and timing are editable, places in the world are fixed ---- */
  const byId = Object.fromEntries(arr(c.destinations).map(d => [d.id, d]));
  for (const d of C.DESTINATIONS) {
    const n = byId[d.id]; if (!n) continue;
    const oldHour = d.hour;
    for (const k of ["name", "section", "kicker", "heading", "sub", "summary"]) if (typeof n[k] === "string" && n[k] !== "") d[k] = n[k];
    if (Number.isFinite(+n.hour)) d.hour = +n.hour;
    if (typeof n.weather === "string") d.weather = n.weather === "auto" ? d.weather : n.weather;
    const kf = C.JOURNEY_TIME.find(k => Math.abs(k.value - oldHour) < 0.01);   // keep the day/night timeline in step
    if (kf) kf.value = d.hour;
  }

  /* ---- everything else ---- */
  SITE.theme = c.theme || null;
  SITE.world = { ...WORLD_DEFAULTS, ...(c.world || {}) };
  SITE.boards = c.boards || null;
  SITE.chat = { enabled: false, contact: false, ...(c.chat || {}) };
  SITE.assistant = c.assistant && typeof c.assistant === "object" ? c.assistant : { ...ASSISTANT_DEFAULTS };
  SITE.announcement = c.announcement || { enabled: false };
  SITE.analytics = c.analytics || { enabled: false };
  SITE.classic = c.classic || null;
  SITE.seo = c.seo || null;
  SITE.keys = c.keys || {};
  SITE.publishedAt = c.publishedAt || null;
}

function applyTheme() {
  const t = SITE.theme; if (!t) return;
  const r = document.documentElement.style;
  if (isHex(t.accent)) { r.setProperty("--gold", t.accent); r.setProperty("--accent", t.accent); }
  if (isHex(t.accent2)) r.setProperty("--blue", t.accent2);
  if (isHex(t.accent3)) r.setProperty("--blue-2", t.accent3);
}

/* =========================================================
   Announcement banner (dismissible; remembered per text)
   ========================================================= */
export function mountAnnouncement(onChatLink) {
  const a = SITE.announcement;
  if (!a?.enabled || !a.text) return;
  const key = "kk-ann-" + [...a.text].reduce((h, ch) => (h * 31 + ch.charCodeAt(0)) | 0, 7);
  try { if (localStorage.getItem(key)) return; } catch { /* private mode */ }
  const bar = document.createElement("div");
  bar.className = "kk-ann";
  bar.setAttribute("role", "status");
  const link = a.link ? (a.link === "#chat" ? `<button type="button" data-ann-go>Message me</button>` : `<a href="${encodeURI(a.link)}" ${/^https?:/i.test(a.link) ? 'target="_blank" rel="noopener"' : ""}>Open</a>`) : "";
  bar.innerHTML = `<span class="kk-ann__dot"></span><p></p>${link}<button type="button" class="kk-ann__x" aria-label="Dismiss">×</button>`;
  bar.querySelector("p").textContent = a.text;
  document.body.appendChild(bar);
  requestAnimationFrame(() => bar.classList.add("is-on"));
  bar.querySelector("[data-ann-go]")?.addEventListener("click", () => onChatLink?.());
  bar.querySelector(".kk-ann__x").addEventListener("click", () => { bar.classList.remove("is-on"); setTimeout(() => bar.remove(), 400); try { localStorage.setItem(key, "1"); } catch { /* ignore */ } });
  if (!document.getElementById("kk-ann-css")) {
    const s = document.createElement("style"); s.id = "kk-ann-css";
    s.textContent = `.kk-ann{position:fixed;z-index:70;left:50%;top:calc(env(safe-area-inset-top,0px) + 74px);transform:translate(-50%,-12px);opacity:0;transition:opacity .4s,transform .4s;display:flex;align-items:center;gap:12px;max-width:min(680px,calc(100vw - 24px));padding:9px 10px 9px 16px;border-radius:999px;background:rgba(10,12,16,.82);backdrop-filter:blur(14px);-webkit-backdrop-filter:blur(14px);border:1px solid rgba(244,196,95,.35);color:#f1f2f4;font:500 14px/1.35 "Inter Tight",system-ui,sans-serif;box-shadow:0 12px 40px rgba(0,0,0,.35)}
.kk-ann.is-on{opacity:1;transform:translate(-50%,0)}.kk-ann p{margin:0}.kk-ann__dot{width:8px;height:8px;border-radius:50%;background:var(--gold,#f4c45f);box-shadow:0 0 0 4px rgba(244,196,95,.18);flex:none}
.kk-ann a,.kk-ann [data-ann-go]{flex:none;color:#0b0d12;background:var(--gold,#f4c45f);border:0;border-radius:999px;padding:6px 12px;font:600 13px "Inter Tight",sans-serif;text-decoration:none;cursor:pointer}
.kk-ann__x{flex:none;width:28px;height:28px;border-radius:50%;border:0;background:rgba(255,255,255,.08);color:#c9ced6;font-size:18px;line-height:1;cursor:pointer}.kk-ann__x:hover{background:rgba(255,255,255,.16)}
@media (max-width:720px){.kk-ann{top:auto;bottom:calc(env(safe-area-inset-bottom,0px) + 12px);border-radius:16px;font-size:13px}}`;
    document.head.appendChild(s);
  }
}

/* =========================================================
   Cookie-free statistics: events are batched into one small
   beacon (fewer requests on free hosting). Nothing is stored
   in the browser; the server keeps no IP addresses.
   ========================================================= */
const queue = [];
let flushTimer = 0;
export function track(type, label = "") {
  if (!SITE.loaded || !SITE.analytics?.enabled) return;
  if (/bot|crawl|spider|headless/i.test(navigator.userAgent) || navigator.webdriver) return;
  const ev = { type, site: SITE.site };
  if (label) ev.label = String(label).slice(0, 120);
  if (type === "view" && document.referrer) ev.ref = document.referrer;
  queue.push(ev);
  if (queue.length >= 10) flush();
  else if (!flushTimer) flushTimer = setTimeout(flush, 15000);
}
function flush() {
  clearTimeout(flushTimer); flushTimer = 0;
  if (!queue.length) return;
  const body = JSON.stringify({ site: SITE.site, events: queue.splice(0, 12) });
  const url = SITE.base + "api/track.php";
  try { if (!navigator.sendBeacon?.(url, body)) fetch(url, { method: "POST", body, keepalive: true, credentials: "same-origin" }).catch(() => {}); } catch { /* never break the page for stats */ }
}
addEventListener("pagehide", flush);
document.addEventListener("visibilitychange", () => { if (document.visibilityState === "hidden") flush(); });
/** Tracks outbound link clicks and resume downloads anywhere on the page. */
export function trackLinks(root = document) {
  root.addEventListener("click", e => {
    const a = e.target.closest?.("a[href]"); if (!a) return;
    const href = a.getAttribute("href") || "";
    if (/\.pdf($|\?)/i.test(href) || /resume/i.test(a.textContent)) return track("resume");
    try { const u = new URL(href, location.href); if (/^https?:/.test(u.protocol) && u.host !== location.host) track("outbound", u.host + u.pathname.replace(/\/$/, "")); } catch { /* ignore */ }
  }, { capture: true });
}
