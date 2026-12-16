/* =========================================================
   KK. — service worker
   Makes the 3D ride and the classic site installable and usable offline.

   • Pages, scripts and styles: network first, so visitors always get the latest
     publish; the saved copy is used when the network is down (or very slow).
   • Pinned third-party libraries and fonts: cache first (their URLs never change).
   • Images, uploads and the resume: served from the device, refreshed in the background.
   • The API, server code and everything in the admin go straight to the network and are
     never stored (admin pages carry the sign-in's security token); an admin page that can't
     load offline gets the offline screen instead of the browser's error.

   BUILD is stamped by .github/workflows/deploy.yml: every deploy installs a fresh
   set of caches and removes the previous build's.
   ========================================================= */
const BUILD = "__BUILD__";
const PRE = "kk-";
const SHELL = `${PRE}shell-${BUILD}`; // pages, offline page, icons
const CODE = `${PRE}code-${BUILD}`;   // same-origin scripts, styles and data
const CDN = `${PRE}cdn-v1`;           // pinned libraries + fonts (bump if the URLs ever change)
const MEDIA = `${PRE}media-v1`;       // images, uploads, PDFs (capped)
const OFFLINE = "/offline.html";

const SHELL_URLS = ["/", "/classic/", OFFLINE, "/manifest.webmanifest",
  "/assets/brand/favicon.svg", "/assets/pwa/favicon-32.png", "/assets/brand/logo-mark.svg", "/assets/pwa/apple-touch-icon.png",
  "/assets/pwa/icon-192.png", "/assets/pwa/icon-512.png"];
// the classic site works offline straight after the first visit, whichever page it was
const CODE_URLS = ["/classic/style.css", "/classic/script.js", "/src/config.js", "/src/content.js", "/src/messagebox.js", "/src/pwa.js",
  "/src/assistant.js", "/src/assistant-face.js", "/src/assistant-brain.js", "/src/vendor/minisearch.js"]; // the assistant answers offline too
const CDN_URLS = [
  "https://cdnjs.cloudflare.com/ajax/libs/gsap/3.12.5/gsap.min.js",
  "https://cdnjs.cloudflare.com/ajax/libs/gsap/3.12.5/ScrollTrigger.min.js",
  "https://unpkg.com/lenis@1.1.13/dist/lenis.min.js",
  "https://unpkg.com/lucide@0.460.0/dist/umd/lucide.min.js",
];
const CDN_HOSTS = new Set(["cdn.jsdelivr.net", "unpkg.com", "cdnjs.cloudflare.com", "fonts.googleapis.com", "fonts.gstatic.com"]);
// never handled here: the API, server code, InfinityFree's browser check, this file
const BYPASS = /^\/(api|app)\/|^\/(aes\.js|sw\.js)$/;
const ADMIN = /^\/super-admin(\/|$)/;
const MEDIA_RE = /\.(png|jpe?g|gif|webp|avif|svg|ico|pdf|mp3|ogg|wav|m4a|glb|gltf|ktx2)$/i;
// InfinityFree answers some requests with a "checking your browser" page (status 200): never save it as a page
const CHALLENGE = /slowAES|\/aes\.js|__test=/;
const PAGE_WAIT = 7000; // after this long without an answer, a saved copy of the page is shown instead

// pages whose files came from the cache keep getting cached files (an old page + new scripts could clash)
const savedClients = new Set();

/* ---------- helpers ---------- */
const abs = u => new URL(u, self.location.origin).href;
const fileKey = u => { const x = new URL(u); return x.origin + x.pathname; }; // ?v=build stamps don't matter inside one build's cache
function pageKey(u) {
  const x = new URL(u);
  let p = x.pathname.replace(/\/index\.(php|html)$/, "/");
  if (p === "/classic") p = "/classic/";
  return x.origin + p;
}
const isPageUrl = u => u.endsWith("/") || u.endsWith(".html");
const safeURL = u => { try { return new URL(u, self.location.origin); } catch { return null; } };
const within = (p, ms) => Promise.race([p, new Promise((_, rej) => setTimeout(() => rej(new Error("timeout")), ms))]);

