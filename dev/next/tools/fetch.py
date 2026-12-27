# Fetches open map data around the real circuits (allowed by the player on 24 Dec 2026): python -I dev/next/tools/fetch.py <osm|dem> <id,id|all>
# OpenStreetMap through Overpass (ODbL, needs credit) -> data/osm/<id>.json.gz ; Copernicus GLO-30 heights, only the window needed -> data/dem/<id>.npz . Stops at 250 MB in all.
import sys, os, json, gzip, time, math, urllib.request, urllib.parse, re
H = os.path.dirname(os.path.abspath(__file__)); D = os.path.join(H, '..', 'data'); A = os.path.join(H, '..', '..', 'assets'); CAP = 250e6
G = {f['properties']['id']: f['geometry']['coordinates'] for f in json.load(open(os.path.join(A, 'f1-circuits.geojson'), encoding='utf8'))['features']}
M = dict((b, a) for a, b in re.findall(r"^\['([\w-]+)','(\w+)'", open(os.path.join(A, 'circuit-heights-and-corners.js'), encoding='utf8').read(), re.M))
used = lambda: sum(os.path.getsize(os.path.join(D, d, f)) for d in ('osm', 'dem') for f in os.listdir(os.path.join(D, d)))
def box(i, km):
    c = G[M[i]]; lo = [p[0] for p in c]; la = [p[1] for p in c]; m = sum(la) / len(la); dy = km / 111.2; dx = dy / math.cos(math.radians(m)); return min(lo) - dx, min(la) - dy, max(lo) + dx, max(la) + dy
def osm(i):
    out = os.path.join(D, 'osm', i + '.json.gz')
    if os.path.exists(out): return 'there already'
    w, s, e, n = box(i, 1.2); near = f'({s:.5f},{w:.5f},{n:.5f},{e:.5f})'; w, s, e, n = box(i, 5); far = f'({s:.5f},{w:.5f},{n:.5f},{e:.5f})'
    q = f'[out:json][timeout:120];(way[building]{near};relation[building]{near};way[highway~"^(raceway|motorway|trunk|primary|secondary|tertiary|residential|unclassified|service)$"]{near};way[natural=tree_row]{near};way[barrier=hedge]{near};way[natural~"^(water|wood|scrub|beach|sand|coastline)$"]{far};relation[natural~"^(water|wood)$"]{far};way[landuse~"^(forest|meadow|grass|farmland|orchard|vineyard|residential|commercial|industrial|retail)$"]{far};relation[landuse~"^(forest|residential)$"]{far};way[leisure~"^(park|golf_course|marina)$"]{far};way[waterway~"^(river|canal)$"]{far};node[place~"^(village|hamlet|town)$"]{far};);out geom qt;'
    err = ''
    for k in range(4):
        for u in ('https://overpass-api.de/api/interpreter', 'https://overpass.kumi.systems/api/interpreter'):
            try:
                r = urllib.request.Request(u, data=urllib.parse.urlencode({'data': q}).encode(), headers={'User-Agent': 'open-map-reader/1.0', 'Accept-Encoding': 'gzip'}); b = urllib.request.urlopen(r, timeout=150).read()
                raw = gzip.decompress(b) if b[:2] == b'\x1f\x8b' else b; j = json.loads(raw)
                if not j.get('elements'): err = 'empty: ' + str(j.get('remark'))[:80]; continue
                open(out, 'wb').write(gzip.compress(raw, 9)); return f"{len(j['elements'])} things, {os.path.getsize(out) / 1e6:.1f} MB"
            except Exception as x: err = str(x)[:90]
        time.sleep(8 + 12 * k)
    return 'FAILED ' + err
def dem(i):
    out = os.path.join(D, 'dem', i + '.npz')
    if os.path.exists(out): return 'there already'
    import numpy as np, rasterio; from rasterio.merge import merge
    os.environ.update(GDAL_DISABLE_READDIR_ON_OPEN='EMPTY_DIR', CPL_VSIL_CURL_ALLOWED_EXTENSIONS='.tif', GDAL_HTTP_TIMEOUT='60', GDAL_HTTP_MAX_RETRY='3')
    b = box(i, 14); src = []; sea = 0
    for y in range(math.floor(b[1]), math.floor(b[3]) + 1):
        for x in range(math.floor(b[0]), math.floor(b[2]) + 1):
            t = f"Copernicus_DSM_COG_10_{'N' if y >= 0 else 'S'}{abs(y):02d}_00_{'E' if x >= 0 else 'W'}{abs(x):03d}_00_DEM"
            try: src.append(rasterio.open(f'https://copernicus-dem-30m.s3.amazonaws.com/{t}/{t}.tif'))
            except Exception: sea += 1
    if not src: return 'FAILED no tiles'
    a, tr = merge(src, bounds=b, res=(1 / 3600, 1 / 3600), nodata=0); np.savez_compressed(out, h=np.round(a[0] * 10).astype('int32'), west=tr.c, north=tr.f, step=1 / 3600); return f'{a.shape[1]}x{a.shape[2]}, {a.min():.0f} to {a.max():.0f} m, sea tiles {sea}, {os.path.getsize(out) / 1e6:.1f} MB'
kind, ids = sys.argv[1], sys.argv[2]
for i in (M if ids == 'all' else ids.split(',')):
    if used() > CAP: print('stopped: 250 MB reached'); break
    print(kind, i, {'osm': osm, 'dem': dem}[kind](i), flush=True)
    if kind == 'osm': time.sleep(3)
