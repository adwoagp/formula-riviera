// The voices of the browser (speechSynthesis). Picks two different good English voices and speaks one piece of text at a time.
// Known traps in Chromium that are handled here and in talk.js: the list of voices arrives late; a very long text can stall, so talk.js cuts it;
// speak() right after cancel() can be swallowed, so talk.js waits a moment; an utterance without a reference can lose its end event; some listed voices never make a sound.

const synth = () => typeof speechSynthesis === 'undefined' ? null : speechSynthesis;
const key = v => (v.name || '') + '|' + (v.voiceURI || '');
const TOY = /albert|bad news|bahh|bells|boing|bubbles|cellos|good news|jester|organ|superstar|trinoids|whisper|wobble|zarvox|fred|junior|ralph|kathy|eddy|flo\b|grandma|grandpa|reed|rocko|sandy|shelley|espeak|maisie|ana\b/i;
const MALE = /ryan|thomas|george|guy|david|mark|christopher|eric|roger|steffan|andrew|brian|daniel|oliver|william|liam|connor|james|(^|\W)male|mitchell|luke|prabhat|alfie|elliot|ethan|noah|arthur/i;
/* how good a voice is for us: natural sounding ones first, British before the others */
export const score = v => {
  const n = v.name || '', l = (v.lang || '').replace('_', '-').toLowerCase(); if (!/^en/.test(l)) return -1; if (TOY.test(n)) return 1;
  let s = 20; if (/natural|neural|premium/i.test(n)) s += 60; else if (/online|enhanced/i.test(n)) s += 45; else if (/google/i.test(n)) s += 25; else if (/siri|daniel|serena|kate|oliver/i.test(n)) s += 12;
  if (/microsoft|google|apple|samsung/i.test(n)) s += 6; // a name nobody knows may be an invented one: some browsers add those against tracking
  s += l === 'en-gb' ? 24 : /en-(ie|au|nz|za)/.test(l) ? 14 : l === 'en-us' ? 9 : 5; if (/ryan|thomas|daniel|google uk english male|oliver/i.test(n)) s += 4; return s;
};

export class Voice {
  constructor() { this.bad = new Set(); this.fail = 0; this.pair = null; this.u = null; this.id = 0; this.open = false; const y = synth(); try { if (y) { y.getVoices(); y.addEventListener?.('voiceschanged', () => { this.pair = null; }); } } catch { /* no voices: subtitles only */ } }
  /* the two voices: { a, b, one: only one voice to be had }, or null while there is none */
  voices() {
    const y = synth(); if (!y?.getVoices || this.fail > 3) return null; let all = []; try { all = [...y.getVoices()]; } catch { /* as if empty */ } const sig = all.length + '|' + this.bad.size; if (this.pair?.sig === sig) return this.pair.a ? this.pair : null;
    const r = all.map(v => ({ v, s: this.bad.has(key(v)) ? -1 : score(v) })).filter(x => x.s > 0).sort((x, y) => y.s - x.s); if (!r.length) { this.pair = { sig }; return null; }
    const a = r[0].v, m = MALE.test(a.name); let b = null, bs = 1; for (const x of r.slice(1)) { if (x.v.name === a.name) continue; const s = x.s + (MALE.test(x.v.name) !== m ? 14 : 0); if (x.s > 1 && s > bs) { bs = s; b = x.v; } }
    return this.pair = { sig, a, b: b || a, one: !b };
  }
  /* browsers only let a page speak after a click: say nothing, once, inside the click */
  unlock() { this.fail = 0; if (this.open) return; const y = synth(); if (!y || typeof SpeechSynthesisUtterance === 'undefined') return; try { const u = this.u0 = new SpeechSynthesisUtterance(' '); u.volume = 0; if (y.paused) y.resume(); y.speak(u); this.open = true; } catch { /* stays silent */ } }
  /* text: already in spoken form. who: 0 or 1, e: excitement 0..1. on: { start(), at(letter) at every word, if the voice tells that, end(ok) }. Returns false when there is no voice */
  speak(text, who, e, on) {
    const vs = this.voices(), y = synth(); if (!vs) return false; const id = ++this.id, v = who ? vs.b : vs.a;
    try {
      const u = new SpeechSynthesisUtterance(text); u.voice = v; u.lang = v.lang; u.rate = this.rate(who, e) * (vs.one && who ? .95 : 1); u.pitch = vs.one ? (who ? .8 : 1.08 + e * .14) : who ? .97 : 1 + e * .13; u.volume = this.vol ?? 1;
      u.onstart = () => { if (id === this.id) { this.fail = 0; on.start(); } };
      u.onboundary = x => { if (id === this.id) on.at(x.charIndex); };
      u.onend = () => { if (id === this.id) { this.u = null; on.end(true); } };
      u.onerror = x => { if (id !== this.id) return; this.u = null; const w = x?.error; if (w === 'not-allowed') this.fail += .25; else if (!/interrupted|canceled/.test(w || '')) this.blame(v); on.end(false); };
      this.u = u; this.v = v; if (y.paused) y.resume(); y.speak(u); return true;
    } catch { this.u = null; this.fail++; return false; }
  }
  rate(who, e) { return who ? 1.03 + e * .12 : 1.08 + e * .2; }
  /* this voice did not work: use another one */
  blame(v = this.v) { if (v) this.bad.add(key(v)); this.pair = null; this.fail += .5; }
  stop() { this.id++; if (!this.u) return false; this.u = null; try { synth().cancel(); } catch { /* nothing to stop */ } return true; }
}
