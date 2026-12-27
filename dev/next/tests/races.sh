# many short races side by side: bash dev/next/tests/races.sh "spa heavy 2" "monaco dry 1" ...   prints touches, retirements, put-backs and lap spread
cd "$(dirname "$0")"; one() { timeout 110 node race.mjs $1 $2 1 $3 | python -c "
import sys,re,json
a=sys.stdin.read().split('\n');m=re.search(r'\{.*\}',a[0]);e=json.loads(m.group(0));l=a[1].split();t=[float(x) for x in l if re.match(r'^[\d.]+$',x)]
print('%-12s %-6s %s  touches %3d  walls %3d  breaks %3d  out %2d  put back %2d  own car: touches %d out %d  laps %.1f to %.1f'%('$1','$2','$3',e.get('touch',0),e.get('wall',0),e.get('break',0),e.get('out',0),e.get('reset',0),e.get('touch*',0),e.get('out*',0),min(t),max(t)))"; }; export -f one
printf '%s\n' "$@" | xargs -P 5 -I{} bash -c 'one {}'
