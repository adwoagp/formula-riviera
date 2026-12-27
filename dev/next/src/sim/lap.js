// Perfect lap by calculation: racing line, highest speed at every point, lap time. Used to tune the car against real times and to give the built-in drivers their line and speed.
import { G, clamp, lerp, ss } from './util.js';
import { driveMax, steerFor } from './steer.js';
import { Car, aeroV } from './car.js';
import { Track, smooth, curvature } from './track.js';

const VN = 111; // tables from 0 to 110 m/s
let pad = null; const flat = () => { if (pad) return pad; const n = 240, pts = [], c = v => pts.map(() => v); for (let i = 0; i < n; i++) { const a = i / n * 2 * Math.PI; pts.push([20000 * Math.cos(a), 20000 * Math.sin(a)]); } return pad = new Track({ id: 'pad', pts, y: c(0), hl: c(15000), hr: c(15000), bank: c(0), rough: 0, ds: 60 }); };
/* what the car really does on a flat field: largest steady cornering, braking and pushing at each speed, found by driving it */
export const envelope = (sp, rho, grip) => {
  const T = flat(), h = 1 / 960, sv = [T.rho, T.grip]; T.rho = rho; T.grip = grip; const V = [], A = [], u = { rate: 6, tc: 1, abs: 1 };
  for (let v = 8; v <= 100; v += v < 40 ? 4 : 6) { const C = new Car(T, sp); C.reset(100, 0, v); let best = 0; for (let i = 0; i < 960 * 2.6; i++) { const w = Math.min(1.25, .6 + i / 960 * .32) * 30 * (1 + v * v / 2400) * grip / v; u.del = steerFor(C, w, 14, 1.06); u.brk = 0; u.thr = clamp(.35 + (v - C.vx) * 1.2, 0, 1); C.step(h, u); if (i > 900) best = Math.max(best, Math.min(C.ay, C.r * C.vx)); C.vx = lerp(C.vx, v, .02); } V.push(v); A.push(best); }
  const lat = i => { let k = 0; while (k < V.length - 2 && V[k + 1] < i) k++; return A[k] + (A[k + 1] - A[k]) * (i - V[k]) / (V[k + 1] - V[k]); };
  const bx = new Float64Array(VN); { const C = new Car(T, sp); C.reset(100, 0, 104); u.del = 0; u.thr = 0; u.brk = 1; for (let i = 0; i < 960 * 9 && C.vx > 6; i++) { C.step(h, u); if (i > 200) bx[Math.min(VN - 1, Math.round(C.vx))] = -C.ax - C.drag / C.mass; } for (let i = 0; i < 8; i++) bx[i] = bx[8]; let q = bx[8]; for (let i = 0; i < VN; i++) { if (!bx[i]) bx[i] = q; q = bx[i]; } }
  [T.rho, T.grip] = sv; return { ay: Float64Array.from({ length: VN }, (_, i) => lat(i)), bx };
};
/* env: finished result of envelope() from the circuit file (thousandths), saves about half a second per circuit */
export const packEnv = e => [Array.from(e.ay, v => Math.round(v * 1000)), Array.from(e.bx, v => Math.round(v * 1000))], GRIPS = [1, .82, .66];
export const tables = (sp, rho, grip, env) => {
  const m = sp.m + sp.fuel, e = env ? { ay: Float64Array.from(env[0], v => v / 1000), bx: Float64Array.from(env[1], v => v / 1000) } : envelope(sp, rho, grip), t = { ay: e.ay, bx: e.bx, dr: [], cd: .5 * rho * sp.CdA / m, cl: Float64Array.from({ length: VN }, (_, v) => .5 * rho * sp.ClA * aeroV(v) * v * v / m), rho, grip, sp };
  const P = (sp.Pice + sp.Pers) * sp.eff * (sp.pw ?? .985);
  for (let p = 0; p <= 10; p++) { const a = new Float64Array(VN); for (let v = 0; v < VN; v++) a[v] = driveMax(sp, Math.max(v, 3), G, rho, grip, p / 10, P); t.dr.push(a); }
  t.P = P / m; return t;
};
const tab = (a, v) => { v = clamp(v, 0, VN - 1.001); const i = v | 0; return a[i] + (a[i + 1] - a[i]) * (v - i); };

