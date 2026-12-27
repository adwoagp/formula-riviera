// The circuit as the simulation sees it. x = east, z = south, y = up. s runs along the centre line, lat is metres to the right of it.
// Heading psi: forward = (sin psi, cos psi), right = (-cos psi, sin psi). Curvature and yaw rate are positive to the right.
// bank: height gained per metre to the right. kv: vertical curvature, positive in a dip.
import { clamp, lerp, wrapA, noise1, ss } from './util.js';

export const DS0 = 2; // spacing of the samples, about 2 m

/* closed cubic spline through points, resampled evenly. pts: [[x,z],...]; extra: arrays of numbers per point, carried along */
export const resample = (pts, extra, ds) => {
  const n = pts.length, x = pts.map(p => p[0]), z = pts.map(p => p[1]);
  const spl = v => { // periodic cubic spline, chord length parameter
    const h = new Float64Array(n), a = new Float64Array(n), m = new Float64Array(n);
    for (let i = 0; i < n; i++) h[i] = Math.hypot(x[(i + 1) % n] - x[i], z[(i + 1) % n] - z[i]);
    for (let i = 0; i < n; i++) { const p = (i + n - 1) % n, q = (i + 1) % n; a[i] = 6 * ((v[q] - v[i]) / h[i] - (v[i] - v[p]) / h[p]); }
    for (let k = 0; k < 60; k++) for (let i = 0; i < n; i++) { const p = (i + n - 1) % n, q = (i + 1) % n; m[i] = (a[i] - h[p] * m[p] - h[i] * m[q]) / (2 * (h[p] + h[i])); }
    return { h, m, at: (i, t) => { const q = (i + 1) % n, H = h[i], u = t * H, w = H - u; return (m[i] * w * w * w + m[q] * u * u * u) / (6 * H) + (v[i] / H - m[i] * H / 6) * w + (v[q] / H - m[q] * H / 6) * u; } };
  };
  const sx = spl(x), sz = spl(z), ex = extra.map(spl), M = 16, cum = [0], ref = [];
  let px = x[0], pz = z[0], L = 0;
  for (let i = 0; i < n; i++) for (let k = 1; k <= M; k++) { const X = sx.at(i, k / M), Z = sz.at(i, k / M); L += Math.hypot(X - px, Z - pz); px = X; pz = Z; cum.push(L); ref.push([i, k / M]); }
  const N = Math.round(L / ds), out = { N, L, DS: L / N, x: new Float64Array(N), z: new Float64Array(N), ex: extra.map(() => new Float64Array(N)) };
  let j = 0;
  for (let i = 0; i < N; i++) { const s = i * L / N; while (cum[j + 1] < s) j++; const f = (s - cum[j]) / (cum[j + 1] - cum[j] || 1), u = j + f, seg = Math.min(n - 1, Math.floor(u / M)), t = u / M - seg; out.x[i] = sx.at(seg, t); out.z[i] = sz.at(seg, t); ex.forEach((e, q) => out.ex[q][i] = e.at(seg, t)); }
  return out;
};

export const smooth = (a, r, n = 1) => { const N = a.length; for (let q = 0; q < n; q++) { let s = 0; const b = a.slice(); for (let j = -r; j <= r; j++) s += b[(j + N) % N]; for (let i = 0; i < N; i++) { a[i] = s / (2 * r + 1); s += b[(i + r + 1) % N] - b[(i - r + N) % N]; } } return a; };
export const curvature = (x, z, g, out) => { const N = x.length; for (let i = 0; i < N; i++) { const a = (i - g + N) % N, b = (i + g) % N, x1 = x[i] - x[a], z1 = z[i] - z[a], x2 = x[b] - x[i], z2 = z[b] - z[i]; out[i] = wrapA(Math.atan2(x1, z1) - Math.atan2(x2, z2)) / ((Math.hypot(x1, z1) + Math.hypot(x2, z2)) / 2); } return out; };

