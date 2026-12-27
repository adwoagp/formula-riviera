// Live commentary on a race, a qualifying run or free laps. Two people talk: the lead commentator (0) and the analyst (1).
// Every picture this class looks at the race object and puts calls in a short queue. A line is worded only at the moment it is spoken, from the race as it is at that moment,
// and it is dropped when it is no longer true. Quiet moments are filled with talk about the race, the circuit, the weather and driving. All lines are in lines.js.
import { POOLS, ASK } from './lines.js';
import { num, ord, count, gapW, diffW, timeW, cap, surname, spoken } from './words.js';
import { Places } from './places.js';
import { Voice } from './voice.js';

const { abs, min, max, floor, sign } = Math, damp = (a, b, k, h) => b + (a - b) * Math.exp(-k * h), ramp = (a, b, x) => min(1, max(0, (x - a) / (b - a)));
const REUSE = 610;      // seconds until the same line may come back
const CLEAR = 4;        // metres a car must be ahead before a pass is called: noses side by side are not a pass
const US = ['the number seven', 'our driver', 'the Voltara', 'the number seven', 'our number seven', 'the Voltara'];
const DR = ['our driver', 'the number seven', 'our driver', 'our number seven'];
const WHEEL = ['front left', 'front right', 'rear left', 'rear right'], SECTOR = ['first', 'second', 'last'];
const hidden = () => typeof document !== 'undefined' && document.hidden;
/* how long a text takes to say, in seconds: measured with the voices of Windows, which are silent for half a second after the last word */
const est = (t, rate) => .8 + t.length / (15 * rate) + (t.match(/[.!?] /g) || []).length * .7 + (t.match(/, /g) || []).length * .2;
/* "[wet,!rain] text": the conditions of a line and the places to fill */
const read = (t, more) => { const m = t.match(/^\[([^\]]*)\]\s*/), s = m ? t.slice(m[0].length) : t; return { t: s, need: [...new Set((s.match(/\{\w+\}/g) || []).map(k => k.slice(1, -1)))], when: m ? m[1].split(',') : [], fit: m && m[1].split(',').some(k => !/^(!|(race|solo|quali|free|dry|day|big|S)$)/.test(k)) ? 2.5 : 1, u: 0, ...more }; };
const size = l => l.t.length + l.need.length * 8; // letters of a line once its places are filled, roughly
const start2 = l => l.t.split(' ').slice(0, 2).join(' ').replace(/[,.!?]/g, ''), start1 = l => l.t.split(' ')[0].replace(/[,.!?]/g, '');
/* a line for the voice: [{ say, ends }]. Usually one piece; very long texts are cut in two, because browser voices can stall on them.
   say = the words as they are spoken, ends = where a new sentence begins: there something more important may take over */
const pieces = t => { const out = []; for (const x of t.split(/(?<=[.!?])\s+/)) { const w = spoken(x), l = out[out.length - 1]; if (l && l.say.length + w.length < 150) { l.ends.push(l.say.length + 1); l.say += ' ' + w; } else out.push({ say: w, ends: [] }); } return out; };

export class Talk {
  /* say: 'voice' | 'text' | 'off'. onText(text, who) shows a subtitle, an empty text hides it. rnd: other random numbers, for tests */
  constructor({ say = 'voice', onText = () => {}, rnd = Math.random } = {}) {
    this.onText = onText; this.rnd = rnd; this.v = new Voice(); this._mode = ['voice', 'text', 'off'].includes(say) ? say : 'voice';
    this.T = 1000; this.r = this.s = this.now = null; this.q = []; this.free = 0; this.paused = false; this.vol = 1; this.log = []; this.open = []; this.first = ''; this.usN = 0; this.slow = 1; // T: own clock, lines remember when they were used
    this.P = {}; for (const k in POOLS) { const [who, e, text] = POOLS[k]; this.P[k] = text.split('\n').map(t => read(t, { who, e })); }
    this.ask = ASK.map(([a, b]) => read(a, { b }));
    if (typeof document !== 'undefined' && document.addEventListener) { const f = () => { if (hidden()) this.clear(); }; document.addEventListener('visibilitychange', f); if (typeof addEventListener === 'function') addEventListener('pagehide', () => this.clear()); }
  }
  get mode() { return this._mode; }
  set mode(m) { if (!['voice', 'text', 'off'].includes(m) || m === this._mode) return; this._mode = m; if (m === 'off') this.clear(); else if (m === 'text' && this.now?.voiced) { this.v.stop(); this.now.voiced = false; this.now.end = this.T + 1; } }
  get duck() { return this.vol; }
  unlock() { if (this._mode === 'voice') this.v.unlock(); }
  pause(on) { this.paused = !!on; if (on) this.clear(); else this.free = max(this.free, this.T + .5); }
  stop() { this.clear(); this.r = this.s = null; }
  clear() { this.q = []; this.hush(); }

  /* a new event begins. info: see dev/next/ARCH.md; two more may be given: me = the player's name, best = the player's best lap here so far in seconds */
  start(race, info = {}) {
    this.clear(); this.r = race; this.i = info; this.paused = false; this.free = this.T + .3; this.hold = this.talkT = this.allT = 0; this.topic = {};
    const C = race.cars, me = this.me = C.indexOf(race.me); this.N = C.length; this.names = C.map(c => c === race.me ? null : surname(info.drivers?.[c.no]?.name) || 'a rival'); this.map = new Places(race.T, info.corners, info.lenKm);
    // what a lap takes is told only on a dry road
    const facts = (info.facts || []).filter(f => typeof f === 'string' && f.length < 170 && !(race.w.film > .15 && /\b(minutes?|seconds?)\b/i.test(f))).sort(() => this.rnd() - .5);
    this.s = { t: 0, said: 0, facts, grid: race.order.indexOf(race.me) + 1, ah: C.map(c => c.dist > race.me.dist), pend: [], swap: {}, slip: C.map(() => -99), trouble: -99, lead: -1, leadC: -1, leadT: 0, gaps: [], gapT: 0, laps: [], fast: 1e9, fastBy: -1, outs: [], hitAt: -99, hitRank: -1, hits: 0, brks: 0, clean: 0, off: 0, slow: 0, rolling: true, wrong: 0, side: 0, tow: 0, boost: 0, full: 0, alone: 0, low: 0, lowSaid: 0, told: {}, cur: [], ref: null, wt: 0 };
  }

  /* ---------- every picture ---------- */
  tick(dt) {
    if (!(dt > 0)) return; this.T += dt; const live = this.r && !this.paused && this._mode !== 'off' && !hidden(), loud = !!this.now?.voiced && live;
    this.vol = damp(this.vol, loud ? .5 : 1, loud ? 9 : 3.5, dt); if (!loud && this.vol > .995) this.vol = 1;
    if (!live) { if (this.r && !this.paused) this.watch(dt); if (this.now || this.q.length) this.clear(); return; } // while switched off they still follow the race, so that they know the story when they are back
    this.watch(dt); this.talk(dt);
  }

