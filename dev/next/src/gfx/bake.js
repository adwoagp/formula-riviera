// Surfaces calculated on the graphics card while loading: nothing to store, as fine as we like.
import * as THREE from 'three/webgpu';
import { Fn, wgslFn, uv, vec2, vec3, vec4, float, texture, uniform, wgsl } from 'three/tsl';

const LIB = wgsl(`
fn h1(p: vec2f) -> f32 { var q = fract(vec3f(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
fn h3(p: vec2f) -> vec3f { var q = fract(vec3f(p.xyx) * vec3f(.1031, .1030, .0973)); q += dot(q, q.yxz + 33.33); return fract((q.xxy + q.yzz) * q.zyx); }
fn md(a: vec2f, n: f32) -> vec2f { return a - floor(a / n) * n; }
fn vn(p: vec2f, n: f32) -> f32 { let i = floor(p); let f = fract(p); let u = f * f * f * (f * (f * 6. - 15.) + 10.); let a = h1(md(i, n)); let b = h1(md(i + vec2f(1., 0.), n)); let c = h1(md(i + vec2f(0., 1.), n)); let d = h1(md(i + vec2f(1., 1.), n)); return mix(mix(a, b, u.x), mix(c, d, u.x), u.y); }
fn fbm(p0: vec2f, n0: f32, oct: i32) -> f32 { var p = p0; var n = n0; var a = .5; var s = 0.; var t = 0.; for (var i = 0; i < oct; i++) { s += a * vn(p + f32(i) * 0., n); t += a; a *= .5; p *= 2.; n *= 2.; } return s / t; }
// stones: x = height of the stone here, y = its random number, z = distance to its edge
fn stones(p: vec2f, n: f32, fill: f32, seed: f32) -> vec3f { let i = floor(p); let f = fract(p); var best = vec3f(0., 0., 0.); for (var y = -1; y <= 1; y++) { for (var x = -1; x <= 1; x++) { let g = vec2f(f32(x), f32(y)); let c = md(i + g, n) + seed; let r = h3(c); if (r.z > fill) { continue; } let o = g + .5 + (r.xy - .5) * .8 - f; let an = r.x * 6.28; let q = vec2f(o.x * cos(an) - o.y * sin(an), o.x * sin(an) + o.y * cos(an)); let rad = .30 + .24 * h1(c + 7.7); let k = pow(pow(abs(q.x) * (1. + .5 * r.y), 2.6) + pow(abs(q.y) * (1.35 - .3 * r.y), 2.6), 1. / 2.6); let e = 1. - k / rad; if (e > 0.) { let h = min(1., e * 3.2) * (.62 + .38 * h1(c + 3.1)) + (o.x * (r.x - .5) + o.y * (r.y - .5)) * .35; if (h > best.x) { best = vec3f(h, h1(c + 11.3), e); } } } } return best; }
`);
/* work for the graphics card that is done once while loading: collected here, so that its programs are prepared in parallel with all others */
const jobs = []; export const later = (draw, done) => { jobs.push({ draw, done }); }, bakeAll = () => { for (const j of jobs) j.draw(); }, bakeDone = () => { for (const j of jobs) j.done && j.done(); jobs.length = 0; };
/* renders node (rgba) into a repeating texture with smaller versions */
export const bake = (R, size, node, { srgb = false, half = false, aniso = 16, w = size, h = size, repeat = true } = {}) => {
  const rt = new THREE.RenderTarget(w, h, { depthBuffer: false, type: half ? THREE.HalfFloatType : THREE.UnsignedByteType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, wrapS: repeat ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping, wrapT: repeat ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping, anisotropy: aniso });
  const m = new THREE.NodeMaterial(); m.fragmentNode = node; m.depthTest = m.depthWrite = false; const q = new THREE.QuadMesh(m); later(() => { const t = R.getRenderTarget(); R.setRenderTarget(rt); q.render(R); R.setRenderTarget(t); }, () => m.dispose()); return rt.texture;
};
/* four independent soft noises, repeating */
export const noiseTex = R => bake(R, 512, wgslFn(`fn nz(u: vec2f) -> vec4f { return vec4f(fbm(u * 8., 8., 6), fbm(u * 8. + 131., 1e6, 1) * 0. + fbm(u * 16. + 0., 16., 5), fbm(vec2f(u.y, u.x) * 32., 32., 4), fbm(vec2f(u.y, u.x) * 6., 6., 7)); }`, [LIB])({ u: uv() }));
/* water beads on paint, one tile = 9 cm: slopes in r, g (.5 = level), b = covered by water */
export const dropTex = R => bake(R, 512, wgslFn(`fn drp(u: vec2f) -> vec4f { var s = vec2f(0.); var m = 0.; for (var L = 0; L < 3; L++) { let n = array<f32, 3>(9., 17., 31.)[L]; let p = u * n; let i = floor(p); for (var y = -1; y <= 1; y++) { for (var x = -1; x <= 1; x++) { let c = md(i + vec2f(f32(x), f32(y)), n) + f32(L) * 41.3; let r = h3(c); if (r.z > array<f32, 3>(.42, .50, .60)[L]) { continue; } let o = p - i - vec2f(f32(x), f32(y)) - .5 - (r.xy - .5) * .8; let rad = .16 + .26 * h1(c + 5.1); let d = length(o * vec2f(1., 1. - .22 * h1(c + 9.))) / rad; if (d < 1.) { let k = d / sqrt(max(1.04 - d * d, .04)); s = normalize(o + 1e-5) * min(k, 1.6) * .55; m = 1. - smoothstep(.86, 1., d); } } } } return vec4f(clamp(s * .5 + .5, vec2f(0.), vec2f(1.)), m, 1.); }`, [LIB])({ u: uv() }));
/* racing asphalt, one tile = 1.6 m: r = brightness, g = roughness, b = height (for wet hollows), and the matching slopes */
const ASPH = wgslFn(`fn asph(u: vec2f) -> vec4f {
  let w = u + (vec2f(fbm(u * 40., 40., 3), fbm(u.yx * 40., 40., 3)) - .5) * .006;
  let A = stones(w * 130., 130., .62, 0.); let B = stones(w * 230., 230., .80, 40.); let C = stones(w * 460., 460., .85, 90.); let g = fbm(u * 700., 700., 2); let mac = fbm(u * 7., 7., 5);
  var h = .16 + .12 * g + .10 * mac; var c = .040 + .018 * g; var ro = .86; // binder and sand
  let hc = C.x * .42 + .12; if (hc > h) { h = hc; c = mix(.055, .13, C.y * C.y); ro = .80; }
  let hb = B.x * .66 + .14; if (hb > h) { h = hb; c = mix(.055, .17, B.y); ro = .74; }
  let ha = A.x * .86 + .12; if (ha > h) { h = ha; c = mix(.060, .20, pow(A.y, 1.6)); ro = .70; if (A.y > .955) { c = .32; } }
  let film = smoothstep(.95, .45, h + (g - .5) * .5); c = mix(c, .045, film * .62); // binder still sticks to the lower stones
  let cav = smoothstep(.05, .5, h); c *= mix(.45, 1., cav); return vec4f(c, ro, h, 1.); }`, [LIB]);