/* def: { id, pts:[[x,z]..], y:[..], hl:[..], hr:[..], bank:[..], line?, rough?, grip? }, hl / hr = metres from the centre line to the left / right white line */
export class Track {
  constructor(def) {
    this.def = def; this.id = def.id;
    const R = resample(def.pts, [def.y, def.hl, def.hr, def.bank], def.ds || DS0), N = this.N = R.N, F = () => new Float64Array(N);
    this.L = R.L; this.DS = R.DS; this.cx = R.x; this.cz = R.z; this.cy = R.ex[0]; this.hl = R.ex[1]; this.hr = R.ex[2]; this.bank = R.ex[3];
    this.tx = F(); this.tz = F(); this.kap = F(); this.slope = F(); this.kv = F(); this.line = F(); this.lk = F(); this.prof = F();
    const at = this.at = i => ((i % N) + N) % N, { cx, cz, cy, tx, tz, DS } = this;
    for (let i = 0; i < N; i++) { const a = at(i - 1), b = at(i + 1), dx = cx[b] - cx[a], dz = cz[b] - cz[a], l = Math.hypot(dx, dz); tx[i] = dx / l; tz[i] = dz / l; this.slope[i] = (cy[b] - cy[a]) / (2 * DS); }
    curvature(cx, cz, 2, this.kap); smooth(this.kap, 1, 2);
    { const w = 5; for (let i = 0; i < N; i++) this.kv[i] = (cy[at(i + w)] - 2 * cy[i] + cy[at(i - w)]) / (w * w * DS * DS); smooth(this.kv, 3, 2); }
    this.rough = def.rough ?? 1; this.grip = def.grip ?? 1; this.rho = def.rho ?? 1.18;
    this.kerbL = def.kerbL || new Uint8Array(N); this.kerbR = def.kerbR || new Uint8Array(N);
    this.wallL = def.wallL || null; this.wallR = def.wallR || null; this.paved = def.paved || 0;
  }
  samp(a, s) { const u = s / this.DS, i = Math.floor(u), N = this.N, k = ((i % N) + N) % N, q = k + 1 === N ? 0 : k + 1; return a[k] + (a[q] - a[k]) * (u - i); }
  /* point of the road surface at (s, lat) */
  place(s, lat, o = {}) { let ax = this.samp(this.tx, s), az = this.samp(this.tz, s); const l = Math.hypot(ax, az); ax /= l; az /= l; o.tx = ax; o.tz = az; o.bank = this.samp(this.bank, s); o.slope = this.samp(this.slope, s); o.x = this.samp(this.cx, s) - az * lat; o.z = this.samp(this.cz, s) + ax * lat; o.y = this.samp(this.cy, s) + lat * o.bank; o.s = s; o.lat = lat; return o; }
  /* nearest place on the centre line; h = index to start from, r = how far to look */
  proj(x, z, h, o = {}, r = 10) {
    const { cx, cz, tx, tz, N, DS } = this; let bi = 0, bd = 1e18;
    for (let j = -r; j <= r; j++) { let i = h + j; i = i < 0 ? i + N : i >= N ? i - N : i; const a = x - cx[i], b = z - cz[i], d = a * a + b * b; if (d < bd) { bd = d; bi = i; } }
    if (bi !== h && r < N / 2 && (bi === (h - r + N) % N || bi === (h + r) % N)) return this.proj(x, z, bi, o, r); // still getting closer: go on from there
    let f = ((x - cx[bi]) * tx[bi] + (z - cz[bi]) * tz[bi]) / DS; if (f < 0) { bi = bi ? bi - 1 : N - 1; f += 1; } f = clamp(f, 0, 1); const j = bi + 1 === N ? 0 : bi + 1;
    const X = lerp(cx[bi], cx[j], f), Z = lerp(cz[bi], cz[j], f); let ax = lerp(tx[bi], tx[j], f), az = lerp(tz[bi], tz[j], f); const l = Math.hypot(ax, az); ax /= l; az /= l;
    o.i = bi; o.f = f; o.s = (bi + f) * DS; o.tx = ax; o.tz = az; o.lat = -(x - X) * az + (z - Z) * ax; return o;
  }
  /* what lies under a tyre at (s, lat): o.h = height above the smooth road plane (m), o.g = grip factor, o.t = 0 road, 1 kerb, 2 run-off tarmac, 3 grass, 4 gravel, o.r = roughness for sound and shaking */
  surface(s, lat, o) {
    const u = s / this.DS, N = this.N; let i = Math.floor(u); const f = u - i; i = ((i % N) + N) % N; const j = i + 1 === N ? 0 : i + 1;
    const right = lat > 0, w = right ? lerp(this.hr[i], this.hr[j], f) : lerp(this.hl[i], this.hl[j], f), out = (right ? lat : -lat) - w, kb = (right ? this.kerbR : this.kerbL)[i];
    const q = this.rough, y0 = lat * .7 + 40;
    // bumps of the tarmac: long waves, shorter ones and a fine grain, different under each wheel but related across the car
    let h = q * (.0052 * noise1(s / 11 + .31 * y0 / 11, 1) + .0021 * noise1(s / 3.1 + y0 * .23, 2) + .0007 * noise1(s / .83 + y0 * 1.7, 3)), g = this.grip, t = 0, r = .12 * q;
    if (out > 0) {
      if (kb && out < 1.6) { t = 1; const e = clamp(out / .9, 0, 1); h += e * .038 + (.006 + .008 * e) * Math.sin(s * 11.4); g *= .97; r = .75; }
      else if (this.paved || out < (kb ? 3.2 : .9)) { t = 2; h += kb ? .02 * ss(3.2, 1.6, out) : 0; g *= .96; r = .2; }
      else { t = 3; const e = ss(0, 1.5, out - (kb ? 3.2 : .9)); h += -.02 + .014 * noise1(s / 2.3 + y0, 5) * e + .007 * noise1(s / .7 + y0 * 2, 6); g *= lerp(.8, .52, e); r = .9; }
    }
    o.h = h; o.g = g; o.t = t; o.r = r; o.out = out; return o;
  }
}
