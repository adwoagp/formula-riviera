// From the player's hand to the car. The mouse asks for a share of the grip there is; the driving help keeps the car settled on the road.
// help: 0 off, 1 light, 2 strong. All of it works through the real front wheels, engine and brakes; the grip of the tyres is never changed.
import { G, clamp, lerp, ss, wrapA, damp } from './util.js';
import { steerFor } from './steer.js';

/* brake help (fast, tight in LIGHT and STRONG): share of the best speed above which it brakes, in fast and in tight bends. Tight bends need grip left over for the hand: at the limit itself the front tyres slide and the mouse does nothing ("on steep corners, no control at all") */
export const SHARE = .40;                         // steepness of the steering near the middle: small movements stay small
export const share = (s, c = SHARE) => s * (c + (1 - c) * Math.abs(s));
export const centre = (v, K = LIGHT) => lerp(K.c0, K.c1, ss(28, 70, v));
export const toWheel = q => { const a = Math.min(1, Math.abs(q)); let lo = 0, hi = 1; for (let i = 0; i < 16; i++) { const m = (lo + hi) / 2; if (share(m) < a) lo = m; else hi = m; } return hi * Math.sign(q); };

/* how the help works: part = how much of a bend the car takes by itself, near = pull towards the best curve when the hand is already close to it,
   settle, slow = how firmly it keeps the direction asked for at speed and in slow bends, lead = how far ahead it feels a swing coming (s), soft = how much a movement off the road is softened,
   c0, c1 = answer to small movements of the hand at low and at high speed, ahead = how far a quick movement is carried on (s), kp = how sharply the nose follows (1/s), gain = answer to the hand in all, calm = share of c0, c1 on a straight road, where small movements must stay small.
   give = how much of its own part the help takes back when the hand steers more: at 1 only a quarter of the hand's movement reached the wheels in a bend ("the right steering kinda gets locked"), at 0 all of it.
   Set on 25 Dec so that the car answers the mouse like the accepted game (tests/control.mjs): with less the player felt "I don't have much control via the cursor" */
