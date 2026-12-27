// Words for numbers, times, gaps and names, as a commentator says them.
const ONES = 'zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen'.split(' '), TENS = '- - twenty thirty forty fifty sixty seventy eighty ninety'.split(' ');
/* 0..9999 in words, British: three hundred and twelve */
export const num = n => {
  if (!(n >= 0 && n < 1e4)) return String(n); if (n < 20) return ONES[n]; if (n < 100) return TENS[Math.floor(n / 10)] + (n % 10 ? '-' + ONES[n % 10] : '');
  const big = n < 1000 ? 100 : 1000, r = n % big; return num(Math.floor(n / big)) + (big === 100 ? ' hundred' : ' thousand') + (r ? (r < 100 ? ' and ' : ' ') + num(r) : '');
};
const ORD = { 1: 'first', 2: 'second', 3: 'third', 5: 'fifth', 8: 'eighth', 9: 'ninth', 12: 'twelfth' };
export const ord = n => n < 20 ? ORD[n] || ONES[n] + 'th' : n % 10 ? TENS[Math.floor(n / 10)] + '-' + ord(n % 10) : TENS[n / 10].replace(/y$/, 'ieth');
export const count = (n, one, many = one + 's') => num(n) + ' ' + (n === 1 ? one : many);
/* a gap between two cars. short: "four tenths" instead of "four tenths of a second" */
export const gapW = (g, short) => {
  if (g == null || !(g >= 0)) return null; const n = Math.round(g * 10), of = short ? '' : ' of a second';
  if (n < 1) return 'less than a tenth' + of; if (n === 1) return 'a tenth' + of; if (n === 5) return 'half a second'; if (n < 10) return num(n) + ' tenths' + of; if (n === 10) return 'one second';
  return g < 9.95 ? (n % 10 ? (n / 10).toFixed(1) : num(n / 10)) + ' seconds' : g < 60 ? Math.round(g) + ' seconds' : 'more than a minute';
};
/* a difference between two laps: finer than a gap */
export const diffW = d => { d = Math.abs(d); const h = Math.round(d * 100); return h < 1 ? 'a few thousandths' : h === 1 ? 'a hundredth' : h < 10 ? num(h) + ' hundredths' : gapW(d, 1); };
/* 1:04.3 or 1:04.321, and 24.8 below a minute. Cut off, not rounded, like a real stopwatch */
export const timeW = (t, digits = 1) => { const k = 10 ** digits, q = Math.floor(t * k + 1e-6), m = Math.floor(q / k / 60), s = Math.floor(q / k) % 60, f = String(q % k).padStart(digits, '0'); return m ? m + ':' + String(s).padStart(2, '0') + '.' + f : s + '.' + f; };
const spell = d => [...d].map(c => ONES[+c]).join(' ');
const year = y => { const a = Math.floor(y / 100), b = y % 100; return y >= 2000 && y < 2010 ? 'two thousand' + (b ? ' and ' + num(b) : '') : num(a) + ' ' + (b === 0 ? 'hundred' : b < 10 ? 'oh ' + num(b) : num(b)); };
/* the text as the voice gets it: every number in words */
export const spoken = t => t
  .replace(/(\d+):(\d\d)\.(\d+)/g, (_, m, s, d) => num(+m) + ' ' + (s === '00' ? (m === '1' ? 'minute' : 'minutes') : +s < 10 ? 'oh ' + num(+s) : num(+s)) + ' point ' + spell(d))
  .replace(/(\d+)\.(\d+)/g, (_, a, b) => num(+a) + ' point ' + spell(b))
  .replace(/\b(19\d\d|20\d\d)\b(?! (metres|kilometres|people|cars|laps))/g, (_, y) => year(+y))
  .replace(/\d{5,}/g, spell).replace(/\d+/g, n => num(+n)).replace(/\.\.\. ?/g, ', ');
/* capital letters at the start of every sentence */
export const cap = t => t.replace(/(^|[^.][.!?] )([a-z])/g, (_, b, c) => b + c.toUpperCase());
/* "L. Moretti" and "Luca Moretti" are both called Moretti */
export const surname = n => { if (!n) return null; const w = String(n).trim().split(/\s+/); const n0 = w.length; while (w.length > 1 && /^(\S{1,2}\.)+$/.test(w[0])) w.shift(); return (w.length === n0 && n0 > 1 ? w.slice(1) : w).join(' '); };