  /* ---------- small helpers ---------- */
  get isRace() { return this.r.o.mode === 'race'; }
  nm(c) { return !c ? null : c === this.r.me ? this.us() : this.names[this.r.cars.indexOf(c)]; }
  us(person) { const n = String(this.i.me || '').trim().slice(0, 24); this.usN++; return n ? (this.usN % 5 === 4 ? 'the number seven' : n) : (person ? DR : US)[this.usN % (person ? DR : US).length]; }
  /* our place, or 0 while a car is so close beside us that it is not decided */
  place() { const { r, s } = this, me = r.me; if (s.finP) return s.finP; const p = me.pos || r.order.indexOf(me) + 1; return r.state === 'grid' || me.out || !r.cars.some(c => c !== me && !c.out && !c.done && abs(c.dist - me.dist) < CLEAR) ? p : 0; }
  pos() { return this.s.finP || this.r.me.pos || this.r.order.indexOf(this.r.me) + 1; }
  /* seconds car b is behind car a, or null when that is not known */
  gap(a, b) { if (!a || !b) return null; const g = this.r.gap(a, b); return g > 0 && isFinite(g) ? g : null; }
  /* the cars directly ahead and behind that are still driving */
  near() { const o = this.r.order, i = o.indexOf(this.r.me), on = c => !c.out && !c.done; let a = null, b = null; for (let k = i - 1; k >= 0 && !a; k--) if (on(o[k])) a = o[k]; for (let k = i + 1; k < o.length && !b; k++) if (on(o[k])) b = o[k]; return { a, b }; }
  /* metres from our car to another one, along the road, positive ahead */
  metres(c) { const L = this.r.T.L, d = c.dist - this.r.me.dist; return d - Math.round(d / L) * L; }
  seen(c) { const d = this.metres(c); return d > -40 && d < 160 || this.r.order.indexOf(c) < 3; }
  /* seconds until the next time is due: the line, in qualifying also the end of a sector. Nobody should be in the middle of a story then */
  room() { const r = this.r, me = r.me, f = me.s / r.T.L; return me.out ? 99 : min(...[1, ...(r.o.mode === 'quali' ? r.sect || [] : [])].map(x => x > f ? (x - f) * r.T.L / max(me.vx, 30) : 99)); }
  /* the conditions in front of the lines */
  tag(k, d) {
    if (d?.tags && k in d.tags) return !!d.tags[k]; const { r, s, N } = this, w = r.w, m = r.o.mode, ty = r.tyre;
    switch (k) {
      case 'wet': return w.film > .15; case 'dry': return w.film < .05 && w.rain < .05; case 'rain': return w.rain > .06; case 'pour': return w.rain > .65; case 'drizzle': return w.rain > .06 && w.rain < .5; case 'stopped': return !!s.rained && w.rain < .04; case 'line': return w.line > .35;
      case 'night': return !!this.i.night; case 'day': return !this.i.night; case 'W': return ty === 'W'; case 'I': return ty === 'I'; case 'S': return ty !== 'W' && ty !== 'I'; case 'grooved': return ty === 'W' || ty === 'I';
      case 'race': return m === 'race'; case 'quali': return m === 'quali'; case 'free': return m === 'free'; case 'solo': return m !== 'race'; case 'big': return N >= 14; case 'hunt': { const g = this.gap(this.near().a, r.me); return g !== null && g < 2.5; } case 'crowd': return r.cars.filter(c => !c.out && !c.done && abs(c.dist - r.me.dist) < 110).length > 4; case 'later': return r.me.lap > 1; case 'mid': return this.pos() > 2 && this.pos() < N - 1; case 'same': return this.pos() === s.grid; case 'many': return abs(this.pos() - s.grid) > 2; case 'full': return r.o.dmg === 'full'; case 'whole': return !(r.me.dmg?.fl || r.me.dmg?.fr);
    } return false;
  }
  /* what every line may use */
  base() {
    const { r, s } = this, p = this.isRace ? this.place() : 0, g = s.grid, lap = max(1, r.me.lap || 1), k = r.o.laps - lap;
    return { me: r.me.out ? null : 1, dr: r.me.out ? null : 1, t: this.i.name || 'this circuit', at: '', cars: this.N >= 8 ? num(this.N) : null, p: p ? ord(p) : null, q: ord(g), n: p && p !== g ? count(abs(g - p), 'place') : null, lap: num(lap), total: num(r.o.laps || 1), laps: count(r.o.laps, 'lap'), togo: count(k + 1, 'lap'), left: k < 1 ? 'on the last lap' : 'with ' + num(k) + (k > 1 ? ' more laps' : ' more lap') + ' after this one' };
  }

  /* ---------- choosing a line ---------- */
  fits(kind, l, d, most) { return l.need.every(k => d[k] != null) && l.when.every(k => k[0] === '!' ? !this.tag(k.slice(1), d) : this.tag(k, d)) && !(most && size(l) > most) && !(/^track/.test(kind) && this.s.told[l.need.find(k => k !== 'me' && k !== 't') || l.t]); }
  /* is there something to say for this call right now? */
  can(x) { if (x.line) return true; const d = { ...this.base(), ...(x.d ? x.d() : {}) }; return !!this.P[x.kind]?.some(l => this.fits(x.kind, l, d)); }
  /* most: letters there is time for, brief: rather a short one, must: rather an old line than none */
  pick(kind, d, { must, most, brief } = {}) {
    const pool = this.P[kind], { s, T } = this; if (!pool) return null; const fits = l => this.fits(kind, l, d, most);
    let ok = pool.filter(l => (!l.u || T - l.u > REUSE) && fits(l)); if (!ok.length && must) ok = pool.filter(fits).sort((a, b) => a.u - b.u).slice(0, 2); if (!ok.length) return null;
    if (brief) { const x = ok.filter(l => size(l) < 60); if (x.length > 1) ok = x; } // more news is waiting: say it in fewer words
    // not the same opening words as just before, and new lines before used ones
    let v = ok.filter(l => !this.open.includes(start2(l)) && start1(l) !== this.first); if (!v.length) v = ok.filter(l => start1(l) !== this.first); if (!v.length) v = ok; const fresh = v.filter(l => !l.u); if (fresh.length) v = fresh;
    // a line made for exactly this situation (in the rain, from behind, into the wall) comes before one that always fits
    let sum = 0; for (const l of v) sum += l.fit; let x = this.rnd() * sum, i = 0; while (i < v.length - 1 && (x -= v[i].fit) > 0) i++; const l = v[i]; l.u = T; if (/^track/.test(kind)) s.told[l.need.find(k => k !== 'me' && k !== 't') || l.t] = 1; this.open.push(start2(l)); if (this.open.length > 6) this.open.shift(); this.first = start1(l);
    return { who: l.who, e: l.e, tpl: l.t, text: cap(l.t.replace(/\{(\w+)\}/g, (_, k) => k === 'me' || k === 'dr' ? this.us(k === 'dr') : d[k])) };
  }
  /* puts a call in the queue. p: how important, exp: seconds until it is old news, wait: not before, cut: may interrupt, ok(): is it still true, d(): what to fill in at the moment of speaking,
     then: [kind, chance, ok, then] what is added afterwards, opt: only if they have not talked too much, line: a finished line, said(): when it is really spoken */
  call(kind, o = {}) {
    if (this._mode === 'off' || !this.s) return; const p = o.p ?? 50; this.q = this.q.filter(x => x.kind !== kind && !(o.cut && x.p < p)); this.q.push({ ...o, kind, p, t: this.T, exp: this.T + (o.wait || 0) + (o.exp ?? 5), wait: this.T + (o.wait || 0) });
    if (this.q.length > 6) { this.q.sort((a, b) => b.p - a.p); this.q.length = 6; }
  }