export const asphaltTex = (R, size = 2048) => {
  const map = bake(R, size, Fn(() => { const a = ASPH({ u: uv() }).toVar(); return vec4(a.x.mul(2.6).sqrt(), a.y, a.z, 1); })()); const e = 1 / size, H = (x, y) => ASPH({ u: uv().add(vec2(x * e, y * e)) }).z;
  const nor = bake(R, size, Fn(() => { const dx = H(1, 0).sub(H(-1, 0)), dy = H(0, 1).sub(H(0, -1)), n = vec3(dx.mul(-1.15), dy.mul(-1.15), 1).normalize(); return vec4(n.xy.mul(.5).add(.5), n.z, 1); })()); return { map, nor };
};
/* short grass seen from above, one tile = 1.1 m: many single blades over dark soil. rgb = colour, a = height */
const GRASS = wgslFn(`fn grs(u: vec2f) -> vec4f {
  var h = .04 + .10 * fbm(u * 60., 60., 3); var col = mix(vec3f(.030, .028, .016), vec3f(.055, .060, .022), fbm(u * 22., 22., 4)); let lush = fbm(u * 5., 5., 4);
  for (var L = 0; L < 3; L++) { let n = 46. + 17. * f32(L); let p = u * n; let i = floor(p); let f = fract(p);
    for (var y = -1; y <= 1; y++) { for (var x = -1; x <= 1; x++) { for (var b = 0; b < 3; b++) { let g = vec2f(f32(x), f32(y)); let c = md(i + g, n) + f32(L) * 61.7 + f32(b) * 23.3; let r = h3(c); let q = h3(c + 91.); let o = f - g - r.xy; let an = r.z * 6.283; let d = vec2f(cos(an), sin(an)); let len = .55 + .75 * q.x; let bend = (q.y - .5) * .7; let t = clamp(dot(o, d) / len, 0., 1.); let side = dot(o, vec2f(-d.y, d.x)) - bend * t * t * len; let wid = mix(.075, .012, t * t) * (.7 + .6 * q.z); let e = 1. - abs(side) / wid; let along = step(0., dot(o, d)) * step(dot(o, d), len);
      if (e > 0. && along > 0.) { let z = .18 + .16 * f32(L) + (.62 * t - .35 * t * t) + .06 * e; if (z > h) { h = z; let hue = q.y; var k = mix(vec3f(.060, .115, .020), vec3f(.135, .185, .042), hue); k = mix(k, vec3f(.27, .235, .105), step(.90 - .07 * (1. - lush), fract(q.x * 7.3))); col = k * mix(.42, 1.12, t) * (.82 + .25 * e); } } } } } }
  return vec4f(col, h); }`, [LIB]);
