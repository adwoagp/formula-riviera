// Materials of the cars and the drivers. One material draws all hard parts, one all cloth: the kind of surface is stored in the model (see K in tools/model/kit.mjs), so a whole car needs few drawings.
// (positionGeometry, not positionLocal: that one already contains the place of an instance.) Colour borders are worked out from places or distances, so they stay sharp however near the eye is.
import * as THREE from 'three/webgpu';
import { Fn, If, vec2, vec3, vec4, float, texture, uniform, uniformArray, attribute, positionGeometry, normalGeometry, positionView, positionWorld, normalView, normalViewGeometry, positionViewDirection, positionLocal, positionPrevious, mix, smoothstep, abs, fract, sin, cos, floor, clamp, max, min, step, fwidth, length, normalize, dot, cross, pow, property, atan, sign, exp, select, inverseSqrt, int } from 'three/tsl';
import { wx } from './roadmat.js'; import { steady, live } from './post.js'; import { SCREEN, INK } from './wheelmap.js';
export const nightK = uniform(0); // 1 at night: legends and lamps glow
/* kinds of surface */
export const K = { plain: 0, paint: 1, carbon: 2, satin: 3, label: 4, lens: 5, lamp: 6, foam: 7, rubber: 8, ink: 9, metal: 10, brake: 11, cloth: 12, knit: 13, web: 14, glove: 15 };
const vc = () => attribute('vc', 'vec4'), mt = () => attribute('mt', 'vec4'), ex = () => attribute('ex', 'vec4'), uvA = () => attribute('uv', 'vec2');
/* sharp edge at d = 0: 1 where d > 0 */
const ed = d => { const w = fwidth(d).mul(.75).add(1e-5); return smoothstep(w.negate(), w, d); }, line = (d, w) => { const f = fwidth(d).mul(.75).add(1e-5); return smoothstep(w.add(f), w.sub(f).max(0), abs(d)); };
/* the car seen from above, from the front or from the side, whichever fits the surface: place for patterns that have no uv of their own */
const flatten = p => { const g = normalGeometry; return select(abs(g.y).greaterThan(.7), p.xz, select(abs(g.z).greaterThan(.7), p.xy, p.zy)); };
/* at night the floodlights throw no shadows on the cars: what lies deep inside is dimmed by hand */
const roof = ao => mix(float(1), smoothstep(.03, .62, ao).mul(.90).add(.10), nightK);
const one = (kind, k) => step(abs(kind.sub(k)), .5);
/* carbon cloth, 2 x 2 twill, u in metres: x = which way the thread runs, y = place across the thread -1..1, z = fades before it can shimmer */
const twill = (u, f) => { const q = u.mul(f).toVar(), k = float(1).sub(smoothstep(.22, .75, max(fwidth(q.x), fwidth(q.y)))), t = step(.5, fract(floor(q.x).sub(floor(q.y)).mul(.25).add(.01))), c = fract(q).sub(.5); return vec3(t, mix(c.x, c.y, t).mul(2), k); };
/* directions of u on the surface, seen from the eye: for bumps that follow the cloth or the weave */
const frame = u => { const a = positionView.dFdx(), b = positionView.dFdy(), u1 = u.dFdx(), u2 = u.dFdy(), N = normalViewGeometry, c = cross(b, N), d = cross(N, a), T = c.mul(u1.x).add(d.mul(u2.x)), B = c.mul(u1.y).add(d.mul(u2.y)), s = inverseSqrt(max(max(dot(T, T), dot(B, B)), 1e-20)); return [T.mul(s), B.mul(s)]; };