  /* ---------- talking ---------- */
  talk(dt) {
    const { r, s, T } = this; let n = this.now; if (r.state !== 'grid') { const k = Math.exp(-dt / 40); this.allT = (this.allT + dt) * k; this.talkT = (this.talkT + (n ? dt : 0)) * k; }
    this.q = this.q.filter(x => x.exp > T && !(x.ok && !x.ok()));
    if (n) {
      if (this.q.some(x => x.cut && x.p > n.p && x.wait <= T && this.can(x))) { this.hush(); this.free = T + .13; } // the voice needs a moment after being cut off
      else if (n.voiced) { if (T > n.lim || !n.started && T - n.at > 4.5) { if (!n.started) this.v.blame(); this.v.stop(); n.voiced = false; n.i = 99; n.end = max(T + .2, n.at + n.len); } return; } // a voice that never starts or never ends is given up, the subtitle stays as long as it takes to read
      else if (T < n.end) { if (n.ends.length && T > n.at + n.len * n.ends[0] / n.say.length) this.sentence(n, n.ends[0]); if (this.now) return; }
      else if (n.i + 1 < n.parts.length && !this.better(n)) return this.piece(n);
      else {
        this.now = null; this.onText('', 0); const big = this.q.some(x => x.p >= 84 && x.wait <= T); this.free = T + (big ? .05 : n.spoke ? .08 + this.rnd() * .3 : (n.who ? .42 : .3) + this.rnd() * .35); // a spoken line has its own silence at the end
        const f = n.then, said = s.said; if (f && this.rnd() < f[1] && (!f[2] || f[2]())) this.call(f[0], { p: f[4] || 57, exp: 3.5, opt: !f[4], ok: f[4] ? f[2] : () => s.said === said && (!f[2] || f[2]()), d: () => n.more, then: f[3] }); // a remark on something is out of place once something else has been said
      }
    }
    if (T < this.free) return;
    const ready = this.q.filter(x => x.wait <= T).sort((a, b) => b.p - a.p || a.t - b.t), much = r.state === 'race' && !s.fin && this.allT > 12 ? this.talkT / this.allT : 0;
    const brief = this.isRace && (ready.length > 1 || this.log.length > 3 && T - this.log[this.log.length - 3].T < 12);
    // no stories in the first corner or when a lap time is due
    for (const x of ready) { if (much > .64 && x.opt || much > .7 && x.p < 60 || s.run && !s.fin && x.p < 50) continue; const more = x.d ? x.d() : {}, l = x.line || this.pick(x.kind, { ...this.base(), ...more }, { must: x.p >= 90, most: x.most, brief }); if (!l || x.opt && (est(l.text, 1) > this.room() + .8 || this.isRace && s.first !== 2 && r.state === 'race' && r.raceT < 25)) continue; this.q.splice(this.q.indexOf(x), 1); return this.speak(l, x, more); }
    if (r.state !== 'race' || s.fin || !s.go) return; if (this.isRace && !r.me.out && (!s.started || r.o.laps * r.T.L - r.me.dist < 11 * max(r.me.vx, 25))) return; // the last seconds belong to the finish
    // a quiet moment: leave room for the engine, more of it after a lot of talk
    const share = this.allT > 4 ? this.talkT / this.allT : .5, aim = r.me.out ? .3 : this.isRace ? .5 : .42; if (T - this.free < 1.7 + max(0, share - aim) * 26 + (s.said % 4 === 3 ? 1.6 : 0)) return;
    if (T < this.hold) return; const x = this.quiet(); if (x?.l) this.speak(x.l, x, x.more); else if (!x) this.free = T - 1.2;
  }
  /* more: what was filled in besides the general facts, for the line that may follow */
  speak(l, x, more) {
    const p = x.p ?? 10, n = this.now = { kind: x.kind, who: l.who, e: l.e, p, more, then: x.then, text: l.text, parts: pieces(l.text), i: -1, voiced: false }; const s = this.s; s.said++; s.run2 = l.who === s.who ? s.run2 + 1 : 1; s.who = l.who; this.onText(l.text, l.who); x.said?.();
    this.log.push({ T: this.T, t: this.r.raceT || 0, kind: x.kind, who: l.who, p, text: l.text, tpl: l.tpl || l.text, d: more, late: this.T - (x.wait ?? this.T) }); if (this.log.length > 400) this.log.shift(); this.piece(n);
  }
  piece(n) {
    const q = n.parts[++n.i], e = est(q.say, this.v.rate(n.who, n.e)), len = n.len = e * this.slow; n.say = q.say; n.ends = q.ends.slice(); n.started = false; n.at = this.T; n.lim = this.T + len * 1.9 + 4;
    n.voiced = n.spoke = this._mode === 'voice' && this.v.speak(q.say, n.who, n.e, {
      start: () => { n.started = true; n.at = this.T; }, at: k => { if (this.now === n && n.ends.length && k >= n.ends[0]) this.sentence(n, k); },
      end: ok => { if (this.now !== n) return; n.voiced = false; n.end = ok ? this.T : max(this.T + .3, n.at + len + .4); if (ok && n.started) this.slow = min(1.6, max(.6, this.slow * .8 + .2 * (this.T - n.at) / e)); if (!ok) n.i = 99; } }); // slow: how this browser's voices compare with the estimate
    if (!n.voiced && n.i < 99) n.end = this.T + e + .1;
  }
  /* a new sentence of the present line begins at letter k: the place to break off for something better */
  sentence(n, k) { while (n.ends.length && n.ends[0] <= k) n.ends.shift(); if (!this.better(n)) return; this.hush(); this.free = this.T + .13; }
  better(n) { return this.q.some(x => x.p >= 55 && x.p >= n.p + 15 && x.wait <= this.T && !(x.ok && !x.ok())); }
  hush() { this.v.stop(); if (this.now) { this.now = null; this.onText('', 0); } }

  /* ---------- what happens: messages from the race ---------- */
  event(e) {
    const { r, s } = this; if (!r || !s) return; const C = r.cars, c = C[e.c], lapOf = x => x.laps?.[e.lap - 1] ?? e.time, // the times of laps come from the cars: the field time of an event is also its place on the clock
      mine = e.me || c && c === r.me, race = this.isRace, T = this.T;
    switch (e.t) {
      case 'go': this.go(); break;
      case 'lapStart': if (r.o.mode === 'quali') this.call('qStart', { p: 62, exp: 3 }); break;
      case 'sector': this.sector(e.n, e.n ? e.split - (r.me.sec?.[e.n - 1] ?? 0) : e.split); break;
      case 'lap': this.lap(e, lapOf(r.me)); break;
      case 'rivalLap': { const x = lapOf(c); if (x < s.fast && e.lap <= r.o.laps) { s.fast = x; s.fastBy = e.c; if (e.lap > 1) this.call('rivalQuick', { p: 34, wait: 2, exp: 8, ok: () => s.fastBy === e.c && s.fast === x, d: () => ({ R: this.names[e.c], time: timeW(x) }) }); } break; }
      case 'finish': if (!mine && !s.won) { s.won = c; if (!s.fin && r.o.laps * r.T.L - r.me.dist > 260) this.call(r.me.out ? 'winnerOut' : 'winner', { p: 78, exp: 6, d: () => ({ W: this.nm(c) }) }); } break;
      case 'touch': { if (s.go) { if (e.J > 2.2) s.hits++; } const a = C[e.a], b = C[e.b]; if (a === r.me || b === r.me) { const o = a === r.me ? b : a, d = this.metres(o); this.myHit({ J: e.J, o, where: e.side ? 'side' : d > 2.6 ? 'front' : d < -2.6 ? 'back' : null, left: o.lat < r.me.lat }); } else if (e.J >= 2.5 && !(a.done && b.done)) { this.theirs(e.a, { J: e.J, by: e.b }); this.theirs(e.b, { J: e.J, by: e.a }); } break; }
      case 'wall': if (e.J > 2) s.hits++; if (mine) this.myHit({ J: e.J, wall: 1, left: e.side < 0, soft: e.soft > .3 }); else if (e.J >= 3) this.theirs(e.c, { J: e.J, wall: 1 }); break;
      case 'break': s.brks++; if (mine && s.gone && T - s.gone > 1) break; if (mine) { const b = s.brk ||= { t: T, wh: [] }; if (/^wh/.test(e.part)) b.wh.push(+e.part[2]); else b[e.part] = max(b[e.part] || 0, e.lvl); } else if (e.lvl >= 1 && /^f/.test(e.part) && race && T - (s.wingT ?? -99) > 40 && this.seen(c)) { s.wingT = T; this.call('rivWing', { p: 38, wait: 1.6, exp: 5, ok: () => !c.out, d: () => ({ R: this.nm(c) }) }); } break;
      case 'out': if (mine) s.outT = T; else this.theirs(e.c, { J: e.J || 9, out: 1 }); break;
      case 'mistake': if (!mine && c && race && r.raceT > 12 && !c.done) { s.slip[e.c] = T; if (T - (s.misT ?? -99) > 20 && this.seen(c) && !c.out) { s.misT = T; const at = this.map.corner(c.s + 60), o = this.near(), g = this.gap(c, r.me); this.call('mistake', { p: 41, wait: .35, exp: 2.4, ok: () => !c.out, d: () => ({ R: this.nm(c), at, tags: { close: o.a === c && g != null && g < 1 } }), then: ['mistakeAn', .35] }); } } break;
      case 'reset': if (mine) { s.gone = 0; s.trouble = T; this.call('reset', { p: 60, exp: 4, ok: () => !r.me.out }); } else s.slip[e.c] = T; break;
      case 'drs': if (r.raceT > 8) { s.drsT = T; if (T - (s.drsSaid ?? -99) > (race ? 34 : 60)) { s.drsSaid = T; this.call('drs', { p: 47, exp: 1.6, ok: () => r.me.drsOpen, d: () => ({ R: race ? this.nm(this.near().a) : null }), then: ['drsAn', .4] }); } } break;
    }
  }
  go() {
    const s = this.s; if (s.go) return; s.go = 1; const m = this.r.o.mode, x = this.rnd();
    if (m === 'race') this.call(this.tag('wet') && x < .65 ? 'goWet' : this.i.night && x < .5 ? 'goNight' : 'go', { p: 100, exp: 2, cut: true });
    else if (m === 'quali') this.call('qIntro', { p: 80, exp: 3, most: 95 }); else this.call('introFree', { p: 80, exp: 3, then: ['goFree', .6] });
  }

