"""Procedural sky (ray-marched clouds), asphalt and noise maps."""
import numpy as np,os,sys
from PIL import Image,ImageDraw,ImageFilter
from scipy.ndimage import gaussian_filter as gf, map_coordinates as mc
A=os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))),'assets/')
SUN=np.array([.50,-.58,.64]);SUN/=np.linalg.norm(SUN)
def srgb(x):x=np.clip(x,0,1);return np.where(x<.0031308,x*12.92,1.055*x**(1/2.4)-.055)
def save(x,n,q=90):Image.fromarray((np.clip(x,0,1)*255+.5).astype(np.uint8)).save(A+n,quality=q)
def tile(n,s,r):g=gf(r.normal(size=(n,n)).astype(np.float32),s,mode='wrap');return g/g.std()
def sky(W=4096):
    r=np.random.RandomState(4);H=W//4;N=96
    v=0
    for o,(s,a) in enumerate(((9,1),(4.5,.52),(2.2,.27),(1.05,.15),(.55,.08))):
        g=gf(r.normal(size=(N,N,N)).astype(np.float32),s,mode='wrap');v=v+a*g/g.std()
    v/=v.std();v=np.pad(v,1,mode='wrap')
    S=lambda p:mc(v,[(p[...,i]%1)*N+1 for i in range(3)],order=1)
    el=(np.arange(H)+.5)/H*np.pi/2;az=((np.arange(W)+.5)/W*2-1)*np.pi
    w2=W//2;az2=((np.arange(w2)+.5)/w2*2-1)*np.pi;EL,AZ=np.meshgrid(el[::2],az2,indexing='ij')
    D=np.stack([np.cos(EL)*np.cos(AZ),np.cos(EL)*np.sin(AZ),np.sin(EL)],-1).astype(np.float32)
    mu=np.clip(D@SUN,-1,1)[...,None];z=np.maximum(D[...,2:],.012)
    base=np.array([.15,.29,.60])*(1-.35*z)+np.array([.52,.66,.86])*np.exp(-z*4.2)+np.array([.75,.74,.70])*.32*np.exp(-z*15)
    base=base*.88+np.array([1,.9,.72])*(.22*np.clip(mu,0,1)**12+.5*np.clip(mu,0,1)**90)
    h0,h1=1300.,2500.;K=26;T=np.ones(z.shape,np.float32);C=np.zeros(D.shape,np.float32);sc=1/9000
    ph=.55+.65*np.clip(mu,0,1)**5+1.6*np.clip(mu,0,1)**60
    cov=.12
    far=np.exp(-(h0/z)/17000)
    for k in range(K):
        h=h0+(h1-h0)*(k+.5)/K;p=D*(h/z)*sc;f=(k+.5)/K;prof=np.clip(f/.12,0,1)*np.clip((1-f)/.75,0,1)**.6
        def den(q,pf):return np.clip(S(q)*.9+S(q*3.7+.3)*.28-cov-(1-pf)*1.5,0,1)[...,None]
        d=den(p,prof);l=0
        for j,m in enumerate((90,240,520)):
            hh=f+m*SUN[2]/(h1-h0);l=l+den(p+SUN*m*sc,np.clip(1-hh,0,1)**.6 if hh<1 else 0)*(1.0,1.6,2.2)[j]
        li=np.exp(-l*1.25)*.78+np.exp(-l*.3)*.22
        col=np.array([1.0,.965,.90])*li*1.25*ph+np.array([.40,.48,.60])*(.42+.5*f)
        dt=1-np.exp(-d*(h1-h0)/K/85*np.minimum(1/z,3));C+=T*dt*col;T*=1-dt
    cl=C;out=base*T*1.0+ (cl*far+base*(1-far)*(1-T))
    out=out.astype(np.float32);im=np.stack([np.asarray(Image.fromarray(out[...,i]).resize((W,H),Image.BICUBIC)) for i in range(3)],-1)
    E2,A2=np.meshgrid(el,az,indexing='ij');m2=np.cos(E2)*np.cos(A2)*SUN[0]+np.cos(E2)*np.sin(A2)*SUN[1]+np.sin(E2)*SUN[2]
    tr=np.asarray(Image.fromarray(T[...,0].astype(np.float32)).resize((W,H),Image.BICUBIC));im+=(np.clip((m2-.99985)/.00008,0,1)*tr)[...,None]*3
    im=im[::-1];g=np.empty((H,W,3),np.float32);hz=im[-1].mean(0);t=np.linspace(0,1,H)[:,None,None]
    g[:]=np.array([.17,.19,.11])*np.clip(t*30,0,1)+hz*.6*np.clip(1-t*30,0,1)
    # soft shoulder instead of a hard clip, u runs with three.js equirect convention (from -X through +Z)
    full=np.concatenate([im,g]);full=np.where(full>.7,.7+.3*(1-np.exp(-(full-.7)/.3)),full)
    save(srgb(full[:, ::-1]),'sky.jpg',86)
