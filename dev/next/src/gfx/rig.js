// Moves the pieces of a car on the graphics card: wheels with steering and springs, steering wheel, rear flap, and what is bent or missing after a crash.
// Every point of the model knows its piece (see PIECE in tools/model/list.mjs); every car has one block of numbers. So the whole field is drawn in two goes, and the points know where they were in the last picture.
import * as THREE from 'three/webgpu';
import { Fn, vec3, vec4, mat3, mat4, float, uniformArray, attribute, positionGeometry, normalGeometry, normalLocal, positionPrevious, instanceIndex, floor, step, abs, sin, cos, mix, max, select, int, clamp } from 'three/tsl';
/* numbers per car (each a vec4): 0..3 body, 4..7 place of the whole car (columns), 8: angle of the front wheels, of the steering wheel, flap 0..1, lamp; 9: height of the four wheels; 10: turn of front and rear wheels, blur 0..1, heat; 11: front wing left, right, rear wing (0, .5, 1), team; 12: lean of the four wheels (9 = gone); 13, 14: colours a, b; 15: which names and number it carries */
export const N = 16; /* colours and names of every car, for the parts that fly away: me, and rivals by number */
export const paints = { me: { a: new THREE.Color('#a8120c'), b: new THREE.Color('#e9e6df'), n: [0, 5] }, rivals: [] }; export class Cars {
  constructor(n) { this.n = n; const mk = () => uniformArray(Array.from({ length: n * N }, () => new THREE.Vector4(0, 0, 0, 0))); this.now = mk(); this.old = mk(); for (let i = 0; i < n; i++) for (const u of [this.now, this.old]) { const a = u.array; a[i * N].x = a[i * N + 1].y = a[i * N + 2].z = a[i * N + 3].w = a[i * N + 4].x = a[i * N + 5].y = a[i * N + 6].z = a[i * N + 7].w = 1; } }
  /* call once per picture before the new values are written */
  step() { const a = this.now.array, b = this.old.array; for (let i = 0; i < a.length; i++) b[i].copy(a[i]); }
  at(i, k) { return this.now.array[i * N + k]; }
  mat(i, k, m) { const a = this.now.array, e = m.elements; for (let c = 0; c < 4; c++) a[i * N + k + c].set(e[c * 4], e[c * 4 + 1], e[c * 4 + 2], e[c * 4 + 3]); }
}
const rotX = (p, c, s) => vec3(p.x, p.y.mul(c).sub(p.z.mul(s)), p.y.mul(s).add(p.z.mul(c))), rotY = (p, c, s) => vec3(p.x.mul(c).add(p.z.mul(s)), p.y, p.z.mul(c).sub(p.x.mul(s))), rotZ = (p, c, s) => vec3(p.x.mul(c).sub(p.y.mul(s)), p.x.mul(s).add(p.y.mul(c)), p.z);
/* md: nodes of the model. index: which car (node). whole: also puts the car into the world */
export const rig = (cars, nodes, { index = int(instanceIndex), whole = true, shade = false } = {}) => Fn(() => {
  const M = attribute('mt', 'vec4'), pc = floor(M.w.mul(255).add(.5)).toVar(), is = (a, b = a) => step(a - .5, pc).mul(step(pc, b + .5)), hubPc = is(7, 10).add(is(14, 17)).toVar(), w = select(pc.greaterThan(13.5), pc.sub(14), pc.sub(7)).clamp(0, 3).toVar(), front = step(w, 1.5), right = w.sub(floor(w.div(2)).mul(2)), sd = right.mul(2).sub(1);
  const H = uniformArray(nodes.hub.map((h, i) => new THREE.Vector4(...h, nodes.bend[i]))), h = H.element(int(w)), S = vec3(...nodes.steer), ct = Math.cos(nodes.steerTilt), st = Math.sin(nodes.steerTilt), [hy, hz] = nodes.hinge;
  const move = (U, p0, n0) => { const base = index.mul(N), g = k => U.element(base.add(k)), a8 = g(8), a11 = g(11).toVar(), p = p0.toVar(), n = n0 ? n0.toVar() : null; const pick = v => { const q = v.toVar(); return select(w.lessThan(.5), q.x, select(w.lessThan(1.5), q.y, select(w.lessThan(2.5), q.z, q.w))); };
    // steering wheel with the hands
    { const k = is(11), c = cos(a8.y), s = sin(a8.y), T = v => { const q = rotX(v, ct, st), r = rotZ(q, c, s); return rotX(r, ct, -st); }; p.assign(mix(p, T(p.sub(S)).add(S), k)); if (n) n.assign(mix(n, T(n), k)); }
    // flap of the rear wing
    { const k = is(6), an = a8.z.mul(.48), c = cos(an), s = sin(an), o = vec3(0, hy, hz); p.assign(mix(p, rotX(p.sub(o), c, s).add(o), k)); if (n) n.assign(mix(n, rotX(n, c, s), k)); }
    // bent and lost wings
    { const l = is(3, 4), r = is(1, 2), d = l.mul(a11.x).add(r.mul(a11.y)).toVar(), out = is(2).add(is(4)), an = step(.4, d).mul(-.11), c = cos(an), s = sin(an), o = vec3(0, .15, -2.62), q = rotX(p.sub(o), c, s).add(o).toVar(); q.y.subAssign(step(.4, d).mul(abs(p.x)).mul(.05)); p.assign(mix(p, q, l.add(r))); const e = is(5).mul(step(.4, a11.z)), cz = cos(.07), sz = sin(.07), oz = vec3(0, .5, 2.2), z = rotX(rotZ(p.sub(oz), cz, sz), cos(.10), sin(.10)).add(oz); p.assign(mix(p, z, e)); const gone = max(max(l.add(r).mul(step(.9, d)), out.mul(step(.4, d))), max(is(5).mul(step(.9, a11.z)), is(6).mul(step(.4, a11.z)))); p.mulAssign(gone.oneMinus()); }
    const wp = p.toVar(), wn = n ? n.toVar() : null;
    // wheels: turn, lean, steer, springs. they hang on the whole car, not on the swaying body
    { const lean = pick(g(12)).toVar(), gone = step(8, lean), off = gone.mul(is(14, 17)), lk = mix(lean, .22, gone), c0 = h.xyz, bend = h.w, q = p.sub(c0).toVar(), m = n ? n.toVar() : null; const spin = mix(g(10).y, g(10).x, front).mul(is(14, 17)), a = spin.negate(); // back to the wheel's own axes, turn, then forward again
      const cb = cos(bend), sb = sin(bend), ca = cos(a), sa = sin(a), bl = bend.add(lk.mul(sd)), c2 = cos(bl), s2 = sin(bl), sy = a8.x.mul(front).negate().add(lk.mul(sd).mul(.8)), c3 = cos(sy), s3 = sin(sy), T = v => rotY(rotZ(rotX(rotZ(v, cb, sb.negate()), ca, sa), c2, s2), c3, s3); q.assign(T(q)); wp.assign(q.add(c0).add(vec3(lk.mul(sd).mul(.10), pick(g(9)).sub(abs(lk).mul(.05)), 0)).mul(off.oneMinus())); if (n) wn.assign(T(m)); }
    if (!whole) return [mix(p, wp, hubPc), n && mix(n, wn, hubPc)];
    const B = [0, 1, 2, 3].map(k => g(k)), R = [4, 5, 6, 7].map(k => g(k)), put = (C, v) => C[0].xyz.mul(v.x).add(C[1].xyz.mul(v.y)).add(C[2].xyz.mul(v.z)); return [mix(put(B, p).add(B[3].xyz), put(R, wp).add(R[3].xyz), hubPc), n && mix(put(B, n), put(R, wn), hubPc)]; };
  if (shade) return move(cars.now, positionGeometry, null)[0]; const [p, n] = move(cars.now, positionGeometry, normalGeometry), [q] = move(cars.old, positionGeometry, null); normalLocal.assign(n); positionPrevious.assign(q); return p; })();