  /* ---------- crashes: what really happened, one call for one accident ---------- */
  /* our own hits: the hardest one within a quarter of a second counts */
  myHit(h) { const s = this.s, o = s.hit; if (s.gone && this.T - s.gone > 1) return; s.clean = 0; s.dirty = true; if (!o) s.hit = { ...h, t: this.T }; else if (h.J > o.J) s.hit = { ...h, t: o.t }; if (h.o) s.with = { c: h.o, t: this.T }; }
  /* the others: collected for a moment, because a touch, a wall and a retirement often belong together */
  theirs(i, x) { const s = this.s, T = this.T, a = s.acc ||= { t0: T, m: new Map(), at: this.map.corner(this.r.cars[i].s) }, o = a.m.get(i) || { J: 0, ahead: s.ah[i] }; a.t = T; if (x.J > o.J || x.by === undefined) o.by = x.by ?? o.by; o.J = max(o.J, x.J); o.wall ||= x.wall; o.out ||= x.out; a.m.set(i, o); s.slip[i] = T; }
  seeHits() {
    const { r, s, T } = this, me = r.me;
    if (s.hit && T - s.hit.t > .25) {
      const h = s.hit, J = h.J, k = h.wall ? (J >= 9 ? 'crashBig' : J >= 5 ? 'crashWall' : J >= 1.5 ? 'wall' : 'graze') : J >= 5 ? 'crashCar' : J >= 1.5 ? 'knock' : 'rub', rank = { rub: 0, graze: 0, knock: 1, wall: 1, crashCar: 2, crashWall: 2, crashBig: 3 }[k]; s.hit = null; if (rank > 1 || rank && h.wall) s.trouble = T;
      if ((rank > s.hitRank || T - s.hitAt > [18, 9, 5, 5][rank]) && (rank || r.raceT > 4) && (rank > 1 || !s.fin && !(s.run && !rank))) {
        s.hitAt = T; s.hitRank = rank; const at = this.map.corner(me.s), side = h.left ? 'left' : 'right', dmg = !!s.brk, w = h.where; s.crashT = rank > 1 ? T : s.crashT;
        this.call(k, { p: rank < 2 && dmg ? 89 : [52, 76, 94, 95][rank] + (k === 'wall' ? 4 : k === 'graze' ? 5 : 0), exp: rank ? 4 : 2.6, cut: rank > 1, d: () => ({ me: 1, dr: 1, R: h.o ? this.nm(h.o) : null, at, side: h.wall || w === 'side' ? side : null, tags: { side: w === 'side', front: w === 'front', back: w === 'back', soft: h.soft, broken: dmg } }), then: [{ rub: 'rubAn', knock: 'knockAn', graze: 'grazeAn', wall: 'wallAn' }[k] || 'crashAn', [.3, .5, .5, .4][rank]] });
      }
    } else if (s.hitRank >= 0 && T - s.hitAt > 25) s.hitRank = -1;
    if (s.brk && T - s.brk.t > .5) {
      const b = s.brk, d = me.dmg || {}, wing = max(b.fl || 0, b.fr || 0), both = d.fl >= 1 && d.fr >= 1, car = !!s.with && T - s.with.t < 1.5, out = me.out; s.brk = null; s.trouble = T;
      if (b.wh.length) this.call('wheel', { p: 90, exp: 8, d: () => ({ me: 1, dr: 1, wh: WHEEL[b.wh[0]] }), then: out ? null : ['wheelAn', .6] });
      if (wing && !(out && b.wh.length)) this.call('wing', { p: 86, exp: 7, d: () => ({ me: 1, dr: 1, side: both ? null : (b.fl || 0) >= (b.fr || 0) ? 'left' : 'right', tags: { both, half: !both && wing < 1, gone: !both && wing >= 1 } }), then: ['wingAn', .7] });
      if (b.rw && !out) this.call('rearWing', { p: 85, exp: 8, d: () => ({ me: 1, dr: 1, tags: { half: b.rw < 1, gone: b.rw >= 1, car } }), then: ['rearAn', .7] });
    }
    if (s.outT && T - s.outT > .6) { s.outT = 0; const race = this.isRace, hard = T - (s.crashT ?? -99) < 4; this.call(race ? 'outMe' : 'outFree', { p: hard ? 84 : 96, exp: 14, cut: !hard, d: () => ({ me: 1, dr: 1 }), then: race ? ['outMeAn', 1, null, null, 61] : null }); }
    const a = s.acc; if (a && (T - a.t > .9 || T - a.t0 > 2.2)) {
      s.acc = null; if (!this.isRace) return; const L = [...a.m].sort((x, y) => y[1].J - x[1].J), C = r.cars, out = L.filter(x => x[1].out), nm = i => this.nm(C[i]), at = a.at, more = s.outs.length > 0, now = r.raceT; for (const x of out) s.outs.push(x[0]);
      const up = !me.out && !s.fin && this.pos() > 1 && out.some(x => x[1].ahead), then = up ? ['inherit', .8, () => !me.out && this.place() > 0, null, 58] : ['rivOutAn', .4];
      if (out.length > 2) this.call('rivOutMany', { p: 80, exp: 8, d: () => ({ n: num(out.length), at }), then });
      else if (out.length === 2) this.call('rivOutTwo', { p: 76, exp: 8, d: () => ({ R: nm(out[0][0]), B: nm(out[1][0]), at, tags: { each: out[0][1].by === out[1][0] } }), then });
      else if (out.length) { const [i, o] = out[0], by = o.by !== undefined && C[o.by] !== me ? nm(o.by) : null; this.call('rivOut', { p: 72, exp: 8, d: () => ({ R: nm(i), B: by, at, tags: { wall: o.wall, car: !!by, more } }), then }); }
      else if (now > 6 && T - (s.rivT ?? -99) > (s.gone ? 24 : 12)) { const x = L.find(x => this.seen(C[x[0]]) || x[1].J > 6); if (x) { const [i, o] = x; s.rivT = T; if (s.rivP === i + '|' + o.by) s.rivT += 25; s.rivP = i + '|' + o.by; if (o.wall) this.call('rivWall', { p: 60, exp: 3.5, ok: () => !C[i].out, d: () => ({ R: nm(i), at }) }); else if (o.by !== undefined && C[o.by] !== me) this.call('rivCar', { p: 58, exp: 3.5, d: () => ({ R: nm(i), B: nm(o.by), at }) }); } }
    }
  }

  /* ---------- watching ---------- */
  watch(dt) {
    const { r, s } = this, me = r.me; s.t += dt; if (r.state === 'grid') return this.grid(); if (!s.go) this.go();
    this.seeHits(); this.weather(dt);
    if (me.done && !s.fin) { s.fin = this.T; s.finP = 1 + r.cars.filter(c => c !== me && c.done && c.done < me.done).length; }
    if (s.fin) return this.flag();
    if (me.out) { if (!s.gone) { s.gone = this.T; s.pend = []; this.q = this.q.filter(x => /^(out|crash|wheel|wing|rear|wall|knock|riv)/.test(x.kind)); } if (this.isRace) this.front(dt); return; } s.gone = 0;
    this.driving(dt); if (this.isRace) { this.order(dt); this.front(dt); }
  }
  /* before the start. They stop talking when the last lamp is on, so a line is only begun if there is time for it */
  grid() {
    const { r, s } = this; if (s.fill > 3 || this.now || this.q.length) return; const left = 5 + (r.hold ?? .5) - .5 - (r.light || 0) - (s.fill ? .4 : .3), most = floor((left - 1.6) * 16);
    if (this.T < this.free || most < 24) return; const w = r.w, wet = w.rain > .06, pour = w.rain > .7, night = this.i.night, o = r.order, i = o.indexOf(r.me), x = this.rnd(); s.fill = (s.fill || 0) + 1;
    // in the rain sometimes only a short word first, so that the analyst gets one in as well
    const row = { R: this.nm(o[i - 1]), B: this.nm(o[i + 1]), L: i ? this.nm(o[0]) : null }, first = s.fill === 1, kinds = first ? [wet && night && x < .4 && 'gridNightWet', wet && (pour ? 'gridHeavy' : 'gridLight'), night && x < .75 && 'introNight', s.grid === 1 && 'introPole', 'intro'] : [wet && s.fill === 2 && (pour ? 'gridHeavyAn' : 'gridLightAn'), this.N > 8 && 'introRow'];
    for (const kind of kinds) { const line = kind && this.pick(kind, { ...this.base(), ...row }, { most: first ? wet && x > .6 ? 40 : max(50, most) : most }); if (line) return this.call(kind, { p: 80, exp: 1, line }); }
  }