export const LIGHT = { part: .42, near: .15, settle: 1.5, slow: .85, lead: .18, soft: .6, c0: 1.2, c1: .80, ahead: .18, kp: 22, gain: 1.15, calm: .36, slowly: .40, foot: .95, f0: .60, guard: .12, fast: .91, tight: .79, follow: .60, less: 0, knee: .12, top: 1.0, topv: 1.24, slip: 1.08, give: 0, fk: .003, keep: .60, quick: .20, sense: 30 }, STRONG = { part: .72, near: .32, settle: 2.4, slow: 1.4, lead: .20, soft: .8, c0: 1.1, c1: .76, ahead: .16, kp: 22, gain: 1.1, calm: .42, slowly: .30, foot: .95, f0: .58, guard: .14, fast: .87, tight: .76, follow: .40, less: 0, knee: .12, top: 1.0, topv: 1.20, slip: 1.05, give: .15, fk: .003, keep: .60, quick: .16, sense: 16 };
export class Help {
  /* env: tables from lap.js (ay = largest cornering by speed) ; line, lk, prof: racing line, its curvature and the highest sensible speed */
  constructor(T, env) { this.c = [LIGHT, STRONG]; this.T = T; this.env = env; this.w = 0; this.cap = 20; this.cut = 1; this.auto = 0; }
  /* speeds the brake help keeps to, from the best speeds T.prof: slower in tight bends, reached with a little less than full braking. Made anew when T.prof changes (rain, tyres) */
  plan(lv) {
    const T = this.T, p = T.prof, N = T.N; let key = lv + this.c[0].tight; for (let i = 0; i < 16; i++) key = key * 1.37 + p[(i * N / 16) | 0]; if (key === this.key) return this.P; this.key = key; const P = this.P ||= new Float64Array(N), B = new Float64Array(24), { fast: f, tight: q } = this.c[lv > 1 ? 1 : 0];
    for (let i = 0; i < N; i++) { const a = p[i], b = p[(i + 1) % N], d = (a * a - b * b) / (2 * T.DS), c = Math.min(23, a / 4.5 | 0); if (d > B[c]) B[c] = d; } let m = 8; for (let c = 0; c < 24; c++) { if (B[c] < m * .8) B[c] = m; m = B[c]; }
    for (let i = 0; i < N; i++) P[i] = p[i] * lerp(f, q, ss(.006, .021, Math.abs(T.lk[i]))); for (let r = 0; r < 2; r++) for (let i = N - 1; i >= 0; i--) { const n = P[(i + 1) % N], a = B[Math.min(23, n / 4.5 | 0)] * .84; P[i] = Math.min(P[i], Math.sqrt(n * n + 2 * a * T.DS)); } return P;
  }
  capacity(car) { const e = this.env, v = clamp(car.vx, 3, 105), i = v | 0, sp = car.sp, a = e.ay[i] + (e.ay[i + 1] - e.ay[i]) * (v - i), c = e.cl[i], f = Math.pow((car.an + c) / (G + c), 1 - sp.n); const W = car.w, g = (W[0].g * W[0].Fz + W[1].g * W[1].Fz + W[2].g * W[2].Fz + W[3].g * W[3].Fz) / Math.max(1, W[0].Fz + W[1].Fz + W[2].Fz + W[3].Fz); return Math.max(3, a * f * g / e.grip); }
  /* s: hand -1..1, gas and brake 0..1; fills u for Car.step */
  act(car, s, gas, brk, help, brakeHelp, h, u) {
    const K = this.c[help > 1 ? 1 : 0], T = this.T, v = Math.max(car.vx, .5), cap = this.cap = damp(this.cap, this.capacity(car), 25, h), S = car.s, tx = car.o.tx, tz = car.o.tz;
    const sp = Math.sin(car.psi), cp = Math.cos(car.psi), dir = Math.atan2(car.vx * sp - car.vy * cp, car.vx * cp + car.vy * sp), road = car.off < 2;
    const ang = d => { const s1 = S + d; return Math.atan2(T.samp(T.tx, s1), T.samp(T.tz, s1)); };
    const lim = Math.min(cap / v, v * .125, 2.2);                     // largest yaw rate the tyres (and the lock) allow
    // where the hand is going: in a quick change of direction the car goes with the movement instead of waiting for its end
    this.sv = damp(this.sv || 0, (s - (this.s0 ?? s)) / h, K.sense, h); this.s0 = s; const sa = clamp(s + this.sv * K.ahead, -1, 1);
    const inBend = ss(.0008, .0045, Math.max(Math.abs(T.samp(T.lk, S + v * .1)), Math.abs(T.samp(T.lk, S + v * .5)))); // 0 on a straight, 1 in or just before a bend
    const c = centre(v, K) * lerp(help ? K.calm : 1, 1, inBend); const s1 = help ? clamp(s + clamp(this.sv, -4, 4) * K.quick * lerp(.35, 1, inBend), -1, 1) : s; /* the movement itself counts too: the wheels go with the hand at once */ let sh = share(s1, c) * (1 + .08 * ss(.85, 1, Math.abs(s1))), w;
    if (help && v > 6) { // soften only the part of a movement that points the car off the road ahead
      const la = clamp(v * .45, 8, 34), e = wrapA(ang(la) - dir) + (car.lat - T.samp(T.line, S)) * .006; // positive: points to the right of the road
      if (e * sh > 0) sh *= 1 - K.soft * ss(help > 1 ? .03 : .05, help > 1 ? .20 : .28, Math.abs(e) * (1 + .5 * ss(38, 75, v)));
    }
    w = sh * lim * K.gain;
    if (help && v > 5 && road) {
      const k = T.samp(T.lk, S + v * .09), need = k * v, e = wrapA(ang(v * .1) - dir);
      // the car takes part of the bend by itself, the hand adds the rest
      w += K.part * need * clamp(1 - K.give * w / (need || 1), 0, 1) * ss(5, 13, v) * (1 - ss(.22, .5, Math.abs(e))) * (1 - ss(.12, .4, -sa * Math.sign(k)));
      if (v > 20) { const wt = v * T.samp(T.lk, S + v * .05); if (wt * w > 0) w = lerp(w, wt, K.near * ss(20, 50, v) * (1 - ss(.22, .65, Math.abs(w - wt) / lim))); }
      // and it settles at the direction asked for instead of turning further and further
      const e2 = wrapA(ang(v * .12) - dir) - K.follow * Math.sign(k) * clamp((sh * K.gain - need / lim) * Math.sign(k), -.7 * K.less, .7) * ss(K.fk, K.fk * 3.3, Math.abs(k)); /* in tight bends the direction it settles at is the one the hand asks for: more hand = further in */
       if (Math.abs(e2) < 1.1) w -= lerp(K.slow, K.settle, ss(26, 58, v)) * lerp(1.45, 1, inBend) * clamp(e2 + K.lead * clamp(car.ay / v - k * v, -.6, .6), -.4, .4) * ss(4, 11, v);
    }
    // a wall within half a second: a little pressure away from it, as every driver keeps his distance
    if (help && v > 10) { const x = car.lat + v * Math.sin(wrapA(ang(0) - dir)) * .5, r = x - T.samp(T.wallR, S) + 1.25, l = -x - T.samp(T.wallL, S) + 1.25; if (r > 0) w -= Math.min(.22, r * K.guard) * ss(10, 20, v); else if (l > 0) w += Math.min(.22, l * K.guard) * ss(10, 20, v); }
    if (help) { const x = Math.abs(w) / lim, tp = lerp(K.top, K.topv, ss(24, 50, v)), n = tp - K.knee, m = K.knee; if (x > n) w = Math.sign(w) * lim * (n + m * (1 - Math.exp(-(x - n) / m))); } // the more the hand asks, the nearer to the limit, never beyond it: a reserve keeps the car planted, and more hand always gives a little more
    this.w = w; u.del = steerFor(car, w, help ? K.kp : 10, help ? lerp(K.slip, 1.12, ss(24, 50, v)) : 1.5); u.rate = lerp(4.2, 2.6, ss(20, 80, v)); u.yaw = 0;
    // brake help: brakes when the bend ahead can no longer be made at this speed
    let ab = 0; if (brakeHelp && road && v > 12) { const vp = T.samp(this.plan(brakeHelp), S + v * .05) * (car.tp ?? 1), over = v - vp; ab = clamp(over / (brakeHelp > 1 ? 3 : 4), 0, 1); }
    // the hand asks for more than the front tyres can turn: ease off and brake a little, so that asking for more always turns the car more
    this.ask = damp(this.ask || 0, help && road ? ss(.96, 1.1, car.xf) * ss(.40, .72, Math.abs(s)) * ss(8, 13, v) * (1 - ss(48, 64, v)) * (brakeHelp ? ss(K.keep, K.keep + .15, v / T.samp(this.plan(brakeHelp), S)) : 1) : 0, 12, h); if (brakeHelp) ab = Math.max(ab, this.ask * K.slowly);
    this.auto = damp(this.auto, ab, 18, h);
    // when the front runs wide or the tail moves, ease the engine; the tyres then find their grip again
    const ease = help ? 1 - (help > 1 ? .75 : .55) * ss(1.0, 1.35, car.xf) * ss(8, 20, v) : 1; this.cut = damp(this.cut, ease, 14, h);
    // whoever holds the gas down gets it fed in as the rear tyres can take it, like a skilled foot out of a bend
    this.foot = damp(this.foot ?? 1, help ? 1 - K.foot * ss(K.f0, 1.08, car.xr) * ss(4, 9, v) : 1, car.xr > .9 ? 40 : 9, h); const cut = this.cut * (1 - .9 * this.ask) * this.foot; u.thr = Math.min(gas, 1 - this.auto * 1.6 < 0 ? 0 : 1) * cut; u.brk = Math.max(brk, this.auto > .04 ? this.auto : 0); if (u.brk > .05) u.thr = 0;
    u.tc = help > 1 ? 1 : help ? .8 : .25; u.abs = help > 1 ? 1 : help ? .9 : .35; return u;
  }
}
