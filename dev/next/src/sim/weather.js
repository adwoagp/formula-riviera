// Water on the road. film = how wet the tarmac is everywhere (0 dry, .3 damp, 1 streaming), line = how far the cars have dried the racing line.
import { clamp, lerp, ss, damp, noise1 } from './util.js';
export const TYRES = { S: { n: 'Soft', col: '#e8342c' }, M: { n: 'Medium', col: '#f2c21b' }, H: { n: 'Hard', col: '#f1efe9' }, I: { n: 'Intermediate', col: '#2fa84f' }, W: { n: 'Wet', col: '#2b7de0' } };
/* grip of a tyre against its dry best, by film of water. Real laps: about 1.12 x the dry time on a damp track, 1.17 in rain, 1.23 in heavy rain */
const G = { slick: [[0, 1], [.05, .90], [.15, .74], [.35, .55], [1, .36], [2, .25]], I: [[0, .90], [.08, .90], [.2, .865], [.5, .805], [.8, .74], [1.2, .62], [2, .45]], W: [[0, .82], [.1, .82], [.3, .805], [.6, .775], [1, .715], [1.5, .65], [2, .59]] };
const tab = (t, x) => { for (let i = 1; i < t.length; i++) if (x < t[i][0]) return lerp(t[i - 1][1], t[i][1], (x - t[i - 1][0]) / (t[i][0] - t[i - 1][0])); return t[t.length - 1][1]; };
export const tyreGrip = (tyre, film) => tab(G[tyre] || G.slick, film);

export class Weather {
  /* kind: dry, light, heavy, change. map: { N, M, a: Uint8Array } puddle depth 0..255 over (s, lat -10..10 m) */
  constructor(T, kind = 'dry', map = null) { this.T = T; this.kind = kind; this.map = map; this.t = 0; const k = { dry: [0, 0], light: [.35, .42], heavy: [1, 1.0], change: [.55, .5] }[kind] || [0, 0]; this.rain = k[0]; this.film = k[1]; this.pud = kind === 'heavy' ? 1 : kind === 'light' ? .45 : kind === 'change' ? .6 : 0; this.line = 0; this.phase = 0; this.seed = 1; }
  /* cars: how many run on the racing line (they dry it) */
  step(h, cars = 1) { this.t += h; if (this.kind === 'dry') return; let want = this.kind === 'light' ? .30 + .12 * noise1(this.t / 40, 3) : this.kind === 'heavy' ? .92 + .14 * noise1(this.t / 30, 4) : .55 * ss(95, 40, this.t) + 0;
    this.rain = damp(this.rain, clamp(want, 0, 1.2), .12, h); const goal = this.rain > .02 ? .16 + this.rain * .86 : 0; this.film = this.film < goal ? damp(this.film, goal, .05, h) : Math.max(goal, this.film - h * (.0022 + .0016 * (1 - this.rain))); this.pud = damp(this.pud, clamp(this.rain * 1.15, 0, 1), this.rain > this.pud ? .03 : .006, h);
    this.line = clamp(this.line + h * (cars * .0011 * (1 - this.rain * 1.6) - this.rain * .02), 0, 1); }
  puddle(s, lat) { const m = this.map; if (!m || !this.pud) return 0; const N = m.N, M = m.M, u = s / this.T.L * N, v = (lat + 10) / 20 * (M - 1); if (v < 0 || v > M - 1) return 0; const i = Math.floor(u), f = u - i, j = Math.min(M - 2, Math.floor(v)), g = v - j, a = ((i % N) + N) % N, b = (a + 1) % N, A = m.a; const d = lerp(lerp(A[a * M + j], A[b * M + j], f), lerp(A[a * M + j + 1], A[b * M + j + 1], f), g) / 255; return Math.max(0, d - (1 - this.pud) * .75); }
  /* water under a tyre at (s, lat), lineD = distance from the racing line */
  filmAt(s, lat, lineD) { const on = ss(1.9, .7, Math.abs(lineD)); return this.film * (1 - .94 * this.line * on); }
}
/* where water stands: hollows across and along the road, chosen by the shape of the circuit and a fixed pattern */
export const puddleMap = T => { const N = Math.min(8192, Math.round(T.L)), M = 41, a = new Uint8Array(N * M); for (let i = 0; i < N; i++) { const s = i / N * T.L, sl = Math.abs(T.samp(T.slope, s)), bk = Math.abs(T.samp(T.bank, s)), kv = T.samp(T.kv, s), flat = ss(.05, .008, sl) * ss(.05, .01, bk) * .6 + ss(.0002, .0014, kv) * .6; for (let j = 0; j < M; j++) { const lat = j / (M - 1) * 20 - 10, n = noise1(s / 23 + 9, 11) * .5 + noise1(s / 9 + lat * .35, 12) * .35 + noise1(s / 3.4 + lat * 1.1, 13) * .2 + noise1(lat / 2.1 + s / 60, 14) * .35, hw = lat < 0 ? T.samp(T.hl, s) : T.samp(T.hr, s), edge = ss(2.6, .3, hw - Math.abs(lat)) * .32; a[i * M + j] = 255 * clamp((n + edge + flat * .55 - .42) * 1.7, 0, 1); } } return { N, M, a }; };