/* speed at every sample for the path with curvature k. drs: array of 0/1 (open wing allowed) */
export const speedProfile = (T, t, k, out, opt = {}) => {
  const N = T.N, DS = opt.ds || T.DS, v = out || new Float64Array(N), sp = t.sp, n1 = 1 - sp.n, { bank, slope, kv } = T, vtop = opt.vtop || 105, use = opt.use ?? 1, drs = opt.drs, lim = opt.lim || null;
  for (let i = 0; i < N; i++) {
    const K = Math.abs(k[i]) + 1e-7, b = -bank[i] * Math.sign(k[i]), sb = b / Math.sqrt(1 + b * b); let x = vtop; // b > 0: banked the helpful way
    for (let it = 0; it < 24; it++) { const an = Math.max(2, G + kv[i] * x * x + x * x * K * sb), f = Math.pow((an + tab(t.cl, x)) / (G + tab(t.cl, x)), n1), ay = tab(t.ay, x) * use * f + G * sb, y = Math.sqrt(Math.max(1, ay) / K); if (y >= x) break; x = lerp(x, y, .75); if (x - y < .02) break; }
    v[i] = x; if (lim) v[i] = Math.min(v[i], lim[i]);
  }
  const vc = opt.vc || (opt.vc = new Float64Array(N)); vc.set(v);
  let i0 = 0; for (let i = 1; i < N; i++) if (v[i] < v[i0]) i0 = i;
  const part = (i, x, an) => { const K = Math.abs(k[i]), f = Math.pow((an + tab(t.cl, x)) / (G + tab(t.cl, x)), n1), b = -bank[i] * Math.sign(k[i]); return clamp((x * x * K - G * b) / (tab(t.ay, x) * f), 0, 1); };
  // forwards: engine
  for (let q = 0; q < N; q++) {
    const i = (i0 + q) % N, j = (i + 1) % N, x = v[i], an = Math.max(2, G + kv[i] * x * x), p = part(i, x, an), pi = Math.min(9, p * 10 | 0), a = lerp(tab(t.dr[pi], x), tab(t.dr[pi + 1], x), p * 10 - pi), D = drs && drs[i];
    const ax = Math.min(a, t.P / Math.max(x, 5)) - t.cd * x * x * (D ? sp.drsCd : 1) - .13 - G * slope[i] - p * .09 * tab(t.ay, x) * .6; const w = Math.sqrt(Math.max(1, x * x + 2 * ax * DS)); if (w < v[j]) v[j] = w;
  }
  // backwards: brakes
  const bk = opt.brk ?? .97;
  for (let q = N - 1; q >= -40; q--) {
    const i = (i0 + q + N) % N, j = (i + 1) % N, x = v[j], an = Math.max(2, G + kv[i] * x * x), p = part(j, x, an), f = Math.pow((an + tab(t.cl, x)) / (G + tab(t.cl, x)), n1); const ax = tab(t.bx, x) * f * bk * Math.sqrt(Math.max(.0, 1 - p * p)) + t.cd * x * x + .13 + G * slope[i]; const w = Math.sqrt(x * x + 2 * ax * DS); if (w < v[i]) v[i] = w;
  }
  let time = 0; for (let i = 0; i < N; i++) time += 2 * DS / (v[i] + v[(i + 1) % N]); out && (out.time = time); opt.time = time; return v;
};

