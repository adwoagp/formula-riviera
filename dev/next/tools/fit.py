# checks the way from longitude/latitude to the metres of the game: python -I dev/next/tools/fit.py ; prints the largest distance between the drawn circuit and the game's own line
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); from mapfit import *
for i in M:
    f = fit(i); g = np.array(json.load(open(os.path.join(D, 'geo', i + '.json')))['pts']); P = f(np.array(G[M[i]])[:, :2]); d = np.sqrt(((P[:, None] - g[None]) ** 2).sum(-1)).min(1); print(f'{i:12} median {np.median(d):6.1f}  largest {d.max():6.1f} m')
