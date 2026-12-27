# Open map data -> small files for the game: python dev/next/tools/maps.py <id,id|all> ; writes data/maps/<id>.gz (header line of JSON, then the arrays). Several circuits at once.
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); from mapfit import *
import gzip, struct, collections
from shapely.geometry import Polygon, LineString, MultiPolygon, Point, box as Box; from shapely.ops import unary_union, polygonize, linemerge; from shapely.strtree import STRtree; from shapely import affinity, make_valid
from rasterio.features import rasterize; from rasterio.transform import Affine
OUT = os.path.join(D, 'maps'); FAR = 14400
# usual number of floors of a town block without data
FLOORS = dict(monaco=7, singapore=9, baku=6, lasvegas=3, miami=2, jeddah=4, melbourne=3, montreal=4, madrid=5, barcelona=4, monza=4, interlagos=2, mexico=3, shanghai=6, abudhabi=5, sepang=2, istanbul=4, imola=4, zandvoort=3)
def blur(a, s):
    r = max(1, int(3 * s)); k = np.exp(-.5 * (np.arange(-r, r + 1) / s) ** 2); k /= k.sum()
    for ax in (0, 1): p = np.pad(a, [(r, r) if q == ax else (0, 0) for q in (0, 1)], mode='edge'); a = sum(k[j] * np.take(p, np.arange(j, j + a.shape[ax]), axis=ax) for j in range(2 * r + 1))
    return a
def mini(a, r, f=np.minimum):
    for ax in (0, 1):
        p = np.pad(a, [(r, r) if q == ax else (0, 0) for q in (0, 1)], mode='edge'); b = np.take(p, np.arange(0, a.shape[ax]), axis=ax)
        for j in range(1, 2 * r + 1): b = f(b, np.take(p, np.arange(j, j + a.shape[ax]), axis=ax))
        a = b
    return a
def sdf(m, step, lim):  # metres from the edge of a mask, positive inside, up to lim
    r = int(lim / step) + 1
    def one(q):
        d = np.where(q, 0., 1e9)
        for ax in (0, 1): p = np.pad(d, [(r, r) if z == ax else (0, 0) for z in (0, 1)], constant_values=1e9); d = np.min([np.take(p, np.arange(j, j + d.shape[ax]), axis=ax) + ((j - r) * step) ** 2 for j in range(2 * r + 1)], axis=0)
        return np.sqrt(np.minimum(d, lim * lim))
    return np.where(m, one(~m) - step / 2, step / 2 - one(m))
def shape(e, f):
    if e['type'] == 'way':
        g = e.get('geometry') or []; p = f([(q['lon'], q['lat']) for q in g]) if len(g) > 1 else []; return p, len(g) > 3 and g[0] == g[-1]
    outs, ins = [], []
    for m in e.get('members', []):
        g = m.get('geometry')
        if g and len(g) > 1: (ins if m.get('role') == 'inner' else outs).append(LineString(f([(q['lon'], q['lat']) for q in g])))
    if not outs: return None, False
    P = unary_union(list(polygonize(unary_union(outs)))); 
    if ins: P = P.difference(unary_union(list(polygonize(unary_union(ins)))))
    return P, True
def poly(p):
    if isinstance(p, np.ndarray): p = Polygon(p)
    if p is None or not hasattr(p, 'geom_type'): return None
    return p if p.is_valid else p.buffer(0)
