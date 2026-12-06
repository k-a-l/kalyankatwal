import { smoothstep } from "../utils/math.js";

/* =========================================================
   Biomes along the journey (the road runs from z ≈ +120 to
   z ≈ −3030). Each returns a 0..1 weight with soft borders:
   Terai plains → hill villages → Mustang desert → Himalaya.
   ========================================================= */
export const BIOMES = [
  { key: "terai", name: "Terai plains", from: 400, to: -330, color: "#7fae4e" },
  { key: "hills", name: "Hill villages", from: -330, to: -1450, color: "#4f8a3c" },
  { key: "desert", name: "Mustang desert", from: -1450, to: -2050, color: "#c99a5b" },
  { key: "himalaya", name: "High Himalaya", from: -2050, to: -4400, color: "#c9d6e6" },
];

export const terai = z => smoothstep(-460, -250, z);
export const desert = z => smoothstep(-1380, -1540, z) * (1 - smoothstep(-1990, -2140, z));
export const himalaya = z => smoothstep(-2000, -2160, z);
export const hills = z => Math.max(0, 1 - terai(z) - desert(z) - himalaya(z));

/** Dominant biome key at z. */
export function biomeAt(z) {
  const w = { terai: terai(z), hills: hills(z), desert: desert(z), himalaya: himalaya(z) };
  return Object.keys(w).reduce((a, b) => (w[b] > w[a] ? b : a));
}

/** GLSL versions of the same weights (keep in sync with the JS above). */
export const BIOME_GLSL = `
  float kkTerai(float z){ return smoothstep(-460.0, -250.0, z); }
  float kkDesert(float z){ return smoothstep(-1380.0, -1540.0, z) * (1.0 - smoothstep(-1990.0, -2140.0, z)); }
  float kkHimalaya(float z){ return smoothstep(-2000.0, -2160.0, z); }`;