/* ---- paint scheme ---- */
/* p = place on the car, zone: 0 whole scheme, 1..3 one colour, 4 carbon, 5 helmet (q = place on the head). returns vec4(colour, share of bare carbon) */
const scheme = (p, q, zone, col) => { const z = p.z.negate(), ax = abs(p.x);
  // second colour sweeps over the engine cover and the nose tip, a thin line runs ahead of it
  const h = clamp(float(.96).sub(p.y).div(.6), 0, 1.4), d = z.add(1.02).add(pow(h, 1.35).mul(.62)).negate(), dn = z.sub(2.20).sub(ax.mul(2.4)), b = max(ed(d), ed(dn)), e = max(ed(d.add(.075)).sub(ed(d.add(.038))), ed(dn.add(.075)).sub(ed(dn.add(.040))));
  // below a rising line the carbon stays bare
  const yc = mix(float(.150), .345, smoothstep(-1.0, .60, z)).add(smoothstep(.60, 1.1, z).mul(-.075)).add(smoothstep(1.9, 2.9, z).mul(-.20)), c = ed(yc.sub(p.y));
  let k = mix(mix(col.a, col.b, b), col.c, clamp(e, 0, 1)); k = mix(k, col.a, one(zone, 1)); k = mix(k, col.b, one(zone, 2)); k = mix(k, col.c, one(zone, 3));
  // helmet: bands and a crown
  const y = q.y, hx = abs(q.x), a = atan(q.x, q.z.negate()), wv = cos(a.mul(3)).mul(.010), top = ed(float(.020).sub(hx).add(smoothstep(.02, .12, y).mul(.014))), band = ed(y.sub(.060).sub(wv)).mul(ed(float(.082).sub(y).add(wv))), low = ed(float(-.052).sub(y).add(q.z.mul(.16))); let s = mix(col.b, col.a, ed(hx.sub(.040).add(q.z.mul(.10)).add(y.mul(.10)))); s = mix(s, col.c, band); s = mix(s, col.a, top.mul(ed(y.sub(.075)))); s = mix(s, vec3(.014), low); k = mix(k, s, one(zone, 5));
  return vec4(k, max(c.mul(one(zone, 0)), one(zone, 4))); };

