// Turns a Track into strips of triangles: tarmac, verge, kerbs. Every vertex carries (s, lat) so that the material can paint lines, rubber and patches where they belong.
import * as THREE from 'three/webgpu';
import { clamp, lerp, ss } from '../sim/util.js';

/* rows: array of functions i -> { lat, y } from left to right; i = sample index. One mesh for the whole lap: drawing it all is far cheaper than telling the graphics card about many pieces */
export const strip = (T, rows, mat, { len = 1e9, step = 1, extra = null, shadow = true, cast = false } = {}) => {
  const g = new THREE.Group(), { N, DS, cx, cz, cy, tx, tz, bank } = T, m = rows.length;
  for (let a = 0; a < N; a += len) {
    const b = Math.min(N, a + len), n = Math.floor((b - a) / step) + 1, P = new Float32Array(n * m * 3), Q = new Float32Array(n * m * 2), E = extra ? new Float32Array(n * m * 4) : null, idx = []; let p = 0;
    for (let k = 0; k < n; k++) { const i0 = Math.min(a + k * step, b), i = i0 % N; for (let j = 0; j < m; j++, p++) { const r = rows[j](i), q = i0 === N ? T.L : i0 * DS; P[p * 3] = cx[i] - tz[i] * r.lat; P[p * 3 + 1] = cy[i] + r.lat * bank[i] + (r.y || 0); P[p * 3 + 2] = cz[i] + tx[i] * r.lat; Q[p * 2] = q; Q[p * 2 + 1] = r.lat; if (E) { const e = extra(i, r.lat, j); E.set(e, p * 4); } if (k < n - 1 && j < m - 1) { const v = p, w = p + m; idx.push(v, v + 1, w, v + 1, w + 1, w); } } }
    const ge = new THREE.BufferGeometry(); ge.setAttribute('position', new THREE.BufferAttribute(P, 3)); ge.setAttribute('sl', new THREE.BufferAttribute(Q, 2)); if (E) ge.setAttribute('ex', new THREE.BufferAttribute(E, 4)); ge.setIndex(idx); ge.computeVertexNormals(); ge.computeBoundingSphere();
    const me = new THREE.Mesh(ge, mat); me.receiveShadow = shadow; me.castShadow = cast; me.matrixAutoUpdate = false; me.frustumCulled = false; g.add(me);
  }
  return g;
};
/* tarmac with a slight crown, 14 points across; extra = distance to the left and right white line, racing line, rubber */
export const roadStrip = (T, mat, rub) => { const C = 13, rows = []; const xl = 1.2, xr = 1.2; for (let j = 0; j <= C; j++) rows.push(i => { const l = -T.hl[i] - xl, r = T.hr[i] + xr, lat = lerp(l, r, j / C); return { lat, y: 0 }; }); return strip(T, rows, mat, { extra: (i, lat) => [T.hl[i] + lat, T.hr[i] - lat, lat - T.line[i], rub ? rub[i] : 0] }); };