  /* our own car: off the road, slides, late braking, boost, slipstream, water */
  driving(dt) {
    const { r, s, T } = this, me = r.me, u = me.uN || {}, v = me.vx, t = r.raceT, race = this.isRace, C = r.cars, W = me.w || []; s.clean = v < 15 || me.off > 2 ? 0 : s.clean + dt; s.stand = v < 3 ? (s.stand || 0) + dt : 0;
    // off the road with three wheels or more
    if (me.off >= 3) { s.off += dt; if (s.off > .28 && !s.offNow) { s.offNow = 1; s.clean = 0; s.dirty = true; s.trouble = T; if (T - (s.offAt ?? -99) > 7) { s.offAt = T; const at = this.map.corner(me.s), k = r.T.samp(r.T.kap, me.s - 25), out = me.lat * k < 0 && abs(k) > .002, stones = W.filter(w => w.t === 4).length > 1; this.call(stones ? 'gravel' : this.rnd() < .5 ? 'grass' : 'wide', { p: 66, exp: 2.6, ok: () => !me.out, d: () => ({ at, tags: { out } }), then: ['wideAn', .5] }); } } } else { s.off = 0; if (me.off < 2) s.offNow = 0; }
    // four wheels over the line: the lap no longer counts. In a race nobody minds
    if (!race && me.valid === 0 && !s.noLap && me.lap > 0) { s.noLap = 1; if (T - (s.limT ?? -99) > 20) { s.limT = T; const at = this.map.corner(me.s); this.call('qLimits', { p: 70, exp: 4, d: () => ({ at }), then: ['qLimitsAn', .6] }); } } else if (me.valid) s.noLap = 0;
    // nearly stopped, turned round, going again
    if (t > 8) {
      if (v < 9) { s.slow += dt; if (s.slow > 1.3 && s.rolling) { s.rolling = false; s.trouble = T; s.dirty = true; s.clean = 0; this.call('slow', { p: 68, exp: 3, ok: () => me.vx < 14 && !me.out }); } } else { s.slow = 0; if (!s.rolling && v > 38) { s.rolling = true; this.call('back', { p: 40, exp: 4, ok: () => me.vx > 35 }); } }
      const X = r.T.tx, wrong = () => X && Math.cos(me.psi - Math.atan2(r.T.samp(X, me.s), r.T.samp(r.T.tz, me.s))) < -.3; if (wrong()) { s.wrong += dt; if (s.wrong > .7 && s.wrong - dt <= .7 && T - (s.wrongT ?? -99) > 15) { s.wrongT = T; this.call('wrong', { p: 75, exp: 3, ok: wrong }); } } else s.wrong = 0;
    }
    // braking far too late for this place, and it still works out
    if (u.brk > .5 && !s.brake && v > 45) { const over = v - r.T.samp(r.T.prof, me.s + v * .05); s.late = over > 6.5 ? { t: T, at: this.map.corner(me.s + 60) } : null; } s.brake = u.brk > .5 ? 1 : u.brk < .2 ? 0 : s.brake; if (u.brk > .3) s.brkT = T;
    if (s.late) { if (me.off > 1 || s.hit || T - s.hitAt < 2) s.late = null; else if (T - s.late.t > 1.7) { const at = s.late.at; s.late = null; if (T - (s.lateT ?? -99) > 50) { s.lateT = T; this.call('late', { p: 42, exp: 2.2, d: () => ({ at }) }); } } }
    // boost
    if (r.input?.boost && me.ers > .02 && u.thr > .5) { s.boost += dt; s.boostT = T; if (t > 8 && s.boost > .35 && s.boost - dt <= .35 && T - (s.boostSaid ?? -99) > 26) { s.boostSaid = T; this.call('boost', { p: 46, exp: 1.6, then: ['boostAn', .35] }); } } else s.boost = 0;
    if (me.ers < .02 && T - (s.empty ?? -99) > 120 && s.boostT && T - s.boostT < 3) { s.empty = T; this.call('empty', { p: 30, exp: 4, ok: () => me.ers < .15 }); } s.full = me.ers > .995 && r.input && !r.input.boost ? s.full + dt : 0;
    // deep water under a wheel at speed
    let p = 0; for (const w of W) p = max(p, (w.p || 0) * ramp(20, 62, v)); if (p > .36 && t > 7 && r.w.film > .15 && T - (s.waterT ?? -99) > 45) { s.waterT = T; const at = this.map.corner(me.s); this.call('puddle', { p: 48, exp: 1.6, d: () => ({ at }), then: ['puddleAn', .45] }); }
    // our lap so far against our best one
    if (me.lap > 0 && me.lapT > 0) { const k = floor((me.dist - (me.lap - 1) * r.T.L) / 20); if (k >= 0 && s.cur[k] === undefined) { s.cur[k] = me.lapT; s.delta = s.ref?.[k] !== undefined ? me.lapT - s.ref[k] : null; } }
    if (!race) return;
    if (me.tow > .45 && v > 46) { s.towT = T; s.tow += dt; if (s.tow > 1.1 && s.tow - dt <= 1.1 && T - (s.towSaid ?? -99) > 32) { let R = null, b = 60; for (const c of C) { const d = this.metres(c); if (c !== me && d > 3 && d < b && abs(c.lat - me.lat) < 2.4) { b = d; R = c; } } s.towSaid = T; this.call('tow', { p: 43, exp: 2, ok: () => me.tow > .35 && !R?.out, d: () => ({ R: this.nm(R) }), then: ['towAn', .35] }); } } else s.tow = 0;
    let b = null; for (const c of C) if (c !== me && !c.out && abs(c.dist - me.dist) < 3.4 && abs(c.lat - me.lat) > 1.7 && v > 20) b = c; if (b && b === s.sideC) s.side += dt; else s.side = 0; s.sideC = b;
    if (s.side > .8 && s.side - dt <= .8 && t > 8 && T - (s.sideT ?? -99) > 17) { s.sideT = T; const at = this.map.at(me.s); this.call('side', { p: 56, exp: 1.5, ok: () => abs(b.dist - me.dist) < 5 && !b.out, d: () => ({ R: this.nm(b), at, side: b.lat < me.lat ? 'left' : 'right' }), then: ['sideAn', .25] }); }
  }

