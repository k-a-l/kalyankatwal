/* =========================================================
   CONFIG — the single place to edit personal content and the
   journey. Leave a URL empty ("") to hide that link. Do not
   add numbers or links that are not real.
   ========================================================= */

export const PROFILE = {
  name: "Kalyan Katwal",
  firstName: "Kalyan",
  title: "Software Engineer / Creative Technologist",
  tagline: "Building beyond the horizon.",
  email: "kalyankatwal2@gmail.com",
  phone: "+977 9817785867",
  location: "Kathmandu, Nepal",
  timezone: "Asia/Kathmandu",
  availability: "Available for opportunities",
  portrait: "assets/images/portrait.webp",
  resume: "assets/resume/Kalyan-Katwal-Resume.pdf", // empty = "request by email"
  intro:
    "I'm Kalyan — a software engineer from Nepal who builds scalable backend systems, applied-AI tools and immersive digital experiences.",
  bio: [
    "I design and build the parts of software people rarely see but always feel — the APIs, data models and pipelines that keep products fast, correct and calm under load.",
    "My day-to-day is backend-heavy: Java and Spring Boot services, PostgreSQL schemas, scheduled data jobs and cloud deployments on AWS. I also work across the stack, shipping the interfaces that sit on top of those systems.",
    "Alongside industry work I've spent years teaching — Core Java, data structures and algorithms, and Spring Boot — to more than a hundred students. Teaching made me a clearer engineer.",
    "I also build with Python and open-source AI — Whisper speech-to-text, local LLMs through Ollama, text-to-speech and AI-assisted document analysis — and I'm studying machine learning and computer vision at WorldQuant University.",
    "Lately I'm exploring where engineering meets craft: real-time 3D, motion and AI tooling. This world is part of that practice.",
  ],
  interests: ["Scalable software architecture", "Backend engineering", "Applied AI & MLOps", "Computer vision", "Cloud infrastructure", "Creative development & interactive 3D"],
  stats: [
    { value: "02+", label: "Years in software development" },
    { value: "100+", label: "Students mentored" },
    { value: "BCA", label: "First Division · TU" },
  ],
  socials: [
    { label: "Email", handle: "kalyankatwal2@gmail.com", url: "mailto:kalyankatwal2@gmail.com" },
    { label: "GitHub", handle: "@k-a-l", url: "https://github.com/k-a-l" },
    { label: "LinkedIn", handle: "Kalyan Katwal", url: "https://www.linkedin.com/in/kalyan-katwal-a6272526a/" },
    { label: "Instagram", handle: "", url: "" }, // add your profile URL to show it
    { label: "Phone", handle: "+977 9817785867", url: "tel:+9779817785867" },
  ],
};

