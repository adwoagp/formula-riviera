// The driver's arms: racing gloves closed round the grips, knit cuffs, sleeves with folds. Built for the straight-ahead position in the axes of the steering wheel, then put into the car.
// Bones (weights go into S): 0 / 4 grip (turns with the wheel), 1 / 5 palm, 2 / 6 forearm, 3 / 7 upper arm; right hand first. gfx/arms.js moves them.
import { K, Mesh, TAU, PI, fn, clamp, lerp, ss, join, norm, dot, sub, add, mul, mad, cross, spline, even, dist, len, tube, noise, fbm, turn, sweep, round2, plate, box, circle, loft } from './kit.mjs'; import * as S from './sdf.mjs'; import { STEER, TILT } from './dims.mjs'; import { cloth, MAT as M } from './mats.mjs'; import { gripSdf } from './wheel.mjs'; import { light } from './cockpit.mjs';
/* from the wheel's axes to the car's and back */
export const toCar = p => add(turn(p, [1, 0, 0], -TILT), STEER), toWheel = p => turn(sub(p, STEER), [1, 0, 0], TILT);
/* joints of the right arm. wrist, elbow and shoulder also go into the nodes of the model */
export const JOINT = { wrist: [.1570, -.0400, .0820], grip: [.1345, 0, -.0015] }; export const ELBOW = [.170, .548, -.212], SHOULDER = [.187, .606, .078]; // elbow and shoulder in the car's axes
const Wr = JOINT.wrist, El = toWheel(ELBOW), Sh = toWheel(SHOULDER), T = norm(sub(El, Wr)), Nb = norm(sub([1, .10, .06], mul(T, dot([1, .10, .06], T)))), Sd = cross(T, Nb); // along the forearm, back of the hand, across
// Flex the thumb across the near face of the handle. Its pad rests just
// outside the upper button bank. Offset the four knuckles around the far face.
const TH = [[.148,-.022,.068,.020], [.138,.002,.052,.0185],
  [.123,.023,.038,.0152], [.109,.027,.023,.0124]];
