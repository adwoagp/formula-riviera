// Cars against cars and walls. Every car is a rigid box; a hit is an impulse at the place of contact, so it changes speed, sideways speed and spin together.
import { clamp, ss } from './util.js';
export const BOX = { f: 2.72, r: 2.62, w: .98 }; // metres from the centre of mass to nose, tail and side

const world = (c, f, r) => { const s = Math.sin(c.psi), k = Math.cos(c.psi); return [c.x + s * f - k * r, c.z + k * f + s * r]; };
/* speed of the point (px, pz) of car c in the world */
const vel = (c, px, pz) => { const s = Math.sin(c.psi), k = Math.cos(c.psi), vx = s * c.vx - k * c.vy, vz = k * c.vx + s * c.vy, dx = px - c.x, dz = pz - c.z, w = -c.r; return [vx + w * dz, vz - w * dx]; };
/* impulse (jx, jz) per kg at the point */
const push = (c, jx, jz, px, pz, inv, spin = 1) => { const s = Math.sin(c.psi), k = Math.cos(c.psi); jx *= inv; jz *= inv; c.vx += s * jx + k * jz; c.vy += -k * jx + s * jz; const dx = px - c.x, dz = pz - c.z; c.r = clamp(c.r - (dz * jx - dx * jz) / (c.sp.k2 * 1.35) * spin, -7, 7); };

/* two cars. Returns null or { J: impulse per kg (m/s), x, z, nx, nz } with the normal pointing from b to a */
export const carCar = (a, b, h) => {
  const dx = a.x - b.x, dz = a.z - b.z; if (dx * dx + dz * dz > 31) return null;
  const ax = [[Math.sin(a.psi), Math.cos(a.psi)], [-Math.cos(a.psi), Math.sin(a.psi)], [Math.sin(b.psi), Math.cos(b.psi)], [-Math.cos(b.psi), Math.sin(b.psi)]], M = (BOX.f - BOX.r) / 2, HL = (BOX.f + BOX.r) / 2, HW = BOX.w;
  const ca = world(a, M, 0), cb = world(b, M, 0), ox = ca[0] - cb[0], oz = ca[1] - cb[1]; let best = 1e9, nx = 0, nz = 0;
  for (const [x, z] of ax) { const d = ox * x + oz * z, ea = HL * Math.abs(ax[0][0] * x + ax[0][1] * z) + HW * Math.abs(ax[1][0] * x + ax[1][1] * z), eb = HL * Math.abs(ax[2][0] * x + ax[2][1] * z) + HW * Math.abs(ax[3][0] * x + ax[3][1] * z), p = ea + eb - Math.abs(d); if (p <= 0) return null; if (p < best) { best = p; const s = d < 0 ? -1 : 1; nx = x * s; nz = z * s; } }
  // place of contact: middle of the corners of each car that lie inside the other
  let px = 0, pz = 0, n = 0; const inside = (c, x, z) => { const s = Math.sin(c.psi), k = Math.cos(c.psi), ux = x - c.x, uz = z - c.z, f = s * ux + k * uz, r = -k * ux + s * uz; return f < BOX.f + .02 && f > -BOX.r - .02 && Math.abs(r) < HW + .02; };
  for (const [c, o] of [[a, b], [b, a]]) for (const f of [BOX.f, -BOX.r]) for (const r of [-HW, HW]) { const [x, z] = world(c, f, r); if (inside(o, x, z)) { px += x; pz += z; n++; } } if (!n) { px = (a.x + b.x) / 2; pz = (a.z + b.z) / 2; n = 1; } px /= n; pz /= n;
  const q = Math.min(best, .25) * .5; a.x += nx * q; a.z += nz * q; b.x -= nx * q; b.z -= nz * q;
  const va = vel(a, px, pz), vb = vel(b, px, pz), rx = va[0] - vb[0], rz = va[1] - vb[1], vn = rx * nx + rz * nz; if (vn >= 0) return { J: 0, x: px, z: pz, nx, nz, rub: 1 };
  const arm = c => { const ux = px - c.x, uz = pz - c.z, t = uz * nx - ux * nz; return 1 + t * t / (c.sp.k2 * 1.35); }, side = Math.abs(nx * Math.sin(b.psi) + nz * Math.cos(b.psi)) < .5, e = side ? .25 : .12, J = -(1 + e) * vn / (arm(a) + arm(b));
  let tx = rx - vn * nx, tz = rz - vn * nz; const tl = Math.hypot(tx, tz) || 1; tx /= tl; tz /= tl; const Jt = Math.min(J * (side ? .22 : .45), tl / 2.6);
  push(a, J * nx - Jt * tx, J * nz - Jt * tz, px, pz, a.calm ? .6 : 1, a.calm || 1); push(b, -J * nx + Jt * tx, -J * nz + Jt * tz, px, pz, b.calm ? .6 : 1, b.calm || 1); return { J, x: px, z: pz, nx, nz, vn: -vn, side };
};
/* the barrier next to the car. wall(s, side) = metres from the centre line; soft(s, side) = tyre stack 0..1. Returns null or { J, x, z, side, into, rub } */
export const carWall = (c, T, wall, soft, h) => {
  const o = c.o, sd = o.lat < 0 ? -1 : 1, w = wall(o.s, sd) - .12; if (Math.abs(o.lat) < w - 3.1) return null;
  const s = Math.sin(c.psi), k = Math.cos(c.psi), fl = -s * o.tz + k * o.tx, rl = k * o.tz + s * o.tx; let deep = 0, cf = 0, cr = 0; for (const f of [BOX.f, -BOX.r]) for (const r of [-BOX.w, BOX.w]) { const d = sd * (o.lat + f * fl + r * rl) - w; if (d > deep) { deep = d; cf = f; cr = r; } } if (deep <= 0) return null;
  const nx = o.tz * sd, nz = -o.tx * sd; c.x += nx * deep; c.z += nz * deep; const [px, pz] = world(c, cf, cr), v = vel(c, px, pz), vn = v[0] * nx + v[1] * nz; if (vn >= 0) return { J: 0, x: px, z: pz, side: sd, into: 0, rub: 1, nx, nz };
  const sf = soft ? soft(o.s, sd) : 0, ux = px - c.x, uz = pz - c.z, t = uz * nx - ux * nz, into = -vn, e = into < 2.5 ? .05 : sf ? .06 : .16, mu = into < 3 ? .13 : sf ? .7 : .38, J = (1 + e) * into / (1 + t * t / (c.sp.k2 * 2.4));
  let tx = v[0] - vn * nx, tz = v[1] - vn * nz; const tl = Math.hypot(tx, tz) || 1; tx /= tl; tz /= tl; const Jt = Math.min(J * mu, tl / 1.3); push(c, J * nx - Jt * tx, J * nz - Jt * tz, px, pz, 1); if (into > 5) { const f = 1 - Math.min(.55, (into - 4) * .022); c.vx *= f; }
  // a light brush turns the car along the wall instead of spinning it
  if (into < 5) { const al = Math.atan2(o.tx, o.tz), e2 = Math.atan2(Math.sin(c.psi - al), Math.cos(c.psi - al)); if (Math.abs(e2) < .6) { c.psi -= e2 * Math.min(1, h * 7); c.r *= 1 - Math.min(1, h * 14); } }
  return { J, x: px, z: pz, side: sd, into, rub: into < 2 ? 1 : 0, nx, nz, cf, cr, soft: sf };
};
