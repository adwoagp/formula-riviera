// Everything that stands near the track and is neither road, barrier, tree nor far land: stands with people, pits, start gantry, boards, marshals, bridges, vehicles.
// Finds its places from the shape of the circuit; info.sites can fix them: { pits: 1 right | -1 left, stands: [{ s, side, len, rows, roof }], bridges: [s] }.
import * as THREE from 'three/webgpu';
import { clamp, lerp, ss, rng } from '../sim/util.js'; import { Kit, Shade, K } from './kit.js'; import { Sites } from './sites.js'; import { block, SEATS } from './stands.js'; import { Crowd, day } from './crowd.js'; import { growPeople } from './people.js'; import { solidMat, veilMat, shadeMat } from './venuemat.js'; import { planPits, pits, line } from './pits.js'; import { artSheet } from './venueart.js'; import { litMat, Boards } from './screens.js'; import { flagMesh } from './flags.js'; import { planThings, things } from './furniture.js';

/* longest almost straight piece around the finish line, as metres before and after it */
const straight = T => { const N = T.N, h = i => Math.atan2(T.tx[T.at(i)], T.tz[T.at(i)]), h0 = h(0), off = i => Math.abs(Math.atan2(Math.sin(h(i) - h0), Math.cos(h(i) - h0))); let a = 0, b = 0; while (b < N / 3 && off(b) < .16 && Math.abs(T.kap[T.at(b)]) < .0065) b++; while (a > -N / 3 && off(a) < .16 && Math.abs(T.kap[T.at(a)]) < .0065) a--; return [a * T.DS, b * T.DS]; };

