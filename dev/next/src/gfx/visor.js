// Water on the visor (or on the glass of the onboard camera): drops that land, hang, gather and are blown away by the wind. Each one is a small lens.
import * as THREE from 'three/webgpu';
import { Fn, vec2, vec3, vec4, float, texture, uniform, attribute, varyingProperty, positionGeometry, max, min, mix, smoothstep, length, clamp, sqrt, abs, step, dot } from 'three/tsl';
import { rng } from '../sim/util.js'; import { bake } from './bake.js'; import { wgslFn, uv, fract, sin, cos, atan } from 'three/tsl';
const N = 420;
/* one tile of fine droplets: rg = which way each one bends the light, b = its random number, a = cover */
const DOTS = wgslFn(`fn vdots(u: vec2f) -> vec4f { var o = vec4f(.5, .5, 0., 0.); for (var L = 0; L < 2; L++) { let n = array<f32, 2>(26., 58.)[L]; let p = u * n; let i = floor(p); let f = fract(p); for (var y = -1; y <= 1; y++) { for (var x = -1; x <= 1; x++) { let g = vec2f(f32(x), f32(y)); let c = (i + g) - floor((i + g) / n) * n + f32(L) * 17.; var q = fract(vec3f(c.xyx) * vec3f(.1031, .1030, .0973)); q += dot(q, q.yxz + 33.33); let r = fract((q.xxy + q.yzz) * q.zyx); let d = f - g - .5 - (r.xy - .5) * .62; let k = fract(r.z * 57.31); let R = .09 + .26 * k * k; let an = atan2(d.y, d.x); let e = length(d * vec2f(1., .86 + .28 * r.x)) / (R * (1. + .13 * sin(an * 2. + r.x * 9.) + .06 * sin(an * 5. + r.y * 9.))); if (e < 1.) { let w = smoothstep(1., .35, e); if (w > o.w) { o = vec4f(.5 + .5 * d / R * e, r.z, w); } } } } } return o; }`);
export class Visor {
  constructor(R) {
    this.R = R; this.r = rng(4711); this.dots = bake(R, 1024, DOTS({ u: uv() })); this.time = uniform(0); this.wet = uniform(0); this.rt = new THREE.RenderTarget(960, 540, { type: THREE.HalfFloatType, depthBuffer: false, generateMipmaps: false }); this.rt.texture.name = 'visor'; this.mist = uniform(0); this.on = uniform(0); this.asp = uniform(16 / 9);
    this.d = Array.from({ length: N }, () => ({ x: 0, y: 0, r: 0, t: 0, hold: 0, vx: 0, vy: 0, seed: 0, trail: 0 })); this.next = 0; this.acc = 0; this.alive = 0;
    const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]); this.ia = new THREE.InstancedBufferAttribute(new Float32Array(N * 4), 4).setUsage(THREE.DynamicDrawUsage); this.ib = new THREE.InstancedBufferAttribute(new Float32Array(N * 2), 2).setUsage(THREE.DynamicDrawUsage); g.setAttribute('ia', this.ia); g.setAttribute('ib', this.ib); g.instanceCount = 0; this.g = g;
    const m = new THREE.NodeMaterial(); m.name = 'visor'; m.transparent = true; m.depthTest = m.depthWrite = false; m.blending = THREE.CustomBlending; m.blendSrc = m.blendSrcAlpha = THREE.OneFactor; m.blendDst = m.blendDstAlpha = THREE.OneMinusSrcAlphaFactor; const a = attribute('ia', 'vec4'), b = attribute('ib', 'vec2'), q = varyingProperty('vec2', 'viQ'), k = varyingProperty('vec3', 'viK');
    // a = centre (0..1), radius (share of the picture height), stretch; b = direction of the stretch, strength
    m.vertexNode = Fn(() => { const p = positionGeometry.xy, dir = vec2(b.x.cos(), b.x.sin()), o = p.mul(vec2(a.w, 1)), w = vec2(o.x.mul(dir.x).sub(o.y.mul(dir.y)), o.x.mul(dir.y).add(o.y.mul(dir.x))).mul(a.z); q.assign(p); k.assign(vec3(w.div(max(a.z, 1e-5)), b.y)); const c = a.xy.add(w.mul(vec2(float(1).div(this.asp), 1))); return vec4(c.mul(2).sub(1), 0, 1); })();
    m.fragmentNode = Fn(() => { const an = atan(q.y, q.x), sd = attribute('ia', 'vec4').z.mul(9173), r = length(q).mul(sin(an.mul(2).add(sd)).mul(.10).add(sin(an.mul(5).add(sd.mul(1.7))).mul(.06)).add(1.14)), e = smoothstep(1, .52, r).mul(k.z), n = q.mul(r.mul(r).mul(.55).add(.45)); // a round lens shows the world small and upside down; light gathers at its lower edge, its upper edge is dark
      const off = n.mul(attribute('ia', 'vec4').z.mul(-6)).mul(vec2(float(1).div(this.asp), 1)), rim = smoothstep(.45, .95, r), sh = mix(float(1.02), float(.84).add(smoothstep(.25, -.75, q.y).mul(.42)), rim); return vec4(off.mul(e), sh.mul(e), e); })();
    const me = new THREE.Mesh(g, m); me.frustumCulled = false; this.scene = new THREE.Scene(); this.scene.add(me); this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  }
  drop(x, y, r, hold) { const d = this.d[this.next]; this.next = (this.next + 1) % N; d.x = x; d.y = y; d.r = r; d.t = 0; d.hold = hold; d.vx = d.vy = 0; d.seed = this.r(); d.trail = 0; }
  /* st: { rain 0..1.2, v speed in m/s, spray 0..1 (cloud around the car), seat: 0 eyes behind a visor, 1 camera on the car, 2 none } */
  update(dt, st) {
    this.time.value += dt; this.wet.value += ((st.seat > 1 ? 0 : Math.min(1, st.rain * .62 + st.spray * .75)) - this.wet.value) * (1 - Math.exp(-dt * .9)); const r = this.r, wind = Math.min(1.3, (st.v / 70) ** 2), hit = st.seat > 1 ? 0 : st.rain * (3 + st.v * .42) + st.spray * st.v * .55; this.mist.value += (Math.min(1, st.seat > 1 ? 0 : st.spray * .9 + st.rain * .10) - this.mist.value) * (1 - Math.exp(-dt * (st.spray > this.mist.value ? 5 : 1.6))); if (st.cut) { for (const d of this.d) d.r = 0; this.acc = 0; this.wet.value = st.seat > 1 ? 0 : st.rain * .55; }
    this.acc = Math.min(12, this.acc + hit * dt); while (this.acc >= 1) { this.acc--; const big = r() ** 5; this.drop(r(), .04 + .96 * r(), .0045 + .0055 * r() + .017 * big, .25 + r() * 2.2); }
    const A = this.ia.array, B = this.ib.array; let n = 0; for (const d of this.d) { if (d.r <= 0) continue; d.t += dt;
      // large drops let go first; the wind drives them up and out, without wind they run down
      const push = d.t > d.hold ? Math.max(0, d.r * 95 - .32 + wind * 1.05) : 0, ux = (d.x - .5) * 1.5 + (d.seed - .5) * .35, uy = (d.y - .30) * 1.1, wx = ux * wind * .95, wy = uy * wind * .8 + .10 * wind - (1 - Math.min(1, wind * 2.2)) * .20; const f = 1 - Math.exp(-dt * 5); d.vx += (wx * push - d.vx) * f; d.vy += (wy * push - d.vy) * f; d.x += d.vx * dt; d.y += d.vy * dt; const sp = Math.hypot(d.vx * 1.78, d.vy);
      d.trail += sp * dt; if (d.trail > .030 && d.r > .006) { d.trail = 0; d.r *= .985; this.drop(d.x - d.vx * dt * 2 + (r() - .5) * .002, d.y - d.vy * dt * 2, d.r * (.18 + .22 * r()), 9); }
      d.r -= dt * (d.r < .004 ? .0011 : .00035 + .0012 * wind); if (d.r < .0008 || d.x < -.05 || d.x > 1.05 || d.y < -.06 || d.y > 1.06) { d.r = 0; continue; }
      const st_ = 1 + Math.min(1.5, sp * 2.4); A[n * 4] = d.x; A[n * 4 + 1] = d.y; A[n * 4 + 2] = d.r; A[n * 4 + 3] = st_; B[n * 2] = Math.atan2(d.vy, d.vx * 1.78); B[n * 2 + 1] = Math.min(1, d.t * 14) * Math.min(1, d.r * 420); n++; }
    this.alive = n; this.g.instanceCount = Math.max(1, n); if (!n) B[1] = 0; this.ia.needsUpdate = this.ib.needsUpdate = true; this.on.value = n || this.mist.value > .004 || this.wet.value > .01 ? 1 : 0;
  }
  draw() { if (!this.on.value && this.clean) return; const R = this.R; R.setRenderTarget(this.rt); R.setClearColor(0, 0); R.clear(); if (this.alive || this.all) R.render(this.scene, this.cam); this.clean = !this.on.value; }
  /* for the last pass: where to look, how bright, how much of the soft picture */
  look(U) {
    const t = texture(this.rt.texture, U).level(0).toVar(), a = t.w.mul(this.on), k = max(t.w, .02);
    // fine droplets come and go: each is there for its own part of a slow cycle, more of them the wetter it is
    const d = texture(this.dots, U.mul(vec2(this.asp, 1)).mul(1.25)).level(0).toVar(), ph = fract(d.z.mul(7.13).add(this.time.mul(d.z.mul(.10).add(.05)))), there = d.w.mul(smoothstep(0, .04, ph)).mul(smoothstep(this.wet.mul(.85), this.wet.mul(.85).sub(.10), ph)).mul(this.on).mul(a.oneMinus()).toVar(), dn = d.xy.sub(.5).mul(2);
    const off = t.xy.div(k).mul(smoothstep(0, .35, a)).add(dn.mul(vec2(float(1).div(this.asp), 1)).mul(-.019).mul(there));
    return { uv: clamp(U.add(off), .002, .998), light: mix(float(1), t.z.div(k), smoothstep(0, .3, a)).mul(there.mul(dn.y.mul(-.10).add(.015)).add(1)), a: max(max(a.mul(.60), there.mul(.5)), this.mist.mul(this.on).mul(.22)) };
  }
}
