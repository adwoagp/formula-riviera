# puts all prepared circuits into the one packed file of the game: python dev/next/tools/merge.py
import json, gzip, os
D = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'data')
IDS = 'monaco barcelona monza spa silverstone suzuka interlagos austin redbullring budapest zandvoort montreal melbourne shanghai bahrain jeddah miami madrid baku singapore mexico lasvegas lusail abudhabi imola nurburgring hockenheim sepang istanbul mugello riviera park forest harbour desert airfield'.split()
L = [json.load(open(os.path.join(D, 'pack', i + '.json'), encoding='utf8')) for i in IDS]
missing = [t['id'] for t in L if 'spec' not in t['geo'] or t['geo'].get('lap', 999) > 900]
b = gzip.compress(json.dumps(L, separators=(',', ':'), ensure_ascii=False).encode(), 9, mtime=0); open(os.path.join(D, 'circuits.gz'), 'wb').write(b); print(len(L), 'circuits,', len(b) // 1024, 'kB', 'no valid lap:' if missing else 'all with a valid lap', *missing)
