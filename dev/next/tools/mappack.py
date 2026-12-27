# all circuits' map files in one: data/maps.bin = one line of JSON { id: [offset, length] }, then the files
import os, json; D = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'data'); F = sorted(f for f in os.listdir(D + '/maps') if f.endswith('.gz')); ix, o, b = {}, 0, []
for f in F: x = open(D + '/maps/' + f, 'rb').read(); ix[f[:-3]] = [o, len(x)]; o += len(x); b.append(x)
open(D + '/maps.bin', 'wb').write(json.dumps(ix, separators=(',', ':')).encode() + b'\n' + b''.join(b)); print(len(F), 'maps', round(o / 1e6, 2), 'MB')