const FN = [
  { m: [.162,.037,.014], p: [.157,.043,-.025], d: [.134,.044,-.040], t: [.113,.043,-.045], r: [.0134,.0117,.0102,.0094] },
  { m: [.166,.014,.016], p: [.160,.018,-.030], d: [.135,.021,-.044], t: [.1115,.021,-.0485], r: [.0136,.0116,.0104,.0096] },
  { m: [.165,-.008,.018], p: [.158,-.006,-.027], d: [.133,-.004,-.0365], t: [.1115,-.004,-.037], r: [.0128,.0110,.0101,.0093] },
  { m: [.161,-.029,.020], p: [.154,-.029,-.021], d: [.1335,-.026,-.032], t: [.115,-.025,-.0345], r: [.0117,.0100,.0092,.0085] }
];
/* limbs with their numbers: [a, b, ra, rb, group, segment, back direction] */
const SEG = []; FN.forEach((f, i) => { const j = [f.m, f.p, f.d, f.t], bk = norm(sub([.1690, 0, 0].map((v, k) => k === 1 ? 0 : [f.m, f.p][1][k] * 0 + v), [.134, 0, -.002])); for (let k = 0; k < 3; k++) SEG.push([j[k], j[k + 1], f.r[k], f.r[k + 1], i, k]); }); for (let k = 0; k < 3; k++) SEG.push([TH[k].slice(0, 3), TH[k + 1].slice(0, 3), TH[k][3], TH[k + 1][3], 4, k]);
const grip0 = [.134, 0, -.002], rho = p => Math.hypot(p[0] - grip0[0], p[2] - grip0[2]); // the bar in the hand: "back" of a finger points away from it
const BONES = [...SEG, ...FN.map((f, i) => [mad(Wr, Sd, [-.013, -.005, .005, .013][i] * -1), f.m, .0185, [.0142, .0146, .0142, .0128][i], i, 9])], palmSide = p => { let b = 1e9, a0 = 0, r0 = 0, W = 0; for (const [a, c, ra, rb] of BONES) { const v = sub(c, a), t = clamp(dot(sub(p, a), v) / dot(v, v)), q = mad(a, v, t), r = lerp(ra, rb, t), d = dist(p, q) - r, w = Math.exp(-Math.max(0, d) / .0022); W += w; a0 += w * rho(q); r0 += w * r; if (d < b) b = d; } return (a0 / W - rho(p)) - .30 * r0 / W; };
const segAt = (x, y, z) => { let b = 1e9, o = null; for (const s of SEG) { const [a, c, ra, rb] = s, v = sub(c, a), l2 = dot(v, v), t = clamp(((x - a[0]) * v[0] + (y - a[1]) * v[1] + (z - a[2]) * v[2]) / l2), d = Math.hypot(x - a[0] - v[0] * t, y - a[1] - v[1] * t, z - a[2] - v[2] * t) - lerp(ra, rb, t); if (d < b) { b = d; o = [s, t, d]; } } return o; };
/* where p lies on a finger: angle round it from its back, metres along the finger */
const local = (p, s, t) => { const [a, c, ra, rb, g, k] = s, v = norm(sub(c, a)), q = mad(a, sub(c, a), t); let bk = g === 4 ? [-.25, .1, 1] : sub(q, [grip0[0], q[1], grip0[2]]); bk = norm(mad(bk, v, -dot(bk, v))); const sd = cross(v, bk), r = sub(p, q); return { w: Math.atan2(dot(r, sd), dot(r, bk)), s: t * dist(a, c), r: lerp(ra, rb, t), len: dist(a, c), bk, v }; };
const palmN = Nb, back = p => dot(sub(p, Wr), Nb);
/* cuff section: oval, wider across the hand */
const cuffR = s => [lerp(.0322, .0368, ss(0, .05, s)) - .0026 * Math.exp(-(((s - .008) / .010) ** 2)), lerp(.0255, .0305, ss(0, .05, s)) - .0022 * Math.exp(-(((s - .008) / .010) ** 2))];
const HEM = .040, KNIT = .082, SLV = .064; // where glove, knit cuff and sleeve end or begin, along the forearm
const oval = (p, w, h) => { const q = Math.hypot(p[0] / w, p[1] / h), g = Math.hypot(p[0] / w / w, p[1] / h / h); return g < 1e-6 ? -h : q * (q - 1) / g; };
const wristF = (x, y, z) => { const r = sub([x, y, z], Wr), s = dot(r, T), [w, h] = cuffR(s), d = oval([dot(r, Sd), dot(r, Nb)], w, h); return S.smax(d, Math.max(-.012 - s, s - HEM), .0025); };
const folds = (s, w, a, f, k = 1) => a * Math.sin(s * f + k * w) * .5 + a * .5 * Math.sin(s * f * 1.7 + 1.3 - k * 1.6 * w);
const gloveF = (() => { const palm = S.union(.016, ...FN.map((f, i) => S.limb(mad(Wr, Sd, [-.013, -.005, .005, .013][i] * -1), f.m, .0185, [.0142, .0146, .0142, .0128][i]))), flesh = S.egg([.154, -.006, .046], [.021, .038, .041]), thumb = S.chain(TH, .011), web = S.limb([.159, .028, .023], [.135, .022, .032], .014, .013), F = FN.map(f => S.union(.0035, S.limb(f.m, f.p, f.r[0], f.r[1]), S.limb(f.p, f.d, f.r[1], f.r[2]), S.limb(f.d, f.t, f.r[2], f.r[3])));
  return (x, y, z) => { let d = F[0](x, y, z); for (let i = 1; i < 4; i++) d = S.smin(d, F[i](x, y, z), .0022); let q = S.smin(palm(x, y, z), flesh(x, y, z), .012); q = S.smin(q, S.smin(thumb(x, y, z), web(x, y, z), .012), .012); d = S.smin(d, q, .009); const g = gripSdf(x, y, z), wr = wristF(x, y, z); d = S.smin(d, wr, .010); d = S.smax(d, -(g - .0002), .003); return d; }; })();
const detail = p => { const [s, t, d0] = segAt(...p), l = local(p, s, t), [, , , , g, k] = s, near = ss(.006, .0, d0); let h = 0; // creases across the joints, folds on the back of the hand and at the wrist
  const jt = [l.s, l.len - l.s], j = Math.min(k > 0 || g === 4 ? jt[0] : 1, k < 2 ? jt[1] : 1), sg = jt[0] < jt[1] ? 1 : -1, bk = Math.cos(l.w), n1 = noise(p[0] * 190, p[1] * 190, p[2] * 190); h += near * .00052 * Math.exp(-((j / .0062) ** 2)) * Math.sin(j * sg * 1850 + n1 * .9) * ss(-.35, .5, bk); h += near * .00075 * Math.exp(-((j / .0052) ** 2)) * Math.cos(j * 1100) * ss(.2, -.5, bk);
  const r = sub(p, Wr), a = dot(r, T), w = Math.atan2(dot(r, Sd), dot(r, Nb)); h += (1 - near) * .00065 * fbm(p[0] * 85, p[1] * 60 + p[2] * 45, p[2] * 85, 3); h += .0009 * Math.exp(-(((a + .020) / .012) ** 2)) * Math.sin(a * 900 + Math.sin(w * 2) * 1.8 + n1) * ss(.0, .006, d0 + .004); h += .00030 * fbm(p[0] * 260, p[1] * 260, p[2] * 260, 2); return .72 * h; };