async function matchIn(names, key) {
  for (const n of names) { const hit = await (await caches.open(n)).match(key); if (hit) return hit; }
  return null;
}
async function put(name, key, res) {
  try {
    const c = await caches.open(name); await c.put(key, res);
    if (name === MEDIA) await trim(c, 120);
    else if (name === CDN) await trim(c, 220);
  } catch { /* storage full or the browser refused: the site still works online */ }
}
async function trim(cache, max) { const keys = await cache.keys(); for (let i = 0; i < keys.length - max; i++) await cache.delete(keys[i]); }

/** A real copy of one of our pages (not an error or InfinityFree's browser check). */
async function isPage(res) {
  if (!res || !res.ok || res.type !== "basic" || !(res.headers.get("Content-Type") || "").includes("text/html")) return false;
  try { return !CHALLENGE.test(await res.text()); } catch { return false; }
}
/** Safe to keep: a full 200 answer whose type matches what was asked for (never an HTML page in place of a file). */
function cacheable(req, res) {
  if (!res || res.status !== 200 || (res.type !== "basic" && res.type !== "cors")) return false;
  if (/no-store/i.test(res.headers.get("Cache-Control") || "")) return false;
  const ct = (res.headers.get("Content-Type") || "").toLowerCase();
  const path = new URL(req.url).pathname.toLowerCase(), dest = req.destination;
  if (dest === "script" || /\.m?js$/.test(path)) return /javascript|ecmascript/.test(ct);
  if (dest === "style" || /\.css$/.test(path)) return ct.includes("text/css");
  if (dest === "image" || /\.(png|jpe?g|gif|webp|avif|svg|ico)$/.test(path)) return ct.startsWith("image/");
  if (dest === "font" || /\.(woff2?|ttf|otf)$/.test(path)) return /font|woff|octet-stream/.test(ct);
  if (dest === "manifest" || /\.(webmanifest|json)$/.test(path)) return ct.includes("json");
  if (/\.pdf$/.test(path)) return ct.includes("pdf");
  if (/\.(mp3|ogg|wav|m4a)$/.test(path)) return /audio|octet-stream/.test(ct);
  return !!ct && !ct.includes("text/html");
}
/** Cached navigations must not look redirected, or the browser refuses them. */
const clean = res => (res && res.redirected ? new Response(res.body, { status: res.status, statusText: res.statusText, headers: res.headers }) : res);

/* ---------- install: the app shell ---------- */
self.addEventListener("install", event => {
  self.skipWaiting(); // updates apply straight away: pages and code are network-first, so nothing goes stale
  event.waitUntil((async () => {
    const [shell, code, cdn] = await Promise.all([caches.open(SHELL), caches.open(CODE), caches.open(CDN)]);
    const save = async (cache, url, key, opts, page) => {
      try {
        const res = await fetch(url, opts);
        if (page ? await isPage(res.clone()) : cacheable(new Request(url), res)) await cache.put(key, page ? clean(res) : res);
      } catch { /* one missing file must not stop the rest */ }
    };
    const same = { cache: "no-cache", credentials: "same-origin" };
    await Promise.all([
      ...SHELL_URLS.map(u => save(shell, abs(u), isPageUrl(u) ? pageKey(abs(u)) : fileKey(abs(u)), same, isPageUrl(u))),
      ...CODE_URLS.map(u => save(code, abs(u), fileKey(abs(u)), same, false)),
      ...CDN_URLS.map(async u => { if (!(await cdn.match(u))) await save(cdn, u, u, { mode: "cors", credentials: "omit" }, false); }),
    ]);
    // the offline page is the one thing that must be there; without it, try again on the next visit
    if (!(await shell.match(pageKey(abs(OFFLINE))))) throw new Error("offline page could not be saved");
  })());
});

