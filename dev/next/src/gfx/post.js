// The picture after the scene is drawn: temporal anti-aliasing, motion blur, glow, exposure, film curve, sharpening, drops on the visor.
import * as THREE from 'three/webgpu';
import { Fn, vec2, vec3, vec4, float, int, ivec2, uv, texture, textureLoad, uniform, max, min, mix, clamp, abs, dot, length, exp, log2, pow, smoothstep, screenCoordinate, output, normalView, velocity, mrt, If, Loop, floor, fract, sin, sqrt, interleavedGradientNoise, step, renderGroup } from 'three/tsl';
import { seen } from './ssr.js'; import { Visor } from './visor.js';
const lum = c => dot(c, vec3(.2126, .7152, .0722));
const toY = Fn(([c]) => vec3(dot(c, vec3(.25, .5, .25)), dot(c, vec3(.5, 0, -.5)), dot(c, vec3(-.25, .5, -.25))));
const toRGB = Fn(([y]) => { const t = y.x.sub(y.z); return vec3(t.add(y.y), y.x.add(y.z), t.sub(y.y)); });
/* movement of points that stand still in the world, for things that build their own shape while drawing */
/* shift of this picture in pixels; lit displays look their picture up at the unshifted place, so writing stays razor sharp */
export const shiftPx = uniform(new THREE.Vector2()).setGroup(renderGroup), steady = u => u.sub(u.dFdx().mul(shiftPx.x)).add(u.dFdy().mul(shiftPx.y)), live = () => mrt({ velocity: vec4(velocity, 1, 0) });
export const vpNow = uniform(new THREE.Matrix4()).setGroup(renderGroup), vpOld = uniform(new THREE.Matrix4()).setGroup(renderGroup);
export const stillVelocity = w => { const a = vpNow.mul(vec4(w, 1)), b = vpOld.mul(vec4(w, 1)); return a.xy.div(a.w).sub(b.xy.div(b.w)); };
const halton = (i, b) => { let f = 1, r = 0; while (i > 0) { f /= b; r += f * (i % b); i = Math.floor(i / b); } return r; };
const JIT = Array.from({ length: 16 }, (_, i) => [halton(i + 1, 2) - .5, halton(i + 1, 3) - .5]), BL = 6;
const quadMat = (name, node) => { const m = new THREE.NodeMaterial(); m.name = name; m.depthTest = m.depthWrite = false; m.fragmentNode = node; return m; };