/* where stands go: list of { s0, s1, sd, gap, o }, most important first */
export const plan = (T, W, { street, sites = {}, seed = 1 }) => {
  const out = [], { pit, line: [a, b] } = W, DS = T.DS;
  if (sites.stands) for (const q of sites.stands) out.push({ s0: q.s - q.len / 2, s1: q.s + q.len / 2, sd: q.side, gap: street ? 2.2 : 5, rows: q.rows || 14, roof: q.roof ? 1 : 0, hall: q.rows > 17 ? 1 : 0, main: Math.abs(q.s) < 80 ? 1 : 0 });
  else {
    out.push({ s0: Math.max(a + 8, -240), s1: Math.min(b - 8, 120), sd: -pit, gap: street ? 2.4 : 5.5, rows: street ? 15 : 23, roof: 1, hall: street ? 0 : 1, main: 1 });
    const best = W.bends.map(q => ({ q, w: Math.max(0, q.v0 - q.v) * 1.0 + Math.min(2.4, q.ang) * 16 })).sort((x, y) => y.w - x.w).slice(0, street ? 9 : 11);
    best.forEach(({ q, w }, n) => { const big = n < 3, sd = -q.side, s0 = q.i0 * DS, s1 = q.i1 * DS, m = (s0 + s1) / 2, len = clamp(s1 - s0, 40, big ? 190 : 120); // outside of the bend: from where it begins to its way out
      out.push({ s0: m - len * .5 - (big ? 22 : 5), s1: m + len * .5 + (big ? 45 : 25), sd, gap: street ? 2.4 : 7, rows: street ? 11 : big ? 18 : 13, roof: big && !street ? 1 : 0, hall: n === 0 && !street ? 1 : 0, fan: n }); if (n < 6 && q.v0 - q.v > 18) out.push({ s0: s0 - (big ? 118 : 85), s1: s0 - 26, sd, gap: street ? 2.4 : 7, rows: street ? 10 : 12, roof: 0, hall: 0, fan: n + 2 }); if (n < 4 && !street) out.push({ s0: s1 + 40, s1: s1 + 110, sd: q.side, gap: 7, rows: 11, roof: 0, hall: 0, fan: n + 1 }); });
    if (!street) { out.push({ s0: Math.min(b - 8, 120) + 14, s1: Math.min(b + 10, 235), sd: -pit, gap: 5.5, rows: 13, roof: 0, hall: 0, fan: 0 }); out.push({ s0: Math.max(a - 10, -350), s1: Math.max(a + 8, -240) - 12, sd: -pit, gap: 5.5, rows: 13, roof: 0, hall: 0, fan: 3 }); }
  }
  // cut into blocks of about 20 m, drop those that would stand in the way
  const blocks = []; for (const q of out) { const L = q.s1 - q.s0; if (L < 14) continue; const n = Math.max(1, Math.round(L / (q.main ? 20 : 18))), len = L / n, dp = (q.hall ? 1.5 + q.rows * .84 + 3.4 : 1.25 + q.rows * .8 + 2.2), row = []; for (let i = 0; i < n; i++) { const f = W.frame(q.s0 + (i + .5) * len, q.sd, len, q.gap); f.w -= .06; const good = f.w > 8 && f.w < 34 && W.ok(f, -f.w / 2, f.w / 2, 0, dp, street ? .8 : 1.5); row.push(good ? f : null); } for (const f of row) if (f) W.take(f, -f.w / 2, f.w / 2, 0, dp, { front: q.gap, tag: 'stand' }); const up = q.sd > 0 ? 1 : -1, join = (f, g) => f && g && Math.abs(g.ox * f.ax + g.oz * f.az) < .15; row.forEach((f, i) => { if (f) blocks.push({ q, f, first: !join(f, row[i - up]), last: !join(f, row[i + up]), i, n, row }); }); } // blocks at a sharper angle than 9 degrees end with their own rail
  return blocks;
};
/* pits lie inside the circuit unless the map says otherwise */
export const survey = (T, W, sites = {}) => { W.pit = sites.pits || (T.kap.reduce((a, b) => a + b, 0) > 0 ? 1 : -1); W.line = straight(T); return W.spare(); };
/* everything as numbers: no page and no graphics card needed (tests/venue.mjs looks at it for all circuits) */
export const layout = (T, Gd, { info = {}, night = false, street = false, seed = 1, dir }) => {
  const W = new Sites(T, Gd), r = rng(seed * 131 + 3), V = { T, Gd, W, r, night, street, seed, sites: info.sites || {}, sun: dir, brand: seed % 16, k: new Kit(200000), veil: new Kit(20000), lit: new Kit(4000), shade: new Shade(), crowd: new Crowd(seed, 60000), flags: [], lamps: [], panels: [] };
  survey(T, W, V.sites); const pit = planPits(V); T.pit = pit ? { sd: W.pit, s0: pit.s0, s1: pit.s1, lane: pit.lane } : null; const list = plan(T, W, { street, sites: V.sites, seed }); planThings(V); W.level(); if (pit) pits(V, pit); line(V, pit); things(V);
  const hue = seed % SEATS.length, full = T.crowd = new Float32Array(T.N);
  list.forEach((b, j) => { const { q, f, row, i } = b, w = f.w, up = q.sd > 0 ? 1 : -1, nx = b.last ? null : row[i + up]; let xa = -w / 2, xb = w / 2; for (let k = i - 1; k >= 0 && row[k]; k--) up > 0 ? xa -= row[k].w : xb += row[k].w; for (let k = i + 1; k < row.length && row[k]; k++) up > 0 ? xb += row[k].w : xa -= row[k].w;
    block(V, f, { rows: q.rows, style: q.hall ? 'hall' : 'steel', roof: q.roof, y0: q.hall ? 2.3 : 1.7, first: b.first, last: b.last, hue: hue + (q.hall ? 0 : (q.fan ?? 0) % 3), full: q.main ? .97 : .86 + .1 * r(), fan: q.main ? (j % 3 === 1 ? 0 : -1) : (q.fan ?? 9) < 6 ? q.fan : -1, love: q.main ? .4 : .5, brand: (seed * 5 + j * 3 + (q.fan ?? 0) * 7) % 16, xa, xb, cabins: q.main && q.hall && Math.abs(f.s > T.L / 2 ? f.s - T.L : f.s) < 62, gate: q.hall && i % 2 === 1 && w > 14, flag: (i & 1) + 1, night, fan2: nx ? nx.ox * f.ax + nx.oz * f.az : 0 });
    const a = Math.round((f.s - 110) / T.DS), c = Math.round((f.s + 110) / T.DS); for (let k = a; k <= c; k++) { const d = Math.abs(k * T.DS - f.s); full[T.at(k)] += q.rows * w / 520 / (1 + (d / 38) ** 2); } });
  for (let i = 0; i < T.N; i++) full[i] = 1 - Math.exp(-full[i] * 1.25);
  for (const q of V.flags) if (!q.hand) V.k.at({ x: 0, y: 0, z: 0, ax: 1, az: 0, ox: 0, oz: 1 }).look(K.paint, .5, .5, .5, .4, .6).sky(1).rod(q.x, q.y, q.z, q.x, q.y + q.h + .1, q.z, .045, 5, .03); V.blocks = list.length; return V;
};
const NUMS = [4, 9, 12, 15, 18, 21, 23, 26, 29, 32, 35, 38, 41, 46, 52, 58, 64, 71, 88]; let mats = null;
/* sun: { dir, light, cloud(), expo(), names() } from the world; live: list of things to do once per picture */
export const venue = (T, Gd, res, { info = {}, night = false, street = false, seed = 1, sun = null, R = null, live = null } = {}) => {
  const t0 = performance.now(), g = new THREE.Group(), dir = sun && sun.dir ? sun.dir.clone().normalize() : new THREE.Vector3(-.7, .6, -.36).normalize(); if (R && !res.people) res.people = growPeople(R); const V = layout(T, Gd, { info, night, street, seed, dir }), art = artSheet(info.name || 'Grand Prix'), names = c => c.me ? 'YOU' : (sun && sun.names && sun.names() || [])[c.no] || String(NUMS[c.no % 19]).padEnd(3);
  if (!mats) mats = { solid: solidMat(res, art), veil: veilMat(), shade: shadeMat() }; const boards = new Boards(V.panels, T.L); g.add(V.k.mesh(mats.solid), V.shade.mesh(mats.shade), V.veil.mesh(mats.veil), V.crowd.mesh(res.people), V.lit.mesh(litMat())); if (V.flags.length) g.add(flagMesh(V.flags)); const W = V.W; Gd.free = (x, z) => W.free(x, z);
  if (live) live.push((dt, race) => {
    if (sun && sun.light) { const s = sun.light, c = sun.cloud(), n = night ? 1 : 0; day.sun.value.copy(s.color).multiplyScalar(s.intensity); day.sky.value.setRGB(...(n ? [.004, .004, .005] : [lerp(1.75, 1.15, c), lerp(2.0, 1.25, c), lerp(2.45, 1.36, c)])); day.low.value.setRGB(...(n ? [.004, .004, .004] : [lerp(.85, .22, c), lerp(.95, .24, c), lerp(.62, .22, c)])); }
    if (race && race.me) { const p = race.me; boards.tick(dt, race, names, sun ? sun.expo() : 1); day.me.value.set(p.x, 0, p.z); day.fuss.value = race.state === 'grid' ? .35 + .13 * race.lit : Math.max(0, 1 - (race.raceT || 0) / 14); day.rain.value = race.w ? ss(.02, .25, Math.max(race.w.rain, race.w.film * .6)) : 0; } });
  // lamps: real lights for lamps.js; W: places that are taken
  g.userData = { W, lamps: V.lamps.map(({ f, x, y, z, d, I, cone, soft, reach }) => ({ p: [f.x + x * f.ax + z * f.ox, f.y + y, f.z + x * f.az + z * f.oz], d: [d[0] * f.ax + d[2] * f.ox, d[1], d[0] * f.az + d[2] * f.oz], c: [I, I * .96, I * .88], cone, soft, reach, h: y })), stats: { ms: Math.round(performance.now() - t0), points: V.k.nv, tris: V.k.ni / 3, veil: V.veil.ni / 3, shade: V.shade.i.length / 3, people: V.crowd.n, flags: V.flags.length, blocks: V.blocks } }; return g;
};