/* ---- all hard parts ---- */
/* o: col { a, b, c }, ink (sheet printed on the steering wheel), labels, lamp, heat (glow of the brake discs), head (place of the helmet inside the part), rig (moves the points), own (fine detail) */
export const hardMat = (res, { col, ink = null, lamp = float(0), heat = null, disc = null, head = vec3(0), team = null, cells = null, rig = null, own = true, coat = true, side = THREE.FrontSide, name = 'hard' }) => {
  const m = coat ? new THREE.MeshPhysicalNodeMaterial({ side }) : new THREE.MeshStandardNodeMaterial({ side }); m.name = name; const id = name + (rig ? 'R' : ''), pr = (t, n) => property(t, 'cm' + id + n), Ro = pr('float', 'Ro'), Me = pr('float', 'Me'), Cc = pr('float', 'Cc'), Cr = pr('float', 'Cr'), Tl = pr('vec2', 'Tl'), Em = pr('vec3', 'Em'), Dr = own && res.drops ? pr('vec3', 'Dr') : null;
  m.colorNode = Fn(() => { const V = vc(), M = mt(), kind = floor(M.z.mul(255).add(.5)).toVar(), p = positionGeometry, u = uvA().toVar(), is = k => one(kind, k), base = V.xyz.mul(V.xyz).toVar(), isP = is(K.paint).toVar(), zone = floor(M.y.mul(16).add(.5));
    const flat = flatten(p), un = mix(u, flat, isP), nz = texture(res.noise, un.mul(7.3)), nf = texture(res.noise, un.mul(61)), wet = smoothstep(0, .3, wx.film).toVar(), tw = twill(mix(u, vec2(p.x.add(p.y), p.z), isP), 420).toVar();
    const cloths = step(11.5, kind).toVar(); Ro.assign(mix(M.x, .92, cloths)); Me.assign(M.y.mul(isP.oneMinus()).mul(cloths.oneMinus())); if (team) { const i = floor(M.x.mul(8).add(.5)), t = k => one(i, k); base.assign(mix(base, col.a.mul(t(0).mul(.6).add(t(4))).add(col.b.mul(t(1).add(t(5).mul(.8)))).add(t(2).mul(.015)).add(t(3).mul(.48)).add(t(6).mul(.6)).add(t(7).mul(.1)), cloths)); } Cc.assign(0); Cr.assign(.06); Tl.assign(vec2(0)); Em.assign(vec3(0));
    // paint, bare carbon below it
    const L = scheme(p, p.sub(head), zone, col).toVar(), carb = max(is(K.carbon), isP.mul(L.w)).toVar(), sat = is(K.satin).toVar(), pt = isP.mul(L.w.oneMinus()).toVar(); const cw = tw;
    { const q = L.xyz, mx = max(max(q.x, q.y), q.z).add(1e-4), st = mx.sub(min(min(q.x, q.y), q.z)).div(mx), nv = clamp(dot(normalViewGeometry, positionViewDirection), 0, 1); base.assign(mix(base, q.mul(mix(float(1), nv.mul(.45).add(.55), st.mul(.8))), pt)); } base.assign(mix(base, vec3(.0215, .022, .0235), isP.mul(L.w)));
    // names and numbers: a field of the sheet, dark or white ink, whatever stands out
    if (cells) { const X = ex(), t = floor(X.z.mul(8).add(.5)).toVar(), st = X.xy.mul(5).sub(2).toVar(), i = select(t.lessThan(1.5), cells.x, select(t.lessThan(2.5), cells.y, select(t.lessThan(3.5), cells.z, cells.w))).toVar(), row = floor(i.div(4).add(.01)), c2 = vec2(i.sub(row.mul(4)).add(st.x).div(4), row.add(1).sub(st.y).div(16)).toVar(), f = clamp(max(fwidth(st.x).mul(1024), fwidth(st.y).mul(128)).mul(.6), .10, .5), k = smoothstep(f.negate().add(.5), f.add(.5), texture(res.names, c2).x), on = k.mul(step(.5, t)).mul(step(0, st.x)).mul(step(st.x, 1)).mul(step(.01, st.y)).mul(step(st.y, .99)).mul(pt).toVar(); base.assign(mix(base, mix(vec3(.80, .80, .78), vec3(.010), step(.17, dot(L.xyz, vec3(.25, .6, .15)))), on)); }
    const wv = cw.x.mul(2).sub(1).mul(cw.z); base.mulAssign(wv.mul(mix(float(0), .30, carb)).add(wv.mul(sat).mul(.12)).add(1)); Tl.assign(mix(vec2(cw.y, .55), vec2(-.55, cw.y).negate(), cw.x).mul(cw.z).mul(carb.mul(.13).add(sat.mul(.05)))); Ro.assign(mix(Ro, .38, max(pt, carb))); Cc.assign(max(pt.mul(.78), carb.mul(.50))); Cr.assign(mix(float(.045), .13, carb));
    // dirt: crumbs of rubber and brake dust where the air hits the car, a thin haze low down
    { const hit = smoothstep(.15, .75, normalGeometry.z.negate()).mul(.8).add(smoothstep(.42, .10, p.y).mul(.35)).mul(max(pt, max(carb, sat))), sp = smoothstep(.66, .74, nf.x.mul(.7).add(nz.x.mul(.3))).mul(hit); base.assign(mix(base, vec3(.022, .021, .020), sp.mul(.85))); Ro.addAssign(sp.mul(.35)); Cc.mulAssign(sp.mul(-.9).add(1)); base.mulAssign(hit.mul(nz.y).mul(-.16).add(1)); }
    // foam, rubber: fine grain
    const fo = is(K.foam), ru = is(K.rubber); { const fk = float(1).sub(smoothstep(.4, 1.6, fwidth(u.x).add(fwidth(u.y)).mul(2600))), wvf = sin(u.x.mul(2600)).mul(sin(u.y.mul(2600))).mul(fk).mul(fo); base.mulAssign(nz.x.sub(.5).mul(fo.mul(.16).add(ru.mul(.25))).add(1).mul(wvf.mul(.22).add(1)).mul(nf.y.sub(.5).mul(ru.mul(.3)).add(1))); Tl.addAssign(vec2(cos(u.x.mul(2600)), cos(u.y.mul(2600))).mul(fk).mul(fo).mul(.16)); }
    if (own) { // little diamonds on the grips
      const g = u.mul(520), a = sin(g.x.add(g.y)), b = sin(g.x.sub(g.y)), f = float(1).sub(smoothstep(.5, 1.6, fwidth(g.x).add(fwidth(g.y)))).mul(ru); Tl.addAssign(vec2(a.add(b), a.sub(b)).mul(.16).mul(f)); Ro.addAssign(a.mul(b).mul(.10).mul(f)); }
    // smooth lens, rear lamp, brake disc
    const le = is(K.lens); Cc.assign(max(Cc, le)); Cr.assign(mix(Cr, .03, le)); const la = is(K.lamp), cell = smoothstep(.5, .12, max(abs(fract(u.x).sub(.5)), abs(fract(u.y).sub(.5)))); Em.addAssign(vec3(5.5, .10, .05).mul(mix(1.6, .12, nightK)).mul(cell).mul(lamp).mul(la));
    if (heat !== null) { const br = is(K.brake), r = u.x, hole = smoothstep(.17, .11, length(vec2(fract(u.y.mul(44).add(floor(r.mul(9)).mul(.5))).sub(.5), fract(r.mul(9)).sub(.5)))); base.mulAssign(hole.mul(br).mul(-.75).add(1)); const t = heat.mul(smoothstep(.52, .90, r)).mul(nz.x.mul(.5).add(.75)); Em.addAssign(vec3(3.2, .52, .05).mul(t.mul(t)).add(vec3(1.2, .9, .3).mul(smoothstep(.75, 1.2, t))).mul(br).mul(mix(.55, .16, nightK))); }
    // wheel cover: a picture that is fixed to it, blurred to rings when it turns fast
    if (disc) { const s = is(K.ink), sx = sign(p.x).negate(), q = u.sub(.5).mul(.5 / .245).mul(vec2(sx, 1)).toVar(), r = length(q), k = mix(texture(disc.map.map, q.mul(.5).add(.5)), texture(disc.map.ring, vec2(r, .5)), disc.fast).toVar(), l = r.mul(.245), sh = mix(vec3(.017), vec3(.010), smoothstep(.10, .14, l)); base.assign(mix(base, mix(mix(sh, col.a, k.x), vec3(.62), k.w), s)); Ro.assign(mix(Ro, .40, s)); Cc.assign(max(Cc, s.mul(.5))); Cr.assign(mix(Cr, .20, s)); Tl.addAssign(k.yz.sub(.502).mul(vec2(sx, 1)).mul(2).mul(s).mul(disc.fast.oneMinus())); const b = is(K.metal).mul(step(.170, length(p.yz))).mul(step(length(p.yz), .2225)).mul(step(0, p.x)); base.mulAssign(b.mul(disc.fast).mul(-.8).add(1)); }
    // stickers and plates
    if (res.labels) { const s = is(K.label), k = texture(res.labels, u); base.assign(mix(base, k.xyz, s)); Ro.assign(mix(Ro, .42, s)); }
    // words printed on the steering wheel
    if (ink) { const w = p.xy.sub(vec2(INK.x, INK.y)).div(vec2(INK.w, INK.h)), k = texture(ink, vec2(w.x, w.y.oneMinus())).bias(-.6), on = k.w.mul(ex().w).mul(smoothstep(.6, .85, normalGeometry.z)).toVar(); base.assign(mix(base, k.xyz.div(max(k.w, .05)).mul(.85), on)); Tl.mulAssign(on.oneMinus()); Ro.assign(mix(Ro, .5, on)); Em.addAssign(k.xyz.mul(on).mul(nightK).mul(.0024)); }
    // rain: everything open to the sky gets darker and shines
    const open = wet.mul(smoothstep(.35, .8, V.w)); base.mulAssign(open.mul(max(fo, ru)).mul(-.45).add(1)); Ro.assign(mix(Ro, Ro.mul(.45), open)); Cc.assign(max(Cc, open.mul(.8)));
    if (Dr) { Dr.assign(vec3(0)); If(wx.film.greaterThan(.02), () => { const run = wx.time.mul(vec2(0, .02)), k = texture(res.drops, flat.div(.09).add(run.mul(step(.7, abs(normalGeometry.y)).oneMinus()))).toVar(), far = float(1).sub(smoothstep(.0012, .0045, fwidth(flat.x).add(fwidth(flat.y)))), on = open.mul(far).mul(k.z).mul(max(pt, max(max(carb, sat), max(le, is(K.metal))))); Dr.assign(vec3(k.xy.sub(.5).mul(2).mul(on), on)); Ro.assign(mix(Ro, .12, on)); Cr.assign(mix(Cr, .03, on)); Cc.assign(max(Cc, on)); }); }
    base.mulAssign(roof(V.w)); Cc.mulAssign(roof(V.w)); return vec4(base, 1); })();
  const wetN = n => { if (!Dr) return n; const [T, B] = frame(flatten(positionGeometry)); return n.add(T.mul(Dr.x)).add(B.mul(Dr.y)); }; m.normalNode = Fn(() => { const [T, B] = frame(uvA()), n = normalViewGeometry.add(T.mul(Tl.x)).add(B.mul(Tl.y)); return normalize(coat ? n : wetN(n)); })();
  if (coat) { if (side !== THREE.DoubleSide) m.clearcoatNormalNode = Dr ? Fn(() => normalize(wetN(normalViewGeometry)))() : normalViewGeometry; m.clearcoatNode = Cc; m.clearcoatRoughnessNode = Cr; } m.roughnessNode = Ro; m.metalnessNode = Me; m.aoNode = vc().w; m.emissiveNode = Em; if (rig) m.positionNode = rig; return m; };

