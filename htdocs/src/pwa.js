/* =========================================================
   Installable app + offline support — shared by the 3D ride (/), the classic site (/classic/)
   and the admin (/super-admin/, loaded with data-pwa="admin": its own "KK Admin" app, nothing stored).

   • registers the service worker (/sw.js) and hands it the files this page used,
     so the page also opens offline next time
   • "Install app" buttons: any element with [data-pwa-install] (hidden until installing is
     possible) — the browser's own prompt on Chrome / Edge / Samsung Internet, step-by-step
     help on iPhone & iPad, Safari on the Mac and Firefox for Android
   • iPhone/iPad launch screens, offline / back-online notices, "new version" notice
   • counts app installs and app opens in the private visitor statistics
   ========================================================= */
const TAG = document.querySelector('script[src*="pwa.js"]');
const ADMIN = TAG?.dataset.pwa === "admin";
const root = document.documentElement;
const ua = navigator.userAgent;
const isIOS = /iPad|iPhone|iPod/.test(ua) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
const isMacSafari = !isIOS && /Macintosh/.test(ua) && /Version\/[\d.]+.*Safari\//.test(ua) && !/Chrome|Chromium|CriOS|FxiOS|EdgiOS|Edg\/|OPR\/|Firefox\//.test(ua);
const isAndroid = /Android/.test(ua);
const isAndroidFirefox = isAndroid && /Firefox\//.test(ua);
const isSamsung = /SamsungBrowser\//.test(ua);
const isDesktopFirefox = !isAndroid && !isIOS && /Firefox\//.test(ua);
const standalone = () => ["standalone", "fullscreen", "minimal-ui", "window-controls-overlay"].some(m => matchMedia(`(display-mode: ${m})`).matches) || navigator.standalone === true;
const secure = location.protocol === "https:" || ["localhost", "127.0.0.1", "[::1]"].includes(location.hostname);
const store = { get(k) { try { return localStorage.getItem(k); } catch { return null; } }, set(k, v) { try { localStorage.setItem(k, v); } catch { /* private mode */ } } };
const manual = isIOS ? "ios" : isMacSafari ? "mac" : isAndroidFirefox ? "firefox" : null; // platforms without an install prompt
// which instructions to show when the browser hasn't offered its own install prompt (yet)
const platform = manual || (isDesktopFirefox ? "nofirefox" : isSamsung ? "samsung" : isAndroid ? "android" : "desktop");
let deferred = null; // the browser's install prompt, kept for our buttons
let installed = false; // this app is already on the device (Chrome tells us via getInstalledRelatedApps)