def asphalt(n=1024):
    r=np.random.RandomState(1)
    # aggregate: many overlapping stones (Worley-like by max of random cones at three sizes), 0.9 m tile
    H=np.zeros((n,n),np.float32)
    from scipy.spatial import cKDTree
    yy,xx=np.mgrid[0:n,0:n];P=np.c_[yy.ravel(),xx.ravel()].astype(np.float32);alb=np.zeros((n,n),np.float32)
    for cnt,w in((9000,1.),(26000,.6)):
        q=r.rand(cnt,2)*n;t=cKDTree(q,boxsize=n);d,i=t.query(P,k=1,workers=-1);rad=n/np.sqrt(cnt)*.5
        h=np.sqrt(np.clip(1-(d/rad/1.15)**2,0,1)).reshape(n,n)*(.6+.4*r.rand(cnt))[i].reshape(n,n);H=np.maximum(H,h*w);alb+=w*(r.normal(size=cnt)[i].reshape(n,n))*(h>.35)
    H=gf(H,.8,mode='wrap')+.10*tile(n,14,r)
    a=.5+.055*alb+.10*(H-H.mean())/H.std()*.8+.03*tile(n,30,r)+.02*tile(n,.6,r);save(np.clip(a,0,1),'asphalt.jpg',84)
    gx=(np.roll(H,-1,1)-np.roll(H,1,1))*2.2;gy=(np.roll(H,-1,0)-np.roll(H,1,0))*2.2;N=np.stack([-gx,gy,np.ones_like(gx)],-1);N/=np.linalg.norm(N,axis=-1,keepdims=True)
    Image.fromarray(((N*.5+.5)*255).astype(np.uint8)).resize((512,512),Image.LANCZOS).save(A+'asphalt_n.jpg',quality=88)
    # macro sheet: 9.2 m across, 36 m along
    w,h=768,2048;m=np.full((h,w),.5,np.float32);m+=.035*np.asarray(Image.fromarray(tile(512,22,r)).resize((w,h)))+.025*np.asarray(Image.fromarray(tile(512,5,r)).resize((w,h)))
    im=Image.new('L',(w,h),128);d=ImageDraw.Draw(im);R=np.random.RandomState(9)
    for x in(w*.335,w*.668):      # paving-lane seams
        pts=[(x+R.normal()*1.5,y) for y in range(-20,h+40,24)];d.line(pts,fill=78,width=3);d.line([(a+3,b) for a,b in pts],fill=150,width=1)
    for x,y,a,b in((90,300,190,420),(450,1180,150,300),(300,1700,120,160)):d.rectangle((x,y,x+a,y+b),fill=114,outline=84,width=3)
    for _ in range(13):            # cracks, some sealed with bitumen
        x,y=R.rand()*w,R.rand()*h*.9+40;an=R.choice([0,1.57])+R.normal()*.4;p=[(x,y)]
        for _ in range(R.randint(12,60)):an+=R.normal()*.33;x+=np.cos(an)*7;y+=np.sin(an)*7;p.append((x,y))
        s=R.rand()<.35;d.line(p,fill=48 if s else 70,width=6 if s else 2,joint='curve')
    for _ in range(0):
        x,y,q=R.rand()*w,R.rand()*h,R.rand()**2*26+4;d.ellipse((x-q,y-q*1.5,x+q,y+q*1.5),fill=int(112-q))
    k=np.asarray(im.filter(ImageFilter.GaussianBlur(1.1)),np.float32)/255-.5;m+=k;save(m,'road.jpg',84)
    nz=np.stack([tile(512,s,r)*.17+.5 for s in(3,11,36)],-1);save(nz,'noise.jpg',88)
def ringnormal():pass
if __name__=='__main__':
    {'sky':sky,'asphalt':asphalt}[sys.argv[1]]()