// Signed distances in the relaxed glove. Keep fabric markings attached to
// the mesh when the wrist rotates independently of the fingertips.
const panel = (p, a, side) => {
  const [x,y,z] = p;
  const thumb = .013 - Math.hypot(x - .14 + .76*y, .50*(z - .054 + .77*y));
  const knuckle = .012 - Math.abs(x - .159 + .08*y);
  const inset = Math.min(thumb, x - .113, z - .028);
  const back = Math.min(knuckle, z - .005);
  const pad = Math.min(.023 - Math.abs(side), a + .063);
  return Math.min(Math.max(inset,back,pad), .004 - a);
};
/* seams: distance to the nearest one and how far along it (for the stitches) */
const seam = p => { const [s, t, d] = segAt(...p), l = local(p, s, t), [, , , , g, k] = s; let e = (Math.abs(l.w) - 1.72) * l.r, al = l.s + k * .05; const r = sub(p, Wr), a = dot(r, T); if (d > .0035) { const m = dot(sub(p, [.150, .008, .046]), norm([-.55, .62, -.30])); if (Math.abs(m) < Math.abs(e) + .002) { e = m; al = dot(r, Sd); } } if (a > -.010) { e = Math.min(Math.abs(a - .0045), Math.abs(a - HEM + .0050), Math.abs(a - HEM + .0125)); al = Math.atan2(dot(r, Sd), dot(r, Nb)) * .03; } return [e, al]; };
export const glove = (q = .00125) => { const f = (x, y, z) => { const d = gloveF(x, y, z); if (d > .004 || d < -.004) return d; const p = [x, y, z], [e] = seam(p); const g = gripSdf(x, y, z); return S.smax(d - detail(p) - .00042 * Math.exp(-((e / .0009) ** 2)) * ss(.001, .003, g), -(g - .0002), .002); };
  let m = S.mesh(f, [.095, -.085, -.062], [.200, .078, .150], q, { L: 1.7, it: 4, eps: .0006 });
  m.paint((p, n) => {
    const r = sub(p, Wr), a = dot(r,T), side = dot(r,Nb);
    const [e,al] = seam(p), enc = v => clamp(.5 + v/.04);
    const inner = ss(.000,.006,palmSide(p)) * ss(-.015,-.038,a);
    const edge = Math.min(panel(p,a,side), .008 - inner*.018);
    const join = Math.abs(edge) < Math.abs(e) ? edge : e;
    return { ...cloth(2,4,K.glove), u:[side,a],
      d:[enc(edge),enc(join),clamp(al+.5),inner] };
  });
  m = light(m, .00009, { wn: .0016, wd: .012, wc: .004 });
  return arm('glove', 'cloth', m, p => { const [s, t, d] = segAt(...p), k = s[5], g = s[4], r = sub(p, Wr), a = dot(r, T); let grip = d < .012 ? (g === 4 ? (k === 0 ? ss(.35, 1, t) * .5 : k === 1 ? .5 + .5 * ss(0, .5, t) : 1) : k === 0 ? ss(.10, .75, t) : 1) : 0; grip *= ss(.012, .003, d);
    // Lock the webbing and finger roots with the grip. Blend into the
    // palm over the metacarpals rather than stretching each knuckle.
    grip = Math.max(grip, ss(.066,.027,p[2]) * ss(.001,.019,-a)); const fa = ss(-.012, .034, a); return [grip * (1 - fa), (1 - grip) * (1 - fa), fa, 0]; }); };
