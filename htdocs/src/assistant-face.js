/* =========================================================
   The assistant's face — a little robot head: a helmet in one of
   five colours, a dark visor with a mountain reflection, glowing
   eyes that blink and glance around while it thinks.
   Used by the assistant (src/assistant.js) and the admin preview.
   ========================================================= */
const BLUE_TIP = ["#e4eeff", "#6f9bff", "#2858d6"];
export const SKINS = {
  gold: { s: ["#ffe9b8", "#f4c45f", "#c4862a"], e: ["#e3a947", "#9c661c"], k: "#a36a1d", o: "#8a5a17", t: BLUE_TIP, r: "rgba(244,196,95,.55)" },
  silver: { s: ["#ffffff", "#dde3ec", "#98a3b5"], e: ["#c7cfdb", "#7b8697"], k: "#7b8697", o: "#4a5466", t: BLUE_TIP, r: "rgba(221,227,236,.5)" },
  sky: { s: ["#e6f1ff", "#8db8ff", "#3f6fd6"], e: ["#7ea6f2", "#3559b3"], k: "#3559b3", o: "#22408a", t: ["#fff6da", "#ffd36b", "#e09a2e"], r: "rgba(141,184,255,.55)" },
  mint: { s: ["#e4fff3", "#7ddfb3", "#2b9e74"], e: ["#5fcb9c", "#22805c"], k: "#22805c", o: "#17664a", t: BLUE_TIP, r: "rgba(125,223,179,.5)" },
  coral: { s: ["#ffe8e1", "#ffa28c", "#d8614a"], e: ["#ef8b75", "#ad4a37"], k: "#ad4a37", o: "#8c3a2a", t: BLUE_TIP, r: "rgba(255,162,140,.55)" },
};
let uid = 0;
export function head(skin = "gold") {
  const i = `kkah${++uid}`, c = SKINS[skin] || SKINS.gold; // each copy gets its own gradient ids
  return `<svg class="kka-head" viewBox="0 0 64 64" aria-hidden="true" focusable="false"><defs>
<linearGradient id="${i}s" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${c.s[0]}"/><stop offset=".42" stop-color="${c.s[1]}"/><stop offset="1" stop-color="${c.s[2]}"/></linearGradient>
<linearGradient id="${i}e" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${c.e[0]}"/><stop offset="1" stop-color="${c.e[1]}"/></linearGradient>
<linearGradient id="${i}v" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#22314b"/><stop offset=".6" stop-color="#0d1320"/><stop offset="1" stop-color="#070a10"/></linearGradient>
<radialGradient id="${i}a" cx=".35" cy=".32" r=".75"><stop offset="0" stop-color="${c.t[0]}"/><stop offset=".45" stop-color="${c.t[1]}"/><stop offset="1" stop-color="${c.t[2]}"/></radialGradient>
<linearGradient id="${i}m" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#8fb3ff" stop-opacity=".5"/><stop offset="1" stop-color="#3d7bff" stop-opacity=".05"/></linearGradient>
<clipPath id="${i}c"><rect x="15.5" y="24" width="33" height="23.5" rx="11"/></clipPath></defs>
<path d="M32 15.5V9.8" stroke="${c.k}" stroke-width="2.4" stroke-linecap="round"/><circle class="kka-head__tip" cx="32" cy="7.3" r="3.7" fill="url(#${i}a)"/>
<rect x="5" y="27.5" width="7.5" height="16" rx="3.75" fill="url(#${i}e)"/><rect x="51.5" y="27.5" width="7.5" height="16" rx="3.75" fill="url(#${i}e)"/>
<rect x="9.5" y="14.5" width="45" height="41.5" rx="17.5" fill="url(#${i}s)"/><rect x="9.5" y="14.5" width="45" height="41.5" rx="17.5" fill="none" stroke="${c.o}" stroke-opacity=".35"/>
<path d="M16.5 23.5c3.6-4.4 9.2-6.6 15.5-6.6" stroke="#fff" stroke-opacity=".6" stroke-width="2.6" stroke-linecap="round" fill="none"/>
<rect x="15.5" y="24" width="33" height="23.5" rx="11" fill="url(#${i}v)"/>
<g clip-path="url(#${i}c)"><path d="M15 48 15 44.6 19.6 41.6 23.4 43.8 27.6 41.2 31 43.4 36.5 40.6 41.2 37.9 45.4 41 49 39.6 49 48z" fill="url(#${i}m)"/><path d="M41.2 37.9l-1.9 1.6 1.9-.5 1.6.9z" fill="#fff" fill-opacity=".6"/><path d="M18 26.5c6-2.2 14-2.6 21-1.2" stroke="#fff" stroke-opacity=".12" stroke-width="2" fill="none"/></g>
<rect x="15.5" y="24" width="33" height="23.5" rx="11" fill="none" stroke="#fff" stroke-opacity=".16"/>
<g class="kka-head__eyes"><rect class="kka-head__eye" x="22.8" y="29" width="5.2" height="8.2" rx="2.6" fill="#d4f1ff"/><rect class="kka-head__eye" x="36" y="29" width="5.2" height="8.2" rx="2.6" fill="#d4f1ff"/></g>
<path d="M28.4 40.9q3.6 2.7 7.2 0" stroke="#d4f1ff" stroke-width="1.9" stroke-linecap="round" fill="none"/>
<ellipse cx="20.6" cy="39.4" rx="2.1" ry="1.2" fill="#ff8fb1" fill-opacity=".5"/><ellipse cx="43.4" cy="39.4" rx="2.1" ry="1.2" fill="#ff8fb1" fill-opacity=".5"/></svg>`;
}

/** The head's little animations (blinking, the antenna light, looking around while thinking). */
export const FACE_CSS = `.kka-head{display:block;overflow:visible}
.kka-head__eye{transform-box:fill-box;transform-origin:center;animation:kkablink 5.2s infinite;filter:drop-shadow(0 0 2.2px rgba(140,205,255,.95))}
@keyframes kkablink{0%,91%,100%{transform:scaleY(1)}94%{transform:scaleY(.1)}}
.kka-head__tip{animation:kkatip 2.6s ease-in-out infinite}@keyframes kkatip{50%{opacity:.55}}
.is-thinking .kka-head__eyes{animation:kkalook 1.5s ease-in-out infinite}@keyframes kkalook{0%,100%{transform:translateX(0)}30%{transform:translateX(-2.2px)}70%{transform:translateX(2.2px)}}
@media (prefers-reduced-motion:reduce){.kka-head__eye,.kka-head__tip,.kka-head__eyes{animation:none}}`;