  /* places won and lost, the start, the first corner, fights */
  order(dt) {
    const { r, s, T } = this, me = r.me, C = r.cars, t = r.raceT;
    C.forEach((c, i) => {
      if (c === me) return; const d = c.dist - me.dist; if (c.out || c.done) { s.ah[i] = !!c.done; return; } // passing a car that has stopped for good is no overtake
      if (s.ah[i] ? d < -CLEAR : d > CLEAR) { const up = s.ah[i]; s.ah[i] = !up; s.pend.push({ i, up, t: T, at: this.map.at(me.s), tow: T - (s.towT ?? -99) < 3.5, drs: me.drsOpen || T - (s.drsT ?? -99) < 4, boost: T - (s.boostT ?? -99) < 3, brake: T - (s.brkT ?? -99) < 1.2 && me.vx > 25, gift: up && !(s.with?.c === c && T - s.with.t < 15) && (T - s.slip[i] < 6 || c.vx < me.vx * .55 && me.vx > 30) }); }
    });
    if (!s.started) { if (t > 5.6) { s.started = true; s.pend = []; const p = this.pos(), g = s.grid, k = p === 1 ? (g > 1 ? 'startLead' : 'startPole') : p < g ? 'startGain' : p > g ? 'startLoss' : 'startHold'; this.call(k, { p: p === 1 ? 85 : 62, exp: 4.5, ok: () => p === 1 ? this.pos() === 1 : sign(this.pos() - g) === sign(p - g) && this.pos() > 1, then: p < g ? ['startAn', .5] : p > g ? ['startLossAn', .5] : null }); } }
    else if (s.pend.length && T - s.pend[0].t > (T - s.trouble < 7 ? 3.4 : .45)) { const net = new Map(); for (const e of s.pend) { const o = net.get(e.i); if (o) o.k++; else net.set(e.i, { ...e, k: 1 }); } s.pend = []; const L = [...net.values()].filter(e => e.k % 2 && !C[e.i].out); this.moves(L.filter(e => e.up), L.filter(e => !e.up)); }
    s.podT = this.pos() <= 3 ? (s.podT || 0) + dt : 0; s.tenT = this.pos() <= 10 ? (s.tenT || 0) + dt : 0;
    // the first corner: our own way through, and whether everybody made it
    const q = this.map.C[0]; if (q && s.first !== 2) {
      if (!s.first && me.dist > q.ap + 10) { s.first = 1; if (t > 6 && t < 32) this.call('first', { p: 44, exp: 3.5, d: () => ({ c: q.nm }) }); }
      if (C.every(c => c.out || c.dist > q.b + 25)) { s.first = 2; if (t < 45 && !s.outs.length && !C.some(c => c.out) && !s.acc) { const ok = () => !C.some(c => c.out); if (!s.hits && !s.brks) this.call('firstSafe', { p: 54, exp: 7, ok, d: () => ({ c: q.nm }), then: ['firstSafeAn', .7] }); else this.call('firstHit', { p: 45, exp: 6, ok, d: () => ({ c: q.nm }) }); } } else if (t > 45) s.first = 2;
    }
    // every two seconds: gaps, a comeback, a lonely race
    if ((s.gapT -= dt) < 0) {
      s.gapT = 2; const o = this.near(), ga = this.gap(o.a, me), gb = this.gap(me, o.b); s.gaps.push({ t: T, a: o.a, b: o.b, ga, gb }); if (s.gaps.length > 14) s.gaps.shift(); s.alone = (ga === null ? !o.a : ga > 3) && (gb === null ? !o.b : gb > 3) && !C.some(c => c !== me && !c.out && abs(this.metres(c)) < 120) ? s.alone + 2 : 0; // also nobody standing or a lap behind near us
      const p = this.place(), g = s.grid; if (p && t > 25) { if (p > s.low) { s.low = p; s.lowSaid = 0; s.lowT = T; } const up = s.low - p; if (up >= 4 && up >= s.lowSaid + 3 && s.low >= g + 2 && T - s.lowT > 14) { const low = s.low; s.lowSaid = up; this.call('comeback', { p: 42, exp: 12, ok: () => s.low - this.pos() >= 4, d: () => ({ low: ord(low), n: count(low - this.pos(), 'place') }), then: ['comebackAn', .7] }); } }
    }
    // half distance and the run to the flag
    const L = r.T.L, all = r.o.laps * L, left = all - me.dist; if (!s.half && me.dist > all / 2) { s.half = true; const l1 = this.pos() === 1; if (r.o.laps > 2 && !s.won) this.call(l1 ? 'halfLead' : 'half', { p: 48, exp: 14, ok: () => me.dist < all * .6 && (this.pos() === 1) === l1, d: () => ({ L: this.nm(r.order[0]) }) }); }
    if (!s.run && me.lap >= r.o.laps && left < 560) { s.run = true; const o = this.near(), l1 = this.pos() === 1, ga = this.gap(o.a, me), gb = this.gap(me, o.b), R = ga !== null && ga < .5 ? o.a : gb !== null && gb < .4 ? o.b : null; this.call(R ? 'runFight' : l1 ? 'runLead' : 'run', { p: 82, exp: 6.5, ok: () => all - me.dist > 110 && (this.pos() === 1) === l1, d: () => ({ R: this.nm(R), tags: { inch: R && abs(R.dist - me.dist) < 8 } }) }); }
  }
  /* calls for the places that have changed: up = cars we have passed, dn = cars that have passed us */
  moves(up, dn) {
    const { r, s, T } = this, C = r.cars, latest = a => a.sort((x, y) => y.t - x.t)[0], names = (e, a) => { const o = a.find(x => x !== e); return { R: this.nm(C[e.i]), B: o ? this.nm(C[o.i]) : null, at: e.at }; };
    if (up.length) {
      const p = this.pos(), e = p === 1 && up.find(x => x.i === s.lead) || latest(up), still = () => up.every(x => !s.ah[x.i] && (C[x.i].out || C[x.i].dist < r.me.dist - 2)), last = s.swap[e.i], again = last && !last.up && T - last.t < 28, lead = p === 1;
      const k = lead ? 'passLead' : up.length > 1 ? 'passTwo' : again ? 'again' : p <= 3 && s.podT < 2.5 && T - (s.podSaid ?? -99) > 90 ? 'passPod' : p <= 10 && s.tenT < 2.5 && this.N > 13 && T - (s.tenSaid ?? -99) > 90 ? 'passTen' : e.gift ? 'passGift' : 'pass';
      if (k === 'passPod') s.podSaid = T; if (k === 'passTen') s.tenSaid = T;
      const an = e.gift ? ['passGiftAn', .5, still] : e.drs ? ['passDrs', .7, still] : e.tow ? ['passTow', .7, still] : e.boost ? ['passBoost', .7, still] : e.brake ? ['passBrake', .5, still] : ['passAn', .45, still];
      if (k !== 'pass' || !dn.length) this.call(k, { p: lead ? 92 : 74, exp: lead ? 6 : 4.5, cut: lead, ok: () => still() && (!lead || this.pos() === 1), d: () => ({ ...names(e, up), n: up.length > 1 ? num(up.length) : null, tags: { clean: !s.with || this.T - s.with.t > 15, led: e.i === s.lead } }), then: an }); for (const x of up) s.swap[x.i] = { up: true, t: T };
    }
    if (dn.length) {
      const e = latest(dn), p = this.pos(), still = () => dn.every(x => s.ah[x.i] && (C[x.i].done || C[x.i].dist > r.me.dist + 2)), last = s.swap[e.i], again = last && last.up && T - last.t < 28, led = s.lead === this.me && p === 2 && dn.length === 1, bad = T - s.trouble < 9;
      const k = led ? 'lostLead' : bad ? 'lostTrouble' : dn.length === 2 ? 'lostTwo' : again ? 'lostAgain' : 'lost';
      this.call(k, { p: led ? 91 : 70, exp: 4.5, cut: led, ok: () => still() && !(bad && s.badP === this.pos() && this.T - s.badT < 15), said: () => { if (bad) { s.badP = this.pos(); s.badT = this.T; } }, d: () => ({ ...names(e, dn), n: count(dn.length, 'place') }), then: bad ? null : ['lostAn', .4, still] }); for (const x of dn) s.swap[x.i] = { up: false, t: T };
    }
  }
  /* the race at the front, and places changing hands near us */
  front(dt) {
    const { r, s, T } = this, C = r.cars, me = r.me, o = r.order, l = o[0]; if (!s.started && !me.out) return; if (l !== s.leadC) { s.leadC = l; s.leadT = 0; } s.leadT += dt;
    if (s.leadT > .8 && C.indexOf(l) !== s.lead && !(o[1] && !o[1].out && l.dist - o[1].dist < CLEAR)) { const was = C[s.lead]; s.lead = C.indexOf(l); if (was && was.out && l === me && !me.out && !s.won) this.call('inheritLead', { p: 90, exp: 7, wait: .4, cut: true, ok: () => r.order[0] === me, d: () => ({ B: this.nm(was) }) }); else if (was && was !== me && l !== me && r.raceT > 9 && !s.won) this.call(was.out ? 'newLeadOut' : 'newLead', { p: was.out ? 66 : 52, exp: 7, ok: () => o[0] === l && r.order[0] === l && !s.won, d: () => ({ L: this.nm(l), B: this.nm(was) }) }); }
    if ((s.topT = (s.topT || 0) - dt) > 0) return; s.topT = .5; const top = s.top; s.top = o.slice(); if (!top || r.raceT < 20 || s.won || T - (s.topSaid ?? -99) < 16) return; const p = o.indexOf(me);
    for (const k of [1, 2, p - 2, p - 3]) { const a = o[k], b = o[k + 1]; if (k < 1 || !a || !b || a === me || b === me || top[k] !== b || top[k + 1] !== a || a.out || b.out || a.dist - b.dist < CLEAR) continue; const near = k > 2; if (near && this.metres(b) > 110) continue; s.topSaid = T; this.call(near ? 'rivPassNear' : 'rivPass', { p: 37, wait: .8, exp: 5, ok: () => a.dist - b.dist > CLEAR && !b.out && !a.out && !me.done, d: () => ({ R: this.nm(a), B: this.nm(b), o: r.order[k] === a ? ord(k + 1) + ' place' : null }) }); break; }
  }

  /* rain that comes, grows, fades and stops, and the road that dries */
  weather(dt) {
    const { r, s, T } = this, w = r.w; if (w.rain > .06) s.rained = 1; if ((s.wt -= dt) > 0) return; s.wt = 1; const x = w.rain; if (s.lo === undefined) { s.lo = s.hi = x; s.falls = x > .04; return; } s.lo = min(s.lo, x); s.hi = max(s.hi, x);
    const set = () => { s.lo = s.hi = x; s.rainT = T; }, rest = T - (s.rainT ?? -99) > 35;
    if (x < .04) { if (s.falls) { s.falls = 0; set(); this.call('rainStop', { p: 66, exp: 14, ok: () => w.rain < .06, then: ['rainStopAn', .8, null, null, 58] }); } }
    else if (!s.falls) { if (x > .08) { s.falls = 1; set(); this.call('rainStart', { p: 66, exp: 12, ok: () => w.rain > .06 }); } }
    else if (x - s.lo > .11 && rest) { set(); this.call('rainUp', { p: 44, exp: 12, then: ['rainUpAn', .7] }); }
    else if (s.hi - x > .12 && x > .15 && rest) { set(); this.call('rainDown', { p: 40, exp: 12, then: ['rainDownAn', .6] }); }
    if (w.line > .5 && w.film > .12 && !s.lineSaid) { s.lineSaid = 1; this.call('dryLine', { p: 52, exp: 14, ok: () => w.line > .45, then: ['dryLineAn', .7] }); this.topic.dryLine = T; }
    if (s.rained && w.film < .04 && w.pud < .35 && x < .04 && !s.drySaid) { s.drySaid = 1; this.call('dryAgain', { p: 45, exp: 14 }); }
  }

