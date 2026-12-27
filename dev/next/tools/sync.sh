# brings the newest driving code and circuits into another copy: bash dev/next/tools/sync.sh <other folder "next">   (the picture code there stays as it is)
A="$(cd "$(dirname "$0")/.." && pwd)"; B="$1"; [ -d "$B/src" ] || { echo "no such copy"; exit 1; }
cp "$A"/src/sim/*.js "$B/src/sim/"; cp "$A/data/circuits.gz" "$B/data/"; cp "$A"/data/pack/*.json "$B/data/pack/"; cp "$A/tests/pack.mjs" "$B/tests/"; cp "$A/tools/snap.mjs" "$A/tools/go.js" "$B/tools/"
python - "$B/src/main.js" <<'P'
import sys
p=sys.argv[1];s=open(p,encoding='utf8').read()
if 'laneOf' not in s:
    s=s.replace("import { tables, pathOf, newPath, speedProfile } from './sim/lap.js';","import { tables, pathOf, newPath, laneOf, speedProfile } from './sim/lap.js';")
    a=s.index("const lat = a => Float64Array.from(a, v => v / 100), lanes = {");b=s.index("for (const a of lanes.line) { const o = pathOf(")
    s=s[:a]+"const lat = a => laneOf(T, a), lanes = { line: [lat(g.left), lat(g.line), lat(g.right)], k: [], ds: [] }; "+s[b:]
    open(p,'w',encoding='utf8').write(s)
print('main.js uses laneOf:', 'laneOf(T, a)' in s)
P
