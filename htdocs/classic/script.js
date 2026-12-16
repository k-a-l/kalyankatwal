import * as WORLD from "../src/config.js"; // single source of truth shared with the 3D homepage
import { SITE, loadContent, mountAnnouncement, track, trackLinks } from "../src/content.js";
import { mountMessageBox, mountContactForm } from "../src/messagebox.js";
import { mountAssistant, assistantOn } from "../src/assistant.js";

// Content published from the admin (falls back to the built-in content below if unavailable)
await loadContent("../", "classic");
/* =========================================================
   KALYAN KATWAL — PORTFOLIO
   Vanilla JS · GSAP + ScrollTrigger · Lenis · Three.js
   ---------------------------------------------------------
   1. CONFIG            ← edit everything personal here
   2. Utilities
   3. Content rendering
   4. Smooth scroll, loader, intro
   5. Interactions (cursor, magnetic, tilt, nav, menu)
   6. Scroll motion
   7. Services preview, stack universe, case dialog
   8. WebGL: hero sculpture
   9. WebGL: playground
   ========================================================= */

/* =========================================================
   1. CONFIG — single source of truth for personal content.
   Leave a link as "" or null to hide it. Never add numbers
   or links that are not real.
   ========================================================= */
const CONFIG = {
  name: "Kalyan Katwal",
  shortName: "Kalyan",
  role: "Software Engineer / Creative Developer",
  email: "kalyankatwal2@gmail.com",
  phone: "+977 9817785867",
  location: "Kathmandu, Nepal",
  timezone: "Asia/Kathmandu",
  availability: "Available for opportunities",
  portrait: "../assets/images/portrait.webp",
  // Put your PDF at assets/resume/Kalyan-Katwal-Resume.pdf and set the path here.
  // While empty, the Resume button becomes a "request by email" link.
  resume: "",

  socials: [
    { label: "GitHub", handle: "@k-a-l", url: "https://github.com/k-a-l" },
    { label: "LinkedIn", handle: "Kalyan Katwal", url: "https://www.linkedin.com/in/kalyan-katwal-a6272526a/" },
    { label: "Instagram", handle: "", url: "" }, // add your profile URL to show it
    { label: "Phone", handle: "+977 9817785867", url: "tel:+9779817785867" },
  ],

  // value + suffix are displayed and counted up. "auto:projects" counts the
  // featured + archive projects listed below, so the number is always true.
  stats: [
    { value: 2, suffix: "+", pad: 2, label: "Years in software development" },
    { value: 100, suffix: "+", label: "Students mentored" },
    { value: "auto:projects", suffix: "", pad: 2, label: "Projects on this site" },
  ],

  services: [
    { title: "Software Engineering", desc: "Backend systems, APIs, data models and architecture that stay maintainable as products grow.", tags: ["Java", "Spring Boot", "PostgreSQL", "REST"], art: "code" },
    { title: "Full-Stack Development", desc: "End-to-end product delivery — from schema and services to responsive, accessible interfaces.", tags: ["APIs", "Web apps", "Flutter", "Cloud"], art: "layers" },
    { title: "Creative Development", desc: "Interactive experiences with Three.js, motion design and interfaces that feel alive.", tags: ["Three.js", "GSAP", "WebGL", "UI/UX"], art: "orbit" },
    { title: "Technical Mentoring", desc: "Java, data structures, backend development and the fundamentals that make engineers confident.", tags: ["Core Java", "DSA", "Spring Boot"], art: "terminal" },
  ],

  experience: [
    {
      period: "Current", type: "Full-time · Remote with a US team",
      role: "Full Stack Developer", org: "Kwant.ai", place: "OnTarget platform",
      desc: "Building OnTarget, a construction workforce-management platform, alongside a US-based engineering team — mostly on the backend, across services, data and infrastructure.",
      points: [
        "Spring Boot services and REST APIs on PostgreSQL",
        "IoT sensor data ingestion for LoRaWAN devices",
        "Access-control credential auditing and turnstile panel sync",
        "Scheduled worker-sync and clean-up jobs; SQL for workforce reporting",
        "Running on AWS — ECS, RDS and Lambda",
      ],
      tags: ["Java", "Spring Boot", "PostgreSQL", "AWS", "REST APIs"],
    },
    {
      period: "2025", type: "Full-time",
      role: "Associate Java Developer", org: "Seinxera", place: "Balaju, Kathmandu",
      desc: "Full-stack work across backend APIs and web front-ends.",
      points: [
        "Built a REST API with FastAPI and PostgreSQL",
        "Delivered a full-stack web application with Angular and Docker",
        "Implemented GitHub data visualisation for classrooms",
      ],
      tags: ["REST APIs", "PostgreSQL", "Angular", "Docker"],
    },
    {
      period: "2023 — Present", type: "Freelance · Remote",
      role: "Spring Boot Developer", org: "Self-employed", place: "Remote",
      desc: "Backend services for independent clients and side products.",
      points: [
        "Secure REST APIs with JWT authentication",
        "Event-driven messaging with Kafka",
        "Dynamic PDF generation with JasperReports",
        "Containerised services with Docker",
      ],
      tags: ["Spring Boot", "Kafka", "JWT", "Docker"],
    },
    {
      period: "2021 — 2025", type: "Teaching & mentoring",
      role: "Instructor", org: "Sathya Sai Shiksha Sadan", place: "Tokha, Kathmandu",
      desc: "Taught programming courses and mentored students from first program to working projects.",
      points: [
        "Core Java, data structures and algorithms",
        "Backend development and Spring Boot fundamentals",
        "Designed practical assignments; mentored 100+ students",
      ],
      tags: ["Core Java", "DSA", "Spring Boot", "Mentoring"],
    },
    {
      period: "2021 — 2025", type: "Education",
      role: "Bachelor of Computer Application", org: "Tribhuvan University", place: "Kathmandu, Nepal",
      desc: "Four-year degree in computer applications — software engineering, databases, networks and programming.",
      points: [],
      tags: ["BCA", "Computer Science"],
    },
  ],

  // Featured projects. image: replace with a real screenshot (16:10 works best).
  // demo / github: leave "" when there isn't a public link — nothing is faked.
  projects: [
    {
      id: "fixvo", title: "FixVo", category: "Product engineering / Marketplace", status: "In development",
      image: "../assets/projects/fixvo.svg",
      desc: "A repair marketplace connecting customers with electronics repair service providers in Nepal — designed around clear, multi-role flows for customers, shops and admins.",
      features: ["Multi-role architecture — customer, shop and admin", "Shop verification and invite flows", "Dual login via phone or email", "Soft deletes for safe, auditable data", "Local payment and SMS integrations in the blueprint"],
      stack: ["Java", "Spring Boot", "PostgreSQL", "Flutter", "Firebase", "REST APIs"],
      demo: "", github: "", note: "Product in development — repository is private.",
    },
    {
      id: "vyro", title: "Vyro", category: "Creative technology / Automation", status: "Experiment",
      image: "../assets/projects/vyro.svg",
      desc: "An experimental automated video-creation concept exploring visual transitions, animation and generated content — treating video as something you can compose with code.",
      features: ["Scene composition driven by data", "Programmatic transitions and motion", "Generated captions and assets", "Repeatable render pipeline"],
      stack: ["Automation", "Motion", "Content generation", "Rendering"],
      demo: "", github: "", note: "Experimental concept — tags describe focus areas, not a finished product.",
    },
    {
      id: "topzy", title: "Topzy", category: "Content automation", status: "Concept",
      image: "../assets/projects/topzy.svg",
      desc: "An automated short-form content concept that turns ranked lists into vertical videos — fetch, rank, script, render.",
      features: ["Ranking-video format (Top N)", "Template-driven vertical layouts", "Automated scripting and captions", "Batch rendering for short-form platforms"],
      stack: ["Automation", "Short-form video", "Templates", "Pipelines"],
      demo: "", github: "", note: "Concept in exploration.",
    },
    {
      id: "enterprise", title: "OnTarget", category: "Backend engineering / Enterprise", status: "Professional · Kwant.ai",
      image: "../assets/projects/enterprise.svg",
      desc: "Enterprise workforce-management software for construction sites. My work focuses on the backend: device data, access control, scheduled jobs and the data behind reporting.",
      features: ["IoT sensor ingestion for LoRaWAN devices", "Turnstile / access-control credential sync and auditing", "Scheduled worker data jobs", "SQL for workforce reporting dashboards", "Services deployed on AWS"],
      stack: ["Java", "Spring Boot", "PostgreSQL", "AWS", "REST APIs"],
      demo: "", github: "", note: "Proprietary software — illustration only, no client data shown.",
    },
  ],

  // Public repositories (real links).
  archive: [
    { name: "Clipper", desc: "Open-source AI project in Python with a CI/CD pipeline.", stack: "Python · AI", url: "https://k-a-l.github.io/Clipper/" },
    { name: "SajiloDarta", desc: "Digital vital registration with RSA + SHA-256 signed certificates.", stack: "Spring Boot · Kafka", url: "https://github.com/k-a-l/Digital-Vital-Registration-System-" },
    { name: "Secure Banking System", desc: "Microservices with Eureka, Feign clients and JWT auth.", stack: "Spring Cloud · JWT", url: "https://github.com/k-a-l/multi-service-banking-system" },
    { name: "Patient Management", desc: "Microservices for registration, scheduling and alerts.", stack: "Spring Boot · Kafka", url: "https://github.com/k-a-l/Patient-Management-Microservices-" },
    { name: "E-Commerce Microservices", desc: "Product, inventory, payment and order services.", stack: "Spring Boot · React", url: "https://github.com/k-a-l/micro-eom" },
    { name: "Reactive Programming", desc: "Non-blocking services with Spring WebFlux.", stack: "WebFlux · MongoDB", url: "https://github.com/k-a-l/Spring-WebFlux-Reactive-Programming" },
    { name: "Clinic Management", desc: "Appointments, patient records and billing.", stack: "JSP · MVC · MySQL", url: "https://github.com/k-a-l/MVC-CMS" },
  ],

  technologies: [
    { category: "Backend", color: "#3d7bff", items: [
      { name: "Java", desc: "My primary language — services, tooling and teaching material." },
      { name: "Spring Boot", desc: "Production APIs, scheduled jobs, security and data access." },
      { name: "REST APIs", desc: "Resource design, validation, versioning and clear contracts." },
      { name: "PostgreSQL", desc: "Schema design, query tuning and reporting SQL." },
      { name: "Redis", desc: "Caching and fast lookups in front of slower systems." },
    ] },
    { category: "Frontend", color: "#c9ced6", items: [
      { name: "HTML", desc: "Semantic, accessible structure first." },
      { name: "CSS", desc: "Layout systems, motion and responsive design." },
      { name: "JavaScript", desc: "Interactive interfaces, vanilla and framework-based." },
      { name: "Flutter", desc: "Cross-platform mobile apps — used for FixVo." },
    ] },
    { category: "Infrastructure", color: "#7b5cff", items: [
      { name: "AWS", desc: "ECS, RDS and Lambda in production workloads." },
      { name: "Docker", desc: "Containerised services for consistent environments." },
      { name: "Git", desc: "Branching, reviews and clean history." },
      { name: "CI/CD", desc: "Automated build, test and deploy pipelines." },
    ] },
    { category: "Creative", color: "#8fb3ff", items: [
      { name: "Three.js", desc: "Real-time 3D in the browser — like this site." },
      { name: "GSAP", desc: "Timeline-based motion and scroll choreography." },
      { name: "UI/UX", desc: "Design thinking applied to developer-built products." },
      { name: "Interactive web", desc: "Experiences that respond to people, not just clicks." },
    ] },
  ],

  playground: [
    { word: "Systems", caption: "Every system starts as a sphere of possibilities — waiting for its shape." },
    { word: "Networks", caption: "Knots of connected services, each path carrying data somewhere useful." },
    { word: "Structure", caption: "Grids, schemas and contracts. Good architecture shows in its edges." },
    { word: "Flow", caption: "Pipelines that move information — ingest, transform, deliver." },
    { word: "Scale", caption: "Many small parts, held together by a clear centre." },
  ],
};

