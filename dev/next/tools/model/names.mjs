// Where names and numbers sit on the car. Every triangle inside such a field keeps its place in it (free values 0, 1: share of the field, stored as (x + 2) / 5) and what belongs there (value 2: kind / 8).
// kinds: 1 main name, 2 second name, 3 number, 4 third name. A field is 8 : 1, like the cells of the sheet that gfx/labels.js draws.
import { Mesh, K, sub, dot, cross, norm, add, mul } from './kit.mjs';
/* f: { kind, c: middle, u: reading direction, v: up, w: width, ok(place, normal) } */
const F = (kind, c, u, v, w, ok) => ({ kind, c, u: norm(u), v: norm(v), w, ok });
const side = (kind, z, y, w, slope, x0, ok) => [1, -1].map(s => F(kind, [s * x0, y, z], s > 0 ? [0, -slope, -1] : [0, slope, 1], [0, 1, 0], w, (p, n) => p[0] * s > .015 && n[0] * s > .45 && (!ok || ok(p, n))));
export const BODY = [...side(1, .060, .432, 1.02, -.150, .74, p => Math.abs(p[0]) > .40), ...side(2, .690, .800, .50, -.10, .10, (p, n) => Math.abs(p[0]) < .30), ...side(4, -1.250, .500, .60, .060, .25), F(3, [0, .44, -2.330], [-1, 0, 0], [0, .33, 1], 1.36, (p, n) => n[1] > .55),
  // read from the camera above the helmet: on the side boxes and on the nose
  ...[1, -1].map(s => F(2, [s * .50, .60, .28], [1, 0, 0], [0, .2, -1], .40, (p, n) => p[0] * s > .24 && n[1] > .60 && p[2] < 1.0)), F(4, [0, .62, -1.46], [1, 0, 0], [0, .2, -1], .27, (p, n) => n[1] > .70)];
export const FIN = [1, -1].map(s => F(3, [0, .800, 1.72], [0, 0, -s], [0, 1, 0], .96, (p, n) => n[0] * s > .45));
const cs = [0, Math.sin(.56), Math.cos(.56)]; export const FLAP = [F(1, [0, .885, 2.432], [1, 0, 0], cs, .800, (p, n) => n[2] > .2), F(1, [0, .885, 2.432], [-1, 0, 0], cs, .800, (p, n) => n[2] < 0 && n[1] > 0)];
export const PLATE = side(2, 2.275, .610, .300, 0, .50, (p, n) => p[1] < .74);
export const FRONT = s => [F(4, [s * .33, .19, -2.485], [-1, 0, .12 * s], [0, .42, 1], .34, (p, n) => n[1] > .3)];
/* gives the triangles their field; places at the border are doubled */
export const print = (m, fields, only = null) => { const o = new Mesh(); o.N = []; const map = new Map(), n = m.n; const st = (f, p) => { const d = sub(p, f.c), V = norm(cross(cross(f.u, f.v), f.u)); return [dot(d, f.u) / f.w + .5, dot(d, V) / (f.w / 8) + .5]; };
  for (let t = 0; t < m.I.length; t += 3) { const v = [m.I[t], m.I[t + 1], m.I[t + 2]], P = v.map(i => m.at(i)), c = mul(add(add(P[0], P[1]), P[2]), 1 / 3), N = norm(add(add(m.nat(v[0]), m.nat(v[1])), m.nat(v[2]))); let q = -1; if (m.M[v[0] * 3 + 2] === K.paint && (!only || only(m, v[0]))) for (let k = 0; k < fields.length; k++) { const f = fields[k]; if (!f.ok(c, N)) continue; const S = P.map(p => st(f, p)); if (Math.max(...S.map(s => s[0])) < 0 || Math.min(...S.map(s => s[0])) > 1 || Math.max(...S.map(s => s[1])) < 0 || Math.min(...S.map(s => s[1])) > 1) continue; q = k; break; }
    for (const i of v) { const key = i + n * (q + 1); let j = map.get(key); if (j === undefined) { j = o.v(m.at(i), m.U[i * 2], m.U[i * 2 + 1]); map.set(key, j); o.N.push(...m.nat(i)); for (let e = 0; e < 3; e++) { o.C[j * 3 + e] = m.C[i * 3 + e]; o.M[j * 3 + e] = m.M[i * 3 + e]; } if (q >= 0) { const s = st(fields[q], m.at(i)); o.D[j * 4] = (Math.max(-2, Math.min(3, s[0])) + 2) / 5; o.D[j * 4 + 1] = (Math.max(-2, Math.min(3, s[1])) + 2) / 5; o.D[j * 4 + 2] = fields[q].kind / 8; } else for (let e = 0; e < 4; e++) o.D[j * 4 + e] = m.D[i * 4 + e]; } o.I.push(j); } } return o; };
