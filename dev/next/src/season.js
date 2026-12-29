// A championship: one race on each Grand Prix circuit, points as in Formula One, kept in the saved settings until it is finished.
export const ROUNDS = ['melbourne', 'shanghai', 'suzuka', 'bahrain', 'jeddah', 'miami', 'montreal', 'monaco', 'barcelona', 'redbullring', 'silverstone', 'spa', 'budapest', 'zandvoort', 'monza', 'madrid', 'baku', 'singapore', 'austin', 'mexico', 'interlagos', 'lasvegas', 'lusail', 'abudhabi'];
export const POINTS = [25, 18, 15, 12, 10, 8, 6, 4, 2, 1];
export const newSeason = () => ({ i: 0, pts: {}, wins: {}, seed: Math.random() * 1e6 | 0 });
/* weather of a round: mostly dry, the same whenever it is started again */
export const weatherOf = (s, i = s.i) => { const x = Math.sin((s.seed + 1) * 12.9898 + i * 78.233) * 43758.5453, u = x - Math.floor(x), dry = ['bahrain', 'jeddah', 'lusail', 'abudhabi', 'lasvegas'].includes(ROUNDS[i]); return dry || u < .74 ? 'dry' : u < .86 ? 'light' : u < .93 ? 'heavy' : 'change'; };
/* order: names from first to last; out = names without a result */
export const score = (s, order, out = []) => { order.slice(0, 10).forEach((n, k) => { if (!out.includes(n)) s.pts[n] = (s.pts[n] || 0) + POINTS[k]; }); if (!out.includes(order[0])) s.wins[order[0]] = (s.wins[order[0]] || 0) + 1; s.i++; return s; };
export const table = (s, names) => names.map(n => ({ n, p: s.pts[n] || 0, w: s.wins[n] || 0 })).sort((a, b) => b.p - a.p || b.w - a.w || a.n.localeCompare(b.n));
