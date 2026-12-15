import { PROFILE, EXPERIENCE, SKILLS, SKILL_GROUPS, PROJECTS, ARCHIVE, AI_WORK } from "./config.js";
import { SITE, track } from "./content.js";
import { mountContactForm } from "./messagebox.js";

const esc = (s = "") => String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const icon = (name) => `<i data-lucide="${name}" aria-hidden="true"></i>`;

/** All portfolio content lives in real, accessible HTML that the 3D world opens and closes. */
export class PortfolioManager {
  constructor(destinations, handlers) {
    this.dest = destinations; this.h = handlers; this.openId = null; this.lastFocus = null;
    this.root = $("[data-panels]");
    this.render();
    this.bind();
  }

  links(p) {
    let out = "";
    if (p.demo) out += `<a class="pill" href="${esc(p.demo)}" target="_blank" rel="noopener">${icon("arrow-up-right")}Live demo</a>`;
    if (p.github) out += `<a class="pill" href="${esc(p.github)}" target="_blank" rel="noopener">${icon("github")}GitHub</a>`;
    return out;
  }

  render() {
    const D = Object.fromEntries(this.dest.map(d => [d.id, d]));
    const head = d => `<header class="panel__head"><span class="mono kicker">${d.index} — ${esc(d.name)} · ${esc(d.kicker)}</span>
      <h2 class="panel__title"><span>${esc(d.heading)}</span> <em>${esc(d.sub)}</em></h2></header>`;
    const resume = PROFILE.resume ? `<a class="btn btn--ghost" href="${esc(PROFILE.resume)}" download>${icon("file-down")}Resume</a>` : `<a class="btn btn--ghost" href="mailto:${esc(PROFILE.email)}?subject=${encodeURIComponent("Resume request")}">${icon("file-down")}Request resume</a>`;
    const socials = PROFILE.socials.filter(s => s.url).map(s => `<li><a href="${esc(s.url)}" ${/^https?:/.test(s.url) ? 'target="_blank" rel="noopener"' : ""}><span>${esc(s.label)}<small>${esc(s.handle)}</small></span>${icon("arrow-up-right")}</a></li>`).join("");

    const html = {
      origin: `${head(D.origin)}
        <p class="lede">${esc(PROFILE.intro)}</p>
        <dl class="facts"><div><dt>Role</dt><dd>${esc(PROFILE.title)}</dd></div><div><dt>Based in</dt><dd>${esc(PROFILE.location)}</dd></div><div><dt>Status</dt><dd><span class="dot"></span>${esc(PROFILE.availability)}</dd></div></dl>
        <div class="actions"><button class="btn btn--solid" data-action="start">${icon("play")}Start the journey</button><button class="btn btn--ghost" data-action="map">${icon("map")}Explore the map</button></div>`,
      roots: `${head(D.roots)}
        <figure class="portrait"><img src="${esc(PROFILE.portrait)}" alt="Portrait of ${esc(PROFILE.name)}" loading="lazy" width="1109" height="1284"><figcaption class="mono">${esc(PROFILE.location)}</figcaption></figure>
        ${PROFILE.bio.map((p, i) => `<p class="${i === 0 ? "lede" : ""}">${esc(p)}</p>`).join("")}
        <div class="stats">${PROFILE.stats.map(s => `<div><strong>${esc(s.value)}</strong><span>${esc(s.label)}</span></div>`).join("")}</div>
        <h3 class="mono sub">Engineering interests</h3><ul class="tags">${PROFILE.interests.map(i => `<li>${esc(i)}</li>`).join("")}</ul>`,
      crossing: `${head(D.crossing)}
        <p class="lede">From the classroom to production systems — software development and years of mentoring, side by side.</p>
        <ol class="timeline">${EXPERIENCE.map(x => `<li><div class="timeline__when"><span>${esc(x.period)}</span><small>${esc(x.type)}</small></div>
          <div class="timeline__body"><h3>${esc(x.role)}</h3><p class="org">${esc(x.org)}${x.place ? ` <span>/ ${esc(x.place)}</span>` : ""}</p><p>${esc(x.desc)}</p>
          ${x.points.length ? `<ul class="points">${x.points.map(p => `<li>${esc(p)}</li>`).join("")}</ul>` : ""}<ul class="tags">${x.tags.map(t => `<li>${esc(t)}</li>`).join("")}</ul></div></li>`).join("")}</ol>`,
      workshop: `${head(D.workshop)}
        <p class="lede">The stack I reach for. In the world, each one floats around the workshop's core — select a tile to inspect it.</p>
        <div class="skills">${SKILL_GROUPS.filter(g => SKILLS.some(s => s.group === g.key)).map(g => `<section style="--group:${esc(g.color)}"><h3 class="mono sub">${esc(g.label || g.key)}</h3><ul>${SKILLS.filter(s => s.group === g.key).map(s => `<li data-skill="${esc(s.name)}"><strong>${esc(s.name)}</strong><span>${esc(s.desc)}</span></li>`).join("")}</ul></section>`).join("")}</div>`,
      ascent: `${head(D.ascent)}
        <p class="lede">${PROJECTS.length} projects stand along the switchbacks. Ride past them, or open any of them here.</p>
        <div class="projects">${PROJECTS.map((p, i) => `<article class="project"><button class="project__media" data-project="${i}" aria-label="Open ${esc(p.title)} details"><img src="${esc(p.image)}" alt="" loading="lazy" width="1600" height="1000"><span class="mono badge">${esc(p.status)}</span></button>
          <div><span class="mono kicker">${String(i + 1).padStart(2, "0")} — ${esc(p.category)}</span><h3>${esc(p.title)}</h3><p>${esc(p.desc)}</p>${p.ai ? `<p class="ai-note"><span class="mono">AI</span>${esc(p.ai)}</p>` : ""}<ul class="tags">${p.stack.map(t => `<li>${esc(t)}</li>`).join("")}</ul>
          <div class="actions"><button class="pill" data-project="${i}">${icon("plus")}Details</button>${this.links(p)}</div></div></article>`).join("")}</div>
        <h3 class="mono sub">Where I use AI</h3><ul class="ai-list">${AI_WORK.map(a => `<li><strong>${esc(a.where)}</strong><span>${esc(a.what)}</span></li>`).join("")}</ul>
        <h3 class="mono sub">More open source</h3><ul class="archive">${ARCHIVE.map(a => `<li><a href="${esc(a.url)}" target="_blank" rel="noopener"><strong>${esc(a.name)}</strong><span>${esc(a.desc)}</span>${icon("arrow-up-right")}</a></li>`).join("")}</ul>`,
      summit: `${head(D.summit)}
        <p class="lede">Have a product to build, a technical challenge to solve, or an interesting opportunity? Let's talk.</p>
        <a class="email" href="mailto:${esc(PROFILE.email)}">${esc(PROFILE.email)}${icon("arrow-up-right")}</a>
        <div class="actions">${SITE.chat?.enabled ? `<button class="btn btn--solid" data-action="message">${icon("message-circle")}Send me a message</button>` : `<a class="btn btn--solid" href="mailto:${esc(PROFILE.email)}">${icon("send")}Start a conversation</a>`}${resume}</div>
        ${SITE.chat?.contact ? `<div data-contact-form></div>` : ""}
        <ul class="socials">${socials}</ul>
        <p class="mono status"><span class="dot"></span>${esc(PROFILE.availability)} · ${esc(PROFILE.location)}</p>
        <div class="actions"><button class="btn btn--ghost" data-action="restart">${icon("rotate-ccw")}Ride it again</button><a class="btn btn--ghost" href="classic/">${icon("layout")}Classic site</a><button type="button" class="btn btn--ghost" data-pwa-install>${icon("download")}Install app</button></div>`,
    };
    this.root.innerHTML = this.dest.map((d, i) => { const nx = this.dest[i + 1];
      return `<article class="panel" id="panel-${d.id}" data-panel="${d.id}" aria-labelledby="panel-title-${d.id}" tabindex="-1">
      <button class="panel__close" data-close aria-label="Close ${esc(d.name)}">${icon("x")}</button>
      <div class="panel__scroll">${html[d.id].replace('<h2 class="panel__title">', `<h2 class="panel__title" id="panel-title-${d.id}">`)}</div>
      <footer class="panel__foot"><button class="btn btn--solid" data-action="ride">${icon("bike")}${nx ? "Continue ride" : "Free ride"}</button>${nx ? `<button class="btn btn--ghost" data-action="next:${nx.id}">${icon("skip-forward")}Skip to · ${esc(nx.name)}</button>` : `<button class="btn btn--ghost" data-action="restart">${icon("rotate-ccw")}Ride again</button>`}</footer></article>`; }).join("");
    window.lucide?.createIcons({ attrs: { "stroke-width": 1.6 } });
    mountContactForm(this.root.querySelector("[data-contact-form]"));
  }

