// The rules of a Formula One race on top of the plain race: three kinds of tyres that wear, pit stops, track limits with penalties, front wing in per cent, battery modes.
// Switched on by race.o.rules. Numbers only; pictures and words hang on the events: pitCall, pitIn, pitBox, pitGo, pitOut, limit, penalty, wornOut.
import { clamp, lerp, ss, damp } from './util.js';
export const COMP = { S: { name: 'Soft', g: 1, col: '#e8342c' }, M: { name: 'Medium', g: .990, col: '#f2c21d' }, H: { name: 'Hard', g: .981, col: '#f2f2ee' }, I: { name: 'Intermediate', g: 1, col: '#2fa84f' }, W: { name: 'Full wet', g: 1, col: '#2b7de0' } }, DRY = ['S', 'M', 'H'], MODES = ['Save', 'Balanced', 'Attack'];
const LIMIT = 80 / 3.6, between = (a, b, L) => { const d = a - b; return d - Math.round(d / L) * L; };
/* grip left on a tyre with share w of its life: slow loss, then quickly at the end */
export const wearGrip = w => 1 - .035 * Math.pow(1 - clamp(w, 0, 1), 1.4) - .055 * ss(.16, 0, w);
export class Rules {
  constructor(R) {
    this.R = R; const T = R.T, n = R.o.laps, D = n * T.L; this.need = n >= 5 && R.w.kind === 'dry'; // a stop with other tyres is asked for in races of five laps and more
    const k = n >= 5 ? [.42, .64, .98] : [.95, 1.5, 2.4]; this.life = { S: k[0] * D, M: k[1] * D, H: k[2] * D, I: 1.6 * D, W: 1.8 * D }; const p = T.pit; this.p = p ? { sd: p.sd, s0: p.s0, s1: p.s1, lane: p.lane } : { sd: R.poleSide || 1, s0: -80, s1: 80, lane: 13 };
    for (const c of R.cars) { const c0 = R.w.kind !== 'dry' ? R.tyre : c === R.me ? R.o.comp || 'M' : R.rn() < .45 ? 'M' : R.rn() < .62 ? 'S' : 'H'; Object.assign(c, { ty: { c: c0, w: 1, used: [c0] }, next: c0 === 'H' ? 'M' : 'H', pit: null, box: 0, pen: 0, warn: 0, stops: 0, em: 1, tg: COMP[c0].g, tp: 1, wing: 0 }); if (c.ai) { const w = c0 === 'S' ? .36 : c0 === 'M' ? .5 : .62; c.plan = this.need ? clamp(Math.round(n * (w + (R.rn() - .5) * .16)), 1, n - 1) : 0; } }
  }
  /* the player asks for a stop, or takes it back */
  call(c = this.R.me) { if (c.pit || c.done || c.out) return; c.box = c.box ? 0 : 1; if (c === this.R.me) this.R.emit({ t: 'pitCall', on: c.box }); }
  cycle(c = this.R.me) { if (this.R.w.kind !== 'dry') { c.next = { I: 'W', W: 'S', S: 'I' }[c.next] || 'I'; return c.next; } c.next = DRY[(DRY.indexOf(c.next) + 1) % 3]; return c.next; }
  mode(c = this.R.me) { c.em = (c.em + 1) % 3; return c.em; }
  /* before each step of a car: true = the pit stop moves it, not its driver */
  drive(c, h) { const R = this.R, T = R.T, L = T.L; if (c.pit) { this.lane(c, h); return true; }
    if (!c.box || c.out || c.done || R.state !== 'race') return false; const d = between(c.s, this.p.s0, L); if (d < 0 || d > 45 || c.dist < L * .3) return false; this.enter(c); return true; }
  enter(c) { const R = this.R, p = this.p, i = R.cars.indexOf(c), len = p.s1 - p.s0; c.box = 0; c.pit = { ph: 0, d: 4, v: Math.min(c.vx, LIMIT), z: p.lane * .40, at: lerp(Math.min(24, len * .3), len - Math.min(22, len * .3), ((i >> 1) % 10) / 9), wait: 0, dist0: c.dist - between(c.s, p.s0, R.T.L) }; c.drsOpen = 0; c.tow = c.dirty = 0; if (c === R.me) R.emit({ t: 'pitIn' }); }
  lane(c, h) {
    const R = this.R, T = R.T, p = this.p, q = c.pit, len = p.s1 - p.s0; let want = LIMIT; if (q.ph === 0) { const left = q.at - q.d; want = Math.min(LIMIT, Math.sqrt(Math.max(0, 2 * 9 * left))); if (left < .15) { q.ph = 1; q.v = 0; q.wait = 2.1 + R.rn() * .9 + (c.wing > 9 ? 4.5 : 0) + c.pen; q.fix = c.wing > 9; q.served = c.pen; q.full = q.wait; if (c === R.me) R.emit({ t: 'pitBox', wait: q.wait, tyre: c.next, wing: q.fix, pen: c.pen }); } }
    if (q.ph === 1) { want = 0; if ((q.wait -= h) <= 0) { c.ty = { c: c.next, w: 1, used: [...c.ty.used, c.next] }; c.next = c.next === 'H' ? 'M' : 'H'; c.pen = 0; c.stops++; if (q.fix) { c.wing = 0; c.dmg.fl = c.dmg.fr = 0; } q.ph = 2; if (c === R.me) R.emit({ t: 'pitGo', tyre: c.ty.c }); } }
    q.v += clamp(want - q.v, -14 * h, 8 * h); q.d += q.v * h; const zBox = p.lane * .74, near = q.ph === 0 ? ss(26, 5, q.at - q.d) : q.ph === 1 ? 1 : ss(24, 6, q.d - q.at); q.z = lerp(p.lane * .40, zBox, near);
    const s = ((p.s0 + q.d) % T.L + T.L) % T.L, i = T.at(Math.round(s / T.DS)), wall = (p.sd < 0 ? T.wallL : T.wallR)[i], lat = p.sd * (wall + q.z), o = T.place(s, lat, this.o ||= {}), dz = near > 0 && near < 1 ? (q.ph === 0 ? 1 : -1) * p.sd * .10 * Math.min(1, q.v / 8) : 0;
    c.x = o.x; c.z = o.z; c.psi = Math.atan2(o.tx, o.tz) - dz; c.vx = q.v; c.vy = c.r = c.ay = 0; c.ax = 0; c.del = dz * .8; c.s = s; c.lat = lat; c.i = i; c.dist = q.dist0 + q.d; Object.assign(c.o, { tx: o.tx, tz: o.tz, s, lat, i }); q.y = T.cy[i] + p.sd * Math.min(wall, (p.sd < 0 ? T.hl : T.hr)[i] + 2) * T.bank[i] - .07; c.off = 0; c.ghost = Math.max(c.ghost || 0, .5); c.xf = c.xr = 0; c.stuck = 0; c.gear = q.v < 1 ? 1 : 2; c.rpm = 5200 + q.v * 180; for (const w of c.w) { w.om = q.v / .36; w.h = 0; w.hd = 0; w.k = 0; w.t = 0; w.xs = 0; } c.zb = c.zd = c.th = c.thd = c.ph = c.phd = 0;
    if (q.ph === 2 && q.d >= len - 3) { const S = ((p.s1 + 4) % T.L + T.L) % T.L, d1 = q.dist0 + len + 4, j = T.at(Math.round(S / T.DS)); c.pit = null; const e = c.ers; c.reset(S, p.sd * ((p.sd < 0 ? T.hl : T.hr)[j] - 1.7), LIMIT); c.ers = e; c.dist = d1; c.ghost = 2.5; if (c.ai) { c.ai.lane = c.ai.aim = 0; c.ai.dw = 0; } if (c === R.me) R.emit({ t: 'pitOut', pos: c.pos }); }
  }
  /* wear, plans of the rivals, track limits; once per tick */
  tick(h) {
    const R = this.R; if (R.state !== 'race') return; if ((this.n = (this.n | 0) + 1) % 8) return; const H = h * 8, L = R.T.L;
    for (const c of R.cars) { if (c.out || c.gone || c.pit) continue; const t = c.ty, hard = 1 + .9 * ss(.95, 1.35, Math.max(c.xf, c.xr)) + (c.off ? .4 : 0), k = c.em === 2 ? 1.05 : c.em === 0 ? .95 : 1, w0 = t.w; t.w = Math.max(0, t.w - Math.max(0, c.vx) * H * hard * k / this.life[t.c]); c.tg = COMP[t.c].g * wearGrip(t.w); c.tp = Math.sqrt(c.tg); if (c === R.me && w0 >= .15 && t.w < .15) R.emit({ t: 'wornOut' });
      if (c.ai && !c.box && c.plan && !c.stops && c.lap >= c.plan && c.lap < R.o.laps && !c.done) { const d = (c.dist % L) / L; if (d > .55) c.box = 1; } if (c.ai && !c.box && !this.need && t.w < .04 && c.lap < R.o.laps - 1) c.box = 1; }
    const m = R.me; if (m.pit || m.done || m.out) return; const wide = (m.wideT || 0) > .3 && Math.abs(m.lat) > (m.lat < 0 ? R.T.hl : R.T.hr)[m.i] + 1; if (wide && !this.was && R.t - (R.hitT ?? -9) > 2.5) { m.warn++; if (m.warn > 3) { m.pen += 5; m.warn = 0; R.emit({ t: 'penalty', s: 5, why: 'limits', sum: m.pen }); } else R.emit({ t: 'limit', n: m.warn }); } this.was = wide;
  }
  /* time added at the end */
  end(c) { let p = c.pen; if (this.need && !c.stops && !c.out) { p += 20; c.nostop = 1; } return p; }
}
