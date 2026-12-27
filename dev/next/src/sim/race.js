// The whole event: grid, lights, cars, contacts, water, laps, sectors, positions. Moves in ticks of 1/240 s; nothing here knows about pictures or sound.
import { G, clamp, lerp, ss, damp, wrapA, rng } from './util.js';
import { Car, SPEC } from './car.js';
import { Help } from './help.js';
import { AI } from './ai.js';
import { Driver } from './driver.js';
import { carCar, carWall } from './contact.js';
import { Weather, tyreGrip } from './weather.js';
import { speedProfile } from './lap.js';
import { ExtraCar, extraProfile } from './extra.js';
import { Rules } from './rules.js';

export const TICK = 1 / 240, SUB = 4, SUBA = 2, H = TICK / SUB;
export const LEVEL = [{ pace: .885, err: .05, def: .3 }, { pace: .935, err: .035, def: .7 }, { pace: .972, err: .02, def: 1 }];
/* characters of the other drivers, front to back about 1.8 % in lap time */
export const CHARS = [[1.010, .9, .6, .55, .75, .95], [1.007, .85, .45, .6, .92, .9], [1.005, 1, .95, 1.25, .6, .6], [1.003, .92, .7, .8, .7, .8], [1.001, .84, .55, .9, .97, .7], [.999, .98, .85, 1.4, .5, .5], [.997, .8, .3, .6, .65, .95], [.996, .9, .75, 1.1, .8, .6], [.994, .86, .5, 1.5, .55, .45], [.993, .88, .6, .9, .7, .8], [.991, .95, .8, 1.2, .6, .6], [.990, .85, .4, .7, .85, .9], [.988, .9, .65, 1, .6, .7], [.987, .82, .5, .8, .7, .85], [.985, .94, .9, 1.4, .5, .5], [.984, .86, .45, .9, .75, .8], [.982, .88, .6, 1.1, .6, .7], [.980, .84, .5, 1, .65, .75], [.978, .9, .7, 1.3, .55, .6]].map(([pace, brk, agg, err, st, con]) => ({ pace, brk, agg, err, st, con }));

const between = (a, b, L) => { let d = a - b; return d - Math.round(d / L) * L; };