/* Shared content from the 3D world's config (src/config.js) */
{
  const fix = u => (u && !/^(https?:|mailto:|tel:|\.\.\/)/.test(u) ? "../" + u : u);
  const P = WORLD.PROFILE;
  if (SITE.loaded) {
    Object.assign(CONFIG, { name: P.name, shortName: P.firstName || P.name.split(" ")[0], role: P.classicRole || P.title, email: P.email, phone: P.phone, location: P.location, timezone: P.timezone || CONFIG.timezone, availability: P.availability, portrait: fix(P.portrait) || CONFIG.portrait });
    CONFIG.socials = P.socials.filter(x => x.label !== "Email" && !/^mailto:/i.test(x.url || ""));
    const K = SITE.classic;
    if (K?.services?.length) CONFIG.services = K.services.map(x => ({ title: x.title, desc: x.desc, tags: x.tags || [], art: x.art || "code" }));
    if (K?.stats?.length) CONFIG.stats = K.stats.map(x => ({ value: x.value, suffix: x.suffix || "", ...(x.pad ? { pad: x.pad } : {}), label: x.label }));
    if (K?.playground?.length) CONFIG.playground = K.playground.map(x => ({ word: x.word, caption: x.caption }));
  }
  CONFIG.resume = fix(P.resume);
  CONFIG.experience = WORLD.EXPERIENCE;
  CONFIG.projects = WORLD.PROJECTS.map(p => ({ ...p, image: fix(p.image), desc: p.ai ? `${p.desc} AI: ${p.ai}` : p.desc, features: p.ai ? [...p.features, `AI — ${p.ai}`] : p.features }));
  CONFIG.archive = WORLD.ARCHIVE.map(a => ({ ...a, stack: a.stack || "" }));
  CONFIG.technologies = WORLD.SKILL_GROUPS.map(g => ({ category: g.label || g.key, color: g.color, items: WORLD.SKILLS.filter(x => x.group === g.key).map(({ name, desc }) => ({ name, desc })) })).filter(c => c.items.length);
  if (!SITE.loaded) CONFIG.services.splice(2, 0, { title: "Applied AI & Python", desc: "Whisper speech-to-text, local LLMs with Ollama, text-to-speech and AI-assisted document analysis — used where it genuinely helps.", tags: ["Python", "Whisper", "Ollama", "LLMs"], art: "orbit" });
}


/* =========================================================
   2. UTILITIES
   ========================================================= */
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const lerp = (a, b, t) => a + (b - a) * t;
const debounce = (fn, ms = 150) => { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); }; };
const esc = (s = "") => String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

const mqReduce = window.matchMedia("(prefers-reduced-motion: reduce)");
const mqFine = window.matchMedia("(hover: hover) and (pointer: fine)");
const STATE = {
  reduced: mqReduce.matches,
  fine: mqFine.matches,
  mobile: window.innerWidth < 768,
  tablet: window.innerWidth >= 768 && window.innerWidth < 1100,
  mouse: { x: window.innerWidth / 2, y: window.innerHeight / 2, nx: 0, ny: 0 },
  lenis: null,
  hasGSAP: false,
  cleanups: [],
};

function webglAvailable() {
  try {
    const c = document.createElement("canvas");
    return !!(window.WebGLRenderingContext && (c.getContext("webgl2") || c.getContext("webgl")));
  } catch { return false; }
}
const HAS_WEBGL = webglAvailable();
const LOW_POWER = (navigator.hardwareConcurrency || 8) <= 3 || (navigator.deviceMemory || 8) <= 2;
document.documentElement.classList.add("js");
if (!HAS_WEBGL) document.documentElement.classList.add("no-webgl");

function on(target, type, fn, opts) {
  target.addEventListener(type, fn, opts);
  STATE.cleanups.push(() => target.removeEventListener(type, fn, opts));
}

// Touch devices: device tilt (where allowed) + finger position drive the same "mouse" values.
STATE.touch = { nx: 0, ny: 0, active: 0, gx: 0, gy: 0, hasGyro: false };
if (!mqFine.matches) {
  const onTouch = e => {
    const t = e.touches?.[0]; if (!t) return;
    STATE.touch.nx = (t.clientX / window.innerWidth) * 2 - 1;
    STATE.touch.ny = -((t.clientY / window.innerHeight) * 2 - 1);
    STATE.touch.active = performance.now();
    STATE.mouse.x = t.clientX; STATE.mouse.y = t.clientY;
  };
  window.addEventListener("touchstart", onTouch, { passive: true });
  window.addEventListener("touchmove", onTouch, { passive: true });
  const onOrient = e => {
    if (e.gamma == null) return;
    STATE.touch.hasGyro = true;
    STATE.touch.gx = clamp(e.gamma / 30, -1, 1);
    STATE.touch.gy = clamp((e.beta - 45) / 30, -1, 1);
  };
  const DOE = window.DeviceOrientationEvent;
  if (DOE && typeof DOE.requestPermission === "function") {
    // iOS: ask once, on the first tap anywhere
    window.addEventListener("touchend", () => { DOE.requestPermission().then(r => r === "granted" && window.addEventListener("deviceorientation", onOrient)).catch(() => {}); }, { once: true });
  } else if (DOE) window.addEventListener("deviceorientation", onOrient);
}
/** Normalised pointer for 3D scenes: real mouse on desktop; tilt / finger / gentle sway on touch. */
function pointer(t) {
  if (STATE.fine) return STATE.mouse;
  const T = STATE.touch, recent = performance.now() - T.active < 1600;
  const sx = Math.sin(t * .35) * .35, sy = Math.cos(t * .28) * .25;
  return {
    nx: recent ? T.nx : T.hasGyro ? T.gx * .9 + sx * .3 : sx,
    ny: recent ? T.ny : T.hasGyro ? -T.gy * .7 + sy * .3 : sy,
  };
}

on(window, "pointermove", e => {
  STATE.mouse.x = e.clientX; STATE.mouse.y = e.clientY;
  STATE.mouse.nx = (e.clientX / window.innerWidth) * 2 - 1;
  STATE.mouse.ny = -((e.clientY / window.innerHeight) * 2 - 1);
}, { passive: true });

const icons = () => { if (window.lucide) window.lucide.createIcons({ attrs: { "stroke-width": 1.6 } }); };

/* =========================================================
   3. CONTENT RENDERING
   ========================================================= */
function applyConfig() {
  $$("[data-cfg]").forEach(el => { const v = CONFIG[el.dataset.cfg]; if (v) el.textContent = v; });
  $$("[data-cfg-href]").forEach(el => {
    const k = el.dataset.cfgHref;
    if (k === "email") el.href = `mailto:${CONFIG.email}`;
    if (k === "github") { const g = CONFIG.socials.find(s => s.label === "GitHub"); if (g?.url) el.href = g.url; }
  });
  $$("[data-cfg-src]").forEach(el => { const v = CONFIG[el.dataset.cfgSrc]; if (v) el.src = v; });
  $$("[data-year]").forEach(el => (el.textContent = new Date().getFullYear()));

  const resume = $("[data-resume]");
  if (resume) {
    if (CONFIG.resume) { resume.href = CONFIG.resume; resume.setAttribute("download", ""); }
    else {
      resume.href = `mailto:${CONFIG.email}?subject=${encodeURIComponent("Resume request")}`;
      $(".btn__text", resume).textContent = "Request resume";
    }
  }

  const clock = $("[data-clock]");
  if (clock) {
    const fmt = new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit", timeZone: CONFIG.timezone, timeZoneName: "short" });
    const tick = () => (clock.textContent = fmt.format(new Date()).replace("GMT+5:45", "NPT"));
    tick(); const id = setInterval(tick, 15000); STATE.cleanups.push(() => clearInterval(id));
  }
}

function renderStats() {
  const wrap = $("[data-stats]"); if (!wrap) return;
  const projectCount = CONFIG.projects.length + CONFIG.archive.length;
  wrap.innerHTML = CONFIG.stats.map(s => {
    const v = s.value === "auto:projects" ? projectCount : s.value;
    return `<div class="stat fade-up"><span class="stat__num"><span data-count="${v}" data-pad="${s.pad || 0}">${String(v).padStart(s.pad || 0, "0")}</span>${s.suffix ? `<sup>${esc(s.suffix)}</sup>` : ""}</span><span class="stat__label">${esc(s.label)}</span></div>`;
  }).join("");
}

