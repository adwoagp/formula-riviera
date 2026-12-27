// A driver who knows the circuit: follows a line at a given speed profile with hands, throttle and brake only. Used for tests and by the built-in driver.
import { clamp, lerp, ss, wrapA } from './util.js';
import { steerFor } from './steer.js';

export class Driver {
  /* line, k: sideways position and curvature of the path at every sample, prof: speed profile. pace: share of the profile speed in corners */
  constructor(T, line, k, prof, opt = {}) { this.T = T; this.line = line; this.k = k; this.prof = prof; this.o = { pace: 1, look: .02, kLat: .55, kDir: 5.2, lead: .13, kp: 14, lim: 1.12, tc: .8, abs: 1, ...opt }; this.a = {}; this.thr = this.brk = 0; this.iL = 0; }
  act(car, h, u) {
    const T = this.T, o = this.o, v = Math.max(car.vx, 1), s = car.s; const la = clamp(v * .055, .6, 5);
    // direction of the path relative to the road, and the car's own direction of travel
    const l0 = T.samp(this.line, s), dl = (T.samp(this.line, s + 3) - T.samp(this.line, s - 3)) / 6, el = car.lat - l0; const tx = car.o.tx, tz = car.o.tz, dir = Math.atan2(car.vx * Math.sin(car.psi) - car.vy * Math.cos(car.psi), car.vx * Math.cos(car.psi) + car.vy * Math.sin(car.psi)), e = wrapA(Math.atan2(tx, tz) - dir) - Math.atan(dl); // positive: car points to the right of the path
    const kf = T.samp(this.k, s + v * o.look + .5), ep = e + o.lead * clamp(car.ay / v - v * T.samp(this.k, s), -.6, .6) /* where he will point in a moment: this damps the swinging */, w = v * kf - o.kDir * ep - o.kDir * o.kLat * clamp(el * Math.min(1, 12 / v) , -.35, .35);
    u.del = steerFor(car, w, o.kp, o.lim);
    // speed: what the profile asks for a moment ahead
    const vp = T.samp(this.prof, s + v * .03) * o.pace, vq = T.samp(this.prof, s + v * .03 + 4) * o.pace, ap = (vq * vq - vp * vp) / 8, err = vp - v, want = ap + err * 9;
    const drag = car.drag / car.mass; let thr = 0, brk = 0; if (want > -drag * .6) thr = clamp((want + drag + .5) * car.mass * v / ((car.sp.Pice + car.sp.Pers) * car.sp.eff), 0, 1); if (vp > v + .6) thr = 1; if (want < -drag - 1.5) { thr = 0; brk = clamp((-want - drag) * car.mass / car.sp.brkMax, 0, 1); }
    if (car.xr > 1.12) thr *= Math.max(.12, 1 - (car.xr - 1.12) * 1.6); /* the rear lets go: ease off, as a good driver would */ this.thr = lerp(this.thr, thr, 1 - Math.exp(-h * 40)); this.brk = lerp(this.brk, brk, 1 - Math.exp(-h * 45)); if (brk === 0 && this.brk < .02) this.brk = 0; if (thr === 0 && this.thr < .02) this.thr = 0;
    u.thr = this.thr; u.brk = this.brk; u.tc = o.tc; u.abs = o.abs; u.yaw = 0; u.drs = o.drs ? o.drs[car.i] : 0; u.ers = 1; return u;
  }
}
/* drives laps until one full flying lap is timed; returns time, largest distance from the line, seconds off the road */
export const flyingLap = (car, drv, { h = 1 / 960, max = 260, trace = null } = {}) => {
  const T = car.tk, u = { rate: 3.4 }; let s0 = T.L * .9, vb = 0; for (let s = T.L * .72; s < T.L * .97; s += 5) { const q = Math.min(T.samp(drv.prof, s), T.samp(drv.prof, s + 30)) - 2000 * Math.max(Math.abs(T.samp(drv.k, s)), Math.abs(T.samp(drv.k, s + 20))); if (q > vb) { vb = q; s0 = s; } } car.reset(s0, T.samp(drv.line, s0), T.samp(drv.prof, s0) * .97, Math.atan((T.samp(drv.line, s0 + 3) - T.samp(drv.line, s0 - 3)) / 6)); car.dist = s0 - T.L; let t = 0, t0 = -1, off = 0, dev = 0, wide = 0, vmax = 0, vmin = 1e9; const sect = []; let nxt = 1;
  for (let i = 0; i < max / h; i++) {
    const d0 = car.dist; drv.act(car, h, u); car.step(h, u); t += h; car.ers = Math.max(car.ers, .3);
    if (d0 < 0 && car.dist >= 0) t0 = t; if (t0 >= 0) { const e = Math.abs(car.lat - T.samp(drv.line, car.s)); if (e > dev) { dev = e; wide = car.s / T.L; } if (car.off > 1) off += h; if (car.vx > vmax) vmax = car.vx; if (car.vx < vmin) vmin = car.vx; if (trace && i % 24 === 0) trace(car, t - t0, u); if (car.dist >= nxt * T.L / 3) { sect.push(t - t0); nxt++; } if (car.dist >= T.L) return { time: t - t0, dev, wide, off, vmax: vmax * 3.6, vmin: vmin * 3.6, sect }; }
    if (!isFinite(car.x) || Math.abs(car.lat) > 60) return { time: NaN, fail: 'lost at ' + (car.s / T.L).toFixed(3), dev, wide, off };
  }
  return { time: NaN, fail: 'timeout', dev, wide, off };
};