self.addEventListener("activate", event => {
  event.waitUntil((async () => {
    const keep = [SHELL, CODE, CDN, MEDIA];
    for (const k of await caches.keys()) if (k.startsWith(PRE) && !keep.includes(k)) await caches.delete(k);
    try { await self.registration.navigationPreload?.enable(); } catch { /* not supported */ }
    await self.clients.claim();
    // open pages compare this with their own build and offer a reload when they're older
    for (const c of await self.clients.matchAll({ type: "window" })) c.postMessage({ type: "SW_ACTIVATED", build: BUILD });
  })());
});

/* ---------- requests ---------- */
self.addEventListener("fetch", event => {
  const req = event.request;
  if (req.method !== "GET" || req.headers.has("range") || (req.cache === "only-if-cached" && req.mode !== "same-origin")) return;
  const url = new URL(req.url);
  if (url.origin === self.location.origin) {
    const navigate = req.mode === "navigate";
    // the admin and the API: always the network, nothing stored; pages get the offline screen when there's no connection
    if (ADMIN.test(url.pathname) || BYPASS.test(url.pathname)) return navigate ? event.respondWith(networkPage(event)) : undefined;
    const media = MEDIA_RE.test(url.pathname) && !url.pathname.startsWith("/src/");
    if (navigate && !media) return event.respondWith(page(event, url));
    return event.respondWith(media ? fromMedia(event) : fromCode(event));
  }
  if (CDN_HOSTS.has(url.hostname)) return event.respondWith(fromCdn(event, url));
  // anything else (Turnstile, external APIs…): the browser handles it
});

/** Pages: the latest from the network; the saved copy when offline, on a server error or after PAGE_WAIT. */
async function page(event, url) {
  const key = pageKey(url.href);
  const network = (async () => {
    const res = (await event.preloadResponse) || (await fetch(event.request));
    const copy = res.clone(); // saved in the background, so the page streams in as usual
    event.waitUntil((async () => { if (await isPage(copy.clone())) await put(SHELL, key, clean(copy)); })());
    return res;
  })();
  event.waitUntil(network.then(() => {}, () => {}));
  let res = null;
  try { res = await within(network, PAGE_WAIT); } catch { /* offline or very slow */ }
  if (res && res.status < 500) return res; // includes 404s and InfinityFree's browser check (it reloads itself)
  const saved = await matchIn([SHELL], key);
  if (saved) { if (event.resultingClientId) savedClients.add(event.resultingClientId); return clean(saved); }
  if (res) return res; // a server error and no saved copy: show the server's page
  try { return await network; } catch { /* really offline */ }
  return (await matchIn([SHELL], pageKey(abs(OFFLINE))))
    || new Response("<!doctype html><meta charset=utf-8><title>Offline</title><h1>You're offline</h1>", { status: 503, headers: { "Content-Type": "text/html; charset=utf-8" } });
}

/** Admin (and API) pages: straight from the network, never stored; the offline screen when there's no connection. */
async function networkPage(event) {
  try { return (await event.preloadResponse) || (await fetch(event.request)); }
  catch { return (await matchIn([SHELL], pageKey(abs(OFFLINE)))) || Response.error(); }
}

/** Same-origin scripts, styles and data: network first, saved copy when offline. */
async function fromCode(event) {
  const req = event.request, key = fileKey(req.url);
  if (savedClients.has(event.clientId)) { const hit = await matchIn([CODE, SHELL], key); if (hit) return hit; }
  try {
    const res = await fetch(req);
    if (cacheable(req, res)) { event.waitUntil(put(CODE, key, res.clone())); return res; }
    // InfinityFree's browser check (or an error page) where a script, style or manifest was expected —
    // e.g. its 6-hour cookie ran out mid-visit: the saved copy from this build is the right file
    if ((res.headers.get("Content-Type") || "").includes("text/html")) { const hit = await matchIn([CODE, SHELL], key); if (hit) return hit; }
    return res;
  } catch (err) {
    const hit = await matchIn([CODE, SHELL], key);
    if (hit) return hit;
    throw err;
  }
}

