/* =========================================================
   Message box + contact form for visitors.
   Messages are stored in MySQL and answered from the admin
   Inbox (replies are also emailed when the visitor leaves an
   address). Free hosting forbids live-chat scripts, so this
   never refreshes in the background: it loads when opened, and
   checks once per visit whether a reply has arrived.
   ========================================================= */
import { SITE } from "./content.js";
import { PROFILE } from "./config.js";

const KEY = "kk-msg";
const SVG = {
  msg: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7.9 20A9 9 0 1 0 4 16.1L2 22z"/></svg>',
  x: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M18 6 6 18M6 6l12 12"/></svg>',
  send: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m22 2-7 20-4-9-9-4z"/><path d="M22 2 11 13"/></svg>',
  refresh: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 12a9 9 0 1 1-3-6.7L21 8"/><path d="M21 3v5h-5"/></svg>',
  check: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 6 9 17l-5-5"/></svg>',
};
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const linkify = s => esc(s).replace(/\bhttps?:\/\/[^\s<]+[^\s<.,;:!?)]/g, u => `<a href="${u}" target="_blank" rel="noopener nofollow">${u}</a>`).replace(/\n/g, "<br>");
const store = { get() { try { return JSON.parse(localStorage.getItem(KEY) || "null"); } catch { return null; } }, set(v) { try { localStorage.setItem(KEY, JSON.stringify(v)); } catch { /* private mode */ } } };

async function call(action, data) {
  let r;
  try { r = await fetch(SITE.base + "api/messages.php", { method: "POST", headers: { "Content-Type": "application/json" }, credentials: "same-origin", body: JSON.stringify({ action, site: SITE.site, ...data }) }); }
  catch { throw new Error("You seem to be offline. Please try again."); }
  let j = null; try { j = await r.json(); } catch { /* fall through */ }
  if (!j) throw new Error("Messages aren't available right now — please email me instead.");
  if (!j.ok) throw new Error(j.error || "Something went wrong.");
  return j.data;
}

