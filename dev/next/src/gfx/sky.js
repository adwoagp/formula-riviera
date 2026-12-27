// The sky as one sees it, and the light it gives: fair weather, closed clouds with rain, night with the glow of a city. Units: 1 = 10,000 lux.
import * as THREE from 'three/webgpu';
import { Fn, vec2, vec3, vec4, float, texture, uniform, positionLocal, mix, smoothstep, clamp, pow, max, min, dot, sin, normalize, abs, fract, floor, exp } from 'three/tsl';
import { later } from './bake.js'; import { wx } from './roadmat.js';
const lum = c => dot(c, vec3(.2126, .7152, .0722));
export const cloudy = uniform(0); // 0 fair .. 1 closed rain clouds; the light follows it
/* where the sun stands: azimuth as atan2(z, x), height as a share of a quarter turn; flip mirrors the clouds, clear thins them out */
export const sun = { az: uniform(0), el: uniform(.5), flip: uniform(1), clear: uniform(0), disc: uniform(1), dir: uniform(new THREE.Vector3(0, 1, 0)) };
/* sun at the usual start of each race: [compass direction, height in degrees, mirrored clouds, 1 = clear blue sky] */
export const SUNS = { monaco: [222, 55, 1, 1], barcelona: [212, 57, -1, 0], monza: [216, 45, 1, 0], spa: [214, 50, -1, 0], silverstone: [218, 51, 1, 0], suzuka: [228, 48, -1, 0], interlagos: [292, 54, 1, 0], austin: [198, 47, -1, 1], redbullring: [218, 53, 1, 0], budapest: [224, 50, -1, 0], zandvoort: [215, 42, 1, 0], montreal: [210, 55, -1, 0], melbourne: [318, 47, 1, 0], shanghai: [232, 45, -1, 0], miami: [252, 46, 1, 0], madrid: [208, 49, -1, 1], baku: [223, 43, 1, 1], mexico: [218, 49, -1, 0], imola: [218, 53, 1, 0], nurburgring: [215, 31, -1, 0], hockenheim: [214, 52, 1, 0], sepang: [255, 48, -1, 0], istanbul: [216, 34, 1, 0], mugello: [219, 44, -1, 0], riviera: [236, 38, 1, 1], park: [205, 48, -1, 0], forest: [228, 36, 1, 0], harbour: [240, 34, -1, 0], desert: [248, 33, 1, 1], airfield: [212, 45, -1, 0] };
const U0 = .5986, E0 = .539; // the place of the sun in the photograph
/* fair sky: a photograph turned so that its sun stands where the light comes from, or a clear blue one with thin high clouds. d = direction */
const fair = (res, d) => { const el = clamp(d.y.asin().div(1.5708), 0, 1), lon = d.z.atan(d.x).sub(sun.az), v = el.lessThan(sun.el).select(el.mul(E0).div(sun.el), el.sub(sun.el).mul(1 - E0).div(sun.el.oneMinus()).add(E0)), photo = pow(texture(res.sky, vec2(lon.mul(sun.flip).div(6.28318).add(U0), v)).rgb, vec3(1.15)).mul(3.2);
  const h = max(d.y, 0), c = clamp(dot(d, sun.dir), 0, 1), p = vec2(d.x, d.z).div(h.add(.16)), ci = smoothstep(.57, .95, texture(res.noise, p.mul(vec2(.05, .016)).add(.2)).x.mul(.6).add(texture(res.noise, p.mul(vec2(.021, .13))).y.mul(.5))).mul(smoothstep(.03, .25, h)), blue = mix(vec3(.62, .84, 1.16), mix(vec3(.125, .315, 1.0), vec3(.055, .16, .66), pow(h, .7)), clamp(pow(h, .40).mul(1.22), 0, 1)).add(vec3(1, .93, .80).mul(pow(c, 9).mul(.42).add(pow(c, 90).mul(1.1)))); return mix(photo, mix(blue, vec3(1.35, 1.38, 1.42), ci.mul(.42)), sun.clear); };
