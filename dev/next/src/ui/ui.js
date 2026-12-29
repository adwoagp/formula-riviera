// Menu, circuit picker, pause, results and everything written on the picture while driving. Knows the page, not the 3-D world.
import { ROUNDS } from '../season.js'; import { instruments } from './instruments.js';
import { COMP } from '../sim/rules.js'; import css from './style.js';
const $ = i => document.getElementById(i);
export const fmt = (t, d = 3) => { if (!(t >= 0) || !isFinite(t)) return '–'; const k = 10 ** d, q = Math.floor(t * k + 1e-6), s = Math.floor(q / k); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0') + '.' + String(q % k).padStart(d, '0'); };
const seg = (k, l) => `<div class="seg" data-k="${k}">${l.map(([v, t]) => `<button type="button" data-v="${v}">${t}</button>`).join('')}</div>`, row = (t, h, id = '') => `<div class="row"${id ? ` id="${id}"` : ''}><span>${t}</span>${h}</div>`;
const HTML = `
<div id="hud" hidden>
 <div class="sideAlert" id="side0"></div><div class="sideAlert" id="side1"></div>
 <div id="pedalTrace"><span>BRK</span><div><i id="pedalbrk"></i></div><div><i id="pedalthr"></i></div><span>GAS</span></div>
 <div id="tower" class="pl"><div id="lapbox"><span>Lap</span><b id="lap" class="num">1</b><em id="flag" hidden></em></div><div id="rows" class="num"></div></div>
 <div id="times" class="pl num"><div id="cur">0:00.000</div><div class="sec"><i></i><i></i><i></i><span></span><span></span><span></span></div><dl><dt>Gap to best</dt><dd id="delta">–</dd><dt>Last lap</dt><dd id="last">–</dd><dt>Best lap</dt><dd id="best">–</dd><dt id="polet">Real pole</dt><dd id="pole">–</dd></dl></div>
 <div id="lights" hidden><i></i><i></i><i></i><i></i><i></i></div><div id="toast" role="status"></div><canvas id="map" width="460" height="340"></canvas>
 <div id="sub"><b></b><span></span></div><div id="steer"><i></i></div>
 <div id="dash" class="pl num"><div id="spd"><b id="gear">N</b><b id="kmh">0</b><small>km/h</small></div><div class="bar"><i id="rev"></i></div><div class="bar"><i id="ers"></i></div><div id="tags"><span id="tBoost">Boost</span><span id="tDrs">DRS</span><span id="tTow">Slipstream</span></div><div id="strat" hidden><div class="st1"><b id="tyC">M</b><span id="tyW">100 %</span><span id="em0">Save</span><span id="em1">Balanced</span><span id="em2">Attack</span></div><p id="stm"></p></div></div>
</div>
<div id="menu" hidden><div id="panel"><h1>Formula Riviera</h1>
 ${row('Drive', seg('mode', [['race', 'Race'], ['season', 'Season'], ['quali', 'Qualifying'], ['free', 'Free laps']]))}
 ${row('Laps', seg('laps', [[2, 2], [3, 3], [5, 5], [10, 10], [20, 20]]), 'rlaps')}
 ${row('Rivals', seg('level', [[0, 'Easy'], [1, 'Medium'], [2, 'Hard']]), 'rlvl')}
 ${row('Weather', seg('wx', [['dry', 'Dry'], ['light', 'Light rain'], ['heavy', 'Heavy rain'], ['change', 'Changing']]), 'rwx')}
 ${row('Race rules', seg('rules', [[1, 'Formula One'], [0, 'Simple']]), 'rrules')}
 ${row('Tyres', seg('comp', [['S', 'Soft'], ['M', 'Medium'], ['H', 'Hard']]), 'rcomp')}
 ${row('Grip', seg('feel', [['real', 'Real'], ['extra', 'Extra']]))}
 ${row('Steering help', seg('assist', [[0, 'Off'], [1, 'Light'], [2, 'Strong']]))}
 ${row('Brake help', seg('brake', [[0, 'Off'], [1, 'Light'], [2, 'Strong']]))}
 <div class="row"><span>Car</span><div class="sw" id="sw"></div></div>
 <details id="more"><summary>More settings</summary><div>
 ${row('Racing line', seg('line', [[1, 'On'], [0, 'Off']]))}
 ${row('Pedals', seg('pedals', [['mouse', 'Mouse buttons'], ['auto', 'Auto gas']]))}
 ${row('Mouse response', seg('response', [[0,'Classic'],[1,'Direct']]))}
 ${row('Blind spots', seg('spotter', [[0,'Off'],[1,'On']]))}
 ${row('Pedal display', seg('telemetry', [[0,'Off'],[1,'On']]))}
 <div class="row"><label for="sens">Steering speed <span id="gain"></span></label><input id="sens" type="range" min="0.3" max="3" step="0.05"></div>
 ${row('Damage', seg('dmg', [['full', 'Full'], ['visual', 'Visual'], ['off', 'Off']]))}
 ${row('Commentary', seg('talk', [['voice', 'Voice'], ['text', 'Text'], ['off', 'Off']]))}
 ${row('Opening scene', seg('scene', [[1, 'On'], [0, 'Off']]))}
 ${row('Camera shake', seg('shake', [[0, 'Off'], [1, 'Light'], [2, 'Real']]))}
 ${row('Graphics', seg('gfx', [[3, 'Ultra'], [2, 'Native'], [1, '85%'], [0, 'Fast']]))}
 ${row('Render size', '<output class="num" id="renderSize"></output>')}
 ${row('Motion blur', seg('motion', [[0,'Off'],[1,'Light'],[2,'Full']]))}
 <p class="cred">Maps © OpenStreetMap contributors (ODbL). Heights © DLR e.V. 2010–2014 and © Airbus Defence and Space GmbH 2014–2018, provided under COPERNICUS by the European Union and ESA; all rights reserved. Circuit outlines: f1-circuits, Tomislav Bacinger (MIT). Graphics: three.js (MIT). Teams, drivers and sponsors are invented.</p>
 </div></details>
 <button class="go" id="start">Start engine</button>
 <dl class="keys"><dt>Mouse</dt><dd>Steer</dd><dt>C</dt><dd>Change view</dd><dt>Left button, W</dt><dd>Gas</dd><dt>R</dt><dd>Back on the road</dd><dt>Right button, S</dt><dd>Brake</dd><dt>H</dt><dd>Display on or off</dd><dt>Space</dt><dd>Boost</dd><dt>M</dt><dd>Sound on or off</dd><dt>B</dt><dd>Pit stop</dd><dt>T</dt><dd>Next tyres</dd><dt>E</dt><dd>Battery mode</dd><dt>Scroll wheel</dt><dd>Steering speed</dd><dt>Esc</dt><dd>Pause</dd></dl></div>
 <div id="here"><svg viewBox="0 0 150 92" aria-hidden="true"><path id="tkp"/></svg><div><h2 id="tkn"></h2><p id="tki"></p><p id="tkb" class="num"></p></div><button class="pill" id="allt" type="button">Choose circuit</button></div></div>
<div id="circ" hidden role="dialog" aria-label="Choose circuit"><header><h2>Choose circuit</h2><button class="pill" id="circx" type="button">Close</button></header><h3>Grand Prix circuits</h3><div class="trk" id="ck1"></div><h3>Invented circuits</h3><div class="trk" id="ck0"></div></div>
<div class="dlg" id="pause" hidden><div><h2>Paused</h2><button class="go" id="resume">Keep driving</button><button class="alt" id="restart">Restart</button><button class="alt" id="quit">Back to menu</button></div></div>
<div class="dlg" id="res" hidden><div><h2 id="rt">Finished</h2><p id="rs" class="num"></p><ol id="stand" class="num"></ol><p id="cup" class="num"></p><button class="go" id="again">Drive again</button><button class="alt" id="rep">Watch replay</button><button class="alt" id="quit2">Back to menu</button></div></div>
<div id="card" hidden><h2></h2><p></p></div><button id="fs" type="button">Full screen</button><div id="fade"></div>`;

export class UI {
  /* S: settings; cb: { save, start, resume, restart, quit, pick(track), change(key), unlock } */
  constructor(S, tracks, paints, cb) {
    this.S = S; this.tracks = tracks; this.cb = cb; this.paints = paints; const st = document.createElement('style'); st.textContent = css; document.head.append(st); const d = document.createElement('div'); d.innerHTML = HTML; while (d.firstChild) document.body.append(d.firstChild);
    for (const g of document.querySelectorAll('.seg')) g.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; const v = b.dataset.v, k = g.dataset.k; S[k] = /^\d+$/.test(v) ? +v : v; this.refresh(); cb.save(); cb.change(k); if (k === 'mode') this.here(); });
    paints.forEach((p, i) => { const b = document.createElement('button'); b.type = 'button'; b.style.background = `linear-gradient(125deg,${p.a} 60%,${p.b} 60%)`; b.ariaLabel = 'Car colour ' + p.name; b.onclick = () => { S.car = i; this.refresh(); cb.save(); cb.change('car'); }; $('sw').append(b); });
    $('sens').oninput = e => { S.sens = +e.target.value; $('gain').textContent = Math.round(S.sens*100)+'%'; cb.save(); };
    const dip = f => () => { cb.unlock(); this.fade(1, .16); setTimeout(() => { f(); }, 170); }; $('start').onclick = $('again').onclick = dip(cb.start); $('restart').onclick = dip(cb.restart); $('rep').onclick = () => cb.replay(); $('resume').onclick = () => cb.resume(); $('quit').onclick = $('quit2').onclick = dip(cb.quit);
    $('fs').onclick = () => { const p = document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen(); p && p.catch && p.catch(() => {}); };
    $('allt').onclick = () => { this.list(); $('circ').hidden = false; $('circ').querySelector('[aria-pressed=true]')?.scrollIntoView({ block: 'center' }); }; $('circx').onclick = () => { $('circ').hidden = true; };
    addEventListener('keydown', e => { if (e.code === 'Escape' && !$('circ').hidden) $('circ').hidden = true; }); this.mc = $('map').getContext('2d'); this.rows = []; this.t = {}; this.tm = {}; this.refresh();
  }
  refresh() { const S = this.S; for (const g of document.querySelectorAll('.seg')) for (const b of g.children) b.setAttribute('aria-pressed', String(S[g.dataset.k]) === b.dataset.v); $('rlaps').hidden = $('rlvl').hidden = $('rrules').hidden = !/race|season/.test(S.mode); $('rwx').hidden = $('allt').hidden = S.mode === 'season'; $('rcomp').hidden = !/race|season/.test(S.mode) || !S.rules || S.wx !== 'dry'; [...$('sw').children].forEach((b, i) => b.setAttribute('aria-pressed', i === S.car)); $('sens').value = S.sens; $('gain').textContent = Math.round(S.sens*100)+'%'; }
  fade(o, t = 0) { const e = $('fade'); e.style.transition = t ? `opacity ${t}s ease` : 'none'; e.style.opacity = o; if (!t) void e.offsetWidth; }
  load(t, f) { $('load').hidden = t === null; if (t !== null) { $('lm').textContent = t; if (f !== undefined && $('lb')) $('lb').style.transform = `scaleX(${f})`; } }
  show(what) { for (const i of ['menu', 'pause', 'res']) $(i).hidden = i !== what; $('hud').hidden = !(what === 'hud' || what === 'pause'); $('fs').hidden = what === 'hud'; document.body.classList.toggle('drive', what === 'hud'); if (what === 'pause') $('resume').focus(); if (what === 'menu') this.here(); }
  outline(t) { if (t.svg) return t.svg; const p = t.map, x = p.map(v => v[0]), z = p.map(v => v[1]), x0 = Math.min(...x), z0 = Math.min(...z), w = Math.max(...x) - x0, h = Math.max(...z) - z0, k = Math.min(138 / w, 82 / h); return t.svg = 'M' + p.map(v => ((v[0] - x0 - w / 2) * k + 75).toFixed(1) + ' ' + ((v[1] - z0 - h / 2) * k + 46).toFixed(1)).join('L') + 'Z'; }
  bestOf(t) { const b = this.S.bests[t.id + (this.S.feel === 'extra' ? '+' : '')]; return b ? 'Your best ' + fmt(b) : 'No lap yet'; }
  here() { const S = this.S, t = this.tracks.find(t => t.id === S.track) || this.tracks[0]; $('tkp').setAttribute('d', this.outline(t)); $('tkn').textContent = t.name; $('tki').textContent = t.place || t.kind || ''; $('tkb').textContent = [(t.len / 1000).toFixed(3) + ' km' + (t.night ? ', night' : ''), t.aim ? `Real pole ${fmt(t.aim)} (${t.aimYear})` : '', this.bestOf(t)].filter(Boolean).join('.  '); if (S.mode === 'season') { const s = S.season, i = s && s.i < ROUNDS.length ? s.i : 0, r = this.tracks.find(t => t.id === ROUNDS[i]) || t, p = s ? s.pts : {}, me = p.You || 0, k = Object.entries(p).filter(([n, v]) => n !== 'You' && v > me).length + 1; $('tkp').setAttribute('d', this.outline(r)); $('tkn').textContent = r.name; $('tki').textContent = `Season, round ${i + 1} of ${ROUNDS.length}`; $('tkb').textContent = i ? `You are P${k} with ${me} points` : 'Points: 25, 18, 15, 12, 10, 8, 6, 4, 2, 1'; } }
  list() { for (const r of [1, 0]) $('ck' + r).replaceChildren(...this.tracks.filter(t => !!t.real === !!r).map(t => { const b = document.createElement('button'); b.type = 'button'; b.setAttribute('aria-pressed', t.id === this.S.track); b.innerHTML = '<svg viewBox="0 0 150 92" aria-hidden="true"><path/></svg><b></b><span></span><small class="num"></small>'; b.querySelector('path').setAttribute('d', this.outline(t)); b.children[1].textContent = t.name; b.children[2].textContent = (t.len / 1000).toFixed(3) + ' km' + (t.night ? ', night' : ''); b.children[3].textContent = this.bestOf(t); b.onclick = () => { $('circ').hidden = true; this.cb.pick(t); }; return b; })); }
  toast(s, t = 1.6, small = '') { const e = $('toast'); e.textContent = s; if (small) { const m = document.createElement('small'); m.textContent = small; e.append(m); } e.classList.add('on'); this.toastT = t; }
  subtitle(text, who = 0) { const e = $('sub'); e.classList.toggle('on', !!text); if (text) { e.classList.toggle('a', !!who); e.firstElementChild.textContent = who ? 'Analyst' : 'Commentary'; e.lastElementChild.textContent = text; } }
  lights(n) { const e = $('lights'); e.hidden = n < 0; [...e.children].forEach((c, i) => c.className = i < n ? 'on' : ''); }
  txt(id, s) { if (this.t[id] !== s) { this.t[id] = s; $(id).textContent = s; } } cls(id, c, on) { const k = id + c; if (this.t[k] !== on) { this.t[k] = on; $(id).classList.toggle(c, on); } }
  /* a new event: rows of the tower, map */
  begin(race, info) {
    const S = this.S; this.race = race; this.info = info; const rows = $('rows'); rows.replaceChildren(); this.rows = []; this.tm = { map: 0, list: 0, num: 0 }; const isRace = race.o.mode === 'race'; $('tower').style.display = isRace ? '' : 'none'; const h = innerHeight <= 760 ? 20 : 24; this.rh = h;
    if (isRace) for (const c of race.cars) { const e = document.createElement('div'); e.innerHTML = '<span></span><i></i><span></span><span></span><u></u>'; const [p, b, n, g, t] = e.children; b.style.background = info.col(c); n.textContent = info.code(c); if (c === race.me) e.className = 'me'; t.style.borderColor = info.tyreCol; rows.append(e); this.rows.push({ e, p, g, c, t, at: -1 }); } rows.style.height = this.rows.length * h + 'px';
    this.t = {}; this.txt('best', info.best ? fmt(info.best) : '–'); this.txt('last', '–'); this.txt('delta', '–'); this.txt('pole', info.aim ? fmt(info.aim) : '–'); this.txt('polet', info.aim ? 'Real pole ' + info.aimYear : 'Real pole'); $('pole').style.display = $('polet').style.display = info.aim ? '' : 'none'; $('strat').hidden = !race.rules; this.sectors(null); this.drawMap(); this.tower(true); this.hold = 0; $('toast').classList.remove('on'); this.subtitle('');
  }
  sectors(a) { const e = $('times').querySelector('.sec').children; for (let i = 0; i < 3; i++) { const s = a && a[i]; e[i].className = s ? s.c : ''; e[i + 3].textContent = s ? s.t.toFixed(3) : ''; } }
  drawMap() { const T = this.race.T, c = document.createElement('canvas'); c.width = 460; c.height = 340; const g = c.getContext('2d'); let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (let i = 0; i < T.N; i++) { x0 = Math.min(x0, T.cx[i]); x1 = Math.max(x1, T.cx[i]); z0 = Math.min(z0, T.cz[i]); z1 = Math.max(z1, T.cz[i]); } const k = Math.min(416 / (x1 - x0), 296 / (z1 - z0)); this.mk = { k, x: 230 - (x0 + x1) / 2 * k, z: 170 - (z0 + z1) / 2 * k }; g.lineJoin = 'round'; for (const [w, col] of [[14, '#07090aa0'], [5.5, '#f4f2ecf0']]) { g.strokeStyle = col; g.lineWidth = w; g.beginPath(); for (let i = 0; i < T.N; i += 4) g.lineTo(T.cx[i] * k + this.mk.x, T.cz[i] * k + this.mk.z); g.closePath(); g.stroke(); } g.save(); g.translate(T.cx[0] * k + this.mk.x, T.cz[0] * k + this.mk.z); g.rotate(Math.atan2(T.tz[0], T.tx[0])); g.fillStyle = '#f4f2ec'; g.fillRect(-2, -12, 4, 24); g.restore(); this.mapBg = c; }
  tower(now) { const R = this.race; if (!this.rows.length) return; const o = R.order; for (const r of this.rows) { const i = o.indexOf(r.c); if (r.at !== i) { r.at = i; r.e.style.transform = `translateY(${i * this.rh}px)`; r.p.textContent = i + 1; } const out = r.c.out && !r.c.done; if (r.o !== out) { r.o = out; r.e.classList.toggle('out', !!out); } const g = out ? 'Out' : i ? (R.raceT > 3 ? '+' + Math.abs(R.gap(o[0], r.c)).toFixed(3) : '') : 'Leader'; const g2 = r.c.pit ? 'Pit' : g; if (r.gs !== g2) { r.gs = g2; r.g.textContent = g2; } if (R.rules && r.ty !== r.c.ty.c) { r.ty = r.c.ty.c; r.t.style.borderColor = COMP[r.ty].col; } } }
  /* every picture */
  frame(dt, st) {
    if (this.toastT > 0 && (this.toastT -= dt) <= 0) $('toast').classList.remove('on'); const R = this.race; if (!R || $('hud').hidden) return; const me = R.me, m = this.tm;
    const si = $('steer').firstElementChild; si.style.transform = `translateX(${(st.hand * 127).toFixed(1)}px)`; const lim = me.xf > .93; if (this.lim !== lim) { this.lim = lim; si.classList.toggle('lim', lim); }
    $('rev').style.transform = `scaleX(${Math.min(1, Math.max(0, (me.rpm - 4000) / 8300)).toFixed(3)})`; $('ers').style.transform = `scaleX(${me.ers.toFixed(3)})`; this.hold -= dt;
    if ((m.map -= dt) <= 0) { m.map = .033; const c = this.mc, k = this.mk; c.clearRect(0, 0, 460, 340); c.drawImage(this.mapBg, 0, 0); const dot = (x, z, col, r) => { c.fillStyle = col; c.strokeStyle = '#07090a'; c.lineWidth = 2.6; c.beginPath(); c.arc(x * k.k + k.x, z * k.k + k.z, r, 0, 7); c.fill(); c.stroke(); }; for (const q of R.cars) if (q !== me && !q.gone) dot(q.x, q.z, this.info.col(q), 6.5); dot(me.x, me.z, '#fff', 10); }
    if ((m.list -= dt) <= 0) { m.list = .3; this.tower(); }
    if ((m.num -= dt) > 0) return; m.num = .05; instruments(R, this.S); this.txt('kmh', String(Math.round(Math.max(0, me.vx) * 3.6))); this.txt('gear', R.state === 'grid' ? 'N' : String(me.gear)); this.cls('rev', 'hot', me.rpm > 11900); this.cls('ers', 'use', !!st.boost); this.cls('tBoost', 'on', !!st.boost); this.cls('tBoost', 'am', !st.boost && me.ers > .3); this.cls('tDrs', 'on', !!me.drsOpen); this.cls('tDrs', 'am', !me.drsOpen && !!me.drsOk); this.cls('tTow', 'on', me.tow > .35); if (R.rules) this.strat(R, me);
    this.txt('lap', R.o.mode === 'race' ? Math.min(me.lap || 1, R.o.laps) + '/' + R.o.laps : String(Math.max(1, me.lap || 1))); if (this.hold <= 0) this.txt('cur', me.t0 === undefined || !me.lap ? '0:00.000' : fmt(me.lapT)); this.cls('cur', 'bad', me.valid === 0 && R.o.mode !== 'race');
  }
  /* tyres, battery mode, what is asked for */
  strat(R, me) { const t = me.ty, k = COMP[t.c], w = Math.round(t.w * 100), J = R.rules; this.txt('tyC', t.c); if (this.tyc !== t.c + R.seed) { this.tyc = t.c + R.seed; $('tyC').style.borderColor = k.col; } this.txt('tyW', w + ' %'); this.cls('tyW', 'low', w < 25); this.cls('tyW', 'bad', w < 10); for (let i = 0; i < 3; i++) this.cls('em' + i, 'on', me.em === i);
    const wing = me.wing > 9 ? `Front wing ${me.wing} % damaged` : '', pen = me.pen ? `+${me.pen} s penalty` : ''; let m = me.pit ? me.pit.ph === 1 ? `Pit stop ${Math.max(0, me.pit.full - me.pit.wait).toFixed(1)} s` : 'Pit lane 80 km/h' : me.box ? `Stop at the end of this lap: ${COMP[me.next].name}` : me.done ? '' : J.need && !me.stops ? `Stop required. B: pit stop, T: ${COMP[me.next].name}` : w < 25 ? `Tyres worn. B: pit stop, T: ${COMP[me.next].name}` : ''; this.txt('stm', [pen, wing, m].filter(Boolean).join('\n')); this.cls('stm', 'warn', !!(pen || wing || w < 10)); }
  lapDone(t, delta) { this.txt('cur', fmt(t)); this.txt('last', fmt(t)); this.hold = 3.2; } setBest(t) { this.txt('best', fmt(t)); } setDelta(d) { this.txt('delta', d === null ? '–' : (d < 0 ? '−' : '+') + Math.abs(d).toFixed(3)); this.cls('delta', 'up', d !== null && d < 0); this.cls('delta', 'dn', d !== null && d >= 0); }
  /* large lettering over the opening flight and the replay */
  card(t, s = '') { const e = $('card'); e.hidden = t === null; if (t !== null) { e.firstElementChild.textContent = t; e.lastElementChild.textContent = s; } }
  results(o) { $('cup').textContent = o.cup ? o.cup.text : ''; $('cup').hidden = !o.cup; $('rep').hidden = !o.replay; $('again').textContent = this.S.mode === 'season' ? o.cup && o.cup.end ? 'New season' : 'Next race' : 'Drive again'; $('rt').textContent = o.title; $('rs').textContent = o.sub; $('stand').replaceChildren(...o.rows.map((r, i) => { const li = document.createElement('li'); if (r.me) li.className = 'me'; for (const [t, x] of [['span', r.pos ?? i + 1], ['i', ''], ['span', r.name], ['small', r.best || ''], ['span', r.time]]) { const e = document.createElement(t); e.textContent = x; li.append(e); } li.children[1].style.background = r.col; return li; })); $('stand').hidden = !o.rows.length; this.show('res'); }
}