/* ---------- Cloudflare Turnstile (only when enabled in the admin) ---------- */
let tsLoading = null;
function turnstile(el) {
  const key = SITE.chat?.turnstile; if (!key || !el) return null;
  tsLoading ||= new Promise(res => { const s = document.createElement("script"); s.src = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit"; s.async = true; s.onload = res; s.onerror = res; document.head.appendChild(s); });
  const st = { token: "", id: null };
  tsLoading.then(() => { if (window.turnstile) st.id = window.turnstile.render(el, { sitekey: key, theme: "dark", size: "flexible", callback: t => (st.token = t), "expired-callback": () => (st.token = "") }); });
  st.reset = () => { st.token = ""; if (st.id !== null) try { window.turnstile.reset(st.id); } catch { /* ignore */ } };
  return st;
}

/* ---------- styles (shared by the 3D ride and the classic site) ---------- */
function css() {
  if (document.getElementById("kkm-css")) return;
  const s = document.createElement("style"); s.id = "kkm-css";
  s.textContent = `
.kkm-fab{position:fixed;z-index:65;right:calc(env(safe-area-inset-right,0px) + 22px);bottom:calc(env(safe-area-inset-bottom,0px) + 22px);width:56px;height:56px;border-radius:50%;border:1px solid rgba(255,255,255,.16);background:linear-gradient(140deg,var(--gold,#f4c45f),#e0a23a);color:#15110a;display:grid;place-items:center;cursor:pointer;box-shadow:0 14px 40px rgba(0,0,0,.45);transition:transform .25s cubic-bezier(.22,1,.36,1)}
.kkm-fab:hover{transform:translateY(-2px) scale(1.04)}.kkm-fab svg{width:24px;height:24px}
.kkm-dot{position:absolute;top:2px;right:2px;width:13px;height:13px;border-radius:50%;background:#ff5d5d;border:2px solid #0b0d12;display:none}.has-unread .kkm-dot{display:block}
.kkm{position:fixed;z-index:80;right:calc(env(safe-area-inset-right,0px) + 20px);bottom:calc(env(safe-area-inset-bottom,0px) + 90px);width:min(380px,calc(100vw - 24px));height:min(580px,calc(100vh - 120px));display:flex;flex-direction:column;border-radius:22px;overflow:hidden;background:rgba(12,14,19,.94);backdrop-filter:blur(18px);-webkit-backdrop-filter:blur(18px);border:1px solid rgba(255,255,255,.12);box-shadow:0 30px 80px rgba(0,0,0,.55);color:#eef0f3;font:400 14.5px/1.5 "Inter Tight",system-ui,sans-serif;opacity:0;transform:translateY(14px) scale(.98);transform-origin:bottom right;pointer-events:none;transition:opacity .28s,transform .35s cubic-bezier(.22,1,.36,1)}
.kkm--top{bottom:auto;top:calc(env(safe-area-inset-top,0px) + 74px);transform-origin:top right;transform:translateY(-10px) scale(.98)}
.kkm.is-open{opacity:1;transform:none;pointer-events:auto}
.kkm__head{display:flex;gap:12px;align-items:center;padding:16px 16px 14px;border-bottom:1px solid rgba(255,255,255,.08);background:linear-gradient(180deg,rgba(244,196,95,.08),transparent)}
.kkm__ava{width:42px;height:42px;border-radius:50%;object-fit:cover;background:#1b2030;flex:none;border:1px solid rgba(255,255,255,.14)}
.kkm__who{min-width:0;flex:1}.kkm__who b{display:block;font-size:15.5px;font-weight:600}.kkm__who small{display:flex;align-items:center;gap:6px;color:#9aa1ad;font-size:12.5px}
.kkm__who small i{width:7px;height:7px;border-radius:50%;background:#7d8490;flex:none}.kkm__who small i.on{background:#4ade80;box-shadow:0 0 0 3px rgba(74,222,128,.18)}
.kkm__btn{width:34px;height:34px;border-radius:50%;border:0;background:rgba(255,255,255,.06);color:#c9ced6;display:grid;place-items:center;cursor:pointer;flex:none}.kkm__btn:hover{background:rgba(255,255,255,.14);color:#fff}.kkm__btn svg{width:17px;height:17px}
.kkm__btn.is-spin svg{animation:kkmspin .8s linear infinite}@keyframes kkmspin{to{transform:rotate(360deg)}}
.kkm__msgs{flex:1;overflow-y:auto;padding:16px;display:flex;flex-direction:column;gap:10px;scrollbar-width:thin}
.kkm__m{max-width:84%;padding:9px 13px;border-radius:16px;word-wrap:break-word;line-height:1.45;animation:kkmin .3s ease-out}
.kkm__m a{color:inherit;text-decoration:underline}
.kkm__m--them{align-self:flex-start;background:rgba(255,255,255,.07);border:1px solid rgba(255,255,255,.08);border-bottom-left-radius:6px}
.kkm__m--you{align-self:flex-end;background:var(--gold,#f4c45f);color:#16120a;border-bottom-right-radius:6px}
.kkm__m small{display:block;margin-top:3px;font-size:11px;opacity:.62}
.kkm__m--ai{border-color:rgba(143,179,255,.35);background:rgba(61,123,255,.12)}
.kkm__note{align-self:center;text-align:center;color:#8a919c;font-size:12.5px;max-width:90%}
.kkm__typing{align-self:flex-start;display:none;gap:4px;padding:12px 14px;border-radius:16px;background:rgba(255,255,255,.07)}.kkm__typing.is-on{display:flex}
.kkm__typing i{width:6px;height:6px;border-radius:50%;background:#aab1bc;animation:kkmdot 1s infinite}.kkm__typing i:nth-child(2){animation-delay:.15s}.kkm__typing i:nth-child(3){animation-delay:.3s}
@keyframes kkmdot{50%{opacity:.25;transform:translateY(-3px)}}@keyframes kkmin{from{opacity:0;transform:translateY(6px)}}
.kkm__form{border-top:1px solid rgba(255,255,255,.08);padding:12px;display:grid;gap:8px;background:rgba(0,0,0,.18)}
.kkm__row{display:grid;grid-template-columns:1fr 1fr;gap:8px}
.kkm input,.kkm textarea,.kkc input,.kkc textarea{width:100%;box-sizing:border-box;border-radius:12px;border:1px solid rgba(255,255,255,.14);background:rgba(255,255,255,.04);color:#f1f2f4;font:inherit;padding:10px 12px;outline:none;transition:border-color .2s,box-shadow .2s}
.kkm input:focus,.kkm textarea:focus,.kkc input:focus,.kkc textarea:focus{border-color:rgba(244,196,95,.6);box-shadow:0 0 0 3px rgba(244,196,95,.14)}
.kkm textarea{resize:none;min-height:46px;max-height:140px}
.kkm__send{display:flex;gap:8px;align-items:flex-end}.kkm__send textarea{flex:1}
.kkm__go{height:46px;min-width:46px;padding:0 14px;border-radius:12px;border:0;background:var(--gold,#f4c45f);color:#15110a;font:600 14px "Inter Tight",sans-serif;display:inline-flex;align-items:center;justify-content:center;gap:7px;cursor:pointer}.kkm__go:disabled{opacity:.55;cursor:progress}.kkm__go svg{width:17px;height:17px}
.kkm__meta{display:flex;justify-content:space-between;gap:8px;color:#7f8692;font-size:11.5px}.kkm__meta button{border:0;background:none;color:#9fb6ff;font:inherit;cursor:pointer;padding:0}
.kkm__err,.kkc__err{color:#ff8a8a;font-size:12.5px;min-height:0}
.kkm__hp,.kkc__hp{position:absolute!important;left:-9999px!important;width:1px;height:1px;opacity:0}
.kkc{display:grid;gap:10px;margin-top:18px;max-width:560px}.kkc__row{display:grid;grid-template-columns:1fr 1fr;gap:10px}
.kkc textarea{min-height:120px;resize:vertical}
.kkc__ok{display:flex;gap:10px;align-items:flex-start;padding:14px 16px;border-radius:14px;background:rgba(74,222,128,.08);border:1px solid rgba(74,222,128,.3);color:#c9f5d9}.kkc__ok svg{width:20px;height:20px;flex:none;color:#4ade80}
@media (max-width:640px){.kkm,.kkm--top{left:8px;right:8px;width:auto;top:auto;bottom:calc(env(safe-area-inset-bottom,0px) + 8px);height:min(78vh,620px);transform-origin:bottom center;transform:translateY(24px)}.kkm.is-open{transform:none}.kkm__row,.kkc__row{grid-template-columns:1fr}.kkm-fab{width:52px;height:52px;right:14px;bottom:calc(env(safe-area-inset-bottom,0px) + 14px)}}
@media (prefers-reduced-motion:reduce){.kkm,.kkm-fab,.kkm__m{transition:none;animation:none}}`;
  document.head.appendChild(s);
}

/**
 * The floating message box.
 * @param {{trigger?: HTMLElement, placement?: "fab"|"top", manual?: boolean}} o  trigger = an existing button (the ride's top bar); otherwise a round button is added.
 *   manual = the button is shared with the assistant (src/assistant.js decides which window it opens).
 */
export function mountMessageBox({ trigger = null, placement = "fab", manual = false } = {}) {
  const cfg = SITE.chat;
  if (!SITE.loaded || !cfg?.enabled) { if (trigger) trigger.hidden = true; return null; }
  css();
  const btn = trigger || Object.assign(document.createElement("button"), { className: "kkm-fab", type: "button", innerHTML: SVG.msg });
  if (!manual) btn.setAttribute("aria-label", cfg.title || "Send me a message");
  btn.setAttribute("aria-expanded", "false"); btn.hidden = false;
  if (!btn.querySelector(".kkm-dot")) btn.insertAdjacentHTML("beforeend", '<span class="kkm-dot" aria-hidden="true"></span>');
  if (!trigger) document.body.appendChild(btn);

  const panel = document.createElement("section");
  panel.className = "kkm" + (placement === "top" ? " kkm--top" : "");
  panel.setAttribute("role", "dialog"); panel.setAttribute("aria-label", cfg.title || "Messages"); panel.hidden = true;
  const portrait = PROFILE.portrait ? (/^(https?:|\/)/.test(PROFILE.portrait) ? PROFILE.portrait : SITE.base + PROFILE.portrait) : "";
  panel.innerHTML = `<header class="kkm__head">${portrait ? `<img class="kkm__ava" src="${esc(portrait)}" alt="">` : `<span class="kkm__ava"></span>`}
      <div class="kkm__who"><b>${esc(cfg.title || "Message me")}</b><small><i data-online></i><span data-status>${esc(cfg.offline || "I usually reply within a day.")}</span></small></div>
      <button type="button" class="kkm__btn" data-refresh title="Check for replies" aria-label="Check for replies">${SVG.refresh}</button>
      <button type="button" class="kkm__btn" data-close aria-label="Close">${SVG.x}</button></header>
    <div class="kkm__msgs" data-msgs aria-live="polite"></div>
    <form class="kkm__form" data-form novalidate>
      <div class="kkm__row" data-ident><input name="name" autocomplete="name" maxlength="120" placeholder="Your name (optional)">${cfg.askEmail ? `<input name="email" type="email" autocomplete="email" maxlength="190" placeholder="Email — to get my reply">` : ""}</div>
      <input class="kkm__hp" name="website" tabindex="-1" autocomplete="off" aria-hidden="true">
      <div data-ts></div>
      <div class="kkm__send"><textarea name="message" rows="1" maxlength="2000" placeholder="Write a message…" aria-label="Message" required></textarea><button class="kkm__go" type="submit" aria-label="Send">${SVG.send}</button></div>
      <div class="kkm__err" data-err role="alert"></div>
      <div class="kkm__meta"><span data-foot></span><button type="button" data-add-email hidden>Add your email</button></div></form>`;
  document.body.appendChild(panel);
  const $ = s => panel.querySelector(s);
  const msgs = $("[data-msgs]"), form = $("[data-form]"), F = n => form.elements.namedItem(n), ta = F("message"), err = $("[data-err]");
  let st = store.get() || {}, loaded = false, ts = null;

  const bubble = m => {
    const who = m.from === "you" ? "you" : m.from === "system" ? "note" : "them";
    if (who === "note") return `<p class="kkm__note">${esc(m.body)}</p>`;
    const t = m.at ? new Date(m.at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }) : "";
    return `<div class="kkm__m kkm__m--${who}${m.from === "ai" ? " kkm__m--ai" : ""}" data-id="${m.id || ""}">${linkify(m.body)}<small>${m.from === "ai" ? "AI assistant · " : ""}${esc(t)}</small></div>`;
  };
  const typing = `<div class="kkm__typing" data-typing><i></i><i></i><i></i></div>`;
  const renderAll = list => {
    msgs.innerHTML = bubble({ from: "owner", body: cfg.welcome || "Hi! Leave a message and I'll get back to you." }) + list.map(bubble).join("") + typing;
    msgs.scrollTop = msgs.scrollHeight;
  };
  const append = list => {
    const t = $("[data-typing]");
    for (const m of list) if (!msgs.querySelector(`[data-id="${m.id}"]`)) t.insertAdjacentHTML("beforebegin", bubble(m));
    msgs.scrollTop = msgs.scrollHeight;
  };
  const remember = data => {
    const ids = (data.messages || []).map(m => m.id);
    if (ids.length) st.last = Math.max(st.last || 0, ...ids);
    if (data.hasEmail) st.hasEmail = true;
    store.set(st);
  };
  const foot = online => {
    $("[data-online]").classList.toggle("on", !!online);
    $("[data-status]").textContent = online ? "Online now — I'll reply here" : (cfg.ai ? "I'm away — my AI assistant can answer, and I'll follow up" : (cfg.offline || "I usually reply within a day"));
    const started = !!st.token;
    $("[data-ident]").hidden = started;
    $("[data-foot]").textContent = started ? (st.hasEmail ? "My reply will also reach your email." : "Leave your email so my reply reaches you.") : "Messages are private — only I can read them.";
    $("[data-add-email]").hidden = !started || st.hasEmail || !cfg.askEmail;
  };
  const busy = on => { form.querySelector(".kkm__go").disabled = on; $("[data-typing]")?.classList.toggle("is-on", on && cfg.ai); };

  async function load() {
    err.textContent = "";
    if (!st.token) { renderAll([]); foot(false); call("status", {}).then(r => foot(r.online)).catch(() => {}); return; }
    $("[data-refresh]").classList.add("is-spin");
    try { const r = await call("poll", { token: st.token, after: 0 }); renderAll(r.messages); remember(r); foot(r.online); btn.classList.remove("has-unread"); }
    catch (e) { if (/not found/i.test(e.message)) { st = {}; store.set(st); renderAll([]); foot(false); } else { renderAll([]); err.textContent = e.message; } }
    finally { $("[data-refresh]").classList.remove("is-spin"); }
  }
  function open() {
    panel.hidden = false; requestAnimationFrame(() => panel.classList.add("is-open"));
    btn.setAttribute("aria-expanded", "true"); btn.classList.remove("has-unread");
    if (!loaded) { loaded = true; load(); }
    if (!ts && !st.token) ts = turnstile($("[data-ts]"));
    setTimeout(() => ta.focus(), 120);
  }
  function close() { panel.classList.remove("is-open"); btn.setAttribute("aria-expanded", "false"); setTimeout(() => { if (!panel.classList.contains("is-open")) panel.hidden = true; }, 360); }
  if (!manual) btn.addEventListener("click", () => (panel.classList.contains("is-open") ? close() : open()));
  $("[data-close]").addEventListener("click", close);
  $("[data-refresh]").addEventListener("click", load);
  document.addEventListener("keydown", e => { if (e.key === "Escape" && panel.classList.contains("is-open")) close(); });
  ta.addEventListener("input", () => { ta.style.height = "auto"; ta.style.height = Math.min(140, ta.scrollHeight) + "px"; });
  ta.addEventListener("keydown", e => { if (e.key === "Enter" && !e.shiftKey && !e.isComposing) { e.preventDefault(); form.requestSubmit(); } });
  $("[data-add-email]").addEventListener("click", () => { $("[data-ident]").hidden = false; F("name").hidden = true; F("email")?.focus(); });
  // stop the 3D world from reacting to typing (WASD etc.)
  panel.addEventListener("keydown", e => e.stopPropagation());

  form.addEventListener("submit", async e => {
    e.preventDefault();
    const message = ta.value.trim(); if (!message) return ta.focus();
    const email = F("email")?.value.trim() || "";
    if (email && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) { err.textContent = "That email doesn't look right."; return F("email").focus(); }
    err.textContent = ""; busy(true);
    const mine = { id: "tmp" + Date.now(), from: "you", body: message, at: new Date().toISOString() };
    append([mine]);
    ta.value = ""; ta.style.height = "";
    try {
      let r;
      if (!st.token) {
        r = await call("start", { source: SITE.site === "classic" ? "classic" : "ride", name: F("name").value.trim(), email, message, page: location.pathname + location.hash, website: F("website").value, turnstile: ts?.token || "" });
        st = { token: r.token, last: 0 }; ts?.reset();
      } else {
        r = await call("send", { token: st.token, message, after: st.last || 0, email, name: F("name").value.trim() });
      }
      msgs.querySelector(`[data-id="${mine.id}"]`)?.remove();
      append(r.messages); remember(r); foot(r.online);
      if (email) { st.hasEmail = true; store.set(st); foot(r.online); }
    } catch (e2) {
      msgs.querySelector(`[data-id="${mine.id}"]`)?.remove();
      ta.value = message; err.textContent = e2.message; ts?.reset();
    } finally { busy(false); }
  });

  // one quiet check per visit: has a reply arrived since last time?
  if (st.token) setTimeout(() => {
    call("poll", { token: st.token, after: st.last || 0 }).then(r => {
      const fresh = (r.messages || []).filter(m => m.from !== "you");
      remember(r);
      if (fresh.length && !panel.classList.contains("is-open")) { btn.classList.add("has-unread"); loaded = false; }
    }).catch(() => {});
  }, 7000);

  return { open, close, button: btn, panel, isOpen: () => panel.classList.contains("is-open") };
}

/** A contact form (summit panel, classic site). Creates a conversation the message box can show later. */
export function mountContactForm(container, { onDone } = {}) {
  if (!container || !SITE.loaded || !SITE.chat?.contact) return null;
  css();
  container.innerHTML = `<form class="kkc" novalidate><div class="kkc__row"><input name="name" autocomplete="name" maxlength="120" placeholder="Your name"><input name="email" type="email" autocomplete="email" maxlength="190" placeholder="Your email" required></div>
    <textarea name="message" maxlength="2000" placeholder="What would you like to build or talk about?" required></textarea>
    <input class="kkc__hp" name="website" tabindex="-1" autocomplete="off" aria-hidden="true"><div data-ts></div>
    <div><button class="btn btn--solid" type="submit">${SVG.send}<span>Send message</span></button></div><p class="kkc__err" role="alert"></p></form>`;
  const form = container.querySelector("form"), F = n => form.elements.namedItem(n), err = container.querySelector(".kkc__err"), ts = turnstile(container.querySelector("[data-ts]"));
  form.querySelector("button svg").style.cssText = "width:18px;height:18px";
  form.addEventListener("keydown", e => e.stopPropagation());
  form.addEventListener("submit", async e => {
    e.preventDefault();
    const v = { name: F("name").value.trim(), email: F("email").value.trim(), message: F("message").value.trim() };
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v.email)) { err.textContent = "Add your email so I can reply."; return F("email").focus(); }
    if (!v.message) { err.textContent = "Write a message first."; return F("message").focus(); }
    err.textContent = "";
    const b = form.querySelector("button[type=submit]"); b.disabled = true;
    try {
      const r = await call("start", { source: "contact", ...v, page: location.pathname + location.hash, website: F("website").value, turnstile: ts?.token || "" });
      store.set({ token: r.token, last: Math.max(0, ...(r.messages || []).map(m => m.id)), hasEmail: true });
      container.innerHTML = `<div class="kkc__ok">${SVG.check}<div><b>Thanks${v.name ? ", " + esc(v.name.split(" ")[0]) : ""}!</b> Your message is in my inbox — I'll reply to <b>${esc(v.email)}</b>.</div></div>`;
      onDone?.();
    } catch (e2) { err.textContent = e2.message; ts?.reset(); b.disabled = false; }
  });
  return form;
}