const SVC_ART = {
  code: `<svg viewBox="0 0 300 210" fill="none"><g stroke="#c9ced6" stroke-opacity=".7" stroke-width="2"><path d="M110 70l-36 35 36 35M190 70l36 35-36 35"/></g><path d="M162 58l-24 94" stroke="#3d7bff" stroke-width="3"/><g fill="#fff" fill-opacity=".1"><rect x="30" y="30" width="60" height="6" rx="3"/><rect x="30" y="176" width="110" height="6" rx="3"/><rect x="200" y="176" width="70" height="6" rx="3"/></g></svg>`,
  layers: `<svg viewBox="0 0 300 210" fill="none"><g stroke-width="1.5"><path d="M150 50l90 34-90 34-90-34z" stroke="#c9ced6" fill="#c9ced6" fill-opacity=".06"/><path d="M60 108l90 34 90-34" stroke="#8fb3ff"/><path d="M60 132l90 34 90-34" stroke="#3d7bff"/></g></svg>`,
  orbit: `<svg viewBox="0 0 300 210" fill="none"><ellipse cx="150" cy="105" rx="110" ry="36" stroke="#c9ced6" stroke-opacity=".5"/><ellipse cx="150" cy="105" rx="70" ry="80" stroke="#3d7bff" stroke-opacity=".6" transform="rotate(35 150 105)"/><circle cx="150" cy="105" r="22" fill="#c9ced6"/><circle cx="256" cy="96" r="7" fill="#3d7bff"/><circle cx="104" cy="44" r="5" fill="#7b5cff"/></svg>`,
  terminal: `<svg viewBox="0 0 300 210" fill="none"><rect x="40" y="36" width="220" height="140" rx="12" stroke="#c9ced6" stroke-opacity=".4"/><circle cx="58" cy="54" r="4" fill="#c9ced6" fill-opacity=".4"/><circle cx="72" cy="54" r="4" fill="#c9ced6" fill-opacity=".4"/><path d="M62 90l16 12-16 12" stroke="#3d7bff" stroke-width="2.5"/><rect x="90" y="108" width="80" height="4" rx="2" fill="#c9ced6"/><rect x="62" y="132" width="150" height="4" rx="2" fill="#fff" fill-opacity=".15"/><rect x="62" y="148" width="100" height="4" rx="2" fill="#fff" fill-opacity=".15"/></svg>`,
};

function renderServices() {
  const list = $("[data-services]"); if (!list) return;
  list.innerHTML = CONFIG.services.map((s, i) => `
    <li class="service fade-up" data-art="${s.art}">
      <div class="service__row">
        <span class="service__num">${String(i + 1).padStart(2, "0")}</span>
        <h3 class="service__title">${esc(s.title)}</h3>
        <div><p class="service__desc">${esc(s.desc)}</p><div class="service__tags">${s.tags.map(t => `<span>${esc(t)}</span>`).join("")}</div></div>
        <span class="service__arrow" aria-hidden="true"><i data-lucide="arrow-right"></i></span>
        <span class="service__art svc-art" aria-hidden="true">${SVC_ART[s.art] || ""}</span>
      </div>
    </li>`).join("");
}

function renderExperience() {
  const list = $("[data-experience]"); if (!list) return;
  list.innerHTML = CONFIG.experience.map(x => `
    <li class="tl-item">
      <div class="tl-item__when"><span class="tl-item__period">${esc(x.period)}</span><span class="tl-item__type">${esc(x.type)}</span></div>
      <div class="tl-item__body">
        <h3 class="tl-item__role fade-up">${esc(x.role)}</h3>
        <p class="tl-item__org fade-up"><span>${esc(x.org)}</span>${x.place ? `<span>${esc(x.place)}</span>` : ""}</p>
        <p class="tl-item__desc fade-up">${esc(x.desc)}</p>
        ${x.points?.length ? `<ul class="tl-item__points fade-up">${x.points.map(p => `<li>${esc(p)}</li>`).join("")}</ul>` : ""}
        <div class="tags fade-up">${x.tags.map(t => `<span>${esc(t)}</span>`).join("")}</div>
      </div>
    </li>`).join("");
}

function linkPills(p) {
  let out = "";
  if (p.demo) out += `<a class="link-pill" href="${esc(p.demo)}" target="_blank" rel="noopener"><i data-lucide="arrow-up-right"></i>Live demo</a>`;
  if (p.github) out += `<a class="link-pill" href="${esc(p.github)}" target="_blank" rel="noopener"><i data-lucide="github"></i>GitHub</a>`;
  return out;
}

function renderProjects() {
  const list = $("[data-projects]"); if (!list) return;
  $("[data-project-count]") && ($("[data-project-count]").textContent = String(CONFIG.projects.length).padStart(2, "0"));
  list.innerHTML = CONFIG.projects.map((p, i) => `
    <article class="project" data-project="${i}">
      <span class="project__num" aria-hidden="true">${String(i + 1).padStart(2, "0")}</span>
      <div class="project__media">
        <button class="project__frame" data-open-case="${i}" data-cursor="View" aria-label="Open ${esc(p.title)} details">
          <img src="${esc(p.image)}" alt="${esc(p.title)} — ${esc(p.category)} visual" loading="lazy" width="1600" height="1000">
          <span class="project__badge">${esc(p.status)}</span>
        </button>
      </div>
      <div class="project__info">
        <span class="mono project__cat">${String(i + 1).padStart(2, "0")} — ${esc(p.category)}</span>
        <h3 class="project__title">${esc(p.title)}</h3>
        <p class="project__desc">${esc(p.desc)}</p>
        <div class="tags">${p.stack.map(t => `<span>${esc(t)}</span>`).join("")}</div>
        <div class="project__actions">
          <button class="link-pill" data-open-case="${i}"><i data-lucide="plus"></i>Case details</button>
          ${linkPills(p)}
        </div>
      </div>
    </article>`).join("");

  const arch = $("[data-archive]");
  if (arch) arch.innerHTML = CONFIG.archive.map((a, i) => `
    <li class="archive__item fade-up"><a href="${esc(a.url)}" target="_blank" rel="noopener">
      <span class="archive__idx">${String(i + 1).padStart(2, "0")}</span>
      <span class="archive__name">${esc(a.name)}</span>
      <span class="archive__desc">${esc(a.desc)}</span>
      <span class="archive__stack">${esc(a.stack)} <i data-lucide="arrow-up-right"></i></span>
    </a></li>`).join("");
}

function renderSocials() {
  const ul = $("[data-socials]"); if (!ul) return;
  const items = [{ label: "Email", handle: CONFIG.email, url: `mailto:${CONFIG.email}` }, ...CONFIG.socials].filter(s => s.url);
  ul.innerHTML = items.map(s => {
    const ext = /^https?:/.test(s.url);
    return `<li><a href="${esc(s.url)}" ${ext ? 'target="_blank" rel="noopener"' : ""}><span>${esc(s.label)}<small>${esc(s.handle || "")}</small></span><i data-lucide="arrow-up-right"></i></a></li>`;
  }).join("");
}

function renderUniverseGrid() {
  const grid = $("[data-universe-grid]"); if (!grid) return;
  grid.innerHTML = CONFIG.technologies.map(c => `
    <div class="u-group"><h3><i style="background:${c.color}"></i>${esc(c.category)}</h3>
      <ul>${c.items.map(t => `<li><strong>${esc(t.name)}</strong><span>${esc(t.desc)}</span></li>`).join("")}</ul></div>`).join("");
}

/* =========================================================
   4. SMOOTH SCROLL, LOADER, INTRO
   ========================================================= */
function initSmoothScroll() {
  if (STATE.reduced || !window.Lenis) return;
  const lenis = new window.Lenis({ duration: 1.15, easing: t => Math.min(1, 1.001 - Math.pow(2, -10 * t)), smoothWheel: true, touchMultiplier: 1.4 });
  STATE.lenis = lenis;
  if (STATE.hasGSAP) {
    lenis.on("scroll", window.ScrollTrigger.update);
    gsap.ticker.add(t => lenis.raf(t * 1000));
    gsap.ticker.lagSmoothing(0);
  } else {
    const raf = t => { lenis.raf(t); requestAnimationFrame(raf); }; requestAnimationFrame(raf);
  }
}

function scrollToTarget(target) {
  const el = typeof target === "string" ? $(target) : target;
  if (!el) return;
  if (STATE.lenis) STATE.lenis.scrollTo(el, { duration: 1.6, easing: t => 1 - Math.pow(1 - t, 4) });
  else el.scrollIntoView({ behavior: STATE.reduced ? "auto" : "smooth" });
}

function runLoader(onDone) {
  const loader = $(".loader");
  const finish = () => { document.documentElement.classList.remove("is-loading"); loader?.remove(); onDone(); };
  if (!loader) return finish();
  if (!STATE.hasGSAP || STATE.reduced) {
    $("[data-loader-count]").textContent = "100";
    setTimeout(() => { loader.style.transition = "opacity .4s"; loader.style.opacity = "0"; setTimeout(finish, 400); }, 250);
    return;
  }
  const count = { v: 0 }; const out = $("[data-loader-count]");
  const ready = Promise.race([
    Promise.all([document.fonts?.ready || Promise.resolve(), new Promise(r => (document.readyState === "complete" ? r() : window.addEventListener("load", r, { once: true })))]),
    new Promise(r => setTimeout(r, 3500)),
  ]);
  const tl = gsap.timeline();
  tl.to(".loader__mark path", { strokeDashoffset: 0, duration: 1.4, ease: "power2.inOut" }, 0)
    .to(count, { v: 86, duration: 1.3, ease: "power2.out", onUpdate: () => (out.textContent = String(Math.round(count.v)).padStart(3, "0")) }, 0)
    .to(".loader__bar span", { scaleX: .86, duration: 1.3, ease: "power2.out" }, 0);
  ready.then(() => {
    tl.then(() => {
      gsap.timeline({ onComplete: finish })
        .to(count, { v: 100, duration: .45, ease: "power1.inOut", onUpdate: () => (out.textContent = String(Math.round(count.v)).padStart(3, "0")) })
        .to(".loader__bar span", { scaleX: 1, duration: .45 }, "<")
        .to(".loader__inner", { y: -30, opacity: 0, duration: .6, ease: "power3.in" })
        .to(".loader__curtain", { scaleY: 1, duration: .01 }, "<")
        .to(loader, { clipPath: "inset(0 0 100% 0)", duration: 1.1, ease: "expo.inOut" }, "-=.1");
    });
  });
}

function heroIntro(hero3d) {
  if (!STATE.hasGSAP || STATE.reduced) { hero3d?.intro(true); return; }
  const tl = gsap.timeline({ defaults: { ease: "expo.out" } });
  tl.from(".nav", { y: -40, opacity: 0, duration: 1.2 }, 0)
    .to(".hero__title .word", { yPercent: 0, rotate: 0, duration: 1.6, stagger: .12 }, .05)
    .from(".hero__eyebrow > *", { y: 20, opacity: 0, duration: 1, stagger: .1 }, .3)
    .from(".hero__lede", { y: 30, opacity: 0, duration: 1.2 }, .6)
    .from(".hero__ctas .btn", { y: 30, opacity: 0, duration: 1.1, stagger: .1 }, .7)
    .from(".hero__meta > div", { y: 20, opacity: 0, duration: 1, stagger: .08 }, .85)
    .from(".scroll-cue", { opacity: 0, y: 20, duration: 1 }, 1.1);
  hero3d?.intro(false);
}