/* ---------------- service worker ---------------- */
// this page's build, stamped by the deploy like the worker's BUILD (read from the tag: a script served
// from the worker's cache reports the cached file's address as import.meta.url)
const PAGE_BUILD = ADMIN ? "" : ((TAG?.getAttribute("src") || "").match(/[?&]v=([^&#]+)/) || [])[1] || ""; // admin pages are never stored, so never stale
if ("serviceWorker" in navigator && secure) {
  const hadController = !!navigator.serviceWorker.controller;
  let reloading = false;
  const start = () => navigator.serviceWorker.register("/sw.js", { scope: "/", updateViaCache: "none" }).then(reg => {
    if (!ADMIN) navigator.serviceWorker.ready.then(warm); // the admin keeps nothing on the device
    // an app window can stay open for days: look for a new version when it comes back to the front
    let checked = Date.now();
    document.addEventListener("visibilitychange", () => {
      if (document.visibilityState === "visible" && Date.now() - checked > 30 * 60e3) { checked = Date.now(); reg.update().catch(() => {}); }
    });
  }).catch(err => console.warn("[pwa] service worker not registered:", err));
  // after the page has loaded, so the worker never competes with the first visit
  if (document.readyState === "complete") setTimeout(start, 1200);
  else addEventListener("load", () => setTimeout(start, 1200), { once: true });
  // a new deploy took over while this page was open (an app window, or a copy opened offline): offer the new version
  navigator.serviceWorker.addEventListener("message", e => {
    const d = e.data || {};
    if (d.type === "SW_ACTIVATED" && hadController && PAGE_BUILD && d.build !== PAGE_BUILD && !reloading)
      notice("A new version of this site is ready.", { action: "Reload", sticky: true, onAction: () => { reloading = true; location.reload(); } });
    if (d.type === "SAVED" && d.saved && !ADMIN) savedCopyNote();
  });
  // was this page the saved copy? (offline, or the site was down or too slow to answer)
  if (!ADMIN) navigator.serviceWorker.controller?.postMessage({ type: "SAVED?" });
}

/** Tell the worker which files this page uses (it saves them for offline use). Again later for lazy-loaded files. */
function warm(reg) {
  const send = () => {
    const w = reg.active || navigator.serviceWorker.controller; if (!w) return;
    const urls = [...new Set(performance.getEntriesByType("resource").map(e => e.name).filter(u => /^https?:/.test(u)))];
    w.postMessage({ type: "WARM", pages: [location.href], urls });
  };
  send(); setTimeout(send, 25000);
}

/* ---------------- install ---------------- */
// "Install app" buttons are always on offer (except inside the installed app): the browser's own prompt
// when it has one ready — Chrome only offers it after a little use of the site — otherwise the steps
// for this browser.
const setInstallable = on => root.classList.toggle("pwa-installable", !!on && !standalone());
if (standalone()) root.classList.add("pwa-standalone");
else setInstallable(secure);
// already installed? (Chrome, Edge — needs "related_applications" in the manifest)
if (!standalone() && navigator.getInstalledRelatedApps) navigator.getInstalledRelatedApps().then(apps => { installed = apps.some(a => a.platform === "webapp"); }).catch(() => {});

// No preventDefault(): Chrome on Android can still show its own install bar; our buttons use the same prompt.
addEventListener("beforeinstallprompt", e => { deferred = e; installed = false; setInstallable(true); });
addEventListener("appinstalled", () => { deferred = null; installed = true; notice(ADMIN ? "Installed — open KK Admin from your home screen or app list." : "Installed — open it from your home screen or app list."); });
document.addEventListener("click", e => {
  const b = e.target.closest?.("[data-pwa-install]"); if (!b) return;
  e.preventDefault(); install();
});

async function install() {
  if (deferred) {
    const ev = deferred; deferred = null;
    try {
      await ev.prompt();
      const { outcome } = await ev.userChoice;
      if (outcome === "accepted") installed = true;
      return;
    } catch { /* fall through to the instructions */ }
  }
  help(installed ? "installed" : platform);
}

const ICON = {
  share: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v12"/><path d="M8 7l4-4 4 4"/><path d="M7 10H6a2 2 0 0 0-2 2v7a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-7a2 2 0 0 0-2-2h-1"/></svg>',
  more: '<svg viewBox="0 0 24 24" fill="currentColor"><circle cx="5" cy="12" r="2"/><circle cx="12" cy="12" r="2"/><circle cx="19" cy="12" r="2"/></svg>',
  add: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="18" height="18" rx="4"/><path d="M12 8v8M8 12h8"/></svg>',
  menu: '<svg viewBox="0 0 24 24" fill="currentColor"><circle cx="12" cy="5" r="2"/><circle cx="12" cy="12" r="2"/><circle cx="12" cy="19" r="2"/></svg>',
  lines: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M4 7h16M4 12h16M4 17h16"/></svg>',
  install: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="14" rx="2"/><path d="M12 8v6M9 11l3 3 3-3M8 21h8"/></svg>',
};
const ic = name => `<span class="kkpwa-ic" aria-hidden="true">${ICON[name]}</span>`;
const LEAD = ADMIN ? "Keep the KK. admin on your home screen to answer messages and manage the site like an app."
  : "Get the portfolio as an app — full screen, and it opens even without a connection.";
const STEPS = {
  ios: { title: "Add to your Home Screen", lead: LEAD, steps: [
    `Tap the Share button ${ic("share")} — in Safari on iOS 26 it's in the ${ic("more")} menu beside the address bar.`,
    `Scroll down and tap <b>Add to Home Screen</b> ${ic("add")}.`,
    `Keep <b>Open as Web App</b> switched on and tap <b>Add</b>.`,
  ], note: "In Chrome or Edge on iPhone, the Share button is in the address bar." },
  mac: { title: "Add to your Dock", lead: ADMIN ? "Safari can keep the admin in your Dock as its own app." : "Safari can keep this portfolio in your Dock as its own app.", steps: [
    `In the menu bar, choose <b>File › Add to Dock…</b> (or Share ${ic("share")} › <b>Add to Dock</b>).`,
    `Click <b>Add</b>. It opens in its own window${ADMIN ? "" : " and works offline"}.`,
  ] },
  firefox: { title: "Install the app", lead: ADMIN ? "Firefox can add the admin to your home screen as an app." : "Firefox can add this portfolio to your home screen as an app.", steps: [
    `Tap the menu ${ic("menu")} in the toolbar.`,
    `Choose <b>Install</b> (or <b>Add to Home screen</b>), then confirm.`,
  ] },
  android: { title: "Install the app", lead: LEAD, steps: [
    `Tap the menu ${ic("menu")} at the top right of Chrome.`,
    `Choose <b>Install app</b> (or <b>Add to Home screen</b> › <b>Install</b>).`,
    `The app icon appears on your home screen and in your app list.`,
  ], note: "Edge and Opera work the same way: menu › Install app / Add to phone." },
  samsung: { title: "Install the app", lead: LEAD, steps: [
    `Tap the menu ${ic("lines")} at the bottom right.`,
    `Choose <b>Add page to</b> › <b>Home screen</b> (or tap the install icon ${ic("install")} in the address bar).`,
  ] },
  desktop: { title: "Install the app", lead: ADMIN ? "Install the admin as its own app — it opens in its own window, like any program." : "Install the portfolio as an app — it opens in its own window and works offline.", steps: [
    `Click the install icon ${ic("install")} at the right end of the address bar.`,
    `No icon? Open the browser menu ${ic("menu")}: in Chrome, <b>Cast, save and share</b> › <b>Install page as app…</b>; in Edge, <b>Apps</b> › <b>Install this site as an app</b>.`,
    `Click <b>Install</b>. You'll find it in your Start menu, Launchpad or app list.`,
  ] },
  nofirefox: { title: "Install the app", lead: ADMIN ? "Firefox on computers can't install websites as apps." : "Firefox on computers can't install websites as apps.", steps: [
    `Open this page in <b>Chrome</b>, <b>Edge</b> or <b>Safari</b> (on a Mac).`,
    `Use their <b>Install</b> option — or the “Install app” button here.`,
  ], note: "On Android, Firefox can: menu › Install." },
  installed: { title: "Already installed", lead: ADMIN ? "KK Admin is already on this device." : "The app is already on this device.", steps: [
    `Open it from your home screen, Start menu, Launchpad or app list.`,
    `In Chrome you can also use the <b>Open in app</b> icon ${ic("install")} in the address bar.`,
  ] },
};

let sheet;
function help(kind = platform) {
  css();
  const s = STEPS[kind] || STEPS.desktop;
  if (!sheet) {
    sheet = document.createElement("dialog");
    sheet.className = "kkpwa-sheet"; sheet.setAttribute("aria-labelledby", "kkpwa-title");
    sheet.addEventListener("click", e => { if (e.target === sheet || e.target.closest(".kkpwa-close")) sheet.close(); });
    document.body.append(sheet);
  }
  sheet.innerHTML = `<button type="button" class="kkpwa-close" aria-label="Close">×</button>
    <img src="/assets/pwa/${ADMIN ? "admin-icon-192.png" : "icon-192.png"}" alt="" width="52" height="52">
    <h2 id="kkpwa-title">${s.title}</h2><p>${s.lead}</p>
    <ol>${s.steps.map(t => `<li><span>${t}</span></li>`).join("")}</ol>
    ${s.note ? `<p class="kkpwa-note">${s.note}</p>` : ""}`;
  if (typeof sheet.showModal === "function") sheet.showModal(); else sheet.setAttribute("open", "");
}

/* ---------------- iPhone / iPad launch screens ---------------- */
// [css width, css height, pixel ratio, p(ortrait) | l(andscape)] → /assets/pwa/splash/apple-splash-<px w>x<px h>.png
const SPLASH = [[375,667,2,"p"],[414,736,3,"p"],[375,812,3,"p"],[414,896,2,"p"],[414,896,3,"p"],[390,844,3,"p"],[428,926,3,"p"],[393,852,3,"p"],[430,932,3,"p"],[402,874,3,"p"],[440,956,3,"p"],[420,912,3,"p"],
  [744,1133,2,"p"],[744,1133,2,"l"],[768,1024,2,"p"],[768,1024,2,"l"],[810,1080,2,"p"],[810,1080,2,"l"],[820,1180,2,"p"],[820,1180,2,"l"],[834,1112,2,"p"],[834,1112,2,"l"],
  [834,1194,2,"p"],[834,1194,2,"l"],[834,1210,2,"p"],[834,1210,2,"l"],[1024,1366,2,"p"],[1024,1366,2,"l"],[1032,1376,2,"p"],[1032,1376,2,"l"]];
if (isIOS && !standalone()) {
  const frag = document.createDocumentFragment();
  for (const [w, h, r, o] of SPLASH) {
    const l = document.createElement("link");
    l.rel = "apple-touch-startup-image";
    l.media = `(device-width: ${w}px) and (device-height: ${h}px) and (-webkit-device-pixel-ratio: ${r}) and (orientation: ${o === "p" ? "portrait" : "landscape"})`;
    l.href = `/assets/pwa/splash/apple-splash-${o === "p" ? w * r : h * r}x${o === "p" ? h * r : w * r}.png`;
    frag.append(l);
  }
  document.head.append(frag);
}

/* ---------------- notices: offline, back online, new version, iPhone hint ---------------- */
let box, timer;
function notice(text, { action = "", onAction = null, sticky = false, ms = 5500 } = {}) {
  css();
  if (!sticky && box?.dataset.sticky) return; // never bury "new version — Reload" under a passing note (it stays until dismissed)
  if (!box) { box = document.createElement("div"); box.className = "kkpwa-notice"; box.setAttribute("role", "status"); box.setAttribute("aria-live", "polite"); document.body.append(box); }
  box.innerHTML = `<span class="kkpwa-dot"></span><span class="kkpwa-text"></span>${action ? '<button type="button" class="kkpwa-act"></button>' : ""}<button type="button" class="kkpwa-x" aria-label="Dismiss">×</button>`;
  box.querySelector(".kkpwa-text").textContent = text;
  box.dataset.sticky = sticky ? "1" : "";
  box.classList.toggle("is-offline", !navigator.onLine);
  if (action) { const b = box.querySelector(".kkpwa-act"); b.textContent = action; b.onclick = () => { hideNotice(); onAction?.(); }; }
  box.querySelector(".kkpwa-x").onclick = hideNotice;
  requestAnimationFrame(() => box.classList.add("is-on"));
  clearTimeout(timer); if (!sticky) timer = setTimeout(hideNotice, ms);
}
function hideNotice() { if (!box) return; box.classList.remove("is-on"); box.dataset.sticky = ""; }

addEventListener("offline", () => notice(ADMIN ? "You're offline — changes can't be saved until you reconnect." : "You're offline — pages you've opened still work.", { ms: ADMIN ? 8000 : 6000 }));
addEventListener("online", () => notice("Back online.", { ms: 2500 }));
let savedNoted = false;
function savedCopyNote() {
  if (savedNoted) return; savedNoted = true;
  whenShown(() => notice(navigator.onLine ? "Couldn't reach the site — showing the saved copy of this page." : "You're offline — showing the saved copy of this page.", { ms: 6000 }));
}
if (!navigator.onLine && !ADMIN) savedCopyNote();

/** Run once the page can be seen: after the 3D ride's loading screen has gone (it can take a while on a phone), else soon. */
function whenShown(fn) {
  const loader = document.querySelector("[data-loader]");
  if (!loader || loader.classList.contains("is-done")) return void setTimeout(fn, 1500);
  const mo = new MutationObserver(() => { if (loader.classList.contains("is-done")) { mo.disconnect(); setTimeout(fn, 900); } });
  mo.observe(loader, { attributes: true, attributeFilter: ["class"] });
}

// iPhone/iPad have no install prompt: one gentle hint per month, on the title screen or the classic site
if (!ADMIN && manual === "ios" && !standalone() && Date.now() - +(store.get("kk-pwa-hint") || 0) > 30 * 864e5) {
  setTimeout(() => {
    if (document.body.classList.contains("is-running") || document.hidden || standalone()) return;
    store.set("kk-pwa-hint", String(Date.now()));
    notice("Install this portfolio as an app.", { action: "How", onAction: help, ms: 12000 });
  }, 14000);
}

/* ---------------- app installs & opens (private statistics) ---------------- */
if (standalone() && !ADMIN) {
  const first = !store.get("kk-app-opened"), opened = (() => { try { return sessionStorage.getItem("kk-app-open"); } catch { return "1"; } })();
  store.set("kk-app-opened", "1");
  try { sessionStorage.setItem("kk-app-open", "1"); } catch { /* ignore */ }
  import("./content.js").then(({ SITE, track }) => {
    let tries = 0;
    const send = () => {
      if (!SITE.loaded) { if (++tries < 60) setTimeout(send, 500); return; }
      if (first) track("app", "install");      // first time the installed app is opened
      if (!opened) track("app", "open");       // once per app session, not per page
    };
    send();
  }).catch(() => {});
}

/* ---------------- styles (self-contained, so both sites look the same) ---------------- */
function css() {
  if (document.getElementById("kkpwa-css")) return;
  const s = document.createElement("style"); s.id = "kkpwa-css";
  s.textContent = `
.kkpwa-notice{position:fixed;z-index:95;top:calc(env(safe-area-inset-top,0px) + 78px);right:max(20px,env(safe-area-inset-right,0px));display:flex;align-items:center;gap:10px;max-width:min(440px,calc(100vw - 24px));padding:7px 7px 7px 14px;border-radius:999px;background:rgba(10,12,16,.92);border:1px solid rgba(255,255,255,.18);color:#f1f2f4;font:500 13.5px/1.35 "Inter Tight",system-ui,-apple-system,sans-serif;box-shadow:0 18px 50px -12px rgba(0,0,0,.65);backdrop-filter:blur(16px);-webkit-backdrop-filter:blur(16px);opacity:0;transform:translateY(-10px);pointer-events:none;transition:opacity .3s,transform .45s cubic-bezier(.22,1,.36,1)}
.kkpwa-notice.is-on{opacity:1;transform:none;pointer-events:auto}
.kkpwa-dot{width:8px;height:8px;flex:none;border-radius:50%;background:#4ade80;box-shadow:0 0 0 4px rgba(74,222,128,.16)}
.kkpwa-notice.is-offline .kkpwa-dot{background:#f4c45f;box-shadow:0 0 0 4px rgba(244,196,95,.16)}
.kkpwa-text{flex:1;min-width:0}
.kkpwa-act{flex:none;height:32px;padding:0 14px;border:0;border-radius:999px;background:#f1f2f4;color:#07080a;font:600 11px/1 "Inter Tight",system-ui,sans-serif;letter-spacing:.12em;text-transform:uppercase;cursor:pointer}
.kkpwa-x{flex:none;width:32px;height:32px;border:0;border-radius:50%;background:rgba(255,255,255,.08);color:#c9ced6;font:20px/1 system-ui;cursor:pointer}
.kkpwa-x:hover{background:rgba(255,255,255,.16);color:#fff}
@media (max-width:720px){.kkpwa-notice{left:12px;right:12px;max-width:none;top:calc(env(safe-area-inset-top,0px) + 74px)}body.is-running .kkpwa-notice{top:calc(env(safe-area-inset-top,0px) + 158px)}}
.kkpwa-sheet{width:min(440px,calc(100vw - 24px));max-height:calc(100dvh - 32px);margin:auto;padding:24px 22px 20px;border-radius:24px;border:1px solid rgba(255,255,255,.16);background:#0c0f15;color:#f1f2f4;font:15px/1.5 "Inter Tight",system-ui,-apple-system,sans-serif;box-shadow:0 40px 120px -20px rgba(0,0,0,.85);overflow:auto}
.kkpwa-sheet::backdrop{background:rgba(4,5,8,.66);-webkit-backdrop-filter:blur(4px);backdrop-filter:blur(4px)}
.kkpwa-sheet img{display:block;border-radius:13px;margin-bottom:14px}
.kkpwa-sheet h2{margin:0 0 6px;font-size:22px;line-height:1.15;letter-spacing:-.02em;font-weight:650}
.kkpwa-sheet p{margin:0;color:#c9ced6}
.kkpwa-sheet ol{list-style:none;margin:18px 0 0;padding:0;display:grid;gap:10px;counter-reset:s}
.kkpwa-sheet li{display:grid;grid-template-columns:28px 1fr;gap:12px;align-items:start;padding:12px;border-radius:14px;background:rgba(255,255,255,.04);border:1px solid rgba(255,255,255,.08);counter-increment:s}
.kkpwa-sheet li::before{content:counter(s);width:28px;height:28px;border-radius:50%;display:grid;place-items:center;background:rgba(244,196,95,.14);color:#f4c45f;font:600 13px/1 ui-monospace,Menlo,monospace}
.kkpwa-sheet b{color:#fff;font-weight:600}
.kkpwa-sheet li span{line-height:1.65}
.kkpwa-ic{display:inline-grid;place-items:center;width:24px;height:24px;margin:0 2px;vertical-align:-7px;border-radius:7px;background:rgba(255,255,255,.1);color:#fff}
.kkpwa-ic svg{width:15px;height:15px}
.kkpwa-note{margin-top:14px!important;font-size:13px;color:#959ba6!important}
.kkpwa-close{position:absolute;top:14px;right:14px;width:36px;height:36px;border:0;border-radius:50%;background:rgba(255,255,255,.08);color:#c9ced6;font:22px/1 system-ui;cursor:pointer}
.kkpwa-close:hover{background:rgba(255,255,255,.16);color:#fff}
.kkpwa-close:focus-visible,.kkpwa-act:focus-visible,.kkpwa-x:focus-visible{outline:2px solid rgba(244,196,95,.8);outline-offset:2px}
@media (max-width:560px){.kkpwa-sheet{margin:auto auto max(12px,env(safe-area-inset-bottom,0px));border-radius:24px}}`;
  document.head.append(s);
}