/* puts a mesh with its weights into the car: right as it is, left mirrored */
const arm = (name, mat, m, w) => { const S8 = side => { const a = []; for (let i = 0; i < m.n; i++) { const q = w(m.at(i)), s = q.reduce((x, y) => x + y, 0) || 1; a.push(side, side + 1, side + 2, side + 3, ...q.map(x => x / s)); } return a; }; const sk = [S8(0), S8(4)], place = q => q.map(toCar, n => turn(n, [1, 0, 0], -TILT)); const R = place(m.clone()), L = place(m.clone().mirror()); return [{ name, mat, node: 'arms', mesh: join(R, L), S: Float32Array.from([...sk[0], ...sk[1]]) }]; };
/* ---- sleeve ---- */
const L1 = dist(Wr, El), L2 = dist(El, Sh), T2 = norm(sub(Sh, El));
export const sleeve = () => { const nb2 = norm(mad(Nb, T2, -dot(Nb, T2))), f0 = (x, y, z) => { const p = [x, y, z], r = sub(p, Wr), s = dot(r, T), w = lerp(.0375, .0480, ss(.06, .20, s)), h = lerp(.0325, .0435, ss(.06, .20, s)), a = S.smax(oval([dot(r, Sd), dot(r, Nb)], w, h), Math.max(SLV - s, s - L1 - .01), .004), q = sub(p, El), u = dot(q, T2), b = S.smax(oval([dot(q, cross(T2, nb2)), dot(q, nb2)], lerp(.047, .056, ss(0, .25, u)), lerp(.044, .054, ss(0, .25, u))), Math.max(-u - .01, u - L2 - .02), .01); return S.smin(S.smin(a, b, .02), Math.hypot(...q) - .041, .02); };
  const f = (x, y, z) => { const d = f0(x, y, z); if (d > .012 || d < -.012) return d; const p = [x, y, z], r = sub(p, Wr), s = dot(r, T), w = Math.atan2(dot(r, Sd), dot(r, Nb)), n = fbm(x * 14, y * 14, z * 14, 2), el = Math.exp(-(((s - L1) / .06) ** 2)), cf = Math.exp(-(((s - SLV - .012) / .030) ** 2)) * ss(SLV - .001, SLV + .010, s), rd = t => { const q = Math.abs(((t / TAU) % 1 + 1) % 1 * 2 - 1); return 1 - Math.pow(1 - q, 1.6) * 2 + .2; };
    // folds gather behind the cuff and in the bend of the elbow, long slack ones lie between
    let h = .0026 * cf * rd(s * 260 + Math.sin(w + .6) * 2.1 + n * 4.5) + .0036 * el * rd(s * 150 + Math.cos(w) * 2.6 + n * 4) + .0027 * (1 - cf * .6) * (1 - el) * rd(s * 118 + Math.sin(w - .8) * 1.9 + w * .55 + n * 6.5) * (.55 + .45 * Math.cos(w * 1 + s * 9)); h += .0010 * fbm(x * 55, y * 55, z * 55, 3); return d - h; };
  let m = S.mesh(f, [.085, -.40, .06], [.28, .02, .84], .0036, { L: 1.8, it: 4, eps: .0016 }); m.paint(p => { const r = sub(p, Wr), s = dot(r, T), w = Math.atan2(dot(r, Sd), dot(r, Nb)), k = false, enc = x => clamp(.5 + x / .04); return k ? { ...cloth(2, 2, K.knit), u: [w * .038, s], d: [.5, .9, 0, 0] } : { ...cloth(0, 1), u: [w * .05, s], d: [enc(Math.min(.0085 - Math.abs(w - .35) * .048, .3)), enc(s < SLV + .016 ? s - SLV - .009 : (Math.abs(w) - 2.2) * .048), s < SLV + .016 ? clamp(w * .04 + .5) : clamp(s + .1), 0] }; });
  m = light(m, .00022, { wn: .0022, wd: .010, wc: .004 });
  { const rows = []; for (let i = 0; i <= 26; i++) { const a = lerp(.014, KNIT, i / 26), k = .0006 * Math.sin(i * 1.9) + .0010 * ss(.060, KNIT, a), e = i === 26 ? -.004 : 0; rows.push(Array.from({ length: 56 }, (_, j) => { const w = j / 56 * TAU, q = add(mul(Sd, Math.sin(w) * (.0318 + k + e)), mul(Nb, Math.cos(w) * (.0262 + k + e))); return add(mad(Wr, T, a), q); })); } let c = loft(rows, { a: false, b: false, deg: 60 }); if (dot(c.nat(5), sub(c.at(5), mad(Wr, T, .014))) < 0) { c.flip(); c.N = null; c.smooth(60); } c.paint(p => { const r = sub(p, Wr); return { ...cloth(2, 2, K.knit), u: [Math.atan2(dot(r, Sd), dot(r, Nb)) * .031, dot(r, T)], d: [.5, .1, 0, 0] }; }); m = join(m, c); }
  return arm('sleeve', 'cloth', m, p => { const r = sub(p, Wr), s = dot(r, T), q = sub(p, El), u = dot(q, T2), b = ss(-.05, .05, u) * ss(L1 - .08, L1 + .0, s), h = ss(.034, .010, s); return [0, h * (1 - b), (1 - h) * (1 - b), b]; }); };