export class Post {
  constructor(R, fx) {
    this.R = R; this.w = this.h = 1; this.n = 0; const H = THREE.HalfFloatType, o = { depthBuffer: false, type: H, generateMipmaps: false };
    this.scene = new THREE.RenderTarget(1, 1, { type: H, count: 3, depthTexture: new THREE.DepthTexture(1, 1, THREE.FloatType) }); const [c, v, n] = this.scene.textures; c.name = 'output'; v.name = 'velocity'; n.name = 'normal'; v.type = H; n.type = H; n.minFilter = n.magFilter = v.minFilter = v.magFilter = THREE.NearestFilter;
    this.mrt = mrt({ output, velocity, normal: vec4(normalView, 1) }); this.old = new THREE.DepthTexture(1, 1, THREE.FloatType); this.old.name = 'oldDepth';
    this.hist = [new THREE.RenderTarget(1, 1, o), new THREE.RenderTarget(1, 1, o)]; this.blurT = new THREE.RenderTarget(1, 1, o); this.airT = new THREE.RenderTarget(1, 1, o); this.aoT = new THREE.RenderTarget(1, 1, { ...o, type: THREE.UnsignedByteType, format: THREE.RedFormat }); this.tan = uniform(new THREE.Vector2(1, 1)); this.aoOn = uniform(1); this.shade = true; this.ref = .118; this.base = 1; this.dn = Array.from({ length: BL }, () => new THREE.RenderTarget(1, 1, o)); this.up = Array.from({ length: BL - 1 }, () => new THREE.RenderTarget(1, 1, o));
    this.size = uniform(new THREE.Vector2(1, 1)); this.reset = uniform(1); this.jit = uniform(new THREE.Vector2()); this.expo = uniform(1); this.sharp = uniform(.68); this.glow = uniform(.045); this.shutter = uniform(0); this.seed = uniform(0); this.vig = uniform(.22); this.proj = new THREE.Matrix4(); this.vp = new THREE.Matrix4(); this.visor = null;
    seen.color = this.hist[0].texture; seen.depth = this.old; this.q = new THREE.QuadMesh(); this.fx = fx ? fx(this) : null; this.visor = new Visor(R); this.build();
  }
  build() {
    // Dry frames read scene colour directly. The transparent-effects and motion
    // passes are still prepared during warmup, including both history buffers.
    this.dryTaa = [0,1].map(k => this.taaMat(this.hist[1-k].texture, this.scene.textures[0]));
    this.aoM = this.aoMat(); this.air = this.fx ? this.airMat() : null; this.taa = [0, 1].map(k => this.taaMat(this.hist[1 - k].texture)); this.mb = [0, 1].map(k => this.blurMat(this.hist[k].texture)); this.clearQ = null; const S = this.size, blur = this.blurT.texture;
    // glow: seven steps down, back up with a soft tent, so the halo is wide and without squares
    const T = (t, u) => max(texture(t, u).level(0).rgb, 0); const down = (i, blur) => { const src = i ? this.dn[i - 1].texture : blur, px = vec2(2 ** i).div(S); return quadMat('down' + i, Fn(() => { const u = uv(), f = (x, y) => T(src, u.add(px.mul(vec2(x, y)))), k = c => i ? c : c.div(lum(c).mul(this.expo).mul(.12).add(1)); const a = k(f(-1, -1)).add(k(f(1, -1))).add(k(f(-1, 1))).add(k(f(1, 1))), b = f(0, 0), c = k(f(-2, -2)).add(k(f(2, -2))).add(k(f(-2, 2))).add(k(f(2, 2))), d = k(f(0, -2)).add(k(f(-2, 0))).add(k(f(2, 0))).add(k(f(0, 2))); return vec4(a.mul(.125).add(k(b).mul(.125)).add(c.mul(.03125)).add(d.mul(.0625)), 1); })()); };
    this.dm = this.dn.map((t,i) => down(i,blur));
    this.direct = this.hist.map(t => ({ glow: down(0,t.texture), final: this.finMat(t.texture) }));
    this.um = this.up.map((t, i) => { const lo = i === BL - 2 ? this.dn[BL - 1].texture : this.up[i + 1].texture, hi = this.dn[i].texture, px = vec2(2 ** (i + 2)).div(S); return quadMat('up' + i, Fn(() => { const u = uv(), f = (x, y) => T(lo, u.add(px.mul(vec2(x, y)))); const s = f(0, 0).mul(4).add(f(-1, 0).add(f(1, 0)).add(f(0, -1)).add(f(0, 1)).mul(2)).add(f(-1, -1).add(f(1, -1)).add(f(-1, 1)).add(f(1, 1))).div(16); return vec4(mix(T(hi, u), s, .62), 1); })()); });
    this.fin = this.finMat();
  }
  taaMat(hist, source) {
    const m = new THREE.NodeMaterial(); m.name = 'taa'; m.depthTest = m.depthWrite = false; const [t0, tv] = this.scene.textures, tc = source || (this.fx ? this.airT.texture : t0), td = this.scene.depthTexture, S = this.size, reset = this.reset, jit = this.jit;
    m.fragmentNode = Fn(() => {
      const U = uv().toVar(), px = ivec2(floor(U.mul(S))).toVar(), hi = ivec2(S).sub(1), X = this.expo; // work in the brightness of the final picture
      const at = (x, y) => clamp(px.add(ivec2(x, y)), ivec2(0), hi);
      // colours of the neighbours in a space where bright spots do not dominate; closest depth decides whose movement counts
      const m1 = vec3(0).toVar(), m2 = vec3(0).toVar(), mn = vec3(1e4).toVar(), mx = vec3(-1e4).toVar(), best = float(-1).toVar(), bp = ivec2(px).toVar(), wsum = float(0).toVar(), fil = vec3(0).toVar(), own = float(0).toVar(), mid = vec3(0).toVar();
      for (let y = -1; y <= 1; y++) for (let x = -1; x <= 1; x++) {
        const q = at(x, y).toVar(), raw = max(textureLoad(tc, q).rgb, 0).mul(X).toVar(), c = toY(raw.div(lum(raw).add(1))).toVar(), d = textureLoad(td, q).x.toVar();
        If(d.greaterThan(best), () => { best.assign(d); bp.assign(q); });
        const dx = float(x).sub(jit.x), dy = float(y).sub(jit.y), w = exp(dx.mul(dx).add(dy.mul(dy)).mul(-3.25)); fil.addAssign(c.mul(w)); wsum.addAssign(w); m1.addAssign(c); m2.addAssign(c.mul(c)); mn.assign(min(mn, c)); mx.assign(max(mx, c)); if (!x && !y) mid.assign(c);
      }
      own.assign(textureLoad(tv, px).z); fil.assign(fil.div(wsum)); fil.assign(mix(fil, mid, own));
      const mean = m1.div(9), dev = sqrt(max(m2.div(9).sub(mean.mul(mean)), 0)), vel = textureLoad(tv, bp).xy.mul(vec2(.5, -.5)).toVar(), prev = U.sub(vel).toVar(), sp = length(vel.mul(S)).toVar();
      // history through a sharp (Catmull-Rom) filter, five taps
      const P = prev.mul(S), tp = floor(P.sub(.5)).add(.5).toVar(), f = P.sub(tp).toVar(), w0 = f.mul(f.mul(f.mul(-.5).add(1)).sub(.5)), w1 = f.mul(f).mul(f.mul(1.5).sub(2.5)).add(1), w2 = f.mul(f.mul(f.mul(-1.5).add(2)).add(.5)), w3 = f.mul(f).mul(f.sub(1)).mul(.5), w12 = w1.add(w2).toVar();
      const a0 = tp.sub(1).div(S), a12 = tp.add(w2.div(w12)).div(S), a3 = tp.add(2).div(S), hs = (x, y) => texture(hist, vec2(x, y)).level(0);
      const k0 = w12.x.mul(w0.y), k1 = w0.x.mul(w12.y), k2 = w12.x.mul(w12.y), k3 = w3.x.mul(w12.y), k4 = w12.x.mul(w3.y);
      const h = hs(a12.x, a0.y).mul(k0).add(hs(a0.x, a12.y).mul(k1)).add(hs(a12.x, a12.y).mul(k2)).add(hs(a3.x, a12.y).mul(k3)).add(hs(a12.x, a3.y).mul(k4)).div(k0.add(k1).add(k2).add(k3).add(k4)).toVar();
      const hx = max(h.rgb, 0).mul(X).toVar(), hy = toY(hx.div(lum(hx).add(1))).toVar();
      // keep the history inside what the neighbours allow
      const g = mix(float(1.35), float(1.0), smoothstep(0, 12, sp)), lo = max(mn, mean.sub(dev.mul(g))), up = min(mx, mean.add(dev.mul(g))), ce = lo.add(up).mul(.5), ex = up.sub(lo).mul(.5).add(1e-4), dd = hy.sub(ce), un = max(abs(dd.x.div(ex.x)), max(abs(dd.y.div(ex.y)), abs(dd.z.div(ex.z)))), hc = ce.add(dd.div(max(un, 1)));
      const inside = prev.x.greaterThan(0).and(prev.x.lessThan(1)).and(prev.y.greaterThan(0)).and(prev.y.lessThan(1)), a = mix(float(.08), float(.30), smoothstep(1, 25, sp)).toVar();
      a.assign(max(inside.select(max(a, reset), 1), own.mul(.9))); const out = toRGB(mix(hc, fil, a)).toVar(); out.assign(max(out, 0)); return vec4(out.div(max(float(1).sub(lum(out)), .002)).div(X), 1);
    })(); return m;
  }
  /* soft shade in corners and where things touch the ground: how much of the half ball over each point is closed by its neighbours within about 70 cm. Half size, with a pattern that changes in every picture; the anti-aliasing makes it smooth */
  aoMat() { const [, , tn] = this.scene.textures, td = this.scene.depthTexture, S = this.size; return quadMat('ao', Fn(() => {
    const U = uv().toVar(), hi = ivec2(S).sub(1), at = u => { const q = clamp(ivec2(floor(u.mul(S))), ivec2(0), hi), z = seen.near.div(max(textureLoad(td, q).x, 1e-7)); return vec3(u.x.mul(2).sub(1).mul(this.tan.x).mul(z), float(1).sub(u.y.mul(2)).mul(this.tan.y).mul(z), z.negate()); };
    const P = at(U).toVar(), z = P.z.negate().toVar(), out = float(1).toVar(); If(z.lessThan(140), () => { const N = textureLoad(tn, clamp(ivec2(floor(U.mul(S))), ivec2(0), hi)).xyz.toVar(); N.divAssign(max(length(N), 1e-3)); const R = clamp(z.mul(.045), .34, 1.5).toVar(), rs = min(R.div(z.mul(this.tan.y).mul(2)), .16).toVar(), j = interleavedGradientNoise(screenCoordinate.xy.add(this.seed.mul(5.588))).toVar(), j2 = fract(j.mul(7.77).add(this.seed.mul(.618))), a0 = j.mul(6.28318), o = float(0).toVar();
      for (let d = 0; d < 5; d++) { const w = a0.add(d * 1.25664), dir = vec2(w.cos(), w.sin()).mul(vec2(S.y.div(S.x), 1)); for (let s = 0; s < 3; s++) { const Q = at(U.add(dir.mul(rs).mul(float(s).add(j2).add(.25).div(3.1).pow(1.35)))), v = Q.sub(P), l = length(v), c = dot(N, v.div(max(l, 1e-4))); o.addAssign(max(c.sub(.10), 0).mul(max(float(1).sub(l.div(R).mul(l.div(R))), 0))); } }
      out.assign(clamp(float(1).sub(o.div(15).mul(2.9)), 0, 1)); out.assign(mix(out, 1, smoothstep(90, 140, z))); /* the own cockpit has its corner shade built in */ out.assign(mix(float(1), out, smoothstep(.8, 2.2, z).mul(.75).add(.25))); }); return vec4(out, 0, 0, 1); })()); }
  /* air between the eye and things: spray and dust. Laid over the raw picture, so that the anti-aliasing smooths its edges too.
     The clouds are half size: at edges take the neighbour that lies at the same distance, so nothing frays */
  airMat() { const cloud = this.fx.rt.texture, tc = this.scene.textures[0], td = this.scene.depthTexture, S = this.size; return quadMat('air', Fn(() => {
    const U = uv().toVar(), px = ivec2(floor(U.mul(S))), out = max(textureLoad(tc, px).rgb, 0).toVar(); { const k = texture(this.aoT.texture, U).level(0).x, a = mix(float(1), k, this.aoOn), L = lum(out).mul(this.expo); /* sunlit places keep more of their light than shaded ones */ out.mulAssign(mix(a, mix(a, float(1), .45), smoothstep(.25, 1.3, L))); } If(this.fx.on.greaterThan(.5), () => {
      const near = seen.near, D = q => near.div(max(textureLoad(td, clamp(q, ivec2(0), ivec2(S).sub(1))).x, 1e-7)), d0 = D(px).toVar(), hp = vec2(px).add(.5).mul(.5).sub(.5), b = ivec2(floor(hp)).toVar(), hs = ivec2(floor(S.mul(.5))).sub(1), sm = texture(cloud, U).level(0).toVar(), bd = float(1e9).toVar(), bc = vec4(0).toVar(), wd = float(0).toVar(); for (const [x, y] of [[0, 0], [1, 0], [0, 1], [1, 1]]) { const q = clamp(b.add(ivec2(x, y)), ivec2(0), hs).toVar(), e = abs(D(q.mul(2)).sub(d0)).div(d0).toVar(); wd.assign(max(wd, e)); If(e.lessThan(bd), () => { bd.assign(e); bc.assign(textureLoad(cloud, q)); }); }
      const c = mix(sm, bc, step(.12, wd)); out.assign(out.mul(c.a.oneMinus().max(0)).add(c.rgb)); }); return vec4(out, 1); })()); }
  /* blur along the movement of each point. Still parts (cockpit) stay sharp and do not bleed into the road */
  blurMat(src) { const [, tv] = this.scene.textures, td = this.scene.depthTexture, S = this.size; return quadMat('motion', Fn(() => {
    const U = uv().toVar(), px = ivec2(floor(U.mul(S))), c0 = max(texture(src, U).level(0).rgb, 0).toVar(), v = textureLoad(tv, px).xy.mul(vec2(.5, -.5)).mul(this.shutter).mul(smoothstep(1.0, 2.4, seen.near.div(max(textureLoad(td, px).x, 1e-7))).mul(.94).add(.06)).toVar(), l = length(v.mul(S)).toVar(); /* the eye follows its own cockpit: near things stay readable */ v.mulAssign(min(l, 54).div(max(l, 1e-3))); const out = c0.toVar();
    If(l.greaterThan(1.2), () => { const d0 = textureLoad(td, px).x, j = interleavedGradientNoise(screenCoordinate.xy.add(this.seed.mul(5.588))).sub(.5), s = c0.toVar(), w = float(1).toVar(), K = 9; for (let i = 0; i < K; i++) { if (i === 4) continue; const u = U.add(v.mul(float(i).add(j).sub(4).div(K))).toVar(), q = clamp(ivec2(floor(u.mul(S))), ivec2(0), ivec2(S).sub(1)), vs = length(textureLoad(tv, q).xy.mul(.5).mul(S).mul(this.shutter)), d = textureLoad(td, q).x, k = smoothstep(.25, .6, vs.div(l)).max(step(d, d0.mul(.8))).toVar(); s.addAssign(max(texture(src, u).level(0).rgb, 0).mul(k)); w.addAssign(k); } out.assign(s.div(w)); }); return vec4(out, 1); })()); }
  finMat(src = this.blurT.texture) {
    const S = this.size, ex = this.expo, sh = this.sharp, gl = this.up[0].texture, lo = this.up[2].texture; return quadMat('final', Fn(() => {
      const U = uv().toVar(), dr = this.visor ? this.visor.look(U) : null; if (dr) U.assign(dr.uv); const d = vec2(1).div(S), T = (x, y) => { const c = max(texture(src, U.add(d.mul(vec2(x, y)))).level(0).rgb, 0).mul(ex); return c.div(lum(c).add(1)); };
      const c = T(0, 0).toVar(), a = T(0, -1), b = T(-1, 0), e = T(1, 0), f = T(0, 1), mn = min(c, min(min(a, b), min(e, f))), mx = max(c, max(max(a, b), max(e, f)));
      const k = sqrt(clamp(min(mn, float(1).sub(mx)).div(max(mx, 1e-4)), 0, 1)).mul(sh).mul(-.2), o = max(a.add(b).add(e).add(f).mul(k).add(c).div(k.mul(4).add(1)), 0).toVar(); o.assign(o.div(max(float(1).sub(lum(o)), .002)));
      if (dr) { const far = max(texture(lo, U).level(0).rgb, 0).mul(ex); o.assign(mix(o, far, dr.a).mul(dr.light)); }
      const g = max(texture(gl, uv()).level(0).rgb, 0).mul(ex); o.assign(mix(o, g, this.glow)); const r = uv().sub(.5).mul(vec2(1, .8)); o.mulAssign(float(1).sub(smoothstep(.25, .85, length(r)).mul(this.vig)));
      const z = agx(o), n = fract(sin(dot(screenCoordinate.xy.add(this.seed.mul(17.3)), vec2(12.9898, 78.233))).mul(43758.5453)).sub(.5); return vec4(max(z.add(n.mul(z.add(.002).sqrt()).mul(.006)), 0), 1); })());
  }
  setSize(w, h) { if (w === this.w && h === this.h) return; this.w = w; this.h = h; this.scene.setSize(w, h); this.old.image.width = w; this.old.image.height = h; this.old.dispose(); { const R = this.R, rt = R.getRenderTarget(); R.setRenderTarget(null); R.initTexture(this.old); R.setRenderTarget(rt); } /* made at once: made later, while a mirror is drawn, it would take over the four samples of the mirror and no picture could read it */ this.blurT.setSize(w, h); this.airT.setSize(w, h); this.aoT.setSize(Math.max(1, w >> 1), Math.max(1, h >> 1)); for (const t of this.hist) t.setSize(w, h); this.dn.forEach((t, i) => t.setSize(Math.max(1, w >> i + 1), Math.max(1, h >> i + 1))); this.up.forEach((t, i) => t.setSize(Math.max(1, w >> i + 1), Math.max(1, h >> i + 1))); if (this.fx) this.fx.setSize(w, h); this.visor.asp.value = w / h; this.size.value.set(w, h); seen.size.value.set(w, h); this.reset.value = 1; }
  /* the eye gets used to shade and glare: mean brightness of the picture (smallest step of the glow), read back a few times a second without waiting. eye = factor for the exposure */
  meter(dt, dark) { const m = this.mt ||= { t: 0, busy: 0, to: 1, now: 1, avg: 0 }; m.t -= dt; if (!m.busy && m.t <= 0 && this.n > 3) { m.t = .12; m.busy = 1; const rt = this.dn[BL - 1], w = rt.width, h = rt.height; this.R.readRenderTargetPixelsAsync(rt, 0, 0, w, h).then(a => { const f = v => { const e = v >> 10 & 31, q = v & 1023; return e === 31 ? 0 : (v & 32768 ? -1 : 1) * (e ? 2 ** (e - 15) * (1 + q / 1024) : 2 ** -14 * q / 1024); }, half = a instanceof Uint16Array, row = Math.max(w * 4, half ? Math.ceil(w * 8 / 256) * 128 : w * 4), st = a.length >= row * h - row + w * 4 && a.length > w * h * 4 ? row : w * 4; let s = 0, n = 0; for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const p = y * st + x * 4, r = half ? f(a[p]) : a[p], g = half ? f(a[p + 1]) : a[p + 1], b = half ? f(a[p + 2]) : a[p + 2], l = Math.max(1e-6, .2126 * r + .7152 * g + .0722 * b), k = 1 + .8 * Math.sin(Math.PI * (x + .5) / w); s += Math.log(l) * k; n += k; } m.avg = Math.exp(s / n); m.busy = 0; }, () => { m.busy = 0; m.t = 3; }); }
    if (m.avg) { const l = m.avg * this.base, to = dark ? 1 : Math.min(1.9, Math.max(.90, Math.pow(this.ref / l, .62))); m.now += (to - m.now) * (1 - Math.exp(-dt * (to > m.now ? 1.5 : 2.6))); } return this.reset.value && m.avg === 0 ? 1 : m.now; }
  pass(mat, target) { this.q.material = mat; this.R.setRenderTarget(target); this.q.render(this.R); }
  render(scene, cam) {
    const R = this.R, j = JIT[this.n % JIT.length], k = this.n & 1; this.n++; R._nodes.nodeFrame.update(); // a new picture: shadows and movement of the last one are renewed
    // A positive camera crop moves the scene left and up in texture space.
    this.jit.value.set(-j[0], -j[1]); shiftPx.value.set(j[0], j[1]); this.seed.value = this.n % 64; seen.seed.value = this.n % 64; seen.near.value = cam.near;
    cam.updateProjectionMatrix(); this.proj.copy(cam.projectionMatrix); velocity.setProjectionMatrix(this.proj); vpOld.value.copy(this.n > 1 && !this.reset.value ? vpNow.value : this.vp.multiplyMatrices(this.proj, cam.matrixWorldInverse)); vpNow.value.multiplyMatrices(this.proj, cam.matrixWorldInverse); cam.setViewOffset(this.w, this.h, j[0], j[1], this.w, this.h);
    R.setRenderTarget(this.scene); R.setMRT(this.mrt); R.render(scene, cam); R.setMRT(null); cam.clearViewOffset();
    const fx = this.fx;
    if (fx) fx.clouds(cam);
    const shade = this.shade || fx && fx.all, air = fx && (fx.count || fx.all || shade); this.aoOn.value = this.shade ? 1 : 0; if (shade) { this.tan.value.set(1 / this.proj.elements[0], 1 / this.proj.elements[5]); this.pass(this.aoM, this.aoT); }
    if (air) this.pass(this.air, this.airT);
    this.pass(air ? this.taa[k] : this.dryTaa[k], this.hist[k]);
    const overlay = fx && (fx.rme.visible || fx.sme.visible);
    // Never paint rain or sparks into the history used for antialiasing.
    const direct = !overlay && !this.shutter.value && this.direct[k];
    if (!direct) this.pass(this.mb[k], this.blurT);
    if (overlay) {
      const ac = R.autoClear; R.autoClear = false;
      R.setRenderTarget(this.blurT); R.render(fx.top, cam); R.autoClear = ac;
    }
    this.pass(direct ? direct.glow : this.dm[0], this.dn[0]);
    for (let i = 1; i < BL; i++) this.pass(this.dm[i], this.dn[i]);
    for (let i = BL - 2; i >= 0; i--) this.pass(this.um[i], this.up[i]);
    this.visor.draw();
    this.pass(direct ? direct.final : this.fin, null);
    this.reset.value = 0;
    // remember depth and view for the reflections of the next picture
    if (seen.on.value) { R.copyTextureToTexture(this.scene.depthTexture, this.old); if (k) R.copyTextureToTexture(this.hist[1].texture, this.hist[0].texture); seen.vp.value.multiplyMatrices(this.proj, cam.matrixWorldInverse); }
  }
}
/* film curve (AgX by Troy Sobotka, fit by Benjamin Wrensch) with a little more punch; returns linear values for the sRGB output */
export const agx = Fn(([c0]) => {
  const c = vec3(dot(c0, vec3(.842479062253094, .0784335999999992, .0792237451477643)), dot(c0, vec3(.0423282422610123, .878468636469772, .0791661274605434)), dot(c0, vec3(.0423756549057051, .0784336, .879142973793104))).toVar();
  c.assign(clamp(log2(max(c, 1e-10)).add(12.47393).div(16.5), 0, 1)); const x = c, x2 = x.mul(x), x4 = x2.mul(x2);
  const y = x4.mul(x2).mul(15.5).sub(x4.mul(x).mul(40.14)).add(x4.mul(31.96)).sub(x2.mul(x).mul(6.868)).add(x2.mul(.4298)).add(x.mul(.1191)).sub(.00232).toVar();
  const l = lum(y); y.assign(pow(max(y, 0), vec3(1.28))); y.assign(mix(vec3(l.pow(1.28)), y, 1.26));
  const o = vec3(dot(y, vec3(1.19687900512017, -.0980208811401368, -.0990297440797205)), dot(y, vec3(-.0528968517574562, 1.15190312990417, -.0989611768448433)), dot(y, vec3(-.0529716355144438, -.0980434501171241, 1.15107367264116)));
  return pow(max(o, 0), vec3(2.2));
});