export const EXPERIENCE = [
  { period: "Jul 2025 — Present", type: "Full-time · Remote with a US team", role: "Software Engineer (Backend / Full Stack)", org: "Pagoda Labs", place: "Engineering team for kwant.ai, New York",
    desc: "Building features for kwant.ai's construction workforce and safety platform, used by US construction clients — services, data and infrastructure in a distributed agile team.",
    points: ["Spring Boot microservices and secure REST APIs (Spring Security, JWT) on PostgreSQL, Redis and Docker", "Complex SQL for operational reporting and large-scale workforce data — using AI tools to analyse heavy datasets and improve queries", "IoT sensor ingestion (LoRaWAN), access-control integrations and reporting dashboards", "Production debugging with AWS CloudWatch; led night shifts from Nepal to support US customers", "AWS — EC2, S3, RDS, ECS, Lambda"],
    tags: ["Java", "Spring Boot", "PostgreSQL", "AWS", "AI tools"] },
  { period: "2025", type: "Full-time", role: "Associate Java Developer", org: "Seinxera", place: "Balaju, Kathmandu",
    desc: "Full-stack work across backend APIs and web front-ends.",
    points: ["Built a REST API with FastAPI and PostgreSQL", "Delivered a full-stack web application with Angular and Docker", "Implemented GitHub data visualisation for classrooms"],
    tags: ["Python", "PostgreSQL", "Angular", "Docker"] },
  { period: "Nov 2023 — Present", type: "Freelance · Remote", role: "Java Backend Developer", org: "Self-employed", place: "Nepal",
    desc: "Backend systems for multiple clients, from requirements through deployment.",
    points: ["Authentication, authorization and role-based access control", "Relational schemas with Hibernate/JPA", "AI-assisted document analysis added to client applications", "Event-driven messaging with Kafka; containerised services with Docker"],
    tags: ["Spring Boot", "Kafka", "JWT", "AI"] },
  { period: "Jul 2022 — Apr 2025", type: "Teaching & mentoring", role: "Instructor & Education Mentor", org: "Sathya Sai Shiksha Sadan · Digischool Global", place: "Kathmandu",
    desc: "Taught programming courses (NCC-affiliated) and mentored students from their first program to working projects.",
    points: ["Core Java, Python, backend development and software engineering fundamentals", "Designed practical assignments, assessed performance and guided projects", "Mentored 100+ students"],
    tags: ["Core Java", "Python", "Mentoring"] },
  { period: "2021 — 2025", type: "Education", role: "Bachelor of Computer Application", org: "Tribhuvan University", place: "First Division · Kathmandu",
    desc: "Four-year degree — data structures & algorithms, distributed systems, cloud computing, databases, information security and software engineering.", points: [], tags: ["BCA", "First Division"] },
  { period: "2025 — Present", type: "Training", role: "Machine Learning & Computer Vision", org: "WorldQuant University", place: "Online",
    desc: "Machine Learning Foundations, and the Computer Vision Lab — building towards NLP, deep learning and MLOps.", points: [], tags: ["Machine learning", "Computer vision"] },
];

/** Skill groups (order, display label and colour). */
export const SKILL_GROUPS = [
  { key: "Backend", label: "Backend", color: "#3d7bff" },
  { key: "AI", label: "Python & AI", color: "#f4c45f" },
  { key: "Infrastructure", label: "Infrastructure", color: "#7b5cff" },
  { key: "Frontend", label: "Frontend", color: "#c9ced6" },
  { key: "Creative", label: "Creative", color: "#8fb3ff" },
];

export const SKILLS = [
  { name: "Java", group: "Backend", desc: "My primary language — services, tooling and teaching material." },
  { name: "Spring Boot", group: "Backend", desc: "Production microservices, Spring Security, JWT, scheduled jobs and data access." },
  { name: "REST APIs", group: "Backend", desc: "Resource design, validation, versioning and clear contracts." },
  { name: "PostgreSQL", group: "Backend", desc: "Schema design, advanced reporting SQL, query optimisation, data validation and recovery." },
  { name: "Kafka", group: "Backend", desc: "Asynchronous, event-driven communication between services." },
  { name: "Redis", group: "Backend", desc: "Caching and fast lookups in front of slower systems." },
  { name: "Python", group: "AI", desc: "Automation, data work and AI tooling — the language behind Clipper." },
  { name: "Whisper", group: "AI", desc: "Speech-to-text with word-level timestamps for captions." },
  { name: "Local LLMs", group: "AI", desc: "Ollama-hosted models for hooks, titles and summaries — with fact checks." },
  { name: "AI document analysis", group: "AI", desc: "Used in client apps and record systems to speed up document handling." },
  { name: "Computer vision", group: "AI", desc: "Studying at WorldQuant University — Computer Vision Lab." },
  { name: "AWS", group: "Infrastructure", desc: "EC2, S3, RDS, ECS, Lambda, IAM and CloudWatch." },
  { name: "Docker", group: "Infrastructure", desc: "Containerised services for consistent environments." },
  { name: "CI/CD", group: "Infrastructure", desc: "Automated build, test and deploy pipelines — like this site's." },
  { name: "JavaScript", group: "Frontend", desc: "Interactive interfaces — plus React and Angular." },
  { name: "Flutter", group: "Frontend", desc: "Cross-platform mobile apps — used for FixVo." },
  { name: "Three.js", group: "Creative", desc: "Real-time 3D in the browser — like this world." },
];