/* ---- cloth: racing suit, gloves, knit cuffs, belts ---- */
/* tint: list of 8 colours, see cloth() in tools/model/mats.mjs. ex: distance to the border of two colours, distance to the next seam (both .5 + metres / .04), metres along the seam, 1 = printed palm side */
export const clothMat = (res, { tint, rig = null, own = true, name = 'cloth' }) => {
  const m = new THREE.MeshStandardNodeMaterial({ metalness: 0, side: THREE.FrontSide }); m.name = name; const id = name + (rig ? 'R' : ''), Tl = property('vec2', 'cl' + id + 'Tl'), Ro = property('float', 'cl' + id + 'Ro');
  m.colorNode = Fn(() => { const V = vc(), M = mt(), X = ex(), kind = floor(M.z.mul(255).add(.5)).toVar(), u = uvA().toVar(), is = k => one(kind, k), sel = x => tint.element(int(floor(x.mul(8).add(.5)))), wet = smoothstep(0, .3, wx.film);
    const hard = step(kind, 11.5).toVar(), d = X.x.sub(.5).mul(.04), e = X.y.sub(.5).mul(.04).toVar(), al = X.z, px = max(length(positionView.dFdx()), length(positionView.dFdy())), real = smoothstep(4.0, 2.4, max(abs(e.dFdx()), abs(e.dFdy())).div(px)).toVar(), c = mix(sel(M.x), sel(M.y), ed(d)).toVar(); c.assign(mix(c, V.xyz.mul(V.xyz), hard));
    const n = texture(res.noise, u.mul(5.5)), n2 = texture(res.noise, u.mul(23)), n3 = texture(res.noise, u.mul(90)); Ro.assign(mix(float(.92), M.x, hard)); Tl.assign(vec2(0)); const soft = hard.oneMinus();
    // weave, knit ribs, belt pattern
    const far = float(1).sub(smoothstep(.4, 1.5, fwidth(u.x).add(fwidth(u.y)).mul(5200))), wv = sin(u.x.mul(5200)).mul(sin(u.y.mul(5200))).mul(far), kn = is(K.knit), rb = sin(u.x.mul(1900)), rf = float(1).sub(smoothstep(.5, 1.6, fwidth(u.x).mul(1900))), wb = is(K.web), wf = float(1).sub(smoothstep(.5, 1.7, fwidth(u.x).add(fwidth(u.y)).mul(1500))), dg = sin(u.x.mul(1500).add(u.y.mul(1500)));
    c.mulAssign(n.x.mul(.16).add(n2.x.mul(.08)).add(.88).mul(wv.mul(.12).add(1)).sub(1).mul(soft).add(1)); c.mulAssign(rb.mul(rf).mul(kn).mul(.35).add(1).mul(dg.mul(wf).mul(wb).mul(.25).add(1))); Tl.addAssign(vec2(cos(u.x.mul(1900)).mul(rf).mul(.45).mul(kn), 0)); Tl.addAssign(n2.xy.sub(.5).mul(.11).add(n3.xy.sub(.5).mul(.12)).mul(soft)); Tl.addAssign(vec2(cos(u.x.mul(5200)), cos(u.y.mul(5200))).mul(far).mul(.10).mul(soft));
    // seams: a furrow with stitches on both sides
    const sm = soft.mul(kn.oneMinus()).mul(wb.oneMinus()).mul(real), fur = line(e, float(.00045)), near = float(1).sub(smoothstep(.0003, .0011, fwidth(e))), st = smoothstep(.0002, -.0002, abs(abs(e).sub(.0017)).sub(.00038)).mul(step(.32, fract(al.mul(310)))).mul(near); c.mulAssign(fur.mul(-.62).mul(sm).add(1)); c.assign(mix(c, mix(vec3(.62, .62, .60), vec3(.05), step(.25, dot(c, vec3(.33)))), st.mul(sm).mul(.75))); Tl.addAssign(vec2(0, smoothstep(.0030, .0006, abs(e)).mul(sign(e)).mul(.30).mul(near).mul(sm)));
    if (name === 'arms') {
      // Printed piping at the padded panel edges and paired marks on the gauntlet.
      // The glove UVs are in metres across and along the forearm at rest.
      const glove = is(K.glove), across = u.x, along = u.y;
      const v = along.add(abs(across.sub(.004)).mul(.36));
      const mark = max(line(v.add(.021),float(.0022)),line(v.add(.013),float(.0012)))
        .mul(ed(float(.017).sub(abs(across.sub(.004))))).mul(ed(d));
      const band = line(along.sub(.028),float(.0075));
      // Keep the thumb piping off the broad, nearly flat knuckle pad.
      const thumbEdge = line(d.add(.0016),float(.00078)).mul(smoothstep(.006,-.004,across));
      const trim = max(thumbEdge,line(along.sub(.016),float(.0012)));
      const piping = max(trim,mark).mul(X.w.oneMinus());
      c.assign(mix(c,sel(float(.5)),band.mul(glove)));
      c.assign(mix(c,vec3(.78,.79,.78),piping.mul(glove)));
      Ro.assign(mix(Ro,float(.63),glove.mul(max(piping,band))));
    }
    // printed grip on the palm side of the gloves
    if (own) { const g = u.mul(290), q = vec2(g.x.add(floor(g.y).mul(.5)), g.y), dt = smoothstep(.36, .28, length(fract(q).sub(.5))), f = float(1).sub(smoothstep(.35, 1.1, fwidth(g.x).add(fwidth(g.y)))), on = X.w.mul(is(K.glove)).mul(ed(d.negate().add(.0035)).oneMinus().max(0)); const k = X.w.mul(is(K.glove)); c.assign(mix(c, mix(c, vec3(.18, .18, .185), dt.mul(f)), k)); Ro.assign(mix(Ro, mix(Ro, .45, dt.mul(f)), k)); }
    const open = wet.mul(smoothstep(.3, .8, V.w)); c.mulAssign(open.mul(-.42).add(1)); Ro.assign(mix(Ro, Ro.mul(.62), open)); { const f = pow(float(1).sub(clamp(dot(normalViewGeometry, positionViewDirection), 0, 1)), 3).mul(soft); c.addAssign(c.mul(.55).add(.020).mul(f)); } return vec4(c.mul(roof(V.w)), 1); })();
  m.normalNode = Fn(() => { const [T, B] = frame(uvA()); return normalize(normalViewGeometry.add(T.mul(Tl.x)).add(B.mul(Tl.y))); })(); m.roughnessNode = Ro; m.metalnessNode = mt().y.mul(step(mt().z.mul(255), 11.5)); m.aoNode = vc().w.mul(.955).add(.045); if (rig) m.positionNode = rig; return m; };

