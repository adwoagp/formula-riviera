// The car: a stiffly sprung body on four tyres, driven by a hybrid V6 through eight gears. All numbers in SI units.
// Body axes: forward, right. Yaw rate, steering and side force are positive to the right.
import { PI, G, clamp, lerp, ss, damp, sign } from './util.js';

/* A car of the 2025 rules in qualifying trim. Values marked (fit) were adjusted against real lap and speed figures, see tests/laps.js */
export const SPEC = {
  m: 800, fuel: 8,               // rules minimum with driver, plus fuel for a flying lap
  a: 1.96, b: 1.64,              // front and rear axle to the centre of mass: 45.6 % of the weight on the front
  tf: 1.62, tr: 1.56, h: .29,    // track widths, height of the centre of mass
  k2: 1.42, Ix: 140, Iy: 900,    // yaw inertia per kg, roll and pitch inertia
  R: .36, Iw: [1.1, 1.1, 2.4, 2.4],
  kf: 190e3, kr: 185e3, cf: 4300, cr: 4300, arbF: 40e3, arbR: 60e3,
  muY: 2.02, muX: 1.80, Fz0: 2000, n: .105,   // grip of a tyre at 2 kN and how it falls with load (fit)
  rearMu: 1.055,                 // the rear tyres are wider
  apF: .088, apR: .080, kp: .085, C: 1.45,    // slip angle and slip ratio of the best grip, shape of the curve after it
  relax: .28,                    // metres a tyre rolls until its side force has built up
  ClA: 8.0, CdA: 1.45, aeroF: .447,           // downforce and drag area at medium speed (fit, per circuit), share on the front axle
  drsCd: .83, drsCl: .84,        // open rear wing: 17 % less drag
  Pice: 555e3, Pers: 120e3, eff: .965, Tmax: 5200, // power at the crank, electric power, losses, wheel torque limit per wheel
  bias: .565, brkMax: 34e3,      // brake balance, largest brake force (what a leg can press)
  top: [27.7, 35.7, 45.3, 55, 63.7, 73.3, 83.3, 94], rpmMax: 12000, rpmUp: 12250, rpmDown: 11300,   // road speed of each gear at 12,000 rpm, from telemetry
};
export const BB = Math.tan(PI / 2 / SPEC.C);
/* tyre curve: 1 at slip 1, 0.9 at slip 3 */
const curve0 = x => Math.sin(SPEC.C * Math.atan(BB * x)), CN = 4096, CT = new Float64Array(CN + 2).map((_, i) => curve0(i / 256)), MT = new Float64Array(2050).map((_, i) => Math.pow(Math.max(i * 8, 300), -SPEC.n)); // tables: the same numbers, much faster
export const curve = x => { const u = Math.abs(x) * 256; if (u >= CN) return curve0(x); const i = u | 0, y = CT[i] + (CT[i + 1] - CT[i]) * (u - i); return x < 0 ? -y : y; };
/* how much of the grip is used, as one feels it: grows evenly with the side force (.6 of the force = .6) up to 1, above that the tyre slides */
export const felt = x => x >= 1 ? x : curve(x);
export const curveInv = u => { const a = Math.min(Math.abs(u), .985); return sign(u) * (Math.tan(Math.asin(a) / SPEC.C) / BB + Math.max(0, Math.abs(u) - .985) * 2.2); };
export const muAt = (sp, Fz) => { if (Fz <= 0) return 0; const k = sp.muK || (sp.muK = Math.pow(sp.Fz0, sp.n)); if (sp.n !== SPEC.n || Fz >= 16000) return Math.pow(Math.max(Fz, 300), -sp.n) * k; const u = Math.max(Fz, 300) / 8, i = u | 0; return (MT[i] + (MT[i + 1] - MT[i]) * (u - i)) * k; };

/* the floor works best at medium speed; at the top the car sits so low that it gains no more */
export const aeroV = v => 1 - .30 * ss(56, 92, v);
const NW = 4, sx = [1, 1, -1, -1], sy = [-1, 1, -1, 1]; // front left, front right, rear left, rear right