/* path = centre line + lat; its curvature per metre of track and the length factor */
export const pathOf = (T, lat, o) => {
  const { N, cx, cz, tx, tz } = T; for (let i = 0; i < N; i++) { o.x[i] = cx[i] - tz[i] * lat[i]; o.z[i] = cz[i] + tx[i] * lat[i]; }
  curvature(o.x, o.z, 2, o.k); smooth(o.k, 1, 2); let L = 0; for (let i = 0; i < N; i++) { const j = (i + 1) % N, d = Math.hypot(o.x[j] - o.x[i], o.z[j] - o.z[i]); o.d[i] = d; L += d; } o.L = L; return o;
};
/* lanes are stored in millimetres at every second sample; between them runs an even curve, so that their curvature has no false waves */
export const packLane = (T, lat) => { const M = Math.round(T.N / 2); return Array.from({ length: M }, (_, i) => { const u = i * T.N / M, j = Math.floor(u), f = u - j; return Math.round((lat[j] * (1 - f) + lat[(j + 1) % T.N] * f) * 1000); }); };
export const laneOf = (T, a) => { const M = a.length, b = new Float64Array(T.N); for (let i = 0; i < T.N; i++) { const u = i / T.N * M, j = Math.floor(u), f = u - j, p = a[(j - 1 + M) % M], q = a[j % M], r = a[(j + 1) % M], s = a[(j + 2) % M]; b[i] = (q + .5 * f * (r - p + f * (2 * p - 5 * q + 4 * r - s + f * (3 * (q - r) + s - p)))) / 1000; } return smooth(b, 1, 1); };
export const newPath = N => ({ x: new Float64Array(N), z: new Float64Array(N), k: new Float64Array(N), d: new Float64Array(N) });
export const lapTime = (T, t, lat, o, v, opt) => { pathOf(T, lat, o); opt.ds = o.L / T.N; speedProfile(T, t, o.k, v, opt); return opt.time; };

/* racing line. First the smoothest path within the road (least curvature), then small moves of single stretches that make the lap faster */
export const racingLine = (T, t, { edge = .9, sweeps = 5, opt = {} } = {}) => {
  const { N, cx, cz, tx, tz } = T, at = T.at, lo = new Float64Array(N), hi = new Float64Array(N), lat = new Float64Array(N), px = new Float64Array(N), pz = new Float64Array(N);
  // the middle of the car may come this close to the white line: half a car width inside it, more where there is a kerb
  for (let i = 0; i < N; i++) { lo[i] = -(T.hl[i] - (T.kerbL[i] ? edge - .55 : edge + .25)); hi[i] = T.hr[i] - (T.kerbR[i] ? edge - .55 : edge + .25); }
  for (const st of [48, 24, 12, 6, 3, 2]) for (let q = 0; q < 320; q++) {
    for (let i = 0; i < N; i++) { px[i] = cx[i] - tz[i] * lat[i]; pz[i] = cz[i] + tx[i] * lat[i]; }
    for (let i = 0; i < N; i++) { const a = at(i - st), b = at(i + st), c = at(i - 2 * st), d = at(i + 2 * st), qx = (4 * (px[a] + px[b]) - px[c] - px[d]) / 6 - px[i], qz = (4 * (pz[a] + pz[b]) - pz[c] - pz[d]) / 6 - pz[i]; lat[i] = clamp(lat[i] + .7 * (-tz[i] * qx + tx[i] * qz), lo[i], hi[i]); }
  }
  smooth(lat, 3, 2); for (let i = 0; i < N; i++) lat[i] = clamp(lat[i], lo[i], hi[i]);
  const o = newPath(N), v = new Float64Array(N), o2 = { ...opt }; let best = lapTime(T, t, lat, o, v, o2); const first = best, tr = new Float64Array(N);
  // moves: a smooth bump of width w at place c, tried in both directions
  let amp = .8;
  for (let s = 0; s < sweeps; s++) {
    let gain = 0;
    for (const w of [60, 30, 16]) for (let c = 0; c < N; c += w >> 1) {
      let done = false; for (const sg of [1, -1]) { if (done) break; for (let tries = 0; tries < 6; tries++) { tr.set(lat); for (let j = -w; j <= w; j++) { const i = at(c + j), b = Math.cos(j / w * Math.PI / 2) ** 2; tr[i] = clamp(tr[i] + sg * amp * b, lo[i], hi[i]); } const tm = lapTime(T, t, tr, o, v, o2); if (tm < best - 1e-5) { gain += best - tm; best = tm; lat.set(tr); done = true; } else break; } }
    }
    amp *= gain < .02 ? .45 : .75; if (amp < .04) break;
  }
  lapTime(T, t, lat, o, v, o2); return { lat, time: best, first, v, path: o, opt: o2 };
};
