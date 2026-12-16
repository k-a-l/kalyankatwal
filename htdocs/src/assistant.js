/* =========================================================
   The portfolio assistant — a small chat window that answers
   visitors' questions about the portfolio. Called "Saathi"
   unless it's renamed in the admin (Assistant settings).

   • answers come from the published content, in the browser
     (src/assistant-brain.js): instant, free, works offline
   • optionally, an open-source AI model answers the open-ended
     questions (api/ask.php) — switched on in the admin
   • shares one button and window with the message box:
     two tabs, "Ask <name>" and "Message <first name>"
   • can take visitors where they want to go ("take me to the projects")
   ========================================================= */
import { SITE } from "./content.js";
import { PROFILE } from "./config.js";

const KEY = "kk-ask-v1", HELLO = "kk-ask-hello";
const SMALL = ["greet", "thanks", "bye", "how", "empty"];
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const wait = ms => new Promise(r => setTimeout(r, ms));
const isBot = () => /bot|crawl|spider|headless/i.test(navigator.userAgent);
const session = {
  get(k) { try { return JSON.parse(sessionStorage.getItem(k) || "null"); } catch { return null; } },
  set(k, v) { try { sessionStorage.setItem(k, JSON.stringify(v)); } catch { /* private mode */ } },
};

const ICON = {
  bot: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 7.5V4.6"/><circle cx="12" cy="3.4" r="1.2"/><rect x="4" y="7.5" width="16" height="12" rx="5"/><path d="M9.3 12.6v.8M14.7 12.6v.8"/><path d="M9.9 16c1.3.8 2.9.8 4.2 0"/><path d="M2 12.2v2.6M22 12.2v2.6"/></svg>',
  face: '<svg viewBox="0 0 40 40" aria-hidden="true"><path d="M20 12.4V8.6" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/><circle cx="20" cy="7" r="2.3" fill="currentColor"/><rect x="8.5" y="12.5" width="23" height="18.5" rx="8" fill="none" stroke="currentColor" stroke-width="2.3"/><circle cx="15.6" cy="20.6" r="2.3" fill="currentColor"/><circle cx="24.4" cy="20.6" r="2.3" fill="currentColor"/><path d="M16.6 25.4q3.4 2.4 6.8 0" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>',
  msg: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7.9 20A9 9 0 1 0 4 16.1L2 22z"/></svg>',
  x: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M18 6 6 18M6 6l12 12"/></svg>',
  send: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m22 2-7 20-4-9-9-4z"/><path d="M22 2 11 13"/></svg>',
  reset: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5"/></svg>',
  out: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7 17 17 7M8 7h9v9"/></svg>',
};

/** Is the assistant switched on for this site (3D ride or classic)? */
export function assistantOn(site = SITE.site) {
  const a = SITE.assistant;
  return !!(SITE.loaded && a?.enabled && (site === "classic" ? a.classic !== false : a.ride !== false));
}