export class Car {
  constructor(track, spec) {
    this.sp = { ...SPEC, ...spec }; this.tk = track; this.o = {}; this.w = [0, 1, 2, 3].map(() => ({ h: 0, hd: 0, Fz: 2000, om: 0, a: 0, k: 0, Fx: 0, Fy: 0, xs: 0, g: 1, t: 0, r: 0, out: 0, x: 0, y: 0 }));
    this.q = {}; this.reset(0, 0, 0);
  }
  get mass() { return this.sp.m + this.sp.fuel; }
  reset(s, lat, v, e = 0) { // e: direction relative to the road, positive to the right
    const p = this.tk.place(s, lat, this.q); this.x = p.x; this.z = p.z; this.psi = Math.atan2(p.tx, p.tz) - e; this.vx = v; this.vy = 0; this.r = 0; this.ax = this.ay = 0; this.axf = this.ayf = 0;
    this.zb = -.011; this.zd = this.th = this.thd = this.ph = this.phd = 0; this.del = 0; this.gear = 1; this.shift = 0; this.rpm = 4000; this.ers = 1; this.s = s; this.lat = lat; this.i = this.tk.at(Math.floor(s / this.tk.DS)); this.slip = 0; this.under = 0; this.over = 0; this.xf = this.xr = 0; this.dist = s; this.off = 0; this.an = G; this.wallHit = 0; this.dl = { t: 0, F: 0 };
    for (const w of this.w) { w.om = v / this.sp.R; w.h = w.hd = 0; w.a = w.k = 0; w.Fz = this.mass * G / 4; w.first = 1; }
    while (this.gear < 8 && v > this.sp.top[this.gear - 1] * .97) this.gear++;
    this.tk.proj(this.x, this.z, this.i, this.o, 6); return this;
  }
  /* one step of h seconds. u: { del: wanted front wheel angle, thr, brk: 0..1, drs: 0/1, ers: 0..1 share of electric power, tc, abs: 0..1 strength of the helps, yaw: helping yaw moment per kg m2, tow: 0..1, dirty: 0..1, rate: largest steering speed } */
  step(h, u) {
    const sp = this.sp, T = this.tk, o = this.o, m = sp.m + sp.fuel, W = this.w, { a, b } = sp;
    T.proj(this.x, this.z, this.i, o, 3); this.i = o.i;
    const sp_ = Math.sin(this.psi), cp = Math.cos(this.psi), ef = sp_ * o.tx + cp * o.tz, er = -cp * o.tx + sp_ * o.tz; // along-track parts of the forward and right directions
    const fl = -sp_ * o.tz + cp * o.tx, rl = cp * o.tz + sp_ * o.tx; // sideways parts of forward and right
    const bank = T.samp(T.bank, o.s), slope = T.samp(T.slope, o.s), kv = T.samp(T.kv, o.s);
    const v = Math.hypot(this.vx, this.vy), q = .5 * T.rho * v * v;
    // gravity along the road surface, and the load it leaves on the tyres
    const gF = -G * (slope * ef + bank * fl), gR = -G * (slope * er + bank * rl), cb = 1 / Math.sqrt(1 + bank * bank + slope * slope);
    const aR = this.ay * (rl); // sideways acceleration across the road
    const an = this.an = Math.max(.5, G * cb + kv * v * v * ef * ef - aR * bank * cb);
    const dirty = u.dirty || 0, tow = u.tow || 0, drs = this.drsv = damp(this.drsv || 0, u.drs ? 1 : 0, 14, h);
    const Cl = sp.ClA * aeroV(v) * lerp(1, sp.drsCl, drs) * (1 - .20 * dirty) * (u.dmgCl ?? 1), Cd = sp.CdA * lerp(1, sp.drsCd, drs) * (1 - .30 * tow) * (u.dmgCd ?? 1);
    const DF = q * Cl, bf = sp.aeroF + .05 * drs - .03 * dirty, DFf = DF * bf, DFr = DF - DFf, drag = q * Cd;
    // steering rack
    const rate = u.rate || 3.4; this.del += clamp(u.del - this.del, -rate * h, rate * h);
    const cd = Math.cos(this.del), sd = Math.sin(this.del);
    // brakes and engine
    const Fz = W, topv = sp.top[this.gear - 1], omR = (W[2].om + W[3].om) / 2; let rpm = omR * sp.R / topv * sp.rpmMax; this.rpm = Math.max(4000, rpm);
    if (this.shift > 0) this.shift -= h;
    else if (rpm > sp.rpmUp && this.gear < 8 && this.vx > 5) { this.gear++; this.shift = .035; this.shiftDir = 1; }
    else if (this.gear > 1 && this.vx * 1 / sp.top[this.gear - 2] * sp.rpmMax < (u.brk > .1 ? sp.rpmDown : 9300)) { this.gear--; this.shift = u.brk > .1 ? .05 : .035; this.shiftDir = -1; }
    const rp = Math.max(rpm, 5200) / 10500, ice = sp.Pice * Math.min(1, rp * (1.06 - .06 * rp)) * (rpm > 13200 ? 0 : 1), el = sp.Pers * (u.ers ?? 1) * (this.ers > 0 ? 1 : 0);
    let Fe = u.thr > 0 ? u.thr * Math.min((ice + el) * sp.eff / Math.max(omR * sp.R, 4), 2 * sp.Tmax / sp.R) * (this.shift > 0 && this.shiftDir > 0 ? .55 : 1) : 0;
    if (u.thr < .05 && this.vx > 3) Fe -= m * (u.brk > .05 ? 1.2 : 2.6) * ss(3, 20, this.vx); // engine drag and harvesting
    this.power = Fe * this.vx;
    let sFx = 0, sFy = 0, sMz = 0, sFz = 0, sMy = 0, sMx = 0, roll = 0; const vsf = Math.max(Math.abs(this.vx), 2.5);
    const aps = lerp(1.06, .88, ss(25, 80, v)), rx = sp.muX / sp.muY;
    // traction help: the engine may use what the side force leaves of the rear tyres, and less when a wheel starts to spin
    if (Fe > 0 && u.tc > 0) {
      let lim = 0; const top = lerp(1.5, .97, u.tc); for (let i = 2; i < 4; i++) { const w = W[i], xa = Math.abs(w.a) / (sp.apR * aps); lim += (w.mu || 0) * w.Fz * rx * Math.sqrt(Math.max(.012, top * top - xa * xa)); }
      const sl = Math.max(W[2].k, W[3].k) / sp.kp, st = lerp(2.2, 1.05, u.tc); this.tcOn = Fe > lim ? 1 : 0; Fe = Math.min(Fe, lim); if (sl > st) { Fe *= Math.max(0, 1 - (sl - st) * 2); this.tcOn = 1; }
    } else this.tcOn = 0;
    const Fb = u.brk * sp.brkMax, vdiff = clamp((W[3].om - W[2].om) * 160, -900, 900) / sp.R; // limited slip differential
    let fxT = 0;
    for (let i = 0; i < NW; i++) {
      const w = W[i], X = sx[i] > 0 ? a : -b, Y = sy[i] * (sx[i] > 0 ? sp.tf : sp.tr) / 2, front = i < 2;
      const ws = o.s + X * ef + Y * er, wl = o.lat + X * fl + Y * rl, h0 = w.h; T.surface(ws, wl, w); if (w.first) { w.first = 0; w.hd = 0; } else w.hd = lerp(w.hd, clamp((w.h - h0) / h, -4, 4), .35); w.s = ws; w.lat = wl;
      // vertical: tyre and spring in a row, with damper
      const hb = this.zb + X * this.th - Y * this.ph, hbd = this.zd + X * this.thd - Y * this.phd, k = front ? sp.kf : sp.kr, c = front ? sp.cf : sp.cr;
      const sq = w.h - hb; let N = k * sq + c * (w.hd - hbd) + sy[i] * (front ? sp.arbF : sp.arbR) * this.ph + (sq > .055 ? (sq - .055) * 700e3 : 0); N = clamp(N, 0, 45000); /* the last part: bump stops */ w.Fz = lerp(w.Fz, N, .5); N = w.Fz;
      // slip
      const vx = this.vx - this.r * Y, vy = this.vy + this.r * X, wx = front ? vx * cd + vy * sd : vx, wy = front ? -vx * sd + vy * cd : vy;
      const aS = -Math.atan2(wy, Math.max(Math.abs(wx), 1.2)), va = Math.max(Math.abs(wx), 3), k1 = va / sp.relax * h; w.a = (w.a + aS * k1) / (1 + k1);
      const ap = (front ? sp.apF : sp.apR) * aps, mu = w.mu = sp.muY * w.g * (front ? 1 : sp.rearMu) * muAt(sp, N) * (u.grip ?? 1);
      // wheel spin: solved implicitly, because a tyre holds the wheel very firmly
      const Rv = w.om * sp.R, vs = Math.max(Math.abs(wx), 4); let kap = (Rv - wx) / vs; const xa = Math.tan(w.a) / ap; let xk = kap / sp.kp, x = Math.hypot(xa, xk) || 1e-6, f = curve(x) * mu * N, Fx = f * xk / x * rx, stiff = (x < 1.2 ? curve(x) / x : curve(x) / (x * 1.6)) * mu * N * rx / sp.kp; // dFx/dkappa, never negative
      let Td = 0; if (!front) Td = Fe / 2 * sp.R + (i === 2 ? 1 : -1) * vdiff * sp.R;
      let Bf = Fb * (front ? sp.bias : 1 - sp.bias) / 2; if (u.abs > 0 && Bf > 0) { const x1 = Math.abs(w.a) / ap, top = lerp(1.35, .97, u.abs); Bf = Math.min(Bf, mu * rx * N * Math.sqrt(Math.max(.015, top * top - x1 * x1))); if (kap < -sp.kp * 1.1) Bf *= Math.max(0, 1 - (-kap / sp.kp - 1.1) * 2); }
      const Tb = Bf * sp.R, rr = N * (w.t === 3 ? .075 + .0006 * v : w.t === 4 ? .28 : .0125) * sp.R;
      const T0 = Td - Fx * sp.R - rr * sign(w.om), I = sp.Iw[i], den = 1 + h * stiff * sp.R * sp.R / (I * vs); let om = w.om + h * T0 / I / den; const dB = h * Tb / I / den; om = Math.abs(om) <= dB ? 0 : om - sign(om) * dB; w.om = om;
      kap = (om * sp.R - wx) / vs; xk = kap / sp.kp; x = Math.hypot(xa, xk) || 1e-6; f = curve(x) * mu * N; Fx = f * xk / x * rx; let Fy = f * xa / x;
      if (Math.abs(this.vx) < 2) { const l = ss(0, 2, Math.abs(this.vx)); Fy *= l; }
      w.k = kap; w.xs = x; w.Fx = Fx; w.Fy = Fy;
      const Bx = front ? Fx * cd - Fy * sd : Fx, By = front ? Fx * sd + Fy * cd : Fy;
      sFx += Bx; sFy += By; sMz += By * X - Bx * Y; sFz += N; sMy += N * X; sMx += N * Y; roll += w.t >= 3 ? 1 : 0; fxT += Fx;
    }
    this.off = roll; const aLong = (sFx - drag) / m + gF, aLat = sFy / m + gR;
    this.r += h * (sMz / (m * sp.k2) + (u.yaw || 0));
    const vx = this.vx + h * (aLong + this.vy * this.r), vy = this.vy + h * (aLat - this.vx * this.r);
    this.ax = lerp(this.ax, aLong - gF, .08); this.ay = lerp(this.ay, aLat - gR, .08); this.vx = vx; this.vy = vy;
    if (this.vx < 2.5) { // rolling to a stop: no sideways slip
      const k = ss(2.5, .8, Math.abs(this.vx)), rk = this.vx * Math.tan(this.del) / (a + b); this.r = lerp(this.r, rk, k * .2); this.vy = lerp(this.vy, b * rk, k * .2); if (this.vx < .4 && u.thr < .05) { this.vx = Math.max(0, this.vx - h * 4); if (this.vx < .05) { this.vx = 0; this.vy = this.r = 0; } } if (this.vx < 0) this.vx = 0; }
    // body on its springs
    this.zd += h * ((sFz - DF) / m - an); this.zb += h * this.zd;
    this.thd += h * ((sMy - DFf * a + DFr * b + sFx * sp.h) / sp.Iy); this.th += h * this.thd; this.phd += h * (-(sMx + sFy * sp.h) / sp.Ix); this.ph += h * this.phd;
    this.psi -= this.r * h; const s1 = Math.sin(this.psi), c1 = Math.cos(this.psi); this.x += (s1 * this.vx - c1 * this.vy) * h; this.z += (c1 * this.vx + s1 * this.vy) * h;
    // battery
    this.ers = clamp(this.ers + h * (u.thr > .3 && el > 0 ? -el * u.thr / 4e6 : 0) + h * (u.brk > .05 && this.vx > 15 ? 120e3 / 4e6 : u.thr < .05 && this.vx > 15 ? 60e3 / 4e6 : 0), 0, 1);
    // how busy the axles are: 1 = best grip
    const uf = Math.max(Math.abs(W[0].a), Math.abs(W[1].a)) / (sp.apF * aps), ur = Math.max(W[2].xs, W[3].xs); this.xf = damp(this.xf, uf, 40, h); this.xr = damp(this.xr, ur, 40, h);
    let ds = o.s - this.s; if (ds > T.L / 2) ds -= T.L; if (ds < -T.L / 2) ds += T.L; this.dist += ds; this.s = o.s; this.lat = o.lat; this.v = this.vx; this.DF = DF; this.drag = drag; this.Fe = Fe;
  }
}
