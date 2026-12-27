// Photographs of people. Each figure is a small solid body (head, arms, clothes) worked out on the graphics card while loading and pictured from six sides.
// The pictures hold no colours, only what is skin, hair or hat, top, trousers and light or dark extras, so that every visitor can wear something else.
import * as THREE from 'three/webgpu';
import { wgslFn, wgsl, uv, vec4, mrt } from 'three/tsl';
import { later } from './bake.js';

/* figures in the picture: who[] names the rows, SIDE the angles between where the person looks and where the eye is */
export const WHO = { man: 0, cap: 1, woman: 2, hood: 3, hat: 4, big: 5, teen: 6, jacket: 7, pony: 8, camera: 9, phone: 10, film: 11, cheer: 12, fist: 13, clap: 14, cup: 15, flag: 16, poncho: 17, poncho2: 18, umbrella: 19, marshal: 20, crew: 21, lady: 22, elder: 23 };
export const SIDE = [0, 24, 48, 74, 110, 160], SIDES = 6, FIGS = 24, COLS = 24, ROWS = 6, TW = 1.30, TH = 2.20; // metres shown by one tile
const PW = 88, PH = 150;

const LIB = wgsl(`
var<private> A: array<vec4f, 7>;
var<private> HY: f32;
var<private> FS: vec4f;
fn el(p: vec3f, c: vec3f, r: vec3f) -> f32 { let q = p - c; let a = length(q / r); let b = length(q / (r * r)); return a * (a - 1.) / max(b, 1e-3); }
fn cp(p: vec3f, a: vec3f, b: vec3f, ra: f32, rb: f32) -> vec2f { let d = b - a; let t = clamp(dot(p - a, d) / dot(d, d), 0., 1.); return vec2f(length(p - a - d * t) - mix(ra, rb, t), t); }
fn sm(a: f32, b: f32, k: f32) -> f32 { let h = max(k - abs(a - b), 0.) / k; return min(a, b) - h * h * k * .25; }
fn bx(p: vec3f, c: vec3f, b: vec3f, r: f32) -> f32 { let q = abs(p - c) - b + r; return length(max(q, vec3f(0.))) + min(max(q.x, max(q.y, q.z)), 0.) - r; }
fn hh(p: vec2f) -> f32 { var q = fract(vec3f(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
fn vv(p: vec2f) -> f32 { let i = floor(p); let f = fract(p); let u = f * f * (3. - 2. * f); return mix(mix(hh(i), hh(i + vec2f(1., 0.)), u.x), mix(hh(i + vec2f(0., 1.)), hh(i + vec2f(1., 1.)), u.x), u.y); }
// numbers of a figure. 0: width, bust, sleeve length 0..1, trouser length 0..1 | 1: head gear, hair, extra thing, stance | 2..5: elbow and hand, left then right | 6: head down, lean, chest print, belly
fn pose(k: i32) {
  let hang = vec3f(.275, 1.15, -.03); let hand = vec3f(.265, .90, .07);
  A[0] = vec4f(1., 0., .48, 1.); A[1] = vec4f(0., 0., 0., 0.); A[2] = vec4f(-hang.x, hang.y, hang.z, 0.); A[3] = vec4f(-hand.x, hand.y, hand.z, 0.); A[4] = vec4f(hang, 0.); A[5] = vec4f(hand, 0.); A[6] = vec4f(0., 0., 0., 0.);
  let lapL = vec4f(-.11, .98, .20, 0.); let lapR = vec4f(.12, .97, .19, 0.); let eL = vec4f(-.285, 1.15, .03, 0.); let eR = vec4f(.285, 1.15, .03, 0.);
  switch (k) {
    case 0: { A[3] = lapL; A[5] = lapR; A[2] = eL; A[4] = eR; A[6].z = 1.; }
    case 1: { A[1].x = 1.; A[3] = vec4f(.10, 1.17, .185, 0.); A[2] = vec4f(-.275, 1.13, .06, 0.); A[5] = vec4f(-.09, 1.20, .20, 0.); A[4] = vec4f(.275, 1.14, .06, 0.); }
    case 2: { A[0] = vec4f(.88, 1., .40, .52); A[1].y = 2.; A[3] = lapL; A[5] = lapR; A[2] = eL; A[4] = eR; }
    case 3: { A[0] = vec4f(1.06, 0., 1., 1.); A[1].x = 1.6; A[3] = vec4f(-.10, 1.04, .22, 0.); A[5] = vec4f(.10, 1.03, .22, 0.); A[2] = eL; A[4] = eR; }
    case 4: { A[0] = vec4f(.90, .9, .12, .45); A[1] = vec4f(2., 2., 0., 0.); A[5] = vec4f(.09, 1.02, .21, 0.); A[4] = eR; }
    case 5: { A[0] = vec4f(1.17, 0., .52, .55); A[1].x = 1.; A[3] = vec4f(.10, 1.17, .245, 0.); A[2] = vec4f(-.32, 1.13, .10, 0.); A[5] = vec4f(-.09, 1.20, .255, 0.); A[4] = vec4f(.32, 1.14, .10, 0.); A[6] = vec4f(0., 0., 1., 1.); }
    case 6: { A[0] = vec4f(.80, 0., .45, .5); A[1].x = 1.; A[3] = lapL; A[5] = vec4f(.20, 1.25, .30, 0.); A[2] = eL; A[4] = vec4f(.28, 1.16, .08, 0.); A[6].z = 1.; }
    case 7: { A[0] = vec4f(1.08, 0., 1., 1.); A[1].z = 1.; A[3] = vec4f(-.20, 1.00, .13, 0.); A[5] = vec4f(.20, 1.00, .13, 0.); A[2] = vec4f(-.32, 1.17, -.06, 0.); A[4] = vec4f(.32, 1.17, -.06, 0.); }
    case 8: { A[0] = vec4f(.87, .9, .42, .6); A[1] = vec4f(1., 3., 1., 0.); A[3] = vec4f(.09, 1.13, .18, 0.); A[2] = vec4f(-.25, 1.12, .05, 0.); A[5] = vec4f(.10, 1.40, .20, 0.); A[4] = vec4f(.24, 1.14, .15, 0.); }
    case 9: { A[1].x = 1.6; A[1].z = 2.; A[3] = vec4f(-.075, 1.615, .21, 0.); A[2] = vec4f(-.23, 1.33, .20, 0.); A[5] = vec4f(.075, 1.615, .20, 0.); A[4] = vec4f(.23, 1.33, .19, 0.); }
    case 10: { A[0] = vec4f(.92, .5, .45, 1.); A[1].y = 2.; A[1].z = 3.; A[3] = lapL; A[2] = eL; A[5] = vec4f(.10, 1.72, .34, 0.); A[4] = vec4f(.25, 1.36, .22, 0.); }
    case 11: { A[1].z = 4.; A[3] = vec4f(-.07, 1.60, .36, 0.); A[2] = vec4f(-.25, 1.32, .18, 0.); A[5] = vec4f(.07, 1.60, .36, 0.); A[4] = vec4f(.25, 1.32, .18, 0.); }
    case 12: { A[0].z = .52; A[3] = vec4f(-.40, 1.98, .06, 0.); A[2] = vec4f(-.345, 1.66, .02, 0.); A[5] = vec4f(.36, 2.02, .05, 0.); A[4] = vec4f(.335, 1.68, .03, 0.); A[6] = vec4f(-.12, 0., 1., 0.); }
    case 13: { A[1].x = 1.; A[3] = vec4f(-.24, .93, .13, 0.); A[5] = vec4f(.29, 1.99, .10, 0.); A[4] = vec4f(.33, 1.66, .02, 0.); A[6] = vec4f(-.08, 0., 1., 0.); }
    case 14: { A[0] = vec4f(.95, .4, 1., 1.); A[1].y = 1.; A[3] = vec4f(-.035, 1.34, .31, 0.); A[2] = vec4f(-.27, 1.20, .13, 0.); A[5] = vec4f(.035, 1.35, .30, 0.); A[4] = vec4f(.27, 1.20, .13, 0.); }
    case 15: { A[1].x = 1.; A[1].z = 5.; A[3] = lapL; A[2] = eL; A[5] = vec4f(.17, 1.30, .31, 0.); A[4] = vec4f(.285, 1.14, .10, 0.); }
    case 16: { A[1].x = 1.; A[3] = vec4f(-.06, 1.52, .26, 0.); A[2] = vec4f(-.27, 1.28, .12, 0.); A[5] = vec4f(.10, 1.86, .18, 0.); A[4] = vec4f(.30, 1.58, .10, 0.); A[6].z = 1.; }
    case 17: { A[1].x = 4.; A[3] = lapL; A[5] = lapR; A[2] = eL; A[4] = eR; }
    case 18: { A[0].x = .92; A[1].x = 4.; A[3] = vec4f(-.09, 1.30, .22, 0.); A[2] = vec4f(-.26, 1.14, .08, 0.); A[5] = lapR; A[4] = eR; }
    case 19: { A[0].z = 1.; A[1].z = 6.; A[3] = lapL; A[2] = eL; A[5] = vec4f(.10, 1.32, .22, 0.); A[4] = vec4f(.26, 1.15, .08, 0.); }
    case 20: { A[0] = vec4f(1.08, 0., 1., 1.); A[1].x = 1.; A[3] = vec4f(-.20, 1.02, .10, 0.); A[2] = vec4f(-.33, 1.18, -.05, 0.); A[5] = vec4f(.20, 1.02, .10, 0.); A[4] = vec4f(.33, 1.18, -.05, 0.); A[6].z = 2.; }
    case 21: { A[0] = vec4f(1.02, 0., .48, 1.); A[1] = vec4f(5., 0., 0., 0.); A[3] = vec4f(-.16, 1.22, .34, 0.); A[2] = eL; A[5] = vec4f(.16, 1.22, .34, 0.); A[4] = eR; A[6].z = 2.; }
    case 22: { A[0] = vec4f(.86, 1., .05, .20); A[1] = vec4f(0., 3., 1., 0.); A[3] = vec4f(.08, 1.12, .18, 0.); A[2] = vec4f(-.25, 1.12, .04, 0.); A[5] = vec4f(-.07, 1.15, .19, 0.); A[4] = vec4f(.25, 1.13, .04, 0.); }
    default: { A[0] = vec4f(1.03, 0., .5, 1.); A[1] = vec4f(3., 0., 1., 0.); A[3] = lapL; A[5] = lapR; A[2] = eL; A[4] = eR; A[6].w = .5; }
  }
}
// distance to the figure; y = part: 0 skin, 1 hair or hat, 2 top, 3 trousers, 4 extras, z = how dark (0 black .. 1)
fn fig(p0: vec3f) -> vec3f {
  let w = A[0].x; let bust = A[0].y; let gear = A[1].x; let hair = A[1].y; let extra = A[1].z; let belly = A[6].w;
  var p = p0; var best = vec3f(9., 0., 1.);
  // legs, the same left and right
  let q = vec3f(abs(p.x), p.y, p.z); let kn = vec3f(.105, .50, .03); let an = vec3f(.125, .08, -.01); let th = cp(q, vec3f(.090 * w, .93, 0.), kn, .092 * w, .066); let sh = cp(q, kn, an, .060, .043); let leg = sm(th.x, sh.x, .03); let along = select(.5 + .5 * sh.y, .5 * th.y, th.x < sh.x);
  let cloth = along < A[0].w; let ld = leg - select(0., .012, cloth); if (ld < best.x) { best = vec3f(ld, select(0., 3., cloth), 1.); }
  let shoe = el(q, vec3f(.128, .045, .055), vec3f(.05, .046, .135)); if (shoe < best.x) { best = vec3f(shoe, 4., .30); }
  // body
  let pel = el(p, vec3f(0., .965, 0.), vec3f(mix(.160, .172, bust) * w, .145, .112 * w)); var tor = sm(el(p, vec3f(0., 1.10, .012 + .035 * belly), vec3f(.148 * w * (1. - .10 * bust), .18, .108 * w + .05 * belly)), el(p, vec3f(0., 1.285, 0.), vec3f(.172 * w, .20, .112 * w)), .09); tor = sm(tor, cp(q, vec3f(0., 1.44, -.012), vec3f(.158 * w, 1.418, -.012), .066, .058).x, .075);
  if (bust > .3) { tor = sm(tor, el(q, vec3f(.072, 1.285, .088), vec3f(.066, .066, .058)), .035); }
  let fold = (vv(vec2f(p.x * 17. + p.z * 9., p.y * 11.)) - .5) * .014; let body = sm(pel, tor, .06) - .006 + fold; let hem = .945 + .02 * sin(p.x * 14.);
  if (body < best.x) { let print = A[6].z > .5 && A[6].z < 1.5 && abs(p.x) < .085 && p.y > 1.235 && p.y < 1.37 && p.z > .05 && vv(vec2f(p.x * 60., p.y * 42.)) > .42; let tape = A[6].z > 1.5 && abs(p.y - 1.16) < .032; best = vec3f(body, select(select(3., 2., p.y > hem), 4., print || tape), 1.); }
  // arms
  for (var s = 0; s < 2; s++) { let sg = f32(s) * 2. - 1.; let e = A[2 + s * 2].xyz * vec3f(mix(1., w, .8), 1., 1.); let h = A[3 + s * 2].xyz; let so = vec3f(sg * (.182 * w + .012), 1.412, -.012); let u = cp(p, so, e, .054 * mix(1., w, .6), .043); let f = cp(p, e, h, .042, .029); let arm = sm(u.x, f.x, .025); let t = select(.5 + .5 * f.y, .5 * u.y, u.x < f.x); let sl = t < A[0].z; let d = max(sm(arm, tor, .05), arm - .035) - select(0., .010, sl) + fold * select(0., 1., sl); let dd = select(arm - select(0., .010, sl), d, t < .3); if (dd < best.x) { let band = A[6].z > 1.5 && abs(t - .30) < .045; best = vec3f(dd, select(select(0., 2., sl), 4., band), 1.); } let hd = el(p, h + normalize(h - e) * .055, vec3f(.040, .046, .036)); if (hd < best.x) { best = vec3f(hd, 0., 1.); } }
  // head, turned a little towards the eye
  let nk = cp(p, vec3f(0., 1.43, -.005), vec3f(0., 1.57, .012), .058 * mix(1., w, .5), .050).x; if (nk < best.x) { best = vec3f(nk, 0., .92); }
  let c = cos(HY); let s = sin(HY); let nod = A[6].x; var h = p - vec3f(0., 1.60, .01); h = vec3f(c * h.x - s * h.z, h.y, s * h.x + c * h.z); h = vec3f(h.x, cos(nod) * h.y - sin(nod) * h.z, sin(nod) * h.y + cos(nod) * h.z);
  var face = sm(el(h, vec3f(0., .055, .012), vec3f(.074, .100, .092)), el(h, vec3f(0., -.012, .030), vec3f(.053, .062, .060)), .05); face = sm(face, el(h, vec3f(0., .025, .108), vec3f(.013, .026, .018)), .02); let ear = el(vec3f(abs(h.x), h.y, h.z), vec3f(.075, .03, .0), vec3f(.012, .030, .020)); face = min(face, ear);
  if (face < best.x) { let eye = length((vec2f(abs(h.x), h.y) - vec2f(.030, .048)) / vec2f(.017, .010)); let brow = smoothstep(1.6, .9, eye) * step(.05, h.z); let mouth = smoothstep(1.4, .8, length(vec2f(h.x, h.y + .028) / vec2f(.024, .006))) * step(.05, h.z); best = vec3f(face, 0., 1. - .62 * brow - .42 * mouth); }
  if (hair > -1. && gear < 3.5) { var hd = 9.; let line = h.z - .036 - max(0., h.y - .07) * .85; if (gear < 2.9) { hd = max(el(h, vec3f(0., .066, -.004), vec3f(.084, .104, .100)), line); } else { hd = max(max(el(h, vec3f(0., .066, -.004), vec3f(.081, .101, .097)), line + .03), h.y - .055); }
    if (hair > 1.5 && hair < 2.5) { let l = max(el(h, vec3f(0., -.05, -.035), vec3f(.098, .185, .078)), h.z - .040); hd = sm(hd, l, .04); } if (hair > 2.5) { hd = sm(hd, cp(h, vec3f(0., .07, -.11), vec3f(0., -.12, -.13), .032, .018).x, .03); } if (hair > .5 && hair < 1.5) { hd = sm(hd, max(el(h, vec3f(0., .0, -.02), vec3f(.092, .11, .088)), h.z - .03), .03); }
    hd += (vv(vec2f(h.x * 70., h.y * 26. + h.z * 60.)) - .5) * .008; if (hd < best.x) { best = vec3f(hd, select(1., 4., gear > .5), select(.75 + .25 * vv(vec2f(h.x * 90., h.y * 20.)), .16, gear > .5)); } }
  if (gear > .5 && gear < 1.9) { var g = h; if (gear > 1.3) { g = vec3f(h.x, h.y, -h.z); } let dome = max(el(g, vec3f(0., .078, .002), vec3f(.087, .088, .104)), .074 - g.y); let peak = max(max(el(g, vec3f(0., .078, .075), vec3f(.074, .20, .108)), abs(g.y - .080 + max(g.z - .08, 0.) * .22 + g.x * g.x * 1.6) - .0055), .06 - g.z); let cap = min(dome, peak); if (cap < best.x) { let badge = g.z > .05 && abs(g.x) < .026 && abs(g.y - .118) < .020; best = vec3f(cap, select(1., 4., badge), select(1., .8, peak < dome)); } }
  if (gear > 1.9 && gear < 2.9) { let crown = max(el(h, vec3f(0., .080, 0.), vec3f(.090, .100, .100)), .070 - h.y); let r = length(h.xz); let brim = max(r - .185, abs(h.y - .078 + r * r * .7) - .006); let hat = min(crown, brim); if (hat < best.x) { best = vec3f(hat, 1., select(1., .55, abs(h.y - .092) < .014 && r < .1)); } }
  if (gear > 4.5) { let cup = el(vec3f(abs(h.x), h.y, h.z), vec3f(.088, .035, 0.), vec3f(.024, .046, .036)); let arc = max(abs(length(h.xy - vec2f(0., .05)) - .112) - .008, max(abs(h.z) - .014, .05 - h.y)); let hp = min(cup, arc); if (hp < best.x) { best = vec3f(hp, 4., .06); } }
  // cape with hood
  if (gear > 3.5 && gear < 4.5) { let y = clamp((1.47 - p.y) / .75, 0., 1.); let r = mix(.10, .36, pow(y, .62)); let wob = 1. + .055 * sin(atan2(p.x, p.z) * 7. + p.y * 5.); let cone = max((length(vec2f(p.x, p.z * 1.28)) - r * wob) * .72, max(.70 - p.y, p.y - 1.50)); let hood = max(el(h, vec3f(0., .045, -.012), vec3f(.108, .135, .118)), -el(h, vec3f(0., .02, .13), vec3f(.068, .094, .11))); let ca = sm(cone, hood, .05); if (ca < best.x) { best = vec3f(ca, 2., 1.); } }
  // things in the hands
  if (extra > .5 && extra < 1.5) { let sg = max(el(vec3f(abs(h.x), h.y, h.z), vec3f(.032, .046, .094), vec3f(.031, .020, .014)), -h.z); if (sg < best.x + .003) { best = vec3f(sg, 4., .03); } }
  if (extra > 1.5 && extra < 2.5) { let b = min(bx(p, vec3f(0., 1.635, .20), vec3f(.068, .048, .035), .01), cp(p, vec3f(0., 1.635, .22), vec3f(0., 1.635, .37), .038, .043).x); if (b < best.x) { best = vec3f(b, 4., .05); } }
  if (extra > 2.5 && extra < 4.5) { let c0 = select(vec3f(.075, 1.80, .37), vec3f(0., 1.655, .40), extra > 3.5); let sz = select(vec3f(.038, .078, .006), vec3f(.080, .040, .006), extra > 3.5); let b = bx(p, c0, sz, .004); if (b < best.x) { best = vec3f(b, 4., select(.10, 2.1, p.z < c0.z - .001)); } }
  if (extra > 4.5 && extra < 5.5) { let cu = max(length((p - vec3f(.145, 1.36, .37)).xz) - .036, abs(p.y - 1.37) - .062); if (cu < best.x) { best = vec3f(cu, 4., select(1., .75, p.y > 1.415)); } }
  if (extra > 5.5) { let u = p - vec3f(.05, 1.30, .08); let ang = atan2(u.x, u.z); let rib = abs(sin(ang * 4.)); let sh2 = max(abs(length(u) - .80 + .022 * (1. - rib)) - .006, .545 + .035 * (1. - rib) - u.y); let pole = cp(p, vec3f(.10, 1.25, .26), vec3f(.05, 2.06, .08), .008, .008).x; if (sh2 * .8 < best.x) { best = vec3f(sh2 * .8, 1., select(1., .55, dot(u, vec3f(0., 1., 0.)) < 0. || length(u) < .797)); } if (pole < best.x) { best = vec3f(pole, 4., .3); } }
  return best;
}
// one picture point of tile (column = figure, row = side): returns the shares of the four parts; FS then holds direction, shade and extras.
// Walking along the ray, feeling the slope and looking for dark corners share one loop, because the graphics compiler copies fig() for every place that calls it
fn person(u: vec2f) -> vec4f {
  let g = vec2f(${COLS}., ${ROWS}.); let c = floor(u * g); let f = fract(u * g); let side = array<f32, 6>(${SIDE.map(a => (a * Math.PI / 180).toFixed(4)).join(', ')}); let a = side[i32(c.y)]; pose(i32(c.x)); HY = -a * .34; let lean = .10; // seen a little from below, as from a car
  let F = vec3f(sin(a) * cos(lean), -sin(lean), cos(a) * cos(lean)); let X = vec3f(cos(a), 0., -sin(a)); let Y = cross(F, X); var W = vec4f(0.); var S = vec4f(0.); var hits = 0.; let px = vec2f(${TW} / ${PW}., ${TH} / ${PH}.); let T4 = array<vec3f, 4>(vec3f(1., -1., -1.), vec3f(-1., -1., 1.), vec3f(-1., 1., -1.), vec3f(1., 1., 1.));
  for (var k = 0; k < 6; k++) { let o = (vec2f(fract(f32(k) * .7549 + .25), fract(f32(k) * .5698 + .1)) - .5) * 1.25; let x = (f.x - .5) * ${TW} + o.x * px.x; let y = (1. - f.y) * ${TH} + o.y * px.y; let O = X * x + Y * (y - 1.05) + vec3f(0., 1.05, 0.) + F * 1.4; if (abs(x) > .62) { continue; }
    var t = .2; var ph = 0; var P = vec3f(0.); var n = vec3f(0.); var ao = 1.; var r = vec3f(0.); var d = 0.;
    for (var i = 0; i < 64; i++) { var q = O - F * t; if (ph > 4) { let j = f32(ph - 4); d = .0176 * j * j + .012; q = P + n * d; } else if (ph > 0) { q = P + T4[ph - 1] * .004; }
      let h = fig(q); if (ph == 0) { if (h.x < .0018) { r = h; P = q; ph = 1; } else { t += h.x * .82; if (t > 2.6) { break; } } } else if (ph < 5) { n += T4[ph - 1] * h.x; if (ph == 4) { n = normalize(n); } ph++; } else { ao -= max(0., d - h.x) / d * .20; ph++; if (ph == 9) { break; } } }
    if (ph < 9) { continue; } hits += 1.; ao = clamp(ao, .22, 1.); let below = mix(1., .80, smoothstep(.2, -.7, n.y));
    let part = i32(r.y + .5); let ex = select(0., 1., part == 4); if (part == 0) { W.x += 1.; } else if (part == 1) { W.y += 1.; } else if (part == 2) { W.z += 1.; } else { W.w += 1.; }
    S += vec4f(dot(n, X), dot(n, Y), min(ao * below * min(r.z, 1.), 1.), ex); }
  if (hits < .5) { FS = vec4f(.5, .5, 0., 0.); return vec4f(0.); } let m = S / hits; FS = vec4f(m.xy * .5 + .5, m.z, m.w); return W / 6.;
}`);
const PERSON = wgslFn(`fn personAt(u: vec2f) -> vec4f { return person(u); }`, [LIB]), FORM = wgslFn(`fn personForm(w: vec4f) -> vec4f { return FS; }`, [LIB]);
/* { part: shares of skin, hair or hat, top, trousers (their sum = cover), form: direction x, y, shade, extras }: one drawing into two pictures */
export const growPeople = R => {
  const rt = new THREE.RenderTarget(PW * COLS, PH * ROWS, { count: 2, type: THREE.UnsignedByteType, depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, anisotropy: 4 }); rt.textures[0].name = 'output'; rt.textures[1].name = 'form';
  const m = new THREE.NodeMaterial(); m.name = 'people'; m.depthTest = m.depthWrite = false; const part = PERSON({ u: uv() }).toVar(); m.colorNode = vec4(1); m.outputNode = part; m.mrtNode = mrt({ output: part, form: FORM({ w: part }) }); const q = new THREE.QuadMesh(m);
  later(() => { const t = R.getRenderTarget(); R.setRenderTarget(rt); q.render(R); R.setRenderTarget(t); }, () => m.dispose()); return { part: rt.textures[0], form: rt.textures[1], rt };
};
