// The other drivers. They sit in the same kind of car as the player and use only wheel, throttle and brake.
// Three lanes are known for the whole lap: the racing line and a fast way through the left and the right half of the road, each with its own speeds.
import { clamp, lerp, ss, wrapA, damp, rng } from './util.js';
import { steerFor } from './steer.js';

export class AI {
  /* lanes: { line:[L,0,R], k:[..], prof:[..] }; ch: character {pace, brk, agg, err, st} */
  constructor(race, car, i, ch, lv) { Object.assign(this, { race, car, i, ch, lv }); this.lane = 0; this.want = 0; this.thr = this.brk = 0; this.think = i * .013; this.rn = rng(911 + i * 77 + (race.seed || 0)); this.form = 1; this.day = 1 + (this.rn() - .5) * .016; /* good and bad days: not always the same winner */ this.lap = -1; this.go = 0; this.err = 0; this.wide = 0; this.tgt = null; this.def = 0; this.hold = 0; this.off = 0; this.u = { rate: 3.2, tc: .9, abs: 1, yaw: 0, drs: 0, ers: .72 }; this.lift = 0; this.dw = 0; }
  start() { const q = clamp(this.ch.st + (this.rn() - .5) * .5, 0, 1); this.go = .16 + (1 - q) * .14 + this.rn() * .07; this.launch = lerp(.80, .97, q); this.lane0 = this.car.lat; }
  /* slow part of the thinking, about ten times a second */
  plan(dt) {
    const R = this.race, c = this.car, T = R.T, v = Math.max(c.vx, 1), s = c.s, rn = this.rn; const lapN = Math.floor(c.dist / T.L); if (lapN !== this.lap) { this.lap = lapN; this.form = 1 - rn() * (1.1 - this.ch.con) * .010; }
    let ahead = null, ag = 1e9, behind = null, bg = 1e9; const reach = 22 + v * 1.1; for (const q of R.cars) { if (q === c || q.gone || q.ghost > 0) continue; let g = q.dist - c.dist; g -= Math.round(g / T.L) * T.L; if (g > reach || g < -reach) continue; if (g > 0 && g < ag) { ag = g; ahead = q; } if (g < 0 && -g < bg) { bg = -g; behind = q; } }
    // something slow or stopped in the way: choose the side with more room early, or stop behind it
    this.dodge = null; { let bq = null, bd = 60 + v * v / 34; for (const q of R.cars) { if (q === c || q.gone || q.ghost > 0 || !(q.out || q.vx < 14) || q.vx > v - 5) continue; let g = q.dist - c.dist; g -= Math.round(g / T.L) * T.L; if (g > -5 && g < bd) { bd = g; bq = q; } }
      if (bq) { const i = T.at(Math.floor(bq.s / T.DS)), lo = -T.hl[i] + .2, hi = T.hr[i] - .2, bad = R.cars.filter(q => q !== c && !q.gone && !(q.ghost > 0) && (q.out || q.vx < 14) && Math.abs(q.dist - bq.dist) < 14); let best = null, bc = 1e9; for (let l = lo; l <= hi; l += .5) { let m = 9; for (const q of bad) m = Math.min(m, Math.abs(q.lat - l)); if (m < 2.5) continue; const k = Math.abs(l - c.lat) + Math.max(0, 3.4 - m) * 2; if (k < bc) { bc = k; best = l; } } this.dodge = { q: bq, l: best }; } }
    this.ahead = ahead; this.ag = ag; const i0 = T.at(Math.floor(s / T.DS)), nx = R.nextCorner[i0], dc = nx.d, ins = nx.side; // metres to the next real corner and its inside
    // through the first corner everybody keeps to his own side of the road
    this.first = c.dist < R.t1; if (this.first) { this.aim = this.lane0 < 0 ? -.85 : .85; this.tgt = null; this.def = 0; return; }
    // attack: closing in on a car, enough straight left, a free side
    if (this.tgt) { let g = this.tgt.dist - c.dist; g -= Math.round(g / T.L) * T.L; this.hold -= dt; if (g < -7.5 || g > 45 || this.hold < 0 || (dc < 25 && g > 2.6)) { this.tgt = null; this.want = 0; } }
    else if (ahead && ag < 8 + v * .42 && !ahead.out) { const dv = c.vx - ahead.vx, my = this.pace(), th = ahead.ai ? ahead.ai.pace() : R.mePace || .95; if ((dv > .6 || my > th * 1.004 || c.tow > .5) && dc > 40 + v * v / 75 && !(ahead.uN && ahead.uN.brk > .05) && rn() < (.25 + .6 * this.ch.agg) * dt * 5 * (1 - .6 * R.wet)) { const dl = c.lat - ahead.lat, sd = this.free(ahead, Math.abs(dl) > 1.1 ? Math.sign(dl) : ins || (ahead.lat > 0 ? -1 : 1)); if (sd && !(sd * dl < -1.1 && ag < 30)) { this.tgt = ahead; this.want = sd; this.hold = 5.5; } } }
    else if (ahead && ahead.out && ag < 90) { const sd = this.free(ahead, ahead.lat > 0 ? -1 : 1); if (sd) { this.tgt = ahead; this.want = sd; this.hold = 6; } }
    // defend once, early enough
    if (!this.tgt && behind && bg < 14 && bg > 6.5 && dc > 90 && dc < 420 && behind.vx > c.vx + .4 && ins && rn() < this.lv.def * this.ch.agg * dt * 2.2 && Math.abs(behind.lat - c.lat) < 1.6) { this.def = ins; this.dT = 3; }
    if (this.def) { this.dT -= dt; if (this.dT < 0 || dc < 5) this.def = 0; }
    // mistakes: braking too late and running a little wide
    if (dc < 60 && dc > 40 && this.err <= 0 && c.vx > 45 && !(ahead && ag < 25) && rn() < this.lv.err * this.ch.err * dt * (1 + 1.6 * R.wet)) { this.err = .20 + rn() * .22; this.wide = 1; R.emit({ t: 'mistake', c: this.i }); }
    this.aim = this.tgt ? this.want : this.def ? this.def * .85 : 0;
  }
  pace() { return this.lv.pace * this.ch.pace * this.form * this.day * (this.car.tp ?? 1); }
  free(q, pref) { const R = this.race; for (const sd of [pref, -pref]) { let ok = true; const t = q.lat + sd * 2.6, i = R.T.at(Math.floor(q.s / R.T.DS)); if (t < -R.T.hl[i] + .9 || t > R.T.hr[i] - .9) ok = false; for (const r of R.cars) { if (r === this.car || r === q || r.gone || r.ghost > 0 || !ok) continue; let g = r.dist - this.car.dist; g -= Math.round(g / R.T.L) * R.T.L; if (g > -9 && g < 32 && Math.abs(r.lat + (r.vlat || 0) * .5 - t) < 2.4) ok = false; } if (ok) return sd; } return 0; }
  /* one short step: hands and feet */
  act(h, go) {
    const c = this.car, R = this.race, T = R.T, u = this.u, L = R.lanes, v = Math.max(c.vx, 1), s = c.s; this.think -= h; if (this.think < 0) { this.think += .1; this.plan(.1); }
    if (!go || (this.go -= h) > 0) { u.thr = 0; u.brk = .6; u.del = 0; return u; }
    const start = ss(260, 90, c.dist), S = (a, x) => T.samp(a, x);
    this.lane = damp(this.lane, this.aim, this.first ? 1.0 : 1.5, h); const ln = clamp(this.lane, -1, 1), a = Math.abs(ln), j = ln < 0 ? 0 : 2;
    const at = x => { let l = lerp(S(L.line[1], x), S(L.line[j], x), a); if (start > 0) l = lerp(l, clamp(this.lane0, -S(T.hl, x) + 1.3, S(T.hr, x) - 1.3), start * .85); return l; };
    // keep clear of cars alongside: where they will be in a third of a second counts, and who is behind gives way
    // places are compared as distances from the racing line: a car further along the same line is not beside us
    c.vlat = c.vx * (-Math.sin(c.psi) * c.o.tz + Math.cos(c.psi) * c.o.tx) + c.vy * (Math.cos(c.psi) * c.o.tz + Math.sin(c.psi) * c.o.tx); const ln0 = S(L.line[1], s); c.oL = c.lat - ln0; c.vo = c.vlat - v * (S(L.line[1], s + 3) - S(L.line[1], s - 3)) / 6; const oOf = q => q.ai ? q.oL ?? 0 : q.lat - S(L.line[1], q.s);
    let l0 = at(s); if (!(this.first)) for (const q of R.cars) { if (q === c || q.gone || q.ghost > 0 || q.vx > v - 1.5) continue; let g = q.dist - c.dist; if (g < 5 || g > 70) { g -= Math.round(g / T.L) * T.L; if (g < 5 || g > 70) continue; } const tt = (g - 5) / (v - q.vx); if (tt < 1.6) { const oq = oOf(q), side = Math.sign(c.oL - oq) || 1, need = ln0 + oq + side * 2.45; if (Math.abs(c.oL - oq) > 1.7 && (l0 - need) * side < 0) l0 = need; } } if (this.dodge && this.dodge.l !== null) { let g = this.dodge.q.dist - c.dist; g -= Math.round(g / T.L) * T.L; const k = ss(40 + v * 1.7, 18 + v * .5, g) * ss(-14, -6, g); l0 = lerp(l0, this.dodge.l, k); if (k > .3) this.lane = damp(this.lane, 0, 1, h); } if (c.out) l0 = (c.lat < 0 ? -S(T.hl, s) : S(T.hr, s)) * 1.12; let lo = -S(T.hl, s) + .55, hi = S(T.hr, s) - .55, give = 1e9, close = 0;
    for (const q of R.cars) { if (q === c || q.gone || q.ghost > 0) continue; let g = q.dist - c.dist; if (g > 9 || g < -14) { g -= Math.round(g / T.L) * T.L; if (g > 9 || g < -14) continue; } const rear = 6.6 + (q.me ? 2.6 : .6) + clamp((q.vx - v) * .6, 0, 4) /* room to leave when moving back in front of somebody */; const ql = q.lat + clamp((q.vlat || 0) * .35, -1.2, 1.2), d = q.lat - c.lat, sep = 2.42; if (Math.abs(d) > 4.2) continue; if (g < 6.4 && g > -rear) { if (d > 0) hi = Math.min(hi, ql - sep); else lo = Math.max(lo, ql + sep); close = 1; } if (g > 1.6 && Math.abs(ql - (c.lat + c.vlat * .3)) < 2.3) give = Math.min(give, q.vx - 1.2 - Math.max(0, 6 - g) * .9); }
    if (lo > hi) { const m = (lo + hi) / 2; lo = hi = m; } const tg = clamp(l0 + (close ? 0 : 0), lo, hi); this.dw = damp(this.dw, tg - l0, close ? 6 : 1.2, h); l0 += this.dw;
    const dl = (at(s + 3) - at(s - 3)) / 6, kf = lerp(S(L.k[1], s + v * .02), S(L.k[j], s + v * .02), a), dir = c.psi + Math.atan2(-c.vy, v), e = wrapA(Math.atan2(c.o.tx, c.o.tz) - dir) - Math.atan(dl) + .13 * clamp(c.ay / v - v * kf, -.6, .6), el = c.lat - l0; // positive: right of the wanted path
    const wd = this.wide > 0 ? ss(0, .3, this.err) : 0, w = v * kf * (1 - .16 * wd) - 5.0 * e - 5.0 * .5 * clamp(el * Math.min(1, 10 / v), -.24, .24); u.del = steerFor(c, w, 12, 1.08);
    // speed
    const p = this.pace() * (1 - .02 * start), look = v * (.055 + .02 * (1 - this.ch.brk)); let vp = lerp(S(L.prof[1], s + look), Math.min(S(L.prof[j], s + look), S(L.prof[1], s + look) * 1.02), a) * R.gripV * p; if (Math.abs(this.dw) > .5) vp *= 1 - Math.min(.05, Math.abs(this.dw) * .012);
    vp *= 1 - .115 * c.dirty * ss(28, 58, v); /* less downforce close behind another car */ if (this.first) vp *= .945 - .05 * Math.min(1, R.wet); if (give < vp) vp = give; if (this.err > 0) { this.err -= h; vp = Math.max(vp, v + 2); if (this.err <= 0) this.wide = 0; }
    for (const q of R.cars) { if (q === c) continue; let g = q.dist - c.dist; if (g < -3 || g > 160) { g -= Math.round(g / T.L) * T.L; if (g < -3 || g > 160) continue; } const far = ss(8, 24, g), dO = oOf(q) - c.oL, dl = lerp(q.lat - c.lat, dO, far), l2 = Math.abs(dl - clamp(c.vo * .7, -3.5, 3.5)), lat = Math.min(Math.abs(dl), g > 7 && c.vx > q.vx + 1 ? l2 : 99), clear = lat > 2.25 || (this.tgt === q && lat > 1.5 && g < 12); if (g > 2 && !clear && !(q.ghost > 0) && !q.gone) { const slow = q.out || q.vx < 14, tt = g / Math.max(v, 5), there = c.lat + (c.vlat || 0) * Math.min(tt, 1.2); if (slow && Math.abs(q.lat - there) > 2.4 && Math.abs(dO) > 2.4 && g > 12) continue; const qv = q.me && R.help && R.help.P && R.o.brakeHelp && !R.o.extra ? Math.min(q.vx, T.samp(R.help.P, q.s + q.vx * .45) * (q.tp ?? 1)) : q.vx /* the player's brake help brakes earlier than the rivals do: they know it and lift in time */, free = g - 6.0 - v * .035 - (q.me ? 1.5 + v * .03 : 0), vmax = free < 0 ? qv - 1.5 + free * .7 : Math.sqrt(qv * qv + 2 * (8 + v * .36) * R.gripV * R.gripV * free); if (vmax < vp) vp = vmax; } }
    if (c.out) vp = Math.min(vp, 0); const err = vp - v; let thr = 0, brk = 0;
    if (err > .25) thr = clamp(.45 + err * .6, 0, 1); else if (err > -.7) thr = clamp(.28 + err * .4, 0, .5); else { brk = clamp((-err - .5) * .42, 0, 1); }
    if (c.xr > 1.12) thr *= Math.max(.08, 1 - (c.xr - 1.12) * 1.6); // the rear lets go: ease off
    if (c.dist < 260 && v < 42) thr = Math.min(thr, lerp(this.launch * .82, 1, ss(4, 40, v)));
    this.thr = damp(this.thr, thr, 26, h); this.brk = damp(this.brk, brk, 34, h); u.thr = brk ? 0 : this.thr; u.brk = this.brk > .02 ? this.brk : 0; u.tc = .9; u.abs = this.err > 0 ? .55 : 1; u.drs = c.drsOpen ? 1 : 0; u.ers = this.tgt || this.def ? 1 : .72; u.tow = c.tow; u.dirty = c.dirty; return u;
  }
}