export const PROJECTS = [
  { id: "clipper", title: "Clipper", category: "Open-source AI / Video automation", status: "Open source · MIT", image: "assets/projects/clipper.svg",
    desc: "An open-source tool that records live streams and videos, detects highlight moments from chat and audio spikes, and cuts vertical clips with word-level captions, auto-picked thumbnails and AI-written hooks.",
    ai: "Whisper for word-level captions, local LLMs (Ollama) for hooks and titles with checks that reject made-up facts, and Kokoro text-to-speech for spoken intros.",
    features: ["Highlight detection from chat and audio spikes", "Whisper word-level captions and auto-picked thumbnails", "Local LLM hooks & titles with fact checks; Kokoro TTS intros", "Encrypted account logins and scheduled posting to YouTube and Facebook", "One-command installers for macOS, Windows and Linux; CI/CD pipeline"],
    stack: ["Python", "Whisper", "Ollama", "FFmpeg", "CI/CD"], demo: "https://k-a-l.github.io/Clipper/", github: "", note: "" },
  { id: "fixvo", title: "FixVo", category: "Product engineering / Marketplace", status: "In development", image: "assets/projects/fixvo.svg",
    desc: "A repair marketplace connecting customers with electronics repair service providers in Nepal — designed around clear, multi-role flows for customers, shops and admins.",
    features: ["Multi-role architecture — customer, shop and admin", "Shop verification and invite flows", "Dual login via phone or email", "Soft deletes for safe, auditable data", "Local payment and SMS integrations in the blueprint"],
    stack: ["Java", "Spring Boot", "PostgreSQL", "Flutter", "Firebase", "REST APIs"], demo: "", github: "", note: "Product in development — repository is private." },
  { id: "enterprise", title: "kwant.ai", category: "Backend engineering / Enterprise", status: "Professional · Pagoda Labs", image: "assets/projects/enterprise.svg",
    desc: "Construction workforce and safety platform used by US clients. My work at Pagoda Labs is mostly backend: device data, access control, scheduled jobs and the large-scale SQL behind reporting.",
    ai: "AI tools to analyse heavy workforce datasets and improve complex reporting queries and their results.",
    features: ["IoT sensor ingestion for LoRaWAN devices", "Access-control credential sync and auditing", "Scheduled worker data jobs, data validation and recovery", "Complex SQL for operational reporting dashboards", "Spring Boot services on AWS (RDS, ECS, Lambda)"],
    stack: ["Java", "Spring Boot", "PostgreSQL", "Redis", "AWS"], demo: "", github: "", note: "Proprietary software — illustration only, no client data shown." },
  { id: "ecommerce", title: "E-Commerce", category: "Microservices / Backend", status: "Open source", image: "assets/projects/ecommerce.svg",
    desc: "Modular product, inventory, payment and order services communicating asynchronously through Kafka, secured with JWT and containerised with Docker.",
    ai: "AI used for document analysis and other application features.",
    features: ["Product, inventory, payment and order services", "Kafka for asynchronous communication", "JWT authentication via a gateway", "Every service containerised with Docker"],
    stack: ["Java", "Spring Cloud", "Kafka", "MySQL", "Docker"], demo: "", github: "https://github.com/k-a-l/micro-eom", note: "" },
  { id: "dvrs", title: "SajiloDarta", category: "Digital Vital Registration System", status: "Open source", image: "assets/projects/dvrs.svg",
    desc: "Digitises birth, death, marriage, divorce and migration records — linking local-level data entry to central tracking and reporting, with signed certificates.",
    ai: "AI-assisted document analysis to speed up record handling.",
    features: ["Local-level entry to central tracking and reporting", "Certificate issuance signed with RSA + SHA-256", "Better data accuracy and access for authorised users", "Containerised with Docker and deployed on AWS"],
    stack: ["Spring Boot", "Angular", "PostgreSQL", "Python", "Docker", "AWS"], demo: "", github: "https://github.com/k-a-l/Digital-Vital-Registration-System-", note: "" },
  { id: "vyro", title: "Vyro", category: "Creative technology / Automation", status: "Experiment", image: "assets/projects/vyro.svg",
    desc: "An experimental automated video-creation concept exploring visual transitions, animation and generated content — treating video as something you can compose with code.",
    features: ["Scene composition driven by data", "Programmatic transitions and motion", "Generated captions and assets", "Repeatable render pipeline"],
    stack: ["Automation", "Motion", "Content generation", "Rendering"], demo: "", github: "", note: "Experimental concept — tags describe focus areas." },
  { id: "topzy", title: "Topzy", category: "Content automation", status: "Concept", image: "assets/projects/topzy.svg",
    desc: "An automated short-form content concept that turns ranked lists into vertical videos — fetch, rank, script, render.",
    features: ["Ranking-video format (Top N)", "Template-driven vertical layouts", "Automated scripting and captions", "Batch rendering for short-form platforms"],
    stack: ["Automation", "Short-form video", "Templates", "Pipelines"], demo: "", github: "", note: "Concept in exploration." },
];

