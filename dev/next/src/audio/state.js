// Fills the state for Sound.update() from a race, so that the main loop needs one line:
//   listen(st, race, { x, z, psi, view }, run); snd.update(st, dt);
// st is one object that is used again and again. tunnel, crowd and anything else the circuit knows can be set on it by the main loop.
import { felt } from '../sim/car.js'; import { clamp, ss } from '../sim/util.js';

export const newState = () => ({ rpm: 4000, gear: 1, thr: 0, brk: 0, v: 0, shift: 0, dir: 0, xf: 0, xr: 0, lock: 0, spin: 0, load: 0, turn: 0, kl: 0, kr: 0, grass: 0, gravel: 0, bump: 0, scrape: 0, side: 0, ers: 0, regen: 0, drs: 0, far: 0, fvr: 0, fpan: 0, rain: 0, film: 0, tunnel: 0, wall: 99, crowd: 0, view: 'driver', out: false, run: true, ear: { x: 0, z: 0, psi: 0 }, others: [] });
const pool = Array.from({ length: 6 }, () => ({ id: 0, x: 0, z: 0, rpm: 0, thr: 0, vr: 0, d: 0 })), load0 = [0, 0, 0, 0]; let t0 = 0;

/* cam: where the listener is and which way he looks (heading psi as for cars), view: 'driver' | 'onboard' | 'nose' | 'chase' | 'tv'. car: whose car it is, normally the player's */
export const listen = (st, race, cam, run = true, car = race.me) => {
  const c = car, u = c.uN || {}, w = c.w, G = 9.81, v = Math.max(0, c.vx), on = v > 6; st.run = run; st.view = cam.view || 'driver';
  st.rpm = c.rpm; st.gear = c.gear; st.thr = c.out ? 0 : u.thr || 0; st.brk = u.brk || 0; st.v = v; st.shift = Math.max(0, c.shift || 0); st.dir = c.shiftDir || 0; st.out = !!c.out;
  st.xf = felt(c.xf) * .86; st.xr = felt(c.xr) * .86; /* the scrub begins at about 75 % of the side force: earlier it sounds as if the car slipped all the time */ st.load = Math.hypot(c.ay, Math.min(0, c.ax)) / G; st.turn = clamp(c.ay / G / 2.5, -1, 1);
  st.lock = on && st.brk > .05 ? ss(.18, .7, -Math.min(w[0].k, w[1].k, w[2].k, w[3].k)) : 0; st.spin = st.thr > .1 ? ss(.14, .6, Math.max(w[2].k, w[3].k)) : 0;
  const kerb = (a, b) => Math.max(w[a].t === 1 ? 1 : 0, w[b].t === 1 ? .85 : 0); st.kl = kerb(0, 2); st.kr = kerb(1, 3); let grass = 0, gravel = 0, b = 0;
  const dt = race.t - t0, near = dt > 0 && dt < .2 ? 1 - Math.exp(-dt / .012) : dt ? 1 : 0; t0 = race.t; // a new race starts its clock again
  for (let i = 0; i < 4; i++) { const q = w[i]; if (q.t === 3) grass += .4; if (q.t === 4) gravel += .4; b = Math.max(b, Math.abs(q.Fz - load0[i]) * (q.t === 0 || q.t === 2 ? 1 : .4)); load0[i] += (q.Fz - load0[i]) * near; }
  st.grass = Math.min(1, grass); st.gravel = Math.min(1, gravel); st.bump = run && on && dt > 0 && dt < .2 ? clamp((b - 1300) / 5400, 0, 1) ** .8 : 0; // a wheel that suddenly carries 1300 N more or less has met something hard (on a normal road that happens about once in three seconds)
  st.scrape = c.scr !== undefined && race.t - c.scr < .07 && v > 1 ? 1 : 0; st.side = c.scrS || 0;
  const el = !c.out && v > 14; st.ers = el && st.thr > .3 && c.ers > .01 ? clamp(u.ers ?? 1, 0, 1) * st.thr : 0; st.regen = !el ? 0 : st.brk > .05 ? 1 : st.thr < .05 ? .5 : 0; st.drs = c.drsOpen ? 1 : 0;
  st.rain = race.w.rain; st.film = w[0].w ?? race.w.film; if (race.wall) st.wall = Math.max(.3, Math.min(race.wall(c.s, 1) - c.lat, race.wall(c.s, -1) + c.lat) - 1);
  // the nearest cars, seen from the listener
  const s = Math.sin(cam.psi), k = Math.cos(cam.psi), sp = Math.sin(c.psi), kp = Math.cos(c.psi), wx = sp * c.vx - kp * c.vy, wz = kp * c.vx + sp * c.vy, still = cam.view === 'tv', ux = still ? 0 : wx, uz = still ? 0 : wz, L = st.others; st.ear.x = cam.x; st.ear.z = cam.z; st.ear.psi = cam.psi; let n = 0;
  // a camera beside the track stands still while the player's own car comes and goes
  st.far = st.fvr = st.fpan = 0; if (still) { const dx = c.x - cam.x, dz = c.z - cam.z, l = Math.hypot(dx, dz) || 1; st.far = l; st.fvr = -(wx * dx + wz * dz) / l; st.fpan = (-k * dx + s * dz) / Math.max(l, 4); }
  for (let i = 0; i < race.cars.length; i++) {
    const q = race.cars[i]; if (q === c || q.out || q.gone) continue; const dx = q.x - cam.x, dz = q.z - cam.z, d = dx * dx + dz * dz; if (d > 22500) continue; let j = n; if (n < 6) n++; else if (d >= pool[5].d) continue; else j = 5;
    const o = pool[j]; while (j > 0 && pool[j - 1].d > d) { pool[j] = pool[j - 1]; j--; } pool[j] = o; o.d = d; o.id = i; o.x = -k * dx + s * dz; o.z = s * dx + k * dz; o.rpm = q.rpm; o.thr = q.uN ? q.uN.thr || 0 : 0; const a = Math.sin(q.psi), e = Math.cos(q.psi), l = Math.sqrt(d) || 1; o.vr = -((a * q.vx - e * q.vy - ux) * dx + (e * q.vx + a * q.vy - uz) * dz) / l;
  }
  L.length = n; for (let i = 0; i < n; i++) L[i] = pool[i]; if (st.scrape && n && L[0].d < 12 && st.wall > .5) st.side = Math.sign(L[0].x); return st; // rubbing along a car, not a wall
};
