// Turns a wanted yaw rate into a front wheel angle, the way a skilled driver's hands do: enough slip on the front tyres to bring the nose round,
// less or even opposite lock when the tail steps out. Only real tyre forces are used, nothing pushes the car from outside.
import { clamp, lerp, ss } from './util.js';
import { curve, curveInv, muAt, aeroV } from './car.js';

/* w: wanted yaw rate (rad/s, right positive). kp: how sharply (1/s). lim: largest front slip in units of the best slip. Returns the wheel angle */
export const steerFor = (car, w, kp = 12, lim = 1.1) => {
  const sp = car.sp, W = car.w, m = car.mass, v = Math.max(car.vx, 1), Iz = m * sp.k2;
  const capF = W[0].mu * W[0].Fz + W[1].mu * W[1].Fz || 1, ap = sp.apF * lerp(1.06, .88, ss(25, 80, v));
  const Fr = W[2].Fy + W[3].Fy, dFx = ((W[1].Fx - W[0].Fx) * sp.tf + (W[3].Fx - W[2].Fx) * sp.tr) / 2;
  const want = (Iz * kp * (w - car.r) + sp.b * Fr + dFx) / sp.a, fy = clamp(want / capF, -1.05, 1.05);
  // part of the tyre that the brakes use up
  const xk = (Math.abs(W[0].k) + Math.abs(W[1].k)) / 2 / sp.kp; let xa = Math.abs(curveInv(Math.min(Math.abs(fy), .985)));
  if (xk > .15) for (let i = 0; i < 4; i++) { const x = Math.hypot(xa, xk); xa = Math.min(lim, Math.abs(fy) * x / Math.max(curve(x), .2)); }
  if (Math.abs(fy) > .985) xa = Math.max(xa, 1 + (Math.abs(fy) - .985) * 4);
  const al = Math.min(xa, lim) * ap * Math.sign(fy), kin = 1 - ss(2.5, 7, v);
  const dyn = Math.atan((car.vy + sp.a * car.r) / v) + al, geo = Math.atan((sp.a + sp.b) * w / v);
  return clamp(lerp(dyn, geo, kin), -.40, .40);
};

/* the largest steady sideways acceleration (m/s2) of the car on its tyres right now, with power enough to hold the speed */
export const latMax = (sp, v, an, rho, grip = 1, drs = 0) => {
  const m = sp.m + sp.fuel, L = sp.a + sp.b, q = .5 * rho * v * v, DF = q * sp.ClA * aeroV(v) * (drs ? sp.drsCl : 1), bf = sp.aeroF, drag = q * sp.CdA;
  const Nf = m * an * sp.b / L + DF * bf, Nr = m * an * sp.a / L + DF * (1 - bf), Kf = sp.kf * sp.tf * sp.tf / 2 + sp.arbF * sp.tf, Kr = sp.kr * sp.tr * sp.tr / 2 + sp.arbR * sp.tr, sf = Kf / (Kf + Kr);
  let ay = 25;
  for (let it = 0; it < 14; it++) {
    const M = m * ay * sp.h, dF = Math.min(M * sf / sp.tf, Nf * .48), dR = Math.min(M * (1 - sf) / sp.tr, Nr * .48);
    const cap = (N, d) => { const i = N / 2 - d, o = N / 2 + d; return muAt(sp, i) * i + muAt(sp, o) * o; };
    const cF = sp.muY * grip * cap(Nf, dF), cR0 = sp.muY * sp.rearMu * grip * cap(Nr, dR), Ff = m * ay * sp.b / L, Fx = drag + Ff * .075 + m * .15, rx = sp.muX / sp.muY;
    const cR = Math.sqrt(Math.max(cR0 * cR0 - (Fx / rx) ** 2, cR0 * cR0 * .1));
    ay = lerp(ay, Math.min(cF * L / (m * sp.b), cR * L / (m * sp.a)), .6);
  }
  return ay;
};
/* straight-line braking of the tyres alone, m/s2 */
export const brakeMax = (sp, v, an, rho, grip = 1) => {
  const m = sp.m + sp.fuel, L = sp.a + sp.b, q = .5 * rho * v * v, DF = q * sp.ClA * aeroV(v); let ax = 20;
  for (let i = 0; i < 10; i++) { const tr = m * ax * sp.h / L, Nf = m * an * sp.b / L + DF * sp.aeroF + tr, Nr = Math.max(100, m * an * sp.a / L + DF * (1 - sp.aeroF) - tr); const cf = sp.muX * grip * muAt(sp, Nf / 2) * Nf, cr = sp.muX * sp.rearMu * grip * muAt(sp, Nr / 2) * Nr; ax = lerp(ax, Math.min(cf + cr, cf / sp.bias, sp.brkMax) / m, .6); }
  return ax * .965;
};
/* push of the engine at speed v (force / mass), limited by the rear tyres; ay = sideways acceleration at the same time as part of the largest */
export const driveMax = (sp, v, an, rho, grip, part, P) => {
  const m = sp.m + sp.fuel, L = sp.a + sp.b, q = .5 * rho * v * v, DF = q * sp.ClA * aeroV(v); let ax = 10;
  for (let i = 0; i < 6; i++) { const Nr = m * an * sp.a / L + DF * (1 - sp.aeroF) + m * ax * sp.h / L, c = sp.muX * sp.rearMu * grip * muAt(sp, Nr / 2) * Nr * .95 * Math.sqrt(Math.max(.02, 1 - part * part)); ax = lerp(ax, Math.min(P / Math.max(v, 5), c, 4 * sp.Tmax / sp.R / 1) / m, .7); }
  return ax;
};
