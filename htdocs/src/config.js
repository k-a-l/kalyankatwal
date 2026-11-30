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
  resume: "", // e.g. "assets/resume/Kalyan-Katwal-Resume.pdf" — empty = "request by email"
  intro:
    "I'm Kalyan — a software engineer from Nepal who builds scalable backend systems, thoughtful products and immersive digital experiences.",
  bio: [
    "I design and build the parts of software people rarely see but always feel — the APIs, data models and pipelines that keep products fast, correct and calm under load.",
    "My day-to-day is backend-heavy: Java and Spring Boot services, PostgreSQL schemas, scheduled data jobs and cloud deployments on AWS. I also work across the stack, shipping the interfaces that sit on top of those systems.",
    "Alongside industry work I've spent years teaching — Core Java, data structures and algorithms, and Spring Boot — to more than a hundred students. Teaching made me a clearer engineer.",
    "Lately I'm exploring where engineering meets craft: real-time 3D, motion and AI-assisted tooling. This world is part of that practice.",
  ],
  interests: ["Scalable software architecture", "Backend engineering", "Cloud infrastructure", "Artificial intelligence", "Creative development & interactive 3D", "Product engineering"],
  stats: [
    { value: "02+", label: "Years in software development" },
    { value: "100+", label: "Students mentored" },
    { value: "BCA", label: "Tribhuvan University" },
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
  { period: "Current", type: "Full-time · Remote with a US team", role: "Full Stack Developer", org: "Kwant.ai", place: "OnTarget platform",
    desc: "Building OnTarget, a construction workforce-management platform, alongside a US-based engineering team — mostly on the backend, across services, data and infrastructure.",
    points: ["Spring Boot services and REST APIs on PostgreSQL", "IoT sensor data ingestion for LoRaWAN devices", "Access-control credential auditing and turnstile panel sync", "Scheduled worker-sync and clean-up jobs; SQL for workforce reporting", "Running on AWS — ECS, RDS and Lambda"],
    tags: ["Java", "Spring Boot", "PostgreSQL", "AWS"] },
  { period: "2025", type: "Full-time", role: "Associate Java Developer", org: "Seinxera", place: "Balaju, Kathmandu",
    desc: "Full-stack work across backend APIs and web front-ends.",
    points: ["Built a REST API with FastAPI and PostgreSQL", "Delivered a full-stack web application with Angular and Docker", "Implemented GitHub data visualisation for classrooms"],
    tags: ["REST APIs", "PostgreSQL", "Angular", "Docker"] },
  { period: "2023 — Present", type: "Freelance · Remote", role: "Spring Boot Developer", org: "Self-employed", place: "Remote",
    desc: "Backend services for independent clients and side products.",
    points: ["Secure REST APIs with JWT authentication", "Event-driven messaging with Kafka", "Dynamic PDF generation with JasperReports", "Containerised services with Docker"],
    tags: ["Spring Boot", "Kafka", "JWT", "Docker"] },
  { period: "2021 — 2025", type: "Teaching & mentoring", role: "Instructor", org: "Sathya Sai Shiksha Sadan", place: "Tokha, Kathmandu",
    desc: "Taught programming courses and mentored students from their first program to working projects.",
    points: ["Core Java, data structures and algorithms", "Backend development and Spring Boot fundamentals", "Designed practical assignments; mentored 100+ students"],
    tags: ["Core Java", "DSA", "Mentoring"] },
  { period: "2021 — 2025", type: "Education", role: "Bachelor of Computer Application", org: "Tribhuvan University", place: "Kathmandu, Nepal",
    desc: "Four-year degree in computer applications — software engineering, databases, networks and programming.", points: [], tags: ["BCA"] },
];

export const SKILLS = [
  { name: "Java", group: "Backend", desc: "My primary language — services, tooling and teaching material." },
  { name: "Spring Boot", group: "Backend", desc: "Production APIs, scheduled jobs, security and data access." },
  { name: "REST APIs", group: "Backend", desc: "Resource design, validation, versioning and clear contracts." },
  { name: "PostgreSQL", group: "Backend", desc: "Schema design, query tuning and reporting SQL." },
  { name: "Redis", group: "Backend", desc: "Caching and fast lookups in front of slower systems." },
  { name: "JavaScript", group: "Frontend", desc: "Interactive interfaces, vanilla and framework-based." },
  { name: "Flutter", group: "Frontend", desc: "Cross-platform mobile apps — used for FixVo." },
  { name: "AWS", group: "Infrastructure", desc: "ECS, RDS and Lambda in production workloads." },
  { name: "Docker", group: "Infrastructure", desc: "Containerised services for consistent environments." },
  { name: "Three.js", group: "Creative", desc: "Real-time 3D in the browser — like this world." },
  { name: "GSAP", group: "Creative", desc: "Timeline-based motion and interface choreography." },
];