/* =========================================================
   5. INTERACTIONS
   ========================================================= */
function initCursor() {
  if (!STATE.fine || STATE.reduced) return;
  document.documentElement.classList.add("has-cursor");
  const cursor = $(".cursor"), dot = $(".cursor__dot"), ring = $(".cursor__ring"), label = $(".cursor__label");
  let rx = STATE.mouse.x, ry = STATE.mouse.y, raf;
  const loop = () => {
    rx = lerp(rx, STATE.mouse.x, .18); ry = lerp(ry, STATE.mouse.y, .18);
    dot.style.transform = `translate3d(${STATE.mouse.x}px, ${STATE.mouse.y}px, 0)`;
    ring.style.transform = `translate3d(${rx}px, ${ry}px, 0)`;
    raf = requestAnimationFrame(loop);
  };
  loop(); STATE.cleanups.push(() => cancelAnimationFrame(raf));
  on(document, "pointerover", e => {
    const t = e.target.closest("a, button, [data-cursor], .planet");
    cursor.classList.toggle("is-hover", !!t);
    const l = t?.closest("[data-cursor]")?.dataset.cursor;
    cursor.classList.toggle("is-label", !!l); if (l) label.textContent = l;
  });
  on(document, "pointerdown", () => cursor.classList.add("is-down"));
  on(document, "pointerup", () => cursor.classList.remove("is-down"));
  on(document, "mouseleave", () => (cursor.style.opacity = 0));
  on(document, "mouseenter", () => (cursor.style.opacity = 1));
}

function initMagnetic() {
  if (!STATE.fine || STATE.reduced || !STATE.hasGSAP) return;
  $$(".magnetic").forEach(el => {
    const xTo = gsap.quickTo(el, "x", { duration: .6, ease: "power3.out" });
    const yTo = gsap.quickTo(el, "y", { duration: .6, ease: "power3.out" });
    el.addEventListener("pointermove", e => {
      const r = el.getBoundingClientRect();
      xTo((e.clientX - (r.left + r.width / 2)) * .28); yTo((e.clientY - (r.top + r.height / 2)) * .38);
    });
    el.addEventListener("pointerleave", () => { gsap.to(el, { x: 0, y: 0, duration: 1, ease: "elastic.out(1, .4)" }); });
  });
}

function initTilt() {
  if (!STATE.fine || STATE.reduced || !STATE.hasGSAP) return;
  const targets = [...$$("[data-tilt] .about__portrait-inner"), ...$$(".project__frame")];
  targets.forEach(el => {
    gsap.set(el, { transformPerspective: 1200 });
    const rx = gsap.quickTo(el, "rotationX", { duration: .8, ease: "power3.out" });
    const ry = gsap.quickTo(el, "rotationY", { duration: .8, ease: "power3.out" });
    el.addEventListener("pointermove", e => {
      const r = el.getBoundingClientRect();
      const px = (e.clientX - r.left) / r.width, py = (e.clientY - r.top) / r.height;
      ry((px - .5) * 10); rx((.5 - py) * 8);
      el.style.setProperty("--gx", `${px * 100}%`); el.style.setProperty("--gy", `${py * 100}%`);
    });
    el.addEventListener("pointerleave", () => { rx(0); ry(0); });
  });
}

function initNav() {
  const nav = $("[data-nav]"), links = $$(".nav__links a"), ind = $(".nav__indicator");
  const moveIndicator = a => {
    if (!a || !ind) return;
    ind.style.width = `${a.offsetWidth}px`; ind.style.transform = `translateX(${a.offsetLeft}px)`; ind.style.opacity = 1;
  };
  const setActive = id => {
    links.forEach(a => a.classList.toggle("is-active", a.dataset.link === id));
    moveIndicator(links.find(a => a.dataset.link === id));
  };
  setActive("home");
  on(window, "resize", debounce(() => moveIndicator($(".nav__links a.is-active"))));

  // Anchor links → smooth scroll
  on(document, "click", e => {
    const a = e.target.closest('a[href^="#"]'); if (!a) return;
    const id = a.getAttribute("href"); if (id.length < 2) return;
    const el = $(id); if (!el) return;
    e.preventDefault(); closeMenu(); scrollToTarget(el);
    history.replaceState(null, "", id === "#home" ? location.pathname : id);
  });

  // Scrolled state + hide on scroll-down
  let lastY = window.scrollY;
  const onScroll = () => {
    const y = window.scrollY;
    nav.classList.toggle("is-scrolled", y > 40);
    if (!document.body.classList.contains("menu-open")) nav.classList.toggle("is-hidden", y > window.innerHeight * .9 && y > lastY + 2);
    if (y < lastY - 2) nav.classList.remove("is-hidden");
    lastY = y;
  };
  on(window, "scroll", onScroll, { passive: true }); onScroll();

  // Active section
  if (STATE.hasGSAP) {
    $$("[data-section]").forEach(sec => {
      ScrollTrigger.create({ trigger: sec, start: "top 45%", end: "bottom 45%", onToggle: self => self.isActive && setActive(sec.dataset.section) });
    });
  }

  // Mobile menu
  const toggle = $(".nav__toggle"), menu = $("#mobile-menu");
  function closeMenu() {
    if (!document.body.classList.contains("menu-open")) return;
    document.body.classList.remove("menu-open"); toggle.setAttribute("aria-expanded", "false"); menu.setAttribute("aria-hidden", "true");
    STATE.lenis?.start();
  }
  on(toggle, "click", () => {
    const open = !document.body.classList.contains("menu-open");
    if (!open) return closeMenu();
    document.body.classList.add("menu-open"); toggle.setAttribute("aria-expanded", "true"); menu.setAttribute("aria-hidden", "false");
    STATE.lenis?.stop();
  });
  on(document, "keydown", e => { if (e.key === "Escape") closeMenu(); });
  on(window, "resize", debounce(() => { if (window.innerWidth > 860) closeMenu(); }));
}

/* =========================================================
   6. SCROLL MOTION
   ========================================================= */
function initScrollMotion() {
  if (!STATE.hasGSAP) return;
  if (STATE.reduced) {
    // Reduced motion: gentle opacity fades only — no movement, parallax or scrubbing
    window.ScrollTrigger.batch(".fade-up", { start: "top 92%", onEnter: els => gsap.to(els, { opacity: 1, duration: .8, stagger: .05 }) });
    return;
  }
  const ST = window.ScrollTrigger;

  // Hero title word starting state (revealed by heroIntro)
  // Line reveals
  $$(".reveal-lines").forEach(block => {
    gsap.to($$(".line > span", block), { yPercent: 0, y: 0, duration: 1.4, ease: "expo.out", stagger: .1,
      scrollTrigger: { trigger: block, start: "top 85%" } });
  });
  // Fade ups (batched for staggering)
  ST.batch(".fade-up", { start: "top 90%", onEnter: els => gsap.to(els, { opacity: 1, y: 0, duration: 1.1, ease: "expo.out", stagger: .08, overwrite: true }) });

  // Stat counters
  $$("[data-count]").forEach(el => {
    const end = +el.dataset.count, pad = +el.dataset.pad || 0, o = { v: 0 };
    ST.create({ trigger: el, start: "top 90%", once: true, onEnter: () =>
      gsap.to(o, { v: end, duration: 2, ease: "power3.out", onUpdate: () => (el.textContent = String(Math.round(o.v)).padStart(pad, "0")) }) });
  });

  // Hero parallax out
  gsap.to(".hero__title", { yPercent: -18, opacity: .15, ease: "none", scrollTrigger: { trigger: ".hero", start: "top top", end: "bottom top", scrub: true } });
  gsap.to(".hero__bottom, .hero__meta", { y: -60, opacity: 0, ease: "none", scrollTrigger: { trigger: ".hero", start: "30% top", end: "80% top", scrub: true } });

  // Portrait parallax
  gsap.fromTo(".about__portrait img", { yPercent: -8 }, { yPercent: 0, ease: "none", scrollTrigger: { trigger: ".about__portrait", start: "top bottom", end: "bottom top", scrub: true } });
  gsap.from(".about__portrait-inner", { clipPath: "inset(18% 12% 18% 12% round 22px)", duration: 1.6, ease: "expo.out", scrollTrigger: { trigger: ".about__portrait", start: "top 80%" } });

  // Timeline progress + active dots
  gsap.to(".timeline__progress", { scaleY: 1, ease: "none", scrollTrigger: { trigger: ".timeline", start: "top 60%", end: "bottom 60%", scrub: true } });
  $$(".tl-item").forEach(item => ST.create({ trigger: item, start: "top 60%", end: "bottom 60%", toggleClass: "is-active" }));

  // Projects: frame reveal + image parallax + number drift
  $$(".project").forEach((p, i) => {
    const frame = $(".project__frame", p), img = $("img", frame), num = $(".project__num", p);
    gsap.from(frame, { clipPath: "inset(14% 10% 14% 10% round 22px)", duration: 1.6, ease: "expo.out", scrollTrigger: { trigger: p, start: "top 78%" } });
    gsap.from(img, { scale: 1.25, duration: 2, ease: "expo.out", scrollTrigger: { trigger: p, start: "top 78%" } });
    gsap.fromTo(img, { yPercent: -4 }, { yPercent: 4, ease: "none", scrollTrigger: { trigger: p, start: "top bottom", end: "bottom top", scrub: true } });
    gsap.fromTo(num, { yPercent: 30 }, { yPercent: -30, ease: "none", scrollTrigger: { trigger: p, start: "top bottom", end: "bottom top", scrub: true } });
    gsap.from($$(".project__info > *", p), { y: 40, opacity: 0, duration: 1.1, ease: "expo.out", stagger: .07, scrollTrigger: { trigger: p, start: "top 70%" } });
  });

  // Touch devices: no hover, so frames tilt in 3D with scroll instead
  if (!STATE.fine) {
    $$(".project__frame, .about__portrait-inner").forEach(el => {
      gsap.fromTo(el, { rotationX: 14, rotationY: -6, transformPerspective: 900, transformOrigin: "50% 100%" },
        { rotationX: -6, rotationY: 4, ease: "none", scrollTrigger: { trigger: el, start: "top bottom", end: "bottom top", scrub: .6 } });
    });
    $$(".service").forEach(el => gsap.from($(".service__art", el), { scale: .6, rotate: -12, opacity: 0, duration: 1.2, ease: "expo.out", scrollTrigger: { trigger: el, start: "top 85%" } }));
    $$(".tl-item").forEach(item => gsap.from(item, { x: -24, duration: 1, ease: "expo.out", scrollTrigger: { trigger: item, start: "top 85%" } }));
  }

  // Footer giant name
  gsap.from(".footer__big span", { yPercent: 70, opacity: 0, duration: 1.6, ease: "expo.out", stagger: .12, scrollTrigger: { trigger: ".footer", start: "top 85%" } });
  gsap.from(".contact__glow", { scale: .4, opacity: 0, ease: "none", scrollTrigger: { trigger: ".contact", start: "top bottom", end: "center center", scrub: true } });

  // Marquee — speed reacts to scroll velocity
  const track = $("[data-marquee]");
  if (track) {
    track.innerHTML += track.innerHTML; // duplicate for seamless loop
    const loop = gsap.to(track, { xPercent: -50, duration: 40, ease: "none", repeat: -1 });
    let skew = 0, dir = 1, lastY = window.scrollY;
    const marquee = track.parentElement;
    gsap.ticker.add(() => {
      const y = window.scrollY, raw = y - lastY; lastY = y;
      const v = STATE.lenis && Math.abs(STATE.lenis.velocity) > .01 ? STATE.lenis.velocity : raw * .6;
      if (Math.abs(v) > .5) dir = Math.sign(v);
      loop.timeScale(lerp(loop.timeScale(), dir * (1 + Math.min(Math.abs(v) * .3, 8)), .08));
      skew = lerp(skew, clamp(v * -.35, -10, 10), .1);
      marquee.style.transform = `skewX(${skew.toFixed(2)}deg)`;
    });
  }

  window.addEventListener("load", () => ST.refresh());
}


