// Big things out of plates, boxes, beams and tubes, collected into one mesh for the whole lap. Every point says what it is made of, so one material (venuemat.js) draws them all.
import * as THREE from 'three/webgpu';
/* what a surface is made of */
export const K = { paint: 0, conc: 1, step: 2, seat: 3, sheet: 4, glass: 5, room: 6, sign: 7, art: 8, ground: 9, tyre: 10, foam: 11, cloth: 12, glow: 13, bare: 14, brick: 15 };
const HOME = { x: 0, y: 0, z: 0, ax: 1, az: 0, ox: 0, oz: 1 };

/* A frame { x, y, z, ax, az, ox, oz } is a place with two level directions: a = along (first number of a point), o = outwards, away from the road (third number). y is up. o x-turned = a, so nothing is ever mirrored. */
export class Kit {
  constructor(n = 30000) { this.nv = this.ni = 0; this.cap = 0; this.capI = 0; this.more(n, n * 2); this.at(HOME); this.look(K.paint, .5, .5, .5); this.a0 = this.a1 = 255; }
  more(n, m) {
    if (n > this.cap) { const c = Math.max(n, Math.ceil(this.cap * 1.7)), g = (o, T, k) => { const a = new T(c * k); if (o) a.set(o); return a; }; this.P = g(this.P, Float32Array, 3); this.N = g(this.N, Int8Array, 4); this.C = g(this.C, Uint8Array, 4); this.M = g(this.M, Uint8Array, 4); this.U = g(this.U, Float32Array, 2); this.cap = c; }
    if (m > this.capI) { const c = Math.max(m, Math.ceil(this.capI * 1.7)), a = new Uint32Array(c); if (this.I) a.set(this.I); this.I = a; this.capI = c; }
  }
  at(f) { this.f = f; return this; }
  /* material and colour (linear) for what follows; par = a number the material understands (pattern, brightness) */
  look(kind, r, g = r, b = r, rough = .6, metal = 0, par = 0) { this.k = kind; this.r = Math.round(Math.sqrt(Math.min(1, r)) * 255); this.g = Math.round(Math.sqrt(Math.min(1, g)) * 255); this.b = Math.round(Math.sqrt(Math.min(1, b)) * 255); this.ro = Math.round(rough * 255); this.me = Math.round(metal * 255); this.pa = Math.round(Math.min(1, par) * 255); return this; }
  /* how much sky the lower and the upper edge of the next plates see, 0..1 */
  sky(a = 1, b = a) { this.a0 = Math.round(a * 255); this.a1 = Math.round(b * 255); return this; }
  vert(x, y, z, nx, ny, nz, u, v, ao) {
    const i = this.nv++, f = this.f, p = i * 3, q = i * 4; this.P[p] = f.x + x * f.ax + z * f.ox; this.P[p + 1] = f.y + y; this.P[p + 2] = f.z + x * f.az + z * f.oz; this.N[q] = (nx * f.ax + nz * f.ox) * 127; this.N[q + 1] = ny * 127; this.N[q + 2] = (nx * f.az + nz * f.oz) * 127;
    this.C[q] = this.r; this.C[q + 1] = this.g; this.C[q + 2] = this.b; this.C[q + 3] = ao; this.M[q] = this.k; this.M[q + 1] = this.ro; this.M[q + 2] = this.me; this.M[q + 3] = this.pa; this.U[i * 2] = u; this.U[i * 2 + 1] = v; return i;
  }
  /* four corners anticlockwise as seen from the front: a and b lie on the lower edge (v0), c and d on the upper one (v1) */
  quad(ax, ay, az, bx, by, bz, cx, cy, cz, dx, dy, dz, u0 = 0, v0 = 0, u1 = 1, v1 = 1) {
    const ux = bx - ax, uy = by - ay, uz = bz - az, vx = dx - ax, vy = dy - ay, vz = dz - az, wx = cx - bx, wy = cy - by, wz = cz - bz, px = vx + wx, py = vy + wy, pz = vz + wz; let nx = uy * pz - uz * py, ny = uz * px - ux * pz, nz = ux * py - uy * px; if (nx * nx + ny * ny + nz * nz < 1e-14) { const qx = cx - dx, qy = cy - dy, qz = cz - dz; nx = qy * pz - qz * py; ny = qz * px - qx * pz; nz = qx * py - qy * px; } const l = 1 / (Math.hypot(nx, ny, nz) || 1); nx *= l; ny *= l; nz *= l;
    if (this.nv + 4 > this.cap) this.more(this.nv + 4, 0); if (this.ni + 6 > this.capI) this.more(0, this.ni + 6);
    const i = this.vert(ax, ay, az, nx, ny, nz, u0, v0, this.a0); this.vert(bx, by, bz, nx, ny, nz, u1, v0, this.a0); this.vert(cx, cy, cz, nx, ny, nz, u1, v1, this.a1); this.vert(dx, dy, dz, nx, ny, nz, u0, v1, this.a1); const I = this.I, k = this.ni; I[k] = i; I[k + 1] = i + 1; I[k + 2] = i + 2; I[k + 3] = i; I[k + 4] = i + 2; I[k + 5] = i + 3; this.ni += 6;
  }
  /* upright plate across the frame at z, looking towards the road (d = -1) or away from it (d = 1). u runs in metres to the right of who looks at it, v in metres up from o */
  wall(x0, x1, y0, y1, z, d = -1, o = 0) { d < 0 ? this.quad(x1, y0, z, x0, y0, z, x0, y1, z, x1, y1, z, -x1, y0 - o, -x0, y1 - o) : this.quad(x0, y0, z, x1, y0, z, x1, y1, z, x0, y1, z, x0, y0 - o, x1, y1 - o); }
  /* upright plate along the outward direction at x, looking to smaller (d = -1) or larger x */
  side(z0, z1, y0, y1, x, d = -1, o = 0) { d < 0 ? this.quad(x, y0, z0, x, y0, z1, x, y1, z1, x, y1, z0, z0, y0 - o, z1, y1 - o) : this.quad(x, y0, z1, x, y0, z0, x, y1, z0, x, y1, z1, -z1, y0 - o, -z0, y1 - o); }
  /* level plate looking up (d = 1) or down; sky() counts for the edge nearer to the road, then the far one */
  flat(x0, x1, z0, z1, y, d = 1, o = 0) { d > 0 ? this.quad(x1, y, z0, x0, y, z0, x0, y, z1, x1, y, z1, -x1, z0 - o, -x0, z1 - o) : this.quad(x0, y, z0, x1, y, z0, x1, y, z1, x0, y, z1, x0, z0 - o, x1, z1 - o); }
  /* the same, but the edge at large x lies at x1a in front and at x1b behind */
  wedge(x0, x1a, x1b, z0, z1, y0, y1, d = 1, o = 0) { d > 0 ? this.quad(x1a, y0, z0, x0, y0, z0, x0, y1, z1, x1b, y1, z1, -x1a, z0 - o, -x0, z1 - o) : this.quad(x0, y0, z0, x1a, y0, z0, x1b, y1, z1, x0, y1, z1, x0, z0 - o, x1a, z1 - o); }
  /* box; skip = letters of the faces to leave out: f front (road side), b back, l small x, r large x, t top, u underside */
  box(x0, x1, y0, y1, z0, z1, skip = 'u') { const s = c => skip.indexOf(c) < 0; if (s('f')) this.wall(x0, x1, y0, y1, z0, -1); if (s('b')) this.wall(x0, x1, y0, y1, z1, 1); if (s('l')) this.side(z0, z1, y0, y1, x0, -1); if (s('r')) this.side(z0, z1, y0, y1, x1, 1); if (s('t')) { const a = this.a0; this.a0 = this.a1; this.flat(x0, x1, z0, z1, y1, 1); this.a0 = a; } if (s('u')) { const a = this.a1; this.a1 = this.a0; this.flat(x0, x1, z0, z1, y0, -1); this.a1 = a; } }
  /* square bar from point to point, w wide (level), h high */
  beam(x0, y0, z0, x1, y1, z1, w, h = w, ends = false) {
    let dx = x1 - x0, dy = y1 - y0, dz = z1 - z0; const L = Math.hypot(dx, dy, dz) || 1; dx /= L; dy /= L; dz /= L; let sx = -dz, sy = 0, sz = dx; let q = Math.hypot(sx, sz); if (q < 1e-3) { sx = 1; sz = 0; q = 1; } sx *= w / 2 / q; sz *= w / 2 / q; let tx = sy * dz - sz * dy, ty = sz * dx - sx * dz, tz = sx * dy - sy * dx; const t = h / 2 / (Math.hypot(tx, ty, tz) || 1); tx *= t; ty *= t; tz *= t; if (ty < 0 || (Math.abs(ty) < 1e-6 && tz < 0)) { tx = -tx; ty = -ty; tz = -tz; sx = -sx; sz = -sz; }
    const c = [[-1, -1], [1, -1], [1, 1], [-1, 1]]; for (let i = 0; i < 4; i++) { const [a, b] = c[i], [e, g] = c[(i + 1) & 3], ox = sx * a + tx * b, oy = ty * b, oz = sz * a + tz * b, px = sx * e + tx * g, py = ty * g, pz = sz * e + tz * g; this.quad(x0 + px, y0 + py, z0 + pz, x0 + ox, y0 + oy, z0 + oz, x1 + ox, y1 + oy, z1 + oz, x1 + px, y1 + py, z1 + pz, 0, 0, i & 1 ? h : w, L); }
    if (ends) for (const [X, Y, Z, d] of [[x0, y0, z0, -1], [x1, y1, z1, 1]]) d < 0 ? this.quad(X - sx - tx, Y - ty, Z - sz - tz, X + sx - tx, Y - ty, Z + sz - tz, X + sx + tx, Y + ty, Z + sz + tz, X - sx + tx, Y + ty, Z - sz + tz, 0, 0, w, h) : this.quad(X + sx - tx, Y - ty, Z + sz - tz, X - sx - tx, Y - ty, Z - sz - tz, X - sx + tx, Y + ty, Z - sz + tz, X + sx + tx, Y + ty, Z + sz + tz, 0, 0, w, h);
  }
  /* round bar, smooth, n corners; r1 = thickness at the far end */
  rod(x0, y0, z0, x1, y1, z1, r, n = 6, r1 = r) {
    let dx = x1 - x0, dy = y1 - y0, dz = z1 - z0; const L = Math.hypot(dx, dy, dz) || 1; dx /= L; dy /= L; dz /= L; let ax = Math.abs(dy) > .9 ? 1 : 0, ay = ax ? 0 : 1, az = 0, sx = ay * dz - az * dy, sy = az * dx - ax * dz, sz = ax * dy - ay * dx; const q = 1 / Math.hypot(sx, sy, sz); sx *= q; sy *= q; sz *= q; const tx = dy * sz - dz * sy, ty = dz * sx - dx * sz, tz = dx * sy - dy * sx;
    if (this.nv + n * 2 > this.cap) this.more(this.nv + n * 2, 0); if (this.ni + n * 6 > this.capI) this.more(0, this.ni + n * 6); const b = this.nv; for (let i = 0; i < n; i++) { const a = i / n * 6.28318, c = Math.cos(a), s = Math.sin(a), nx = sx * c + tx * s, ny = sy * c + ty * s, nz = sz * c + tz * s; this.vert(x0 + nx * r, y0 + ny * r, z0 + nz * r, nx, ny, nz, i / n * r * 6.3, 0, this.a0); this.vert(x1 + nx * r1, y1 + ny * r1, z1 + nz * r1, nx, ny, nz, i / n * r * 6.3, L, this.a1); }
    const I = this.I; let k = this.ni; for (let i = 0; i < n; i++) { const j = (i + 1) % n, p = b + i * 2, o = b + j * 2; I[k++] = p; I[k++] = o; I[k++] = p + 1; I[k++] = p + 1; I[k++] = o; I[k++] = o + 1; } this.ni = k;
  }
  /* round disc or drum lid, looking along the outward direction (d = 1), towards the road (-1) or up (0) */
  disc(x, y, z, r, d = 0, n = 12) { if (this.nv + n + 1 > this.cap) this.more(this.nv + n + 1, 0); if (this.ni + n * 3 > this.capI) this.more(0, this.ni + n * 3); const c = this.vert(x, y, z, 0, d ? 0 : 1, d, .5, .5, this.a1); for (let i = 0; i < n; i++) { const a = i / n * 6.28318, p = Math.cos(a), q = Math.sin(a); d ? this.vert(x + p * r * d, y + q * r, z, 0, 0, d, .5 + p * .5, .5 + q * .5, this.a1) : this.vert(x + p * r, y, z - q * r, 0, 1, 0, .5 + p * .5, .5 + q * .5, this.a1); } for (let i = 0; i < n; i++) { this.I[this.ni++] = c; this.I[this.ni++] = c + 1 + i; this.I[this.ni++] = c + 1 + (i + 1) % n; } }
  /* picture or writing on an upright plate, read from the side it looks at. t = [left, top, width, height] in the picture. kind sign = sponsors, art = our own */
  print(kind, x0, x1, y0, y1, z, t, d = -1, rough = .5, par = 0) { const k = this.k, ro = this.ro, pa = this.pa, me = this.me, c = [this.r, this.g, this.b]; this.look(kind, 1, 1, 1, rough, 0, par); const [u, v, w, h] = t; d < 0 ? this.quad(x1, y0, z, x0, y0, z, x0, y1, z, x1, y1, z, u, v + h, u + w, v) : this.quad(x0, y0, z, x1, y0, z, x1, y1, z, x0, y1, z, u, v + h, u + w, v); this.k = k; this.ro = ro; this.pa = pa; this.me = me; [this.r, this.g, this.b] = c; }
  /* the same on a plate along the outward direction */
  printSide(kind, z0, z1, y0, y1, x, t, d = -1, rough = .5, par = 0) { const k = this.k, ro = this.ro, pa = this.pa, me = this.me, c = [this.r, this.g, this.b]; this.look(kind, 1, 1, 1, rough, 0, par); const [u, v, w, h] = t; d < 0 ? this.quad(x, y0, z0, x, y0, z1, x, y1, z1, x, y1, z0, u, v + h, u + w, v) : this.quad(x, y0, z1, x, y0, z0, x, y1, z0, x, y1, z1, u, v + h, u + w, v); this.k = k; this.ro = ro; this.pa = pa; this.me = me; [this.r, this.g, this.b] = c; }
  geometry() { const g = new THREE.BufferGeometry(), n = this.nv, A = (a, k, s = false) => new THREE.BufferAttribute(a.slice(0, n * k), k, s); g.setAttribute('position', A(this.P, 3)); g.setAttribute('normal', A(this.N, 4, true)); g.setAttribute('vc', A(this.C, 4, true)); g.setAttribute('vk', A(this.M, 4, true)); g.setAttribute('vu', A(this.U, 2)); g.setIndex(new THREE.BufferAttribute(this.I.slice(0, this.ni), 1)); return g; }
  /* one mesh for the lap; it stands still, is always sent (cheaper than asking) and casts nothing: Shade does that */
  mesh(mat) { const m = new THREE.Mesh(this.geometry(), mat); m.frustumCulled = false; m.receiveShadow = true; m.matrixAutoUpdate = false; return m; }
}
/* rough bodies that only the sun sees: a few hundred boxes throw the shadow of many thousand plates */
export class Shade {
  constructor() { this.p = []; this.i = []; this.f = HOME; }
  at(f) { this.f = f; return this; }
  pt(x, y, z) { const f = this.f; this.p.push(f.x + x * f.ax + z * f.ox, f.y + y, f.z + x * f.az + z * f.oz); return this.p.length / 3 - 1; }
  quad(...c) { const a = []; for (let k = 0; k < 12; k += 3) a.push(this.pt(c[k], c[k + 1], c[k + 2])); this.i.push(a[0], a[1], a[2], a[0], a[2], a[3]); }
  box(x0, x1, y0, y1, z0, z1) { const v = []; for (const x of [x0, x1]) for (const y of [y0, y1]) for (const z of [z0, z1]) v.push(this.pt(x, y, z)); for (const q of [[0, 1, 3, 2], [4, 6, 7, 5], [0, 4, 5, 1], [2, 3, 7, 6], [0, 2, 6, 4], [1, 5, 7, 3]]) this.i.push(v[q[0]], v[q[1]], v[q[2]], v[q[0]], v[q[2]], v[q[3]]); }
  /* bar from point to point as two crossed plates */
  bar(x0, y0, z0, x1, y1, z1, w) { let dx = x1 - x0, dy = y1 - y0, dz = z1 - z0; const l = Math.hypot(dx, dy, dz) || 1; dx /= l; dy /= l; dz /= l; let sx = -dz, sz = dx; const q = Math.hypot(sx, sz); if (q < 1e-3) { sx = 1; sz = 0; } else { sx /= q; sz /= q; } const tx = -sz * dy, ty = sz * dx - sx * dz, tz = sx * dy, h = w / 2; this.quad(x0 - sx * h, y0, z0 - sz * h, x0 + sx * h, y0, z0 + sz * h, x1 + sx * h, y1, z1 + sz * h, x1 - sx * h, y1, z1 - sz * h); this.quad(x0 - tx * h, y0 - ty * h, z0 - tz * h, x0 + tx * h, y0 + ty * h, z0 + tz * h, x1 + tx * h, y1 + ty * h, z1 + tz * h, x1 - tx * h, y1 - ty * h, z1 - tz * h); }
  mesh(mat) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(this.p), 3)); g.setIndex(new THREE.BufferAttribute(new Uint32Array(this.i), 1)); const m = new THREE.Mesh(g, mat); m.castShadow = true; m.receiveShadow = false; m.frustumCulled = false; m.matrixAutoUpdate = false; m.layers.set(2); return m; }
}
