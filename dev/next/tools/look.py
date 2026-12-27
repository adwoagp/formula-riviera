# draws the outline of a circuit with radius along the lap: python dev/next/tools/look.py monaco out.png
import json,sys,math
from PIL import Image,ImageDraw
d=json.load(open('dev/next/data/geo/%s.json'%sys.argv[1]));P=d['pts'];N=len(P);x=[p[0] for p in P];z=[p[1] for p in P];S=1500/max(max(x)-min(x),max(z)-min(z));im=Image.new('RGB',(1600,1600),'white');g=ImageDraw.Draw(im);q=[((a-min(x))*S+50,(b-min(z))*S+50) for a,b in P]
raw=json.load(open('dev/assets/circuit-points.json'))
def w(a): return math.atan2(math.sin(a),math.cos(a))
tight=[]
for i in range(N):
    a,b,c=P[i-1],P[i],P[(i+1)%N];l1=math.hypot(b[0]-a[0],b[1]-a[1]);l2=math.hypot(c[0]-b[0],c[1]-b[1]);k=w(math.atan2(b[0]-a[0],b[1]-a[1])-math.atan2(c[0]-b[0],c[1]-b[1]))/((l1+l2)/2);R=1/max(abs(k),1e-6)
    if R<16: tight.append((round(i/N,3),round(R,1),round(l1,1)))
    col=(220,0,0) if R<25 else (240,140,0) if R<60 else (0,120,220) if R<200 else (40,40,40);g.line([q[i],q[(i+1)%N]],fill=col,width=max(2,int((d['hl'][i]+d['hr'][i])*S)))
for i in range(0,N,max(1,N//20)): g.text((q[i][0]+8,q[i][1]),'%.2f'%(i/N),fill=(0,0,0))
im.save(sys.argv[2]);print('tight',tight)