/* =========================================================
   7. SERVICES PREVIEW · STACK UNIVERSE · CASE DIALOG
   ========================================================= */
function initServicesPreview() {
  if (!STATE.fine || STATE.reduced) return;
  const prev = $(".services__preview"), inner = $(".services__preview-inner");
  let x = 0, y = 0, tx = 0, ty = 0, raf = null, active = false;
  const loop = () => {
    x = lerp(x, tx, .14); y = lerp(y, ty, .14);
    const rot = clamp((tx - x) * .05, -12, 12);
    prev.style.translate = `${x + 24}px ${y - 105}px`; prev.style.rotate = `${rot}deg`;
    if (active || Math.abs(tx - x) > .5) raf = requestAnimationFrame(loop); else raf = null;
  };
  $$(".service").forEach(s => {
    s.addEventListener("pointerenter", e => {
      inner.innerHTML = `<div class="svc-art">${SVC_ART[s.dataset.art] || ""}</div>`;
      active = true; prev.classList.add("is-on");
      tx = e.clientX; ty = e.clientY; if (!raf) { x = tx; y = ty; loop(); }
    });
    s.addEventListener("pointermove", e => { tx = e.clientX; ty = e.clientY; });
    s.addEventListener("pointerleave", () => { active = false; prev.classList.remove("is-on"); });
  });
}

