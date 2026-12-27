// What the tarmac looks like: stones, paving lanes with sealed joints, repairs, rubber on the racing line, crumbs beside it, worn white lines, and water.
import * as THREE from 'three/webgpu';
import { Fn, vec2, vec3, vec4, float, texture, uniform, attribute, positionWorld, positionView, mix, smoothstep, normalize, abs, fract, sin, cos, dot, floor, clamp, max, min, normalWorldGeometry, cameraViewMatrix, pow, exp, length, step, fwidth, property, If } from 'three/tsl';

export const wx = { film: uniform(0), pud: uniform(0), line: uniform(0), rain: uniform(0), time: uniform(0) }; // weather as the materials see it
/* world normal of a level surface with texture slopes t.xy, back in view space */
export const levelNormal = (sl) => cameraViewMatrix.transformDirection(normalize(normalWorldGeometry.add(vec3(sl.x, 0, sl.y))));

export const roadMaterial = ({ asph, noise, puddles, L, side = -1, gridOff = 3.2 }) => { // side, off: where the first grid place is
  const m = new THREE.MeshPhysicalNodeMaterial({ metalness: 0 }); m.name = 'road'; m.userData.ground = true;
  const sl = attribute('sl', 'vec2'), ex = attribute('ex', 'vec4'), P = positionWorld.xz, S = sl.x, lat = sl.y, dist = length(positionView);
  const near = smoothstep(60, 12, dist), N = (u) => texture(noise, u);
  const rough = property('float', 'rdRough'), slope = property('vec2', 'rdSlope'), wet = property('float', 'rdWet');
  m.colorNode = Fn(() => {
    const u = P.div(1.6), u2 = vec2(P.x.mul(.809).sub(P.y.mul(.588)), P.x.mul(.588).add(P.y.mul(.809))).div(2.27).add(.37), n0 = N(P.div(23)).toVar(), n1 = N(P.div(3.7)).toVar(), n2 = N(vec2(S.div(61), lat.div(9))).toVar();
    // two copies of the stone pattern, turned against each other, chosen by soft noise: no visible repeat
    const pick = smoothstep(.42, .58, n1.x).toVar(), a = mix(texture(asph.map, u), texture(asph.map, u2), pick).toVar(), ns = mix(texture(asph.nor, u).xy, texture(asph.nor, u2).xy, pick).mul(2).sub(1).toVar();
    const c = a.x.mul(a.x).div(2.6).toVar(), ro = a.y.toVar(), h = a.z;
    // paving lanes: each strip and each day's work has its own shade; the joints are sealed with bitumen
    const lw = float(3.9), wob = n2.y.sub(.5).mul(.10), lx = lat.add(wob).div(lw).add(.37).toVar(), li = floor(lx), jl = min(fract(lx), fract(lx).oneMinus()).mul(lw).toVar(), day = float(173), dx = S.add(li.mul(47)).div(day).toVar(), di = floor(dx), jd = min(fract(dx), fract(dx).oneMinus()).mul(day);
    const tone = fract(sin(li.mul(12.9).add(di.mul(78.2))).mul(43758.5)).toVar(); c.mulAssign(tone.mul(.30).add(.85)); c.mulAssign(n0.x.sub(.5).mul(.55).add(1)); c.mulAssign(n1.w.sub(.5).mul(.30).add(1));
    const seam = max(smoothstep(.045, .018, jl).mul(smoothstep(.36, .5, n2.z.add(.08))), smoothstep(.05, .02, jd)).toVar();
    // repairs: rectangles of younger, darker tarmac
    const px = S.div(31), pi = floor(px), pr = fract(sin(pi.mul(91.7)).mul(9631.7)), pc = fract(pr.mul(57.3)).mul(7).sub(3.5), pw = fract(pr.mul(113.1)).mul(1.3).add(.7), pl = fract(pr.mul(31.7)).mul(.30).add(.10), inP = smoothstep(.02, -.02, abs(lat.sub(pc)).sub(pw)).mul(smoothstep(.0012, -.0012, abs(fract(px).sub(.5)).sub(pl))).mul(step(.80, pr)).toVar(), rim = smoothstep(.04, .0, abs(abs(lat.sub(pc)).sub(pw))).mul(step(.80, pr)).mul(step(abs(fract(px).sub(.5)), pl.add(.001)));
    c.assign(mix(c, c.mul(.66), inP)); c.assign(mix(c, .016, max(seam, rim.mul(.8)).mul(.92))); ro.assign(mix(ro, .74, max(seam, rim).mul(.8))); ns.mulAssign(max(seam, rim).mul(.7).oneMinus());
    // rubber: two wheel tracks on the usual line, streaky along the road, strongest where cars brake and push
    const d = ex.z, rb = ex.w, st = N(vec2(S.div(38), d.mul(.55))).x.sub(.5).add(N(vec2(S.div(9), d.mul(1.9))).y.sub(.5).mul(.6)), track = exp(abs(abs(d).sub(.78)).div(-.42)).mul(.62).add(exp(d.mul(d).div(-1.9)).mul(.55)), r = clamp(track.mul(rb.mul(1.0).add(.46)).mul(st.mul(1.5).add(1)), 0, 1).toVar();
    // black marks of locked and spinning wheels
    const sk = N(vec2(S.div(140), floor(d.add(30).mul(4.6)).mul(.173))), mark = smoothstep(mix(float(.72), .54, rb), mix(float(.80), .64, rb), sk.x).mul(rb.mul(1.1).add(.10).min(1)).mul(smoothstep(3.9, 1.4, abs(d))).mul(smoothstep(.0, .16, fract(d.add(30).mul(4.6)))).mul(smoothstep(1., .84, fract(d.add(30).mul(4.6)))).mul(.80); r.assign(max(r, mark));
    c.mulAssign(mix(float(1.06), n1.y.mul(.34).add(1.08), smoothstep(1.5, 3.6, abs(d)))); c.assign(mix(c, c.mul(.24).add(.0055), r.mul(.92))); ro.assign(mix(ro, .60, r.mul(.75))); ns.mulAssign(r.mul(.45).oneMinus());
    // crumbs of rubber and grit that gather beside the line, dust towards the edge
    const off = smoothstep(1.7, 2.7, abs(d)).mul(smoothstep(6.5, 3.4, abs(d))).mul(rb.mul(.8).add(.2)), cr = N(P.mul(1.9)), cb = smoothstep(.70, .76, cr.z).mul(off).mul(near); c.assign(mix(c, .018, cb.mul(.85)));
    const edge = min(ex.x, ex.y).toVar(), dust = smoothstep(1.6, .1, edge).mul(n1.y.mul(.8).add(.2)); c.assign(mix(c, .15, dust.mul(.20)));
    // white line, worn and scuffed
    const fw = fwidth(edge).mul(.7).add(.002), lin = smoothstep(fw.negate(), fw, edge.sub(.02)).mul(smoothstep(fw, fw.negate(), edge.sub(.15))), worn = smoothstep(.26, .50, a.z.mul(.55).add(n1.z.mul(.35)).add(n0.y.mul(.25))), wl = lin.mul(mix(.55, .95, worn)).toVar();
    // start line and grid places
    const sb = S.greaterThan(L * .5).select(S.sub(L), S).toVar(), aw = fwidth(S).mul(.7).add(.004), al = fwidth(lat).mul(.7).add(.003), stripe = (v, a, b, w) => smoothstep(w.negate(), w, v.sub(a)).mul(smoothstep(w, w.negate(), v.sub(b))), start = stripe(sb, -.25, .25, aw), gi = floor(sb.negate().sub(9 - 3.0).div(8)), gs = sb.negate().sub(9 - 3.0).sub(gi.mul(8)), odd = gi.mod(2), gl = lat.sub(mix(float(side * gridOff), float(-side * gridOff), odd)), box = max(stripe(gs, 0, .14, aw).mul(stripe(gl, -1.25, 1.25, al)), stripe(gs, 0, 1.6, aw).mul(max(stripe(gl, -1.25, -1.13, al), stripe(gl, 1.13, 1.25, al)))).mul(step(0, gi)).mul(step(gi, 19.5));
    const paint = max(wl, max(start, box).mul(mix(.45, .92, worn))).toVar(); const col = mix(vec3(c).mul(vec3(1.0, .985, .965)), vec3(.60, .60, .585).mul(mix(.62, 1, worn)), paint).toVar(); ro.assign(mix(ro, .50, paint)); ns.mulAssign(paint.mul(.6).oneMinus());
    // water: the film fills the hollows between the stones first, then stands in puddles
    const dry = wx.line.mul(smoothstep(1.7, .7, abs(d))).mul(.94).oneMinus(), film = wx.film.mul(dry).toVar(), pd = max(texture(puddles, vec2(S.div(L), lat.add(10).div(20))).x.sub(wx.pud.oneMinus().mul(.75)), 0).mul(smoothstep(.0, .06, wx.pud)).toVar();
    const fill = smoothstep(h.sub(.10), h.add(.28), film.mul(1.05).add(pd.mul(2.4)).add(n1.x.sub(.5).mul(.22)).sub(.02)).toVar(); wet.assign(max(fill, smoothstep(.03, .22, pd))); const damp = smoothstep(.0, .22, film);
    col.mulAssign(mix(float(1), .52, damp)); ro.assign(mix(ro, ro.mul(.62), damp)); ro.assign(mix(ro, mix(.16, .035, smoothstep(.05, .3, pd)), wet)); ns.mulAssign(mix(float(1), .10, wet));
    // rings where drops fall into the water
    slope.assign(ns.mul(mix(.35, 1, near))); If(wx.rain.greaterThan(.02).and(dist.lessThan(26)), () => { for (const [sz, k] of [[.31, 0], [.47, 5.3]]) { const q = P.div(sz).add(k), i = floor(q), h = fract(sin(vec3(dot(i, vec2(127.1, 311.7)), dot(i, vec2(269.5, 183.3)), dot(i, vec2(419.2, 371.9)))).mul(43758.5)).toVar(), ph = fract(wx.time.mul(1.55).add(h.x)).toVar(), e = fract(q).sub(.5).sub(h.yz.sub(.5).mul(.5)).toVar(), r = length(e).add(1e-4).toVar(), w = r.sub(ph.mul(.44)).toVar(); slope.addAssign(e.div(r).mul(sin(w.mul(70)).mul(smoothstep(.085, 0, abs(w))).mul(ph.oneMinus()).mul(wx.rain.min(1)).mul(wet).mul(smoothstep(26, 9, dist)).mul(.20))); } });
    rough.assign(ro); return vec4(col, 1);
  })();
  m.normalNode = Fn(() => levelNormal(vec2(slope.x, slope.y.negate())))(); m.roughnessNode = rough; m.specularIntensityNode = Fn(() => smoothstep(.62, .34, rough).mul(.58).add(.42))(); // dry stones shade each other: far less sheen at flat angles than a smooth surface
  return m;
};