/* ---------------- a tiny, safe markdown: paragraphs, - lists, 1. lists, **bold**, _italic_, links ---------------- */
const safeHref = h => { const u = String(h || "").trim(); return /^(https?:|mailto:|tel:)/i.test(u) || (/^[/#.]|^[\w-]+(\/|\.|$)/.test(u) && !/^\s*(javascript|data|vbscript):/i.test(u)) ? u : "#"; };
function inline(s) {
  let t = esc(s);
  t = t.replace(/\[([^\]]{1,80})\]\(((?:https?:\/\/|mailto:)[^\s)]+)\)/g, (m, label, href) => `<a href="${href}" target="_blank" rel="noopener nofollow">${label}</a>`);
  t = t.replace(/(^|[\s(])(https?:\/\/[^\s<]+[^\s<.,;:!?)])/g, (m, pre, u) => `${pre}<a href="${u}" target="_blank" rel="noopener nofollow">${u.replace(/^https?:\/\//, "").replace(/\/$/, "")}</a>`);
  t = t.replace(/(^|[\s(])([\w.%+-]+@[\w.-]+\.[a-z]{2,})(?=[\s).,;!?]|$)/gi, (m, pre, e) => `${pre}<a href="mailto:${e}">${e}</a>`);
  return t.replace(/\*\*([^*]+)\*\*/g, "<b>$1</b>").replace(/(^|[\s(])_([^_]+)_(?=[\s).,;!?]|$)/g, "$1<i>$2</i>").replace(/`([^`]+)`/g, "<code>$1</code>");
}
function md(s) {
  let html = "", open = null;
  const close = () => { if (open) { html += `</${open}>`; open = null; } };
  for (const raw of String(s || "").split(/\r?\n/)) {
    const l = raw.trimEnd(); let m;
    if ((m = l.match(/^\s*[-*•]\s+(.*)$/))) { if (open !== "ul") { close(); html += "<ul>"; open = "ul"; } html += `<li>${inline(m[1])}</li>`; continue; }
    if ((m = l.match(/^\s*\d+[.)]\s+(.*)$/))) { if (open !== "ol") { close(); html += "<ol>"; open = "ol"; } html += `<li>${inline(m[1])}</li>`; continue; }
    close();
    if (!l.trim()) continue;
    const h = l.match(/^#{1,6}\s+(.*)$/);
    html += `<p>${inline(h ? `**${h[1].replace(/\*\*/g, "")}**` : l)}</p>`;
  }
  close();
  return html;
}

/* ---------------- styles (match the message box) ---------------- */
function css() {
  if (document.getElementById("kka-css")) return;
  const s = document.createElement("style"); s.id = "kka-css";
  s.textContent = `
.kkm-fab{position:fixed;z-index:65;right:calc(env(safe-area-inset-right,0px) + 22px);bottom:calc(env(safe-area-inset-bottom,0px) + 22px);width:56px;height:56px;border-radius:50%;border:1px solid rgba(255,255,255,.16);background:linear-gradient(140deg,var(--gold,#f4c45f),#e0a23a);color:#15110a;display:grid;place-items:center;cursor:pointer;box-shadow:0 14px 40px rgba(0,0,0,.45);transition:transform .25s cubic-bezier(.22,1,.36,1)}
.kkm-fab:hover{transform:translateY(-2px) scale(1.04)}.kkm-fab svg{width:25px;height:25px}
.kkm-dot{position:absolute;top:2px;right:2px;width:13px;height:13px;border-radius:50%;background:#ff5d5d;border:2px solid #0b0d12;display:none}.has-unread .kkm-dot{display:block}
@media (max-width:640px){.kkm-fab{width:52px;height:52px;right:14px;bottom:calc(env(safe-area-inset-bottom,0px) + 14px)}}
.kka{position:fixed;z-index:80;right:calc(env(safe-area-inset-right,0px) + 20px);bottom:calc(env(safe-area-inset-bottom,0px) + 90px);width:min(400px,calc(100vw - 24px));height:min(620px,calc(100vh - 120px));display:flex;flex-direction:column;border-radius:22px;overflow:hidden;background:rgba(12,14,19,.95);backdrop-filter:blur(18px);-webkit-backdrop-filter:blur(18px);border:1px solid rgba(255,255,255,.12);box-shadow:0 30px 80px rgba(0,0,0,.55);color:#eef0f3;font:400 14.5px/1.5 "Inter Tight",system-ui,sans-serif;opacity:0;transform:translateY(14px) scale(.98);transform-origin:bottom right;pointer-events:none;transition:opacity .28s,transform .35s cubic-bezier(.22,1,.36,1)}
.kka--top{bottom:auto;top:calc(env(safe-area-inset-top,0px) + 74px);transform-origin:top right;transform:translateY(-10px) scale(.98)}
.kka.is-open{opacity:1;transform:none;pointer-events:auto}
.kka__head{display:flex;gap:12px;align-items:center;padding:14px 14px 12px 16px;background:linear-gradient(180deg,rgba(244,196,95,.09),transparent)}
.kka__ava{width:42px;height:42px;border-radius:50%;flex:none;object-fit:cover;border:1px solid rgba(255,255,255,.16)}
.kka__ava--bot{display:grid;place-items:center;background:linear-gradient(145deg,#f7d58a,var(--gold,#f4c45f) 45%,#d9962f);color:#1a1407;border-color:rgba(255,255,255,.3)}.kka__ava--bot svg{width:72%;height:72%}
.kka__who{min-width:0;flex:1}.kka__who b{display:block;font-size:15.5px;font-weight:600;letter-spacing:-.01em}
.kka__who small{display:flex;align-items:center;gap:6px;color:#9aa1ad;font-size:12.5px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.kka__who small i{width:7px;height:7px;border-radius:50%;background:#4ade80;box-shadow:0 0 0 3px rgba(74,222,128,.16);flex:none}
.kka__btn{width:34px;height:34px;border-radius:50%;border:0;background:rgba(255,255,255,.06);color:#c9ced6;display:grid;place-items:center;cursor:pointer;flex:none}.kka__btn:hover{background:rgba(255,255,255,.14);color:#fff}.kka__btn svg{width:16px;height:16px}
.kka-tabs{display:grid;grid-template-columns:1fr 1fr;gap:4px;margin:0 12px 10px;padding:4px;border-radius:14px;background:rgba(255,255,255,.05);border:1px solid rgba(255,255,255,.08)}
.kka-tabs button{display:flex;align-items:center;justify-content:center;gap:7px;min-width:0;padding:8px 10px;border:0;border-radius:10px;background:none;color:#aab1bc;font:600 13px/1.2 "Inter Tight",system-ui,sans-serif;cursor:pointer;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;transition:background .2s,color .2s}
.kka-tabs button svg{width:15px;height:15px;flex:none}.kka-tabs button:hover{color:#fff}.kka-tabs button[aria-selected=true]{background:rgba(244,196,95,.16);color:var(--gold,#f4c45f)}
.kkm .kka-tabs{margin-top:10px}
.kka__msgs{flex:1;overflow-y:auto;padding:6px 14px 14px;display:flex;flex-direction:column;gap:10px;scrollbar-width:thin;overscroll-behavior:contain;border-top:1px solid rgba(255,255,255,.07)}
.kka__m{max-width:88%;padding:10px 13px;border-radius:16px;word-wrap:break-word;line-height:1.5;animation:kkain .3s ease-out}
.kka__m p{margin:0 0 6px}.kka__m p:last-child{margin-bottom:0}.kka__m ul,.kka__m ol{margin:4px 0 6px;padding-left:18px}.kka__m ul{list-style:disc}.kka__m ol{list-style:decimal}.kka__m li{margin:2px 0}.kka__m li::marker{color:var(--gold,#f4c45f)}
.kka__m a{color:#ffd88a;text-decoration:underline;text-underline-offset:2px;word-break:break-word}.kka__m code{font:12.5px/1 "JetBrains Mono",monospace;background:rgba(255,255,255,.08);padding:1px 5px;border-radius:5px}
.kka__m--bot{align-self:flex-start;background:rgba(255,255,255,.06);border:1px solid rgba(255,255,255,.08);border-bottom-left-radius:6px}
.kka__m--bot.is-ai{border-color:rgba(143,179,255,.3);background:rgba(61,123,255,.1)}
.kka__m--you{align-self:flex-end;background:var(--gold,#f4c45f);color:#16120a;border-bottom-right-radius:6px;white-space:pre-wrap}
.kka__src{display:block;margin-top:6px;font-size:11px;color:#8fb3ff;opacity:.85}
.kka__acts{display:flex;flex-wrap:wrap;gap:6px;margin-top:9px}
.kka__act{display:inline-flex;align-items:center;gap:5px;padding:6px 11px;border-radius:999px;border:1px solid rgba(244,196,95,.5);background:rgba(244,196,95,.07);color:var(--gold,#f4c45f);font:600 12.5px/1.2 "Inter Tight",system-ui,sans-serif;text-decoration:none!important;cursor:pointer;transition:background .2s,color .2s}
.kka__act svg{width:11px;height:11px}.kka__act:hover{background:var(--gold,#f4c45f);color:#16120a}.kka__act.is-primary{background:var(--gold,#f4c45f);color:#16120a}.kka__act.is-primary:hover{filter:brightness(1.08)}
.kka__chips{align-self:flex-start;display:flex;flex-wrap:wrap;gap:6px;max-width:100%;animation:kkain .35s ease-out}
.kka__chip{padding:6px 11px;border-radius:999px;border:1px solid rgba(255,255,255,.14);background:rgba(255,255,255,.04);color:#d9dde3;font:500 12.5px/1.25 "Inter Tight",system-ui,sans-serif;cursor:pointer;text-align:left;transition:border-color .2s,background .2s,color .2s}.kka__chip:hover{border-color:rgba(244,196,95,.6);color:#fff;background:rgba(244,196,95,.08)}
.kka__typing{align-self:flex-start;display:none;gap:4px;padding:12px 14px;border-radius:16px;background:rgba(255,255,255,.07)}.kka__typing.is-on{display:flex}
.kka__typing i{width:6px;height:6px;border-radius:50%;background:#aab1bc;animation:kkadot 1s infinite}.kka__typing i:nth-child(2){animation-delay:.15s}.kka__typing i:nth-child(3){animation-delay:.3s}
@keyframes kkadot{50%{opacity:.25;transform:translateY(-3px)}}@keyframes kkain{from{opacity:0;transform:translateY(6px)}}
.kka__form{border-top:1px solid rgba(255,255,255,.08);padding:10px 12px 8px;display:grid;gap:6px;background:rgba(0,0,0,.18)}
.kka__send{display:flex;gap:8px;align-items:flex-end}
.kka__send textarea{flex:1;box-sizing:border-box;min-height:44px;max-height:120px;resize:none;border-radius:12px;border:1px solid rgba(255,255,255,.14);background:rgba(255,255,255,.04);color:#f1f2f4;font:inherit;padding:10px 12px;outline:none;transition:border-color .2s,box-shadow .2s}
.kka__send textarea:focus{border-color:rgba(244,196,95,.6);box-shadow:0 0 0 3px rgba(244,196,95,.14)}
.kka__go{height:44px;width:44px;flex:none;border-radius:12px;border:0;background:var(--gold,#f4c45f);color:#15110a;display:grid;place-items:center;cursor:pointer}.kka__go:disabled{opacity:.5;cursor:progress}.kka__go svg{width:17px;height:17px}
.kka__foot{margin:0;color:#7f8692;font-size:11px;line-height:1.35;text-align:center}
.kka-nudge{position:fixed;z-index:79;display:flex;align-items:center;gap:10px;max-width:min(300px,calc(100vw - 32px));padding:10px 10px 10px 10px;border-radius:16px;background:rgba(14,16,22,.96);border:1px solid rgba(244,196,95,.35);box-shadow:0 16px 44px rgba(0,0,0,.45);color:#eef0f3;font:500 13.5px/1.4 "Inter Tight",system-ui,sans-serif;cursor:pointer;opacity:0;transform:translateY(8px);transition:opacity .35s,transform .35s cubic-bezier(.22,1,.36,1)}
.kka-nudge.is-on{opacity:1;transform:none}.kka-nudge p{margin:0}.kka-nudge b{color:var(--gold,#f4c45f)}.kka-nudge .kka__ava{width:34px;height:34px}
.kka-nudge::after{content:"";position:absolute;right:var(--ar,22px);width:12px;height:12px;background:inherit;border:inherit;border-width:0 1px 1px 0;transform:rotate(45deg)}
.kka-nudge--fab{right:calc(env(safe-area-inset-right,0px) + 22px);bottom:calc(env(safe-area-inset-bottom,0px) + 92px)}.kka-nudge--fab::after{bottom:-7px}
.kka-nudge--top{transform:translateY(-8px)}.kka-nudge--top::after{top:-7px;border-width:1px 0 0 1px}
.kka-nudge__x{flex:none;align-self:flex-start;width:24px;height:24px;border-radius:50%;border:0;background:rgba(255,255,255,.08);color:#c9ced6;font-size:15px;line-height:1;cursor:pointer}
@media (max-width:640px){.kka,.kka--top{left:8px;right:8px;width:auto;top:auto;bottom:calc(env(safe-area-inset-bottom,0px) + 8px);height:min(80vh,640px);transform-origin:bottom center;transform:translateY(24px)}.kka.is-open{transform:none}.kka__m{max-width:92%}}
@media (prefers-reduced-motion:reduce){.kka,.kka__m,.kka__chips,.kka-nudge{transition:none;animation:none}}`;
  document.head.appendChild(s);
}

/**
 * Mounts the assistant.
 * @param {{trigger?: HTMLElement|null, placement?: "fab"|"top", messages?: ReturnType<import("./messagebox.js").mountMessageBox>|null, go?: (stopId: string) => void}} o
 *   trigger   the button that opens it (the ride's top bar); otherwise the message box's round button, or a new one
 *   messages  the message box, shown as the second tab
 *   go        how this site travels to a stop ("origin", "roots", … "summit")
 */
export function mountAssistant({ trigger = null, placement = "fab", messages = null, go = null } = {}) {
  if (!assistantOn()) return null;
  css();
  const cfg = SITE.assistant, site = SITE.site;
  const first = PROFILE.firstName || String(PROFILE.name || "").split(" ")[0] || "me";
  const [he, him, his] = { she: ["she", "her", "her"], they: ["they", "them", "their"] }[cfg.pronoun] || ["he", "him", "his"];
  const fill = s => String(s || "").replace(/\{(bot|first|name|he|him|his)\}/gi, (m, k) => ({ bot: cfg.name || "Saathi", first, name: PROFILE.name || first, he, him, his }[k.toLowerCase()]));
  const name = cfg.name || "Saathi";
  const abs = u => (/^(https?:|\/|data:)/.test(u) ? u : (SITE.base || "") + u);
  const avatar = () => (cfg.avatar ? `<img class="kka__ava" src="${esc(abs(cfg.avatar))}" alt="">` : `<span class="kka__ava kka__ava--bot" aria-hidden="true">${ICON.face}</span>`);
  const label = messages ? `Ask ${name} or message ${first}` : `Ask ${name}`;

  /* ---- the button ---- */
  const btn = trigger || messages?.button || Object.assign(document.createElement("button"), { className: "kkm-fab", type: "button" });
  const unread = btn.classList.contains("has-unread");
  btn.innerHTML = `${ICON.bot}<span class="kkm-dot" aria-hidden="true"></span>`;
  btn.classList.toggle("has-unread", unread);
  btn.setAttribute("aria-label", label); btn.title = label; btn.setAttribute("aria-expanded", "false"); btn.hidden = false;
  btn.classList.add("kka-trigger");
  if (!btn.isConnected) document.body.appendChild(btn);

  /* ---- the window ---- */
  const tabs = active => (messages ? `<div class="kka-tabs" role="tablist" aria-label="Assistant or messages">
      <button type="button" role="tab" data-tab="ask" aria-selected="${active === "ask"}">${ICON.bot}<span>Ask ${esc(name)}</span></button>
      <button type="button" role="tab" data-tab="msg" aria-selected="${active === "msg"}">${ICON.msg}<span>Message ${esc(first)}</span></button></div>` : "");
  const panel = document.createElement("section");
  panel.className = `kka${placement === "top" ? " kka--top" : ""}`;
  panel.setAttribute("role", "dialog"); panel.setAttribute("aria-label", `Ask ${name}`); panel.hidden = true;
  const foot = [`Answers come from ${first}'s portfolio`, cfg.ai && "AI answers can make mistakes", cfg.log && "questions are saved anonymously"].filter(Boolean).join(" · ");
  panel.innerHTML = `<header class="kka__head">${avatar()}<div class="kka__who"><b>${esc(name)}</b><small><i></i><span>${esc(fill(cfg.subtitle) || `${first}'s assistant`)}</span></small></div>
      <button type="button" class="kka__btn" data-reset title="New conversation" aria-label="New conversation">${ICON.reset}</button>
      <button type="button" class="kka__btn" data-close aria-label="Close">${ICON.x}</button></header>
    ${tabs("ask")}
    <div class="kka__msgs" data-msgs aria-live="polite"></div>
    <form class="kka__form" data-form><div class="kka__send"><textarea rows="1" maxlength="500" placeholder="Ask about ${esc(first)}'s work…" aria-label="Your question"></textarea>
      <button class="kka__go" type="submit" aria-label="Ask">${ICON.send}</button></div><p class="kka__foot">${esc(foot)}.</p></form>`;
  document.body.appendChild(panel);
  // the message box gets the same tabs, to come back here
  if (messages?.panel && !messages.panel.querySelector(".kka-tabs")) messages.panel.querySelector(".kkm__head")?.insertAdjacentHTML("afterend", tabs("msg"));

  const $ = s => panel.querySelector(s);
  const list = $("[data-msgs]"), form = $("[data-form]"), ta = form.querySelector("textarea"), sendBtn = form.querySelector(".kka__go");
  let state = session.get(KEY) || { msgs: [], topic: null };
  let busy = false, brain = null, started = false;
  let last = session.get(`${KEY}-tab`) || "ask";
  const isOpen = () => panel.classList.contains("is-open");

  /* ---- brain (loaded on first use) ---- */
  let brainP = null;
  const getBrain = () => (brainP ||= import("./assistant-brain.js").then(m => (brain = m.createBrain({ config: cfg, site, canMessage: !!messages }))));

  /* ---- rendering ---- */
  const act = (a, i, j) => {
    const cls = `kka__act${a.kind === "message" ? " is-primary" : ""}`;
    if (a.kind === "link") return `<a class="${cls}" href="${esc(safeHref(a.href))}"${a.same ? "" : ' target="_blank" rel="noopener"'}${a.download ? " download" : ""}>${esc(a.label)}${a.same || a.download ? "" : ICON.out}</a>`;
    if (a.kind === "install") return `<button type="button" class="${cls}" data-pwa-install>${esc(a.label)}</button>`;
    return `<button type="button" class="${cls}" data-act="${i}:${j}">${esc(a.label)}</button>`;
  };
  const bubble = (m, i) => (m.who === "you"
    ? `<div class="kka__m kka__m--you">${esc(m.text)}</div>`
    : `<div class="kka__m kka__m--bot${m.src === "ai" ? " is-ai" : ""}">${md(m.text)}${m.acts?.length ? `<div class="kka__acts">${m.acts.map((a, j) => act(a, i, j)).join("")}</div>` : ""}${m.src === "ai" ? '<small class="kka__src">AI answer · open-source model</small>' : ""}</div>`);
  const chipsHtml = (m, i) => (m.chips?.length ? `<div class="kka__chips" data-chips>${m.chips.map((c, j) => `<button type="button" class="kka__chip" data-chip="${i}:${j}">${esc(c.label)}</button>`).join("")}</div>` : "");
  const typing = '<div class="kka__typing" data-typing aria-label="Typing"><i></i><i></i><i></i></div>';
  function render() {
    const lastBot = state.msgs.map(m => m.who).lastIndexOf("bot");
    list.innerHTML = state.msgs.map((m, i) => bubble(m, i) + (i === lastBot && i === state.msgs.length - 1 ? chipsHtml(m, i) : "")).join("") + typing;
    list.scrollTop = list.scrollHeight;
  }
  function push(m) {
    state.msgs.push(m);
    if (state.msgs.length > 40) { state.msgs = state.msgs.slice(-40); render(); }
    else {
      list.querySelectorAll("[data-chips]").forEach(c => c.remove());
      const i = state.msgs.length - 1;
      $("[data-typing]").insertAdjacentHTML("beforebegin", bubble(m, i) + (m.who === "bot" ? chipsHtml(m, i) : ""));
    }
    list.scrollTop = list.scrollHeight;
    save();
  }
  const save = () => session.set(KEY, { msgs: state.msgs.slice(-40), topic: state.topic });
  const setTyping = on => { $("[data-typing]")?.classList.toggle("is-on", on); if (on) list.scrollTop = list.scrollHeight; };
  const welcome = () => push({ who: "bot", text: fill(cfg.greeting) || `Hi! I'm ${name}. Ask me anything about ${first}.`, chips: (cfg.suggestions || []).map(s => ({ kind: "ask", q: fill(s), label: fill(s) })) });

  /* ---- open / close / tabs ---- */
  function open() {
    panel.hidden = false; requestAnimationFrame(() => panel.classList.add("is-open"));
    btn.setAttribute("aria-expanded", "true"); hideNudge();
    if (!started) { started = true; render(); if (!state.msgs.length) welcome(); }
    getBrain().catch(() => {});
    if (matchMedia("(pointer: fine)").matches) setTimeout(() => ta.focus({ preventScroll: true }), 120);
  }
  function close() {
    panel.classList.remove("is-open"); btn.setAttribute("aria-expanded", "false");
    setTimeout(() => { if (!isOpen()) panel.hidden = true; }, 360);
  }
  function show(tab) {
    last = tab === "msg" && messages ? "msg" : "ask"; session.set(`${KEY}-tab`, last);
    if (last === "msg") { if (isOpen()) close(); messages.open(); btn.setAttribute("aria-expanded", "true"); }
    else { if (messages?.isOpen()) messages.close(); open(); }
  }
  btn.addEventListener("click", () => {
    if (isOpen()) return close();
    if (messages?.isOpen()) { messages.close(); btn.setAttribute("aria-expanded", "false"); return; }
    show(btn.classList.contains("has-unread") && messages ? "msg" : last);
  });
  document.addEventListener("click", e => { const t = e.target.closest?.("[data-tab]"); if (t && (panel.contains(t) || messages?.panel?.contains(t))) show(t.dataset.tab); });
  btn.addEventListener("pointerenter", () => getBrain().catch(() => {}), { once: true });
  $("[data-close]").addEventListener("click", close);
  $("[data-reset]").addEventListener("click", () => { state = { msgs: [], topic: null }; render(); welcome(); ta.focus({ preventScroll: true }); });
  document.addEventListener("keydown", e => { if (e.key === "Escape" && isOpen()) close(); });
  // keep the 3D ride's keys (W A S D…) out of the text box; Escape still closes
  panel.addEventListener("keydown", e => { if (e.key === "Escape" && isOpen()) { close(); btn.focus({ preventScroll: true }); } e.stopPropagation(); });

  /* ---- actions ---- */
  function run(a) {
    if (!a) return;
    if (a.kind === "ask") return ask(a.q);
    if (a.kind === "message") return show("msg");
    if (a.kind === "go") {
      if (go) { close(); go(a.dest); }
      return;
    }
    if (a.kind === "link" && a.href) { if (a.same) location.href = a.href; else window.open(a.href, "_blank", "noopener"); }
  }
  list.addEventListener("click", e => {
    const b = e.target.closest("[data-act], [data-chip]"); if (!b) return;
    const [i, j] = (b.dataset.act || b.dataset.chip).split(":").map(Number);
    const m = state.msgs[i]; if (!m) return;
    run(b.dataset.act ? m.acts?.[j] : m.chips?.[j]);
  });

  /* ---- asking ---- */
  async function askAI(q) {
    const history = state.msgs.slice(-7, -1).filter(m => m.text).map(m => ({ role: m.who === "you" ? "user" : "assistant", text: String(m.text).slice(0, 500) }));
    const ctrl = typeof AbortController === "function" ? new AbortController() : null;
    const t = setTimeout(() => ctrl?.abort(), 25000);
    try {
      const r = await fetch(`${SITE.base}api/ask.php`, { method: "POST", headers: { "Content-Type": "application/json" }, credentials: "same-origin", signal: ctrl?.signal, body: JSON.stringify({ action: "ask", q, history, site }) });
      const j = await r.json().catch(() => null);
      return j?.ok && j.data?.answer ? String(j.data.answer) : null;
    } catch { return null; } finally { clearTimeout(t); }
  }
  function log(q, by) {
    if (!cfg.log || isBot()) return;
    try { fetch(`${SITE.base}api/ask.php`, { method: "POST", headers: { "Content-Type": "application/json" }, credentials: "same-origin", keepalive: true, body: JSON.stringify({ action: "log", q, by, site }) }).catch(() => {}); } catch { /* never mind */ }
  }
  async function ask(q) {
    q = String(q || "").trim().slice(0, 500);
    if (!q || busy) return;
    busy = true; sendBtn.disabled = true;
    push({ who: "you", text: q });
    setTyping(true);
    try {
      await getBrain();
      const local = brain.answer(q, { topic: state.topic });
      let r = local, src = "builtin";
      const useAI = cfg.ai && navigator.onLine !== false && (cfg.aiMode === "always" ? brain.wantsAI(q, { ...local, confidence: "low" }) : brain.wantsAI(q, local));
      if (useAI) {
        const text = await askAI(q);
        if (text) { r = { ...local, text, actions: local.confidence === "low" ? local.actions.filter(a => a.kind === "message") : local.actions }; src = "ai"; }
      } else await wait(320 + Math.min(700, local.text.length * 1.5)); // a beat, so replies don't feel canned
      setTyping(false);
      push({ who: "bot", text: r.text, acts: r.actions, chips: r.chips, src });
      if (!r.small) state.topic = r.topic || { last: r.intent };
      save();
      if (src !== "ai" && !SMALL.includes(local.intent)) log(q, local.confidence === "low" ? "none" : "builtin");
      if (r.auto) setTimeout(() => (r.auto.kind === "go" ? run({ kind: "go", dest: r.auto.dest }) : run(r.auto)), 650);
    } catch (err) {
      setTyping(false);
      console.warn("[assistant]", err);
      push({ who: "bot", text: `Sorry — something went wrong on my side. You can still reach ${first} directly.`, acts: messages ? [{ kind: "message", label: `Message ${first}` }] : [] });
    } finally { busy = false; sendBtn.disabled = false; }
  }
  form.addEventListener("submit", e => { e.preventDefault(); const q = ta.value; ta.value = ""; ta.style.height = ""; ask(q); });
  ta.addEventListener("keydown", e => { if (e.key === "Enter" && !e.shiftKey && !e.isComposing) { e.preventDefault(); form.requestSubmit(); } });
  ta.addEventListener("input", () => { ta.style.height = "auto"; ta.style.height = `${Math.min(120, ta.scrollHeight)}px`; });

  /* ---- a friendly hello for new visitors (at most once a week) ---- */
  let nudgeEl = null;
  function hideNudge() { if (!nudgeEl) return; const n = nudgeEl; nudgeEl = null; n.classList.remove("is-on"); setTimeout(() => n.remove(), 400); }
  function nudge() {
    if (!cfg.nudge || isBot()) return;
    try { if (Date.now() - (+localStorage.getItem(HELLO) || 0) < 7 * 864e5) return; } catch { return; }
    const showIt = () => {
      if (started || isOpen() || messages?.isOpen() || document.hidden || document.querySelector("dialog[open]")) return;
      try { localStorage.setItem(HELLO, String(Date.now())); } catch { /* ignore */ }
      const n = document.createElement("div");
      const r = btn.getBoundingClientRect();
      if (!r.width) return; // the button isn't on screen
      n.className = `kka-nudge kka-nudge--${placement === "top" ? "top" : "fab"}`; n.setAttribute("role", "status");
      n.innerHTML = `${avatar()}<p><b>${esc(name)}</b> · ${esc(`Hi! Ask me anything about ${first}'s work.`)}</p><button type="button" class="kka-nudge__x" aria-label="Dismiss">×</button>`;
      if (placement === "top") {
        const right = Math.max(8, Math.round(innerWidth - r.right - 8));
        n.style.top = `${Math.round(r.bottom + 12)}px`; n.style.right = `${right}px`;
        n.style.setProperty("--ar", `${Math.max(10, Math.round(innerWidth - (r.left + r.width / 2) - right - 6))}px`); // the arrow points at the button
      }
      n.addEventListener("click", e => { if (e.target.closest(".kka-nudge__x")) return hideNudge(); hideNudge(); show("ask"); });
      document.body.appendChild(n); nudgeEl = n;
      requestAnimationFrame(() => n.classList.add("is-on"));
      setTimeout(hideNudge, 12000);
      getBrain().catch(() => {});
    };
    if (site === "ride") { const tick = () => (document.body.classList.contains("is-running") ? setTimeout(showIt, 9000) : setTimeout(tick, 1500)); tick(); }
    else setTimeout(showIt, 10000);
  }
  nudge();

  return { open: () => show("ask"), close, ask: q => { show("ask"); return ask(q); }, button: btn, panel };
}
