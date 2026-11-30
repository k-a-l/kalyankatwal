# Beyond the Horizon — Kalyan Katwal

An explorable 3D portfolio. Visitors ride a motorcycle along a mountain road through a Nepal-inspired world — foothills, a Newar village, a suspension bridge over a gorge, a workshop in the mountainside, switchbacks to a pass and a summit above the clouds — and the portfolio lives at six destinations along the way.

Plain HTML, CSS and ES-module JavaScript. Three.js r160 from a CDN (import map), Lucide icons, no build step and no frameworks.

## Run locally

```bash
cd htdocs
python3 -m http.server 8080     # ES modules need a server
# open http://localhost:8080          (auto quality)
# open http://localhost:8080/?quality=high   (force a preset: low / medium / high)
```

`classic/` is the lightweight 2D portfolio. It is shown automatically when WebGL or import maps are unavailable, and is linked from the menu.

## Structure

```
htdocs/
├── index.html            UI layer + accessible portfolio markup + import map
├── styles/               main.css · world.css · interface.css · responsive.css
├── src/
│   ├── main.js           boot, render loop, interface controller
│   ├── config.js         ← ALL personal content + the road, destinations, time of day
│   ├── World.js          orchestrates systems, guided journey, travel, HUD
│   ├── SceneManager.js   renderer, height fog, post-processing (bloom, grade, vignette)
│   ├── RoadSystem.js     spline road: banking, width, speed limits, guardrails, nearest-point grid
│   ├── TerrainSystem.js  procedural heightfield, road cut & fill, gorge, terraces, chunked LOD streaming, seasons
│   ├── EnvironmentSystem.js  builds/animates everything on the terrain
│   ├── world/            Vegetation · Village · Structures (bridge, gallery, workshop, monoliths, summit) · Water · PrayerFlags · Atmosphere
│   ├── DayNightSystem.js sky, sun/moon, stars, environment lighting
│   ├── WeatherSystem.js  clear / misty / cloudy / light rain / mountain fog
│   ├── ParticleSystem.js birds, pollen & snow motes, waterfall spray
│   ├── MotorcycleController.js  procedural bike + rider, spline-following physics-inspired controller
│   ├── CameraController.js      chase, drone, tracking, low, first-person, orbit, destination cinematics
│   ├── InteractionManager.js    keyboard, touch, scroll-to-ride, picking
│   ├── PortfolioManager.js      panels, title cards, prompts, project dialog
│   ├── MapManager.js            shaded-relief minimap + journey map
│   ├── AudioManager.js          synthesised engine, wind, river, birds, temple bell (opt-in only)
│   ├── AssetManager.js          loading progress, fonts, optional GLTF (DRACO/KTX2)
│   └── PerformanceManager.js    presets, device detection, adaptive pixel ratio
├── assets/               brand/ · images/ · projects/ · models/ (optional)
└── classic/              2D fallback site
```

## Edit your content

Everything personal is in **`src/config.js`**: profile, bio, stats, socials (empty URL = hidden), resume, experience, skills, projects, open-source archive. Projects only show Live/GitHub buttons when a real URL is set.

- **Profile photo:** replace `assets/images/portrait.webp` (portrait, ~1100 px wide).
- **Project screenshots:** add 16:10 images to `assets/projects/` and point `image:` at them — they appear on the roadside monoliths and in the panels.
- **Resume:** add `assets/resume/Kalyan-Katwal-Resume.pdf` and set `resume:` in `PROFILE`.
- **Instagram:** set its `url` in `PROFILE.socials`.

## Controls

| | Desktop | Touch |
|---|---|---|
| Ride | W A S D / arrows, Space brakes | on-screen pedals & steering (free-ride mode) |
| Guided journey | scroll to fast-forward / rewind | swipe up / down |
| Camera | C, or drag in orbit mode | camera menu in settings |
| Explore destination | E / Enter | tap the prompt |
| Map / destinations | M, 1–6 | map button, menu |

Guided mode is the default: the bike rides itself, stops at each destination for a cinematic shot and continues. Any driving input switches to free ride.

## Replacing the motorcycle with a GLTF

Put a model at `assets/models/motorcycle.glb` (DRACO/KTX2 compressed is fine) and set `MODELS.motorcycle` in `config.js`. It is auto-scaled to ~2.2 m and grounded; the controller keeps working.

## Performance

- Presets **low / medium / high** (auto-detected, adjustable in settings; `?quality=` URL override).
- Terrain is streamed in 400 m chunks with three LOD levels and skirts; unused detail is disposed.
- Vegetation is instanced per 800 m cell, frustum- and distance-culled; grass only near the road.
- Pixel ratio adapts at runtime to hold frame rate; rendering pauses when the tab is hidden.
- Mobile runs the low preset (no shadows/post, fewer trees and particles).
- `prefers-reduced-motion`: no camera cuts or shake, gentler transitions.

## Deploy

Pushing to `main` runs `.github/workflows/deploy.yml`, which stamps a cache-busting version into `index.html` and uploads `htdocs/` to InfinityFree over FTP. `.htaccess` makes HTML/CSS/JS revalidate on every visit so new deploys show immediately.
