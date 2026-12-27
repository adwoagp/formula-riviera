// The sound of the game as the main loop sees it. All of it is made in synth.js, which runs in the audio thread; this file starts it,
// hands it the state of the car once per picture and tells it about events. Without audio every method quietly does nothing.
//
//   const snd = new Sound();
//   button.onclick = () => snd.init();        // browsers only allow sound after a click
//   snd.update(st, dt);                       // once per picture, also while paused (st.run = false)
//   for (const e of race.events) snd.event(e);
//   snd.stop();                               // back to the menu
//
// st: see NAMES and the comments in state.js, which can fill all of it from a race. Values may jump and may be missing: nothing clicks.
import { makeSynth } from './synth.js';

/* the numbers of st in the order in which they travel to the audio thread */
export const NAMES = ['rpm', 'gear', 'thr', 'brk', 'v', 'shift', 'dir', 'xf', 'xr', 'lock', 'spin', 'load', 'kl', 'kr', 'grass', 'gravel', 'bump', 'scrape', 'side', 'ers', 'regen', 'drs', 'rain', 'film', 'tunnel', 'wall', 'crowd', 'view', 'out', 'run', 'turn', 'far', 'fvr', 'fpan'];
export const SEATS = 8, SEAT = 6; // voices for other cars and numbers per voice. Two more than cars, so that one can fade out while another begins
const AT = Object.fromEntries(NAMES.map((n, i) => [n, i])), VIEWS = { driver: 0, onboard: 1, nose: 2, chase: 3, tv: 4 }, PART = { fl: 0, fr: 0, rw: 1 }, SIDE = { fl: -.5, fr: .5, wh0: -.6, wh1: .6, wh2: -.6, wh3: .6 };
const num = (x, d = 0) => { x = +x; return x > -1e6 && x < 1e6 ? x : d; }; // also turns undefined, null, NaN and endless numbers into d

/* the text of the audio thread: the synth and a few lines that connect it. Nothing is loaded from anywhere */
export const workletCode = () => `const make=${makeSynth};registerProcessor('fr-sound',class extends AudioWorkletProcessor{
constructor(o){super();const n=o.processorOptions.names;this.n=n;this.s=make(sampleRate,n);this.port.onmessage=e=>{const d=e.data;if(d instanceof Float32Array)this.s.set(d);else this.s.say(d)}}
process(i,o){const c=o[0];try{this.s.render(c[0],c[1]||c[0])}catch(e){for(const x of c)x.fill(0);this.port.postMessage(String(e&&e.stack));this.s=make(sampleRate,this.n)}return true}})`;

export class Sound {
  constructor() {
    this.ctx = this.port = this.ready = this.node = null; this.error = this.how = ''; this.vol = .8; this.quiet = false; this.low = 1; this.again = 0;
    this.buf = new Float32Array(NAMES.length + SEATS * SEAT); this.ear = null;
    this.seats = Array.from({ length: SEATS }, (_, i) => ({ on: 0, id: undefined, off: i, x: 0, z: 0, rpm: 0, thr: 0, vr: 0, hit: 0 }));
  }
  /* call it on a click. Calling it again is harmless and wakes a sleeping audio device */
  async init() {
    if (this.ctx && this.ctx.state !== 'running') this.ctx.resume().catch(() => {});
    return this.ready || (this.ready = this.open().catch(e => { this.error = String(e); }));
  }
  async open() {
    const AC = globalThis.AudioContext || globalThis.webkitAudioContext; if (!AC) return;
    let ctx = new AC({ latencyHint: 'interactive' });
    if (ctx.sampleRate > 50000) { const c = new AC({ latencyHint: 'interactive', sampleRate: 48000 }); ctx.close(); ctx = c; } // studio devices: twice the work for nothing one can hear
    this.ctx = ctx; ctx.resume().catch(() => {}); if (!await this.thread(ctx)) this.page(ctx);
    this.say({ vol: this.quiet ? 0 : this.vol, duck: this.low });
    // a hidden tab gets no more pictures: fade out at once instead of holding one note
    globalThis.document?.addEventListener('visibilitychange', () => this.say({ hide: document.hidden }));
  }
  /* Starts the synth in the audio thread. A page opened from disk may not load a worklet from a blob: address (Brave and Edge 159 refuse it unless they
     are started with --allow-file-access-from-files), but a data: address works there. A web server may forbid data: instead, so both are tried */
  async thread(ctx) {
    if (!ctx.audioWorklet) return false; const code = workletCode();
    for (const how of ['data', 'blob']) try {
      const url = how === 'data' ? 'data:text/javascript;charset=utf-8,' + encodeURIComponent(code) : URL.createObjectURL(new Blob([code], { type: 'text/javascript' }));
      try { await ctx.audioWorklet.addModule(url); } finally { if (how === 'blob') URL.revokeObjectURL(url); }
      const node = this.node = new AudioWorkletNode(ctx, 'fr-sound', { numberOfInputs: 0, numberOfOutputs: 1, outputChannelCount: [2], processorOptions: { names: NAMES } });
      node.port.onmessage = e => { this.error = e.data; }; node.connect(ctx.destination); this.port = node.port; this.how = how; return true;
    } catch (e) { this.error = String(e); }
    return false;
  }
  /* no audio thread to be had: the same synth on the page's own thread. It works, but may stutter while the page is busy */
  page(ctx) {
    const s = makeSynth(ctx.sampleRate, NAMES), node = this.node = ctx.createScriptProcessor(2048, 1, 2); node.onaudioprocess = e => s.render(e.outputBuffer.getChannelData(0), e.outputBuffer.getChannelData(1));
    node.connect(ctx.destination); this.port = { postMessage: d => d instanceof Float32Array ? s.set(d) : s.say(d) }; this.how = 'page';
  }
  say(m) { if (this.port) this.port.postMessage(m); }