  /* ---------- laps ---------- */
  sector(n, x) {
    const { r, s } = this; if (r.o.mode !== 'quali' || r.me.valid === 0) return; const b = s.best3?.[n], d = b ? x - b : 0, k = !b ? 'qSec' : d < -.02 ? 'qUp' : d > .02 ? 'qDown' : 'qSame';
    this.call(k, { p: 62, exp: 5, d: () => ({ sec: SECTOR[n], time: timeW(x), d: diffW(d) }), then: k === 'qSame' ? null : [k + 'An', .5] });
  }
  lap(e, t) {
    const { r, s } = this, race = this.isRace, me = r.me, laps = s.laps, prev = laps[laps.length - 1], own = min(1e9, ...laps), valid = e.valid !== 0 && e.valid !== false, clean = !s.dirty; laps.push(t); s.dirty = false; const was = s.bestT || 0, cur = s.cur; s.cur = [];
    if (valid && (!s.bestT || t < s.bestT)) { s.bestT = t; s.best3 = e.sec; s.ref = r.o.mode === 'quali' || e.lap > 1 ? cur : null; } // a lap with a standing start is nothing to compare with
    if (race) {
      const quick = valid && t < s.fast; if (quick) { s.fast = t; s.fastBy = this.me; } if (e.lap >= r.o.laps) return; const dd = prev ? abs(t - prev) : 0, first = e.lap === 1, rec = valid && this.i.best > 0 && t < this.i.best - .001; if (rec) this.i.best = t;
      const say = (p, exp) => { const k = rec ? 'lapRecord' : first ? 'lapOne' : quick && t < own ? 'lapQuick' : e.lap === 2 ? 'lapFlying' : dd < .15 ? 'lapSame' : t < prev ? 'lapBetter' : 'lapWorse'; this.call(k, { p: rec ? 72 : p, exp, ok: k === 'lapQuick' ? () => s.fastBy === this.me : k === 'lapOne' ? () => me.lap === 2 : null, d: () => ({ time: timeW(t), d: diffW(dd) }), then: first ? null : clean ? ['lapClean', .5] : ['lapDirty', .35] }); };
      if (e.lap === r.o.laps - 1) { const l1 = this.pos() === 1, o = this.near(), g = this.gap(o.a, me), f = !l1 && g !== null && g < .8; this.call(l1 ? 'lastLead' : f ? 'lastFight' : 'last', { p: 88, exp: 12, cut: true, ok: () => (this.pos() === 1) === l1 && !me.done, d: () => ({ R: f ? this.nm(o.a) : null, g: f ? gapW(this.gap(o.a, me) ?? g, 1) : null, o: f && this.place() > 1 ? ord(this.place() - 1) + ' place' : null }), then: ['lastAn', .75] }); if (!first) say(45, 10); }
      else { say(54, first ? 7 : 12); if (!first) this.call('toGo', { p: 32, exp: 16 }); } return;
    }
    // against the clock: the time, then how it compares with the real pole time
    const time = timeW(t, 3), aim = this.i.aim, dry = this.tag('dry'), better = valid && (!was || t < was), d = aim ? t - aim : null, k3 = !valid ? 'qInvalid' : !was ? (r.o.mode === 'free' ? 'lapFirst' : 'qLap') : better ? 'qBest' : 'qNoBest';
    const k2 = aim && dry && better && !(r.o.mode === 'free' && e.lap === 1) ? (d <= 0 ? 'qPole' : d < .35 ? 'qNear' : d < 1.5 ? 'qClose' : 'qFar') : null, rec = valid && this.i.best > 0 && t < this.i.best - .001; if (rec) this.i.best = t;
    this.call(rec && !was ? 'lapRecord' : k3, { p: 72, exp: 8, d: () => ({ time, d: was && !better ? diffW(t - was) : was ? diffW(was - t) : null, D: d == null ? null : diffW(d), aim: aim ? timeW(aim, 3) : null, year: this.i.aimYear ? String(this.i.aimYear) : null }), then: k2 ? [k2, 1, null, [k2 === 'qPole' ? 'qPoleAn' : 'qLapAn', .6], 71] : valid && better ? ['qLapAn', .5] : null }); if (k2) this.topic.aim = this.T;
  }

  /* after the flag: a few closing words, one after another */
  flag() {
    const { r, s, T } = this, me = r.me, p = s.finP, C = r.cars; if (!s.flagged) { s.flagged = 1; this.q = []; this.call(p === 1 ? 'win' : p === 2 ? 'second' : p === 3 ? 'third' : 'low', { p: 100, exp: 3, cut: true, d: () => ({ W: this.nm(C.filter(c => c.done && c !== me).sort((a, b) => a.done - b.done)[0]) }) }); return; }
    if (s.step > 3 || this.now || this.q.length || T < this.free || T - s.fin < 1.2) return; const step = s.step = (s.step || 0) + 1, g = s.grid, L = C.filter(c => c.done).sort((a, b) => a.done - b.done), i = L.indexOf(me), nx = L[i + 1], pv = L[i - 1], b = nx && nx.done - me.done, a = pv && me.done - pv.done, top = p < 3;
    if (step === 1) {
      const x = a !== undefined && a < (top ? .7 : .35) ? [pv, a, 'closeLoss', 'closeAnL'] : b !== undefined && b < (top ? .7 : .35) ? [nx, b, 'closeWin', 'closeAnW'] : null; if (x) { const d = { R: this.nm(x[0]), g: gapW(x[1]), tags: { inch: x[1] < .13 } }; return this.call(x[2], { p: 70, d: () => d, then: [x[3], .8] }); }
      if (p === 1 && b > 4) return this.call('winBig', { p: 70, d: () => ({ R: this.nm(nx), g: gapW(b) }) });
    }
    if (step <= 2) { s.step = 2; return this.call(p < g ? 'finGain' : p > g ? 'finLoss' : 'finSame', { p: 60 }); }
    if (step === 3 && r.o.laps > 1) return this.call('finTime', { p: 60, d: () => ({ time: timeW(me.done) }) });
    s.step = 9; this.call('outro', { p: 60, then: ['outroAn', .7, null, null, 58] });
  }

