// A stage for the commentary: a race that follows a script instead of physics. It offers only what ARCH.md promises, so it also shows that the commentary needs nothing else.
// Every car drives the same ideal lap, some seconds behind the ideal car: gaps in seconds are the script. late(i, t) = seconds car i is behind the ideal car at race time t.
const ss = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
export class Stage {
  /* T: the circuit, o: { laps, mode, dmg }, n: cars, me: place on the grid, late, sky(t) = { rain, film, line, pud }, tyre, script: [[time, race => events or changes], ...], lapTimes: only for one car: seconds for every lap */
  constructor(T, { o = {}, n = 20, me = 11, late = (i) => i * .9, sky = null, tyre = 'S', script = [], lapTimes = null, hold = 1.2 }) {
    this.o = { mode: 'race', laps: 3, level: 1, rivals: n - 1, weather: sky ? 'heavy' : 'dry', help: 1, brakeHelp: 1, dmg: 'visual', ...o }; Object.assign(this, { late, sky, tyre, script: script.slice(), lapTimes, wait: 5 + hold, t: 0, raceT: 0, light: 0, lit: 0, state: this.o.mode === 'race' ? 'grid' : 'race', events: [], finished: false, _o: 0 });
    this.T = { L: T.L, DS: T.DS, N: T.N, samp: (a, s) => T.samp(a, s), hl: T.hl, hr: T.hr, line: T.line, prof: T.prof, kap: T.kap, cy: T.cy }; this.w = { rain: 0, film: 0, line: 0, pud: 0 }; let no = 0;
    this.cars = Array.from({ length: n }, (_, i) => ({ x: 0, z: 0, psi: 0, vx: 0, vy: 0, r: 0, ax: 0, ay: 0, s: 0, lat: 0, dist: -9 - 8 * i, gear: 1, rpm: 4000, ers: .6, drsOpen: 0, xf: 0, xr: 0, off: 0, w: [0, 1, 2, 3].map(() => ({ t: 0, Fz: 2000, om: 0, k: 0, h: 0, hd: 0, r: .1, w: 0, p: 0 })), uN: { thr: 0, brk: 0, del: 0 }, tow: 0, dirty: 0, lap: 0, laps: [], lapT: 0, sec: [], best: 0, valid: 1, pos: 0, done: 0, out: 0, dmg: { fl: 0, fr: 0, rw: 0, wh: [0, 0, 0, 0] }, marks: [], no: i === me - 1 ? undefined : no++, i, side: i & 1 ? 1.6 : -1.6 }));
    this.me = this.cars[me - 1]; this.me.me = 1; this.order = this.cars.slice();
    // the ideal car: distance by time, from a standing start; a flying lap in qualifying
    const D = this.D = [0], h = .02; let d = 0, v = this.o.mode === 'race' ? 0 : 60; for (let k = 1; k < (this.o.laps + 3) * 130 / h; k++) { const p = T.samp(T.prof, d + v * .3) * .97; v = v < p ? Math.min(p, v + 13 * h * (v > 60 ? .5 : 1)) : Math.max(p, v - 40 * h); d += v * h; D.push(d); } this.h = h; if (this.o.mode !== 'race') { this.events.push({ t: 'go', time: 0 }); this.me.dist = -300; }
  }
  at(t) { if (t <= 0) return t * 12; const u = t / this.h, k = Math.floor(u), D = this.D; return k + 1 >= D.length ? D[D.length - 1] : D[k] + (D[k + 1] - D[k]) * (u - k); }
  emit(e) { this.events.push({ ...e, time: this.t }); }
  /* as in race.js: when did both pass the same place */
  gap(a, b) { const n = Math.min(a.marks.length, b.marks.length) - 1; return n < 1 ? 0 : b.marks[n] - a.marks[n]; }
  tick(h = 1 / 60) {
    this.t += h; const race = this.o.mode === 'race', T = this.T, L = T.L; if (this.sky) Object.assign(this.w, this.sky(this.t));
    if (this.state === 'grid') { this.light += h; const n = Math.min(5, Math.floor(this.light)); if (n > this.lit) { this.lit = n; this.emit({ t: 'light', n }); } if (this.light > this.wait) { this.state = 'race'; this.emit({ t: 'go' }); } } else this.raceT += h;
    while (this.script.length && this.raceT >= this.script[0][0] && this.state === 'race') { const f = this.script.shift()[1]; for (const e of [].concat(f(this) || [])) if (e && e.t) this.emit(e); }
    if (this.state !== 'race') return; const t = this.raceT;
    for (const c of this.cars) {
      const d0 = c.dist; if (race) { const k = ss(3, 75, t), a = this.at(t) - 9 - 8 * c.i, b = this.at(t - this.late(c.i, t)); if (c.stop === undefined) c.dist = Math.max(d0, a + (b - a) * k); else if (c.crawl) c.dist += c.crawl * h; }
      else { const lt = this.lapTimes[Math.min(this.lapTimes.length - 1, Math.max(0, c.lap - 1))], v = c.dist < 0 ? 60 : L / lt; if (c.stop === undefined) c.dist += v * h; }
      while (c.dist >= c.marks.length * 20) c.marks.push(t);
      c.vx = race || c.stop !== undefined ? (c.dist - d0) / h : T.samp(T.prof, c.s); c.s = ((c.dist % L) + L) % L; const p = T.samp(T.prof, c.s), q = T.samp(T.prof, c.s + 25); if (c.latWant === undefined) c.lat = T.samp(T.line, c.s) * .6 + c.side * (this.close(c) ? 1 : .3); else c.lat = c.latWant; c.uN.brk = q < p - 1.5 ? .9 : 0; c.uN.thr = q > p - .4 ? 1 : .2;
      if (c.out && !c.hidden) continue; if (c.dist >= 0 && !c.lap) { c.lap = 1; c.t0 = t; if (c === this.me) this.emit({ t: 'lapStart', lap: 1 }); } if (!c.lap) continue; c.lapT = t - (race && c.lap === 1 ? 0 : c.t0); const f = c.dist - (c.lap - 1) * L, k = c.sec.length;
      if (k < 2 && f >= [.28, .72][k] * L) { c.sec.push(c.lapT); if (c === this.me) this.emit({ t: 'sector', n: k, time: c.lapT - (k ? c.sec[0] : 0), split: c.lapT }); }
      if (f >= L) { const x = c.lapT, best = c.valid && (!c.best || x < c.best), sec = [c.sec[0], c.sec[1] - c.sec[0], x - c.sec[1]]; c.laps.push(x); if (best) c.best = x; if (c === this.me) this.emit({ t: 'lap', lap: c.lap, sec, best, valid: c.valid }); else this.emit({ t: 'rivalLap', c: c.i, lap: c.lap }); c.sec = []; c.t0 = t; c.lap++; c.valid = 1; c.lapT = 0; if (race && c.lap > this.o.laps && !c.done) { c.done = t; this.emit({ t: 'finish', c: c.i, me: c === this.me }); if (c === this.me) this.finished = true; } }
    }
    if ((this._o += h) > .1) { this._o = 0; const key = c => c.done ? 1e9 - c.done : c.out ? c.dist - 1e6 : c.dist; this.order.sort((a, b) => key(b) - key(a)); this.order.forEach((c, i) => { if (c.pos && c.pos !== i + 1) this.emit({ t: 'pos', c: c.i, from: c.pos, to: i + 1 }); c.pos = i + 1; }); }
  }
  close(c) { return this.cars.some(q => q !== c && Math.abs(q.dist - c.dist) < 9); }
  car(p) { return this.order[p - 1]; }
  halt(c, crawl = 0) { c.stop = this.raceT - this.late(c.i, this.raceT); c.crawl = crawl; }
}