  get volume() { return this.vol; } set volume(v) { v = Math.min(1, Math.max(0, num(v))); if (v !== this.vol) { this.vol = v; if (!this.quiet) this.say({ vol: v }); } }
  get mute() { return this.quiet; } set mute(m) { m = !!m; if (m !== this.quiet) { this.quiet = m; this.say({ vol: m ? 0 : this.vol }); } }
  /* 0..1 for everything except the signals, while somebody speaks */
  duck(v) { v = Math.min(1, Math.max(0, num(v, 1))); if (Math.abs(v - this.low) > .004) { this.low = v; this.say({ duck: v }); } }
  stop() { this.say({ stop: 1 }); for (const s of this.seats) s.on = 0; }

  update(st, dt) {
    if (!this.port || !st) return;
    if (this.ctx.state !== 'running' && (this.again -= num(dt, .02)) < 0) { this.again = 1; this.ctx.resume().catch(() => {}); } // another program had taken the audio device
    const b = this.buf, n = NAMES.length; for (let i = 0; i < n; i++) b[i] = num(st[NAMES[i]]);
    b[AT.view] = VIEWS[st.view] ?? 0; b[AT.run] = st.run === false ? 0 : 1; if (st.wall === undefined) b[AT.wall] = 99; if (!(b[AT.rpm] > 0) && !b[AT.out]) b[AT.rpm] = 4000;
    this.ear = st.ear || null; this.place(st.others, num(dt, .02)); let j = n; for (const s of this.seats) { b[j] = s.on; b[j + 1] = s.x; b[j + 2] = s.z; b[j + 3] = s.rpm; b[j + 4] = s.thr; b[j + 5] = s.vr; j += SEAT; }
    this.port.postMessage(b);
  }
  /* The list of the nearest cars changes its order all the time. Every car keeps its own voice, or it would jump from one ear to the other.
     A car is known by its id, if there is one, or by being where it was a moment ago. */
  place(list, dt) {
    const S = this.seats; for (const s of S) s.hit = 0; const n = list ? Math.min(list.length, SEATS - 2) : 0;
    for (let i = 0; i < n; i++) {
      const c = list[i]; if (!c) continue; let best = null, d0 = 5 + 160 * dt;
      for (const s of S) if (s.on && !s.hit) { if (c.id !== undefined ? s.id === c.id : false) { best = s; break; } if (c.id === undefined) { const d = Math.abs(s.x - c.x) + Math.abs(s.z - c.z); if (d < d0) { d0 = d; best = s; } } }
      if (!best) for (const s of S) if (!s.on && !s.hit && (!best || s.off > best.off)) best = s; if (!best) continue;
      best.on = best.hit = 1; best.off = 0; best.id = c.id; best.x = num(c.x, 99); best.z = num(c.z, 99); best.rpm = num(c.rpm, 8000); best.thr = num(c.thr); best.vr = num(c.vr);
    }
    for (const s of S) if (!s.hit) { s.on = 0; s.off += dt; }
  }

  /* what happened in the race: the objects of race.events */
  event(e) {
    if (!this.port || !e) return; const t = e.t; let g = 1, pan = 0;
    if (t === 'touch' || t === 'wall' || t === 'break' || t === 'out') {
      const ear = this.ear, x = e.x, z = e.z; pan = t === 'wall' ? num(e.side) * .7 : SIDE[e.part] || 0;
      if (ear && x !== undefined) { const dx = x - ear.x, dz = z - ear.z, s = Math.sin(ear.psi), k = Math.cos(ear.psi), r = -k * dx + s * dz, d = Math.hypot(dx, dz); g = e.me && d < 12 ? 1 : 1 / (1 + (d / 14) ** 1.5); pan = r / Math.max(d, 1.2) * .8; }
      else if (!e.me) { if (t !== 'touch' && t !== 'wall') return; g = .12; } // somewhere else on the circuit
      if (!e.me && t === 'out') return; if (g < .015) return;
    }
    else if (t === 'finish' || t === 'drs') { if (e.me === false) return; } else if (t !== 'light' && t !== 'go' && t !== 'sector' && t !== 'lap') return;
    const part = e.part; this.say({ ev: { t, n: num(e.n), J: num(e.J, 1), soft: num(e.soft), pan: num(pan), g: num(g), part: part ? part[0] === 'w' ? 2 : PART[part] || 0 : 0, lvl: num(e.lvl, 1), best: !!e.best } });
  }
}
