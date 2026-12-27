// Sun shadows in four squares around the player's car: very fine on the car itself, coarser further out. The far ones are redrawn less often.
import * as THREE from 'three/webgpu';
import { Fn, If, float, vec2, vec3, vec4, uniform, uniformArray, texture, int, normalWorldGeometry, shadowPositionWorld, positionWorld, renderGroup, interleavedGradientNoise, screenCoordinate, vogelDiskSample, mix, smoothstep, max, abs, clamp, fract, uint } from 'three/tsl';
const _v = new THREE.Vector3(), _m = new THREE.Matrix4(), _x = new THREE.Vector3(), _y = new THREE.Vector3(), _z = new THREE.Vector3();
/* half = half the side of the square (m), ahead = how far its middle lies in front, every = redraw each n-th picture, layers = which objects cast */
export const CASC = [{ half: 3.7, ahead: .1, every: 1, far: 30, soft: 1.6 }, { half: 19, ahead: 14, every: 1, far: 90, soft: 1.5 }, { half: 85, ahead: 66, every: 2, far: 260, soft: 1.3 }, { half: 420, ahead: 330, every: 4, far: 900, soft: 1.1 }];
/* who casts where (bits): 2 own car, 4 circuit, 8 rivals */
const MASK = [14, 14, 12, 4];
export class SunShadow extends THREE.ShadowNode {
  static get type() { return 'FrSunShadow'; }
  constructor(light, size = 2048) { super(light); this.size = size; this.center = new THREE.Vector3(); this.look = new THREE.Vector3(0, 0, 1); this.dir = new THREE.Vector3(0, 1, 0); this.n = 0; this.force = 8; this.cams = CASC.map(() => { const c = new THREE.OrthographicCamera(-1, 1, 1, -1, .1, 100); c.matrixAutoUpdate = false; return c; }); this.mats = CASC.map(() => uniform(new THREE.Matrix4()).setGroup(renderGroup)); this.tint = uniform(1).setGroup(renderGroup); this.wide = uniform(1).setGroup(renderGroup); }
  soft(k) { this.wide.value = k; }
  aim(center, look, dir) { this.center.copy(center); this.look.copy(look); if (this.dir.distanceToSquared(dir) > 1e-8) this.force = 8; this.dir.copy(dir); }
  place(i) { const c = CASC[i], cam = this.cams[i], S = this.size; _z.copy(this.dir).normalize(); _x.set(0, 1, 0).cross(_z).normalize(); _y.crossVectors(_z, _x); _v.copy(this.center).addScaledVector(this.look, c.ahead); const t = 2 * c.half / S, a = Math.round(_v.dot(_x) / t) * t, b = Math.round(_v.dot(_y) / t) * t, d = _v.dot(_z); _v.set(0, 0, 0).addScaledVector(_x, a).addScaledVector(_y, b).addScaledVector(_z, d + c.far); cam.left = cam.bottom = -c.half; cam.right = cam.top = c.half; cam.near = 0; cam.far = c.far * 2; cam.updateProjectionMatrix(); _m.makeBasis(_x, _y, _z); _m.setPosition(_v); cam.matrix.copy(_m); cam.matrixWorld.copy(_m); cam.matrixWorldInverse.copy(_m).invert(); this.mats[i].value.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse); }
  setupShadow(builder) {
    const R = builder.renderer, S = this.size, n = CASC.length; for (const c of this.cams) { c.coordinateSystem = builder.camera.coordinateSystem; c._reversedDepth = R.reversedDepthBuffer; c.updateProjectionMatrix(); }
    const dt = new THREE.DepthTexture(S, S, THREE.FloatType, undefined, undefined, undefined, undefined, undefined, undefined, undefined, n); dt.compareFunction = R.reversedDepthBuffer ? THREE.GreaterEqualCompare : THREE.LessEqualCompare; dt.minFilter = dt.magFilter = THREE.LinearFilter; dt.name = 'SunDepth';
    const rt = builder.createRenderTarget(S, S, { count: 0, format: THREE.RedFormat, depth: n, useArrayDepthTexture: true }); rt.depthTexture = dt; this.shadowMap = rt; this.shadow.map = rt; const rev = R.reversedDepthBuffer;
    return Fn(() => {
      const out = float(1).toVar(), done = float(0).toVar(), P = shadowPositionWorld, N = normalWorldGeometry, phi = interleavedGradientNoise(screenCoordinate.xy).mul(6.2832).toVar();
      for (let i = 0; i < n; i++) { const texel = 2 * CASC[i].half / S; If(done.lessThan(.999), () => {
        const q = this.mats[i].mul(vec4(P.add(N.mul(texel * 1.7)), 1)).xyz.toVar(), e = max(abs(q.x), abs(q.y)); If(e.lessThan(.985).and(q.z.greaterThan(0)).and(q.z.lessThan(1)), () => {
          const u = vec2(q.x, q.y.negate()).mul(.5).add(.5), z = rev ? q.z.add(.00012) : q.z.sub(.00012), r = this.wide.mul(CASC[i].soft / S); let s = float(0); const K = 6; for (let k = 0; k < K; k++) s = s.add(texture(dt, u.add(vogelDiskSample(k, K, phi).mul(r))).depth(int(i)).compare(z)); s = s.div(K);
          const w = float(1).sub(smoothstep(.86, .98, e)).mul(done.oneMinus()).toVar(); if (i === n - 1) { out.assign(mix(out, mix(float(1), s, w.div(max(done.oneMinus(), 1e-3))), done.oneMinus())); done.assign(1); } else { if (i === 0) out.assign(s); else out.assign(mix(s, out, done)); done.assign(clamp(done.add(w), 0, 1)); } }); }); }
      return out; })();
  }
  renderShadow(frame) { if (this.hold) return; const { renderer, scene } = frame, rt = this.shadowMap, name = scene.name; this.n++; for (let i = 0; i < CASC.length; i++) { const c = CASC[i]; if (this.force <= 0 && this.n % c.every !== (i === 3 ? 1 : 0) % c.every) continue; this.place(i); scene.name = 'sun ' + i; renderer.setRenderTarget(rt, i); this.cams[i].layers.mask = MASK[i]; renderer.render(scene, this.cams[i]); } if (this.force > 0) this.force--; scene.name = name; this.drawn = true; }
}