/* ---- tyres ---- */
export const tyreCols = { S: [.80, .03, .02], M: [.85, .55, .03], H: [.8, .8, .78], I: [.03, .42, .10], W: [.03, .18, .75] };
/* worn tread in the middle, clean shoulders, side walls with their lettering. spin = angle, fast 0..1, groove = rain pattern 0..2 */
export const tyreMat = (res, { spin, fast, groove, tint = vec3(.80, .03, .02), inner = float(1), rig = null }) => { const m = new THREE.MeshPhysicalNodeMaterial({ metalness: 0 }); m.name = 'tyre'; const p = positionGeometry, r = length(p.yz), a = atan(p.y, p.z).sub(spin), rough = property('float', 'tyR' + (rig ? 'R' : '')), tl = property('vec2', 'tyT' + (rig ? 'R' : '')), dq = vec2(p.z.mul(sign(p.x)).negate(), p.y);
  m.colorNode = Fn(() => { const ax = abs(p.x), w = uvA().x.sub(.5).abs().mul(2), t = smoothstep(.340, .352, r), u = vec2(a.mul(.36).mul(1.7), p.x.mul(2.1)), g = mix(texture(res.noise, u), texture(res.noise, vec2(.37, p.x.mul(2.1))), fast), g2 = mix(texture(res.noise, u.mul(6.3)), texture(res.noise, vec2(.13, p.x.mul(13))), fast), worn = float(1).sub(smoothstep(.66, .86, w.add(g.x.sub(.5).mul(.13)))); const c = mix(vec3(.0125), vec3(.026, .0255, .0245), worn).mul(g.x.sub(.5).mul(.5).add(1)).mul(g2.x.sub(.5).mul(.5).add(1)).toVar(); rough.assign(mix(float(.58), mix(float(.72), .92, worn), t));
    If(groove.greaterThan(.5), () => { const v = fract(a.mul(groove.greaterThan(1.5).select(5.4, 6.8)).add(ax.mul(9)).add(step(0, p.x).mul(.5))), wd = groove.greaterThan(1.5).select(.17, .11), gr = smoothstep(wd, wd.mul(.6), abs(v.sub(.5))).mul(step(ax, .13)), rib = smoothstep(.0065, .0045, abs(fract(p.x.div(.062)).sub(.5)).mul(.062)).mul(groove.greaterThan(1.5).select(1, .6)), k = mix(max(gr, rib), max(wd.mul(1.6).mul(step(ax, .13)), rib), fast).mul(t); c.mulAssign(mix(float(1), .22, k)); });
    // side wall: name of the maker in the colour of the rubber, raised letters
    const q = vec2(p.z.mul(sign(p.x)).negate(), p.y).div(.352).toVar(), k = mix(texture(res.tyre.map, q.mul(.5).add(.5)), texture(res.tyre.ring, vec2(length(q), .5)), fast).toVar(), dirt = g.x.sub(.5).mul(.35).add(1), wall = mix(vec3(.0165, .0163, .016).mul(dirt), tint, k.x.mul(step(0, p.x.mul(inner)).mul(.82).add(.0))); rough.assign(mix(mix(float(.66), .50, k.x), rough, t)); tl.assign(k.yz.sub(.502).mul(2.2).mul(t.oneMinus()).mul(fast.oneMinus()));
    const wet = smoothstep(0, .3, wx.film); rough.mulAssign(mix(float(1), .55, wet)); return vec4(mix(wall, c, t).mul(roof(vc().w)), 1); })(); m.normalNode = Fn(() => { const [T, B] = frame(dq); return normalize(normalViewGeometry.add(T.mul(tl.x)).add(B.mul(tl.y))); })(); m.roughnessNode = rough; m.aoNode = vc().w; if (rig) m.positionNode = rig; return m; };