/* the sun itself: only for the eye, the light on things comes from the lamp in world.js */
const orb = d => { const c = dot(d, sun.dir); return vec3(1, .95, .86).mul(smoothstep(.99989, .99995, c).mul(260).add(pow(clamp(c, 0, 1), 2600).mul(9)).add(pow(clamp(c, 0, 1), 220).mul(.55))).mul(sun.disc); };
/* rain clouds: two layers of soft grey, brighter low down, dark bellies moving slowly */
const grey = (res, d) => { const h = max(d.y, 0), p = vec2(d.x, d.z).div(h.add(.22)), t = wx.time.mul(.0025), a = texture(res.noise, p.mul(.055).add(vec2(t, 0))), b = texture(res.noise, p.mul(.16).add(vec2(t.mul(1.7), .3))), n = a.x.mul(.62).add(b.y.mul(.28)).add(b.x.mul(.10)); const belly = smoothstep(.34, .66, n), low = pow(h.oneMinus(), 5); return mix(vec3(.30, .325, .36), vec3(.66, .69, .73), belly).mul(mix(1, .95, low)).mul(smoothstep(-.02, .42, h).mul(.38).add(.70)); };
/* night: haze lit from below by the city, thin clouds */
const dark = (res, d) => { const h = clamp(d.y, 0, 1), n = texture(res.noise, vec2(d.x, d.z).div(d.y.add(.18)).mul(.16)), c = smoothstep(.42, .75, n.x.mul(.7).add(n.w.mul(.45))), glow = pow(h.oneMinus(), 7), base = mix(vec3(.00016, .00022, .00042), vec3(.0030, .0024, .0021), glow); return base.add(c.mul(mix(vec3(.00022, .00022, .00026), vec3(.0022, .0016, .0012), pow(h.oneMinus(), 3))).mul(smoothstep(.02, .2, h))); };
const dome = f => { const m = new THREE.MeshBasicNodeMaterial({ side: THREE.BackSide, depthWrite: false, fog: false }); m.colorNode = Fn(() => f(positionLocal.normalize()))(); return m; };
const day = (res, d) => mix(fair(res, d), grey(res, d), cloudy), night = (res, d) => dark(res, d).mul(cloudy.mul(.35).add(.62));
export class Sky {
  constructor(R, scene, res) {
    this.R = R; this.scene = scene; this.geo = new THREE.SphereGeometry(9000, 64, 32); this.night = null; this.done = -1; this.look = [dome(d => day(res, d).add(orb(d))), dome(d => night(res, d))];
    // what shiny things mirror and what lights the shade: the sky, a dark row of trees or stands at the horizon, and the ground below
    const world = (sky, ground, row, sat, k) => d => { const s = max(sky(vec3(d.x, max(d.y, .004), d.z).normalize()), 0), g = mix(vec3(lum(s)), s, sat).mul(k), a = d.z.atan(d.x), top = texture(res.noise, vec2(a.mul(1.9), .31)).x.mul(.075).add(texture(res.noise, vec2(a.mul(8.3), .77)).y.mul(.03)).add(.005), r = mix(g, row, smoothstep(top.add(.006), top.sub(.006), d.y)); return mix(ground.mul(texture(res.noise, vec2(d.x, d.z).div(max(d.y.negate(), .05)).mul(.07)).x.mul(.5).add(.75)), r, smoothstep(-.035, -.008, d.y)); };
    const W = [world(d => day(res, d), mix(vec3(.235, .24, .215), vec3(.050, .053, .056), cloudy), mix(vec3(.085, .125, .055), vec3(.030, .040, .032), cloudy), .78, .82), world(d => night(res, d), vec3(.0042, .0040, .0037), vec3(.0012, .0012, .0011), 1, 1)];
    this.env = W.map((f, k) => { const es = new THREE.Scene(), pg = new THREE.PMREMGenerator(R), e = { rt: null, draw() { e.rt = pg.fromScene(es, 0, .1, 10000, { renderTarget: e.rt }); } }; es.add(new THREE.Mesh(this.geo, dome(f))); later(() => { e.draw(); if (this.night === k) scene.environment = e.rt.texture; }); return e; });
    this.mesh = new THREE.Mesh(this.geo, this.look[0]); this.mesh.frustumCulled = false; scene.add(this.mesh);
  }
  /* the sun of a circuit; returns its direction */
  sunOf(id) { const [a, e, f, c] = SUNS[id] || [225, 46, 1, .1], A = a / 57.2958, E = e / 57.2958, v = sun.dir.value.set(Math.sin(A) * Math.cos(E), Math.sin(E), -Math.cos(A) * Math.cos(E)); sun.az.value = Math.atan2(v.z, v.x); sun.el.value = e / 90; sun.flip.value = f; sun.clear.value = c; this.done = -1; return { dir: v.clone(), high: e }; }
  /* dark: 0 day, 1 night; c = how closed the clouds are. The light is worked out again when it has changed enough to matter */
  set(dark, c) { const n = dark ? 1 : 0, e = this.env[n]; cloudy.value = c; sun.disc.value = Math.max(0, 1 - c * 1.6); if (this.night !== n) { this.night = n; this.mesh.material = this.look[n]; this.done = -1; } if (Math.abs(c - this.done) > .045 || (c !== this.done && (c === 0 || c === 1))) { this.done = c; if (e.rt) { const t = this.R.getRenderTarget(); e.draw(); this.R.setRenderTarget(t); this.scene.environment = e.rt.texture; } } }
}