export class Race {
  /* c: { T, lanes, tab: tables by grip [[1, t], [.8, t], ...], drs: Uint8Array (samples where the wing may open), sect: [f1, f2], wall(s, side), soft(s, side), puddles, spec }
     o: { mode: 'race' | 'free' | 'quali', laps, level, rivals, slot, weather, tyre, help, brakeHelp, dmg: 'full' | 'visual' | 'off', extra, seed } */
  constructor(c, o) {
    Object.assign(this, c); this.o = { mode: 'race', laps: 3, level: 1, rivals: 19, slot: 11, weather: 'dry', help: 1, brakeHelp: 1, dmg: 'visual', seed: 1, ...o }; const T = this.T; this.rn = rng(this.o.seed * 7919 + 13); this.seed = this.o.seed; this.events = []; this.t = 0; this.state = 'grid'; this.light = 0; this.lit = 0; this.hold = .4 + this.rn() * 2.2; this.over = false;
    this.w = new Weather(T, this.o.weather, this.puddles); this.wet = 0; this.gripV = 1; this.tyre = this.o.tyre || { dry: 'S', light: 'I', heavy: 'W', change: 'I' }[this.o.weather] || 'S'; this.setGrip(true);
    this.input = { s: 0, gas: 0, brk: 0, boost: 0 }; this.cars = []; const n = this.o.mode === 'race' ? this.o.rivals : 0, sp = { ...SPEC, ...this.spec, ...(this.o.mode === 'race' ? { fuel: 30 + this.o.laps * 2.2 } : {}) };
    const slot = Math.min(n, this.o.slot - 1); for (let i = 0, k = 0; i <= n; i++) { const mine = i === slot, car = this.o.extra && mine ? new ExtraCar(this.surfaceTrack(), sp) : new Car(this.surfaceTrack(), this.o.extra ? { ...sp, muY: sp.muY * 1.24, muX: sp.muX * 1.36, brkMax: 62e3, Pice: sp.Pice * 1.32 } : sp); if (mine) { this.me = car; car.me = 1; car.calm = this.o.dmg === 'full' ? 0 : .3; /* a knock from another car turns the player round less */ } else { car.ai = new AI(this, car, k, CHARS[k % CHARS.length], LEVEL[this.o.level]); car.no = k++; } this.cars.push(car); }
    this.help = new Help(T, this.tab[0][1]); this.cars.forEach((car, i) => this.place(car, i)); this.order = this.cars.slice(); this.rules = this.o.rules && this.o.mode === 'race' ? new Rules(this) : null; this.start();
  }
  emit(e) { e.at = this.t; this.events.push(e); } // at = race clock; time belongs to the event itself (lap, sector)
  /* the road the cars feel: the circuit plus water */
  surfaceTrack() { return this._st || (this._st = Object.assign(Object.create(this.T), { surface: (s, lat, o) => { this.T.surface(s, lat, o); const w = this.w; if (this.rules && this.cur) o.g *= this.cur.tg; if (w.kind !== 'dry') { const ld = lat - this.T.samp(this.T.line, s), f = w.filmAt(s, lat, ld), p = o.t < 3 ? w.puddle(s, lat) : 0, ty = this.tyre; let g = tyreGrip(ty, f); if (w.film > .06) g *= 1 - .055 * ss(1.8, .5, Math.abs(ld)) * ss(.05, .3, f); // rubber on the usual line is slippery when wet
        if (o.t === 1) g *= .86; const v = this.cur ? this.cur.vx : 40; if (p > .02) g *= 1 - .55 * p * ss(22, 75, v) * (ty === 'W' ? .55 : ty === 'I' ? .8 : 1.2); o.g *= Math.max(.12, g); o.w = f; o.p = p; } else { o.w = o.p = 0; if (this.tyre === 'I') o.g *= .9; if (this.tyre === 'W') o.g *= .82; } return o; } })); }
  setGrip(now) { // the best speeds for the road as it is; renewed now and then while the weather changes
    const T = this.T, g = this.w.kind === 'dry' && this.tyre !== 'I' && this.tyre !== 'W' ? 1 : tyreGrip(this.tyre, this.w.film * (1 - .5 * this.w.line)) * .975; if (!now && Math.abs(g - this.gripNow) < .012) return; this.gripNow = g; const tb = this.tab; let a = tb[0], b = tb[0]; for (const t of tb) { if (t[0] >= g) a = t; } for (let i = tb.length - 1; i >= 0; i--) if (tb[i][0] <= g) b = tb[i]; const m = a === b ? 0 : (a[0] - g) / (a[0] - b[0]);
    this.lanes.prof = this.lanes.prof || []; for (let j = 0; j < 3; j++) { const A = speedProfile(T, a[1], this.lanes.k[j], this['_a' + j] || (this['_a' + j] = new Float64Array(T.N)), { ds: this.lanes.ds[j], drs: this.w.kind === 'dry' ? this.drsZone : null }), B = m ? speedProfile(T, b[1], this.lanes.k[j], this['_b' + j] || (this['_b' + j] = new Float64Array(T.N)), { ds: this.lanes.ds[j] }) : A, P = this.lanes.prof[j] || (this.lanes.prof[j] = new Float64Array(T.N)); for (let i = 0; i < T.N; i++) P[i] = lerp(A[i], B[i], m); }
    if (this.o.extra) for (let j = 0; j < 3; j++) { extraProfile(T, this.lanes.k[j], this.lanes.prof[j]); const w = Math.sqrt(this.gripNow); if (w < 1) for (let i = 0; i < T.N; i++) this.lanes.prof[j][i] *= w; }
    T.prof.set(this.lanes.prof[1]); this.wet = this.w.kind === 'dry' ? 0 : ss(.02, .5, this.w.film);
    // where the racing line crosses standing water the wise driver is slower
    if (this.w.pud > .02 && this.w.kind !== 'dry') { const k = this.tyre === 'W' ? .55 : this.tyre === 'I' ? .8 : 1.2; for (let j = 0; j < 3; j++) { const P = this.lanes.prof[j], ln = this.lanes.line[j], N = T.N, q = this._pq || (this._pq = new Float64Array(N)); for (let i = 0; i < N; i++) { const s = i * T.DS; q[i] = Math.max(this.w.puddle(s, ln[i] - .8), this.w.puddle(s, ln[i] + .8)); } for (let i = 0; i < N; i++) { const p = Math.max(q[i], q[(i + 2) % N], q[(i + N - 2) % N]); if (p > .02 && Math.abs(this.lanes.k[j][i]) > .0008) P[i] *= Math.sqrt(1 - .5 * p * ss(22, 75, P[i]) * k); } for (let r = 0; r < 2; r++) for (let i = N - 1; i >= 0; i--) { const n = P[(i + 1) % N]; P[i] = Math.min(P[i], Math.sqrt(n * n + 2 * (13 + .0032 * n * n) * T.DS)); } } T.prof.set(this.lanes.prof[1]); }
    if (!this.nextCorner) { const N = T.N, q = this.nextCorner = Array.from({ length: N }, () => ({ d: 1e4, side: 0 })), k = this.lanes.k[1], pr = this.lanes.prof[1]; let d = 1e4, sd = 0; for (let r = 0; r < 2; r++) for (let i = N - 1; i >= 0; i--) { if (Math.abs(k[i]) > .0052 && pr[i] < 74) { d = 0; sd = Math.sign(k[i]); } else d += T.DS; q[i].d = d; q[i].side = sd; } let i = 0; while (i < N && q[i].d > 0) i++; while (i < N && (q[i].d === 0 || q[i].d < 90)) i++; this.t1 = Math.min(i * T.DS, 1100); }
  }
  place(car, i) { const T = this.T, race = this.o.mode === 'race', s = race ? -9 - i * 8 : this.o.mode === 'quali' ? -Math.min(T.L * .25, 420) : -60, side = this.poleSide || -1, lat = race ? (i & 1 ? -side : side) * Math.min(3.2, T.samp(T.hl, s) - 2.4) : T.samp(T.line, s); let v = 0; if (this.o.mode === 'quali') v = Math.min(60, T.samp(T.prof, s) * .85); car.reset(((s % T.L) + T.L) % T.L, lat, v); car.dist = s; car.i0 = i; car.lapT = 0; car.lap = 0; car.laps = []; car.best = 0; car.sec = []; car.marks = []; car.done = 0; car.out = 0; car.tow = car.dirty = 0; car.drsOpen = 0; car.dmg = { fl: 0, fr: 0, rw: 0, wh: [0, 0, 0, 0], fr0: 0 }; car.stuck = 0; car.ers = 1; if (car.ai) car.ai.u.brk = .5; }
  start() { if (this.o.mode === 'quali' || this.o.mode === 'free') { this.state = 'race'; this.light = 99; this.emit({ t: 'go' }); } for (const c of this.cars) if (c.ai) c.ai.start(); }
  /* one tick */
  tick(ctl) {
    const T = this.T, h = TICK, go = this.state !== 'grid', me = this.me, I = this.input; this.t += h;
    if (!go) { this.light += h; const n = Math.min(5, Math.floor(this.light / 1)); if (n > this.lit) { this.lit = n; this.emit({ t: 'light', n }); } if (this.light > 5 + this.hold) { this.state = 'race'; this.raceT = 0; this.emit({ t: 'go' }); } } else this.raceT = (this.raceT || 0) + h;
    this.w.step(h, this.cars.length); if ((this._g = (this._g || 0) + h) > 2) { this._g = 0; if (this.w.kind !== 'dry') this.setGrip(); }
    // cars well away from the player are worked out in coarser steps
    if (((this._f = (this._f | 0) + 1) & 31) === 0) for (const c of this.cars) if (c !== me) c.far = (this.o.far || Math.abs(between(c.dist, me.dist, T.L)) > 90) && c.vx > 14 && this.t - (c.scr || -9) > 1 ? 1 : 0;
    // slipstream and dirty air
    if ((this._k = (this._k | 0) + 1) % 8 === 0) for (const c of this.cars) { let tow = 0, dirty = 0; for (const q of this.cars) if (q !== c) { const g = between(q.dist, c.dist, T.L); if (g > 3 && g < 75) { const l = Math.abs(q.lat - c.lat), k = ss(2.6, .9, l); tow = Math.max(tow, k * ss(75, 6, g) * ss(25, 55, q.vx)); dirty = Math.max(dirty, k * ss(45, 5, g) * ss(20, 50, q.vx)); } } c.tow = damp(c.tow, tow, 5, h * 8); c.dirty = damp(c.dirty, dirty, 5, h * 8); }
    for (const c of this.cars) {
      this.cur = c; if (this.rules && this.rules.drive(c, h)) { c.uN = { thr: 0, brk: 0, ers: 0 }; continue; } const mine = c === me, n = mine ? SUB : c.far ? 1 : SUBA, dt = h / n; let u;
      for (let k = 0; k < n; k++) {
        if (mine && !ctl) { u = this.u || (this.u = {}); const f = this.finished ? 0 : 1; if (f && this.o.extra) { u.s = I.s; u.thr = go ? I.gas : 0; u.brk = go ? I.brk : 1; u.assist = this.o.help; u.ers = I.boost ? 1 : 0; u.grip = this.w.kind === 'dry' ? 1 : c.w[0].g * .5 + c.w[2].g * .5; } else if (f) { this.help.act(c, I.s, go ? I.gas : 0, go ? I.brk : 1, this.o.help, this.o.brakeHelp, dt, u); if (!go) { u.thr = 0; u.brk = 1; u.del *= .25; } u.ers = I.boost && c.ers > .01 ? 1 : this.rules ? [.42, .70, .93][c.em] : .70; u.drs = c.drsOpen ? 1 : 0; } else if (this.auto) this.auto.act(c, dt, u); u.tow = c.tow; u.dirty = c.dirty; }
        else if (mine) { u = ctl(c, dt); if (!go) { u.thr = 0; u.brk = 1; u.del = 0; } u.tow = c.tow; u.dirty = c.dirty; }
        else if ((k & 1) === 0 || !u) u = c.ai.act(n === 1 ? dt : dt * 2, go);
        this.dmgAct(c, u); c.step(dt, u); if (!go) { c.vx = c.vy = c.r = 0; }
      }
      c.uN = u; this.drs(c, u);
    }
    // contact
    const C = this.cars, soft = this.soft; for (let i = 0; i < C.length; i++) for (let j = i + 1; j < C.length; j++) { const a = C[i], b = C[j]; if (a.gone || b.gone || a.pit || b.pit || a.ghost > 0 || b.ghost > 0 || Math.abs(a.x - b.x) > 6 || Math.abs(a.z - b.z) > 6) continue; const r = carCar(a, b, h); if (r) this.touch(a, b, r); }
    this.cur = null; for (const c of C) { if (c.gone || c.pit) continue; if (c.ghost > 0) c.ghost -= h; const r = carWall(c, T, this.wall, soft, h); if (r) this.hitWall(c, r); this.after(c, h); }
    if (this.rules) this.rules.tick(h); this.timing(h);
  }
  drs(c, u) { const T = this.T, f = this.drsZone; if (!f || this.wet > .1) { c.drsOpen = 0; return; } const z = f[c.i]; if (!z || u.brk > .05 || u.thr < .3) { if (c.drsOpen) c.drsOpen = 0; if (!z) c.drsOk = 0; return; } if (c.drsZ !== z) { c.drsZ = z; if (this.o.mode !== 'race') c.drsOk = 1; else { c.drsOk = 0; if (c.dist > T.L) for (const q of this.cars) { const g = between(q.dist, c.dist, T.L); if (q !== c && g > 2 && g < Math.max(20, c.vx)) c.drsOk = 1; } } } if (c.drsOk && c.vx > 40 && Math.abs(c.ay) < 22) { if (!c.drsOpen) { c.drsOpen = 1; if (c === this.me) this.emit({ t: 'drs' }); } } }
  dmgAct(c, u) { if (this.o.dmg !== 'full') return; const d = c.dmg; u.dmgCl = 1 - .16 * (d.fl + d.fr) / 2 - .2 * d.rw; u.dmgCd = 1 + .04 * (d.fl + d.fr) / 2 - .04 * d.rw; }
  touch(a, b, r) {
    const now = this.t, key = a.i0 * 64 + b.i0; this._h = this._h || {}; if (r.J < .25) { a.scr = b.scr = now; return; } const fresh = now - (this._h[key] || -9) > .35; this._h[key] = now; const big = r.J;
    for (const [c, s] of [[a, 1], [b, -1]]) { const k = Math.cos(c.psi), q = Math.sin(c.psi), dx = r.x - c.x, dz = r.z - c.z, f = q * dx + k * dz, rt = -k * dx + q * dz; this.hurt(c, big, f, rt, c === a ? b : a); }
    if (fresh) this.emit({ t: 'touch', a: this.cars.indexOf(a), b: this.cars.indexOf(b), J: big, x: r.x, z: r.z, y: a.o.y0 || 0, side: r.side, me: a === this.me || b === this.me });
  }
  hitWall(c, r) { const now = this.t; if (r.J < .4) { c.scr = now; c.scrS = r.side; c.scrX = r.x; c.scrZ = r.z; return; } const fresh = now - (c.wallT || -9) > .3 || r.J > (c.wallJ || 0) * 1.5; c.wallT = now; c.wallJ = r.J; this.hurt(c, r.J * 1.15, r.cf || 0, r.cr || 0, null); if (fresh) this.emit({ t: 'wall', c: this.cars.indexOf(c), J: r.J, into: r.into, x: r.x, z: r.z, side: r.side, soft: r.soft, me: c === this.me }); }
  /* what breaks: J = speed change in m/s, (f, r) = where on the car */
  hurt(c, J, f, r, by) { const d = c.dmg, ev = (part, lvl) => this.emit({ t: 'break', c: this.cars.indexOf(c), part, lvl, me: c === this.me }); if (c === this.me) this.hitT = this.t; if (this.o.dmg === 'off') return; if (f > 1.4 && J > 1) c.wing = Math.min(100, (c.wing || 0) + Math.round(J * 5)); if (f > 1.6 && J > 2.6) { const k = r < 0 ? 'fl' : 'fr', o = r < 0 ? 'fr' : 'fl', v = J > 5 ? 1 : .5; if (v > d[k]) { d[k] = v; ev(k, v); } if (J > 6 && d[o] < 1) { d[o] = 1; ev(o, 1); } } if (f < -1.8 && J > 3.2 && d.rw < (J > 6 ? 1 : .5)) { d.rw = J > 6 ? 1 : .5; ev('rw', d.rw); }
    if (J > (by ? 15 : 11) && !(by && c.calm)) { const w = (f > 0 ? 0 : 2) + (r > 0 ? 1 : 0); if (!d.wh[w]) { d.wh[w] = 1; ev('wh' + w, 1); } if (!c.out) { c.out = 1; c.outT = this.t; this.emit({ t: 'out', c: this.cars.indexOf(c), J, me: c === this.me }); } } }
  after(c, h) { const T = this.T; if (c.out) { const f = Math.exp(-h * (.35 + (c.dmg.wh.some(x => x) ? .5 : 0))); c.vx *= f; c.vy *= f; } const o = c.o, e = wrapA(Math.atan2(o.tx, o.tz) - c.psi);
    if (c.ai && !c.out && this.state !== 'grid') { if (c.vx < 3 && this.raceT > 6) c.stuck += h; else c.stuck = Math.max(0, c.stuck - h * 2); if (c.stuck > 3.5 || Math.abs(e) > 1.7 && c.vx < 6) this.rescue(c); }
    if (c.out && this.t - c.outT > 9) { if (c.ai) c.gone = 1; else c.ghost = 1; } } // cleared away by the marshals; nobody runs into what is no longer there
  /* back on the road at a place where nobody is; for two seconds others can pass through */
  rescue(c) { const T = this.T, v = Math.min(Math.max(c.vx, 8), 18), d = c.dist, free = s => this.cars.every(q => q === c || q.gone || Math.abs(between(q.dist, s, T.L)) > 9); let k = 0; if (c !== this.me) while (k < 60 && !free(d - k)) k += 6; if (k >= 60) { c.stuck = 2; return; } const s = ((c.s - k) % T.L + T.L) % T.L; c.reset(s, T.samp(T.line, s), v); c.dist = d - k; c.stuck = 0; c.ghost = 2; if (c.ai) { c.ai.lane = c.ai.aim = 0; c.ai.dw = 0; } this.emit({ t: 'reset', c: this.cars.indexOf(c), me: c === this.me }); }
  timing(h) {
    const T = this.T, L = T.L, race = this.o.mode === 'race'; if (this.state === 'grid') return;
    for (const c of this.cars) {
      const d1 = c.dist, v = Math.max(c.vx, 1), n = Math.floor(d1 / 20); if (d1 > 0 && n > (c.mk ?? -1)) { c.mk = n; c.marks[n % 4096] = this.raceT; }
      if (d1 >= 0 && c.t0 === undefined) { c.t0 = this.raceT - d1 / v; c.lap = 1; c.valid = 1; if (c === this.me) this.emit({ t: 'lapStart', lap: 1 }); }
      if (c.t0 === undefined) { if (race) { c.t0 = 0; c.lap = 1; c.valid = 1; } continue; }
      c.lapT = this.raceT - c.t0; const f = d1 - (c.lap - 1) * L, k = c.sec.length; if (c.off >= 4) c.wideT = (c.wideT || 0) + h; else c.wideT = 0; if (c.wideT > .15 && Math.abs(c.lat) > 7) c.valid = 0;
      if (k < 2 && f >= this.sect[k] * L) { const t = c.lapT - (f - this.sect[k] * L) / v; c.sec.push(t); if (c === this.me) this.emit({ t: 'sector', n: k, time: t - (k ? c.sec[k - 1] : 0), split: t }); }
      if (d1 >= c.lap * L) { const t = this.raceT - (d1 - c.lap * L) / v, lt = t - c.t0; c.laps.push(lt); const s3 = lt - (c.sec[1] || 0), best = c.valid && (!c.best || lt < c.best); if (best) c.best = lt; if (c === this.me) this.emit({ t: 'lap', lap: c.lap, time: lt, sec: [c.sec[0], c.sec[1] - c.sec[0], s3], best, valid: c.valid }); else this.emit({ t: 'rivalLap', c: this.cars.indexOf(c), lap: c.lap, time: lt }); c.sec = []; c.t0 = t; c.lap++; c.valid = 1; if (race && c.lap > this.o.laps && !c.done) { c.done = t + (this.rules ? this.rules.end(c) : 0); this.emit({ t: 'finish', c: this.cars.indexOf(c), me: c === this.me }); if (c === this.me) { this.finished = true; this.auto = new Driver(T, this.lanes.line[1], this.lanes.k[1], this.lanes.prof[1], { pace: .7 }); } } }
    }
    if ((this._o = (this._o | 0) + 1) % 24 === 0) { const o = this.order, key = c => c.done ? 1e9 - c.done : c.out ? -1e6 + c.dist : c.dist; for (let i = 1; i < o.length; i++) { const c = o[i]; let j = i - 1; while (j >= 0 && key(o[j]) < key(c) - .3) { o[j + 1] = o[j]; j--; } o[j + 1] = c; } o.forEach((c, i) => { if (c.pos && c.pos !== i + 1) this.emit({ t: 'pos', c: this.cars.indexOf(c), from: c.pos, to: i + 1 }); c.pos = i + 1; }); }
  }
  /* seconds car b is behind car a, from the time each passed the same place */
  gap(a, b) { const n = Math.min(a.mk ?? -1, b.mk ?? -1); if (n < 0) return 0; const x = a.marks[n % 4096], y = b.marks[n % 4096]; return x === undefined || y === undefined ? 0 : y - x; }
}