  bind() {
    this.root.addEventListener("click", e => {
      if (e.target.closest("[data-close]")) return this.close();
      const pj = e.target.closest("[data-project]"); if (pj) return this.openProject(+pj.dataset.project);
      const a = e.target.closest("[data-action]"); if (a) this.h.action?.(a.dataset.action);
    });
    const dlg = $("[data-project-dialog]");
    dlg?.addEventListener("click", e => { if (e.target === dlg || e.target.closest("[data-project-close]")) dlg.close(); });
  }

  open(id) {
    if (this.openId === id) return;
    this.lastFocus = document.activeElement;
    $$(".panel.is-open", this.root).forEach(p => p.classList.remove("is-open"));
    const p = $(`[data-panel="${id}"]`, this.root); if (!p) return;
    p.classList.add("is-open"); p.querySelector(".panel__scroll").scrollTop = 0;
    document.body.classList.add("panel-open");
    this.openId = id; setTimeout(() => p.focus({ preventScroll: true }), 50);
    this.h.opened?.(id);
  }
  close() {
    if (!this.openId) return;
    $(`[data-panel="${this.openId}"]`, this.root)?.classList.remove("is-open");
    document.body.classList.remove("panel-open");
    const id = this.openId; this.openId = null;
    this.lastFocus?.focus?.({ preventScroll: true });
    this.h.closed?.(id);
  }

