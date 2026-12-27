// The cars on the road: pose from the simulation, wheels and suspension, steering wheel and arms. The model comes from data/car.gz (made by tools/model).
import * as THREE from 'three/webgpu';
import { clamp, damp, lerp, ss } from '../sim/util.js'; import { uniform, uniformArray, vec3, vec4, float, int, varying, instanceIndex, sign, positionGeometry } from 'three/tsl';
import * as M from './carmat.js'; import { Dash } from './dash.js'; import { haloNames } from './decals.js'; import { merge } from './model.js'; import { Arms } from './arms.js'; import { wheelInk, labelSheet, tyreSide, wheelCover, nameSheet } from './labels.js'; import { rig, Cars, paints, N as BLK } from './rig.js';
const V = THREE.Vector3;
export const SEAT = { driver: [0, .865, .03, -.075, 58, 8], onboard: [0, 1.20, .30, -.15, 58, 8], nose: [0, .52, -2.55, -.01, 62, 9] };
/* smooth place of the car for this picture: state of the last tick carried on for the rest of the time */
export const poseOf = (c, T, r, out) => {
  const s = Math.sin(c.psi), k = Math.cos(c.psi), psi = c.psi - c.r * r, x = c.x + (s * c.vx - k * c.vy) * r, z = c.z + (k * c.vx + s * c.vy) * r; const o = T.proj(x, z, c.i, c._po || (c._po = {}), 4), bank = T.samp(T.bank, o.s), sl = T.samp(T.slope, o.s), y = T.samp(T.cy, o.s) + o.lat * bank;
  const gx = o.tx * sl - o.tz * bank, gz = o.tz * sl + o.tx * bank, fx = Math.sin(psi), fz = Math.cos(psi); out.Z.set(fx, fx * gx + fz * gz, fz).normalize(); out.X.set(-fz, -fz * gx + fx * gz, fx).normalize(); out.Y.crossVectors(out.X, out.Z).normalize(); if (out.Y.y < 0) out.Y.negate(); out.pos.set(x, c.pit ? c.pit.y ?? y : y, z); out.o = o; // X right, Y up, Z forward
  const zb = clamp(c.zb + .02, -.05, .06) + c.zd * r, th = clamp(c.th + c.thd * r, -.05, .05), ph = clamp(c.ph + c.phd * r, -.06, .06); out.root.makeBasis(out.X, out.Y, out.Z.clone().negate()); out.root.setPosition(out.pos); // three looks along -z: the model has its nose at -z
  out.m2.makeRotationFromEuler(out.e.set(th, 0, -ph, 'YXZ')); out.m2.setPosition(0, zb, 0); out.body.multiplyMatrices(out.root, out.m2); out.psi = psi; return out;
};
export const newPose = () => ({ pos: new V(), X: new V(), Y: new V(), Z: new V(), root: new THREE.Matrix4(), body: new THREE.Matrix4(), m2: new THREE.Matrix4(), e: new THREE.Euler() });
const col = c => new THREE.Color(c), SHARP = 40; // SHARP: how fast the wheel follows
/* angle of the steering wheel for an angle of the front wheels: about 100 degrees each way at most */
export const wheelAngle = d => -1.77 * d / (Math.abs(d) + .13);
/* print on the side walls: slick, intermediate, full wet */
const RUB = [col('#d8201c'), col('#1f9a45'), col('#1d6fd0')];
/* seen by the sun only: gives the shadow of many small parts in one go. layer 1 = own car, 3 = rivals */
const caster = (o, layer) => { o.castShadow = true; o.receiveShadow = false; o.frustumCulled = false; o.layers.set(layer); return o; };
const shade = new THREE.MeshBasicNodeMaterial({ side: THREE.DoubleSide });
/* mesh whose points hang on bones that are given as ready matrices (own space of the mesh). Movement on the screen comes out right */
const boned = (geo, mat, n, sk) => { const o = new THREE.SkinnedMesh(geo, mat); if (!sk) { sk = new THREE.Skeleton(Array.from({ length: n }, () => new THREE.Bone())); const next = o.next = new Float32Array(n * 16); for (let i = 0; i < n; i++) next[i * 16] = next[i * 16 + 5] = next[i * 16 + 10] = next[i * 16 + 15] = 1; sk.update = () => { sk.boneMatrices.set(next); }; sk.boneMatrices.set(next); } o.bindMode = THREE.DetachedBindMode; o.bind(sk, new THREE.Matrix4()); o.frustumCulled = false; o.computeBoundingSphere = () => {}; o.boundingSphere = new THREE.Sphere(new V(), 9); return o; };
/* the player's own car: every part in full detail */
export class Hero {
  constructor(md, res, mirror) {
    this.md = md; const N = this.N = md.nodes, P = md.parts, g = this.g = new THREE.Group(), b = this.b = new THREE.Group(); g.matrixAutoUpdate = b.matrixAutoUpdate = false; g.add(b); this.dash = new Dash(); res.tyre = res.tyre || tyreSide(); res.wheel = res.wheel || wheelCover(); res.names = res.names || nameSheet();  res = { ...res, labels: labelSheet() };
    const u = this.u = { a: uniform(col('#a8120c')), b: uniform(col('#e9e6df')), c: uniform(col('#d9b23a')), lit: uniform(0), lamp: uniform(0), fast: uniform(0), groove: uniform(0), heat: uniform(0) }; this.tint = uniformArray(['#7a0d09', '#e9e6df', '#151619', '#c9c8c2', '#a8120c', '#d9b23a', '#d9d8d2', '#55585c'].map(col), 'color');
    const st = this.st = new Cars(1), hard = this.hard = M.hardMat(res, { col: u, lamp: u.lamp, cells: vec4(0, 5, 16, 2), rig: rig(st, N, { index: int(0), whole: false }) }), cloth = this.cloth = M.clothMat(res, { tint: this.tint }), put = (o, to, name, seen = 1) => { o.name = name; o.receiveShadow = true; to.add(o); return o; }, mesh = (l, m, to, name, want = 'x') => put(new THREE.Mesh(merge(l, want), m), to, name);
    const steer = this.steer = new THREE.Group(), head = this.head = new THREE.Group(); b.add(steer, head); steer.position.set(...N.steer); this.tilt = N.steerTilt; head.position.set(...N.head);
    const solid = Object.values(P).filter(p => p.mat === 'hard' && p.node === 'body' && !/[12]$/.test(p.name)); const wing = [P.fwInR, P.fwOutR].flatMap((p, i) => [[p, null, { piece: 1 + i }], [p, null, { piece: 3 + i, flip: 1 }]]); const dull = ['halo', 'pads', 'inside'], still = p => [p, null, { piece: 0 }]; mesh(solid.filter(p => dull.includes(p.name)).map(still), M.hardMat(res, { col: u, coat: false, name: 'dull' }), b, 'cockpit'); mesh([...solid.filter(p => !dull.includes(p.name)).map(still), ...wing, [P.rwing, null, { piece: 5 }], [P.rflap, null, { piece: 6 }]], hard, b, 'body').frustumCulled = false; this.out = [mesh([[P.torso]], cloth, b, 'torso'), mesh([[P.helmet]], M.hardMat(res, { col: u, name: 'helm', side: THREE.DoubleSide }), head, 'helmet')]; mesh([[P.legs]], cloth, b, 'legs');
    mesh([[P.wheel]], M.hardMat(res, { col: u, ink: wheelInk(), coat: false, name: 'wheel' }), steer, 'wheel'); mesh([[P.leds]], M.ledMat(u.lit), steer, 'leds'); mesh([[P.display]], M.screenMat(this.dash.tex), steer, 'display', ''); mesh([[P.glass]], mirror, b, 'glass', '');
    b.add(this.names = haloNames(res));
    // arms: gloves and sleeves on eight bones
    this.arms = new Arms(N); const arms = this.armM = put(boned(merge([[P.glove], [P.sleeve]], 'xs'), M.clothMat(res, { tint: this.tint, name: 'arms' }), 8), b, 'arms'), ghost = (l, like, to) => { const o = caster(boned(merge(l, 'ps'), shade, like.skeleton.bones.length, like.skeleton), 1); to.add(o); }; ghost([[P.glove2], [P.sleeve2]], arms, b);
    // drums, ducts, winglets and the arms of the suspension. bones: 0 body, 1..4 wheels with steering, 5, 6 front wheels without
    const hubM = this.hubM = N.hub.map((h, i) => new THREE.Matrix4().makeRotationZ(N.bend[i]).setPosition(...h)); this.hubI = hubM.map(m => m.clone().invert()); const link = (i, q) => { const w = q.X[i * 4], k = Math.round(q.X[i * 4 + 1] / 65535 * 4), rod = q.X[i * 4 + 2] > 3e4, t = Math.round(w / 257); return [0, k < 2 && !rod ? 5 + k : 1 + k, 0, 0, 255 - t, t, 0, 0]; };
    const corners = (F, R, L) => [[F, hubM[1], { bone: 2 }], [F, hubM[0], { bone: 1, flip: 1 }], [R, hubM[3], { bone: 4 }], [R, hubM[2], { bone: 3, flip: 1 }], [L, null, { skin: link }]];
    this.sus = put(boned(merge(corners(P.hubF, P.hubR, P.links), 'xs'), M.hardMat(res, { col: u, name: 'sus', coat: false, heat: u.heat }), 7), g, 'suspension'); ghost(corners(P.hubF2, P.hubR2, P.links2), this.sus, g);
    // tyres and rims: left and right as two places of one drawing
    const tm = M.tyreMat(res, { spin: float(0), fast: u.fast, groove: u.groove, tint: this.rub = uniform(col('#e8302a')) }), rm = M.hardMat(res, { col: u, heat: u.heat, disc: { map: res.wheel, fast: u.fast }, coat: false, name: 'rim' }); this.wheels = ['F', 'R'].map(a => [['tyre', tm], ['rim', rm]].map(([k, m]) => { const o = put(new THREE.InstancedMesh(merge([[P[k + a]]], 'x'), m, 2), g, k + a); o.frustumCulled = false; o.instanceMatrix.setUsage(THREE.DynamicDrawUsage); if (k === 'tyre') { o.castShadow = true; o.layers.enable(1); } return o; }));
    { const h = new THREE.Matrix4().setPosition(...N.head), cast = (to, l) => to.add(caster(new THREE.Mesh(merge(l, 'p'), shade), 1)); const sm = new THREE.MeshBasicNodeMaterial({ side: THREE.DoubleSide }); sm.positionNode = rig(st, N, { index: int(0), whole: false, shade: true }); b.add(caster(new THREE.Mesh(merge([[P.shade1]], 'p'), sm), 1)); cast(steer, [[P.wheel]]); }
    this.a = 0; this.flap = 0; this.spin = [0, 0, 0, 0]; this.t0 = new THREE.Matrix4(); this.t1 = new THREE.Matrix4(); this.e = new THREE.Euler(); this.turn = new THREE.Matrix4().makeRotationY(Math.PI); this.inv = new THREE.Matrix4(); this.hot = 0;
  }
  paint(p) { const u = this.u, t = this.tint.array; u.a.value.set(p.a); u.b.value.set(p.b); u.c.value.set(p.c || '#d9b23a'); t[0].set(p.a).multiplyScalar(.62); t[1].set(p.b); t[4].set(p.a); t[5].set(p.c || '#d9b23a'); paints.me.a.copy(u.a.value); paints.me.b.copy(u.b.value); }
  set(p, c, dt, st) {
    this.g.matrix.copy(p.root); this.g.matrixWorldNeedsUpdate = true; this.b.matrix.copy(p.m2); this.b.matrixWorldNeedsUpdate = true; const { u, N, t0, t1, e } = this, v = Math.abs(c.vx), fast = u.fast.value = ss(9, 26, v), B = this.sus.next; this.inv.copy(p.m2); this.inv.toArray(B, 0);
    for (let i = 0; i < 4; i++) { const q = c.w[i], h = N.hub[i], y = h[1] + clamp(q.h, -.03, .08), sd = i & 1; if (fast < 1) this.spin[i] = (this.spin[i] + q.om * dt) % 6.28318; const ln = c.lean ? c.lean[i] : 0, sg = sd ? 1 : -1, lk = ln > 8 ? .22 : ln; e.set(0, (i < 2 ? -c.del : 0) + lk * sg * .8, N.bend[i] + lk * sg, 'YXZ'); t0.makeRotationFromEuler(e); t0.setPosition(h[0] + lk * sg * .10, y - lk * .05, h[2]); t1.multiplyMatrices(t0, this.hubI[i]); t1.toArray(B, (1 + i) * 16); if (i < 2) { t1.makeTranslation(0, y - h[1], 0); t1.toArray(B, (5 + i) * 16); }
      if (!sd) t0.multiply(this.turn); t0.multiply(t1.makeRotationX(sd ? -this.spin[i] : this.spin[i])); if (ln > 8) t0.makeScale(0, 0, 0); for (const o of this.wheels[i >> 1]) o.setMatrixAt(sd, t0); } for (const w of this.wheels) for (const o of w) o.instanceMatrix.needsUpdate = true;
    // steering wheel, hands and arms
    this.a = damp(this.a, (st && st.hand !== undefined ? wheelAngle(c.del) * .3 - st.hand * 1.22 : wheelAngle(c.del)) /* the driver's hands are the player's hand: they never stand still while the mouse moves; the front wheels show what the tyres do */ + (st ? st.buzz || 0 : 0), SHARP, dt || .016); this.steer.rotation.set(-this.tilt, 0, this.a, 'XYZ'); this.arms.write(this.a, this.armM.next);
    this.st.step(); this.flap = damp(this.flap, c.drsOpen ? 1 : 0, 16, dt || .016); this.st.at(0, 8).set(c.del, this.a, this.flap, 0); { const d = c.dmg; this.st.at(0, 11).set(d ? d.fl : 0, d ? d.fr : 0, d ? d.rw : 0, 0); }
    const g = clamp(c.ay / 60, -1, 1); this.head.rotation.set(clamp(-c.ax * .0012, -.05, .06), clamp(-c.del * 1.2, -.35, .35), g * -.10, 'YXZ'); u.lit.value = Math.max(0, Math.min(15, Math.floor((c.rpm - 9000) / 3150 * 15 + .5))); if (c.rpm > 12050 && (this.t = (this.t || 0) + dt) % .1 > .05) u.lit.value = 0; u.lamp.value = st ? st.lamp : 0; u.groove.value = st ? st.groove : 0; this.rub.value.copy(RUB[u.groove.value]);
    const bk = c.uN ? c.uN.brk || 0 : 0; this.hot = clamp(this.hot + (dt || 0) * (bk * v * v * v * 4.4e-6 - this.hot * (.12 + v * .012)), 0, 1.25); u.heat.value = this.hot; if (st && st.race) this.dash.draw(dt, c, st.race, st); }
  see(view) { const d = view === 'driver'; for (const o of this.out) o.visible = !d; this.g.visible = view !== 'none'; }
}
/* all other cars together: bodies in one drawing, tyres in another. Every car has its block of numbers (rig.js) */
export class Fleet {
  constructor(md, res, n) {
    this.slots = uniformArray(Array.from({length:n},(_,i)=>new THREE.Vector4(i,0,0,0)));
    this.bounds = new THREE.Sphere(new V(), 4);
    this.clip = new THREE.Frustum();
    this.projection = new THREE.Matrix4();
    this.batches = [];
    const index = int(this.slots.element(int(instanceIndex)).x);
    this.n = n; this.N = md.nodes; const g = this.g = new THREE.Group(), C = this.cars = new Cars(n), at = k => C.now.element(index.mul(BLK).add(k)), a = at(13).xyz, b = at(14).xyz, v8 = at(8), v10 = at(10), many = p => { const q = merge([[p]], p.name === 'body1' ? 'x' : ''), o = new THREE.InstancedBufferGeometry(); o.index = q.index; for (const k in q.attributes) o.setAttribute(k, q.attributes[k]); o.instanceCount = n; return o; }, move = rig(C, md.nodes, {index}); this.groove = uniform(0);
    const hard = M.hardMat({ ...res, labels: null }, { col: { a, b, c: b.mul(.8) }, lamp: v8.w, heat: v10.w, disc: { map: res.wheel, fast: v10.z }, head: vec3(...md.nodes.head), team: true, cells: at(15), own: false, rig: move, name: 'field' }), tyre = M.tyreMat(res, { spin: float(0), fast: v10.z, groove: this.groove, tint: this.rub = uniform(col('#e8302a')), inner: varying(sign(positionGeometry.x)), rig: move }); for (const [p, m, k] of [[md.parts.body1, hard, 'rivals'], [md.parts.tyres1, tyre, 'rival tyres']]) { const o = new THREE.Mesh(many(p), m); o.name = k; this.batches.push(o); o.frustumCulled = false; o.receiveShadow = true; g.add(o); } { const sm = new THREE.MeshBasicNodeMaterial({ side: THREE.DoubleSide }); sm.positionNode = rig(C, md.nodes, { shade: true }); const q = merge([[md.parts.shade2]], 'p'), o = new THREE.InstancedBufferGeometry(); o.index = q.index; for (const k in q.attributes) o.setAttribute(k, q.attributes[k]); o.instanceCount = n; g.add(caster(new THREE.Mesh(o, sm), 3)); }
    this.spin = new Float32Array(n); this.flap = new Float32Array(n); this.hot = new Float32Array(n); this.a = new Float32Array(n);
  }
  // The cockpit and mirrors see different subsets. Remap only draw slots:
  // animation history, car numbers and the shadow pass still use the original IDs.
  visibleFor(cam) {
    if (!this.g.visible || !this.field) return;
    this.projection.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse);
    this.clip.setFromProjectionMatrix(this.projection, cam.coordinateSystem, cam.reversedDepth);
    let count = 0;
    for (let i=0; i<this.field.length; i++) {
      const c = this.field[i];
      if (c.gone) continue;
      this.bounds.center.copy(c.pose.pos);
      if (this.clip.intersectsSphere(this.bounds)) this.slots.array[count++].x = i;
    }
    for (const mesh of this.batches) {
      mesh.visible = count > 0;
      mesh.geometry.instanceCount = count;
    }
  }
  colours(list) { list.forEach((p, i) => { const a = col(p.a), b = col(p.b); for (const A of [this.cars.now.array, this.cars.old.array]) { A[i * BLK + 13].set(a.r, a.g, a.b, 0); A[i * BLK + 14].set(b.r, b.g, b.b, 0); const t = i % 11; paints.rivals[i] = { a, b, n: [1 + t * 4 % 15, 1 + (t * 7 + 3) % 15] }; A[i * BLK + 15].set(1 + t * 4 % 15, 1 + (t * 7 + 3) % 15, 17 + i, 1 + (t * 2 + 8) % 15); } }); }
  set(cars, dt, T) {
    this.field = cars;
    const C = this.cars; C.step(); this.groove.value = T.groove; this.rub.value.copy(RUB[T.groove]); const f2 = T.t * 5 % 1 < .5 ? 1 : 0, f4 = T.t * 4 % 1 < .5 ? 1 : .15;
    for (let i = 0; i < this.n; i++) { const c = cars[i]; if (!c || c.gone) { for (let k = 0; k < 8; k++) C.at(i, k).set(0, k & 1 ? -900 : 0, 0, k % 4 === 3 ? 1 : 0); continue; } const p = c.pose, v = Math.abs(c.vx), fast = ss(9, 26, v), bk = c.uN ? c.uN.brk || 0 : 0, W = c.w, d = c.dmg; C.mat(i, 0, p.body); C.mat(i, 4, p.root);
      if (fast < 1) this.spin[i] = (this.spin[i] + W[2].om * dt) % 6.28318; this.flap[i] = damp(this.flap[i], c.drsOpen ? 1 : 0, 16, dt); this.hot[i] = clamp(this.hot[i] + dt * (bk * v * v * v * 4.4e-6 - this.hot[i] * (.12 + v * .012)), 0, 1.25); this.a[i] = wheelAngle(c.del);
      C.at(i, 8).set(c.del, this.a[i], this.flap[i], T.wet ? f4 : bk > .15 || c.ers < .02 ? f2 : 0); C.at(i, 9).set(clamp(W[0].h, -.03, .08), clamp(W[1].h, -.03, .08), clamp(W[2].h, -.03, .08), clamp(W[3].h, -.03, .08)); C.at(i, 10).set(this.spin[i], this.spin[i], fast, this.hot[i]); if (d) C.at(i, 11).set(d.fl, d.fr, d.rw, 0); const L = c.lean; if (L) C.at(i, 12).set(L[0], L[1], L[2], L[3]); else C.at(i, 12).set(0, 0, 0, 0); }
  }
}
