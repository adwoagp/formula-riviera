# Turns the car of the first game (dumped by dump2.js into <dir>/car0|car1.json+bin) into the packed model format: python oldcar.py <dir> <out.bin>
# Format: uint32 length of the JSON header, header, padded to 4, then the arrays. Positions int16 in the box of the part, normals int8 x 4, colours and light uint8.
import json,sys,struct,numpy as np
D,OUT=sys.argv[1:3]
head=[];blob=bytearray()
def put(a):
    while len(blob)%4: blob.append(0)
    o=len(blob); blob.extend(a.tobytes()); return o
def rot(q):
    x,y,z,w=q; return np.array([[1-2*(y*y+z*z),2*(x*y-z*w),2*(x*z+y*w)],[2*(x*y+z*w),1-2*(x*x+z*z),2*(y*z-x*w)],[2*(x*z-y*w),2*(y*z+x*w),1-2*(x*x+y*y)]])
F=np.diag([-1.,1.,-1.]) # old car looks along +z with its left at +x; the new one along -z with its right at +x
def add(name,mat,node,P,N,I,col=None,ao=None,uv=None,ex=None):
    lo=P.min(0);hi=P.max(0);sc=np.maximum(hi-lo,1e-6)/65535
    p=np.round((P-lo)/sc-32768).astype('<i2'); p=np.concatenate([p,np.zeros((len(p),1),'<i2')],1)
    n=np.linalg.norm(N,axis=1,keepdims=True); N=N/np.maximum(n,1e-9); n=np.concatenate([np.round(N*127).astype('i1'),np.zeros((len(N),1),'i1')],1)
    e=dict(name=name,mat=mat,node=node,n=len(P),i=len(I),lo=lo.tolist(),sc=sc.tolist(),pos=put(p),nor=put(n))
    c=np.zeros((len(P),4),'u1');c[:]=255
    if col is not None: c[:,:3]=np.clip(np.round(col*255),0,255)
    if ao is not None: c[:,3]=np.clip(np.round(ao*255),0,255)
    e['col']=put(c)
    if uv is not None: e['uv']=put(uv.astype('<f4'))
    if ex is not None: e['ex']=put(np.clip(np.round(ex*255),0,255).astype('u1'))
    big=len(P)>65535; e['idx']=put(I.astype('<u4' if big else '<u2')); e['big']=big; head.append(e)
WC=np.array([0,.692,.443]);WT=.25;SZ=3.6/3.35;OZ=1.96-1.75*SZ
def load(f):
    h=json.load(open(f'{D}/{f}.json'));b=open(f'{D}/{f}.bin','rb').read()
    def arr(m,k):
        if k not in m['at']: return None
        s,o,l=m['at'][k]; return np.frombuffer(b,'<f4',l,o).reshape(-1,s).astype(float)
    return [(m,arr,np.frombuffer(b,'<u4',m['ix'][1],m['ix'][0]).copy()) for m in h]
def world(m,A,stop=None):
    # position and normal in the space of the car, or of the pivot when stop is given
    P=A(m,'position');N=A(m,'normal'); ch=m['chain'] if stop is None else m['chain'][stop:]
    for t,q,s in reversed(ch):
        R=rot(q); P=(P*np.array(s))@R.T+np.array(t); N=(N/np.array(s))@R.T
    return P,N
def body(P): return np.stack([P[:,0],P[:,1],P[:,2]*SZ+OZ],1)
names0={0:('paint','paint','body'),1:('carbon','carbon','body'),2:('mirror','mirror','body'),3:('flap','flap','flap'),4:('metal','metal','body'),5:('suit','suit','body'),6:('helmet','helmet','head'),7:('visor','visor','head'),8:('strip','strip','head'),9:('trim','trim','head'),10:('wheel','wheel','steer'),11:('gloves','glove','steer'),12:('leds','leds','steer'),13:('display','display','steer'),14:('armL','sleeve','armL'),15:('cuffL','cuff','armL'),16:('armR','sleeve','armR'),17:('cuffR','cuff','armR'),18:('lamp','lamp','body')}
def flip(I): return I
nodes={'steer':[-0.0,WC[1],-(WC[2]*SZ+OZ)],'steerTilt':WT,'head':[0,.792,-(.012*SZ+OZ)]}
for k,(f,lod) in enumerate((('car0',0),('car1',1))):
    L=load(f)
    if lod==0: nm=dict(names0); wh=[(20,21,22,23),(24,25,26,27),(28,29,30,None),(31,32,33,None)]
    else: nm={0:names0[0],1:names0[1],3:names0[3],4:names0[4],5:names0[5],6:names0[6],7:names0[7],8:names0[8],9:names0[9],10:('wheel','trim','steer'),11:('gloves','trim','steer'),13:('armL','sleeve','body'),14:('armR','sleeve','body'),15:names0[18]}; wh=[(17,18,19,20),None,(25,26,27,None),None]
    for i,(name,mat,node) in nm.items():
        m,A,I=L[i]; name+='' if lod==0 else '1'
        if node in('steer','head') : # around their own pivot, already tilted: the pivot carries position (and tilt for the wheel)
            P,N=world(m,A,2)
        else: P,N=world(m,A); P=body(P)
        if node=='flap': node='body'
        add(name,mat,node,P@F,N@F,I,A(m,'color'),(A(m,'ao')[:,0] if A(m,'ao') is not None else None),A(m,'uv'),(A(m,'mt') if name=='wheel' else (A(m,'rg') if A(m,'rg') is not None and A(m,'rg').shape[1]>=1 else None)))
    for q,w in zip(('FL','FR','RL','RR'),wh):
        if not w: continue
        for j,part in zip(w,('tyre','side','cover','upright')):
            if j is None: continue
            m,A,I=L[j]; P,N=world(m,A,1)
            add(part+q+('' if lod==0 else '1'),part if part!='upright' else 'carbon',('hub' if part=='upright' else 'spin')+q,P@F,N@F,I,A(m,'color'),(A(m,'ao')[:,0] if A(m,'ao') is not None else None),A(m,'uv'))
js=json.dumps(dict(nodes=nodes,parts=head),separators=(',',':')).encode(); js+=b' '*((4-len(js)%4)%4)
open(OUT,'wb').write(struct.pack('<I',len(js))+js+bytes(blob)); print(OUT,len(head),'parts',len(js),len(blob),sum(h['i'] for h in head)//3,'triangles')
