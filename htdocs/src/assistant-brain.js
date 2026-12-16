/* =========================================================
   The assistant's built-in brain — answers questions about the
   portfolio right in the browser, from the published content
   (instant, free, and it works offline too).

   • understands the common questions: who, experience, current job,
     education, skills, projects, AI, contact, availability, location,
     résumé, services, this website, installing the app, navigation
   • recognises projects, companies and ~120 technologies by name
     ("does he know Kafka?", "tell me about Clipper", "what did he do at Seinxera?")
   • remembers the topic for follow-ups ("more", "what's its stack?")
   • falls back to open-source full-text search (MiniSearch, MIT) with typo
     tolerance — and then to an honest "I don't know"
   • custom answers written in the admin always win

   Nothing is invented: every sentence is built from the content.
   ========================================================= */
import MiniSearch from "./vendor/minisearch.js";
import { PROFILE, EXPERIENCE, SKILLS, SKILL_GROUPS, PROJECTS, AI_WORK, ARCHIVE, DESTINATIONS } from "./config.js";
import { SITE } from "./content.js";

/* ---------------- text helpers ---------------- */
/** lowercase, no accents or apostrophes; keeps c++ / c# / node.js / ci/cd */
export const norm = s => String(s ?? "").toLowerCase().normalize("NFKD").replace(/[̀-ͯ]/g, "")
  .replace(/\.net\b/g, " dotnet").replace(/['’‘`´]/g, "").replace(/[^a-z0-9+#./\s-]/g, " ")
  .replace(/(^|\s)[./-]+/g, "$1").replace(/[./-]+(?=\s|$)/g, "").replace(/\s+/g, " ").trim();
const esc = s => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
/** whole-word / whole-phrase match that also works for c++, c#, node.js */
const phrase = alt => new RegExp(`(?:^|[^a-z0-9+#])(?:${alt})(?![a-z0-9+#])`);
const pick = a => a[Math.floor(Math.random() * a.length)];
const bullets = (items, max = 8) => items.slice(0, max).map(t => `- ${t}`).join("\n");
const join = a => (a.length < 2 ? a.join("") : `${a.slice(0, -1).join(", ")} and ${a[a.length - 1]}`);
const cap = s => (s ? s[0].toUpperCase() + s.slice(1) : s);
const sentence = s => { s = String(s || "").trim(); return s && !/[.!?…”"]$/.test(s) ? `${s}.` : s; };
const firstSentence = s => { const m = String(s || "").match(/^.{20,}?[.!?](?=\s|$)/); return m ? m[0] : String(s || ""); };
const plainNum = v => String(v).replace(/^0+(?=\d)/, "");
const an = w => (/^[aeiou]/i.test(w) ? "an" : "a");

const STOP = new Set(("a an the and or but if of to in on at by for with from about into over as is are was were be been being am do does did done " +
  "have has had having can could would should will shall may might must i me my mine you your yours he him his she her hers they them their it its " +
  "we us our this that these those there here what which who whom whose when where why how all any some more most much many such no not only " +
  "own same so than too very just also please tell show give know let get got want like need say says said see thing things something anything " +
  "hi hello hey thanks thank ok okay yes yeah well really owner").split(" "));
const stem = t => (t.length > 4 && t.endsWith("ies") ? `${t.slice(0, -3)}y` : t.length > 4 && t.endsWith("s") && !t.endsWith("ss") ? t.slice(0, -1) : t);

/* ---------------- technologies: name → alias pattern ---------------- */
const TECH = [
  ["Java", "java|core java|jdk|jvm"], ["Spring Boot", "spring boot|springboot|spring framework|spring"], ["Spring Security", "spring security"],
  ["Spring Cloud", "spring cloud"], ["Hibernate", "hibernate|jpa"], ["Kotlin", "kotlin"], ["Scala", "scala"],
  ["Python", "python|py"], ["Django", "django"], ["Flask", "flask"], ["FastAPI", "fastapi|fast api"],
  ["JavaScript", "javascript|js|ecmascript|es6|vanilla js"], ["TypeScript", "typescript|ts"],
  ["Node.js", "node\\.js|nodejs|node|express\\.js|expressjs|nestjs|nest\\.js"], ["React", "react\\.js|reactjs|react"], ["Next.js", "next\\.js|nextjs"],
  ["React Native", "react native"], ["Angular", "angular"], ["Vue", "vue\\.js|vuejs|vue|nuxt"], ["Svelte", "svelte"],
  ["HTML", "html5|html"], ["CSS", "css3|css|scss|sass|tailwind|tailwindcss|bootstrap"], ["Three.js", "three\\.js|threejs|webgl"], ["GSAP", "gsap|greensock"],
  ["Blender", "blender"], ["PHP", "php"], ["Laravel", "laravel"], ["WordPress", "wordpress"], ["Go", "golang"], ["Rust", "rust"],
  ["C++", "c\\+\\+|cpp"], ["C#", "c#|csharp|dotnet|asp\\.net"], ["Ruby", "ruby|ruby on rails|rails"], ["Swift", "swift|swiftui"],
  ["Flutter", "flutter|dart"], ["Android", "android development|android apps?|android"], ["iOS", "ios apps?|ios development|iphone apps?"],
  ["Mobile apps", "mobile apps?|mobile development|mobile applications?|cross-platform apps?|phone apps?"], ["SQL", "sql"],
  ["PostgreSQL", "postgresql|postgres|psql"], ["MySQL", "mysql|mariadb"], ["MongoDB", "mongodb|mongo"], ["Redis", "redis"], ["Oracle", "oracle"],
  ["SQLite", "sqlite"], ["Elasticsearch", "elasticsearch|elastic search"], ["Firebase", "firebase|firestore"], ["Supabase", "supabase"],
  ["Kafka", "kafka|apache kafka"], ["RabbitMQ", "rabbitmq"], ["GraphQL", "graphql"], ["REST APIs", "rest apis?|restful|rest api|apis?"], ["gRPC", "grpc"],
  ["WebSockets", "websockets?"], ["Microservices", "microservices?|micro services?"], ["JWT", "jwt|oauth2?"],
  ["Docker", "docker|containers?|containeri[sz]ation"], ["Kubernetes", "kubernetes|k8s"], ["Terraform", "terraform"], ["Ansible", "ansible"],
  ["AWS", "aws|amazon web services|ec2|s3|lambda|ecs|eks|rds|cloudwatch|dynamodb"], ["Azure", "azure"], ["Google Cloud", "gcp|google cloud"],
  ["Cloudflare", "cloudflare"], ["Linux", "linux|ubuntu|bash|shell scripting"], ["Git", "git|version control"],
  ["CI/CD", "ci/cd|cicd|github actions|jenkins|gitlab ci"], ["Nginx", "nginx"], ["Machine Learning", "machine learning|ml"],
  ["Deep Learning", "deep learning|neural networks?"], ["Computer Vision", "computer vision|opencv|image recognition"],
  ["LLMs", "llms?|large language models?|gpt|chatgpt|ollama|langchain|rag|openai|prompt engineering|generative ai|genai"],
  ["NLP", "nlp|natural language processing"], ["TensorFlow", "tensorflow|keras"], ["PyTorch", "pytorch|torch"], ["scikit-learn", "scikit-learn|sklearn"],
  ["Pandas", "pandas|numpy|jupyter"], ["Whisper", "whisper|speech to text|speech-to-text"], ["FFmpeg", "ffmpeg"], ["Text-to-speech", "text to speech|text-to-speech|tts"],
  ["Data structures & algorithms", "dsa|data structures?|algorithms?"], ["System design", "system design|software architecture"],
  ["Testing", "junit|unit tests?|unit testing|tdd|jest|pytest|selenium"], ["Agile", "agile|scrum|jira"], ["Figma", "figma|ui/ux|ux design"],
  ["Blockchain", "blockchain|web3|solidity"], ["Unity", "unity|unreal engine"], ["Power BI", "power bi|tableau"], ["IoT", "iot|internet of things|lorawan"],
].map(([name, alt]) => ({ name, re: phrase(alt) }));
/** when a technology isn't listed, the closest ones that might be */
const RELATED = { Android: ["Flutter", "React Native", "Kotlin"], "React Native": ["Flutter", "JavaScript"], Swift: ["Flutter"], Kotlin: ["Java", "Flutter"], iOS: ["Flutter", "Swift", "React Native"], "Mobile apps": ["Flutter", "React Native"], Kubernetes: ["Docker"],
  Azure: ["AWS"], "Google Cloud": ["AWS"], MySQL: ["PostgreSQL"], MongoDB: ["PostgreSQL", "Redis"], TypeScript: ["JavaScript"], React: ["JavaScript"], Angular: ["JavaScript"],
  Vue: ["JavaScript"], "Next.js": ["JavaScript"], "Node.js": ["JavaScript"], RabbitMQ: ["Kafka"], GraphQL: ["REST APIs"], Django: ["Python"], Flask: ["Python"], FastAPI: ["Python"],
  TensorFlow: ["Python"], PyTorch: ["Python"], "Machine Learning": ["Computer vision", "Python"], "Deep Learning": ["Computer vision"], Terraform: ["AWS", "CI/CD"] };

/* ---------------- what the visitor is asking (on normalized text; the owner's name reads "owner") ---------------- */
const P3 = "(he|she|they|owner)";
const RE = {
  greet: /^(hi+|hello+|hey+|hiya|howdy|yo|namaste|namaskar|greetings|good (morning|afternoon|evening|day)|sup)\b/,
  thanks: /^(thanks?|thank you|thx|ty|tysm|cheers|dhanyabaa?d|appreciate it|great thanks|ok thanks|okay thanks|perfect|awesome|cool|nice|great|got it)\b/,
  bye: /^(bye+|goodbye|see you|see ya|later|good night|take care|cya)\b/,
  how: /\b(how are you|hows it going|how is it going|how do you do|k cha|kasto cha|sanchai)\b/,
  bot: new RegExp(`\\b(who are you|what are you|whats your name|what is your name|your name|are you (a |an )?(bot|robot|ai|human|real|person|chatbot)|are you owner|am i (talking|chatting|speaking) (to|with)|who (made|built|created|programmed) you|who is this)\\b`),
  help: /\b(what can (you|i) (do|ask)|what do you know|what should i ask|how does this (work|bot)|help me|what can you tell)\b|^help$/,
  more: /^(more|tell me more|more (info|details|please)|details|go on|continue|and|what else|anything else|elaborate|expand|keep going|next|others?|the rest|show more|rest)$/,
  yes: /^(yes|yeah|yep|sure|ok|okay|please|yes please|go ahead|do it)$/,
  go: /\b(take me|bring me|go|navigate|jump|ride|travel|head|skip|teleport|move)( me)?( back| over| straight)? (to|into)\b|\bopen (the )?(\w+ )?(section|stop|page|site)\b/,
  contact: new RegExp(`\\b(contact|reach|get in touch|touch base|email|e-mail|mail|phone|call|number|whatsapp|message ${P3}|talk to|speak (to|with)|connect|linkedin|github|socials?|social media|instagram|twitter|handle)\\b`),
  hire: new RegExp(`\\b(available|availability|hire|hiring|recruit\\w*|open to|looking for (a )?(new )?(job|work|role|position|opportunit\\w*)|freelanc\\w*|contract\\w*|full[- ]?time|part[- ]?time|remote|relocat\\w*|notice period|start date|job offer|work (with|together)|collaborat\\w*|employ ${P3})\\b`),
  rates: /\b(rates?|pricing|price|cost|charges?|salary|salaries|fees?|budget|how much|per hour|hourly|compensation|pay)\b/,
  resume: /\b(resume|cv|curriculum vitae|biodata)\b/,
  location: new RegExp(`\\b(where (is|are|does|do) ${P3}\\b.*\\b(live|lives|living|based|from|located|stay|staying)|where.*\\b(based|located)\\b|${P3} from\\b|(is|are|does|do) ${P3} (live|lives|living|based|located|stay)\\b|location|located|based in|hometown|home town|which (city|country)|time ?zone|local time|what time is it)\\b`),
  education: /\b(education|educated|study|studied|studies|studying|degree|bachelors?|bca|masters?|msc|university|college|school|graduat\w*|qualification\w*|academic\w*|gpa|division|course|courses|certificat\w*|training|trained)\b/,
  teaching: /\b(teach\w*|mentor\w*|instructor|tutor\w*|students?|lectur\w*|classes|coach\w*)\b/,
  current: new RegExp(`\\b(current(ly)?|right now|nowadays|these days|presently|at the moment)\\b|\\bnow\\b.*\\b(work|job|role|doing|company)\\b|\\bwhere does ${P3} work\\b|\\bwho does ${P3} work for\\b|\\bwhat does ${P3} do( for a living)?\\b|\\b(what is|whats) (his|her|their|owner) (job|role|position)\\b|\\bday job\\b`),
  experience: /\b(experiences?|career|jobs?|employ\w*|compan(y|ies)|worked|work history|professional|positions?|roles?|internships?|employers?|work experience|track record)\b/,
  years: new RegExp(`\\b(how many years|years of experience|how long (has|have) ${P3}|how experienced|seniority|senior|junior|mid[- ]level)\\b`),
  skills: /\b(skills?|skillset|tech ?stack|stack|technolog\w*|tools?|languages?|frameworks?|expertise|proficien\w*|specialt\w*|speciali[sz]\w*|good at|best at|strengths?|competenc\w*|programming|coding|tech)\b/,
  projects: /\b(projects?|portfolio|built|build|made|make|created|create|apps?|applications?|products?|side projects?|open[- ]?source|repos?|repositor\w*|work samples?|case stud\w*|demos?|shipped)\b/,
  ai: /\b(ai|a\.i|artificial intelligence|machine learning|ml|deep learning|llms?|gpt|chatgpt|ollama|whisper|computer vision|neural|nlp|genai|generative|data science)\b/,
  interests: /\b(interests?|interested in|passions?|passionate|hobb(y|ies)|enjoys?|free time|spare time|outside (of )?work|personal life|fun fact)\b/,
  services: new RegExp(`\\b(services?|offer\\w*|what can ${P3} (do|build|help|make)|help (me|us) (with|build)|can ${P3} (build|make|develop|create|help)|hire ${P3} for)\\b`),
  about: new RegExp(`\\b(((who (is|s)|whos) (owner|he|she|they|this (guy|person|developer|engineer)))|^who is it$|about (him|her|them|owner)|tell me about (him|her|them|owner|yourself)|introduc\\w*|summary|summari[sz]e|overview|bio|biography|describe (him|her|them|owner)|profile|elevator pitch|in short|tl ?dr|background)\\b`),
  speak: /\b(speak|speaks|spoken|fluent)\b/,
  site: /\b(this (site|website|page|portfolio|world|game)|the (site|website)|how (do i|to|can i) (ride|drive|navigate|move|steer|use|control|play|go|explore)|controls?|keyboard|keys|shortcuts?|motorcycle|motorbike|bike|riding|3d|three\.?js|webgl|camera|map|stops?|classic (site|version|mode|page)|2d version|built with|made with|tech behind|how (was|is) (this|it) (made|built)|who (made|built|designed) (this|the) (site|website))\b/,
  install: /\b(install\w*|home ?screen|add to (home|dock)|offline|pwa|(the|this|an|as an) app|desktop app|mobile app)\b/,
};
const OPEN = /\b(why|how (would|could|good|well)|should|would|could|compare|explain|opinion|think|fit|suitable|recommend|difference|pros|cons|weakness\w*|good (fit|match|choice)|worth it|what kind of)\b/;
const STOP_WORDS = [["origin", /\b(intro|introduction|start|beginning|home|origin|first stop)\b/], ["roots", /\b(about|roots|bio)\b/], ["crossing", /\b(experience|crossing|career|work history)\b/],
  ["workshop", /\b(skills?|workshop|stack|tools)\b/], ["ascent", /\b(projects?|ascent|portfolio|work)\b/], ["summit", /\b(contact|summit|end|last stop|finish)\b/]];

/* =========================================================
   The brain
   ========================================================= */
export function createBrain({ config = SITE.assistant || {}, site = SITE.site || "ride", canMessage = !!SITE.chat?.enabled } = {}) {
  const P = PROFILE;
  const first = P.firstName || String(P.name || "").split(" ")[0] || "the owner";
  const [he, him, his] = { she: ["she", "her", "her"], they: ["they", "them", "their"] }[config.pronoun] || ["he", "him", "his"];
  const His = cap(his);
  const they = he === "they";
  const fillText = s => String(s || "").replace(/\{(bot|first|name|he|him|his)\}/gi, (m, k) => ({ bot: config.name || "Saathi", first, name: P.name || first, he, him, his }[k.toLowerCase()]));
  const nameWords = [...new Set([norm(P.name), norm(first), ...norm(P.name).split(" ")].filter(w => w && w.length > 1))].sort((a, b) => b.length - a.length);
  const ownerRe = nameWords.length ? new RegExp(`\\b(${nameWords.map(esc).join("|")})s?\\b`, "g") : null;
  const url = u => (!u || /^(https?:|mailto:|tel:|\/|#)/.test(u) ? u : (SITE.base || "") + u);
  const socials = (P.socials || []).filter(s => s.url);
  const byLabel = l => socials.find(s => s.label.toLowerCase() === l);
  const groupLabel = key => SKILL_GROUPS.find(g => g.key === key)?.label || key;
  const stops = Object.fromEntries(DESTINATIONS.map(d => [d.id, d]));
  const answers = (config.answers || []).filter(a => a && a.q && a.a);
  const work = EXPERIENCE.filter(x => !["education", "training"].includes(x.kind));
  const study = EXPERIENCE.filter(x => ["education", "training"].includes(x.kind));
  const present = x => /present|now|current|ongoing/i.test(x.period);
  const current = work.filter(present);
  const sampleTech = (SKILLS.find(s => s.group !== SKILLS[0]?.group) || SKILLS[0])?.name;
  const suggestions = () => (config.suggestions || []).map(s => A.ask(fillText(s)));

  /* ---- buttons under an answer ---- */
  const A = {
    go: (dest, label) => (stops[dest] ? { kind: "go", dest, label: label || (site === "ride" ? `Ride to ${stops[dest].name}` : `See ${stops[dest].section}`) } : null),
    link: (href, label, download = false) => (href ? { kind: "link", href: url(href), label, download } : null),
    message: () => (canMessage ? { kind: "message", label: `Message ${first}` } : P.email ? { kind: "link", href: `mailto:${P.email}`, label: `Email ${first}` } : null),
    resume: () => (P.resume ? { kind: "link", href: url(P.resume), label: "Download résumé", download: true } : null),
    ask: (q, label) => ({ kind: "ask", q, label: label || q }),
    install: () => ({ kind: "install", label: "Install the app" }),
    other: () => (site === "ride" ? { kind: "link", href: url("classic/"), label: "Open the classic site", same: true } : { kind: "link", href: url(""), label: "Open the 3D ride", same: true }),
  };
  const reply = (text, actions = [], chips = [], extra = {}) => ({ text: fillText(text), actions: actions.filter(Boolean).slice(0, 4), chips: chips.filter(Boolean).slice(0, 4), confidence: "high", ...extra });

  /* ---- things mentioned by name ---- */
  const GENERIC = new Set(["system", "management", "secure", "platform", "website", "portfolio", "app", "application", "service", "services", "project", "projects", "the", "and", "for", "with", "open", "source", "tool", "tools", "web", "data", "online", "simple", "smart", "auto", "automated", "video", "ranking", "short", "form"]);
  const projectRe = PROJECTS.map(p => {
    const words = norm(p.title).split(" ").filter(w => w.length >= 4 && !GENERIC.has(w));
    const alts = [norm(p.title), norm(p.id).replace(/-/g, " "), ...words].filter((v, i, a) => v && a.indexOf(v) === i).map(esc);
    return { p, re: phrase(alts.join("|")) };
  });
  const ORG_GENERIC = new Set(["university", "labs", "lab", "global", "self", "employed", "self-employed", "school", "college", "company", "team", "inc", "ltd", "pvt", "the", "engineering", "for", "new", "york", "remote", "nepal", "kathmandu"]);
  const orgRe = EXPERIENCE.map(x => {
    const parts = [x.org, ...String(x.org).split(/[·|,/]/), x.place].map(norm).filter(Boolean);
    const words = parts.flatMap(t => t.split(" ")).filter(w => w.length >= 4 && !ORG_GENERIC.has(w) && !/^\d+$/.test(w));
    const alts = [...parts.filter(t => t.split(" ").length > 1 && t.length > 6 && !t.split(" ").every(w => ORG_GENERIC.has(w))), ...words].filter((v, i, a) => a.indexOf(v) === i).map(esc);
    return alts.length ? { x, re: phrase(alts.join("|")) } : null;
  }).filter(Boolean);
  const findProjects = n => projectRe.filter(e => e.re.test(n)).map(e => e.p);
  const findOrgs = n => orgRe.filter(e => e.re.test(n)).map(e => e.x);
  /** technologies named in the question; "spring security" doesn't also count as "spring" */
  const findTech = n => {
    const hits = [];
    for (const t of TECH) {
      const m = t.re.exec(n); if (!m) continue;
      const start = m.index + (/^[^a-z0-9+#]/.test(m[0]) ? 1 : 0);
      hits.push({ ...t, start, end: m.index + m[0].length });
    }
    return hits.filter(h => !hits.some(o => o !== h && o.start <= h.start && o.end >= h.end && o.end - o.start > h.end - h.start));
  };
  /** where a technology shows up in the portfolio */
  const evidence = t => {
    const hit = s => t.re.test(norm(s));
    return {
      skills: SKILLS.filter(s => hit(s.name) || hit(s.desc)),
      jobs: EXPERIENCE.filter(x => hit([x.role, x.desc, ...x.points, ...x.tags].join(" "))),
      projects: PROJECTS.filter(p => hit([p.title, p.desc, p.ai, ...p.features, ...p.stack].join(" "))),
      archive: ARCHIVE.filter(a => hit([a.name, a.desc, a.stack].join(" "))),
      ai: AI_WORK.some(a => hit(a.what)), bio: (P.bio || []).some(hit) || (P.interests || []).some(hit),
    };
  };

  /* ---- full-text search over everything (open-source MiniSearch) ---- */
  const term = t => { t = t.toLowerCase(); if (t.length < 2 || STOP.has(t) || nameWords.includes(t)) return null; return stem(t); };
  const docs = [];
  EXPERIENCE.forEach((x, i) => docs.push({ id: `x${i}`, kind: "exp", i, title: `${x.role} ${x.org}`, tags: [...x.tags, x.kind, x.type, x.place].join(" "), text: [x.desc, ...x.points].join(" ") }));
  PROJECTS.forEach((p, i) => docs.push({ id: `p${i}`, kind: "project", i, title: p.title, tags: [p.category, p.status, ...p.stack].join(" "), text: [p.desc, p.ai, ...p.features, p.note].join(" ") }));
  SKILLS.forEach((s, i) => docs.push({ id: `s${i}`, kind: "skill", i, title: s.name, tags: groupLabel(s.group), text: s.desc }));
  AI_WORK.forEach((a, i) => docs.push({ id: `a${i}`, kind: "aiwork", i, title: a.where, tags: "ai", text: a.what }));
  ARCHIVE.forEach((a, i) => docs.push({ id: `r${i}`, kind: "archive", i, title: a.name, tags: a.stack, text: a.desc }));
  (SITE.classic?.services || []).forEach((s, i) => docs.push({ id: `v${i}`, kind: "service", i, title: s.title, tags: (s.tags || []).join(" "), text: s.desc }));
  (P.bio || []).forEach((b, i) => docs.push({ id: `b${i}`, kind: "bio", i, title: "", tags: "", text: b }));
  (P.interests || []).forEach((b, i) => docs.push({ id: `i${i}`, kind: "interest", i, title: b, tags: "interest", text: "" }));
  answers.forEach((a, i) => docs.push({ id: `q${i}`, kind: "custom", i, title: a.q, tags: a.keys || "", text: a.a }));
  const index = new MiniSearch({ fields: ["title", "tags", "text"], storeFields: ["kind", "i"], processTerm: term,
    searchOptions: { boost: { title: 3, tags: 1.5 }, fuzzy: t => (t.length > 5 ? 0.2 : false), prefix: t => t.length > 3, combineWith: "OR" } });
  index.addAll(docs);
  const terms = s => norm(s).split(" ").map(term).filter(Boolean);

  /* ---- the admin's custom answers ---- */
  function custom(n) {
    if (!answers.length) return null;
    const words = new Set(terms(n));
    let best = null, bestScore = 0;
    for (const a of answers) {
      let s = 0;
      const qn = norm(a.q).replace(ownerRe || /$^/, "owner");
      if (qn && (n === qn || (qn.length > 8 && n.includes(qn)))) s += 10;
      const qt = terms(a.q);
      if (qt.length) { const hit = qt.filter(t => words.has(t)).length; s += (hit / qt.length) * 6 * Math.min(1, hit / 2); }
      for (const k of String(a.keys || "").split(",").map(norm).filter(Boolean)) if (phrase(esc(k)).test(n)) s += 4;
      if (s > bestScore) { bestScore = s; best = a; }
    }
    return bestScore >= 4 ? best : null;
  }
  function customReply(a) {
    const u = String(a.url || "").trim(), label = a.label || "Open";
    let act = /^message$/i.test(u) ? A.message() : /^(resume|cv)$/i.test(u) ? A.resume() : stops[u] ? A.go(u, a.label || undefined)
      : /^(https?:|mailto:|tel:|\/)/i.test(u) ? A.link(u, label) : null;
    if (act && a.label) act = { ...act, label: a.label };
    return reply(a.a, [act], [], { intent: "custom" });
  }

  /* =========================================================
     Answers
     ========================================================= */
  const localTime = () => { try { return new Intl.DateTimeFormat("en", { timeZone: P.timezone || undefined, hour: "numeric", minute: "2-digit", weekday: "long" }).format(new Date()); } catch { return ""; } };

  const T = {
    greet: () => reply(pick([`Hi there! What would you like to know about ${first}?`, `Hello! Ask me anything about ${first}'s work.`, `Namaste! What can I tell you about ${first}?`]), [], suggestions(), { intent: "greet", small: true }),
    thanks: () => reply(pick([`You're welcome! Anything else about ${first}?`, "Happy to help. Anything else you'd like to know?", "Any time! I'm here if you have more questions."]), [], [A.ask(`What has ${first} built?`)], { intent: "thanks", small: true }),
    bye: () => reply(`Thanks for stopping by! If you'd like to work with ${first}, you're one message away.`, [A.message()], [], { intent: "bye", small: true }),
    how: () => reply(`Doing great, thanks for asking! I'm here to tell you about ${first} — what would you like to know?`, [], suggestions().slice(0, 3), { intent: "how", small: true }),
    bot: () => reply(`I'm **${config.name || "Saathi"}**, a small open-source assistant on ${first}'s site. I answer from ${his} portfolio — experience, skills, projects and how to get in touch${config.ai ? ", with an open-source AI model for open-ended questions" : ""}. I'm not ${first}, but you can message ${him} from here.`,
      [A.message()], [A.ask(`Who is ${first}?`), A.ask("What can you do?")], { intent: "bot", small: true }),
    help: () => reply(`I can tell you about:\n${bullets([`who ${first} is and what ${he} ${they ? "do" : "does"}`, `${his} experience and education`, `${his} skills — try “does ${first} know ${sampleTech || "Docker"}?”`,
      `${his} projects${PROJECTS[0] ? ` — try “tell me about ${PROJECTS[0].title}”` : ""}`, `how to contact or hire ${him}`, site === "ride" ? "this 3D ride — or say “take me to the projects”" : "this site — or say “take me to the projects”"])}`,
      [], suggestions().slice(0, 4), { intent: "help", small: true }),

    about() {
      const lines = [`**${P.name}** — ${P.title}${P.location ? `, based in ${P.location}` : ""}.`];
      if (P.intro) lines.push(`In ${his} own words: “${P.intro}”`);
      if (current[0]) lines.push(`Right now ${first} is ${an(current[0].role)} ${current[0].role} at ${current[0].org}.`);
      if (P.availability) lines.push(sentence(P.availability));
      return reply(lines.join("\n"), [A.go("roots"), A.resume(), A.message()], [A.ask(`What has ${first} built?`), A.ask(`Where has ${first} worked?`), A.ask("What's the tech stack?")], { intent: "about" });
    },

    experience(offset = 0) {
      if (!work.length) return null;
      const page = work.slice(offset, offset + 5), rest = work.length - offset - page.length;
      const items = page.map(x => `**${x.role}** — ${x.org} (${x.period})${x.type ? ` · ${x.type}` : ""}`);
      return reply(`${offset ? "More of the journey:" : `Here's where ${first} has worked:`}\n${bullets(items)}${rest > 0 ? `\n…and ${rest} more — say “more”.` : ""}`, [A.go("crossing")],
        [current[0] && A.ask(`What does ${first} do at ${current[0].org}?`), study.length && A.ask(`What did ${first} study?`), rest > 0 && A.ask("more", "Show more")],
        { intent: "experience", topic: rest > 0 ? { list: "experience", next: offset + 5 } : null });
    },

    current() {
      if (!current.length) return T.experience();
      const [c, ...others] = current;
      let t = `Right now ${first} is **${c.role}** at **${c.org}**${c.type ? ` (${c.type})` : ""}${c.place ? ` — ${c.place}` : ""}.`;
      if (c.desc) t += `\n${sentence(c.desc)}`;
      if (c.points.length) t += `\n${bullets(c.points, 4)}`;
      if (others.length) t += `\nAlongside that: ${join(others.map(o => `${o.role} (${o.org}, ${o.period})`))}.`;
      return reply(t, [c.orgUrl && A.link(c.orgUrl, `Visit ${c.org}`), A.go("crossing")], [A.ask(`Where else has ${first} worked?`), A.ask("What's the tech stack?")], { intent: "current", topic: { org: EXPERIENCE.indexOf(c) } });
    },

    job(x) {
      let t = `**${x.role}** — ${x.org} (${x.period})${x.type ? `\n${x.type}` : ""}${x.place ? ` · ${x.place}` : ""}`;
      if (x.desc) t += `\n${sentence(x.desc)}`;
      if (x.points.length) t += `\n${bullets(x.points, 5)}`;
      if (x.tags.length) t += `\n**Tools:** ${x.tags.join(", ")}`;
      return reply(t, [x.orgUrl && A.link(x.orgUrl, `Visit ${x.org}`), A.go("crossing")], [A.ask(`Where else has ${first} worked?`)], { intent: "job", topic: { org: EXPERIENCE.indexOf(x) } });
    },

    education() {
      if (!study.length) return null;
      const items = study.map(x => `**${x.role}** — ${x.org} (${x.period})${x.desc ? `: ${firstSentence(x.desc)}` : ""}`);
      const stat = (P.stats || []).find(s => /division|gpa|grade|bca|degree|honou?rs/i.test(`${s.value} ${s.label}`));
      return reply(`${first}'s education & training:\n${bullets(items)}${stat ? `\n${His} profile adds: ${stat.value} · ${stat.label}.` : ""}`, [A.go("crossing"), A.resume()], [A.ask(`Where has ${first} worked?`)], { intent: "education" });
    },

    teaching() {
      const t = EXPERIENCE.filter(x => x.kind === "teaching" || /teach|mentor|instruct|tutor/i.test(x.role));
      const stat = (P.stats || []).find(s => /student|mentor|taught/i.test(s.label));
      if (!t.length && !stat) return null;
      let s = t.length ? `${first} teaches, too:\n${bullets(t.map(x => `**${x.role}** — ${x.org} (${x.period})${x.desc ? `: ${firstSentence(x.desc)}` : ""}`))}` : "";
      if (stat) s += `${s ? "\n" : ""}${His} profile highlights **${plainNum(stat.value)}** ${stat.label.toLowerCase()}.`;
      return reply(s, [A.go("roots")], [A.ask("What's the tech stack?")], { intent: "teaching" });
    },

    years() {
      const y = (P.stats || []).find(s => /year/i.test(s.label));
      const earliest = [...work].reverse().find(x => /\d{4}/.test(x.period));
      let t = y ? `${His} profile says **${plainNum(y.value)}** ${y.label.toLowerCase()}.` : "";
      if (earliest) t += `${t ? " " : ""}${His} earliest listed role: ${earliest.role} at ${earliest.org} (${earliest.period}).`;
      if (current[0]) t += `\nToday: ${current[0].role} at ${current[0].org}.`;
      return t ? reply(t, [A.go("crossing")], [A.ask(`Where has ${first} worked?`)], { intent: "years" }) : null;
    },

    skills() {
      const groups = SKILL_GROUPS.map(g => ({ g, s: SKILLS.filter(s => s.group === g.key) })).filter(x => x.s.length);
      if (!groups.length) return null;
      return reply(`${first}'s toolkit:\n${bullets(groups.map(({ g, s }) => `**${g.label}:** ${s.slice(0, 8).map(x => x.name).join(", ")}`))}`, [A.go("workshop")],
        [sampleTech && A.ask(`Does ${first} know ${sampleTech}?`), A.ask(`How does ${first} use AI?`), A.ask(`What has ${first} built?`)], { intent: "skills" });
    },

    tech(found) {
      const lines = [], yes = [], no = [], maybe = [];
      for (const t of found.slice(0, 3)) {
        const e = evidence(t), sk = e.skills[0];
        const where = [];
        const jobs = e.jobs.filter(x => !["education", "training"].includes(x.kind)), courses = e.jobs.filter(x => ["education", "training"].includes(x.kind));
        if (jobs.length) where.push(`used at ${join([...new Set(jobs.map(x => x.org === "Self-employed" ? "freelance work" : x.org))].slice(0, 3))}`);
        if (courses.length) where.push(`studied at ${join([...new Set(courses.map(x => x.org))].slice(0, 2))}`);
        if (e.projects.length) where.push(`in ${join(e.projects.slice(0, 3).map(p => `**${p.title}**`))}`);
        if (e.archive.length) where.push(`in ${join(e.archive.slice(0, 2).map(a => a.name))}`);
        if (sk || where.length || e.ai || e.bio) {
          yes.push(t.name);
          const desc = sk?.desc ? ` (${sk.desc.replace(/\.$/, "")})` : "";
          let l = !sk ? `Yes — **${t.name}** shows up in ${his} work.` : norm(sk.name) === norm(t.name) || t.re.test(norm(sk.name)) ? `Yes — **${t.name}** is one of ${his} ${groupLabel(sk.group)} skills${desc}.` : `Yes — ${his} ${groupLabel(sk.group)} skills include **${sk.name}**${desc}.`;
          if (where.length) l += ` ${cap(join(where))}.`;
          lines.push(l);
        } else {
          const rel = (RELATED[t.name] || []).map(r => SKILLS.find(s => norm(s.name) === norm(r))).filter(Boolean)[0];
          if (rel) { maybe.push(t.name); lines.push(`I don't see **${t.name}** listed, but ${first} works with **${rel.name}**${rel.desc ? ` (${rel.desc.replace(/\.$/, "")})` : ""}.`); }
          else no.push(t.name);
        }
      }
      if (no.length) {
        const core = SKILLS.slice(0, 6).map(s => s.name);
        lines.push(`I don't see **${join(no)}** in ${first}'s portfolio.${core.length ? ` ${His} core stack is ${join(core)}.` : ""} If it matters for your project, ask ${him} directly.`);
      }
      return reply(lines.join("\n"), [(yes.length || maybe.length) && A.go("workshop"), (no.length || maybe.length) && A.message()], [A.ask("What's the tech stack?")], { intent: "tech", confidence: yes.length && !no.length && !maybe.length ? "high" : "medium" });
    },

    projects(offset = 0) {
      if (!PROJECTS.length) return null;
      const page = PROJECTS.slice(offset, offset + 6), rest = PROJECTS.length - offset - page.length;
      const items = page.map(p => `**${p.title}** — ${p.category || firstSentence(p.desc)}${p.status ? ` · ${p.status}` : ""}`);
      const gh = byLabel("github");
      return reply(`${offset ? "More projects:" : `${first} has built:`}\n${bullets(items)}${rest > 0 ? `\n…and ${rest} more — say “more”.` : "\nAsk me about any of them."}`,
        [A.go("ascent"), gh && A.link(gh.url, "GitHub")], [...page.slice(0, 3).map(p => A.ask(`Tell me about ${p.title}`)), rest > 0 && A.ask("more", "Show more")],
        { intent: "projects", topic: rest > 0 ? { list: "projects", next: offset + 6 } : null });
    },

    project(p, aspect = "") {
      const lines = [];
      if (aspect === "stack") lines.push(p.stack.length ? `**${p.title}** is built with ${join(p.stack)}.` : `I don't have the stack for **${p.title}** — ask ${first}.`);
      else if (aspect === "demo") lines.push(p.demo ? `You can try **${p.title}** here: ${p.demo}` : `There's no public demo of **${p.title}** listed${p.note ? ` (${p.note.replace(/\.$/, "")})` : ""}.`);
      else if (aspect === "code") lines.push(p.github ? `The code for **${p.title}** is at ${p.github}` : `The source for **${p.title}** isn't linked${p.note ? ` — ${p.note.replace(/\.$/, "")}` : ""}.`);
      else if (aspect === "ai") lines.push(p.ai ? `How **${p.title}** uses AI: ${p.ai}` : `**${p.title}** doesn't list any AI features.`);
      else if (aspect === "features") lines.push(p.features.length ? `**${p.title}** — key features:\n${bullets(p.features, 6)}` : sentence(p.desc));
      else {
        lines.push(`**${p.title}**${p.category ? ` — ${p.category}` : ""}${p.status ? ` · ${p.status}` : ""}`);
        if (p.desc) lines.push(sentence(p.desc));
        if (p.ai) lines.push(`**AI:** ${p.ai}`);
        if (p.features.length) lines.push(bullets(p.features, 4));
        if (p.stack.length) lines.push(`**Built with:** ${p.stack.join(", ")}`);
        if (p.note) lines.push(`_${p.note}_`);
      }
      const others = PROJECTS.filter(o => o !== p).slice(0, 2);
      return reply(lines.join("\n"), [A.link(p.demo, "Live demo"), A.link(p.github, "Source code"), A.go("ascent", site === "ride" ? `See it at ${stops.ascent?.name || "the projects"}` : "See all projects")],
        [aspect !== "stack" && p.stack.length && A.ask(`What's ${p.title} built with?`), ...others.map(o => A.ask(`Tell me about ${o.title}`))], { intent: "project", topic: { project: PROJECTS.indexOf(p) } });
    },

    ai() {
      const aiProjects = PROJECTS.filter(p => p.ai);
      const aiSkills = SKILLS.filter(s => /\b(ai|ml)\b|machine|vision|llm/i.test(`${s.group} ${groupLabel(s.group)}`));
      if (!AI_WORK.length && !aiProjects.length && !aiSkills.length) return null;
      const items = [...AI_WORK.map(a => `**${a.where}** — ${a.what}`), ...aiProjects.filter(p => !AI_WORK.some(a => norm(a.where).includes(norm(p.title)))).map(p => `**${p.title}** — ${p.ai}`)];
      let t = `Where ${first} uses AI:\n${bullets(items, 6)}`;
      if (aiSkills.length) t += `\n**AI skills:** ${aiSkills.slice(0, 8).map(s => s.name).join(", ")}`;
      return reply(t, [A.go("workshop")], aiProjects.slice(0, 2).map(p => A.ask(`Tell me about ${p.title}`)), { intent: "ai" });
    },

    contact() {
      const items = [];
      if (P.email) items.push(`**Email:** ${P.email}`);
      for (const s of socials) if (!/^mailto:/i.test(s.url) && s.label.toLowerCase() !== "email") items.push(`**${s.label}:** ${/^tel:/i.test(s.url) ? s.handle || s.url.slice(4) : s.url}`);
      let t = `The best ways to reach ${first}:\n${bullets(items, 6)}`;
      if (canMessage) t += `\nOr leave a message right here — it goes straight to ${his} inbox, and if you add your email the reply comes to you.`;
      const li = byLabel("linkedin"), gh = byLabel("github");
      return reply(t, [A.message(), canMessage && P.email && A.link(`mailto:${P.email}`, "Email"), li && A.link(li.url, "LinkedIn"), gh && A.link(gh.url, "GitHub")], [A.ask(`Is ${first} available for work?`)], { intent: "contact" });
    },

    hire(yn = true) {
      const status = sentence(P.availability || "");
      const lines = [P.available === false ? `${first}'s current status: ${status || "not taking new work right now."}` : status ? (yn ? `Yes — ${status}` : `${first}'s status: ${status}`) : `${first} is open to opportunities.`];
      if (current[0]) lines.push(`${first} currently works as ${an(current[0].role)} ${current[0].role} at ${current[0].org}${current[0].type ? ` (${current[0].type})` : ""}${P.location ? `, based in ${P.location}` : ""}.`);
      else if (P.location) lines.push(`${first} is based in ${P.location}.`);
      lines.push(`The fastest way to talk about a role or project is a message${P.email ? ` or an email to ${P.email}` : ""}.`);
      return reply(lines.join("\n"), [A.message(), A.resume()], [A.ask("What's the tech stack?"), A.ask(`What has ${first} built?`)], { intent: "hire" });
    },

    rates: () => reply(`I don't have pricing or salary details. The best way is to ask ${first} directly — send a short note about the role or project.`, [A.message()], [], { intent: "rates" }),
    speak: () => reply(`I don't know which languages ${first} speaks — it isn't in ${his} portfolio. Ask ${him} directly!`, [A.message()], [], { intent: "speak", confidence: "low" }),

    resume: () => (P.resume
      ? reply(`Here's ${first}'s résumé (PDF).`, [A.resume(), A.message()], [A.ask(`Where has ${first} worked?`)], { intent: "resume" })
      : reply(`${first}'s résumé isn't posted here, but you can ask ${him} for it.`, [A.message()], [], { intent: "resume" })),

    location() {
      if (!P.location) return null;
      let t = `${first} is based in **${P.location}**.`;
      const time = localTime();
      if (time && P.timezone) t += ` It's ${time} there right now (${P.timezone.replace(/_/g, " ")}).`;
      const remote = work.find(x => present(x) && /remote/i.test(`${x.type} ${x.place}`));
      if (remote) t += `\n${His} current role: ${remote.type || "remote"}.`;
      return reply(t, [A.message()], [A.ask(`Is ${first} available for work?`)], { intent: "location" });
    },

    interests: () => ((P.interests || []).length ? reply(`What ${first} is into:\n${bullets(P.interests, 8)}`, [A.go("roots")], [A.ask(`What has ${first} built?`)], { intent: "interests" }) : null),

    services() {
      const s = SITE.classic?.services || [];
      if (!s.length) return T.skills();
      return reply(`What ${first} can help with:\n${bullets(s.map(x => `**${x.title}** — ${firstSentence(x.desc)}`), 6)}`, [A.message(), A.go("workshop")], [A.ask(`What has ${first} built?`)], { intent: "services" });
    },

    site() {
      if (site === "ride") {
        return reply(`You're on a 3D motorcycle ride through Nepal — every stop is a chapter of ${first}'s portfolio: ${DESTINATIONS.map(d => `${d.name} (${d.section})`).join(" → ")}.\n` +
          "**How to ride:** the guided ride moves on its own; **N** or “Next stop” jumps ahead, **M** opens the map, **C** changes the camera and you can drag to look around. Switch to **Free ride** to steer with **W A S D** or the arrow keys (on phones: Gas, Brake and the arrows).\n" +
          "It's built with Three.js and GSAP, with a small PHP + MySQL admin behind it; a lighter classic version is one click away.", [A.other(), A.install()], [A.ask("Take me to the projects"), A.ask(`Who is ${first}?`)], { intent: "site" });
      }
      return reply(`This is the classic version of ${first}'s portfolio — vanilla JavaScript with GSAP, Lenis and Three.js, and a small PHP + MySQL admin. There's also an immersive version: a 3D motorcycle ride through Nepal where every stop is a chapter of ${his} story.\nBoth open offline once visited, and you can install the site as an app.`, [A.other(), A.install()], [A.ask(`Who is ${first}?`)], { intent: "site" });
    },

    install: () => reply(`You can install this site as an app — it opens in its own window and works offline once visited. Tap the button below; on iPhone it's Share → **Add to Home Screen**.`, [A.install()], [], { intent: "install" }),

    go(dest) {
      const d = stops[dest];
      return d ? reply(site === "ride" ? `On my way — riding to **${d.name}** (${d.section}).` : `Taking you to **${d.section}**.`, [], [], { intent: "go", auto: { kind: "go", dest } }) : null;
    },

    unknown(n) {
      if (terms(n).length) {
        const top = index.search(n)[0];
        if (top && top.score >= 6 && top.terms.some(t => t.length > 2)) {
          const r = fromDoc(top);
          if (r) return { ...r, confidence: "medium", intent: `search:${r.intent}` };
        }
      }
      return reply(fillText(config.fallback) || `I don't know that one — it isn't in ${first}'s portfolio.`, [A.message()], suggestions().slice(0, 3), { intent: "unknown", confidence: "low" });
    },
  };

  function fromDoc({ kind, i }) {
    if (kind === "exp") return T.job(EXPERIENCE[i]);
    if (kind === "project") return T.project(PROJECTS[i]);
    if (kind === "skill") return T.tech([{ name: SKILLS[i].name, re: phrase(esc(norm(SKILLS[i].name))) }]);
    if (kind === "aiwork") return T.ai();
    if (kind === "archive") { const a = ARCHIVE[i]; return reply(`**${a.name}**${a.stack ? ` (${a.stack})` : ""}${a.desc ? ` — ${a.desc}` : ""}`, [A.link(a.url, "Open"), A.go("ascent")], [A.ask(`What else has ${first} built?`)], { intent: "archive" }); }
    if (kind === "service") return T.services();
    if (kind === "bio") return reply(`In ${his} own words: “${P.bio[i]}”`, [A.go("roots")], [A.ask(`What has ${first} built?`)], { intent: "bio" });
    if (kind === "interest") return T.interests();
    if (kind === "custom") return customReply(answers[i]);
    return null;
  }

  /* =========================================================
     Routing a question
     ========================================================= */
  const withHi = (r, greeted) => (greeted && r ? { ...r, text: `Hi! ${r.text}` } : r);

  function answer(question, ctx = {}) {
    let n = norm(question);
    if (ownerRe) n = n.replace(ownerRe, "owner");
    if (!n) return reply(`Ask me anything about ${first} — ${his} work, skills or how to get in touch.`, [], suggestions(), { intent: "empty", small: true });
    const words = n.split(" ").length;

    // follow-ups: "more", "yes"
    if (RE.more.test(n) || (RE.yes.test(n) && ctx.topic?.list)) {
      const t = ctx.topic || {};
      if (t.list === "projects") return T.projects(t.next);
      if (t.list === "experience") return T.experience(t.next);
      if (Number.isInteger(t.project) && PROJECTS[t.project]) return T.project(PROJECTS[t.project], "features");
      if (Number.isInteger(t.org) && EXPERIENCE[t.org]) return T.job(EXPERIENCE[t.org]);
      if (t.last) return reply(`That's everything I have on that. Ask me anything else about ${first}!`, [], suggestions().slice(0, 3), { intent: "more", small: true });
      return T.help();
    }

    // small talk — only when that's all there is
    if (RE.thanks.test(n) && words <= 5) return T.thanks();
    if (RE.bye.test(n) && words <= 4) return T.bye();
    let greeted = false;
    if (RE.greet.test(n)) {
      const rest = n.replace(RE.greet, "").replace(/^\s*(there|again|bot|friend|buddy)\b/, "").trim();
      if (rest.split(" ").filter(w => w.length > 1).length < 2 && !RE.how.test(rest)) return T.greet();
      n = rest; greeted = true;
    }
    if (RE.how.test(n) && words <= 6) return T.how();

    // the admin's own answers win
    const own = custom(n);
    if (own) return withHi(customReply(own), greeted);
    if (RE.bot.test(n)) return T.bot();
    if (RE.help.test(n)) return T.help();

    // navigation: "take me to the projects", "open the classic site"
    if (RE.go.test(n)) {
      if (/\b(classic|2d|simple|lighter|light)\b/.test(n) && site === "ride") return reply("Opening the classic site…", [], [], { intent: "go", auto: { kind: "link", href: url("classic/"), same: true } });
      if (/\b(3d|ride|motorcycle|world)\b/.test(n) && site === "classic") return reply("Opening the 3D ride…", [], [], { intent: "go", auto: { kind: "link", href: url(""), same: true } });
      const hit = STOP_WORDS.find(([, re]) => re.test(n)) || DESTINATIONS.map(d => [d.id, phrase(esc(norm(d.name).replace(/^the /, "")))]).find(([, re]) => re.test(n));
      if (hit) return T.go(hit[0]);
    }

    const has = Object.fromEntries(Object.entries(RE).map(([k, re]) => [k, re.test(n)]));

    // a project by name
    const projects = findProjects(n);
    const aspectOf = (q, p) => /\b(stack|built with|made with|tech|technolog\w*|languages?|frameworks?)\b/.test(q) ? "stack" : /\b(demo|live|try|url|website|link)\b/.test(q) ? "demo"
      : /\b(code|source|github|repo\w*)\b/.test(q) ? "code" : /\b(features?|what does it do|how does it work)\b/.test(q) ? "features" : /\b(ai|llm|model|whisper|ollama)\b/.test(q) && p.ai ? "ai" : "";
    if (projects.length && !has.contact) {
      const rest = projectRe.reduce((q, e) => q.replace(e.re, " "), n);
      return withHi(T.project(projects[0], aspectOf(rest, projects[0])), greeted);
    }
    // a company or school by name
    const orgs = findOrgs(n);
    if (orgs.length && !has.contact && !has.hire) return withHi(T.job(orgs[0]), greeted);

    // "what's its stack?" right after a project
    const lastProject = Number.isInteger(ctx.topic?.project) ? PROJECTS[ctx.topic.project] : null;
    if (lastProject && !new RegExp(`\\b(${P3}|his|her|their|him|them)\\b`).test(n)) {
      if (/\bwho (built|made|created|designed|developed|wrote)\b/.test(n)) return reply(`${first} did — **${lastProject.title}** is one of ${his} projects${lastProject.status ? ` (${lastProject.status})` : ""}.`, [A.link(lastProject.demo, "Live demo"), A.link(lastProject.github, "Source code")], [A.ask(`What's ${lastProject.title} built with?`)], { intent: "project", topic: { project: PROJECTS.indexOf(lastProject) } });
      const aspect = aspectOf(n, lastProject) || (/\b(built|made) (with|using|in)\b/.test(n) ? "stack" : "");
      if (/\b(it|its|this|that|the project|the app)\b/.test(n) || (aspect && words <= 4)) return T.project(lastProject, aspect || "features");
    }

    // technologies: "does he know Kafka?", "React?"
    const tech = findTech(n);
    if (tech.length && !has.install && !has.contact && !(has.site && /\b(this|the) (site|website|page|world)\b/.test(n))) {
      const skillish = new RegExp(`\\b(know|knows|use|used|uses|using|experience|experienced|work(ed|s)? with|familiar|proficient|skilled|good at|expert|tried|can ${P3}|does ${P3}|has ${P3}|did ${P3}|any)\\b`).test(n);
      const aboutAI = has.ai && /\b(how|where)\b/.test(n) && tech.every(t => /llm|machine|deep|vision|nlp/i.test(t.name));
      if ((skillish || words <= 4) && !aboutAI) return withHi(T.tech(tech), greeted);
    }

    // general topics, most specific first
    if (has.speak && /\blanguages?\b/.test(n)) return T.speak();
    if (has.location && /\bwhere\b|\bfrom\b|\bbased\b|\blive/.test(n) && !/\b(reach|contact|email|find (him|her|them) online)\b/.test(n)) return withHi(T.location() || T.unknown(n), greeted);
    if (has.services && has.hire) has.hire = false;
    if (has.site && has.projects && !/\b(this|the) (site|website|page)\b/.test(n)) has.site = false;
    if (has.install && has.projects && !/\b(install|home ?screen|offline|pwa)\b/.test(n)) has.install = false;
    if (has.education && has.teaching && !/\b(study|studied|degree|university|college|bachelor|bca|graduat\w*)\b/.test(n)) has.education = false;
    if (has.about && (has.experience || has.skills || has.projects) && !/\bwho\b/.test(n)) has.about = false;
    const order = [["rates", T.rates], ["resume", T.resume], ["install", T.install], ["site", T.site], ["years", T.years], ["current", T.current],
      ["education", T.education], ["teaching", T.teaching], ["contact", T.contact], ["hire", () => T.hire(/^(is|are|does|do|can|could|would|will|has|have|available)\b/.test(n))], ["location", T.location], ["ai", T.ai],
      ["services", T.services], ["projects", () => T.projects()], ["skills", T.skills], ["experience", () => T.experience()], ["interests", T.interests], ["about", T.about]];
    const found = order.filter(([k]) => has[k]).map(([, f]) => f()).filter(Boolean);
    if (found.length) {
      let r = found[0];
      // two clear topics in one question ("skills and projects?") → both
      if (found.length > 1 && /\b(and|plus|also|as well)\b/.test(n) && !found[1].small && found[1].intent !== r.intent)
        r = { ...r, text: `${r.text}\n\n${found[1].text}`, actions: [...r.actions, ...found[1].actions].filter((a, i, all) => all.findIndex(b => b.label === a.label) === i).slice(0, 4), topic: found[1].topic || r.topic };
      return withHi(r, greeted);
    }
    // just the name → who is it
    if (/\bowner\b/.test(n) && words <= 4) return withHi(T.about(), greeted);
    return withHi(T.unknown(n), greeted);
  }

  /** true when an AI model would answer much better than the built-in answer */
  function wantsAI(question, r) {
    if (!r || ["greet", "thanks", "bye", "how", "go", "install", "empty", "help", "custom", "bot"].includes(r.intent)) return false;
    const n = norm(question);
    return r.confidence !== "high" || OPEN.test(n) || n.split(" ").length > 14;
  }

  return { answer, wantsAI, fill: fillText, first, him, his };
}
