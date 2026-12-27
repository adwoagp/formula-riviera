// Where on the circuit: finds the corners from the shape of the road, gives them the names from the circuit data and says things like " at turn three".
import { num } from './words.js';

const BRAND = /marlboro|mercedes|coca.?cola|mobil|kumho|\bford\b|repsol|\bseat\b|caixa|casio|dunlop|pirelli|michelin|rolex|heineken|aramco|lenovo|\bdhl\b/i; // some real corners carry the name of a sponsor: those stay unnamed
const STRAIGHT = /straight|bridge|strip|corniche|climb|\brun\b|tunnel/i; // names of stretches, not of corners
const PLURAL = /^(turns|.*(esses|corners| and .*))$/i;                   // "the esses is slow" would be wrong

export class Places {
  constructor(T, names = [], lenKm = 0) {
    this.T = T; const { N, L, DS, kap } = T, at = i => ((i % N) + N) % N, K = .0046, near = (x, y) => { const d = Math.abs(x - y) % L; return Math.min(d, L - d); };
    // stretches of the road that bend the same way; short pauses in a bend do not end it
    let s0 = 0; while (s0 < N && Math.abs(kap[s0]) > K) s0++; const raw = []; let c = null;
    for (let j = 0; j < N; j++) { const k = kap[at(s0 + j)]; if (Math.abs(k) <= K) continue; const g = Math.sign(k); if (c && g === c.g && j - c.b < 8) c.b = j; else raw.push(c = { g, a: j, b: j }); }
    this.C = []; for (const q of raw) { let an = 0, km = 0, ap = q.a; for (let j = q.a; j <= q.b; j++) { const k = Math.abs(kap[at(s0 + j)]); an += k * DS; if (k > km) { km = k; ap = j; } } if (an < .36) continue; this.C.push({ g: q.g, dir: q.g > 0 ? 'right-hander' : 'left-hander', a: at(s0 + q.a) * DS, b: at(s0 + q.b) * DS, ap: at(s0 + ap) * DS, an: an * 57.3, len: (q.b - q.a) * DS }); }
    this.C.sort((x, y) => x.a - y.a); const C = this.C, n = C.length, list = (names || []).filter(e => Array.isArray(e) && e[1] && !BRAND.test(e[1])), any = (names || []).length > 0;
    this.stretch = list.filter(e => STRAIGHT.test(e[1])).map(e => ({ s: e[0] * L, nm: String(e[1]) }));
    C.forEach((q, i) => {
      const nx = C[(i + 1) % n]; q.st = n > 1 ? (((nx.a - q.b) % L) + L) % L : L; q.nm = null; // st: how long the road is straight after it
      if (!any) q.nm = 'turn ' + num(i + 1);
      else { let b = null, bd = q.len / 2 + 45; for (const e of list) { if (STRAIGHT.test(e[1])) continue; const d = near(e[0] * L, q.ap); if (d < bd) { bd = d; b = e; } } if (b) { let m = String(b[1]); if (/(chicane|hairpin|esses|kink|bend|loop|pool|corner)$/i.test(m) && !/^the /i.test(m) && !/^\S+['’]s /i.test(m)) m = 'the ' + m; q.nm = m; } }
      q.tip = q.nm && !PLURAL.test(q.nm);
    });
    C.forEach((q, i) => { const nx = C[(i + 1) % n]; q.two = n > 1 && nx.g !== q.g && q.st < 45 && q.an < 105 && nx.an < 105; });
    // one name for several bends in a row: only the first one gets the tips, and they are about all of them
    C.forEach((q, i) => { q.all = q.len; if (!q.tip) return; if (n > 1 && C[(i + n - 1) % n].nm === q.nm && C[(i + n - 1) % n].st < 150) { q.tip = false; return; } for (let j = 1; j < n && C[(i + j) % n].nm === q.nm && C[(i + j - 1) % n].st < 150; j++) { const x = C[(i + j) % n]; q.all = this.to(q.a, x) + x.len; q.an = Math.max(q.an, x.an); q.st = x.st; q.two = q.two || x.two; } });
    // figures for the lines about the circuit
    const best = C.reduce((m, q) => Math.max(m, q.st), 0);
    let lo = 1e9, hi = -1e9; for (const y of T.cy) { if (y < lo) lo = y; if (y > hi) hi = y; }
    const by = C.filter(q => q.tip).map(q => [this.speed(q), q.nm]).sort((x, y) => x[0] - y[0]), z = by.length - 1;
    this.facts = { km: (lenKm || L / 1000).toFixed(1).replace(/\.0$/, ''), turns: any || n < 3 ? null : num(n), str: best > 250 ? Math.round(best / 50) * 50 : null, ups: hi - lo > 14 ? String(Math.round(hi - lo)) : null, slow: z > 2 && by[0][0] < by[1][0] - .4 ? by[0][1] : null, fast: z > 2 && by[z][0] < 92 && by[z][0] > by[z - 1][0] + .4 ? by[z][1] : null };
  }
  /* slowest best speed in a corner, for the road as it is now (T.prof follows the weather) */
  speed(q) { const { T } = this; let v = 999; for (let d = 0; d <= q.all; d += 6) v = Math.min(v, T.samp(T.prof, q.a + d)); return v; }
  /* which pool of tips fits */
  kind(q) { const v = this.speed(q); return q.two && v < 50 ? 'chicane' : v < 25 && q.an > 125 ? 'hairpin' : v < 31 ? 'slowc' : v < 54 ? 'midc' : v < 82 ? 'fastc' : 'flat'; }
  to(s, q) { const L = this.T.L; return (((q.a - s) % L) + L) % L; }
  next(s) { let b = null, bd = 1e9; for (const q of this.C) { const d = this.to(s, q); if (d < bd) { bd = d; b = q; } } return b && { q: b, d: bd }; }
  /* the corner the car is in right now */
  inside(s) { const L = this.T.L; return this.C.find(q => (((s - q.a) % L) + L) % L < q.len) || null; }
  /* " at X" in and around a corner, " on the X straight", or nothing */
  corner(s) { const L = this.T.L; for (const q of this.C) { const d = (((s - q.a + 40) % L) + L) % L; if (d < q.len + 65 && q.nm) return ' at ' + q.nm; } for (const e of this.stretch) { const d = Math.abs(e.s - s) % L; if (Math.min(d, L - d) < 130) return (/tunnel/i.test(e.nm) ? ' in ' : ' on ') + e.nm; } return ''; }
  /* the same, or " into X" and " on the run to X" before a corner */
  at(s) { const c = this.corner(s); if (c) return c; const n = this.next(s); return !n || !n.q.nm || n.d > 950 ? '' : (n.d > 110 ? ' on the run to ' : ' into ') + n.q.nm; }
}
