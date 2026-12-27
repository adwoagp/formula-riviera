// Small maths used by the simulation. No page, no graphics: runs in Node and in the browser.
export const PI = Math.PI, G = 9.81;
export const clamp = (x, a, b) => x < a ? a : x > b ? b : x;
export const lerp = (a, b, t) => a + (b - a) * t;
export const ss = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
export const damp = (a, b, k, h) => b + (a - b) * Math.exp(-k * h);
export const wrapA = a => { a = (a + PI) % (2 * PI); return a < 0 ? a + PI : a - PI; };
export const sign = x => x < 0 ? -1 : 1;
/* repeatable random numbers */
export const rng = seed => { let s = (seed | 0) || 1; return () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; };
/* smooth one-dimensional value noise, about -1..1, period 4096 cells */
const NT = new Float32Array(4096); { const r = rng(77); for (let i = 0; i < 4096; i++) NT[i] = r() * 2 - 1; }
export const noise1 = (x, row = 0) => { const i = Math.floor(x), f = x - i, k = i + row * 577, a = NT[k & 4095], b = NT[(k + 1) & 4095]; return a + (b - a) * f * f * (3 - 2 * f); };
