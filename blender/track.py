"""Circuit definition shared by Blender and the game. Plane is Blender XY (metres), Z up."""
import numpy as np, json, os
from scipy.interpolate import CubicSpline
ROOT=os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CP=[(84,0),(60,0),(20,0),(-20,0),(-60,0),(-90,1),(-109,10),(-114,27),(-104,41),(-94,54),(-97,70),(-111,82),(-114,98),(-100,109),(-82,106),
    (-60,97),(-30,92),(-6,92),(11,87),(16,73),(4,61),(-10,51),(-14,36),(-2,25),(16,27),(29,40),(38,60),(47,82),(62,99),(84,105),(106,99),(118,82),
    (110,66),(93,55),(87,41),(98,30),(116,25),(124,12),(112,1)]
HW=4.5; WALL=13.0
def height(x,y):
    g=lambda a,cx,cy,s: a*np.exp(-((x-cx)**2+(y-cy)**2)/(2*s*s))
    return g(3.0,-95,88,42)+g(2.4,98,92,36)+g(-1.2,14,42,32)
def centre():
    P=np.array(CP+[CP[0]],float)
    t=np.r_[0,np.cumsum(np.linalg.norm(np.diff(P,axis=0),axis=1)**.5)]
    cs=CubicSpline(t,P,bc_type='periodic')
    q=cs(np.linspace(0,t[-1],20001)); 
    for _ in range(2):
        d=np.r_[0,np.cumsum(np.linalg.norm(np.diff(q,axis=0),axis=1))]
        n=int(round(d[-1])); s=np.linspace(0,d[-1],n+1)[:-1]
        c=np.c_[np.interp(s,d,q[:,0]),np.interp(s,d,q[:,1])]
    return c,d[-1]
def geom(c):
    a=np.roll(c,1,0);b=np.roll(c,-1,0);t=b-a;L=np.linalg.norm(t,axis=1);t/=L[:,None]
    d1=(b-a)/2;d2=b-2*c+a
    k=(d1[:,0]*d2[:,1]-d1[:,1]*d2[:,0])/np.linalg.norm(d1,axis=1)**3
    return t,np.c_[-t[:,1],t[:,0]],k
def smooth(a,n):
    k=np.hanning(n+2)[1:-1];k/=k.sum();m=len(a)
    return np.convolve(np.r_[a[-n:],a,a[:n]],k,'same')[n:n+m]
def raceline(c,N,lim=3.3):
    n=len(c);o=np.zeros(n)
    # minimise squared second difference of c+o*N by projected relaxation, coarse to fine
    from scipy.optimize import lsq_linear
    import scipy.sparse as sp
    st=3;i=np.arange(0,n-n%st,st);C=c[i];M=N[i];m=len(i)
    I=np.arange(m);D=sp.csr_matrix((np.r_[np.ones(m),-2*np.ones(m),np.ones(m)],(np.r_[I,I,I],np.r_[(I-1)%m,I,(I+1)%m])),(m,m))
    A=sp.vstack([D@sp.diags(M[:,0]),D@sp.diags(M[:,1]),.004*sp.identity(m)]);b=-np.r_[D@C[:,0],D@C[:,1],np.zeros(m)]
    r=lsq_linear(A.tocsr(),b,(-lim,lim)).x
    return smooth(np.interp(np.arange(n),np.r_[i,n],np.r_[r,r[0]]),7)
def build():
    c,L=centre();t,N,k=geom(c);o=raceline(c,N)
    ks=smooth(k,9);n=len(c)
    kerbs=[]  # (side, start, end): side +1 is left of travel
    def runs(m):
        m=m.copy();r=[];s0=int(np.argmin(m));i=0
        while i<n:
            j=(s0+i)%n
            if m[j]:
                e=i
                while e<n and m[(s0+e)%n]:e+=1
                r.append((j,e-i));i=e
            else:i+=1
        return r
    for side in(1,-1):
        for a,l in runs(side*ks>1/36):
            kerbs.append((side,(a-3)%n,l+6))              # apex
            kerbs.append((-side,(a+int(l*.75))%n,min(28,l//4+20))) # exit
    return dict(c=c,L=L,t=t,N=N,k=k,o=o,kerbs=kerbs,n=n)
if __name__=='__main__':
    T=build();print('len',T['L'],'minR',1/np.abs(T['k']).max(),'kerbs',len(T['kerbs']))
    c=T['c']
    # closest approach between distant sections
    D=np.linalg.norm(c[:,None]-c[None],axis=2);I=np.arange(T['n']);g=np.abs(I[:,None]-I);g=np.minimum(g,T['n']-g)
    D[g<60]=999;print('gap',D.min())
    json.dump(dict(L=T['L'],hw=HW,wall=WALL,c=np.round(c,3).tolist(),o=np.round(T['o'],3).tolist(),kerbs=[list(map(int,q)) for q in T['kerbs']]),open(ROOT+'/assets/track.json','w'))
    from PIL import Image,ImageDraw
    S=4;im=Image.new('RGB',(290*S,150*S),'#5a7a3a');d=ImageDraw.Draw(im);f=lambda p:((p[0]+145)*S,(125-p[1])*S)
    d.line([f(p) for p in np.r_[c,c[:1]]],fill='#444',width=36,joint='curve')
    for s,a,l in T['kerbs']:
        j=(a+np.arange(l))%T['n'];d.line([f(p) for p in c[j]+T['N'][j]*s*5],fill='#e33',width=5)
    r=c+T['N']*T['o'][:,None];d.line([f(p) for p in np.r_[r,r[:1]]],fill='#fd0',width=2)
    for i in range(0,T['n'],50):d.text(f(c[i]),str(i),fill='white')
    im.save(ROOT+'/out/track.png')
