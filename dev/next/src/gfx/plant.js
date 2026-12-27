// Where trees stand: woods that close behind an edge of bushes, groups and single trees on the meadows, and pictures of whole pieces of wood further out.
// Nothing stands on the road or within the barriers, wherever the circuit folds back on itself; ground for stands stays open.
import { rng, ss, clamp, lerp } from '../sim/util.js'; import { tileAt } from './relief.js'; import { KIND } from './trees.js';

/* metres of open ground wanted behind the barrier at each sample: { L, R }. 60 m beside the start straight and outside the big corners (stands), `least` elsewhere */
export const openGround = (T, least = 9, stand = 60) => {
  const N = T.N, L = new Float32Array(N).fill(least), R = new Float32Array(N).fill(least), put = (A, i, v) => { i = T.at(i); if (A[i] < v) A[i] = v; }, run = (A, a, b, v) => { for (let i = a - 14; i <= b + 14; i++) put(A, i, lerp(least, v, Math.min(1, (i - a + 14) / 14, (b + 14 - i) / 14))); };
  let a = 0, b = 0; const lim = Math.round(430 / T.DS); while (a > -lim && Math.abs(T.kap[T.at(a - 6)]) < .0032) a--; while (b < lim && Math.abs(T.kap[T.at(b + 6)]) < .0032) b++; run(L, a, b, stand); run(R, a, b, stand);
  for (let i = 0; i < N; i++) { if (Math.abs(T.kap[i]) < .0050 || Math.abs(T.kap[T.at(i - 1)]) >= .0050) continue; let j = i, gap = 0, sum = 0, end = i; const sg = Math.sign(T.kap[i]); while (j < i + N && gap < 12) { const k = T.kap[T.at(j)]; if (k * sg > .0050) { sum += Math.abs(k) * T.DS; gap = 0; end = j; } else gap++; j++; } if (sum > .8) run(sg > 0 ? L : R, i - 12, end + 6, stand); }
  return { L, R };
};
/* is (x, z) clear of the whole circuit? c = openGround. Returns metres beyond the wanted open ground (negative: too near). h = nearest sample known so far */
const q = {}; export const beyond = (T, x, z, h, c, r = 14) => { const o = T.proj(x, z, h, q, r), i = o.i; return Math.abs(o.lat) - (o.lat < 0 ? T.wallL[i] + (c ? c.L[i] : 0) : T.wallR[i] + (c ? c.R[i] : 0)); };