/** Images, uploads, PDFs: from the device at once, refreshed in the background. */
async function fromMedia(event) {
  const req = event.request, key = req.url;
  const hit = (await matchIn([MEDIA], key)) || (await matchIn([SHELL], fileKey(key)));
  // opening a file directly (e.g. the resume PDF) uses the request the browser already started
  const go = req.mode === "navigate" ? Promise.resolve(event.preloadResponse).then(r => r || fetch(req)) : fetch(req);
  const network = go.then(res => { if (cacheable(req, res)) event.waitUntil(put(MEDIA, key, res.clone())); return res; });
  if (hit) { event.waitUntil(network.catch(() => {})); return hit; }
  return network;
}

/** Pinned libraries and fonts: from the device when saved. Google Fonts' CSS is refreshed in the background. */
async function fromCdn(event, url) {
  const req = event.request, key = url.href;
  const fresh = async () => {
    let res;
    try { res = await fetch(req.mode === "no-cors" ? new Request(key, { mode: "cors", credentials: "omit" }) : req); }
    catch (err) { if (req.mode !== "no-cors") throw err; return fetch(req); }
    if (cacheable(req, res)) event.waitUntil(put(CDN, key, res.clone()));
    return res;
  };
  const hit = await matchIn([CDN], key);
  if (hit) {
    if (url.hostname === "fonts.googleapis.com") event.waitUntil(fresh().catch(() => {}));
    return hit;
  }
  return fresh();
}

/* ---------- messages from the pages ---------- */
self.addEventListener("message", event => {
  const d = event.data || {};
  // a page that loaded before this worker was in charge sends the files it used, so they're saved too
  if (d.type === "WARM") event.waitUntil(warm(Array.isArray(d.pages) ? d.pages : [], Array.isArray(d.urls) ? d.urls : []));
  // the page asks whether it was given the saved copy (so it can say so)
  if (d.type === "SAVED?" && event.source) event.source.postMessage({ type: "SAVED", saved: savedClients.has(event.source.id) });
});

async function warm(pages, urls) {
  const tasks = [];
  for (const u of pages.slice(0, 4)) tasks.push(async () => {
    const url = safeURL(u); if (!url || url.origin !== self.location.origin || BYPASS.test(url.pathname) || ADMIN.test(url.pathname)) return;
    const key = pageKey(url.href); if (await matchIn([SHELL], key)) return;
    const res = await fetch(url.href, { cache: "no-cache", credentials: "same-origin" }).catch(() => null);
    if (res && await isPage(res.clone())) await put(SHELL, key, clean(res));
  });
  for (const u of urls.slice(0, 400)) tasks.push(async () => {
    const url = safeURL(u); if (!url || !/^https?:$/.test(url.protocol)) return;
    if (url.origin === self.location.origin) {
      if (BYPASS.test(url.pathname) || ADMIN.test(url.pathname)) return; // nothing from the admin is ever stored
      const media = MEDIA_RE.test(url.pathname) && !url.pathname.startsWith("/src/");
      const name = media ? MEDIA : CODE, key = media ? url.href : fileKey(url.href);
      if (await matchIn(media ? [MEDIA] : [CODE, SHELL], key)) return;
      const res = await fetch(url.href, { cache: "no-cache", credentials: "same-origin" }).catch(() => null);
      if (res && cacheable(new Request(url.href), res)) await put(name, key, res);
    } else if (CDN_HOSTS.has(url.hostname)) {
      if (await matchIn([CDN], url.href)) return;
      // pinned URLs: the copy the page just used (browser cache) is the right one
      const res = await fetch(url.href, { mode: "cors", credentials: "omit", cache: "force-cache" }).catch(() => null);
      if (res && cacheable(new Request(url.href), res)) await put(CDN, url.href, res);
    }
  });
  let i = 0;
  await Promise.all(Array.from({ length: 6 }, async () => { while (i < tasks.length) { const t = tasks[i++]; try { await t(); } catch { /* skip */ } } }));
}