/** Where AI shows up in my work (shown on The Ascent). */
export const AI_WORK = [
  { where: "Clipper", what: "Whisper captions, local LLM hooks (Ollama) with fact checks, Kokoro text-to-speech" },
  { where: "kwant.ai (Pagoda Labs)", what: "AI tools to analyse heavy workforce datasets and improve reporting SQL" },
  { where: "Freelance client apps", what: "AI-assisted document analysis" },
  { where: "SajiloDarta & E-Commerce", what: "AI-assisted document analysis for record handling" },
  { where: "Learning", what: "Machine Learning Foundations & Computer Vision Lab — WorldQuant University" },
];

export const ARCHIVE = [
  { name: "Secure Banking System", desc: "Spring Cloud microservices with JWT.", url: "https://github.com/k-a-l/multi-service-banking-system" },
  { name: "Patient Management", desc: "Microservices with Kafka alerts.", url: "https://github.com/k-a-l/Patient-Management-Microservices-" },
  { name: "Reactive Programming", desc: "Non-blocking services with WebFlux.", url: "https://github.com/k-a-l/Spring-WebFlux-Reactive-Programming" },
  { name: "Clinic Management", desc: "Appointments, records and billing (JSP/MVC).", url: "https://github.com/k-a-l/MVC-CMS" },
];

/* =========================================================
   THE JOURNEY — road, destinations and atmosphere.
   Road points are [x, y, z] in metres (y = elevation).
   ========================================================= */
export const ROAD_POINTS = [
  [0, 12, 120], [0, 12, 40], [40, 13, -80], [55, 15, -180], [-10, 18, -300], [-110, 24, -430],
  [-120, 30, -540], [-80, 34, -640], [10, 38, -740], [120, 48, -850], [160, 62, -980],
  [152, 76, -1080], [150, 79, -1200], [148, 82, -1320],
  [105, 92, -1430], [15, 108, -1520], [-90, 124, -1600], [-165, 140, -1700], [-185, 154, -1820],
  [-130, 170, -1940], [10, 186, -2000], [145, 202, -2040], [175, 210, -2100], [120, 222, -2150],
  [-40, 236, -2180], [-170, 250, -2225], [-185, 258, -2290], [-110, 268, -2330], [50, 280, -2355],
  [165, 292, -2405], [160, 302, -2480], [60, 314, -2530], [-70, 326, -2590], [-120, 338, -2690],
  [-110, 348, -2800], [-40, 360, -2900], [10, 370, -2985], [20, 372, -3030],
];