/* ---- glass, lamps, display ---- */
export const ledMat = lit => { const m = new THREE.MeshPhysicalNodeMaterial({ roughness: .2, clearcoat: 1, clearcoatRoughness: .05 }); m.colorNode = vec4(.02, .022, .025, 1); const i = floor(ex().x.mul(32).add(.5)).sub(1), col = i.lessThan(4.5).select(vec3(0, .9, .06), i.lessThan(9.5).select(vec3(1, .02, .008), vec3(.03, .08, 1))), on = step(i.add(.5), lit).mul(step(i, 14.5)); m.emissiveNode = Fn(() => col.mul(on).mul(mix(2.4, .055, nightK)).mul(pow(max(normalGeometry.z, 0), 2).mul(.8).add(.3)))(); m.mrtNode = live(); return m; };
/* the display lies behind glass: its picture glows, the sky mirrors faintly in it */
export const screenMat = map => { const m = new THREE.MeshPhysicalNodeMaterial({ roughness: .16, clearcoat: 0, specularIntensity: .55 }); m.colorNode = vec4(.004, .004, .005, 1); m.emissiveNode = Fn(() => texture(map, steady(uvA())).bias(-.5).xyz.mul(mix(1.9, .021, nightK)))(); m.mrtNode = live(); return m; };
