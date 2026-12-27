// Tools for testing the commentary: a pretended browser voice with its own clock, and a listener that compares every spoken line with the race.
// The listener works out the facts itself from the race object. It does not use what the commentary thinks it knows.
import { num, ord, timeW, spoken } from '../src/talk/words.js';

/* invented names for the other cars */
export const NAMES = ['L. Moretti', 'A. Lindqvist', 'T. Okafor', 'C. Duval', 'M. Ferreira', 'J. Tanaka', 'S. Novak', 'P. Castellan', 'E. Brandt', 'R. Whitcombe', 'I. Petrov', 'D. Halloran', 'K. Nakagawa', 'B. van Aalst', 'O. Rasmussen', 'V. Costa', 'H. Eriksen', 'G. Baptiste', 'N. Kowalski'];
export const drivers = NAMES.map(name => ({ name, code: name.split(' ').pop().slice(0, 3).toUpperCase() }));

/* speechSynthesis with a clock of its own. late: seconds until the voices are there, none: no voices at all, stall: every n-th text never ends, dead: name of a voice that never makes a sound, mute: voices that do not report words */
export class Synth {
  constructor({ late = 0, none = false, stall = 0, dead = null, mute = false, rnd = Math.random } = {}) {
    Object.assign(this, { late, none, stall, dead, mute, rnd, t: 0, q: [], cur: null, paused: false, cutT: -9, n: 0, faults: [], L: [], said: [] });
    this.V = [['Microsoft Zira - English (United States)', 'en-US'], ['Microsoft George - English (United Kingdom)', 'en-GB'], ['Microsoft Hazel - English (United Kingdom)', 'en-GB'], ['Hubert', 'en-GB'], ['Microsoft Hedda - German (Germany)', 'de-DE']].map(([name, lang]) => ({ name, lang, voiceURI: name }));
    globalThis.speechSynthesis = this; globalThis.SpeechSynthesisUtterance = class { constructor(text) { this.text = text; this.rate = 1; } };
  }
  static remove() { delete globalThis.speechSynthesis; delete globalThis.SpeechSynthesisUtterance; }
  addEventListener(k, f) { this.L.push(f); }
  getVoices() { return this.none || this.t < this.late ? [] : this.V; }
  resume() { this.paused = false; }
  /* lengths as measured with the voices of Windows in Brave */
  speak(u) {
    if (this.t - this.cutT < .06) { this.faults.push('spoken too soon after cancel(), a real browser may swallow it: ' + u.text); return; }
    if (u.text.trim()) { if ([this.cur, ...this.q].some(x => x?.text?.trim())) this.faults.push('spoken while another text was still running: ' + u.text); if (/\d/.test(u.text)) this.faults.push('a number that is not in words: ' + u.text); if (u.text.length > 185) this.faults.push('too long for one piece (' + u.text.length + '): ' + u.text); this.said.push({ t: this.t, text: u.text, voice: u.voice?.name }); }
    const n = u.text.length, S = (u.text.match(/[.!?] /g) || []).length, K = (u.text.match(/, /g) || []).length; this.n++; u.len = .5 + n / 15 / u.rate + S * .7 + K * .2; u.gone = 0; u.words = [...u.text.matchAll(/\S+/g)].map(m => m.index); if (this.stall && u.text.trim() && this.n % this.stall === 0) u.len = 1e9; this.q.push(u);
  }
  cancel() { this.cutT = this.t; const a = [this.cur, ...this.q]; this.cur = null; this.q = []; for (const u of a) if (u) u.onerror?.({ error: 'interrupted' }); }
  step(dt) {
    const before = this.t; this.t += dt; if (before < this.late && this.t >= this.late) this.L.forEach(f => f());
    if (this.cur && this.cur.words && !this.mute) { const u = this.cur; u.gone += dt; while (u.words.length && u.words[0] / u.text.length < u.gone / u.len) { const k = u.words.shift(); u.onboundary?.({ name: 'word', charIndex: k }); if (this.cur !== u) return; } }
    if (this.cur) { if ((this.cur.left -= dt) <= 0) { const u = this.cur; this.cur = null; u.onend?.({}); } } else if (this.q.length && (this.lag = (this.lag || 0) + dt) > .3) { this.lag = 0; const u = this.q.shift(); if (u.voice && u.voice.name === this.dead) { this.cur = { left: 1e9 }; return; } this.cur = u; u.left = u.len; u.onstart?.({}); }
  }
}