export const DESTINATIONS = [
  { id: "origin", section: "Intro", summary: "Software engineer from Kathmandu — backend systems, applied AI and interactive 3D.", index: "01", name: "The Origin", kicker: "Terai plains", anchor: [30, -60],
    heading: "Kalyan Katwal", sub: "Building beyond the horizon.", hour: 7.1, weather: "misty",
    shot: { kind: "orbit", radius: 34, height: 9, speed: 0.06, side: 1 } },
  { id: "roots", section: "About", summary: "Who I am: a backend-focused engineer and teacher who has mentored 100+ students.", index: "02", name: "The Roots", kicker: "A Newar hill village", anchor: [-80, -640],
    heading: "Rooted in curiosity.", sub: "Driven by discovery.", hour: 9.0, weather: "clear",
    shot: { kind: "orbit", radius: 105, height: 68, speed: 0.04, side: -1 } },
  { id: "crossing", section: "Experience", summary: "Where I've worked: Pagoda Labs for kwant.ai, Seinxera, freelance backend work and years of teaching.", index: "03", name: "The Crossing", kicker: "Suspension bridge · Gorge", anchor: [150, -1200],
    heading: "Every crossing", sub: "is a commitment.", hour: 11.5, weather: "clear",
    shot: { kind: "side", radius: 70, height: -18, speed: 0.0, side: 1 } },
  { id: "workshop", section: "Skills", summary: "What I work with: Java, Spring Boot, PostgreSQL, AWS, Docker — plus Python and applied AI.", index: "04", name: "The Workshop", kicker: "Mustang canyon · cliff caves", anchor: [-165, -1700],
    heading: "Tools of the trade.", sub: "Chosen with care.", hour: 14.2, weather: "clear",
    shot: { kind: "orbit", radius: 34, height: 11, speed: 0.04, side: -1 } },
  { id: "ascent", section: "Projects", summary: "What I've built: Clipper (open-source AI), FixVo, kwant.ai work, microservices and more.", index: "05", name: "The Ascent", kicker: "Switchbacks to the pass", anchor: [60, -2350],
    heading: "Things I've built", sub: "on the way up.", hour: 16.6, weather: "clear",
    shot: { kind: "front", radius: 17, height: 1.5, speed: 0.05, side: 1 } },
  { id: "summit", section: "Contact", summary: "How to reach me: email, GitHub and LinkedIn — open to new opportunities.", index: "06", name: "The Summit", kicker: "Above the clouds", anchor: [20, -3030],
    heading: "The journey", sub: "doesn't end here.", hour: 30.35, weather: "clear",
    shot: { kind: "orbit", radius: 108, height: 30, lookY: 20, speed: 0.025, side: 1 } },
];

/** Time of day along the journey (hours; 24+ = next morning). Ride through dusk & night, arrive at sunrise. */
export const JOURNEY_TIME = [
  { at: 0.0, value: 7.0 }, { at: 0.2, value: 9.0 }, { at: 0.39, value: 11.5 }, { at: 0.55, value: 14.2 },
  { at: 0.76, value: 16.6 }, { at: 0.84, value: 18.6 }, { at: 0.9, value: 21.5 }, { at: 0.96, value: 28.9 }, { at: 1.0, value: 30.35 },
];

/** Optional GLTF overrides — leave empty to use the procedural models. */
export const MODELS = { motorcycle: "" }; // e.g. "assets/models/motorcycle.glb"

/** Altitude shown in the HUD: metres above sea level for world y — Terai plains (~180 m) to the high pass (5,070 m). */
const ALTITUDE = [[-20, 60], [0, 120], [12, 180], [18, 300], [24, 700], [34, 1350], [79, 1750], [92, 2600], [140, 3300], [186, 3700], [280, 4300], [372, 5070], [700, 7400], [2000, 8848]];
export const altitudeOf = y => {
  if (y <= ALTITUDE[0][0]) return ALTITUDE[0][1];
  for (let i = 1; i < ALTITUDE.length; i++) if (y <= ALTITUDE[i][0]) { const [y0, a0] = ALTITUDE[i - 1], [y1, a1] = ALTITUDE[i]; return Math.round(a0 + ((y - y0) / (y1 - y0)) * (a1 - a0)); }
  return ALTITUDE[ALTITUDE.length - 1][1];
};
