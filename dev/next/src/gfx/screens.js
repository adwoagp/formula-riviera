// Things that shine by themselves and change: start lamps, marshals' light panels, the timing board, race clock and big screens. One mesh, one material; the race only changes a few numbers.
import * as THREE from 'three/webgpu';
import { Fn, If, vec2, vec3, vec4, float, int, ivec2, texture, textureLoad, uniform, uniformArray, attribute, mix, smoothstep, abs, fract, sin, floor, clamp, max, min, step, fwidth, length, property, select, dot } from 'three/tsl';
import { nightK } from './carmat.js'; import { seen } from './ssr.js'; import { day } from './crowd.js'; import { letters } from './venueart.js'; import { wx } from './roadmat.js';
export const L = { lamp: 0, panel: 1, text: 2, screen: 3, glow: 4 }, CW = 64, CH = 32, PANELS = 64;
/* rows and columns of the text field: the order of the race stands at rows 1..20, columns 0..10 ("12 YOU +1.1") */
export const TXT = { order: [0, 1], lap: [0, 0], clock: [16, 0], msg: [16, 1] };
const cells = new Uint8Array(CW * CH * 4), field = new THREE.DataTexture(cells, CW, CH, THREE.RGBAFormat); field.needsUpdate = true;
export const lit = { red: uniform(0), green: uniform(0), amber: uniform(0), expo: uniform(1), panel: uniformArray(new Array(PANELS).fill(0), 'float'), old: '' };
const say = (t, c, r, col = 1, w = t.length) => { for (let i = 0; i < w; i++) { const p = (r * CW + c + i) * 4; cells[p] = i < t.length ? t.charCodeAt(i) : 32; cells[p + 1] = col; cells[p + 3] = 255; } };
const clock = t => { const m = Math.floor(t / 60), s = t - m * 60; return m + ':' + (s < 10 ? '0' : '') + s.toFixed(1); };
let mat = null;
export const litMat = () => {
  if (mat) return mat; const m = mat = new THREE.MeshBasicNodeMaterial(); m.name = 'screens'; const V = attribute('vc', 'vec4'), Q = attribute('vk', 'vec4'), U = attribute('vu', 'vec2'), abc = letters();
  // one character cell: how much of it is letter, and its colour number
  const glyph = Fn(([u]) => { const c = floor(u), f = u.sub(c), d = textureLoad(field, ivec2(c)), ch = d.x.mul(255).add(.5).floor(), g = vec2(ch.mod(16).add(f.x.mul(.94).add(.03)).div(16), ch.div(16).floor().sub(2).add(f.y.mul(.96).add(.02)).div(6)), k = texture(abc, g).grad(u.dFdx().div(vec2(16, 6)), u.dFdy().div(vec2(16, 6))).x; return vec2(smoothstep(.30, .62, k), d.y.mul(255).add(.5).floor()); });
  const ink = n => n.lessThan(1.5).select(vec3(.95, .95, .92), n.lessThan(2.5).select(vec3(1, .70, .10), n.lessThan(3.5).select(vec3(1, .10, .06), n.lessThan(4.5).select(vec3(.10, .95, .30), vec3(.12, .10, .08)))));
  m.colorNode = Fn(() => {
    const kind = floor(Q.x.mul(255).add(.5)), code = floor(Q.w.mul(255).add(.5)).toVar(), c = V.xyz.mul(V.xyz), o = vec3(0).toVar(), veil = day.sky.mul(.010).add(day.sun.mul(.0016)), full = mix(.85, .040, nightK); const gx = U.dFdx(), gy = U.dFdy();
    // lamp: a lens full of small light points
    If(kind.lessThan(.5), () => { const col = code.mod(8), type = floor(code.div(8)), d = length(U), rim = smoothstep(1.0, .93, d), dots = mix(.72, smoothstep(.62, .25, length(fract(U.mul(5)).sub(.5)).mul(1.35)), smoothstep(.30, .08, fwidth(U.x).mul(5))), on = type.lessThan(.5).select(step(col.add(.5), lit.red), type.lessThan(1.5).select(lit.green, lit.amber)), hue = type.lessThan(.5).select(vec3(1, .035, .015), type.lessThan(1.5).select(vec3(.04, 1, .25), vec3(1, .45, .03))); o.assign(mix(hue.mul(mix(.012, .0005, nightK)).add(veil), hue.mul(mix(5.5, .32, nightK)).mul(dots.mul(1.3).add(.12)), on).mul(rim)); })
      .ElseIf(kind.lessThan(1.5), () => { const s = lit.panel.element(int(code)), bl = step(.5, fract(wx.time.mul(2.2))), hue = s.lessThan(1.5).select(vec3(.03, 1, .22), s.lessThan(2.5).select(vec3(1, .62, .02).mul(bl), vec3(.9, .9, .95).mul(step(.5, fract(floor(U.x.mul(6)).add(floor(U.y.mul(4))).mul(.5)))))), on = step(.5, s), px = fract(U.mul(vec2(24, 16))).sub(.5), dots = mix(.6, smoothstep(.5, .2, length(px)).mul(1.35), smoothstep(.35, .1, fwidth(U.x).mul(24))), edge = step(max(abs(U.x.sub(.5)), abs(U.y.sub(.5))), .47); o.assign(veil.mul(1.4).add(hue.mul(on).mul(dots).mul(edge).mul(mix(2.4, .10, nightK)))); })
      .ElseIf(kind.lessThan(2.5), () => { const g = glyph(U), me = step(4.5, g.y); o.assign(mix(mix(c.mul(.05), vec3(.85, .86, .82), me), ink(g.y), g.x).mul(full).add(veil)); })
      .ElseIf(kind.lessThan(3.5), () => { // live picture from the car, with the running order beside it
        const p = max(texture(seen.color, vec2(U.x, U.y)).grad(gx, gy).rgb, 0).mul(lit.expo), pic = p.div(p.mul(.75).add(1)).toVar(), cell = vec2(U.x.sub(.022).div(.0205), U.y.sub(.07).div(.041)), on = step(0, cell.x).mul(step(cell.x, 11)).mul(step(0, cell.y)).mul(step(cell.y, 21)); If(on.greaterThan(.5), () => { const g = glyph(cell); pic.assign(mix(mix(pic.mul(.12).add(.012), vec3(.80, .80, .78), step(4.5, g.y)), ink(g.y).mul(.9), g.x)); }); const w = U.sub(vec2(.86, .05)).div(vec2(.10, .055)), tag = step(0, w.x).mul(step(w.x, 1)).mul(step(0, w.y)).mul(step(w.y, 1)); pic.assign(mix(pic, vec3(.75, .02, .015), tag)); const e = step(max(abs(U.x.sub(.5)), abs(U.y.sub(.5))), .497); o.assign(pic.mul(e).mul(full).add(veil)); })
      .Else(() => { o.assign(c.mul(mix(Q.y.mul(12), Q.z.mul(1.2), nightK)).add(veil)); });
    return vec4(o, 1); })();
  return m;
};
/* once per picture; writes text only when it changed, at most ten times a second */
export class Boards {
  constructor(panels, L) { this.p = panels; this.L = L; this.t = 0; this.k = 9; }
  tick(dt, race, names, expo) {
    lit.expo.value = expo; const grid = race.state === 'grid', T = race.raceT || 0; lit.red.value = grid ? race.lit : 0; lit.green.value = !grid && T < 6 ? 1 : 0; lit.amber.value = 0; if ((this.t += dt) < .1) return; this.t = 0; this.k++; const o = race.order; if (!o || !o.length) return;
    say(clock(T), TXT.clock[0], TXT.clock[1], 2, 10); if (this.k % 4 === 0) { const a = o[0], n = race.o.mode === 'race' ? 'LAP ' + Math.max(1, Math.min(a.lap || 1, race.o.laps)) + '/' + race.o.laps : 'TIMED'; say(n, 0, 0, 2, 11); for (let i = 0; i < 20; i++) { const c = o[i]; if (!c) { say('', 0, i + 1, 1, 11); continue; } const g = i ? race.gap(a, c) : 0, nm = names(c); say((i + 1 < 10 ? ' ' : '') + (i + 1) + ' ' + nm + ' ' + (c.out ? 'OUT' : i ? '+' + (g < 100 ? g.toFixed(g < 10 ? 1 : 0) : '99') : ''), 0, i + 1, c === race.me ? 5 : 1, 11); } }
    // light panels: green just after the start, yellow before a car that stands on the road
    const st = lit.panel.array; for (let i = 0; i < this.p.length; i++) { let v = !grid && T < 9 ? 1 : 0; for (const c of race.cars) if ((c.out && !c.gone || (c.stuck || 0) > 1) && !grid) { let d = c.s - this.p[i]; if (d < 0) d += this.L; if (d < 330) v = 2; } if (race.finished && i === 0) v = 3; st[i] = v; }
    field.needsUpdate = true;
  }
}