export const PROJECTS = [
  { id: "fixvo", title: "FixVo", category: "Product engineering / Marketplace", status: "In development", image: "assets/projects/fixvo.svg",
    desc: "A repair marketplace connecting customers with electronics repair service providers in Nepal — designed around clear, multi-role flows for customers, shops and admins.",
    features: ["Multi-role architecture — customer, shop and admin", "Shop verification and invite flows", "Dual login via phone or email", "Soft deletes for safe, auditable data", "Local payment and SMS integrations in the blueprint"],
    stack: ["Java", "Spring Boot", "PostgreSQL", "Flutter", "Firebase", "REST APIs"], demo: "", github: "", note: "Product in development — repository is private." },
  { id: "vyro", title: "Vyro", category: "Creative technology / Automation", status: "Experiment", image: "assets/projects/vyro.svg",
    desc: "An experimental automated video-creation concept exploring visual transitions, animation and generated content — treating video as something you can compose with code.",
    features: ["Scene composition driven by data", "Programmatic transitions and motion", "Generated captions and assets", "Repeatable render pipeline"],
    stack: ["Automation", "Motion", "Content generation", "Rendering"], demo: "", github: "", note: "Experimental concept — tags describe focus areas." },
  { id: "topzy", title: "Topzy", category: "Content automation", status: "Concept", image: "assets/projects/topzy.svg",
    desc: "An automated short-form content concept that turns ranked lists into vertical videos — fetch, rank, script, render.",
    features: ["Ranking-video format (Top N)", "Template-driven vertical layouts", "Automated scripting and captions", "Batch rendering for short-form platforms"],
    stack: ["Automation", "Short-form video", "Templates", "Pipelines"], demo: "", github: "", note: "Concept in exploration." },
  { id: "enterprise", title: "OnTarget", category: "Backend engineering / Enterprise", status: "Professional · Kwant.ai", image: "assets/projects/enterprise.svg",
    desc: "Enterprise workforce-management software for construction sites. My work focuses on the backend: device data, access control, scheduled jobs and the data behind reporting.",
    features: ["IoT sensor ingestion for LoRaWAN devices", "Turnstile / access-control credential sync and auditing", "Scheduled worker data jobs", "SQL for workforce reporting dashboards", "Services deployed on AWS"],
    stack: ["Java", "Spring Boot", "PostgreSQL", "AWS", "REST APIs"], demo: "", github: "", note: "Proprietary software — illustration only, no client data shown." },
];

export const ARCHIVE = [
  { name: "Clipper", desc: "Open-source AI project in Python with a CI/CD pipeline.", url: "https://k-a-l.github.io/Clipper/" },
  { name: "SajiloDarta", desc: "Digital vital registration with signed certificates.", url: "https://github.com/k-a-l/Digital-Vital-Registration-System-" },
  { name: "Secure Banking System", desc: "Spring Cloud microservices with JWT.", url: "https://github.com/k-a-l/multi-service-banking-system" },
  { name: "Patient Management", desc: "Microservices with Kafka alerts.", url: "https://github.com/k-a-l/Patient-Management-Microservices-" },
  { name: "E-Commerce Microservices", desc: "Product, inventory, payment and orders.", url: "https://github.com/k-a-l/micro-eom" },
  { name: "Reactive Programming", desc: "Non-blocking services with WebFlux.", url: "https://github.com/k-a-l/Spring-WebFlux-Reactive-Programming" },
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
  { id: "origin", summary: "Software engineer from Kathmandu — backend systems, full-stack products and interactive 3D.", index: "01", name: "The Origin", kicker: "Himalayan foothills", anchor: [30, -60],
    heading: "Kalyan Katwal", sub: "Building beyond the horizon.", hour: 7.1, weather: "misty",
    shot: { kind: "orbit", radius: 34, height: 9, speed: 0.06, side: 1 } },
  { id: "roots", summary: "Who I am: a backend-focused engineer and teacher who has mentored 100+ students.", index: "02", name: "The Roots", kicker: "A Newar hill village", anchor: [-80, -640],
    heading: "Rooted in curiosity.", sub: "Driven by discovery.", hour: 9.0, weather: "clear",
    shot: { kind: "orbit", radius: 105, height: 68, speed: 0.04, side: -1 } },
  { id: "crossing", summary: "Where I've worked: Kwant.ai, Seinxera, freelance Spring Boot work and years of teaching.", index: "03", name: "The Crossing", kicker: "Suspension bridge · Gorge", anchor: [150, -1200],
    heading: "Every crossing", sub: "is a commitment.", hour: 11.5, weather: "clear",
    shot: { kind: "side", radius: 70, height: -18, speed: 0.0, side: 1 } },
  { id: "workshop", summary: "What I work with: Java, Spring Boot, PostgreSQL, AWS, Docker, Flutter, Three.js and more.", index: "04", name: "The Workshop", kicker: "Built into the mountain", anchor: [-165, -1700],
    heading: "Tools of the trade.", sub: "Chosen with care.", hour: 14.2, weather: "clear",
    shot: { kind: "orbit", radius: 34, height: 11, speed: 0.04, side: -1 } },
  { id: "ascent", summary: "What I've built: FixVo, Vyro, Topzy and OnTarget — plus open-source on GitHub.", index: "05", name: "The Ascent", kicker: "Switchbacks to the pass", anchor: [60, -2350],
    heading: "Things I've built", sub: "on the way up.", hour: 16.6, weather: "clear",
    shot: { kind: "front", radius: 17, height: 1.5, speed: 0.05, side: 1 } },
  { id: "summit", summary: "How to reach me: email, GitHub and LinkedIn — open to new opportunities.", index: "06", name: "The Summit", kicker: "Above the clouds", anchor: [20, -3030],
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

/** Altitude shown in the HUD: metres above sea level for world y. */
export const altitudeOf = y => Math.round(1350 + y * 10);