/* loose stones of a gravel trap, one tile = 1.3 m */
const GRAVEL = wgslFn(`fn grv(u: vec2f) -> vec4f { var h = .1 * fbm(u * 90., 90., 3); var c = vec3f(.16, .145, .12) * (.6 + .6 * fbm(u * 300., 300., 2));
  for (var L = 0; L < 4; L++) { let n = array<f32, 4>(24., 37., 58., 95.)[L]; let s = stones(u * n + vec2f(f32(L) * 3.), n, .88, f32(L) * 31.); let z = s.x * (.95 - .16 * f32(L)) + .05; if (s.x > 0. && z > h) { h = z; let r = s.y; c = mix(vec3f(.26, .245, .215), vec3f(.50, .47, .415), r); if (r > .86) { c = vec3f(.62, .60, .56); } if (r < .10) { c = vec3f(.17, .15, .135); } c *= .55 + .55 * smoothstep(0., .35, s.z); } } return vec4f(c, h); }`, [LIB]);
const colNor = (R, F, size, k, gain) => { const map = bake(R, size, Fn(() => { const a = F({ u: uv() }).toVar(); return vec4(a.xyz.mul(gain).sqrt(), a.w); })()), e = 1 / size, H = (x, y) => F({ u: uv().add(vec2(x * e, y * e)) }).w; const nor = bake(R, size, Fn(() => { const n = vec3(H(1, 0).sub(H(-1, 0)).mul(-k), H(0, 1).sub(H(0, -1)).mul(-k), 1).normalize(); return vec4(n.xy.mul(.5).add(.5), n.z, 1); })()); return { map, nor, gain }; };
export const grassTex = R => colNor(R, GRASS, 2048, 2.2, 2.2);
export const gravelTex = R => colNor(R, GRAVEL, 2048, 2.6, 1.2);
