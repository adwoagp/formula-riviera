// The air between the eye and the world. Far things lose contrast and take the colour of the sky behind them: blue-grey on a fair day, brighter towards the sun,
// thicker near the ground; in rain sight falls to some hundred metres and the hilltops stand in the clouds; at night the town and the floodlights light it from below.
// One place for everything: `scene.fogNode = air.node` lays it over every lit material; pictures that light themselves call `air.veil(colour, place)`.
import * as THREE from 'three/webgpu';
import { Fn, vec4, uniform, output, positionWorld, cameraPosition, renderGroup, exp, max, min, abs, clamp, length, dot } from 'three/tsl';
import { clamp as cl, lerp, ss } from '../sim/util.js'; import { sun } from './sky.js';
const U = v => uniform(v).setGroup(renderGroup), V = THREE.Vector3;
/* thick: share of light lost per metre at the height `low` (red, green, blue); tall: metres after which the haze has thinned to a third; away: its colour with the sun behind one, sunny: what is added towards the sun, sun: direction of the sun on the map;
   base: height of the cloud's underside, wool: loss per metre inside the clouds; lit: light of the floodlit circuit caught by the air */
export const air = {
  thick: U(new V(5e-5, 7e-5, 1.05e-4)), low: U(0), tall: U(1300), away: U(new V(.67, .69, .91)), sunny: U(new V(.82, .96, 1.08)), sun: U(new THREE.Vector2(0, 1)), base: U(1e6), wool: U(0), lit: U(new V(0, 0, 0)), day: { air: 7.5e-5, dust: [1, 1, 1], ground: 0 }, dark: false,
  /* x, y, z: light that still gets through from point P to the eye; w: way through the air near the ground */
  way: Fn(([P]) => { const v = P.sub(cameraPosition), d = length(v), b = v.y.div(air.tall), q = abs(b).lessThan(.02).select(b.mul(-.5).add(1), exp(b.negate()).oneMinus().div(b.add(1e-9))), l = d.mul(exp(min(cameraPosition.y.sub(air.low).div(air.tall).negate(), 1))).mul(q).toVar(), c = d.mul(clamp(P.y.sub(air.base).div(max(P.y.sub(cameraPosition.y), 1)), 0, 1)).mul(air.wool); return vec4(exp(air.thick.mul(l).add(c).negate()), l); }),
  /* colour of the air in the direction of P */
  hue: Fn(([P]) => { const v = P.xz.sub(cameraPosition.xz), q = dot(v, air.sun).div(length(v).add(1e-4)).mul(.5).add(.5); return air.away.add(air.sunny.mul(q.mul(q).mul(q.sqrt()))); }),
  veil(c, P) { const w = air.way(P).toVar(), t = w.xyz; return c.mul(t).add(air.hue(P).add(air.lit.mul(exp(w.w.mul(-.0045)))).mul(t.oneMinus())); }
};
air.node = Fn(() => vec4(air.veil(output.rgb, positionWorld), output.a))();
/* the horizon of the sky photograph between 1.5 and 8 degrees: its colour away from the sun and what is added towards it. In the picture the sun stands at .5986 of the width (see sky.js); on clear days the sky is worked out, so the two colours are given */
const photo = { away: [.67, .69, .91], sunny: [.82, .96, 1.08] }, blue = { away: [.45, .66, 1.10], sunny: [.34, .30, .24] };
export const readHorizon = img => { const W = 256, H = 64, c = new OffscreenCanvas(W, H), g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(img, 0, 0, W, H); const d = g.getImageData(0, 0, W, H).data, lin = v => (v /= 255) <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4, A = [0, 0, 0], B = [0, 0, 0]; let na = 0, nb = 0;
  for (let k = -36; k <= 36; k++) for (const e of [1.5, 3, 4.5, 6, 8]) { const u = k / 72 + .5986, x = Math.min(W - 1, Math.floor((u - Math.floor(u)) * W)), y = Math.min(H - 1, Math.floor(e / 90 * 1.08 * H)), q = (y * W + x) * 4, wa = Math.abs(k) > 23 ? 1 : 0, wb = Math.abs(k) < 6 ? 1 : 0; na += wa; nb += wb; for (let i = 0; i < 3; i++) { const l = 3.2 * lin(d[q + i]) ** 1.15; A[i] += wa * l; B[i] += wb * l; } }
  for (let i = 0; i < 3; i++) { photo.away[i] = A[i] / na; photo.sunny[i] = Math.max(0, (B[i] / nb * [1.06, 1, .92][i] - A[i] / na) * 1.04); } };
/* dark: night, c: how closed the clouds are 0..1 (.86 light rain, 1 heavy). day = the place: loss per metre in fair weather, tint of dust, height of the ground */
export const setAir = (dark, c, day = air.day) => {
  air.day = day; air.dark = dark; const S = sun.dir.value, sl = Math.hypot(S.x, S.z) || 1, cs = sun.clear.value, clear = { away: photo.away.map((v, i) => lerp(v, blue.away[i], cs)), sunny: photo.sunny.map((v, i) => lerp(v, blue.sunny[i], cs)) }; air.sun.value.set(S.x / sl, S.z / sl); const k = [[0, Math.log(day.air * (dark ? .55 : 1))], /* dry nights are clear: towers stay crisp for 2 km */ [.5, Math.log(Math.max(day.air * 1.6, 2.2e-4))], [.86, Math.log(8.5e-4)], [1, Math.log(4.6e-3)]]; let i = 1; while (i < 3 && c > k[i][0]) i++; const b = Math.exp(lerp(k[i - 1][1], k[i][1], cl((c - k[i - 1][0]) / (k[i][0] - k[i - 1][0]), 0, 1)));
  const g = ss(.2, .86, c); air.thick.value.set(b * lerp(.70, .97, g), b, b * lerp(1.52, 1.03, g)); air.low.value = day.ground; air.tall.value = lerp(1500, 2600, g); air.base.value = day.ground + lerp(2200, 260, ss(.3, 1, c)); air.wool.value = .012 * ss(.45, .9, c);
  if (dark) { const q = .62 + .45 * c; /* as bright as the night sky behind it */ air.away.value.set(.0029 * q, .0024 * q, .0022 * q); air.sunny.value.set(0, 0, 0); air.lit.value.set(.0055, .0053, .0050).multiplyScalar(ss(.3, 1, c)); } else { const G = [.37, .395, .43]; air.away.value.fromArray(clear.away.map((v, i) => lerp(v * day.dust[i], G[i], g))); air.sunny.value.fromArray(clear.sunny.map((v, i) => v * day.dust[i] * (1 - g))); air.lit.value.set(0, 0, 0); } };
