// Hands and feet of the player: mouse (normal pointer movement, as in the accepted game), keyboard, gamepad, touch.
import { clamp, ss, damp } from './sim/util.js'; import { felt } from './sim/car.js';
const FULL = 1000; // pointer travel in screen pixels from straight to full lock at steering speed 1
export class Input {
  /* on: { view, rescue, mute, pause, resume, hud, sens(v), playing(), paused() } */
  constructor(cv, S, on) {
    Object.assign(this, { cv, S, on, K: {}, ml: 0, mr: 0, locked: false, ok: true, touch: null, tgt: 0, gas: 0, brk: 0, boost: 0, keyed: 0, pad: null });
    document.addEventListener('pointerlockchange', () => { const was = this.locked; this.locked = document.pointerLockElement === cv; if (was && !this.locked && on.playing()) on.pause(); });
    addEventListener('mousemove', e => { if (!on.playing()) return; if (!e.movementX && this.locked) return;
      this.pad = null; this.keyed = 0;
      // Keep fine corrections near centre, shorten travel towards full lock.
      const range = S.response ? Math.min(610, innerWidth * .43) : FULL;
      const curve = x => S.response ? x * (.78 + .22 * Math.abs(x)) : x;
      // Recover raw travel before adding relative motion so event batching cannot alter steering.
      const raw = S.response ? 2*this.tgt / (.78 + Math.sqrt(.78*.78 + .88*Math.abs(this.tgt))) : this.tgt;
      const travel = this.locked ? raw + e.movementX*S.sens/range
        : (e.clientX - innerWidth/2)*S.sens/range*(S.response ? 1 : 1.25);
      this.tgt = curve(clamp(travel, -1, 1)); });
    addEventListener('wheel', e => { if (!on.playing()) return; S.sens = Math.round(clamp(S.sens * (e.deltaY < 0 ? 1.1 : 1 / 1.1) + (e.deltaY < 0 ? .02 : -.02), .3, 3) * 20) / 20; on.sens(S.sens); }, { passive: true });
    cv.addEventListener('mousedown', e => { if (e.button === 0) this.ml = 1; if (e.button === 2) this.mr = 1; if (on.playing() && !this.locked && this.ok && e.button === 0) this.lock(); e.preventDefault(); });
    addEventListener('mouseup', e => { if (e.button === 0) this.ml = 0; if (e.button === 2) this.mr = 0; }); addEventListener('contextmenu', e => e.preventDefault());
    cv.addEventListener('touchstart', e => { e.preventDefault(); if (!this.touch) this.touch = { x: e.touches[0].clientX, s: this.tgt }; this.touch.n = e.touches.length; }, { passive: false }); cv.addEventListener('touchmove', e => { e.preventDefault(); if (this.touch) this.tgt = clamp(this.touch.s + (e.touches[0].clientX - this.touch.x) * S.sens / 130, -1, 1); }, { passive: false }); cv.addEventListener('touchend', e => { e.preventDefault(); if (e.touches.length) { this.touch.n = e.touches.length; this.touch.x = e.touches[0].clientX; this.touch.s = this.tgt; } else { this.touch = null; this.tgt = 0; } }, { passive: false });
    cv.addEventListener('touchcancel', () => this.reset());
    addEventListener('keydown', e => { const c = e.code; if (on.playing() && /Space|Arrow/.test(c)) e.preventDefault(); if (e.repeat) return; this.K[c] = 1; if (on.playing()) { if (c === 'KeyC') on.view(); if (c === 'KeyR') on.rescue(); if (c === 'KeyM') on.mute(); if (c === 'KeyH') on.hud(); if (c === 'KeyB') on.box(); if (c === 'KeyT') on.tyre(); if (c === 'KeyE') on.mode(); if (c === 'Escape' || c === 'KeyP') on.pause(); } else if (on.paused() && (c === 'Escape' || c === 'KeyP')) { e.preventDefault(); on.resume(); } });
    addEventListener('keyup', e => { this.K[e.code] = 0; }); addEventListener('blur', () => { this.clear(); if (on.playing()) on.pause(); });
  }
  lock() { const cv = this.cv; if (!cv.requestPointerLock || matchMedia('(pointer:coarse)').matches) return; try { const p = cv.requestPointerLock(); if (p && p.catch) p.catch(() => { this.ok = false; }); } catch { this.ok = false; } }
  unlock() { if (this.locked && document.exitPointerLock) document.exitPointerLock(); }
  clear() { this.K = {}; this.ml = this.mr = 0; this.touch = null; this.boost = 0; }
  reset() { this.clear(); this.pad = null; this.keyed = 0; this.tgt = 0; this.gas = this.brk = 0; this.ok = true; }
  pads() { const now = performance.now(); if (now - (this.pt || 0) < 4) return this.pc || null; this.pt = now; let p = null; try { for (const g of navigator.getGamepads()) if (g && g.connected && (!p || g.timestamp > p.timestamp)) p = g; } catch {} return this.pc = p; }
  /* the gamepad shakes: heavy motor for kerbs, bumps, grass and hits, light motor when the tyres come close to their limit */
  rumble(dt, me, on) {
    const p = this.pad; if (!p || !p.vibrationActuator) return; this.rt = (this.rt || 0) - dt; if (this.rt > 0) return; this.rt = .05; let k = 0; for (const w of me.w) k += w.t === 1 ? .55 : w.t >= 3 ? .8 : Math.min(.5, Math.abs(w.hd) * .12);
    const strong = on ? clamp(k / 4 * ss(4, 45, me.vx) + (this.kick || 0), 0, 1) : 0, weak = on ? clamp(ss(.70, 1.12, felt(Math.max(me.xf, me.xr * .95))) * .8 * ss(4, 15, me.vx), 0, 1) : 0; this.kick = (this.kick || 0) * .55; if (strong < .02 && weak < .02) return; try { p.vibrationActuator.playEffect('dual-rumble', { duration: 90, strongMagnitude: strong, weakMagnitude: weak }); } catch {}
  }
  /* once per tick; me = the player's car */
  step(h, me) {
    const K = this.K, S = this.S, l = K.ArrowLeft || K.KeyA, r = K.ArrowRight || K.KeyD; let gas = this.ml || K.KeyW || K.ArrowUp || (this.touch && this.touch.n === 1), brk = this.mr || K.KeyS || K.ArrowDown || (this.touch && this.touch.n > 1); if (S.pedals === 'auto') gas = 1; let g = gas ? 1 : 0, b = brk ? 1 : 0, bo = K.Space || K.ShiftLeft || K.ShiftRight;
    if (l || r) { const d = r ? 1 : -1; this.tgt = clamp(this.tgt + d * h * (this.tgt * d < 0 ? 5.5 : 2.3), -1, 1); this.keyed = 1; } else if (this.keyed) { this.tgt = damp(this.tgt, 0, 8, h); if (Math.abs(this.tgt) < .01) { this.tgt = 0; this.keyed = 0; } }
    const p = this.pads(); if (p) { const x = p.axes[0] || 0, dz = Math.abs(x) < .06 ? 0 : (Math.abs(x) - .06) / .94 * Math.sign(x), rt = p.buttons[7]?.value || 0, lt = p.buttons[6]?.value || 0; if (dz || rt > .05 || lt > .05) this.pad = p; if (this.pad) { const w = Math.sign(dz) * Math.pow(Math.abs(dz), 1.6); this.tgt += clamp(w - this.tgt, -5 * h, 5 * h); g = Math.max(g, rt); b = Math.max(b, lt); bo = bo || p.buttons[0]?.pressed; } }
    this.gas = damp(this.gas, b > .02 ? 0 : g, 15, h); this.brk = damp(this.brk, b, 17, h); this.boost = bo && this.gas > .5 ? 1 : 0;
    // like a real wheel it wants to run straight: close to the middle it settles there
    if ((!S.response || this.locked) && !this.touch && !this.keyed && !this.pad && me.vx > 8) this.tgt *= 1 - Math.min(1, h * 1.1 * (1 - ss(.03, .16, Math.abs(this.tgt))));
    return this;
  }
}
