# longitude/latitude -> metres of the game (x east, z south), one circuit at a time
import os, json, re, math, numpy as np
H = os.path.dirname(os.path.abspath(__file__)); D = os.path.join(H, '..', 'data'); A = os.path.join(H, '..', '..', 'assets')
G = {f['properties']['id']: f['geometry']['coordinates'] for f in json.load(open(os.path.join(A, 'f1-circuits.geojson'), encoding='utf8'))['features']}
M = dict((b, a) for a, b in re.findall(r"^\['([\w-]+)','(\w+)'", open(os.path.join(A, 'circuit-heights-and-corners.js'), encoding='utf8').read(), re.M))
PTS = json.load(open(os.path.join(A, 'circuit-points.json')))
def fit(i):
    c = np.array(G[M[i]])[:, :2]; p = np.array(PTS[M[i]])[:, :2]; o = c.mean(0); kx = 111320 * math.cos(math.radians(o[1])); ky = 111132.0; q = (c - o) * [kx, -ky]
    def solve(a, b): s = np.c_[a, np.ones(len(a))]; m, *_ = np.linalg.lstsq(s, b, rcond=None); return m
    n = min(len(p), len(q)); m = solve(q[:n], p[:n]); use = lambda a, m: np.c_[a, np.ones(len(a))] @ m
    if abs(use(q[:n], m) - p[:n]).max() > 5: m = np.array([[1, 0], [0, 1], [0, 0.]])
    g = np.array(json.load(open(os.path.join(D, 'geo', i + '.json')))['pts'])
    # the game's line was scaled to the official length and smoothed: follow it (turn, size, place), nearest points only
    dense = np.concatenate([np.linspace(q[k], q[(k + 1) % len(q)], 6, endpoint=False) for k in range(len(q))]); full = g; g = g[::2]
    for it in range(40):
        P = use(dense, m); d = ((P[:, None] - g[None]) ** 2).sum(-1); j = d.argmin(1); e = np.sqrt(d.min(1)); ok = e <= max(8, np.percentile(e, 55 if i == 'singapore' else 80)); a = dense[ok]; b = g[j[ok]]; ca = a.mean(0); cb = b.mean(0); z = ((b - cb)[:, 0] + 1j * (b - cb)[:, 1]) @ np.conj((a - ca)[:, 0] + 1j * (a - ca)[:, 1]) / ((a - ca) ** 2).sum(); R = np.array([[z.real, z.imag], [-z.imag, z.real]]); m = np.r_[R, [cb - ca @ R]]
    f = lambda ll: use((np.asarray(ll, float) - o) * [kx, -ky], m); f.back = lambda xz: (np.asarray(xz, float) - m[2]) @ np.linalg.inv(m[:2]) / [kx, -ky] + o; f.scale = abs(z); return f
