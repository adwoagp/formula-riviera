// Shared set-up for driving tests in Node: a circuit with its racing line, speed profile and a car
import { Track } from '../src/sim/track.js'; import { Car, SPEC } from '../src/sim/car.js'; import { tables, racingLine, speedProfile, pathOf, newPath } from '../src/sim/lap.js'; import { Help } from '../src/sim/help.js'; import { oldDef } from './oldtrack.mjs';
export const rig = (id, o = {}) => { const d = o.def || oldDef(id, o.hw || 6.5), sp = { ...SPEC, ...(o.spec || {}) }, T = new Track({ ...d, rough: o.rough ?? 1, rho: o.rho ?? 1.18 }), t = tables(sp, T.rho, 1), R = racingLine(T, t, { sweeps: o.sweeps ?? 2 }); T.line.set(R.lat); T.lk.set(R.path.k); T.prof.set(R.v); return { T, t, R, car: new Car(T, sp), help: new Help(T, t), sp }; };
export const H = 1 / 960;
/* the same for a finished circuit of the game, with its own grip and lines */
import { ctxOf } from './pack.mjs'; import { drsZones } from '../src/sim/zones.js';
export const real = id => { const c = ctxOf(id), { T, sp } = c, t = c.tab[0][1], k = c.lanes.k[1], op = { ds: c.lanes.ds[1] }; let v = speedProfile(T, t, k, null, op); T.prof.set(v); return { T, t, R: { time: op.time }, car: new Car(T, sp), help: new Help(T, t), sp }; };