def run(i):
    f = fit(i); pts = np.array(json.load(open(os.path.join(D, 'geo', i + '.json')))['pts']); lo, hi = pts.min(0), pts.max(0); C = (lo + hi) / 2; road = LineString(np.r_[pts, pts[:1]]); z = np.load(os.path.join(D, 'dem', i + '.npz')); raw = z['h'] / 10.; W, N, S = float(z['west']), float(z['north']), float(z['step'])
    bad = raw < -90; raw = np.where(bad, 0, raw)
    def dem(x, y, a=raw):  # heights at game places
        ll = f.back(np.c_[x.ravel(), y.ravel()]); u = np.clip((ll[:, 0] - W) / S - .5, 1, a.shape[1] - 2.01); v = np.clip((N - ll[:, 1]) / S - .5, 1, a.shape[0] - 2.01); c = u.astype(int); r = v.astype(int); u -= c; v -= r; return ((a[r, c] * (1 - u) + a[r, c + 1] * u) * (1 - v) + (a[r + 1, c] * (1 - u) + a[r + 1, c + 1] * u) * v).reshape(x.shape)
    grid = lambda half, step: (lambda n0, n1: (C[0] - n0 * step, C[1] - n1 * step, 2 * n0 + 1, 2 * n1 + 1))(int(half[0] // step) + 1, int(half[1] // step) + 1)
    mesh = lambda g, step: np.meshgrid(g[0] + np.arange(g[2]) * step, g[1] + np.arange(g[3]) * step); aff = lambda g, step: Affine(step, 0, g[0] - step / 2, 0, step, g[1] - step / 2)
    half = (hi - lo) / 2; els = json.load(gzip.open(os.path.join(D, 'osm', i + '.json.gz')))['elements']
    near = half + 1300; cs = 25.; cg = grid(half + 5000, cs); cover, water, B, roads, rows, places, coast = [], [], [], [], [], [], []; rank = dict(residential=(4, 1), commercial=(4, 2), retail=(4, 2), industrial=(4, 2), farmland=(3, 3), orchard=(7, 3), vineyard=(7, 3), meadow=(2, 4), grass=(2, 4), park=(2, 1.5), golf_course=(2, 1.6), scrub=(5, 5), forest=(1, 6), wood=(1, 6), beach=(6, 7), sand=(6, 7))
    for e in els:
        t = e.get('tags') or {}
        if e['type'] == 'node':
            if t.get('place'): p = f([(e['lon'], e['lat'])])[0]; places.append((p, t['place']))
            continue
        if t.get('natural') == 'coastline': p, _ = shape(e, f); coast.append(LineString(p)); continue
        if 'building' in t:
            p, ok = shape(e, f); p = poly(p) if ok else None
            if p is not None and not p.is_empty and p.area > 14: B.append((p, t))
            continue
        if t.get('highway') or t.get('waterway'):
            p, _ = shape(e, f)
            if isinstance(p, np.ndarray) and len(p) > 1: (roads if t.get('highway') else rows).append((p, t))
            continue
        k = t.get('natural') or t.get('landuse') or t.get('leisure'); p, ok = shape(e, f)
        if not ok: continue
        p = poly(p)
        if p is None or p.is_empty: continue
        if k in ('water', 'marina'): water.append(p) if k == 'water' else 0
        elif k in rank: cover.append((rank[k][1], rank[k][0], p))
    cover.sort(key=lambda q: q[0]); sh = (cg[3], cg[2]); cov = rasterize(((p, k) for _, k, p in cover), out_shape=sh, transform=aff(cg, cs), fill=0, dtype='uint8') if cover else np.zeros(sh, 'uint8')
    if B: b = rasterize(((p, 1) for p, _ in B), out_shape=sh, transform=aff(cg, cs), dtype='uint8', all_touched=True).astype(float); b = blur(b, 1.6); cov[(b > .22) & (cov != 1)] = 4
    # heights: the satellite sees roofs and tree tops; take trees and houses off, then calm the noise
    ns = 40.; ng = grid(half + 1900, ns); X, Z = mesh(ng, ns); hn = np.mean([dem(X + a, Z + b) for a in (-13, 0, 13) for b in (-13, 0, 13)], axis=0)
    at = lambda m, X, Z: m[np.clip(((Z - cg[1]) / cs + .5).astype(int), 0, sh[0] - 1), np.clip(((X - cg[0]) / cs + .5).astype(int), 0, sh[1] - 1)]
    wood = blur((at(cov, X, Z) == 1).astype(float), .7); town = blur((at(cov, X, Z) == 4).astype(float), 1.); hn = hn - 13 * wood; op = blur(mini(mini(hn, 2), 2, np.maximum), 1.4); hn = blur(np.where(town > .02, hn * (1 - town) + op * town, hn), .8)
    fs = 200.; fg = grid([FAR, FAR], fs); Xf, Zf = mesh(fg, fs); hf = blur(np.mean([dem(Xf + a, Zf + b) for a in (-70, 0, 70) for b in (-70, 0, 70)], axis=0), .5)
    # water: drawn lakes, rivers and harbours, and everything the satellite map keeps perfectly level
    flat = np.ones(raw.shape, bool)
    for a, b in ((0, 1), (1, 0), (0, -1), (-1, 0), (1, 1), (-1, -1)): flat &= np.roll(raw, (a, b), (0, 1)) == raw
    flat = mini(flat.astype('uint8'), 1, np.maximum); flat = mini(flat, 1); isw = lambda X, Z: (lambda q: q.reshape(X.shape))((lambda ll: flat[np.clip(((N - ll[:, 1]) / S).astype(int), 0, raw.shape[0] - 1), np.clip(((ll[:, 0] - W) / S).astype(int), 0, raw.shape[1] - 1)] > 0)(f.back(np.c_[X.ravel(), Z.ravel()])))
    import shapely
    Xc, Zc = mesh(cg, cs); region = Box(cg[0] - cs, cg[1] - cs, cg[0] + cg[2] * cs, cg[1] + cg[3] * cs); sea = []
    if coast:
        for g in polygonize(unary_union([region.exterior] + [c.intersection(region) for c in coast])):  # the coast cuts the map into land and sea; the sea is what the satellite sees as level
            if g.area < 4000: continue
            bx = g.bounds; P = np.random.default_rng(1).uniform(bx[:2], bx[2:], (900, 2)); P = P[shapely.contains_xy(g, P[:, 0], P[:, 1])]
            if len(P) > 4 and isw(P[:, :1], P[:, 1:]).mean() > .5: sea.append(g)
    ws = [p for p in water if p.area > 1500] + sea; wd0 = [];
    for p in ws:
        q = p.representative_point(); m = shapely.points(np.array([[q.x, q.y]])); bx = p.bounds; P = np.random.default_rng(2).uniform(bx[:2], bx[2:], (200, 2)); P = P[shapely.contains_xy(p, P[:, 0], P[:, 1])]; P = P if len(P) else np.array([[q.x, q.y]]); wd0.append((p, float(np.median(dem(P[:, :1], P[:, 1:]))), p.area / (p.distance(road) + 200) ** 2))
    lvl = None; info = {}; wat = np.zeros(sh, bool); n1 = n2 = None; wf = 120.; wg = grid([FAR, FAR], wf); Xw, Zw = mesh(wg, wf); dc = np.sqrt((Xc - np.clip(Xc, lo[0], hi[0])) ** 2 + (Zc - np.clip(Zc, lo[1], hi[1])) ** 2)
    if wd0:
        lvl = max(wd0, key=lambda q: sum(w for _, l, w in wd0 if abs(l - q[1]) < 2.5))[1]; U = unary_union([p for p, l, _ in wd0 if abs(l - lvl) < 4.5]).difference(road.buffer(9)).simplify(2); pt = shapely.points(Xc, Zc); wat = shapely.contains_xy(U, Xc, Zc); edge = U.boundary.difference(region.exterior.buffer(cs * 1.5)); d = shapely.distance(shapely.prepare(edge) or edge, pt) if not edge.is_empty else np.full(sh, 260.); n1 = np.where(wat, d, -d)
        far = isw(Xw, Zw) & (abs(dem(Xw, Zw) - lvl) < 4.5); n2 = sdf(far, wf, 1200)
    base = float(np.mean(dem(pts[:, 0], pts[:, 1])))
    # houses
    known = []; o = []
    def tall(t):
        try: return float(re.sub(r'[^0-9.]', '', t['height'].split(';')[0])) if 'height' in t else 3.15 * float(t['building:levels'].split(';')[0]) + 1.2 if 'building:levels' in t else None
        except Exception: return None
    for p, t in B:
        h = tall(t)
        if h and 2 < h < 700: known.append((p.centroid.x, p.centroid.y, h, p.area))
    K = np.array(known) if known else np.zeros((0, 4)); fl0 = FLOORS.get(i, 2); keep = []
    for p, t in B:
        k = t['building']
        if k in ('grandstand', 'roof', 'carport', 'construction', 'ruins', 'stadium', 'bridge', 'tent', 'collapsed', 'no') or p.distance(road) < 6: continue
        g = max(p.geoms, key=lambda q: q.area) if hasattr(p, 'geoms') else p
        if g.geom_type != 'Polygon': continue
        c = g.centroid; d = road.distance(c); a = g.area; r = g.minimum_rotated_rectangle
        if r.geom_type != 'Polygon' or d > 1250 or a < 22: continue
        e = np.array(r.exterior.coords)[:4]; s1, s2 = e[1] - e[0], e[2] - e[1]; w, q = np.hypot(*s1), np.hypot(*s2)
        if q > w: s1, w, q = s2, q, w
        if q < 2.5: continue
        kind = {'house': 0, 'detached': 0, 'semidetached_house': 0, 'terrace': 0, 'bungalow': 0, 'villa': 0, 'farm': 4, 'barn': 4, 'cowshed': 4, 'stable': 4, 'farm_auxiliary': 4, 'garage': 6, 'garages': 6, 'shed': 6, 'hut': 6, 'service': 6, 'greenhouse': 6, 'industrial': 3, 'warehouse': 3, 'hangar': 3, 'manufacture': 3, 'sports_hall': 3, 'church': 5, 'chapel': 5, 'cathedral': 5, 'apartments': 1, 'residential': 1, 'hotel': 1, 'dormitory': 1, 'office': 2, 'commercial': 2, 'retail': 2, 'public': 2, 'hospital': 2, 'school': 2, 'university': 2}.get(k, -1); h = tall(t)
        if kind < 0: kind = 6 if a < 45 else 0 if a < 260 and fl0 < 4 or a < 90 else 3 if a > 2500 and fl0 < 5 else 1
        if kind == 1 and a < 190 and fl0 < 4: kind = 0
        if not h or not 2 < h < 700:
            u = None
            if kind in (0, 1, 2) and len(K): m = (abs(K[:, 0] - c.x) < 130) & (abs(K[:, 1] - c.y) < 130); u = np.median(K[m, 2]) if m.sum() > 2 else None
            sd = (c.x * 12.9 + c.y * 7.7) % 1; h = {0: 5.4 if a > 70 else 3.4, 4: 5, 6: 2.9, 3: 7 + min(5, a / 1500), 5: 11}.get(kind) or fl0 * 3.1 * (.75 + .5 * sd) + 1.5
            if u and kind != 6: h = min(u, 70) * (.85 + .3 * sd)
        if h > 45: kind = 7
        fill = a / (w * q); outline = None
        if fill < .80 and a > 170: g2 = g.simplify(1.2); outline = np.array(g2.exterior.coords)[:-1] if 5 <= len(g2.exterior.coords) <= 40 else None
        if outline is None and fill < .99: k2 = math.sqrt(max(.6, fill)); w *= k2; q *= k2
        imp = d - min(500, h * 8) - min(300, a / 12); keep.append((imp, c.x if outline is None else r.centroid.x, c.y if outline is None else r.centroid.y, math.atan2(-s1[1], s1[0]) % math.pi, w, q, h, kind, outline))
    keep.sort(key=lambda q: q[0]); keep = keep[:4200]; R = [q for q in keep if q[8] is None]; Pn = [q for q in keep if q[8] is not None]
    q4 = lambda v: np.clip(np.round(np.asarray(v) * 4), -32767, 32767).astype('<i2')
    ab = {}; put = lambda n, a: ab.__setitem__(n, a)
    dl = lambda a: np.concatenate([a[:, :1], np.diff(a, axis=1)], axis=1).astype('<i2')
    near_h = np.round((hn - base) * 5).astype(int); far_h = np.round(hf - base).astype(int); put('near', dl(np.clip(near_h, -16000, 16000))); put('far', dl(np.clip(far_h, -16000, 16000)))
    put('cover', cov.astype('uint8'))
    if n1 is not None and (wat & (dc < 5000)).sum() * cs * cs > 4000: put('wet', np.clip(np.round(n1 / 2.1), -125, 125).astype('i1')); put('wide', np.clip(np.round(n2 / 10), -125, 125).astype('i1')); info['level'] = round(lvl - base, 1)
    if R: put('hx', q4([q[1] - C[0] for q in R])); put('hz', q4([q[2] - C[1] for q in R])); put('ha', np.round([q[3] / math.pi * 65535 for q in R]).astype('<u2')); put('hw', np.clip(np.round([q[4] * 10 for q in R]), 0, 65535).astype('<u2')); put('hd', np.clip(np.round([q[5] * 10 for q in R]), 0, 65535).astype('<u2')); put('hh', np.clip(np.round([q[6] * 5 for q in R]), 0, 65535).astype('<u2')); put('hk', np.array([q[7] for q in R], 'u1'))
    if Pn: put('pn', np.array([len(q[8]) for q in Pn], 'u1')); put('ph', np.clip(np.round([q[6] * 5 for q in Pn]), 0, 65535).astype('<u2')); put('pk', np.array([q[7] for q in Pn], 'u1')); V = np.concatenate([q[8] - C for q in Pn]); put('px', q4(V[:, 0])); put('pz', q4(V[:, 1]))
    # streets and lanes near the circuit, rivers
    L = []; wd = dict(motorway=9, trunk=7, primary=5, secondary=4.2, tertiary=3.6, residential=3, unclassified=2.8, service=2)
    reach = Box(*(lo - 2300), *(hi + 2300))
    for p, t in roads:
        k = t['highway']
        if k == 'raceway' or k not in wd or t.get('tunnel') == 'yes': continue
        l = LineString(p).simplify(2.5)
        if l.length < 25 or not l.intersects(reach) or road.distance(l) > (2300 if k != 'service' else 700): continue
        L.append((wd[k], np.array(l.coords)))
    if L: put('ln', np.array([min(255, len(p)) for _, p in L], 'u1')); put('lw', np.array([w * 10 for w, _ in L], 'u1')); V = np.concatenate([p[:255] - C for _, p in L]); put('lx', np.clip(np.round(V[:, 0] * 2), -32767, 32767).astype('<i2')); put('lz', np.clip(np.round(V[:, 1] * 2), -32767, 32767).astype('<i2'))
    pl = [[round(float(p[0] - C[0])), round(float(p[1] - C[1])), dict(town=3, village=2, hamlet=1)[k]] for p, k in places if k in ('town', 'village', 'hamlet')]
    head = dict(id=i, c=[round(float(v), 2) for v in C], near=[round(float(ng[0]), 2), round(float(ng[1]), 2), ng[2], ng[3], ns], far=[round(float(fg[0]), 2), round(float(fg[1]), 2), fg[2], fg[3], fs], cover=[round(float(cg[0]), 2), round(float(cg[1]), 2), cg[2], cg[3], cs], wide=[round(float(wg[0]), 2), round(float(wg[1]), 2), wg[2], wg[3], wf], places=pl, **info); head['a'] = [[n, a.dtype.str[1:], int(a.size)] for n, a in ab.items()]
    blob = b''.join(a.tobytes() + b'\0' * (-a.nbytes % 4) for a in ab.values()); h = json.dumps(head, separators=(',', ':')).encode(); h += b' ' * (-(len(h) + 1) % 4) + b'\n'; os.makedirs(OUT, exist_ok=True); z = gzip.compress(h + blob, 9, mtime=0); open(os.path.join(OUT, i + '.gz'), 'wb').write(z)
    cnt = np.bincount(cov.ravel(), minlength=8) * 100 // cov.size
    return f"{i:12} {len(z) / 1e3:6.0f} kB  houses {len(R)}+{len(Pn)}  roads {len(L)}  heights {hn.min() - base:.0f}..{hn.max() - base:.0f} far {hf.max() - base:.0f}  water {info.get('level')} {int(wat.mean() * 100)}%  open,wood,grass,field,built,scrub,sand,orchard {list(map(int, cnt))}"
if __name__ == '__main__':
    from concurrent.futures import ProcessPoolExecutor, as_completed
    ids = [i for i in M if os.path.exists(os.path.join(D, 'osm', i + '.json.gz'))] if sys.argv[1] == 'all' else sys.argv[1].split(',')
    with ProcessPoolExecutor(5) as ex:
        J = {ex.submit(run, i): i for i in ids}
        for j in as_completed(J):
            try: print(j.result(), flush=True)
            except Exception as x: import traceback; print(J[j], 'FAILED', traceback.format_exc()[-500:], flush=True)