const ORDS = Array.from({ length: 30 }, (_, i) => ord(i + 1)), esc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const BANNED = /formula one|\bf1\b|ferrari|mercedes|mclaren|red bull|aston|alpine|williams|haas|sauber|pirelli|marlboro|coca|hamilton|verstappen|norris|leclerc|piastri|russell|alonso|schumacher|\bhe\b|\bshe\b|\bhis\b|\bhim\b|\bher\b/i;
const YANK = /\b(tires?|color|meters?|kilometers?|center|favorite|gray|curbs?|realize|maneuver|defense)\b/i;

/* listens to one event. talk: the commentary, race: the race object, info: what talk.start() was given */
export class Listener {
  constructor(talk, race, info) { Object.assign(this, { talk, race, info, t: 0, bad: [], out: [], ev: [], hist: [], last: null, quietFrom: null, used: new Map(), longest: 0, open: false, cars: race.cars, water: -9, drs: -9, near: null }); this.grid = race.order.indexOf(race.me) + 1; this.best3 = null; }
  fault(s) { this.bad.push(this.clock() + ' ' + s); }
  clock() { const t = this.t; return Math.floor(t / 60) + ':' + (t % 60).toFixed(1).padStart(4, '0'); }
  event(e) { e = { ...e, at: this.t }; const me = this.race.me; if (e.t === 'lap') e.time = me.laps[e.lap - 1]; if (e.t === 'sector') e.time = e.split - (e.n ? me.sec[0] : 0); this.ev.push(e); if (this.ev.length > 300) this.ev.splice(0, 100); if (e.t === 'lap') { this.prevBest = this.best; if (e.valid && (!this.best || e.time < this.best)) { this.best = e.time; this.prev3 = this.best3; this.best3 = e.sec; } } }
  recent(f, s) { return this.ev.some(e => this.t - e.at <= s && f(e)); }
  idx(name) { return this.cars.findIndex(c => c !== this.race.me && this.sur(c) === name); }
  sur(c) { const n = this.info.drivers?.[c.no]?.name; return n ? n.replace(/^\S+\s/, '') : null; }
  /* call after every step of the race and of the commentary */
  step(dt) {
    this.t += dt; const { race } = this, me = race.me, w = race.w; for (const x of me.w || []) if ((x.p || 0) > .2 && me.vx > 25) this.water = this.t; if (me.drsOpen) this.drs = this.t; if (this.safe === undefined && this.info.corners?.length) { const s1 = this.info.corners[0][0] * race.T.L + 5; if (this.cars.every(c => c.out || c.dist > s1)) this.safe = !this.cars.some(c => c.out || c.dmg?.fl || c.dmg?.fr); } // did everybody get through the first corner
    if (!this.hist.length || this.t - this.hist[this.hist.length - 1].t > 1) this.hist.push({ t: this.t, rain: w.rain, pos: me.pos });
    if (!this.open && this.quietFrom !== null) { const q = this.t - this.quietFrom; if (q > this.longest) this.longest = q; this.stand = me.vx < 3 ? (this.stand || 0) + dt : 0; if (q > 25 && !this.silent && !this.over() && this.stand < 60) { this.silent = 1; this.fault('silent for more than 25 seconds'); } }
  }
  over() { const { race } = this; return race.me.done && this.t - (this.doneT ??= this.t) > 12; }
  /* connected to onText */
  text(text, who) {
    if (!text) { this.open = false; this.quietFrom = this.t; if (this.out.length) this.out[this.out.length - 1].end = this.t; return; }
    if (this.open) this.fault('a line starts while the one before is still up: ' + text); this.open = true; this.silent = 0; this.pending = { text, who };
  }
  /* the line that has just begun, with its entry in talk.log */
  hear() {
    if (!this.pending) return; const { text, who } = this.pending, l = this.talk.log[this.talk.log.length - 1], { race, info, cars } = this, me = race.me, o = race.order, pos = me.done ? 1 + cars.filter(c => c !== me && c.done && c.done < me.done).length : me.pos || o.indexOf(me) + 1, w = race.w, k = l.kind, isRace = race.o.mode === 'race', laps = race.o.laps; this.pending = null;
    this.out.push({ t: this.t, who, text, kind: k, pos, lap: me.lap }); const side = text.replace(/all right/g, ''), no = s => this.fault(s + ' [' + k + '] ' + text + '   (place ' + pos + ', lap ' + me.lap + ')');
    const d0 = l.d || {};
    // the text itself
    if (/[{}]|undefined|NaN|\bnull\b|\[object| {2}| [,.!?]|,,|\.\.$/.test(text)) no('broken text'); if (BANNED.test(text.replace(info.name, ''))) no('a word we do not use'); if (YANK.test(text)) no('not British spelling'); if (!/^[A-Z0-9]/.test(text)) no('starts without a capital letter');
    const id = /\{fact2?\}/.test(l.tpl) ? d0.fact : l.tpl, u = this.used.get(id); if (u !== undefined && this.t - u < 600) no('said before, ' + (this.t - u).toFixed(0) + ' s ago'); this.used.set(id, this.t);
    // fill the places again with our own facts and compare
    const lead = o[0], d = l.d || {}, fact = { p: isRace ? ord(pos) : null, q: ord(this.grid), lap: num(Math.max(1, me.lap || 1)), t: info.name, cars: num(cars.length) }; if (['leader', 'order', 'half', 'newLead', 'newLeadOut', 'frontFight', 'chase', 'introRow'].includes(k)) fact.L = lead === me ? null : this.sur(lead);
    const keys = [], re = l.tpl.split(/(\{\w+\})/).map(x => { const m = x.match(/^\{(\w+)\}$/); if (!m) return esc(x); if (m[1] === 'at') return '.*?'; if (fact[m[1]]) { keys.push(m[1]); return '(?:' + esc(fact[m[1]]) + ')'; } return '.+?'; }).join(''); if (!new RegExp('^' + re + '$', 'i').test(text)) no('contradicts the race (' + keys.map(x => x + ' should be ' + fact[x]).join(', ') + ')');
    // what the line says without filling anything in
    const R = d.R ? this.idx(d.R) : -1, B = d.B ? this.idx(d.B) : -1, C = cars[R], behind = (a, b) => o.indexOf(a) > o.indexOf(b), g = (a, b) => race.gap(a, b), need = (ok, s) => { if (!ok) no(s); }, wet = w.film > .1, run = c => c && !c.out && !c.done;
    if (/^(lead|leadAn|halfLead|lastLead|runLead|startLead|startPole|passLead|win|winBig)$/.test(k)) need(pos === 1, 'not in the lead'); if (/^(last|lastLead|lastFight|lastAn|run|runLead|runFight)$/.test(k)) need(me.lap >= laps, 'not the last lap'); if (/\b(final|last) lap\b/i.test(text) && !/on a last lap|last lap's over/i.test(text)) need(me.lap >= laps || me.done, 'speaks of the last lap'); if (/^(win|second|third|low|closeWin|closeLoss|finGain|finLoss|finSame|finTime|outro)$/.test(k)) need(me.done, 'the race is not over');
    if (/^(pass|passTwo|passLead|passPod|passTen|passGift|again|passAn|passTow|passDrs|passBoost|passBrake|passGiftAn)$/.test(k) && C) need(behind(C, me) && me.dist - C.dist > 1.5 || me.done, 'our driver is not ahead of ' + d.R); if (/^(lost|lostAgain|lostTwo|lostLead|lostAn|lostTrouble)$/.test(k) && C) need(behind(me, C), 'our driver is not behind ' + d.R);
    if (/^pass/.test(k) && /\bclean\b|no contact/i.test(text)) need(!this.recent(e => e.t === 'touch' && (cars[e.a] === me || cars[e.b] === me), 10), 'that was not clean'); if (k === 'passGift') need(!this.recent(e => e.t === 'touch' && e.J > 1.5 && (cars[e.a] === me && e.b === R || cars[e.b] === me && e.a === R), 12), 'our own hit is no gift'); if (/^passTen$/.test(k)) need(pos <= 10, 'not in the top ten'); if (/^passPod$/.test(k)) need(pos <= 3, 'not in the top three'); if (k === 'startGain') need(pos < this.grid, 'no place gained'); if (k === 'startLoss') need(pos > this.grid, 'no place lost'); if (k === 'startHold') need(pos === this.grid, 'not the same place as on the grid'); if (k === 'gained') need(pos < this.grid, 'no place gained'); if (k === 'fell') need(pos > this.grid, 'no place lost');
    if (/^(battle|closing|losing|chase|train|tow|spray|lastFight)$/.test(k) && C) need(run(C) && behind(me, C), d.R + ' is not ahead'); if (/^(press|pulling|hunted|lead)$/.test(k) && C) need(run(C) && behind(C, me), d.R + ' is not behind'); if (k === 'battle' && C) need(g(C, me) < 1.3, 'not close enough for a fight'); if (k === 'press' && C) need(g(me, C) < 1.2, 'not close enough for pressure'); if (k === 'side' && C) need(Math.abs(C.dist - me.dist) < 6.5, 'not side by side'); if (/^alone/.test(k)) need(!cars.some(c => c !== me && run(c) && Math.abs(c.dist - me.dist) < 60), 'not alone at all');
    if (/^night/.test(k) || /floodlight|under the lamps/i.test(text)) need(info.night, 'it is not night'); if (/^(nightWet|spray|puddle|puddles|brakeWet|wetTalk|gridLight|gridHeavy|gridNightWet|goWet|qAimWet|dryLine|drying|rain)/.test(k)) need(race.o.weather !== 'dry', 'the road is dry'); if (/^(spray|puddle|brakeWet|wetTalkAn|nightWet)/.test(k)) need(wet, 'not wet enough');
    if (/\bwet\b|spray|puddle|aquaplan|\brain|drizzle|umbrella|\bdamp\b/i.test(l.tpl) && !/^(ask|answer|talk|dryAgain|outroAn|tyresAn|fact|factLead|factLeadAn)$/.test(k)) need(race.o.weather !== 'dry', 'speaks of rain on a dry day'); if (/slick/i.test(text) && k === 'tyres') need(race.tyre !== 'W' && race.tyre !== 'I' || /next to a slick/.test(text), 'they are not on slicks'); if (/full wet/i.test(text) && k === 'tyres') need(race.tyre === 'W', 'they are not on full wets'); if (/intermediate/i.test(text) && k === 'tyres') need(race.tyre === 'I', 'they are not on intermediates');
    const old = s => { const h = this.hist.filter(h => this.t - h.t <= s).map(h => h.rain); return [Math.min(...h), Math.max(...h)]; }; if (k === 'rainUp') need(w.rain - old(80)[0] > .07, 'the rain is not heavier'); if (k === 'rainDown') need(old(80)[1] - w.rain > .08, 'the rain is not lighter'); if (/^rainStop/.test(k)) need(w.rain < .07, 'it is still raining'); if (k === 'dryLine') need(w.line > .4, 'there is no dry line'); if (k === 'puddle') need(this.t - this.water < 3, 'no water under the car');
    const hit = (lo, hi) => this.recent(e => e.t === 'touch' && (cars[e.a] === me && e.b === R || cars[e.b] === me && e.a === R) && e.J >= lo && e.J < hi, 6), wall = (lo, hi) => this.recent(e => e.t === 'wall' && cars[e.c] === me && e.J >= lo && e.J < hi, 6), part = f => this.recent(e => e.t === 'break' && cars[e.c] === me && f(e), 12);
    if (k === 'rub') need(hit(.2, 1.5), 'no light touch with ' + d.R); if (k === 'knock') need(hit(1.5, 5), 'no knock with ' + d.R); if (k === 'crashCar') need(hit(5, 99), 'no crash with ' + d.R); if (k === 'graze') need(wall(.3, 1.5), 'no light touch of the wall'); if (k === 'wall') need(wall(1.5, 5), 'no knock against the wall'); if (k === 'crashWall') need(wall(5, 9), 'no hard hit of the wall'); if (k === 'crashBig') need(wall(9, 99), 'no huge hit of the wall');
    if (/^(graze|wall|crashWall|crashBig)$/.test(k) && /\b(left|right)\b/.test(side)) need(this.recent(e => e.t === 'wall' && cars[e.c] === me && (e.side < 0) === /\bleft\b/.test(side), 6), 'the wrong side'); if (k === 'wing') { const s = /\bleft\b/.test(text) ? 'fl' : /\bright\b/.test(text) ? 'fr' : null; need(s ? me.dmg[s] > 0 : me.dmg.fl >= 1 && me.dmg.fr >= 1, 'the wrong side of the wing'); need(part(e => /^f/.test(e.part)), 'no broken front wing'); } if (k === 'rearWing') need(part(e => e.part === 'rw'), 'no broken rear wing'); if (k === 'wheel') { const i = ['front left', 'front right', 'rear left', 'rear right'].findIndex(x => text.toLowerCase().includes(x)); need(i >= 0 && me.dmg.wh[i], 'the wrong wheel'); }
    if (/^(outMe|outFree|outMeAn)$/.test(k)) need(me.out, 'our driver is still driving'); if (/^(rivOut|rivOutTwo)$/.test(k)) need(C?.out && (k === 'rivOut' || cars[B]?.out), 'still in the race'); if (k === 'rivOutMany') need(cars.filter(c => c.out).length >= 3, 'not that many are out'); if (k === 'mistake') need(this.recent(e => e.t === 'mistake' && e.c === R, 5), 'no mistake of ' + d.R); if (k === 'drs') need(this.t - this.drs < 1, 'the wing is not open'); if (/^firstSafe/.test(k)) need(this.safe && !cars.some(c => c.out), 'not everybody came through safely'); if (k === 'firstHit') need(!cars.some(c => c.out), 'somebody is out');
    if (/^winner/.test(k)) { const f = cars.filter(c => c.done).sort((a, b) => a.done - b.done)[0]; need(f && this.sur(f) === d.W, 'somebody else has won'); } if (/^(second|third)$/.test(k) && d.W) { const f = cars.filter(c => c.done).sort((a, b) => a.done - b.done)[0]; need(this.sur(f) === d.W, 'somebody else has won'); }
    if (/^(qUp|qDown|qSame|qSec)$/.test(k)) { const e = [...this.ev].reverse().find(e => e.t === 'sector'), b = this.best3?.[e.n], x = b ? e.time - b : null; need(this.t - e.at < 6, 'an old sector time'); need(text.toLowerCase().includes(['first', 'second'][e.n]), 'the wrong sector'); if (k !== 'qSec') need(x !== null && (k === 'qUp' ? x < -.015 : k === 'qDown' ? x > .015 : Math.abs(x) < .025), 'the sector was not like that'); }
    if (/^(qLap|qBest|qNoBest|qInvalid)$/.test(k)) { const e = [...this.ev].reverse().find(e => e.t === 'lap'); need(!/\d:\d\d/.test(text) || text.includes(timeW(e.time, 3)), 'another lap time'); need(!!e.valid === (k !== 'qInvalid'), 'counts or not: wrong'); } if (/^(qPole|qNear|qClose|qFar)$/.test(k)) { const e = [...this.ev].reverse().find(e => e.t === 'lap'), x = e.time - info.aim; need(k === 'qPole' ? x <= 0 : x > 0, 'the comparison with the real pole time is wrong'); } if (k === 'qLimits') need(!me.valid, 'the lap still counts');
    if (/\bpole\b/i.test(text) && /real/.test(text)) need(info.aim && text.includes(String(info.aimYear)) || !/\bof \d/.test(text), 'the wrong year');
    for (const x of text.toLowerCase().match(/\b(\w+(?:-\w+)?) place\b/g) || []) if (ORDS.includes(x.replace(' place', '')) && /^(battle)$/.test(k)) need(x === ord(pos - 1) + ' place', 'the wrong place in the fight');
  }
  /* syn: the pretended voice. What was given to it must be the lines, complete and in order */
  compare(syn) { const flat = s => s.replace(/\s+/g, ''), all = flat(syn.said.map(x => x.text).join(' ')); let k = 0; for (const l of this.out) { const w = flat(spoken(l.text)), i = all.indexOf(w, k); if (i < 0) this.fault('not spoken as it stands: ' + l.text); else k = i + w.length; } }
  print() { return this.out.map(l => `${String(Math.floor(l.t / 60)).padStart(2)}:${(l.t % 60).toFixed(1).padStart(4, '0')} ${((l.end ?? this.t) - l.t).toFixed(1).padStart(4)}s ${l.who ? '   Analyst:' : 'Lead:      '} ${l.text}   [${l.kind}]`).join('\n'); }
}