  openProject(i) {
    const p = PROJECTS[i], dlg = $("[data-project-dialog]"); if (!p || !dlg) return;
    track("project", p.title);
    $("[data-pd-img]", dlg).src = p.image; $("[data-pd-cat]", dlg).textContent = p.category; $("[data-pd-title]", dlg).textContent = p.title;
    $("[data-pd-desc]", dlg).textContent = p.desc + (p.ai ? ` AI: ${p.ai}` : "");
    $("[data-pd-features]", dlg).innerHTML = p.features.map(f => `<li>${esc(f)}</li>`).join("");
    $("[data-pd-stack]", dlg).innerHTML = p.stack.map(t => `<li>${esc(t)}</li>`).join("");
    $("[data-pd-note]", dlg).textContent = p.note || "";
    $("[data-pd-links]", dlg).innerHTML = this.links(p) || `<span class="pill pill--muted">No public link yet</span>`;
    window.lucide?.createIcons({ attrs: { "stroke-width": 1.6 } });
    if (!dlg.open) dlg.showModal();
  }

  /* ---- in-world title cards & prompts ---- */
  showTitle(d, { last = false } = {}) {
    const t = $("[data-titlecard]");
    $("[data-tc-index]", t).textContent = `${d.index} / ${String(this.dest.length).padStart(2, "0")}`;
    $("[data-tc-kicker]", t).textContent = d.kicker;
    $("[data-tc-name]", t).textContent = d.name;
    $("[data-tc-heading]", t).innerHTML = `${esc(d.heading)} <em>${esc(d.sub)}</em>`;
    $("[data-tc-summary]", t).textContent = d.summary || "";
    t.dataset.dest = d.id; t.classList.toggle("is-last", last);
    t.classList.remove("is-on"); void t.offsetWidth; t.classList.add("is-on");
    t.setAttribute("aria-hidden", "false");
  }
  hideTitle() { const t = $("[data-titlecard]"); t.classList.remove("is-on"); t.setAttribute("aria-hidden", "true"); }

  showPrompt(text, key = "E") {
    const p = $("[data-prompt]"); $("[data-prompt-text]", p).textContent = text; $("[data-prompt-key]", p).textContent = key;
    p.classList.add("is-on");
  }
  hidePrompt() { $("[data-prompt]").classList.remove("is-on"); }

  showSkill(skill) {
    const t = $("[data-tooltip]");
    t.innerHTML = `<span class="mono">${esc(skill.group)}</span><strong>${esc(skill.name)}</strong><p>${esc(skill.desc)}</p>`;
    t.classList.add("is-on"); clearTimeout(this._tt); this._tt = setTimeout(() => t.classList.remove("is-on"), 4200);
    $$("[data-skill]").forEach(li => li.classList.toggle("is-hot", li.dataset.skill === skill.name));
  }
  showLandmark(lm, onGo) {
    const t = $("[data-tooltip]");
    const d = this.dest.find(x => x.id === lm.dest);
    t.innerHTML = `<span class="mono">${esc(d ? `${d.index} — ${d.name}` : "Landmark")}</span><strong>${esc(lm.label)}</strong><button class="pill" data-go>${icon("arrow-right")}Explore ${esc(d?.name || "")}</button>`;
    window.lucide?.createIcons({ attrs: { "stroke-width": 1.6 } });
    t.querySelector("[data-go]").onclick = () => { t.classList.remove("is-on"); onGo(lm.dest); };
    t.classList.add("is-on"); clearTimeout(this._tt); this._tt = setTimeout(() => t.classList.remove("is-on"), 5200);
  }

  /** Tooltip for a board placed along the road: its title and where it leads. */
  showRoadBoard(spec, onGo) {
    const t = $("[data-tooltip]"), L = spec.linkSpec || {};
    let action = "";
    if (L.type === "url" && /^https?:\/\//i.test(L.value || "")) action = `<a class="pill" href="${esc(L.value)}" target="_blank" rel="noopener">${icon("arrow-up-right")}Open ${esc(new URL(L.value).host.replace(/^www\./, ""))}</a>`;
    else if (L.type === "destination" && this.dest.some(d => d.id === L.value)) { const d = this.dest.find(x => x.id === L.value); action = `<button class="pill" data-go>${icon("arrow-right")}Ride to ${esc(d.name)}</button>`; }
    t.innerHTML = `<span class="mono">${esc(spec.label || "Along the road")}</span><strong>${esc(spec.title || "")}</strong>${spec.sub ? `<p>${esc(spec.sub)}</p>` : ""}${action}`;
    window.lucide?.createIcons({ attrs: { "stroke-width": 1.6 } });
    const go = t.querySelector("[data-go]"); if (go) go.onclick = () => { t.classList.remove("is-on"); onGo(L.value); };
    t.classList.add("is-on"); clearTimeout(this._tt); this._tt = setTimeout(() => t.classList.remove("is-on"), 6500);
  }

  setActiveNav(id) { $$("[data-nav-dest]").forEach(a => a.classList.toggle("is-active", a.dataset.navDest === id)); }
}
