// Everything you hear, made from numbers: engine, gearbox, tyres, road, wind, rain, other cars, places, crashes, signals.
// This one function runs inside the audio thread. sound.js sends its text there, so it must not use anything from outside itself.
//
// How it stays cheap: most sounds are chains of small events (a cylinder fires, a patch of rubber lets go, a drop lands). An event is
// written once into a ring buffer, a little ahead of the reading position. Only pipes, wind and rooms need work for every single sample.
//
// Loudness: 1 = full scale. Full throttle sits near -18 dB (LUFS), so that a crash still has room above it.
export function makeSynth(sr, NAMES) {
  const N = 128, H = N / sr, PI = Math.PI, TAU = 2 * PI, SEATS = 8 /* as in sound.js */, STEP = 48000 / sr; // samples per block, seconds per block, voices for other cars, table speed
  const M = N / 2; // tyres, other cars and the tunnel hold nothing above 6 kHz, so they are worked out for every second sample only and drawn out to full length at the end
  const TINY = 1e-18; // keeps fading filters away from numbers so small that processors become slow with them
  const { sin, exp, abs, min, max, floor, ceil, sqrt, pow, tan, log, imul } = Math;
  const clamp = (x, a, b) => x < a ? a : x > b ? b : x, lerp = (a, b, t) => a + (b - a) * t, dB = x => pow(10, x / 20);
  const ss = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  const buf = (n = N) => new Float32Array(n), many = (n, f) => Array.from({ length: n }, (_, i) => f(i));

  // ---- random numbers: the same every run, so that measurements can be repeated
  const sd = new Int32Array([20250713]); // in a typed array, because a plain variable would leave garbage behind with every call
  const rnd = () => (sd[0] = imul(sd[0], 1664525) + 1013904223 | 0) * 4.656612873077393e-10, pick = n => (sd[0] >>> 27) % n; // -1..1, and one of n
  const ran = (a, b) => a + (b - a) * (rnd() * .5 + .5), gauss = () => rnd() + rnd() + rnd();

  // ---- values that glide: a = at the start of this block, d = step per sample, v = at the end. Nothing ever jumps, so nothing clicks
  let snap = true; // after a silence values start where they should be instead of sweeping there
  const rate = tau => 1 - exp(-H / tau), pole = hz => 1 - exp(-TAU * min(hz, sr * .45) / sr);
  const P = (tau, v = 0) => ({ v, a: v, d: 0, k: rate(tau) });
  const go = (p, to) => { const v = snap ? to : p.v + (to - p.v) * p.k; p.a = snap ? to : p.v; p.v = abs(v - to) < 1e-9 ? to : v; p.d = (p.v - p.a) / N; return p.v; };
  const slow = tau => { const k = rate(tau), n = sqrt((2 - k) / k) * 1.7; let v = 0; return () => (v += k * (rnd() - v)) * n; }; // a wandering value, mostly within -2..2, equally strong for every tau

  // ---- a filter with two poles that stays calm while its frequency moves. band(), low() and pair() add their result to y
  const svf = () => ({ a: 0, b: 0, c: 0, d: 0, k: 1, a1: 0, a2: 0, a3: 0, hz: 0, q: 0 });
  const tune = (f, hz, q) => { if (f.hz === hz && f.q === q) return f; f.hz = hz; f.q = q; const g = tan(PI * min(hz / sr, .45)); f.k = 1 / q; f.a1 = 1 / (1 + g * (g + f.k)); f.a2 = g * f.a1; f.a3 = g * f.a2; return f; };
  const band = (f, x, y, p, m = 1) => { let { a, b } = f, g = p.a * f.k * m; const { a1, a2, a3 } = f, dg = p.d * f.k * m; for (let i = 0; i < N; i++) { const v = x[i] + TINY - b, u = a1 * a + a2 * v, w = b + a2 * a + a3 * v; a = 2 * u - a; b = 2 * w - b; y[i] += u * g; g += dg; } f.a = a; f.b = b; };
  const low = (f, x, y, p) => { let { a, b } = f, g = p.a; const { a1, a2, a3 } = f, dg = p.d; for (let i = 0; i < N; i++) { const v = x[i] + TINY - b, u = a1 * a + a2 * v, w = b + a2 * a + a3 * v; a = 2 * u - a; b = 2 * w - b; y[i] += w * g; g += dg; } f.a = a; f.b = b; };
  /* band() for two ears at once: x to y with loudness m, u to v with loudness n */
  const pair = (f, x, u, y, v, p, m = 1, n = 1) => { let { a, b, c, d } = f, g = p.a * f.k; const { a1, a2, a3 } = f, dg = p.d * f.k; for (let i = 0; i < N; i++) { const r = x[i] - b, s = u[i] - d, e = a1 * a + a2 * r, w = b + a2 * a + a3 * r, h = a1 * c + a2 * s, z = d + a2 * c + a3 * s; a = 2 * e - a; b = 2 * w - b; c = 2 * h - c; d = 2 * z - d; y[i] += e * g * m; v[i] += h * g * n; g += dg; } f.a = a; f.b = b; f.c = c; f.d = d; };

  // ---- tables: the shape of single events, read at any speed
  const TN = 2048, SN = 4096, SM = SN - 1, S = buf(SN); for (let i = 0; i < SN; i++) S[i] = sin(TAU * i / SN);
  const table = f => { const t = buf(TN + 2); let top = 0, n = 1; for (let i = 0; i < TN; i++) { t[i] = f(i / TN) * (1 - ss(.9, 1, i / TN)); top = max(top, abs(t[i])); } for (let i = 0; i < TN; i++) if (abs(t[i]) > top * .008) n = i + 2; return t.slice(0, min(n, TN) + 2); }; // cut off where nothing is left to hear
  const pop3 = (x, a) => x <= 0 ? 0 : (x / a) * (x / a) * exp(2 - 2 * x / a), hump = (x, a, b) => x <= a || x >= b ? 0 : pow(sin(PI * (x - a) / (b - a)), 2);
  /* a short ring of several tones, up to 42 ms long: [Hz, width in Hz, strength]. same: always the same wave form, needed when many of them shall make one tone */
  const ring = (parts, att = .0003, same = 0) => { const ph = parts.map((_, i) => same ? i * .9 : ran(0, TAU)); return table(x => { const t = x * TN / 48000; let y = 0; for (let i = 0; i < parts.length; i++) y += parts[i][2] * sin(TAU * parts[i][0] * t + ph[i]) * exp(-PI * parts[i][1] * t); return y * (1 - exp(-t / att)); }); };
  /* a puff of rough noise around fc, w wide, that dies away in tau seconds */
  const puff = (fc, w, tau, n = 9) => ring(many(n, () => [fc + w * rnd(), 1 / (PI * tau), ran(.4, 1) / sqrt(n) * 1.6]), .00035);

  // ---- time, rings, and the two ways to write an event into them
  let pos = 0; // number of the first sample of this block
  const add = (r, mask, at, tab, step, g, from = pos) => { let i = ceil(at), x = (i - at) * step; const n = tab.length - 2; i += from; for (; x < n; x += step) { const k = x | 0; r[i++ & mask] += g * (tab[k] + (tab[k + 1] - tab[k]) * (x - k)); } };
  const add2 = (A, B, mask, at, tab, step, g, h, from = pos) => { let i = ceil(at), x = (i - at) * step; const n = tab.length - 2; i += from; for (; x < n; x += step) { const k = x | 0, y = tab[k] + (tab[k + 1] - tab[k]) * (x - k), j = i++ & mask; A[j] += g * y; B[j] += h * y; } };
  const FM = 32767, fxL = buf(FM + 1), fxR = buf(FM + 1), uiB = buf(FM + 1);
  const L = buf(), R = buf(), mid = buf() /* what both ears hear alike */, send = buf() /* what walls and tunnel get to hear */, tmp = buf();

  // ---- noise of this block, shared by all layers: white, pink (deeper), and the dull rush of exhaust gas
  const wA = buf(), pA = buf(), pB = buf(), gas = buf(), kGas = pole(1900); let n0 = 0, n1 = 0, n2 = 0, n3 = 0, n4 = 0, n5 = 0, n6 = 0, n7 = 0;
  const noise = () => { let s = sd[0], a = n0, b = n1, c = n2, d = n3, e = n4, f = n5, g = n6, h = n7; for (let i = 0; i < N; i++) { s = imul(s, 1664525) + 1013904223 | 0; const x = s * 4.656612873077393e-10; s = imul(s, 1664525) + 1013904223 | 0; const y = s * 4.656612873077393e-10; wA[i] = x; a = .99765 * a + x * .099046; b = .963 * b + x * .2965164; c = .57 * c + x * 1.0526913; pA[i] = (a + b + c + x * .1848) * .25; d = .99765 * d + y * .099046; e = .963 * e + y * .2965164; f = .57 * f + y * 1.0526913; pB[i] = (d + e + f + y * .1848) * .25; g += kGas * (x - g); h += kGas * (g - h); gas[i] = h * 2.6; } sd[0] = s; n0 = a; n1 = b; n2 = c; n3 = d; n4 = e; n5 = f; n6 = g; n7 = h; };

  // ---- what the game last told us
  const T = {}; for (const k of NAMES) T[k] = 0; let since = 9, stopped = false, hidden = false, awake = false;
  const others = many(SEATS, () => ({ on: 0, live: 0, x: 0, z: 0, rpm: 0, thr: 0, vr: 0, r: buf(2048), d: buf(2048), h: buf(128), hp: 0, f0: 0, m0: 0, s0: 0, g: P(.05), gl: P(.03), gr: P(.03), itd: P(.04), w: P(.06), f: svf(), fw: svf(), rv: 0, ld: 0, clutch: 0, cyc: 0, fi: 0, l: 0, y: 0, det: 1 + .012 * rnd(), cy: many(6, () => 1 + .1 * rnd()) }));

  let away = 1; // how much of the player's own car reaches a camera beside the track

  // ---- how the places of the ear differ. Loudness of: lv all, ex exhaust, st engine through the frame, it air box, me valves, gw gears, tw turbo, el electric motor, wi wind, wh hiss of the wind,
  // ty tyres, ro road, fx bumps and kerbs, ra drops on the helmet, sp space around, ot other cars; brightness of: hf exhaust, th tyres, oh other cars; lp: Hz above which the engine fades
  const VIEW = [
    { lv: 1, lp: 3300, ex: .72, hf: .34, st: 1, it: .85, me: .8, gw: 1.5, tw: .55, el: 1.2, wi: 1, wh: .06, ty: 1, th: .7, ro: 1, fx: 1, ra: 1, sp: .04, ot: .9, oh: .6 },          // driver: inside the helmet
    { lv: .92, lp: 8000, ex: 1, hf: .8, st: .45, it: 1, me: .8, gw: 1, tw: 1.1, el: 1.3, wi: .75, wh: .5, ty: .9, th: 1, ro: .6, fx: .8, ra: .6, sp: .05, ot: 1, oh: 1 },           // onboard: above the air box
    { lv: 1.36, lp: 5500, ex: .5, hf: .5, st: .35, it: .4, me: .3, gw: .4, tw: .5, el: .5, wi: 1.25, wh: .6, ty: 1.2, th: 1, ro: 1.2, fx: 1.1, ra: .6, sp: .05, ot: 1, oh: 1 },   // nose
    { lv: .87, lp: 9000, ex: 1.15, hf: 1, st: .1, it: .3, me: .15, gw: .25, tw: .5, el: .5, wi: .45, wh: .3, ty: .85, th: 1, ro: .4, fx: .7, ra: .4, sp: .2, ot: 1, oh: 1 },      // chase: behind the car, in the open
    { lv: 1.05, lp: 7000, ex: 1.05, hf: .85, st: 0, it: .15, me: .05, gw: .15, tw: .3, el: .3, wi: .15, wh: .1, ty: .7, th: .9, ro: .2, fx: .5, ra: .3, sp: .28, ot: 1, oh: .9 }];  // tv: beside the track
  const V = Object.assign({}, VIEW[0]), VK = Object.keys(V), kView = rate(.09); let view = -1, viewT = 0;
  const look = () => { const n = clamp(T.view | 0, 0, 4), w = VIEW[n]; if (n !== view) { view = n; viewT = 1.2; } if (snap || viewT > 0) { viewT -= H; for (const k of VK) V[k] = snap || viewT <= 0 ? w[k] : V[k] + (w[k] - V[k]) * kView; } };
  const mix = { eng: 1, whine: 1, tyre: 1, road: 1, wind: 1, wet: 1, fx: 1, cars: 1, crowd: 1, room: 1, ui: 1 }; // all 1 in the game; a test sets some to 0 to hear one layer alone

  /* ---- a single hit, for everything that happens once: a tone that falls from f0 to f1, or noise around f0 that is bw wide.
     at: seconds from now, g: loudness, tau: time to die away, att: time to rise, nz: 0 tone .. 1 noise, pan: -1 left .. 1 right */
  const wait = many(140, () => ({ on: 0, s: 0, p: null }));
  const strike = (at, g, f0, f1, tau, att, nz, bw, pan, ui) => {
    let i = ceil(at), n = min(FM - 2 * N - i, ceil(6 * tau * sr)) | 0; i += pos; const A = ui ? uiB : fxL, B = ui ? uiB : fxR, a = ui ? g : g * sqrt(.5 - .5 * pan) * 1.2, b = ui ? 0 : g * sqrt(.5 + .5 * pan) * 1.2;
    const de = exp(-1 / (tau * sr)), da = exp(-1 / (max(att, 1e-5) * sr)), dw = exp(-1 / (tau * .6 * sr)), kb = 1 - exp(-TAU * bw / 2 / sr), nn = nz * 2.2 * sqrt((2 - kb) / kb), w1 = f1 * SN / sr; let ev = 1, up = 1, ph = 0, w = (f0 - f1) * SN / sr, lp = 0, l2 = 0, r = sd[0];
    for (; n > 0; n--) { ev *= de; up *= da; w *= dw; ph += w1 + w; r = imul(r, 1664525) + 1013904223 | 0; lp += kb * (r * 4.656612873077393e-10 - lp); l2 += kb * (lp - l2); const y = ev * (1 - up) * S[ph & SM] * (1 - nz + nn * l2), j = i++ & FM; A[j] += a * y; B[j] += b * y; }
    sd[0] = r;
  };
  const hit = (at, g, f0, f1, tau, att, nz, bw, pan = 0, ui = 0) => { if (!(g > 1e-4)) return; const s = at * sr; if (s < N) { strike(s, g, f0, f1, tau, att, nz, bw, pan, ui); return; } for (const q of wait) if (!q.on) { q.on = 1; q.s = s; q.p = [g, f0, f1, tau, att, nz, bw, pan, ui]; return; } };
  const due = () => { for (const q of wait) if (q.on) { if (q.s < N) { q.on = 0; strike(q.s, ...q.p); } else q.s -= N; } };

  // ================================================================ the player's engine
  // A 90 degree V6 with three crank pins fires 90 and 150 degrees apart in turn. In parts of a cycle of 720 degrees:
  const FIRE = [0, 1 / 8, 1 / 3, 11 / 24, 2 / 3, 19 / 24], TRIM = [1, .93, 1.05, .985, .945, 1.06], LATE = [0, .0016, -.0009, .0012, .0021, -.0004]; // no two cylinders are quite alike
  // flow out of a cylinder over half a cycle (360 degrees): the hot burst when the valve opens, the piston pushing out the rest; tIn: the gulp of air at the other end
  const deg = 1 / 360, tBurn = table(x => pop3(x, 21 * deg) + .5 * pop3(x, 55 * deg)), tPump = table(x => hump(x, 17 * deg, 147 * deg)), tIn = table(x => hump(x, 0, 120 * deg) - .5 * hump(x, 90 * deg, 230 * deg)), tPop = table(x => pop3(x, .045) - .35 * pop3(x, .16)), tTick = many(8, () => puff(2600, 1500, .0009));
  const EM = 4095, rA = buf(EM + 1), rB = buf(EM + 1), rI = buf(EM + 1), rM = buf(EM + 1), pipA = buf(EM + 1), pipB = buf(EM + 1), pipT = buf(EM + 1);
  const DA = floor(.00121 * sr), DB = floor(.00134 * sr), DT = floor(.0027 * sr); // seconds there and back in the short pipes of each bank and in the tail pipe: they set which tones ring
  const drift = many(6, () => slow(.35)), wobble = slow(.12), rough = slow(.028), shiver = slow(.03), airL = slow(.022), airH = slow(.008), airT = slow(.013), dv = new Float64Array(6);
  let r1 = 4000, r2 = 4000, rev = 4000, cyc = 0, fi = 0, load = 0, blipT = 0, bl = 0, cutT = 0, crackN = 0, heat = 0, spool = .3, thr0 = 0, skip = 0, limP = 0, gate = 1, popN = 0, popB = 0, gridRev = 0, gridOn = 0, gridN = 0, goT = 0, clutch = 0;
  const E = { la: 0, lb: 0, t1: 0, lt: 0, y1: 0, i1: 0, h1: 0, w1: 0, wd: 0, wd1: 0, xa: 0, xb: 0 }, rad = buf(), core = buf(); // what the pipes remember; the sound at the tail pipe and inside the engine
  const gE = P(.006, 1), gN = P(.03), gK = P(.02), gJ = P(.004), gH = P(.012), gX = P(.05), gSt = P(.05), gIt = P(.05), gMe = P(.05), gWd = P(.05), fIn = svf(), fEar = svf(), fSt = svf();
  const kRev = rate(.0085), kUp = rate(.013), kDn = rate(.02), kBl1 = rate(.009), kBl2 = rate(.022), kHe1 = rate(.5), kHe2 = rate(1.1), kSp1 = rate(.22), kSp2 = rate(1.5), kT0 = rate(.09), kGrid = rate(.16), kRun = pole(3600), kTail = pole(2600), kSh = pole(1150), kDc = pole(150);

  /* one cylinder fires at sample `at` of this block; f: cycles per sample */
  const fire = (k, at, f) => {
    const st = TN * 2 * max(f, 1.5e-4), over = 1 - ss(.02, .12, load), bank = k & 1 ? rB : rA; let A = load > .02 ? pow(load, .8) : 0, cut = gate;
    A += over * .28 * max(0, 1 + .75 * gauss());                                       // without throttle a little fuel still burns, unevenly: the burble on the overrun
    if (load > .03 && load < .7) { const dens = lerp(.58, 1, ss(.12, .62, load)); skip += dens + .12 * rnd(); if (skip >= 1) { skip -= 1; A = min(1, A / sqrt(dens)); } else A *= .45; } // little throttle: some cylinders rest, the others work harder. The stutter out of slow corners
    if (cutT > 0) cut *= .08; if (crackN > 0) { crackN--; A *= 1.55; }
    if (T.spin > .15 && rnd() < T.spin * .9 - .75) cut *= .45;                           // a spinning wheel makes the engine race and stumble
    const c = (TRIM[k] + .06 * dv[k]) * (1 + lerp(.06, .16, over) * gauss()), j = max(0, at + LATE[k] / f + gauss() * lerp(.0012, .0035, over) / f / 6);
    add(bank, EM, j, tBurn, st, A * c * cut * min(1, 10500 / rev));                       // above 10,500 rpm no more fuel may flow, so each burst gets smaller
    add(bank, EM, j, tPump, st, (.30 - .21 * load) * c * (cut < .5 ? .7 : 1));
    add(rI, EM, j + .02 / f, tIn, st, (.25 + .75 * load) * c * (.75 + .25 * cut));
    add(rM, EM, at, tTick[pick(8)], STEP, .4 + .6 * abs(rnd()));                  // valves and gears chatter
    if (over > .5 && heat > .05 && rnd() * .5 + .5 < popN) { const u = rnd() * .5 + .5; add(rnd() < 0 ? rA : rB, EM, j + ran(0, .1) / f, tPop, TN / (ran(.004, .0065) * sr), (.45 + 1.8 * u * u * u) * min(1, heat * 1.3)); } // unburnt fuel goes off in the hot pipe after a lift
  };

  const engine = back => {
    const dead = T.out > .5, v = T.v; let want = T.rpm;
    if (v < 4) clutch = 1; else if (T.rpm > 8500 || T.gear > 1.5) clutch = 0; want = max(want, clutch * (4000 + 4700 * T.thr), gridRev); // pulling away from a stop: the clutch slips, so the engine holds its revs until the wheels have caught up
    if (snap) r1 = r2 = rev = want; if (dead) { r1 -= H * (2600 + r1 * 1.1); if (r1 < 300) r1 = 0; } else r1 += (want - r1) * kRev; r2 = dead && r2 < 1 ? 0 : r2 + (r1 - r2) * kRev;
    const r0 = rev; rev = max(0, r2 * (1 + .003 * wobble() + .0022 * shiver() + .02 * T.spin * rough()));
    if (blipT > 0) blipT -= H; bl += ((blipT > 0 ? 1 : 0) - bl) * (blipT > 0 ? kBl1 : kBl2);
    const th = dead ? 0 : max(T.thr * (gridOn && v < 1 ? .4 : 1), .95 * bl, gridOn ? .3 : 0); load += (th - load) * (th > load ? kUp : kDn); if (snap) load = th;
    heat += ((load > .3 ? 1 : 0) - heat) * (load > .3 ? kHe1 : kHe2); if (popB > 0) popB -= H;
    const rn = clamp((rev - 4000) / 8300, 0, 1.05); popN = (heat * (3 + 13 * rn) + (popB > 0 ? 20 : 0)) / max(1, rev / 20);
    if (cutT > 0) { cutT -= H; if (cutT <= 0 && load > .25) { crackN = 2; hit(0, mix.eng * (.10 + .13 * load) * (.45 + .55 * V.hf), 2100, 1500, .006, .0004, .9, 1900); add(rA, EM, 0, tPop, TN / (.0045 * sr), 1.5 * load); } }
    const lim = dead ? 0 : ss(12640, 12900, rev) * ss(.1, .4, load); limP += 26 * H; limP -= floor(limP); gate = limP < .45 ? 1 - .93 * lim : 1; // the limiter takes the spark away in bursts
    for (let k = 0; k < 6; k++) dv[k] = drift[k]();
    // all firings that fall into this block (fvr: a camera beside the track hears Doppler)
    const f = (r0 + rev) / 240 / sr * (343 / (343 - clamp(T.fvr, -130, 130))); let c0 = cyc, c1 = cyc + f * N; if (rev > 250) while (FIRE[fi] <= c1) { fire(fi, (FIRE[fi] - c0) / f, f); if (++fi === 6) { fi = 0; c0 -= 1; c1 -= 1; } } cyc = rev > 250 ? c1 : 0;
    // turbo: up to speed in a quarter of a second, and the electric motor on its shaft keeps it turning after a lift
    const sw = dead ? 0 : .3 + .7 * load * (.45 + .55 * rn); spool += (sw - spool) * (sw > spool ? kSp1 : kSp2); const foot = dead ? 0 : T.thr; if (thr0 > .55 && foot < .2 && spool > .55 && v > 8) { thr0 = 0; surge(spool); } thr0 = foot > thr0 ? foot : thr0 - (thr0 - foot) * kT0; // only when the driver lifts, not after every short burst

    if (dead && rev === 0 && gE.v === 0) return; // a dead engine needs no work
    // the pipes. On its way to the ear the sound crosses rushing air, which makes level, colour and pitch flicker: without that it is an organ
    const m = mix.eng * back, air = lerp(.35, 1, ss(0, 60, v)), kTur = pole(lerp(1000, 2600, load)), RAD = 7.2 * sr / 48000, rise = sqrt(max(rev, 3000) / 10500);
    go(gK, lerp(2, 9, load) / STEP); go(gN, lerp(.09, .15, load)); go(gE, (dead ? ss(300, 1500, rev) * .5 : 1) * max(.3, 1 + .14 * air * airL())); go(gJ, 1.5 * air * airT() / STEP); go(gH, V.hf * (1 - .12 * min(1, T.rain)) * max(.2, 1 + .17 * air * airH()));
    go(gX, .55 * V.ex * m * rise * (T.rain > .02 ? .94 : 1)); go(gSt, .16 * V.st * m * rise * rise); go(gIt, 2.24 * V.it * m * sr / 48000); go(gMe, .009 * V.me * m * (.3 + .7 * ss(4000, 11500, rev)) * gE.v); go(gWd, .55 * V.ex * m); tune(fEar, V.lp, .6); tune(fSt, 540, 1.1); tune(fIn, 540 + 100 * load, 1.1);
    { // written as several loops with local copies of everything, because that is three times as fast as one
      let { la, lb, t1, lt, y1, i1, wd, wd1 } = E, ka = gK.a, gn = gN.a, g = gE.a, jt = gJ.a, gw = gWd.a; const dk = gK.d, dn = gN.d, de = gE.d, dj = gJ.d, dw = gWd.d;
      for (let i = 0; i < N; i++) { const p = pos + i & EM; let a = rA[p] + TINY, b = rB[p] + TINY; rA[p] = 0; rB[p] = 0; la += kRun * (pipA[p - DA & EM] - la); a -= .30 * la; pipA[p] = a; lb += kRun * (pipB[p - DB & EM] - lb); b -= .30 * lb; pipB[p] = b; core[i] = a + b; tmp[i] = a - b; }
      for (let i = 0; i < N; i++) {
        const p = pos + i & EM, q = core[i]; t1 += kTur * (q + gas[i] * gn * (.25 + q) - t1);    // the turbine smooths the bursts, the rush of gas adds noise to them
        lt += kTail * (pipT[p - DT & EM] - lt); const w = t1 - .30 * lt; pipT[p] = w;
        let u = 20 - ka * w + jt; u = u < 2 ? 2 : u > 90 ? 90 : u; const iu = u | 0, y = pipT[p - iu & EM], z = pipT[p - iu - 1 & EM], v = y + (z - y) * (u - iu); // strong waves run faster at the crest and grow steep: the hard edge at full power
        rad[i] = (v - y1) * RAD; y1 = v; ka += dk; gn += dn; jt += dj;
      }
      for (let i = 0; i < N; i++) { const r = rad[i], q = core[i]; rad[i] = r / (1 + .35 * (r < 0 ? -r : r)) * g; core[i] = (q - i1) * g; i1 += kDc * (q - i1); wd += .25 * (tmp[i] + TINY - wd); const z = (wd - wd1) * g * gw; wd1 = wd; L[i] += z; R[i] -= z; g += de; gw += dw; } // the two banks lie left and right
      E.la = la; E.lb = lb; E.t1 = t1; E.lt = lt; E.y1 = y1; E.i1 = i1; E.wd = wd; E.wd1 = wd1;
    }
    { let { h1, xa, xb } = E, gh = gH.a, gx = gX.a; const { a1, a2, a3 } = fEar, dh = gH.d, dx = gX.d; for (let i = 0; i < N; i++) { const x = rad[i] + TINY; h1 += kSh * (x - h1); const v = h1 + gh * (x - h1) - xb, u = a1 * xa + a2 * v, w = xb + a2 * xa + a3 * v; xa = 2 * u - xa; xb = 2 * w - xb; mid[i] += w * gx; gh += dh; gx += dx; } E.h1 = h1; E.xa = xa; E.xb = xb; }
    low(fSt, core, mid, gSt); // through seat and frame only the low middle gets, strongest near the firing rate
    { let w1 = E.w1, g = gMe.a; const d = gMe.d; for (let i = 0; i < N; i++) { const p = pos + i & EM, x = rI[p]; rI[p] = 0; tmp[i] = x - w1; w1 = x; mid[i] += rM[p] * g; rM[p] = 0; g += d; } E.w1 = w1; } band(fIn, tmp, mid, gIt);
  };
  /* air bouncing back out of the compressor after a lift: a few quick puffs, each a little later and softer */
  const surge = s => { let t = .03; const g = .06 * s * V.tw * mix.whine; for (let i = 0; i < 7; i++) { hit(t, g * pow(.8, i), 1750 - 70 * i, 1300 - 50 * i, .013, .003, .85, 900, 0); t += .036 + .006 * i; } };
  /* gear changes. Up: the spark is cut for a few hundredths and comes back with a crack. Down: a short burst of throttle for every single step */
  const change = dir => { hit(0, .035 * V.me * mix.eng, 2300, 1900, .0035, .0002, .5, 1200); hit(.001, .05 * V.st * mix.eng, 310, 240, .010, .0006, .3, 150); if (dir < 0) { blipT = .058; popB = .16; } else if (load > .2) cutT = .030; };

  // ---- what whines: final drive and gears (straight teeth), turbo, electric motor under power and, deeper, while it charges the battery
  const sn = p => { p -= floor(p + .5); const y = p * (8 - 16 * abs(p)); return y * (.775 + .225 * abs(y)); }; // sine of p turns
  const oF = P(.02), oG = P(.012), oT = P(.05), gF = P(.04), gG = P(.03), gT = P(.06), gTn = P(.06), gP = P(.05), gR = P(.05), fTu = svf(), wF = slow(.02), wG = slow(.016), wT = slow(.03); let qa = 0, qb = 0, qc = 0, qd = 0, qe = 0, qf = 0, qg = 0, qk = 0, qm = 0, qn = 0;
  // (overtones follow from the tone itself: cos 2x = 1 - 2 sin^2 x, sin 3x = 3 sin x - 4 sin^3 x)
  const whine = back => {
    const v = T.v, rn = clamp(rev / 12000, 0, 1.1), dead = T.out > .5, m = mix.whine * back, on = dead ? 0 : m, vv = ss(4, 45, v), ft = 2300 + 5600 * pow(spool, 1.2);
    go(oF, v * 22.6 * (1 + .0025 * wF()) / sr); go(oG, rev / 60 * 17.3 * (1 + .002 * wG()) / sr); go(oT, ft * (1 + .003 * wT()) / sr);
    go(gF, m * V.gw * .013 * vv * (.78 + .32 * load + .4 * T.regen)); go(gG, on * V.gw * .005 * rn * vv * (.6 + .5 * load)); go(gT, on * V.tw * V.tw * .0055 * spool * spool); go(gTn, on * V.tw * .05 * spool * spool); go(gP, on * V.el * .008 * T.ers * ss(.2, .9, load)); go(gR, on * V.el * .0065 * T.regen * ss(8, 25, v));
    const wr = v / 2.26 / sr, wm = rev / 60 / sr; let a = qa, b = qb, c = qc, k = qk, f1 = oF.a, f2 = oG.a, f3 = oT.a, x1 = gF.a, x2 = gG.a, x3 = gT.a;
    for (let i = 0; i < N; i++) { a += f1; b += f2; c += f3; k += wr; f1 += oF.d; f2 += oG.d; f3 += oT.d; const s = sn(a), t = s * s, u = sn(k); mid[i] += (1 + u * (.72 - .56 * u * u)) * (x1 * (s * (1.48 - .64 * t) + .42 * (1 - 2 * t)) + x2 * sn(b)) + x3 * sn(c); x1 += gF.d; x2 += gG.d; x3 += gT.d; }
    qa = a % 1; qb = b % 1; qc = c % 1; qk = k % 1;
    if (gP.v + gP.a > 1e-6) { let d = qd, e = qe, q = qm, x = gP.a; for (let i = 0; i < N; i++) { d += wm * 25.4; e += wm * 16.9; q += wm * 4.2; mid[i] += x * (sn(d) * .6 + sn(e)) * (1 + .12 * sn(q)); x += gP.d; } qd = d % 1; qe = e % 1; qm = q % 1; }
    if (gR.v + gR.a > 1e-6) { let f = qf, g = qg, q = qn, x = gR.a; for (let i = 0; i < N; i++) { f += wm * 13.1; g += wm * 21.7; q += wm * 4.2; mid[i] += x * (sn(f) + .55 * sn(g)) * (1 + .35 * sn(q)); x += gR.d; } qf = f % 1; qg = g % 1; qn = q % 1; }
    tune(fTu, floor(ft / 20) * 20, 14); band(fTu, wA, mid, gTn);
  };

  // ================================================================ tyres: how much grip is left
  // Below the limit small patches of rubber let go at random: a soft scrub that flutters more and more. At the limit they begin to let go together,
  // many times a second: the front growls low, the rear howls higher and sharper. Never a clean tone, because no two of these moments are alike.
  // The level is set against what else can be heard at that moment (ref), so the tyres are as clear at 300 km/h as in a hairpin.
  const set1 = tabs => { let e = 0; for (const t of tabs) for (const y of t) e += y * y; return { t: tabs, e: sqrt(e / tabs.length / 48000) }; }; // e: loudness of one event a second
  const scF = set1(many(8, () => puff(ran(820, 1420), 420, .0017))), scR = set1(many(8, () => puff(ran(1650, 2500), 560, .0013))), grit = set1(many(8, () => puff(ran(2100, 4300), 900, .0011))), chirp = set1(many(4, () => ring([[ran(850, 1250), 60, 1], [ran(1700, 2300), 130, .35]], .0012))), tear = set1(many(2, () => puff(1350, 950, .0026, 14)));
  const groan = set1([ring([[470, 160, 1], [900, 210, .85], [1450, 300, .5], [2250, 450, .22]], .0004, 1)]), howl = set1([ring([[725, 230, .7], [1480, 260, 1], [2650, 380, .55], [4100, 600, .18]], .0002, 1)]), scream = set1([ring([[1220, 170, .9], [2480, 280, .8], [3750, 450, .5], [5200, 700, .2]], .0002, 1)]);
  const wheel = many(4, () => ({ s: 0, c: 0, p: 0, l: 0, t: 0, a: 0, m: slow(.0045) })), jud = slow(.045), jud2 = slow(.03), jud3 = slow(.017), gTy = P(.03), gTh = P(.05), fRef = tune(svf(), 2100, .6), kX = rate(.02), kXd = rate(.05), kR1 = rate(.06), kR2 = rate(.3), kTy = 1 - exp(-TAU * 5200 / sr);
  let xF = 0, xR = 0, xL = 0, xS = 0, cue = 0, tl = 0, tr = 0, tx = 0, ty = 0, ref2 = 1e-4, rubber = 0;
  const every = (w, key, hz, jit, f) => { let t = w[key]; const per = sr / hz; while (t < N) { f(t < 0 ? 0 : t); t += per * max(.15, 1 + jit * (rnd() + rnd())); } w[key] = t - N; };                                  // regular events with some disorder
  const random = (w, key, hz, f) => { if (hz < .5) { w[key] = 0; return; } let t = w[key]; const per = sr / hz; while (t < N) { if (t >= 0) f(t); t += -log(rnd() * .4999 + .5) * per; } w[key] = t - N; }; // no order at all: rubber, rain, stones
  const TM = 4095, tyL = buf(TM + 1), tyR = buf(TM + 1), grain = (s, t, st, y, gl, gr) => add2(tyL, tyR, TM, t * .5, s.t[pick(s.t.length)], st * 2, y * gl, y * gr, pos >> 1);
  const curve = (x, p) => { if (x <= p[0]) return p[1]; for (let i = 2; i < p.length; i += 2) if (x < p[i]) return lerp(p[i - 1], p[i + 1], (x - p[i - 2]) / (p[i] - p[i - 2])); return p[p.length - 1]; };
  const UPF = [.60, -60, .65, -15.5, .72, -10, .80, -6.5, .90, -4, 1, -2], UPR = [.70, -60, .76, -17, .85, -12.5, 1, -8.5]; // use of the grip, dB against the rest: nearly a straight line, so the ear can read it like a gauge
  const tyres = () => {
    // how loud is everything else where the tyres have to be heard? (every second sample is enough)
    { let { a, b } = fRef, e = 0; const { a1, a2, a3, k } = fRef; for (let i = 0; i < N; i += 2) { const v = mid[i] + (L[i] + R[i]) * .5 + TINY - b, u = a1 * a + a2 * v, w = b + a2 * a + a3 * v; a = 2 * u - a; b = 2 * w - b; e += u * u; } fRef.a = a; fRef.b = b; e *= 2 * k * k / N; ref2 = snap ? e : ref2 + (e - ref2) * (e > ref2 ? kR1 : kR2); }
    const f = clamp(T.xf, 0, 2.5), r = clamp(T.xr, 0, 2.5), v = T.v; if (snap) { xF = f; xR = r; xL = T.lock; xS = T.spin; } xF += (f - xF) * (f > xF ? kX : kXd); xR += (r - xR) * (r > xR ? kX : kXd); xL += (T.lock - xL) * kX; xS += (T.spin - xS) * kX;
    if (xF > .605 || xR > .705 || xL > .03 || xS > .04) rubber = .1; else if ((rubber -= H) <= 0) { cue = 0; return; }
    const dry = 1 - .35 * ss(.05, .6, T.film), road = (1 - ss(0, .6, T.grass)) * (1 - ss(0, .6, T.gravel)), q = road * ss(3, 12, v), ref = .04 * pow(clamp(sqrt(ref2), .006, .11) / .04, .6) * q * lerp(.85, 1.1, ss(1, 5, T.load));
    const j1 = jud(), j2 = jud2(), j3 = jud3() /* the front skips over the road */, fast = ss(10, 75, v), over = ss(.985, 1.09, xF), big = ss(1.1, 1.7, xF), ovr = sqrt(ss(1, 1.9, xR)), bigR = ss(1.7, 2.5, xR), turn = clamp(T.turn, -1, 1);
    const af = xF > .605 ? ref * dB(curve(xF, UPF) - 8 * over) : 0, ag = over > 0 ? ref * over * dB(2 + 3 * big) : 0, ar = xR > .705 ? ref * dB(curve(xR, UPR) - 2 * ovr) : 0, ah = ovr > 0 ? ref * ovr * dB(-2 + 4 * bigR) : 0, lk = xL * road * ss(2, 8, v), sp = xS * lerp(.6, 1, road);
    for (let s = 0; s < 2; s++) {
      const F = wheel[s], B = wheel[s + 2], sd = s ? 1 : -1, pf = clamp(sd * .5 - turn * .2, -1, 1), gl = sqrt(.5 - .5 * pf), gr = sqrt(.5 + .5 * pf), ow = 1 - .35 * sd * turn /* the outer tyre carries the load */, mf = F.m(), mr = B.m();
      if (af > 0) {
        const hz = lerp(1100, 700, ss(.65, 1.1, xF)), y0 = af * ow / scF.e / sqrt(hz * .667) * max(.05, 1 + .3 * mf), st = STEP * lerp(.82, 1.08, fast), fl = .9 * ss(.68, 1, xF), wa = (40 + 28 * ss(.7, 1, xF) + 5 * j2) * SN / sr, p0 = F.a; F.a = p0 + wa * N & SM; random(F, 's', hz, t => grain(scF, t, st * ran(.85, 1.2), y0 * (rnd() + rnd()) * (1 + fl * S[p0 + wa * t & SM]), gl, gr));
        if (xF > .74) { const hc = 26 * ss(.74, 1, xF), yc = af * ow * .75 / chirp.e / sqrt(hc * .33 + 6); random(F, 'c', hc, t => grain(chirp, t, st * ran(.8, 1.25), yc * rnd(), gl, gr)); }
      }
      if (ag > 0) { const f0 = (150 + 1.5 * v + 40 * big) * (s ? 1.043 : 1) * (1 + .04 * j1), y0 = ag * ow / groan.e / sqrt(f0 * 1.05) * max(.2, 1 + .32 * j3) * max(.3, 1 + .25 * mf), st = STEP * lerp(.9, 1.08, fast); every(F, 'p', f0, .045, t => grain(groan, t, st * (1 + .06 * rnd()), y0 * (1 + .4 * rnd()), gl, gr)); }
      if (ar > 0) { const hz = 800, y0 = ar * ow / scR.e / sqrt(hz * .667) * max(.05, 1 + .3 * mr), st = STEP * lerp(.85, 1.08, fast), fl = .8 * ss(.78, 1.05, xR), wa = (88 + 10 * j1) * SN / sr, p0 = B.a; B.a = p0 + wa * N & SM; random(B, 's', hz, t => grain(scR, t, st * ran(.85, 1.2), y0 * (rnd() + rnd()) * (1 + fl * S[p0 + wa * t & SM]), gl, gr)); }
      if (ah > 0) { const f0 = (455 + 2.6 * v + 150 * bigR + 80 * ovr) * (s ? 1.031 : 1) * (1 + .024 * j2), y0 = ah * ow / howl.e / sqrt(f0 * 1.05) * max(.2, 1 + .3 * mr) * (1 + .2 * j1), st = STEP * lerp(.92, 1.08, fast); every(B, 'p', f0, .045, t => grain(howl, t, st * (1 + .03 * rnd()), y0 * (1 + .4 * rnd()), gl, gr)); }
      // a stopped wheel drags its rubber over the stones: a dry scream that sinks as the car slows
      if (lk > .03) { const f0 = (820 + 6.2 * v) * (s ? 1.037 : 1) * (1 + .014 * j1), a = max(ref, .012) * lk * dB(2), y0 = a / scream.e / sqrt(f0 * 1.05) * max(.3, 1 + .25 * mf), y1 = a * .7 / grit.e / sqrt(900 * .667), st = STEP * lerp(.86, 1.08, fast); every(F, 'l', f0, .06, t => grain(scream, t, st * (1 + .02 * rnd()), y0 * (1 + .35 * rnd()), gl, gr)); random(B, 'l', 900, t => grain(grit, t, STEP * ran(.8, 1.2), y1 * (rnd() + rnd()), gl, gr)); }
      // a spinning driven wheel tears at the road: a rough buzz with holes in it
      if (sp > .04) { const f0 = (88 + 50 * sp + .5 * v) * (s ? 1.09 : 1), y0 = max(ref, .012) * sqrt(sp) * dB(2) / tear.e / sqrt(f0); every(B, 't', f0, .09, t => { if (rnd() < .5) grain(tear, t, STEP * ran(.75, 1.15), y0 * (.55 + .7 * abs(rnd())), gl, gr); }); }
    }
    cue = max(xF > .62 ? .55 * ss(.62, 1, xF) : 0, over, .35 * ss(.8, 1, xR), .9 * ovr, xL, .6 * xS) * q; // how far the rest steps back
    go(gTy, V.ty * mix.tyre * dry * away); go(gTh, V.th * lerp(.75, 1, dry)); let g = gTy.a, h = gTh.a, c = tl, d = tr, x0 = tx, y0 = ty; const from = pos >> 1, dg = gTy.d * 2, dh = gTh.d * 2;
    for (let i = 0; i < M; i++) { const p = from + i & TM, j = i * 2, a = tyL[p] + TINY, b = tyR[p] + TINY; tyL[p] = 0; tyR[p] = 0; c += kTy * (a - c); d += kTy * (b - d); const x = (c + h * (a - c)) * g, y = (d + h * (b - d)) * g, u = (x0 + x) * .5, v = (y0 + y) * .5; L[j] += u; L[j + 1] += x; R[j] += v; R[j + 1] += y; send[j] += (u + v) * .5; send[j + 1] += (x + y) * .5; x0 = x; y0 = y; g += dg; h += dh; } tl = c; tr = d; tx = x0; ty = y0;
  };

  // ================================================================ road, wind, water
  const fR1 = svf(), fR2 = svf(), gR1 = P(.06), gR2 = P(.06), rw = slow(.05);
  const road = () => { const v = T.v, m = mix.road * V.ro * (1 - .5 * max(T.grass, T.gravel)); go(gR1, m * .20 * pow(v / 83, 1.1) * (1 + .3 * rw())); go(gR2, m * .028 * pow(v / 83, 1.4)); tune(fR1, 92 + .7 * v, 1); tune(fR2, 760 + 2.2 * v, .8); band(fR1, pB, mid, gR1); band(fR2, pB, mid, gR2); }; // it comes through the seat, not from a side
  const fW0 = svf(), fW1 = svf(), fWh = svf(), gW1 = P(.08), gW2 = P(.08), gWh = P(.08), gu1 = slow(.45), gu2 = slow(.07), gu3 = slow(.018), kWake = rate(.15); let wake = 0, shake = 0;
  const wind = () => {
    const v = T.v, q = v * v / 6900 * (1 - .15 * T.drs); let wk = 0; for (const o of others) if (o.on && o.z > 3 && o.z < 45 && abs(o.x) < 2.6) wk = max(wk, 1 - o.z / 45); wake += (wk - wake) * kWake; // behind another car the air is slower but shakes the helmet
    const g2 = gu2(), g3 = gu3(), gust = 1 + .10 * gu1() + (.12 + .25 * wake) * g2 + (.08 + .22 * wake) * g3, m = mix.wind * V.wi * (1 - .25 * wake) * max(.2, gust); shake = g2;
    go(gW1, m * .30 * q); go(gW2, m * .115 * q * (.4 + .6 * v / 83)); go(gWh, mix.wind * V.wh * .10 * q * v / 83); tune(fW0, 110 + .9 * v, .75); const hz = (300 + 5.2 * v) * (1 + .06 * gust); tune(fW1, hz, .55); band(fW0, pA, mid, gW1); pair(fW1, pA, pB, L, R, gW2); if (V.wh > .2) pair(tune(fWh, 3400, .5), pA, pB, L, R, gWh);
  };
  const drops = many(8, () => ring([[ran(700, 1500), 210, 1], [ran(1700, 3100), 380, .7], [ran(300, 600), 160, .5]], .00012)), fHi = svf(), fSp = svf(), gHi = P(.08), gSp = P(.08), dr = { a: 0 }, kFilm = rate(.1); let film = 0, mistL = 0, mistR = 0;
  const wet = () => {
    const rain = clamp(T.rain, 0, 1.3), v = T.v, open = 1 - clamp(T.tunnel, 0, 1), m = mix.wet; film = snap ? clamp(T.film, 0, 2) : film + (clamp(T.film, 0, 2) - film) * kFilm; if (rain < .005 && film < .005) { gHi.v = gSp.v = 0; return; }
    // drops on helmet and bodywork: single taps in light rain, a drumming in heavy rain, harder at speed
    if (rain > .01 && open > .1) { const g = m * V.ra * .085 * open * (.75 + .25 * ss(0, 60, v)); random(dr, 'a', min(650, 8 + 380 * rain * rain * (1 + v / 60) + 2 * rain * v), t => { const u = rnd() * .5 + .5, y = g * (.18 + u * u * u) * (rnd() < 0 ? -1 : 1), p = rnd() * .8; add2(fxL, fxR, FM, t, drops[pick(8)], STEP * ran(.8, 1.3), y * (1 - p), y * (1 + p)); }); }
    // tyres pushing water aside: a hiss that grows with depth and speed
    go(gHi, m * V.ty * away * .10 * pow(min(film, 1.6), .6) * (1 - .8 * max(T.grass, T.gravel)) * pow(v / 60, 1.5)); const hz = lerp(1500, 2300, ss(10, 80, v)) * lerp(.75, 1.4, V.wh * 2); pair(tune(fHi, hz, .5), pA, pB, L, R, gHi);
    // the cloud behind a car ahead
    let a = 0, b = 0; for (const o of others) if (o.on && o.z > -4 && o.z < 70) { const d = abs(o.x) + .4, q = ss(.03, .5, film) * ss(70, 8, o.z) * ss(9, 1, abs(o.x)) * ss(12, 55, v), p = clamp(o.x / (d + 1.5), -.8, .8); a += q * (1 - p); b += q * (1 + p); }
    mistL += (min(a, 1.6) - mistL) * kFilm; mistR += (min(b, 1.6) - mistR) * kFilm; go(gSp, m * .165 * (1 + .25 * shake)); if (mistL + mistR > 1e-4) pair(tune(fSp, 900, .5), pB, pA, L, R, gSp, mistL, mistR);
  };

  // ================================================================ kerbs, bumps, stones, scraping
  const tKerb = [ring([[88, 62, 1], [190, 80, .7], [355, 110, .75], [640, 170, .5], [1180, 300, .34], [2300, 520, .16]], .0006, 1), ring([[96, 70, .9], [215, 90, .7], [410, 120, .75], [730, 190, .5], [1390, 330, .34], [2650, 560, .16]], .0006, 1)]; // front and rear axle
  const stones = many(8, () => ring([[ran(600, 1100), 200, 1], [ran(1500, 2600), 330, .8], [ran(3000, 5200), 600, .4]], .00008)), soft = many(6, i => i % 3 ? puff(ran(260, 560), 220, .004) : puff(ran(1300, 2600), 900, .0022)), metal = many(8, () => ring([[ran(1700, 2600), 240, .8], [ran(3100, 4200), 330, 1], [ran(4800, 6500), 480, .6]], .0002)), rub = many(8, () => puff(ran(700, 1700), 500, .002));
  const kb = [{ p: 0, r: 0 }, { p: 0, r: 0 }], st = { a: 0, b: 0, c: 0, d: 0, e: 0 }, gFx = P(.03), kK = rate(.012); let bumpE = 0, flo = 0, sc = 0, kl = 0, kr = 0;
  const spray = (tab, n, t, s, y, w) => { const p = rnd() * w; add2(fxL, fxR, FM, t, tab[pick(n)], s, y * (1 - p), y * (1 + p)); }; // one of many small sounds somewhere around the car
  const ground = () => {
    const v = T.v, m = mix.fx, off = max(T.grass, T.gravel); kl += (T.kl - kl) * kK; kr += (T.kr - kr) * kK;
    // kerbs: the teeth are .55 m apart. The rear wheels strike the same teeth out of step with the front ones
    for (let s = 0; s < 2; s++) { const a = s ? kr : kl, q = kb[s]; if (a < .03 || v < 1) { q.p = q.r = 0; continue; } const hz = v / .551, g = m * .36 * a * lerp(.7, 1, ss(8, 40, v)), pl = s ? .22 : 1, pr = s ? 1 : .22; every(q, 'p', hz, .02, t => { const y = g * ran(.7, 1.15); add2(fxL, fxR, FM, t, tKerb[0], STEP * ran(.96, 1.05), y * pl, y * pr); }); every(q, 'r', hz, .02, t => { const y = g * ran(.35, .7); add2(fxL, fxR, FM, t + .53 / hz * sr, tKerb[1], STEP * ran(.96, 1.05), y * pl, y * pr); }); }
    random(st, 'e', v / 26, t => { const g = m * .05 * ss(5, 60, v) * abs(rnd()) * (1 - off); if (g > .006) { hit(t / sr, g, 120, 85, .016, .0015, .25, 90); hit(t / sr + 3.6 / max(v, 8), g * .8, 135, 95, .014, .0015, .25, 90); } }); // joints of the road: small dull taps, front and rear axle one after the other
    if (T.grass > .02) { const g = m * .06 * T.grass * ss(1, 30, v); random(st, 'a', 260 + 9 * v, t => spray(soft, 6, t, STEP * ran(.7, 1.3), g * (rnd() + rnd()), .7)); random(st, 'b', T.grass * v * .5, t => hit(t / sr, m * .09 * ran(.3, 1), 95, 62, .03, .002, .4, 70, rnd() * .5)); }
    if (T.gravel > .02) { const g = m * .10 * T.gravel * ss(1, 22, v); random(st, 'c', 90 + 7 * v, t => { const u = abs(rnd()); spray(stones, 8, t, STEP * ran(.7, 1.35), g * (.12 + u * u * u) * 1.5, .9); }); random(st, 'a', 500 + 8 * v, t => spray(soft, 6, t, STEP * ran(.9, 1.7), g * .8 * (rnd() + rnd()), .6)); }
    // the plank under the floor grinds over the road after a hard hit at speed
    flo = max(0, flo - H / .11); bumpE *= exp(-H / .22); if (flo > 0) { const g = m * .045 * flo * ss(25, 70, v); random(st, 'd', 1500, t => spray(metal, 8, t, STEP * ran(.75, 1.15), g * (rnd() + rnd()), 0)); }
    // along a wall or another car
    sc += (T.scrape - sc) * kX; if (sc > .02) { const g = m * .055 * sc * (.35 + .65 * ss(2, 45, v)) * max(.2, 1 + .5 * rough()); random(st, 'b', 1700, t => { const y = g * (rnd() + rnd()), tab = pick(4) ? rub : metal; add2(fxL, fxR, FM, t, tab[pick(8)], STEP * ran(.75, 1.25), y * (1 - .5 * T.side), y * (1 + .5 * T.side)); }); }
    go(gFx, V.fx * away); let g = gFx.a; for (let i = 0; i < N; i++) { const p = pos + i & FM, x = fxL[p] * g, y = fxR[p] * g; fxL[p] = 0; fxR[p] = 0; L[i] += x; R[i] += y; send[i] += (x + y) * .5; g += gFx.d; }
  };
  const thud = b => { const g = mix.fx * b; hit(0, .42 * g, 118, 55, .05, .0025, .15, 70); hit(0, .26 * g, 235, 160, .024, .001, .5, 180); hit(.001, .10 * g, 520, 420, .014, .0006, .7, 350); hit(.002, .07 * g, 1250, 900, .008, .0004, .85, 900); if (b > .3) flo = max(flo, ss(.25, .9, b)); }; // a hard hit from the road

  // ================================================================ the other cars: the same engine, simpler, with place, distance and Doppler.
  const OM = 2047, tBoth = table(x => pop3(x, 21 * deg) + .5 * pop3(x, 55 * deg) + .2 * hump(x, 24 * deg, 175 * deg)), kO = rate(.03), kOp = 1 - exp(-TAU * 4600 / sr), DP = floor(.00155 * sr);
  let packE = 0, pack = 1; // many cars at once: each a little softer, so that a start does not drown the player's own engine
  const car = (o, back) => {
    const on = o.on, d = sqrt(o.x * o.x + o.z * o.z + 1); if (!on && o.g.v < 2e-4) { o.g.v = 0; o.live = 0; return; }
    const thr = max(o.thr, gridOn ? .3 : 0), dop = 343 / (343 - clamp(o.vr, -130, 130)), slip = o.clutch = o.rpm < 4100 ? 1 : o.rpm > 8400 ? 0 : o.clutch, want = max(o.rpm, gridRev * .985, slip * (4000 + 4600 * o.thr)) * o.det * dop; if (!o.live) { o.live = 1; o.rv = want; o.ld = thr; } const r0 = o.rv; o.rv += (want - o.rv) * kO; o.ld += (thr - o.ld) * kO;
    // from behind you hear the exhaust, from ahead mostly the front of the car
    const ahead = ss(-6, 5, o.z), side = clamp(o.x / max(d, 2.2), -1, 1), pn = .92 * side, l0 = sqrt(.5 - .5 * pn), l1 = sqrt(.5 + .5 * pn), lv = on ? 1.33 / (1 + pow(d / 9, 1.4)) : 0; packE += lv * lv; go(o.g, lv * mix.cars * V.ot * lerp(.62, 1, ahead) * back * pack); go(o.gl, l0); go(o.gr, l1); go(o.itd, side * .000275 * sr);
    const f = max(3e-4, (r0 + o.rv) / 120 / sr), st = TN * 2 * f, A = .16 + pow(o.ld, .8) * .8, sh = (1 - o.ld) * .5, from = pos >> 1; let n = o.fi, c0 = o.cyc, c1 = c0 + f * M; while (FIRE[n] <= c1) { add(o.r, OM, max(0, (FIRE[n] - c0) / f), tBoth, st, A * o.cy[n] * (1 + .07 * gauss()) * (1 + sh * gauss()), from); if (++n === 6) { n = 0; c0 -= 1; c1 -= 1; } } o.fi = n; o.cyc = c1;
    tune(o.f, 2 * clamp(lerp(1500, 9500, ahead * .7 + .3) / (1 + d / 45) * lerp(.55, 1, V.oh), 300, sr * .2), .7);
    const { r, d: dl, h: hs } = o, { a1, a2, a3 } = o.f, G = 1.62 * sr / 48000, nn = .07 + .10 * o.ld, dg = o.g.d * 2, right = o.itd.a + o.itd.v > 0, far = right ? L : R, near = right ? R : L, pf = right ? o.gl : o.gr, pg = right ? o.gr : o.gl, df = pf.d * 2.6, dn = pg.d * 2.6, di = (right ? 2 : -2) * o.itd.d;
    let l = o.l, y0 = o.y, { a, b } = o.f, g = o.g.a, hp = o.hp, gf = pf.a * 1.3, gn = pg.a * 1.3, it = abs(o.itd.a), { f0, m0, s0 } = o;
    for (let i = 0; i < M; i++) {
      const p = from + i & OM, j = i * 2; let x = r[p] + TINY; r[p] = 0; x += gas[N - 1 - j] * nn * (.25 + x); l += kOp * (dl[p - DP & OM] - l); x -= .45 * l; dl[p] = x;
      const z = (x - y0) * G, v = z - b, u = a1 * a + a2 * v, q = b + a2 * a + a3 * v; y0 = x; a = 2 * u - a; b = 2 * q - b; const y = q / (1 + .3 * (q < 0 ? -q : q)) * g; hs[hp] = y;
      const k = it | 0, w = it - k, f1 = gf * (hs[hp - k & 127] * (1 - w) + hs[hp - k - 1 & 127] * w), m1 = gn * y, s1 = y * .5; hp = hp + 1 & 127;             // the far ear hears it a moment later
      far[j] += (f0 + f1) * .5; far[j + 1] += f1; near[j] += (m0 + m1) * .5; near[j + 1] += m1; send[j] += (s0 + s1) * .5; send[j + 1] += s1; f0 = f1; m0 = m1; s0 = s1; g += dg; gf += df; gn += dn; it = max(0, it + di);
    }
    o.l = l; o.y = y0; o.f.a = a; o.f.b = b; o.hp = hp; o.f0 = f0; o.m0 = m0; o.s0 = s0;
    go(o.w, on ? mix.cars * .10 * ss(9, 1.8, d) * ss(3, 28, abs(o.vr) + T.v * .25) : 0); if (o.w.v + o.w.a > 2e-4) pair(tune(o.fw, 720, .6), pA, pB, L, R, o.w, 1.4 * l0, 1.4 * l1); // air and tyres of a car that passes close by
  };

  // ================================================================ places: people, walls, tunnel
  const fC = many(3, svf), gC = many(3, () => P(.12)), cw = many(3, i => slow(.10 + .05 * i)), cz = slow(1.1), CF = [560, 1150, 2500], CG = [1, .62, .22]; let cheer = 0;
  const crowd = () => { const c = T.crowd * (1 + .9 * cheer), r = clamp(T.rain, 0, 1); cheer *= exp(-H / 2.6); if (c < .004 && gC[0].v < 1e-4) { for (const g of gC) g.v = 0; return; } const m = mix.crowd * .085 * pow(c, 1.1) * (1 - .45 * r) * lerp(.55, 1, V.oh) * (1 + .15 * cz()); for (let i = 0; i < 3; i++) { const w = cw[i](); go(gC[i], m * CG[i] * (i > 1 ? 1 - .4 * r : 1) * max(.2, 1 + .35 * w)); pair(tune(fC[i], CF[i] * (1 + .07 * w), 1.5), pA, pB, L, R, gC[i], 2, 2); } };
  // walls close by: the sound comes back after the way there and back, and posts and gaps make it flutter. Tunnel: eight echoes that feed each other
  const WM = 8191, wl = buf(WM + 1), dW = P(.05), gWa = P(.014), LINES = [.0211, .0263, .0307, .0359, .0411, .0467, .0523, .0597].map(t => floor(t * sr / 2) | 1), rv = many(8, () => buf(2048)), ro = many(8, () => buf(M)), rs = buf(M), rl = new Float64Array(8), rg = new Float64Array(8), gRv = P(.06), kWl = pole(3800), kRv = 1 - exp(-TAU * 9600 / sr); let post = 0, wf = 0, wg = 0, rx = 0, ry = 0, tail = 0, tunG = -1;
  const room = () => {
    const tun = clamp(T.tunnel, 0, 1), w = clamp(T.wall, .5, 60), v = T.v; post += v / 5.2 * H; post -= floor(post);
    go(gWa, T.wall > 0 && T.wall < 45 ? mix.room * .95 / (1 + w / 2.6) * (post < .24 ? 1 - .55 * ss(4, 25, v) : 1) * (1 - .6 * tun) : 0); go(dW, min(2 * (w + .6) / 343 * sr, 6100)); /* what is farther away than 21 m is too faint to notice */ go(gRv, mix.room * (V.sp * .5 + tun)); if (abs(tun - tunG) > .01) { tunG = tun; const RT = lerp(.55, 1.25, tun); for (let j = 0; j < 8; j++) rg[j] = pow(10, -6 * LINES[j] / sr / RT); }
    for (let i = 0; i < N; i++) wl[pos + i & WM] = send[i];
    if (gWa.v + gWa.a > 1e-4) { let a = gWa.a, d = dW.a, x = wf, y = wg; for (let i = 0; i < N; i++) { const p = pos + i & WM, d1 = d | 0, f1 = d - d1, d2 = d * 1.31 + 90 | 0; x += kWl * (wl[p - d1 & WM] * (1 - f1) + wl[p - d1 - 1 & WM] * f1 + TINY - x); y += kWl * (wl[p - d2 & WM] + TINY - y); L[i] += (x + y * .35) * a; R[i] += (y + x * .35) * a; a += gWa.d; d += dW.d; } wf = x; wg = y; }
    if (gRv.v + gRv.a > .05) tail = 1.5; if (tail > 0) { // line by line, which works because every echo is longer than a block
      tail -= H; const from = pos >> 1; for (let j = 0; j < 8; j++) { const d = rv[j], o = ro[j], g = rg[j], q = from - LINES[j]; let s = rl[j]; for (let i = 0; i < M; i++) { s += kRv * (d[q + i & 2047] * g - s); o[i] = s; } rl[j] = s; }
      for (let i = 0; i < M; i++) rs[i] = (send[i * 2] + send[i * 2 + 1] + TINY) * .175;
      const [a, b, c, d, e, f, h, k] = ro; let g = gRv.a, x0 = rx, y0 = ry; for (let i = 0; i < M; i++) { const j = i * 2, x = (a[i] + c[i] - e[i] + h[i] - b[i] * .4) * g, y = (b[i] - d[i] + f[i] + k[i] - a[i] * .4) * g; tmp[i] = (a[i] + b[i] + c[i] + d[i] + e[i] + f[i] + h[i] + k[i]) * .25; L[j] += (x0 + x) * .5; L[j + 1] += x; R[j] += (y0 + y) * .5; R[j + 1] += y; x0 = x; y0 = y; g += gRv.d * 2; } rx = x0; ry = y0;
      for (let j = 0; j < 8; j++) { const d = rv[j], o = ro[j], x = j & 1 ? -1 : 1; for (let i = 0; i < M; i++) d[from + i & 2047] = o[i] - tmp[i] + x * rs[i]; }
    }
  };

  // ================================================================ things that happen once
  const crack = (t, g, pan, n, spread) => { for (let i = 0; i < n; i++) hit(t + spread * pow(abs(rnd()), 1.5), g * ran(.35, 1), ran(1300, 4300), ran(1000, 3000), ran(.003, .011), .0002, .85, ran(700, 2200), clamp(pan + .4 * rnd(), -1, 1)); };
  const crash = (J, pan, g, dull = 0) => { // J: change of speed in m/s. 1 a rub, 3 a knock, 8 the end of the race
    const s = clamp(J / 9, .04, 1.25), hi = 1 - .6 * dull;
    hit(0, g * .60 * pow(s, .8), 135, 46, .045 + .055 * s, .002, .2, 80, pan * .5); hit(0, g * .50 * pow(s, .7), 340, 175, .02 + .028 * s, .0008, .55, 260, pan); hit(.001, g * .27 * pow(s, .55) * hi, 1200, 760, .011 + .013 * s, .0004, .88, 1000, pan);
    if (J > 1.4) crack(.004, g * .26 * pow(s, .6) * hi, pan, 2 + 9 * s | 0, .05 + .16 * s); if (J > 3) { hit(.02, g * .16 * s * hi, 1250, 700, .10 + .12 * s, .01, .95, 900, pan); crack(.12, g * .09 * s * hi, pan, 5 + 12 * s | 0, .9); } };
  const parts = (part, lvl, pan, g) => {
    if (part === 2) { hit(0, g * .5, 110, 46, .08, .003, .25, 70, pan); hit(.004, g * .16, 640, 600, .07, .0006, .1, 60, pan); hit(.006, g * .10, 1130, 1090, .05, .0004, .1, 60, pan); hit(.03, g * .10, 2600, 1700, .16, .01, 1, 1800, pan); } // a wheel: a deep blow, ringing metal, air escaping
    else { crack(0, g * .30 * lvl, pan, 6 + 5 * lvl | 0, .10); hit(0, g * .22 * lvl, 420, 260, .02, .0006, .5, 260, pan); crack(.15, g * .07 * lvl, pan, 8, .8); hit(.03, g * .07 * lvl, 1700, 1100, .16, .02, .95, 1000, pan); } }; // carbon snaps, pieces skate away
  const beep = (f, len, g) => { let i = pos, ph = 0; const n = len * sr | 0, r = .004 * sr, q = min(.05, len * .5) * sr; for (let k = 0; k < n; k++) { let a = min(1, k / r, (n - k) / q); a = a * a * (3 - 2 * a); ph += f * SN / sr; uiB[i++ & FM] += g * a * (S[ph & SM] + .16 * S[ph * 2 & SM] + .05 * S[ph * 3 & SM]); } };
  const chime = (t, f, g) => { hit(t, g, f, f, .16, .002, 0, 10, 0, 1); hit(t, g * .35, f * 2.003, f * 2.003, .09, .001, 0, 10, 0, 1); hit(t, g * .12, f * 3.01, f * 3.01, .05, .001, 0, 10, 0, 1); }, tick = (t, g) => hit(t, g, 1650, 1500, .010, .0006, 0, 10, 0, 1);
  let flapT = 0; const flap = open => { if (pos - flapT < .3 * sr && pos > flapT) return; flapT = pos; const g = mix.fx * (open ? .16 : .13); hit(0, g, 430, 330, .013, .0006, .35, 200); hit(.002, g * .45, 2300, 2100, .005, .0002, .5, 900); hit(.045, g * .7, open ? 360 : 300, 270, .012, .0006, .35, 200); }; // the flap of the rear wing, opening or closing
  const event = x => { // { t, n, J, pan, g, soft, part, lvl, best }, see sound.js
    const g = awake ? (x.g ?? 1) * mix.fx : 0, pan = clamp(x.pan || 0, -1, 1), ui = mix.ui, t = x.t; idle = 0;
    if (t === 'light') { beep(587, .13, .11 * ui); gridOn = 1; gridN = x.n || 1; }
    else if (t === 'go') { if (gridOn) { beep(932, .34, .11 * ui); goT = 1.1; } gridOn = 0; cheer = 1; }
    else if (t === 'sector') tick(0, .05 * ui); else if (t === 'lap') { if (x.best) { chime(0, 784, .05 * ui); chime(.10, 1175, .055 * ui); } else { tick(0, .055 * ui); tick(.09, .055 * ui); } }
    else if (t === 'finish') { chime(0, 587, .05 * ui); chime(.11, 880, .05 * ui); chime(.22, 1175, .055 * ui); cheer = 1; }
    else if (g < .01) return;
    else if (t === 'touch' || t === 'wall') crash(x.J || 1, pan, g, x.soft || 0); else if (t === 'break') parts(x.part || 0, x.lvl || 1, pan, g); else if (t === 'out') { hit(.02, g * .30, 150, 60, .10, .002, .3, 80, 0); crack(.05, g * .12, 0, 7, .7); }
    else if (t === 'drs') flap(1);
  };

  /* b: the numbers of NAMES in order, then on, x, z, rpm, thr, vr for every voice of another car */
  const set = b => {
    const g0 = T.gear, d0 = T.drs; for (let i = 0; i < NAMES.length; i++) T[NAMES[i]] = b[i]; let j = NAMES.length; for (const o of others) { o.on = b[j]; o.x = b[j + 1]; o.z = b[j + 2]; o.rpm = b[j + 3]; o.thr = b[j + 4]; o.vr = b[j + 5]; j += 6; }
    if (awake && T.run > .5 && since < .4) { if (T.out < .5 && T.v > 3 && g0 > 0 && T.gear !== g0 && abs(T.gear - g0) < 3) change(T.gear - g0); if (T.bump > .06 && T.bump > bumpE * 1.6) thud(T.bump * (1 - .5 * bumpE / T.bump)); /* blows in quick succession get softer, or a ride over grass would be one long roar */ if (T.drs !== d0) flap(T.drs > d0); } bumpE = max(bumpE, T.bump); since = 0; stopped = false;
  };

  // ================================================================ the whole mix
  const world = P(.06), duckP = P(.07, 1), volP = P(.05, .8), gML = P(.04, 1), gMR = P(.04, 1), oL = buf(), oR = buf(), kRel = rate(.16); let vol = .8, duck = 1, idle = 0, gA = 1, need0 = 1, peak = 0, bad = 0;
  const wipe = () => {
    for (const a of [rA, rB, rI, rM, pipA, pipB, pipT, tyL, tyR, fxL, fxR, wl, ...rv]) a.fill(0); for (const o of others) { o.r.fill(0); o.d.fill(0); o.h.fill(0); o.g.v = o.live = o.l = o.y = o.fi = o.cyc = o.f0 = o.m0 = o.s0 = 0; o.f.a = o.f.b = o.fw.a = o.fw.b = o.fw.c = o.fw.d = 0; }
    for (const f of [fIn, fSt, fTu, fRef, fR1, fR2, fW0, fW1, fWh, fHi, fSp, ...fC]) f.a = f.b = f.c = f.d = 0; rl.fill(0); for (const q of wait) if (!q.on || !q.p[8]) q.on = 0;
    for (const k in E) E[k] = 0; tl = tr = tx = ty = wf = wg = rx = ry = tail = rubber = cutT = blipT = bl = crackN = popB = flo = bumpE = heat = thr0 = skip = limP = post = n0 = n1 = n2 = n3 = n4 = n5 = n6 = n7 = qa = qb = qc = qd = qe = qf = qg = qk = qm = qn = 0;
  };
  const uiBusy = () => { for (const q of wait) if (q.on && q.p[8]) return true; return false; };
  /* fills one block of 128 samples from o0 on. Returns false while there is nothing to hear */
  const block = (A, B, o0) => {
    since += H; const on = T.run > .5 && !stopped && !hidden && since < .45; if (on && !awake) { awake = true; snap = true; idle = 0; } // no news from the game for half a second: it is busy or gone, so fade out instead of holding one note
    if (!awake && (idle += H) > .7 && !uiBusy()) { for (let i = 0; i < N; i++) A[o0 + i] = B[o0 + i] = 0; pos = pos + N & 0x3fffffff; go(volP, vol); return false; }
    L.fill(0); R.fill(0); mid.fill(0); send.fill(0); due();
    if (awake) {
      look(); away = T.far > 8 ? 1 / (1 + pow((T.far - 8) / 30, 1.3)) : 1; if (gridOn) { gridRev += ((gridN < 2 ? 5200 : gridN < 3 ? 6800 : gridN < 4 ? 9300 : 10400) * (1 + .02 * wobble()) - gridRev) * kGrid; if (T.v > 3) gridOn = 0; } else if (goT > 0) { goT -= H; gridRev = lerp(8300, 10400, ss(.6, 1.1, goT)) * ss(0, .25, goT); } else gridRev = 0; // the whole grid revs up while the lamps come on
      const back = 1 - .25 * min(1, cue); noise(); engine(back); whine(back); const g = .5 * (gML.v + gMR.v); for (let i = 0; i < N; i++) send[i] += mid[i] * g; road(); wind(); wet(); ground(); pack = 1 / sqrt(max(1, packE / .8)); packE = 0; for (const o of others) car(o, lerp(1, back, .4)); crowd(); tyres(); room();
    }
    const pn = clamp(T.fpan, -1, 1) * .8; go(gML, away * min(1, 1 - pn)); go(gMR, away * min(1, 1 + pn)); snap = false;
    go(world, on ? V.lv * .8 : 0); go(duckP, duck); go(volP, vol); if (!on && world.v < 4e-4 && awake) { awake = false; idle = 0; wipe(); }
    // master: the loudest sample of a block is known one block before it is played, so the gain can glide down in time
    let pk = 0, sum = 0, g = world.a * duckP.a, ml = gML.a, mr = gMR.a; const dg = (world.v * duckP.v - g) / N; for (let i = 0; i < N; i++) { const p = pos + i & FM, u = uiB[p], m = mid[i], x = (L[i] + m * ml) * g + u, y = (R[i] + m * mr) * g + u; uiB[p] = 0; g += dg; ml += gML.d; mr += gMR.d; L[i] = x; R[i] = y; const q = x < 0 ? -x : x, r = y < 0 ? -y : y; sum += q + r; if (q > pk) pk = q; if (r > pk) pk = r; }
    if (!(sum < 1e6)) { wipe(); snap = true; L.fill(0); R.fill(0); pk = cyc = fi = load = film = xF = xR = xL = xS = wake = cheer = gridRev = 0; r1 = r2 = rev = 4000; spool = .3; ref2 = 1e-4; bad++; } // a broken number must never reach the ear
    const need = pk > .8 ? .8 / pk : 1, g1 = min(need0, need, gA + (1 - gA) * kRel), da = (g1 - gA) / N; let ga = gA, vo = volP.a; for (let i = 0; i < N; i++) { A[o0 + i] = oL[i] * ga * vo; B[o0 + i] = oR[i] * ga * vo; oL[i] = L[i]; oR[i] = R[i]; ga += da; vo += volP.d; } gA = g1; need0 = need; peak = pk;
    pos = pos + N & 0x3fffffff; return true;
  };
  return {
    set, event, mix, N,
    say: m => { if (m.vol !== undefined) vol = clamp(+m.vol || 0, 0, 1); if (m.duck !== undefined) duck = clamp(+m.duck || 0, 0, 1); if (m.stop) { stopped = true; gridOn = goT = gridRev = 0; } if (m.hide !== undefined) hidden = !!m.hide; if (m.ev) event(m.ev); },
    render: (A, B) => { let on = false; for (let o = 0; o + N <= A.length; o += N) on = block(A, B, o) || on; return on; },
    info: () => ({ rev, load, spool, gain: gA, awake, bad, cue, peak, ref: sqrt(max(0, ref2)) }),
  };
}
