"""Scatter: tyre walls, boards, trees, poles, cones, spectators. Writes assets/track.json."""
import numpy as np,json,contourpy
from scipy.spatial import cKDTree
import track
from track import height,HW,WALL,ROOT
START=95
def masks(T):
    n=T['n'];K=np.zeros((2,n))
    for s,a,l in T['kerbs']:
        j=(a+np.arange(l))%n;w=np.clip(np.minimum(np.arange(l)+1,l-np.arange(l))/3,0,1);i=0 if s>0 else 1;K[i,j]=np.maximum(K[i,j],w)
    return K
def world():
    T=track.build();c=T['c'];tr=cKDTree(c);r=np.random.RandomState(12);n=T['n']
    xs,ys=np.arange(-170,185,.5),np.arange(-60,175,.5);X,Y=np.meshgrid(xs,ys);D=tr.query(np.c_[X.ravel(),Y.ravel()])[0].reshape(X.shape)
    P=dict(stacks=[],boards=[],trees=[],poles=[],cones=[],people=[],flags=[],marshals=[])
    ks=track.smooth(T['k'],41)
    for L in contourpy.contour_generator(xs,ys,D).lines(WALL+.42):
        d=np.r_[0,np.cumsum(np.linalg.norm(np.diff(L,axis=0),axis=1))]
        if d[-1]<14:continue
        at=lambda q:np.c_[np.interp(q%d[-1],d,L[:,0]),np.interp(q%d[-1],d,L[:,1])]
        def isboard(p):return (p[:,1]<-13.3)&(abs(p[:,0])<92)
        S=np.linspace(0,d[-1],int(d[-1]/.60)+1)[:-1];p=at(S);ib=isboard(p);_,i=tr.query(p);out=np.sum((p-c[i])*T['N'][i],1)*ks[i]<0
        for k in np.where(~ib)[0]:
            st=int(S[k]//6)%2;tight=abs(ks[i[k]])>1/45 and out[k];col=(1 if st else 2) if tight else 0
            P['stacks'].append([*p[k],r.uniform(0,6.28),col])
        S=np.linspace(0,d[-1],int(d[-1]/3)+1);a=at(S[:-1]);b=at(S[1:]-1e-6)
        for q,w in zip(a,b):
            if isboard(((q+w)/2)[None])[0]:P['boards'].append([*q,*w])
    ap=lambda x,y:(x>-72)&(x<86)&(y>-66)&(y<-12)
    pts=[]
    def scatter(m,lo,hi,sp,box,near,kinds):
        for _ in range(m):
            x,y=r.uniform(*box[0]),r.uniform(*box[1]);d=tr.query([x,y])[0]
            if d<lo or d>hi or ap(x,y):continue
            if pts and np.min(np.linalg.norm(np.array(pts)-[x,y],axis=1))<sp:continue
            pts.append((x,y));k=int(r.choice(kinds));s={4:r.uniform(.8,1.35),5:r.uniform(.5,1.0)}.get(k,r.uniform(.85,1.45));P['trees'].append([x,y,k,s])
    scatter(420,20,46,5.5,((-165,175),(-55,160)),1,[0,1,2,3,0,1,2,5]);nn=len(P['trees'])
    scatter(5000,40,88,3.6,((-205,215),(-100,195)),0,[0,1,2,2,0,4,4,3])
    P['trees']=[t for t in P['trees'] if not(-108<t[0]<112 and 12<t[1]<92) or r.rand()<.45]
    for i in(25,130,215,300,372,455,520,590,665,735,800):
        s=-np.sign(ks[i]) if abs(ks[i])>1/90 else(-1 if i<200 else 1);q=c[i]+T['N'][i]*s*15.2
        if tr.query(q)[0]>14.6:P['poles'].append([*q,float(np.arctan2(*(c[i]-q)[::-1]))])
    for i in(188,262,318,436,508,640,694,748,806):
        s=-np.sign(ks[i]);q=c[i]+T['N'][i]*s*11.2
        if tr.query(q)[0]>10.6:P['marshals'].append([*q,float(np.arctan2(*(c[i]-q)[::-1]))])
    for i0,s in((192,1),(302,1),(447,1),(520,-1),(690,1),(742,-1),(806,1)):
        for k in range(4):
            i=(i0+k*3-4)%n;q=c[i]-0+T['N'][i]*np.sign(ks[i])*6.4;P['cones'].append([*q])
    for x in np.linspace(-66,-40,6):P['flags'].append([float(x),-19.0])
    for row in range(7):
        for x in np.arange(6.6,47.6,.62):
            if r.rand()<.52:P['people'].append([float(x+r.normal()*.05),-18.55-row*.85,.86+row*.42,float(np.pi/2+r.normal()*.25),int(r.randint(0,8)),1])
    for _ in range(46):
        x,y=r.uniform(-60,80),r.uniform(-19.5,-15.2)
        if not 3<x<50:P['people'].append([x,y,float(height(x,y)),float(np.pi/2+r.normal()*.5),int(r.randint(0,8)),0])
    R=lambda a:[[round(float(v),3) if isinstance(v,(float,np.floating)) else int(v) for v in q] for q in a]
    P={k:R(v) for k,v in P.items()};K=masks(T)
    J=dict(L=T['L'],n=n,hw=HW,wall=WALL,start=START,c=np.round(c,3).tolist(),o=np.round(T['o'],3).tolist(),kerb=[np.round(k,2).tolist() for k in K],place=P)
    json.dump(J,open(ROOT+'/assets/track.json','w'),separators=(',',':'));return T,J,K
if __name__=='__main__':
    T,J,K=world();print({k:len(v) for k,v in J['place'].items()})
    from PIL import Image,ImageDraw
    S=4;im=Image.new('RGB',(430*S,310*S),'#5a7a3a');d=ImageDraw.Draw(im);f=lambda x,y:((x+210)*S,(200-y)*S)
    d.line([f(*p) for p in J['c']+J['c'][:1]],fill='#444',width=36,joint='curve')
    for x,y,*_ in J['place']['stacks']:d.point(f(x,y),fill='#000')
    for x,y,k,s in J['place']['trees']:a,b=f(x,y);d.ellipse((a-9,b-9,a+9,b+9),fill=['#264','#364','#253','#7a5','#132','#8a4'][k])
    for n_,cc in(('poles','#fff'),('marshals','#f70'),('cones','#f00'),('people','#0ff')):
        for q in J['place'][n_]:a,b=f(q[0],q[1]);d.ellipse((a-4,b-4,a+4,b+4),fill=cc)
    for a,b,e,g in J['place']['boards']:d.line([f(a,b),f(e,g)],fill='#fff',width=3)
    im.resize((1290,930)).save(ROOT+'/out/place.png')
