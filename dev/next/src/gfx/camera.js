// Where the player looks from. The car body stays steady; the head moves with the forces like a real driver's.
import * as THREE from 'three/webgpu';
import { clamp, lerp, ss, damp, wrapA, noise1 } from '../sim/util.js';
const V = THREE.Vector3; export const VIEWS = ['driver', 'onboard', 'nose', 'chase'], VIEW_NAMES = ["Driver's eyes", 'Onboard camera', 'Nose camera', 'Chase camera'];
/* second order follower: swings a little like a head on a neck */
class Spring { constructor(w, z) { this.w = w; this.z = z; this.x = this.v = 0; } to(t, h) { const n = Math.max(1, Math.ceil(h / .008)), d = h / n; for (let i = 0; i < n; i++) { this.v += d * (this.w * this.w * (t - this.x) - 2 * this.z * this.w * this.v); this.x += d * this.v; } return this.x; } set(x) { this.x = x; this.v = 0; return this; } }
export class Eye {
  constructor(cam) { this.cam = cam; this.view = 0; this.s = { lat: new Spring(13, .72), lon: new Spring(13, .75), up: new Spring(34, .42), roll: new Spring(12, .8), yaw: new Spring(7.5, 1), fov: new Spring(6, 1), pit: new Spring(26, .5) }; this.cy = this.cp = 0; this.cut = 1; this.calm = matchMedia('(prefers-reduced-motion:reduce)').matches; this.shake = 0; this.t = 0; this.q = new THREE.Quaternion(); this.m = new THREE.Matrix4(); this.a = new V(); this.b = new V(); this.up = new V(); this.h = 1.9; }
  hit(j) { this.shake = Math.min(1.4, this.shake + j); }
  /* pose: { pos, X, Y, Z (axes of the car: right, up, forward), body: Matrix4 } ; me = car of the simulation, T = circuit */
  update(dt, pose, me, T, seat) {
    const s = this.s, v = Math.max(0, me.vx), k = this.calm ? .25 : 1; this.t += dt; const first = this.cut; if (this.cut) { this.cut = 0; for (const i in s) s[i].set(0); this.cy = Math.atan2(pose.Z.x, pose.Z.z); this.shake = 0; }
    const ay = clamp(me.ay, -65, 65), ax = clamp(me.ax, -65, 40), hv = clamp((me.w[0].hd + me.w[1].hd + me.w[2].hd + me.w[3].hd) * .25, -3, 3); this.shake = Math.max(0, this.shake - dt * 2.4);
    const lat = s.lat.to(-ay * .00115 * k, dt), lon = s.lon.to(-ax * .0011 * k, dt), sk = (this.level ?? .3) /* shaking: 0 off, .3 light, 1 as a camera on the car would show it. Eyes and neck of a driver smooth most of it out */, up = s.up.to((hv * .006 + me.zd * .012) * k * sk, dt), roll = s.roll.to(-ay * .00125 * k, dt), pit = s.pit.to((me.thd * .05 + hv * .0028) * k * sk, dt); const ns = (r, f) => noise1(this.t * f, r), sh = this.shake * k * (.35 + .65 * sk);
    // eyes look into the bend by the shape of the road alone, never by where the car points: every movement of the hand is seen in full
    const la = clamp(v * .75, 10, 62), p = T.place(me.s + la, me.lat * .35 + T.samp(T.line, me.s + la) * .65, this.o || (this.o = {})), psi = Math.atan2(pose.Z.x, pose.Z.z), dirAt = q => Math.atan2(T.samp(T.tx, q), T.samp(T.tz, q)), want = clamp(wrapA(dirAt(me.s + la) - dirAt(me.s)), -.6, .6), look = s.yaw.to(want * .40 * ss(2, 14, v), dt), sp = clamp(v / 92, 0, 1.05), c = this.cam, vw = VIEWS[this.view]; let fov;
    if (vw === 'chase') { const h = wrapA(psi - this.cy); this.cy += h * (1 - Math.exp(-dt * 9.5)); const d = 5.9 + sp * .9, cx = Math.sin(this.cy), cz = Math.cos(this.cy), q = T.place(me.s - d, me.lat, this.o2 || (this.o2 = {})), gy = Math.max(q.y - pose.pos.y, -d * .12) * .8; this.h = damp(this.h, 1.72 - sp * .22 + gy, 6, dt); c.position.set(pose.pos.x - cx * d + ns(3, 9) * sh * .12, pose.pos.y + this.h + ns(4, 9) * sh * .1, pose.pos.z - cz * d); this.a.set(pose.pos.x + cx * 7 + Math.cos(psi) * -0, pose.pos.y + .75 + clamp((p.y - pose.pos.y) * .12, -.5, .8), pose.pos.z + cz * 7); c.up.set(0, 1, 0); c.lookAt(this.a); c.rotateZ(-ay * .00045 * k); fov = 46 + sp * 9; c.near = .3; }
    else {
      const e = seat[vw], body = vw !== 'driver', kk = body ? .12 : 1; this.a.set(e[0], e[1], e[2]); this.a.x += lat * kk + ns(5, 11) * sh * .02; this.a.y += up * (body ? .5 : 1) + ns(6, 13) * sh * .02; this.a.z += lon * kk; this.a.applyMatrix4(pose.body); c.position.copy(this.a);
      const yaw = body ? look * .12 : look, pch = e[3] + pit * (body ? .4 : 1) + ns(7, 12) * sh * .01, rl = roll * (body ? .25 : 1); // axes of the view: car axes turned by yaw, pitch, roll
      this.m.makeBasis(pose.X, pose.Y, this.a.copy(pose.Z).negate()); this.q.setFromRotationMatrix(this.m); c.quaternion.copy(this.q); c.rotateY(yaw); c.rotateX(pch); c.rotateZ(rl); fov = e[4] + sp * e[5]; c.near = vw === 'nose' ? .1 : .06;
    }
    if (first) s.fov.set(fov); c.fov = s.fov.to(fov + (me.uN && me.uN.boost ? 1.5 : 0), dt) || fov; if (c.aspect < 1.2) c.fov *= 1.12; c.updateProjectionMatrix(); c.updateMatrixWorld();
  }
}
