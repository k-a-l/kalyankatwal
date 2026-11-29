# kalyankatwal.com.np — Portfolio

Personal portfolio of **Kalyan Katwal** — software engineer / creative developer.
Built with plain HTML, CSS and JavaScript (no framework), plus Three.js, GSAP + ScrollTrigger, Lenis and Lucide, all loaded from CDNs.

## Structure

```
htdocs/
├── index.html          # markup, SEO / Open Graph, CDN imports
├── style.css           # the whole visual system (tokens at the top)
├── script.js           # CONFIG object + all interactions and WebGL
├── assets/
│   ├── brand/          # logo-mark.svg, favicon.svg, favicon-32.png, apple-touch-icon.png, og-image.png
│   ├── images/         # portrait.webp
│   ├── projects/       # fixvo.svg, vyro.svg, topzy.svg, enterprise.svg (placeholder visuals)
│   └── resume/         # put your CV PDF here
├── index-legacy.html   # previous site (kept for reference — safe to delete)
└── portfolio/          # previous site's assets (used only by index-legacy.html)
```

## Run locally

ES modules need a server (opening the file directly won't work):

```bash
cd htdocs
python3 -m http.server 8080
# open http://localhost:8080
```

## Update personal information

Everything personal lives in the `CONFIG` object at the top of `script.js`:
name, email, phone, location, availability text, socials, resume, stats, services, experience, projects, archive repos, technologies and playground words.

- A social with an empty `url` is hidden (Instagram is empty until you add the link).
- `stats` with `value: "auto:projects"` counts the projects listed, so it's always accurate.
- Experience entries: `period`, `type`, `role`, `org`, `place`, `desc`, `points[]`, `tags[]`.

## Replace the profile photo

Replace `assets/images/portrait.webp` (portrait ratio, ~4:5, at least 1000px wide), or point `CONFIG.portrait` at another file. The photo is shown in greyscale and turns to colour on hover.

## Add real project screenshots

1. Export a screenshot at 16:10 (e.g. 1600×1000), ideally `.webp`.
2. Save it in `assets/projects/`.
3. Change that project's `image` in `CONFIG.projects`.
4. Add `demo` / `github` URLs only when they're public — empty values show no button.

## Resume

Save the PDF as `assets/resume/Kalyan-Katwal-Resume.pdf` and set
`resume: "assets/resume/Kalyan-Katwal-Resume.pdf"` in `CONFIG`. While it's empty, the button becomes "Request resume" (opens an email).

## Logo & icons

`assets/brand/logo-mark.svg` is the KK monogram used in the nav, loader, stack core and footer. If you change it, regenerate `favicon-32.png`, `apple-touch-icon.png` and `og-image.png` (1200×630) so link previews match.

## Performance & accessibility

- WebGL detection with a CSS fallback; Three.js is loaded dynamically, so a CDN failure never breaks the page.
- Pixel ratio capped (1.75 desktop / 1.5 mobile), fewer particles on tablet/mobile, no bloom or glass on mobile.
- Render loops pause when the canvas is off-screen or the tab is hidden; resources are disposed on page exit.
- `prefers-reduced-motion`: no smooth scroll, loader or scroll animations; 3D runs slowly.
- Custom cursor, magnetic buttons and hover previews only on devices with a fine pointer.
- Semantic landmarks, skip link, keyboard-accessible nav, menu, stack universe and project dialog.

## Deploy

It's a static site — upload the contents of `htdocs/` to the web root (same as before) over FTP/cPanel File Manager, or deploy the folder to Netlify, Vercel, Cloudflare Pages or GitHub Pages. No build step.
After deploying, check the share preview with a tool like opengraph.xyz.