/* too many for one circuit: keep those nearest to the road, thinning out softly, on all sides alike */
const fewer = (a, max) => { if (a.length <= max) return a; a.sort((p, q) => p.d - q.d); a.length = max; return a; };
/* single trees near the circuit. C = Country (relief.js) */
export const plant = (T, G, C, clear, { max = 15000, far = 330, cell = 6.4, taken = null } = {}) => {
  const th = C.th, r = rng(C.seed * 101 + 5), out = [], edge = th.mix, deep = th.deep || edge, sum = a => a.reduce((p, v) => p + v, 0), se = sum(edge), sd = sum(deep), pick = (a, t, v) => { let x = clamp(v, 0, .9999) * t; for (let i = 0; i < a.length; i++) if ((x -= a[i]) < 0) return i; return 0; }, { nx, step, D, near } = G, x1 = G.x0 + (nx - 1) * step, z1 = G.z0 + (G.nz - 1) * step;
  for (let z = G.z0 + cell; z < z1 - cell; z += cell) for (let x = G.x0 + cell; x < x1 - cell; x += cell) { const g0 = Math.round((z - G.z0) / step) * nx + Math.round((x - G.x0) / step), d0 = D[g0]; if (d0 > far + 20 || d0 < 9) continue; const X = x + (r() - .5) * cell * .95, Z = z + (r() - .5) * cell * .95, d = G.dist(X, Z), u = r(), v = r(); if (d > far - u * 40) continue;
    const w = C.wood(X, Z); let k = -1, s = 1; const age = tileAt(X, Z, 900, 1);
    if (w > 0) { const e = w / .085; if (u > (e < .55 ? .92 : e < 1.3 ? .66 : .44)) continue; const m = tileAt(X + 77, Z, 1300, 2) * .62 + v * .38; k = e < .5 ? pick(edge, se, m) : pick(deep, sd, m); s = (.80 + .42 * age) * (.84 + .30 * r()) * (e < .35 ? .74 + e * .6 : 1); }
    else if (w > -.034) { if (u > .42 * (th.brush ?? 1)) continue; k = KIND.bush; s = .55 + r() * r() * 1.1; }
    else { const grp = tileAt(X, Z, 1150, 2), p = (grp > .74 ? .10 : .0022) * th.single; if (u > p) continue; k = r() < .25 ? KIND.bush : pick(th.lone || edge, sum(th.lone || edge), v); s = .62 + r() * .55; }
    if (d < 190 && beyond(T, X, Z, near[g0], clear) < (k === KIND.bush ? .5 : 1.5) + r() * 4) continue; if (C.th.water.length && C.wet(X, Z) > -5 || taken && taken(X, Z)) continue; out.push({ x: X, y: 0, z: Z, k, s, d: d + u * 90 }); }
  const list = fewer(out, max); for (const p of list) p.y = G.at(p.x, p.z) - .12; list.reach = list.length < max ? far : list[max - 1].d - 70; return list;
};
/* pieces of wood, 64 m wide each, from where the single trees end to 3.6 km, and on the ridges behind. Returns [{ x, y, z, s, gx, gz, t }], t = kind of piece (woods.js) */
export const pieces = (T, G, C, { near = 290, far = 3700, gap = 46, max = 11000, taken = null, net = null } = {}) => {
  const th = C.th, r = rng(C.seed * 77 + 3), out = [], leafy = th.leafy ?? .35, x1 = G.x0 + (G.nx - 1) * G.step, z1 = G.z0 + (G.nz - 1) * G.step, inG = (x, z) => x > G.x0 && z > G.z0 && x < x1 && z < z1, H = (x, z) => inG(x, z) ? G.h(x, z) : C.h(x, z); const lim = C.lo + th.treeline + 60;
  const put = (x, z, s, d, soft) => { const y = H(x, z); if (y > lim || C.th.water.length && C.wet(x, z) > -30 || taken && taken(x, z)) return; const e = 22, gx = clamp((H(x + e, z) - y) / e, -.7, .7), gz = clamp((H(x, z + e) - y) / e, -.7, .7), m = tileAt(x, z, 1900, 1) + (r() - .5) * .22 + leafy - .5, t = soft ? 14 + (r() * 2 | 0) : m > .60 ? 10 + (r() * 4 | 0) : m > .47 ? 6 + (r() * 4 | 0) : r() * 6 | 0; out.push({ x, y, z, s, gx, gz, t, d }); };
  const [bx0, bx1, bz0, bz1] = C.box; for (let z = bz0 - far; z < bz1 + far; z += gap) for (let x = bx0 - far; x < bx1 + far; x += gap) { const X = x + (r() - .5) * gap * .9, Z = z + (r() - .5) * gap * .9, a = Math.max(bx0 - X, 0, X - bx1), b = Math.max(bz0 - Z, 0, Z - bz1), rough = Math.hypot(a, b), u = r(); if (rough > far) continue; const d = inG(X, Z) ? G.dist(X, Z) : rough; if (d < near) continue; if (d > 1500 && u > lerp(1, .55, (d - 1500) / 2200)) continue; const w = C.wood(X, Z); if (w > .004) put(X, Z, (.82 + .36 * tileAt(X, Z, 900, 1)) * (.9 + .2 * r()) * (d > 1500 ? 1.15 : 1), d + u * 500); else if (w > -.1 ? u < .05 : u < .035 * th.single) put(X, Z, .8 + .4 * r(), d + u * 500, 1); }
  fewer(out, max - 1200);
  // skylines further out: where the drawn land stops rising as seen from the circuit, trees make the edge rough
  if (net) for (let i = 0; i < net.seg; i++) { let top = -1, best = -1; for (let j = 0; j < net.rows; j++) { const c = j * net.seg + i, R = Math.hypot(net.P[c * 3] - C.x, net.P[c * 3 + 2] - C.z), e = (net.H[c] - C.hi - 2) / R; if (e > top) { top = e; best = c; } else if (best >= 0) { const x = net.P[best * 3], z = net.P[best * 3 + 2], Q = Math.hypot(x - C.x, z - C.z); if (Q > far + 300 && Q < 9500 && C.wood(x, z) > 0 && out.length < max) { const y = net.H[best]; if (y < lim && !(C.th.water.length && C.wet(x, z) > -30)) out.push({ x, y: y - 4, z, s: .85 + .25 * r(), gx: 0, gz: 0, t: r() * 6 | 0 }); } best = -1; } } }
  return out;
};
