// Prepares the graphics programs on all processor cores at once while the loading bar runs, so the game never stands still later.
export class Warm {
  constructor(R) { const b = R.backend, u = b.pipelineUtils, mk = u.createRenderPipeline, dr = b.draw, me = this; this.b = b; this.list = null; this.n = 0;
    u.createRenderPipeline = function (ro, pr) { me.n++; return mk.call(this, ro, pr || me.list); };
    b.draw = function (ro, info) { if (me.list && !this.get(ro.pipeline).pipeline) return; return dr.call(this, ro, info); }; }
  /* steps: functions that together make every picture that uses something new. What is missing is prepared in parallel, then all is drawn for real. on(part done 0..1) */
  async run(steps, on) {
    const wait = () => new Promise(r => { const c = new MessageChannel(); c.port1.onmessage = () => r(); c.port2.postMessage(0); });
    for (let k = 0; k < 4; k++) { const all = []; let i = 0, n = 0; for (const f of steps) { this.list = []; try { f(); } finally { for (const p of this.list) { all.push(p); p.then(() => { n++; }); } this.list = null; } i++; if (on && !k) { on(.5 * i / steps.length); await wait(); } }
      if (!all.length) return; await Promise.all(all.map(p => p.then(() => on && !k && on(.5 + .5 * n / all.length)))); }
  }
}