  /* ---------- quiet moments ---------- */
  quiet() {
    const { r, s, T } = this, me = r.me, m = r.o.mode, race = m === 'race', w = r.w, v = me.vx, out = [], A = this.map, wet = w.film > .15, night = !!this.i.night;
    const add = (name, every, wt, kind = name, d = {}, then) => { const l = this.topic[name]; if (wt > 0 && (l === undefined || T - l > every)) out.push({ name, wt, kind, d, then }); };
    let most = 0; if (race) most = this.quietRace(add);
    const room = this.room(); if (room < 3) return null; if (room < 9) most = min(most || 999, floor((room - .9) * 15));
    const still = s.stand > 6; if (still && !me.out) { const at = A.corner(me.s); add('standing', 26, 9, 'standing', { at }); add('standingAn', 40, 4); }
    if (!me.out && !still) {
      const nx = A.next(me.s), eta = nx ? nx.d / max(v, 12) : 99, here = A.inside(me.s), c = nx?.q.nm;
      if (m === 'quali') { add('qTalk', 34, 2.4, 'qTalk', { best: s.bestT ? timeW(s.bestT, 3) : null }); add('qTalkAn', 26, 2.6); if (this.i.aim && this.i.aimYear) add('aim', 260, 7, wet ? 'qAimWet' : 'qAim', { aim: timeW(this.i.aim, 3), year: String(this.i.aimYear) }, wet ? null : ['qAimAn', .6]); }
      if (m === 'free') { add('freeAlone', 38, 2.4, 'freeAlone', { best: s.bestT ? timeW(s.bestT) : null }); add('talkFree', 26, 2.4); }
      if (s.ref && s.delta != null && abs(s.delta) > .12 && abs(s.delta) < 4 && me.valid !== 0) { const f = me.lapT && (me.dist - (me.lap - 1) * r.T.L) / r.T.L; if (m === 'quali' ? f > .8 && f < .93 : f > .22 && f < .93) add('delta', race ? 45 : 16, race ? 1.8 : 5, s.delta < 0 ? 'up' : 'down', { d: diffW(s.delta) }); }
      // corner by corner: such a line needs the right moment, so sometimes they wait for it
      if (nx && !here && nx.q.tip && eta > .9 && eta < 5.5 && T - (this.topic.into ?? -99) > (race ? 26 : 20)) { const k = A.speed(nx.q), d = { c, tags: { brake: k < v - 14, fast: k > 50 && k > v - 14 } }; if (eta < 2.6) add('into', 0, 6, 'into', d); else if (this.rnd() < .4) { this.topic.into = T; this.hold = T + eta - 1.5; this.call('into', { p: 20, wait: eta - 2.4, exp: 1.6, ok: () => !A.inside(me.s) && !me.out, d: () => d }); return { l: null }; } }
      if (here?.tip && A.to(me.s, { a: here.b }) < 45 && me.uN?.thr > .6) add('out', race ? 40 : 28, 5, 'out', { c: here.nm, tags: { long: here.st > 350 } });
      if (nx && !here && eta > 1.6 && eta < 4.6 && nx.q.tip) { add('corner', race ? 21 : 15, race ? 2 : 4, A.kind(nx.q), { c, dir: nx.q.dir, tags: { long: nx.q.st > 350 } }); if (wet && A.speed(nx.q) < v - 14) { add('brakeWet', 45, 2.4, 'brakeWet', { c }); add('brakeWetAn', 40, 2); } }
      if (nx && !here && nx.d > 330 && v > 45 && c) add('straight', 45, 2.2, 'straight', { c });
      const cy = r.T.cy, y = cy && r.T.samp(cy, me.s + 90) - r.T.samp(cy, me.s + 30); if (abs(y) > 2.7) add('hill', 70, 1.3, y > 0 ? 'climb' : 'descend');
      const kmh = floor(v * 3.6 / 10) * 10; if (kmh >= 290 && me.uN?.thr > .8) add('speed', 60, 2.4, 'speed', { kmh: String(kmh) });
      if (s.clean > 65 && s.t > 75) add('clean', 55, 2.2); if (s.full > 22) add('ready', 75, 1.6);
      if (wet) {
        const a = race && this.near().a, d = a ? this.metres(a) : 0; if (a && w.film > .3 && d > 6 && d < 75 && v > 38 && a.vx > 30) { add('spray', 24, 4, 'spray', { R: this.nm(a), g: gapW(this.gap(a, me)) }); add('sprayAn', 45, 1.6); }
        add('wetTalkAn', 40, 1.6); if (w.pud > .5 && w.film > .4) { add('puddles', 70, 1.5); add('puddlesAn', 60, 1.3); }
      }
    }
    add('tyres', wet ? 75 : 260, wet ? (s.t < 120 ? 2.6 : 1) : s.t < 90 ? 1 : .3); add('tyresAn', wet ? 60 : 200, wet ? 1.6 : .4);
    if (night) { add('night', 55, wet ? 1 : 2.2); add('nightAn', 50, wet ? .8 : 1.7); if (wet) { add('nightWet', 50, 2.4); add('nightWetAn', 50, 1.7); } }
    if (wet && w.line > .15) { if (w.line > .5) { add('dryLine', 55, 2.4); add('dryLineAn', 45, 1.6); } else if (w.rain < .5) add('drying', 50, 2.4); }
    add('track', 40, s.said < 14 ? 2.4 : 1.2, 'track', A.facts); add('trackLead', 60, s.said < 20 ? 2 : 1, 'trackLead', A.facts); if (r.T.paved) add('city', 70, 1.2); if (s.facts.length) { const f = s.facts[0].replace(/\.$/, ''), d = { fact: f, fact2: /^(the|this|a|an|at|it|they|in|from|almost|overtaking|heat|sand|two|teams|artificial|turn) /i.test(f) ? f[0].toLowerCase() + f.slice(1) : null, tags: { past: /\b(19|20)\d\d\b|\b(was|were)\b/.test(f) } }; add('fact', 38, 1.4, 'fact', d, ['factAn', .4]); add('fact', 38, 1.4, 'factLead', d, ['factLeadAn', .5]); }
    const gone = me.out || still; add('talk', gone ? 60 : 30, gone ? .5 : 1.2); if (!gone && r.T.L - me.s > v * 9) add('ask', 55, 1.5); if (race) add('talkRace', 50, 1.1);
    const run = s.run2 || 0; for (const o of out) if (o.kind !== 'ask' && this.P[o.kind][0].who === s.who) o.wt *= run > 1 ? .12 : .45;
    while (out.length) {
      let sum = 0; for (const o of out) sum += o.wt; let x = this.rnd() * sum, i = 0; while (i < out.length - 1 && (x -= out[i].wt) > 0) i++; const o = out.splice(i, 1)[0];
      if (o.kind === 'ask') { const L = this.ask.filter(l => (!l.u || T - l.u > 1500) && l.when.every(k => this.tag(k))); if (!L.length || most) continue; const l = L[floor(this.rnd() * L.length)]; l.u = this.topic.ask = T; this.call('answer', { p: 60, exp: 7, line: { who: 1, e: .15, text: l.b } }); return { kind: 'ask', l: { who: 0, e: .25, text: l.t }, more: {} }; }
      const l = this.pick(o.kind, { ...this.base(), ...o.d }, { most }); if (!l) continue; this.topic[o.name] = T; if (/^fact/.test(o.kind)) s.facts.shift(); return { kind: o.kind, l, more: o.d, then: o.then };
    } return null;
  }
  /* the race in quiet moments. Returns the longest line there is time for when a fight is going on, 0 = any */
  quietRace(add) {
    const { r, s, T } = this, me = r.me, o = r.order, L = o[0], S = o[1], t = r.raceT, short = this.rnd() < .5, G = g => gapW(g, short);
    if (!me.out && !(s.stand > 6)) {
      const { a, b } = this.near(), p = this.place(), ga = this.gap(a, me), gb = this.gap(me, b), A = this.nm(a), B = this.nm(b), tight = ga !== null && ga < .7 || gb !== null && gb < .6;
      // how the gaps have changed while the same two cars were next to each other
      const trend = (who, k, now) => { const c = who === 'a' ? a : b; if (!c || now === null) return null; for (const e of s.gaps) if (e[who] === c && e[k] !== null && T - e.t > 15 && s.gaps.every(f => f.t < e.t || f[who] === c)) return now - e[k]; return null; }, ta = trend('a', 'ga', ga), tb = trend('b', 'gb', gb);
      if (ga !== null && ga < 1) { add('battle', 13, p === 2 ? 6 : 5, 'battle', { R: A, g: G(ga), o: p > 1 ? ord(p - 1) + ' place' : null }); add('battleAn', 20, 3.5, 'battleAn', { R: A, g: G(ga) }); const q = o[o.indexOf(a) - 1], gq = this.gap(q, a); if (q && !q.out && !q.done && gq !== null && gq < .9) add('train', 40, 2.6, 'train', { R: A, C: this.nm(q) }); if (gb !== null && gb < .8) add('sandwich', 50, 2.6, 'sandwich', { R: A, B }); }
      if (gb !== null && gb < .9) { add('press', 14, 4.5, 'press', { R: B, g: G(gb) }); add('pressAn', 24, 2.5, 'pressAn', { R: B }); }
      const n = r.cars.filter(c => !c.out && !c.done && abs(c.dist - me.dist) < 110).length; if (n > 5 && ga !== null && ga < 1.5 && gb !== null && gb < 1.5) { add('pack', 60, 2, 'pack', { n: num(n) }); add('packAn', 70, 1.3); }
      if (ta !== null && ga >= .5 && ga < 15) { const g = { R: A, g: G(ga), h: G(ga - ta) }; if (ta < -.4) { add('closing', 22, 6, 'closing', g); add('closeAn', 45, 2, 'closeAn', g); } else if (ta > .5) { add('losing', 35, 2.5, 'losing', g); add('loseAn', 60, 1.2, 'loseAn', g); } }
      if (tb !== null && gb >= .5 && gb < 15) { const g = { R: B, g: G(gb), h: G(gb - tb) }; if (tb > .5) add('pulling', 35, 3, 'pulling', g); else if (tb < -.4) add('hunted', 24, 5, 'hunted', g); }
      if (p === 1) { add('lead', 26, 3.5, 'lead', { R: B, g: G(gb) }); add('leadAn', 45, 2); }
      else if (p) {
        if (p === 2 && ga !== null && ga < 6 && a === L) add('chase', 26, 4, 'chase', { L: A, g: G(ga), tags: { close: ga < 1.6 } });
        add('place', 36, 2.4, 'place', { R: A, B, g: G(ga) });
      }
      if (t > 30 && p) { if (p < s.grid) add('gained', 90, 1.8); else if (p > s.grid) add('fell', 110, 1.2); }
      if (s.alone > 8) { const g = [ga, gb].filter(x => x !== null); add('alone', 45, 2.6, 'alone', { R: A, g: G(ga), h: G(gb), near: g.length ? G(min(...g)) : null }); add('aloneAn', 50, 2.2); }
      if (!s.won && L !== me && p !== 2) this.quietFront(add, L, S, G, me); return tight ? 78 : 0;
    }
    if (!s.won && !L.out) this.quietFront(add, L, S, G, null); return 0;
  }
  quietFront(add, L, S, G, me) {
    const o = this.r.order, g = this.gap(L, S), C = o[2]; if (!S || S.out || L.dist - S.dist < CLEAR) return; add('leader', me ? 34 : 18, me ? 2.6 : 12, 'leader', { L: this.nm(L), B: S === me ? null : this.nm(S), g: G(g), G: me ? G(this.gap(L, me)) : null });
    if (g !== null && g < .6 && S !== me) add('front', 50, 2.2, 'frontFight', { L: this.nm(L), B: this.nm(S), g: G(g) }); if (C && !C.out && S.dist - C.dist > CLEAR && S !== me) add('order', 90, 1.6, 'order', { L: this.nm(L), B: this.nm(S), C: C === me ? null : this.nm(C) });
  }
}
