// A simulated human hand on a mouse: 220 ms reaction (wait = 13 pictures; somebody who knows the circuit acts earlier, wait = 7), about five movements a second, trembling; aims at the racing line; lifts and brakes for bf x the best possible speed
import { real as rig, H } from './rig.mjs'; import { rng, wrapA, clamp } from '../src/sim/util.js';
export const hand = (R, bf, { helpL = 1, brakeHelp = 1, seed = 5, laps = 1, grid = true, wait = 13 } = {}) => {
  const { T, car, help } = R, rn = rng(seed), u = {}; car.reset(T.L - 60, 0, grid ? 0 : 40); car.dist = -60; let t = 0, t0 = 0, off = 0, offN = 0, was = 0, tgt = 0, goal = 0, left = 0, gas = 0, brk = 0, xfM = 0, spin = 0, wall = 0; const q = [], times = []; let mv = 0;
  for (let i = 0; i < 60 * 200 && times.length < laps; i++) { // one turn of this loop = 1/60 s
    const v = Math.max(car.vx, 1), la = Math.max(8, v * .42), p = T.place(car.s + la, T.samp(T.line, car.s + la), {}), e = wrapA(Math.atan2(p.x - car.x, p.z - car.z) - car.psi); q.push(-e * 3);
    if (q.length > wait) { const want = clamp(q[q.length - 1 - wait], -1, 1); if (i % 11 === 0) { const mm = (want - tgt) / .06, am = Math.abs(mm); goal = am < .25 ? 0 : Math.sign(mm) * Math.min(30, am * .8); goal += (rn() + rn() + rn() - 1.5) * (.55 + .12 * Math.abs(goal)) * (am < .25 ? .4 : 1); left = 8; } if (left > 0) { left--; tgt = clamp(tgt + goal / 8 * .06, -1, 1); } }
    const br = car.vx > T.samp(T.prof, car.s + car.vx * .03) * bf + 1; const g0 = br ? 0 : 1, b0 = br ? 1 : 0;
    for (let k = 0; k < 16; k++) { gas += (g0 - gas) * (1 - Math.exp(-H * 14)); brk += (b0 - brk) * (1 - Math.exp(-H * 16)); help.act(car, tgt, gas, brk < .03 ? 0 : brk, helpL, brakeHelp, H, u); car.step(H, u); car.ers = Math.max(car.ers, .2); }
    t += 1 / 60; mv += Math.abs(tgt); if (car.off > 2) { off += 1 / 60; if (!was) offN++; } was = car.off > 2; xfM = Math.max(xfM, car.xf); if (Math.abs(car.vy) > .35 * Math.max(car.vx, 6)) spin += 1 / 60; if (Math.abs(car.lat) > 30 || !isFinite(car.x)) { wall++; car.reset(car.s, 0, 20); }
    if (car.dist >= (times.length + 1) * T.L) { times.push(t - t0); t0 = t; }
  } return { times, off, offN, spin, wall, mv };
};
if (process.argv[1].endsWith('hand.mjs')) { const ids = (process.argv[2] || 'redbullring').split(','); for (const id of ids) { const R = rig(id); let o = id.padEnd(12) + ' perfect ' + R.R.time.toFixed(1); for (const [helpL, bh] of [[1, 1], [1, 0], [2, 1]]) o += '\n  help ' + helpL + ' brake help ' + bh + ' ' + [.8, .9, 1, 1.1].map(bf => { const r = hand(R, bf, { helpL, brakeHelp: bh }); return `x${bf} ${r.times[0]?.toFixed(1)} off ${r.off.toFixed(1)}s/${r.offN} spin ${r.spin.toFixed(1)}${r.wall ? ' LOST ' + r.wall : ''}`; }).join(' | '); console.log(o); } }