function initUniverse() {
  const stage = $("[data-universe]"), filters = $("[data-universe-filters]");
  if (!stage || !filters) return;
  const cats = CONFIG.technologies;
  filters.innerHTML = `<button role="tab" aria-selected="true" data-cat="all">All</button>` +
    cats.map((c, i) => `<button role="tab" aria-selected="false" data-cat="${i}"><i style="background:${c.color}"></i>${esc(c.category)}</button>`).join("");

  const TILT = Math.cos((62 * Math.PI) / 180);
  const compact = () => stage.clientWidth < 620; // phones: show one category's orbit at a time
  const rings = [], planets = [];
  cats.forEach((c, ci) => {
    const ring = document.createElement("div"); ring.className = "universe__ring"; stage.appendChild(ring); rings.push(ring);
    c.items.forEach((t, ti) => {
      const el = document.createElement("button");
      el.type = "button"; el.className = "planet"; el.textContent = t.name; el.style.setProperty("--c", c.color);
      el.setAttribute("aria-label", `${t.name} — ${c.category}`);
      stage.appendChild(el);
      planets.push({ el, ci, angle: (ti / c.items.length) * Math.PI * 2 + ci * .7, data: t, cat: c, w: 0, h: 0 });
    });
  });

  let W = 0, H = 0, radii = [];
  let speed = 1, targetSpeed = 1, focus = "all", running = false, raf;
  const measure = () => {
    W = stage.clientWidth; H = stage.clientHeight;
    const maxR = Math.min(W / 2 - (compact() ? 46 : 80), (H / 2 - 40) / TILT);
    radii = compact() ? cats.map(() => maxR) : cats.map((_, i) => maxR * (0.42 + i * (0.58 / (cats.length - 1))));
    applyFocus();
    rings.forEach((r, i) => { r.style.width = r.style.height = `${radii[i] * 2}px`; });
    planets.forEach(p => { p.w = p.el.offsetWidth; p.h = p.el.offsetHeight; });
  };
  measure();
  on(window, "resize", debounce(measure, 200));

  const detail = { cat: $("[data-detail-cat]"), name: $("[data-detail-name]"), desc: $("[data-detail-desc]") };
  const show = p => {
    detail.cat.textContent = p.cat.category; detail.name.textContent = p.data.name; detail.desc.textContent = p.data.desc;
    planets.forEach(q => q.el.classList.toggle("is-active", q === p));
  };
  planets.forEach(p => {
    p.el.addEventListener("pointerenter", () => { targetSpeed = 0; show(p); });
    p.el.addEventListener("focus", () => { targetSpeed = 0; show(p); });
    p.el.addEventListener("click", () => show(p));
    p.el.addEventListener("pointerleave", () => { targetSpeed = 1; });
    p.el.addEventListener("blur", () => { targetSpeed = 1; });
  });
  function applyFocus() {
    const small = compact();
    if (small && focus === "all") focus = "0";
    $$("button", filters).forEach(x => { x.setAttribute("aria-selected", String(x.dataset.cat === focus)); if (x.dataset.cat === "all") x.hidden = small; });
    planets.forEach(p => {
      const off = focus !== "all" && String(p.ci) !== focus;
      p.el.classList.toggle("is-dim", off && !small);
      p.el.classList.toggle("is-hidden", off && small);
    });
    rings.forEach((r, i) => { r.classList.toggle("is-focus", String(i) === focus); r.hidden = small && String(i) !== focus; });
  }
  const selectCat = cat => {
    focus = cat; applyFocus();
    if (focus !== "all") { const c = cats[+focus]; detail.cat.textContent = "Orbit"; detail.name.textContent = c.category; detail.desc.textContent = c.items.map(i => i.name).join(" · "); }
    if (STATE.hasGSAP && !STATE.reduced) gsap.fromTo(planets.filter(p => String(p.ci) === focus).map(p => p.el), { opacity: 0 }, { opacity: 1, duration: .6, stagger: .06 });
  };
  filters.addEventListener("click", e => { const b = e.target.closest("button"); if (b) { tourStop(); selectCat(b.dataset.cat); } });

  // Touch: tap a planet to inspect; otherwise slowly tour through the visible ones
  let tourId = null, tourIdx = 0;
  const tourStop = () => { clearInterval(tourId); tourId = null; };
  const tourStart = () => {
    if (STATE.fine || STATE.reduced || tourId) return;
    tourId = setInterval(() => {
      const vis = planets.filter(p => focus === "all" || String(p.ci) === focus);
      const p = vis[tourIdx++ % vis.length]; if (p) show(p);
    }, 2600);
  };
  planets.forEach(p => p.el.addEventListener("touchstart", () => { tourStop(); show(p); targetSpeed = .15; setTimeout(() => (targetSpeed = 1), 2500); }, { passive: true }));

  const step = () => {
    speed = lerp(speed, targetSpeed, .08);
    const pt = pointer(performance.now() / 1000);
    const cx = W / 2, cy = H / 2, mx = pt.nx * 14, my = pt.ny * 10;
    planets.forEach(p => {
      if (p.el.classList.contains("is-hidden")) return;
      if (!STATE.reduced) p.angle += 0.0022 * speed * (p.ci % 2 ? -1 : 1) * (1.25 - p.ci * .12);
      const r = radii[p.ci], s = Math.sin(p.angle), c = Math.cos(p.angle);
      const depth = (s + 1) / 2; // 0 back → 1 front
      const scale = .78 + depth * .32;
      const x = cx + c * r - p.w / 2 + mx * depth, y = cy + s * r * TILT - p.h / 2 - my * depth;
      p.el.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) scale(${scale.toFixed(3)})`;
      p.el.style.zIndex = s > 0 ? 60 + Math.round(depth * 40) : Math.round(depth * 40);
      if (!p.el.classList.contains("is-dim")) p.el.style.opacity = (.45 + depth * .55).toFixed(2);
      else p.el.style.opacity = "";
    });
    raf = requestAnimationFrame(step);
  };
  const io = new IntersectionObserver(([en]) => {
    if (en.isIntersecting && !running) { running = true; measure(); step(); tourStart(); }
    else if (!en.isIntersecting && running) { running = false; cancelAnimationFrame(raf); tourStop(); }
  });
  io.observe(stage); STATE.cleanups.push(() => { io.disconnect(); cancelAnimationFrame(raf); tourStop(); });
}

function initCaseDialog() {
  const dlg = $("[data-case]"); if (!dlg || typeof dlg.showModal !== "function") return;
  const f = k => $(`[data-case-${k}]`, dlg);
  on(document, "click", e => {
    const t = e.target.closest("[data-open-case]"); if (!t) return;
    const p = CONFIG.projects[+t.dataset.openCase]; if (!p) return;
    f("img").src = p.image; f("img").alt = `${p.title} visual`;
    f("cat").textContent = p.category; f("title").textContent = p.title; f("desc").textContent = p.desc;
    f("features").innerHTML = p.features.map(x => `<li>${esc(x)}</li>`).join("");
    f("stack").innerHTML = p.stack.map(x => `<span>${esc(x)}</span>`).join("");
    f("note").textContent = p.note || "";
    f("links").innerHTML = linkPills(p) || `<span class="link-pill link-pill--muted">No public link yet</span>`;
    icons();
    dlg.showModal(); STATE.lenis?.stop();
  });
  on(dlg, "close", () => STATE.lenis?.start());
  on(dlg, "click", e => { if (e.target === dlg || e.target.closest("[data-case-close]")) dlg.close(); });
}

/* =========================================================
   8. WEBGL — HERO SCULPTURE
   A liquid-metal core (vertex-displaced, recomputed normals),
   chrome orbit rings, glass satellites, a wire lattice and a
   particle field. Lit by a room environment + mouse light.
   ========================================================= */
const NOISE_GLSL = /* glsl */`
vec3 mod289(vec3 x){return x-floor(x*(1./289.))*289.;}
vec4 mod289(vec4 x){return x-floor(x*(1./289.))*289.;}
vec4 permute(vec4 x){return mod289(((x*34.)+1.)*x);}
vec4 taylorInvSqrt(vec4 r){return 1.79284291400159-.85373472095314*r;}
float snoise(vec3 v){
  const vec2 C=vec2(1./6.,1./3.);const vec4 D=vec4(0.,.5,1.,2.);
  vec3 i=floor(v+dot(v,C.yyy));vec3 x0=v-i+dot(i,C.xxx);
  vec3 g=step(x0.yzx,x0.xyz);vec3 l=1.-g;vec3 i1=min(g.xyz,l.zxy);vec3 i2=max(g.xyz,l.zxy);
  vec3 x1=x0-i1+C.xxx;vec3 x2=x0-i2+C.yyy;vec3 x3=x0-D.yyy;
  i=mod289(i);
  vec4 p=permute(permute(permute(i.z+vec4(0.,i1.z,i2.z,1.))+i.y+vec4(0.,i1.y,i2.y,1.))+i.x+vec4(0.,i1.x,i2.x,1.));
  float n_=.142857142857;vec3 ns=n_*D.wyz-D.xzx;
  vec4 j=p-49.*floor(p*ns.z*ns.z);vec4 x_=floor(j*ns.z);vec4 y_=floor(j-7.*x_);
  vec4 x=x_*ns.x+ns.yyyy;vec4 y=y_*ns.x+ns.yyyy;vec4 h=1.-abs(x)-abs(y);
  vec4 b0=vec4(x.xy,y.xy);vec4 b1=vec4(x.zw,y.zw);
  vec4 s0=floor(b0)*2.+1.;vec4 s1=floor(b1)*2.+1.;vec4 sh=-step(h,vec4(0.));
  vec4 a0=b0.xzyw+s0.xzyw*sh.xxyy;vec4 a1=b1.xzyw+s1.xzyw*sh.zzww;
  vec3 p0=vec3(a0.xy,h.x);vec3 p1=vec3(a0.zw,h.y);vec3 p2=vec3(a1.xy,h.z);vec3 p3=vec3(a1.zw,h.w);
  vec4 norm=taylorInvSqrt(vec4(dot(p0,p0),dot(p1,p1),dot(p2,p2),dot(p3,p3)));
  p0*=norm.x;p1*=norm.y;p2*=norm.z;p3*=norm.w;
  vec4 m=max(.6-vec4(dot(x0,x0),dot(x1,x1),dot(x2,x2),dot(x3,x3)),0.);m=m*m;
  return 42.*dot(m*m,vec4(dot(p0,x0),dot(p1,x1),dot(p2,x2),dot(p3,x3)));
}`;

function spriteTexture(THREE) {
  const c = document.createElement("canvas"); c.width = c.height = 64;
  const g = c.getContext("2d"), grd = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  grd.addColorStop(0, "rgba(255,255,255,1)"); grd.addColorStop(.3, "rgba(255,255,255,.55)"); grd.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = grd; g.fillRect(0, 0, 64, 64);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

function disposeScene(scene) {
  scene.traverse(o => {
    o.geometry?.dispose();
    const m = o.material; if (!m) return;
    (Array.isArray(m) ? m : [m]).forEach(mm => { Object.values(mm).forEach(v => v?.isTexture && v.dispose()); mm.dispose(); });
  });
}

async function initHero3D() {
  const canvas = $(".hero__canvas");
  if (!HAS_WEBGL || !canvas) return null;
  let THREE, RoomEnvironment, EffectComposer, RenderPass, UnrealBloomPass, OutputPass;
  try {
    THREE = await import("three");
    ({ RoomEnvironment } = await import("three/addons/environments/RoomEnvironment.js"));
    if (!LOW_POWER) {
      ({ EffectComposer } = await import("three/addons/postprocessing/EffectComposer.js"));
      ({ RenderPass } = await import("three/addons/postprocessing/RenderPass.js"));
      ({ UnrealBloomPass } = await import("three/addons/postprocessing/UnrealBloomPass.js"));
      ({ OutputPass } = await import("three/addons/postprocessing/OutputPass.js"));
    }
  } catch (err) {
    console.warn("Three.js failed to load — using CSS fallback.", err);
    document.documentElement.classList.add("no-webgl"); return null;
  }

  const lite = STATE.mobile || STATE.tablet;
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: !STATE.mobile, alpha: false, powerPreference: "high-performance" });
  } catch { document.documentElement.classList.add("no-webgl"); return null; }
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, lite ? 1.5 : 1.75));
  renderer.setClearColor(0x000000, 1); // canvas is screen-blended over the page colour (see .hero__canvas)
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.85;
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(0x000000, 0.045);
  const camera = new THREE.PerspectiveCamera(35, 1, 0.1, 100);
  camera.position.set(0, 0, 11);

  const pmrem = new THREE.PMREMGenerator(renderer);
  const envTex = pmrem.fromScene(new RoomEnvironment(renderer), 0.04).texture;
  scene.environment = envTex;
  pmrem.dispose();

  // Lights: cool key, ultraviolet rim, mouse-following electric blue
  const key = new THREE.DirectionalLight(0xffffff, 0.9); key.position.set(4, 6, 6); scene.add(key);
  const rim = new THREE.PointLight(0x7b5cff, 30, 20, 2); rim.position.set(-5, -2, -3); scene.add(rim);
  const mouseLight = new THREE.PointLight(0x3d7bff, 45, 16, 2); mouseLight.position.set(2, 1, 4); scene.add(mouseLight);

  const root = new THREE.Group(); scene.add(root);
  const sculpture = new THREE.Group(); root.add(sculpture);

  // --- Liquid metal core
  const uniforms = { uTime: { value: 0 }, uAmp: { value: 0 }, uFreq: { value: 0.55 } };
  const coreMat = new THREE.MeshPhysicalMaterial({
    color: 0xb8c0cc, metalness: 1, roughness: 0.1, clearcoat: 1, clearcoatRoughness: 0.06,
    iridescence: 0.45, iridescenceIOR: 1.35, iridescenceThicknessRange: [180, 520], envMapIntensity: 0.95,
  });
  coreMat.onBeforeCompile = shader => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", `#include <common>
        uniform float uTime; uniform float uAmp; uniform float uFreq;
        ${NOISE_GLSL}
        vec3 kkDisplace(vec3 p){
          vec3 n = normalize(p);
          float d = snoise(n * uFreq * 1.6 + vec3(uTime * .22, uTime * .17, -uTime * .12));
          d += .22 * snoise(n * uFreq * 2.6 - vec3(uTime * .3));
          return p + n * d * uAmp;
        }`)
      .replace("#include <beginnormal_vertex>", `
        vec3 kkN = normalize(position);
        vec3 kkT = normalize(abs(kkN.y) > .99 ? cross(kkN, vec3(1.,0.,0.)) : cross(kkN, vec3(0.,1.,0.)));
        vec3 kkB = normalize(cross(kkN, kkT));
        float kkE = .012;
        vec3 kkP = kkDisplace(position);
        vec3 kkP1 = kkDisplace(position + kkT * kkE);
        vec3 kkP2 = kkDisplace(position + kkB * kkE);
        vec3 objectNormal = normalize(cross(kkP1 - kkP, kkP2 - kkP));
        if (dot(objectNormal, kkN) < 0.) objectNormal = -objectNormal;`)
      .replace("#include <begin_vertex>", "vec3 transformed = kkP;");
  };
  const core = new THREE.Mesh(new THREE.IcosahedronGeometry(1.35, lite ? 28 : 56), coreMat);
  sculpture.add(core);

  // --- Chrome orbit rings
  const chrome = new THREE.MeshStandardMaterial({ color: 0xf2f4f8, metalness: 1, roughness: 0.08, envMapIntensity: 1.4 });
  const ring1 = new THREE.Mesh(new THREE.TorusGeometry(2.25, 0.028, 24, 260), chrome);
  ring1.rotation.set(Math.PI / 2.4, 0.3, 0); sculpture.add(ring1);
  const ring2 = new THREE.Mesh(new THREE.TorusGeometry(2.75, 0.012, 16, 260), chrome);
  ring2.rotation.set(Math.PI / 1.8, -0.6, 0.4); sculpture.add(ring2);
  const ringBlue = new THREE.Mesh(new THREE.TorusGeometry(3.2, 0.006, 12, 300), new THREE.MeshBasicMaterial({ color: 0x3d7bff, transparent: true, opacity: .55 }));
  ringBlue.rotation.set(Math.PI / 2.1, 0.2, -0.3); sculpture.add(ringBlue);

  // --- Satellites (glass on desktop, chrome on mobile)
  const satMat = lite
    ? new THREE.MeshStandardMaterial({ color: 0x8fb3ff, metalness: .9, roughness: .15 })
    : new THREE.MeshPhysicalMaterial({ color: 0xffffff, metalness: 0, roughness: 0.04, transmission: 1, thickness: 0.6, ior: 1.45, envMapIntensity: 1.2, iridescence: .6 });
  const sats = [0.32, 0.2, 0.14].map((r, i) => {
    const m = new THREE.Mesh(new THREE.SphereGeometry(r, 48, 48), satMat);
    m.userData = { radius: [2.25, 2.75, 3.2][i], speed: [0.35, -0.24, 0.18][i], phase: i * 2.1, ring: [ring1, ring2, ringBlue][i] };
    sculpture.add(m); return m;
  });

  // --- Wire lattice
  const lattice = new THREE.LineSegments(
    new THREE.EdgesGeometry(new THREE.IcosahedronGeometry(3.9, 1)),
    new THREE.LineBasicMaterial({ color: 0x8fb3ff, transparent: true, opacity: 0.06 })
  );
  sculpture.add(lattice);

  // --- Particle field
  const count = STATE.mobile ? 700 : STATE.tablet ? 1400 : 2600;
  const pos = new Float32Array(count * 3), col = new Float32Array(count * 3);
  const cA = new THREE.Color(0xc9ced6), cB = new THREE.Color(0x3d7bff), cC = new THREE.Color(0x7b5cff), tmp = new THREE.Color();
  for (let i = 0; i < count; i++) {
    const r = 4.5 + Math.pow(Math.random(), 0.7) * 14, th = Math.random() * Math.PI * 2, ph = Math.acos(2 * Math.random() - 1);
    pos[i * 3] = r * Math.sin(ph) * Math.cos(th); pos[i * 3 + 1] = r * Math.sin(ph) * Math.sin(th) * .6; pos[i * 3 + 2] = r * Math.cos(ph) - 4;
    const k = Math.random(); tmp.copy(k < .7 ? cA : k < .9 ? cB : cC); col.set([tmp.r, tmp.g, tmp.b], i * 3);
  }
  const pGeo = new THREE.BufferGeometry();
  pGeo.setAttribute("position", new THREE.BufferAttribute(pos, 3)); pGeo.setAttribute("color", new THREE.BufferAttribute(col, 3));
  const points = new THREE.Points(pGeo, new THREE.PointsMaterial({ size: 0.05, map: spriteTexture(THREE), vertexColors: true, transparent: true, opacity: 0.85, depthWrite: false, blending: THREE.AdditiveBlending, sizeAttenuation: true }));
  root.add(points);

  // --- Post-processing
  let composer = null, bloom = null;
  if (EffectComposer) {
    composer = new EffectComposer(renderer);
    composer.addPass(new RenderPass(scene, camera));
    bloom = new UnrealBloomPass(new THREE.Vector2(1, 1), STATE.mobile ? 0.45 : 0.38, 0.5, 0.92);
    composer.addPass(bloom); composer.addPass(new OutputPass());
  }


  // --- Layout: sculpture sits right on desktop, centred behind text on small screens
  const layout = { x: 0, y: 0, s: 1 };
  const resize = () => {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    renderer.setSize(w, h, false); composer?.setSize(w, h); bloom?.resolution.set(STATE.mobile ? w / 2 : w, STATE.mobile ? h / 2 : h);
    camera.aspect = w / h; camera.updateProjectionMatrix();
    const aspect = w / h;
    if (aspect > 1.2) { layout.x = 2.9 * Math.min(aspect / 1.6, 1.25); layout.y = 0.35; layout.s = .92; }
    else if (aspect > .8) { layout.x = 1.4; layout.y = .9; layout.s = .8; }
    else { layout.x = 0; layout.y = 2.0; layout.s = .52; } // phones: centred above the headline
  };
  resize();
  const onResize = debounce(resize, 120); window.addEventListener("resize", onResize);

  // --- Mouse-follow CSS light on the typography
  const heroEl = $(".hero");
  const onMove = e => { heroEl.style.setProperty("--mx", `${e.clientX}px`); heroEl.style.setProperty("--my", `${e.clientY}px`); };
  if (STATE.fine) heroEl.addEventListener("pointermove", onMove);

  // --- Scroll coupling
  let scrollP = 0;
  if (STATE.hasGSAP) ScrollTrigger.create({ trigger: ".hero", start: "top top", end: "bottom top", onUpdate: s => (scrollP = s.progress) });

  // --- Loop (paused when off-screen / tab hidden)
  const clock = new THREE.Clock();
  const inertia = { rx: 0, ry: 0, px: 0, py: 0 };
  let visible = true, raf = null, introDone = false;
  const intro = { scale: 0.001, amp: 0 };
  sculpture.scale.setScalar(0.001);

  const frame = () => {
    raf = requestAnimationFrame(frame);
    const t = clock.getElapsedTime();
    const speed = STATE.reduced ? 0.4 : 1;
    uniforms.uTime.value = t * speed;
    uniforms.uAmp.value = intro.amp * (1 + scrollP * 0.8);

    const m = pointer(t);
    inertia.ry = lerp(inertia.ry, m.nx * 0.55, 0.04); inertia.rx = lerp(inertia.rx, -m.ny * 0.35, 0.04);
    inertia.px = lerp(inertia.px, m.nx * 0.35, 0.05); inertia.py = lerp(inertia.py, m.ny * 0.25, 0.05);

    sculpture.rotation.y = t * 0.12 * speed + inertia.ry;
    sculpture.rotation.x = inertia.rx + Math.sin(t * .4) * .05;
    root.position.set(layout.x + inertia.px, layout.y + inertia.py + Math.sin(t * .8) * .08 * speed + scrollP * 2.2, 0);
    const s = intro.scale * layout.s * (1 - scrollP * .25);
    sculpture.scale.setScalar(s);
    ring1.rotation.z = t * .25 * speed; ring2.rotation.z = -t * .18 * speed; ringBlue.rotation.z = t * .08 * speed;
    lattice.rotation.y = -t * .05 * speed; lattice.rotation.x = t * .03 * speed;
    points.rotation.y = t * .015 * speed + inertia.px * .2; points.rotation.x = inertia.py * .1;

    sats.forEach(sat => {
      const d = sat.userData, a = t * d.speed * speed + d.phase;
      const v = new THREE.Vector3(Math.cos(a) * d.radius, Math.sin(a) * d.radius, 0).applyEuler(d.ring.rotation);
      sat.position.copy(v);
    });

    // light follows pointer in 3D
    mouseLight.position.x = lerp(mouseLight.position.x, layout.x + m.nx * 5, .08);
    mouseLight.position.y = lerp(mouseLight.position.y, m.ny * 3.5, .08);

    if (composer) composer.render(); else renderer.render(scene, camera);
  };
  const start = () => { if (!raf && visible && !document.hidden) { clock.getDelta(); frame(); } };
  const stop = () => { if (raf) { cancelAnimationFrame(raf); raf = null; } };
  const io = new IntersectionObserver(([e]) => { visible = e.isIntersecting; visible ? start() : stop(); }, { rootMargin: "100px" });
  io.observe(canvas);
  const onVis = () => (document.hidden ? stop() : start());
  document.addEventListener("visibilitychange", onVis);
  start();

  const dispose = () => {
    stop(); io.disconnect(); window.removeEventListener("resize", onResize); document.removeEventListener("visibilitychange", onVis);
    heroEl.removeEventListener("pointermove", onMove);
    disposeScene(scene); envTex.dispose(); composer?.dispose?.(); renderer.dispose();
  };
  STATE.cleanups.push(dispose);

  return {
    intro(instant) {
      if (introDone) return; introDone = true;
      if (instant || !STATE.hasGSAP) { intro.scale = 1; intro.amp = .16; return; }
      gsap.to(intro, { scale: 1, duration: 2.4, ease: "expo.out", delay: .15 });
      gsap.to(intro, { amp: .16, duration: 3, ease: "power2.out", delay: .5 });
      gsap.fromTo(camera.position, { z: 16 }, { z: 11, duration: 2.8, ease: "expo.out" });
    },
  };
}

/* =========================================================
   9. WEBGL — PLAYGROUND
   Particles morph between five structures as you scroll.
   Pointer repels particles; "Next form" jumps a chapter.
   ========================================================= */
async function initPlayground() {
  const section = $(".playground"), canvas = $(".playground__canvas");
  if (!section || !canvas) return;
  const words = CONFIG.playground;
  const ui = { word: $("[data-pg-word]"), idx: $("[data-pg-index]"), cap: $("[data-pg-caption]"), bar: $(".playground__progress span"), next: $("[data-pg-next]") };
  const N = STATE.mobile ? 4000 : STATE.tablet ? 7000 : 12000;
  ui.cap.dataset.base = "";
  const setWord = i => {
    const w = words[i]; if (!w) return;
    ui.idx.textContent = `${String(i + 1).padStart(2, "0")} / ${String(words.length).padStart(2, "0")}`;
    ui.cap.textContent = w.caption;
    if (STATE.hasGSAP && !STATE.reduced) {
      gsap.fromTo(ui.word, { yPercent: 40, opacity: 0, filter: "blur(8px)" }, { yPercent: 0, opacity: 1, filter: "blur(0px)", duration: .9, ease: "expo.out" });
      ui.word.textContent = w.word;
    } else ui.word.textContent = w.word;
  };
  setWord(0);

  if (!HAS_WEBGL) return;
  let THREE;
  try { THREE = await import("three"); } catch { return; }

  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, powerPreference: "high-performance" });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, STATE.mobile ? 1.5 : 1.75));
  renderer.setClearColor(0x050608, 1);
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(45, 1, 0.1, 100); camera.position.set(0, 0, 9);

  // ---- target shapes
  const shapes = Array.from({ length: 5 }, () => new Float32Array(N * 3));
  const rnd = new Float32Array(N);
  const golden = Math.PI * (3 - Math.sqrt(5));
  for (let i = 0; i < N; i++) {
    rnd[i] = Math.random();
    // 0 sphere (fibonacci)
    const y = 1 - (i / (N - 1)) * 2, rr = Math.sqrt(1 - y * y), th = golden * i, R = 2.6;
    shapes[0].set([Math.cos(th) * rr * R, y * R, Math.sin(th) * rr * R], i * 3);
    // 1 torus knot (p=2,q=3) with tube scatter
    const u = (i / N) * Math.PI * 2 * 1, p = 2, q = 3, tr = 0.32 * Math.sqrt(Math.random());
    const r1 = Math.cos(q * u) + 2, kx = r1 * Math.cos(p * u), ky = r1 * Math.sin(p * u), kz = -Math.sin(q * u);
    const a = Math.random() * Math.PI * 2;
    shapes[1].set([kx * 1.05 + Math.cos(a) * tr, ky * 1.05 + Math.sin(a) * tr, kz * 1.05 + Math.sin(a * 1.3) * tr], i * 3);
    // 2 cube lattice (points on lattice lines)
    const g = 5, s = 1.65, axis = i % 3, l1 = Math.floor(Math.random() * (g + 1)), l2 = Math.floor(Math.random() * (g + 1)), tt = Math.random() * 2 - 1;
    const c1 = (l1 / g) * 2 - 1, c2 = (l2 / g) * 2 - 1;
    const v = axis === 0 ? [tt, c1, c2] : axis === 1 ? [c1, tt, c2] : [c1, c2, tt];
    shapes[2].set([v[0] * s, v[1] * s, v[2] * s], i * 3);
    // 3 double helix + rungs
    const hs = i % 7 === 0, k = (i / N) * Math.PI * 8 - Math.PI * 4, strand = i % 2 ? 0 : Math.PI;
    if (hs) { const m = Math.random(); shapes[3].set([Math.cos(k) * 1.3 * (m * 2 - 1), k * .45, Math.sin(k) * 1.3 * (m * 2 - 1)], i * 3); }
    else shapes[3].set([Math.cos(k + strand) * 1.3 + (Math.random() - .5) * .12, k * .45, Math.sin(k + strand) * 1.3 + (Math.random() - .5) * .12], i * 3);
    // 4 spiral galaxy
    const arm = i % 3, dist = Math.pow(Math.random(), 1.6) * 3.4, ang = dist * 1.7 + (arm / 3) * Math.PI * 2, sc = (Math.random() - .5) * (0.5 + dist * .12);
    shapes[4].set([Math.cos(ang) * dist + sc, (Math.random() - .5) * .25 * (1.2 - dist / 3.4), Math.sin(ang) * dist + sc], i * 3);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(shapes[0].slice(), 3));
  shapes.forEach((sh, i) => geo.setAttribute(`aS${i}`, new THREE.BufferAttribute(sh, 3)));
  geo.setAttribute("aRnd", new THREE.BufferAttribute(rnd, 1));

  const uniforms = {
    uTime: { value: 0 }, uW: { value: [1, 0, 0, 0, 0] }, uMouse: { value: new THREE.Vector3(99, 99, 0) },
    uPx: { value: renderer.getPixelRatio() }, uSize: { value: STATE.mobile ? 3.4 : 3.0 }, uBurst: { value: 0 },
  };
  const mat = new THREE.ShaderMaterial({
    uniforms, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */`
      uniform float uTime; uniform float uW[5]; uniform vec3 uMouse; uniform float uPx; uniform float uSize; uniform float uBurst;
      attribute vec3 aS0; attribute vec3 aS1; attribute vec3 aS2; attribute vec3 aS3; attribute vec3 aS4; attribute float aRnd;
      varying float vRnd; varying float vGlow;
      void main(){
        vec3 p = aS0*uW[0] + aS1*uW[1] + aS2*uW[2] + aS3*uW[3] + aS4*uW[4];
        float morph = 1.0 - max(max(max(uW[0],uW[1]),max(uW[2],uW[3])),uW[4]);
        p += normalize(p + 0.001) * morph * 1.4 * (aRnd - .3);
        p += vec3(sin(uTime*.7 + aRnd*40.), cos(uTime*.6 + aRnd*30.), sin(uTime*.5 + aRnd*20.)) * .035;
        vec4 world = modelMatrix * vec4(p, 1.);
        vec3 d = world.xyz - uMouse; float dist = length(d.xy);
        float push = smoothstep(1.6, 0., dist);
        world.xyz += normalize(d + vec3(0.,0.,.001)) * push * (.9 + uBurst);
        vGlow = push;
        vec4 mv = viewMatrix * world;
        gl_Position = projectionMatrix * mv;
        gl_PointSize = uSize * uPx * (0.6 + aRnd) * (9. / -mv.z);
        vRnd = aRnd;
      }`,
    fragmentShader: /* glsl */`
      varying float vRnd; varying float vGlow;
      void main(){
        float d = length(gl_PointCoord - .5); if (d > .5) discard;
        float a = smoothstep(.5, 0., d);
        vec3 silver = vec3(.79,.81,.84), blue = vec3(.24,.48,1.), uv = vec3(.48,.36,1.);
        vec3 c = mix(silver, blue, smoothstep(.55, 1., vRnd));
        c = mix(c, uv, step(.93, vRnd) * .8);
        c = mix(c, vec3(1.), vGlow * .6);
        gl_FragColor = vec4(c, a * (.8 + vGlow * .2));
      }`,
  });
  const pts = new THREE.Points(geo, mat); scene.add(pts);

  const resize = () => {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix();
    camera.position.z = w / h < .8 ? 13 : 9;
    pts.position.x = w > 1000 ? 2.1 : 0; pts.position.y = w > 1000 ? 0.2 : 0.9;
  };
  resize(); const onResize = debounce(resize, 150); window.addEventListener("resize", onResize);

  // progress → weights
  let progress = 0, shown = 0; const smooth = t => t * t * (3 - 2 * t);
  const applyProgress = p => {
    const max = words.length - 1, x = clamp(p * max, 0, max), i = Math.min(Math.floor(x), max - 1), f = smooth(clamp((x - i - .2) / .6, 0, 1));
    const w = [0, 0, 0, 0, 0]; w[i] = 1 - f; w[i + 1] += f;
    uniforms.uW.value = w;
    const idx = Math.round(x); if (idx !== shown) { shown = idx; setWord(idx); }
    if (ui.bar) ui.bar.style.transform = `scaleX(${p})`;
  };

  let st = null;
  if (STATE.hasGSAP && !STATE.reduced) {
    st = ScrollTrigger.create({ trigger: section, start: "top top", end: "bottom bottom", scrub: true, onUpdate: s => { progress = s.progress; applyProgress(progress); } });
  }
  ui.next?.addEventListener("click", () => {
    const max = words.length - 1, cur = Math.round(progress * max), nxt = (cur + 1) % words.length, target = nxt / max;
    if (st) {
      const y = st.start + (st.end - st.start) * target;
      STATE.lenis ? STATE.lenis.scrollTo(y, { duration: 1.4 }) : window.scrollTo({ top: y, behavior: "smooth" });
    } else if (STATE.hasGSAP) {
      const o = { p: progress }; gsap.to(o, { p: target, duration: STATE.reduced ? .01 : 1.2, ease: "power2.inOut", onUpdate: () => { progress = o.p; applyProgress(o.p); } });
    } else { progress = target; applyProgress(target); }
    if (STATE.hasGSAP) gsap.fromTo(uniforms.uBurst, { value: 1.2 }, { value: 0, duration: 1.2, ease: "expo.out" });
  });

  // pointer → world plane
  const ray = new THREE.Raycaster(), plane = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0), ndc = new THREE.Vector2(), hit = new THREE.Vector3();
  const target = new THREE.Vector3(99, 99, 0);
  const onMove = e => {
    const r = canvas.getBoundingClientRect();
    ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ndc, camera); if (ray.ray.intersectPlane(plane, hit)) target.copy(hit);
  };
  const onLeave = () => target.set(99, 99, 0);
  section.addEventListener("pointermove", onMove, { passive: true });
  const onTouchMove = e => { const t = e.touches?.[0]; if (t) onMove(t); };
  section.addEventListener("touchstart", onTouchMove, { passive: true });
  section.addEventListener("touchmove", onTouchMove, { passive: true });
  section.addEventListener("touchend", onLeave, { passive: true });
  section.addEventListener("pointerleave", onLeave);

  const clock = new THREE.Clock(); let raf = null, visible = false;
  const rot = { x: 0, y: 0 };
  const frame = () => {
    raf = requestAnimationFrame(frame);
    const t = clock.getElapsedTime(), sp = STATE.reduced ? .2 : 1;
    uniforms.uTime.value = t * sp;
    uniforms.uMouse.value.lerp(target, .12);
    const pt = pointer(t);
    rot.y = lerp(rot.y, pt.nx * .4, .04); rot.x = lerp(rot.x, -pt.ny * .25, .04);
    pts.rotation.y = t * .08 * sp + rot.y + progress * Math.PI * 1.2;
    pts.rotation.x = rot.x + Math.sin(t * .2) * .1 + progress * .6;
    renderer.render(scene, camera);
  };
  const io = new IntersectionObserver(([e]) => {
    visible = e.isIntersecting;
    if (visible && !raf) { resize(); frame(); } else if (!visible && raf) { cancelAnimationFrame(raf); raf = null; }
  });
  io.observe(canvas);
  STATE.cleanups.push(() => {
    if (raf) cancelAnimationFrame(raf); io.disconnect(); st?.kill(); window.removeEventListener("resize", onResize);
    section.removeEventListener("pointermove", onMove); section.removeEventListener("pointerleave", onLeave);
    geo.dispose(); mat.dispose(); renderer.dispose();
  });
}

/* =========================================================
   BOOT
   ========================================================= */
async function boot() {
  STATE.hasGSAP = !!(window.gsap && window.ScrollTrigger);
  if (STATE.hasGSAP) gsap.registerPlugin(ScrollTrigger);
  else document.documentElement.classList.remove("js"); // show all content without motion

  applyConfig();
  renderStats(); renderServices(); renderExperience(); renderProjects(); renderSocials(); renderUniverseGrid();
  icons();

  if (STATE.hasGSAP && !STATE.reduced) gsap.set(".hero__title .word", { yPercent: 110, rotate: 4 });

  initSmoothScroll();
  initCursor(); initNav(); initMagnetic(); initTilt();
  initScrollMotion(); initServicesPreview(); initUniverse(); initCaseDialog();

  const heroPromise = initHero3D().catch(err => { console.warn(err); return null; });
  initPlayground().catch(err => console.warn(err));

  runLoader(async () => {
    const hero3d = await heroPromise;
    heroIntro(hero3d);
    if (STATE.hasGSAP) ScrollTrigger.refresh();
  });

  $("[data-totop]")?.addEventListener("click", e => { e.preventDefault(); scrollToTarget("#home"); });
  // messages, contact form, banner and private visit statistics (all switchable in the admin)
  const box = mountMessageBox({ placement: "fab", manual: assistantOn("classic") });
  const SECTIONS = { origin: "#home", roots: "#about", crossing: "#experience", workshop: "#stack", ascent: "#projects", summit: "#contact" };
  mountAssistant({ placement: SITE.assistant?.classicPosition === "bottom-left" ? "bottom-left" : "bottom-right", messages: box, go: id => scrollToTarget(SECTIONS[id] || "#home") });
  mountContactForm($("[data-contact-form]"));
  if (box && SITE.chat?.enabled) $$("[data-cfg-href=email].btn").forEach(b => b.addEventListener("click", e => { e.preventDefault(); box.open(); }));
  mountAnnouncement(() => box?.open());
  trackLinks(document); track("view");
  if ("IntersectionObserver" in window) {
    const seen = new Set(), io = new IntersectionObserver(es => es.forEach(en => { const id = en.target.id; if (en.isIntersecting && !seen.has(id)) { seen.add(id); track("section", id); } }), { threshold: 0.4 });
    $$("section[id]").forEach(sec => io.observe(sec));
  }
  window.addEventListener("pagehide", e => { if (!e.persisted) STATE.cleanups.splice(0).forEach(fn => { try { fn(); } catch {} }); });
  mqReduce.addEventListener?.("change", () => location.reload());
}

if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot, { once: true });
else boot();
