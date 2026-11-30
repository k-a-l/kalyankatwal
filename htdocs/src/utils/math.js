export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const lerp = (a, b, t) => a + (b - a) * t;
export const invLerp = (a, b, v) => clamp((v - a) / (b - a), 0, 1);
export const smoothstep = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
/** Frame-rate independent damping (lambda ~ responsiveness per second). */
export const damp = (a, b, lambda, dt) => lerp(a, b, 1 - Math.exp(-lambda * dt));
export const dampAngle = (a, b, lambda, dt) => {
  let d = ((b - a + Math.PI) % (Math.PI * 2)) - Math.PI;
  if (d < -Math.PI) d += Math.PI * 2;
  return a + d * (1 - Math.exp(-lambda * dt));
};
export const wrapAngle = a => Math.atan2(Math.sin(a), Math.cos(a));
export const debounce = (fn, ms = 150) => { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); }; };
export const pad2 = n => String(n).padStart(2, "0");

/** Piecewise-linear interpolation over sorted keyframes [{at, value}] */
export function keyframe(frames, at, mix = lerp) {
  if (at <= frames[0].at) return frames[0].value;
  for (let i = 1; i < frames.length; i++) {
    if (at <= frames[i].at) {
      const a = frames[i - 1], b = frames[i];
      return mix(a.value, b.value, (at - a.at) / (b.at - a.at));
    }
  }
  return frames[frames.length - 1].value;
}
