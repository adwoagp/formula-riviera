// Reflections of what is on the screen in wet ground: each wet point looks along its mirrored ray through the last picture.
// What the last picture does not show falls back to the sky.
import * as THREE from 'three/webgpu';
import { Fn, If, Loop, Break, float, int, vec2, vec3, vec4, ivec2, uniform, texture, textureLoad, positionWorld, cameraPosition, normalWorld, normalize, reflect, dot, max, min, abs, clamp, smoothstep, mix, step, floor, renderGroup, interleavedGradientNoise, screenCoordinate, cross, sqrt, cos, sin, roughness, length, fract } from 'three/tsl';
export const seen = { on: uniform(0).setGroup(renderGroup), vp: uniform(new THREE.Matrix4()).setGroup(renderGroup), size: uniform(new THREE.Vector2(1, 1)).setGroup(renderGroup), near: uniform(.06).setGroup(renderGroup), seed: uniform(0).setGroup(renderGroup), color: null, depth: null, blur: null };
const trace = Fn(([rough]) => {
  const P = positionWorld, V = normalize(P.sub(cameraPosition)).toVar(), N0 = normalWorld, n1 = interleavedGradientNoise(screenCoordinate.xy.add(seen.seed.mul(5.588))).toVar(), n2 = fract(n1.mul(43.13).add(seen.seed.mul(.618))).toVar();
  // roughness spreads the rays: long upright streaks at flat angles come out by themselves
  const a = rough.mul(rough), ct = sqrt(float(1).sub(n1).div(a.mul(a).sub(1).mul(n1).add(1)).max(0)), st = sqrt(float(1).sub(ct.mul(ct)).max(0)), ph = n2.mul(6.2832), T = normalize(cross(N0, vec3(.01, 0, 1))), B = cross(N0, T), H = normalize(T.mul(st.mul(cos(ph))).add(B.mul(st.mul(sin(ph)))).add(N0.mul(ct))), R = reflect(V, H).toVar(); R.y.assign(max(R.y, .012));
  const out = vec4(0).toVar(), far = clamp(length(P.sub(cameraPosition)).mul(1.6).add(24), 24, 260), A = seen.vp.mul(vec4(P.add(N0.mul(.03)), 1)).toVar(), E = seen.vp.mul(vec4(P.add(R.mul(far)), 1)).toVar();
  If(E.w.lessThan(.2), () => { E.assign(mix(A, E, A.w.sub(.2).div(A.w.sub(E.w)))); }); const ia = float(1).div(A.w), ie = float(1).div(E.w), pa = A.xy.mul(ia), pe = E.xy.mul(ie), d0 = pe.sub(pa), K = 22, hit = float(-1).toVar(), pt = float(0).toVar();
  // screen position and 1/distance both run evenly along the ray
  const uvAt = t => { const q = pa.add(d0.mul(t)); return vec2(q.x.mul(.5).add(.5), q.y.mul(-.5).add(.5)); }, distAt = t => float(1).div(mix(ia, ie, t)), sceneAt = u => seen.near.div(max(textureLoad(seen.depth, ivec2(u.mul(seen.size))).x, 1e-7));
  Loop({ start: int(0), end: int(K), type: 'int', condition: '<' }, ({ i }) => { const f = float(i).add(n2.mul(.9).add(.25)).div(K), t = f.mul(f).toVar(), u = uvAt(t).toVar(); If(u.x.lessThan(0).or(u.x.greaterThan(1)).or(u.y.lessThan(0)).or(u.y.greaterThan(1)), () => { Break(); }); const r = distAt(t).toVar(), s = sceneAt(u).toVar(), df = r.sub(s); If(df.greaterThan(r.mul(.004)).and(df.lessThan(r.mul(.09).add(.6))), () => { hit.assign(t); Break(); }); pt.assign(t); });
  If(hit.greaterThan(0), () => { const lo = pt.toVar(), hi = hit.toVar(); for (let k = 0; k < 4; k++) { const m = lo.add(hi).mul(.5).toVar(), c = distAt(m).sub(sceneAt(uvAt(m))).greaterThan(0); hi.assign(c.select(m, hi)); lo.assign(c.select(lo, m)); } const u = uvAt(hi).toVar(), e = min(min(u.x, u.x.oneMinus()), min(u.y, u.y.oneMinus()).mul(1.6)), w = smoothstep(0, .06, e); out.assign(vec4(min(texture(seen.color, u).level(0).rgb, vec3(40)), w)); });
  return out;
});
class WetEnvironment extends THREE.EnvironmentNode {
  static get type() { return 'FrWetEnvironment'; }
  setup(builder) { super.setup(builder); const c = builder.context, s = vec4(0).toVar(); If(seen.on.greaterThan(.5).and(roughness.lessThan(.42)), () => { s.assign(trace(roughness)); }); c.radiance.assign(mix(c.radiance, s.rgb, s.a.mul(smoothstep(.42, .24, roughness)))); }
}
/* makes a material mirror the scene where it is smooth enough */
export const mirrors = m => { const base = Object.getPrototypeOf(m).setupEnvironment; m.setupEnvironment = function (b) { const e = base.call(this, b); return e ? new WetEnvironment(e.envNode) : null; }; return m; };
