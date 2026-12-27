"""Conifers built branch by branch: Blender -b -P blender/conifer.py -- <kind>   (4, 6 = spruces, 7 = Scots pine)
then                                 Blender -b -P blender/conifer.py -- atlas   (adds them to assets/trees.webp)"""
import sys,os;sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from veg import *
W,Hh=384,512
def needles(r,P,D,ln,wd,spread,per):
    """thin cards leaving each twig point P (direction D), swept forward along the twig"""
    P=np.repeat(P,per,0);D=np.repeat(D,per,0);n=len(P);a=r.normal(size=(n,3));a-=D*(a*D).sum(1)[:,None];a/=np.linalg.norm(a,axis=1)[:,None]+1e-9
    e=D*.75+a*spread;e/=np.linalg.norm(e,axis=1)[:,None];s=np.cross(e,r.normal(size=(n,3)));s/=np.linalg.norm(s,axis=1)[:,None]+1e-9
    P=P+D*r.uniform(-.5,.5,(n,1))*ln;l=ln*r.uniform(.6,1.25,(n,1));w=wd*r.uniform(.7,1.3,(n,1));return np.stack([P-s*w,P+s*w,P+e*l+s*w*.4,P+e*l-s*w*.4],1),P
def branch(r,p0,az,L,rise,sag,tip,step=.07):
    n=max(4,int(L/step));t=np.linspace(0,1,n);out=np.array([np.cos(az),np.sin(az),0]);bend=r.normal()*.10
    side=np.array([-out[1],out[0],0]);z=rise*t-sag*t**1.6+tip*np.clip(t-.65,0,1)**2*4
    return p0+(out*t[:,None]+side*(bend*t[:,None]**2))*L+np.array([0,0,1.])*(z*L)[:,None],t,out,side
def conifer(k):
    r=np.random.RandomState(60+k);seg=[];TP=[];TD=[];SH=[];H={4:15.,6:15.,7:13.}[k]
    lean=r.normal(size=2)*.012;trunk=lambda z:np.array([lean[0]*z+.05*np.sin(z*.6),lean[1]*z,z])
    zz=np.linspace(0,H,26);R=lambda z:(.19 if k!=7 else .22)*(1-z/H)**.8+.012
    for a,b in zip(zz[:-1],zz[1:]):seg.append((trunk(a),trunk(b),R(a),R(b)))
    def spray(B,t,out,side,L,hang,w):
        """side twigs either side of a branch, shortening to the tip and hanging under their own weight"""
        for j in range(1,len(B)):
            if t[j]<.14:continue
            for s in(-1,1):
                if r.rand()<.12:continue
                l=w*L*(1.06-t[j])*r.uniform(.6,1.15)+.07;d=out*.62+side*s*.78;d=d/np.linalg.norm(d);m=max(2,int(l/.075));u=np.linspace(0,1,m)
                Q=B[j]+d*(u*l)[:,None]-np.array([0,0,1.])*(hang*l*u**1.5)[:,None];dd=d-np.array([0,0,hang*1.1]);TP.append(Q);TD.append(np.tile(dd/np.linalg.norm(dd),(m,1)));SH.append(np.full(m,.62+.55*t[j])+.35*u*t[j])
        TP.append(B[1:]);D=np.diff(B,axis=0);TD.append(D/np.linalg.norm(D,axis=1)[:,None]);SH.append(.6+.6*t[1:])
    if k!=7:
        full=3.5 if k==4 else 2.7;z=.9 if k==4 else 1.5
        while z<H-.25:
            f=z/H;env=full*(1-f)**(.86 if k==4 else .72)*(1 if f>.10 else .72+2.8*f)+.10;n=r.randint(5,8) if f<.86 else 4;a0=r.uniform(0,6.28)
            weak=r.uniform(.78,1.08)                                # some whorls are short, which opens gaps in the outline
            for q in range(n):
                L=env*weak*r.uniform(.62,1.13)
                if r.rand()<.07:L*=.45                              # broken or shaded-out branch
                B,t,o,s=branch(r,trunk(z+r.normal()*.07),a0+q*6.283/n+r.normal()*.22,L,.85*f**1.7+.05,(.62 if k==4 else .78)*(1-f)**.8,.16*(1-f)+.04)
                for j in range(0,len(B)-1,2):seg.append((B[j],B[min(j+2,len(B)-1)],.030*(1-t[j])*(L/2)+.005,.030*(1-t[min(j+2,len(B)-1)])*(L/2)+.004))
                spray(B,t,o,s,L,.42+.35*(1-f),.34)
            z+=(.50-.24*f)*r.uniform(.8,1.25)
        TP.append(np.array([trunk(z_) for z_ in np.arange(H-1.0,H+.25,.06)]));TD.append(np.tile([0,0,1.],(len(TP[-1]),1)));SH.append(np.full(len(TP[-1]),1.1))
        base=np.array([.056,.100,.044]) if k==4 else np.array([.062,.098,.056]);ln,wd,per=.095,.011,13
    else:                                                           # Scots pine: bare orange trunk, flat-topped plates of foliage
        for q in range(15):
            z=H*(.52+.45*(q/14)**.9);L=(2.9*(1-((q/14)-.25)**2*1.1))*r.uniform(.55,1.1);B,t,o,s=branch(r,trunk(z),q*2.4+r.normal()*.4,L,.42,.18,.12)
            for j in range(0,len(B)-1,2):seg.append((B[j],B[min(j+2,len(B)-1)],.055*(1-t[j])+.010,.055*(1-t[min(j+2,len(B)-1)])+.008))
            for _ in range(int(9+L*7)):
                u=r.uniform(.42,1.02);j=min(int(u*(len(B)-1)),len(B)-1);c=B[j]+r.normal(size=3)*np.array([.34,.34,.13])
                for _ in range(11):
                    d=r.normal(size=3)+np.array([0,0,.9]);d/=np.linalg.norm(d);l=r.uniform(.12,.30);m=4;TP.append(c+d*(np.linspace(.2,1,m)*l)[:,None]+r.normal(size=3)*.06);TD.append(np.tile(d,(m,1)));SH.append(np.full(m,.80+.45*max(0,d[2])))
        base=np.array([.078,.116,.062]);ln,wd,per=.10,.010,11
    P=np.concatenate(TP);D=np.concatenate(TD);S=np.concatenate(SH);v,C=needles(r,P,D,ln,wd,.62,per);n=len(v);S=np.repeat(S,per)
    cl=S*(1+.22*noise3(C.astype(np.float32),1.3,k)+.14*r.normal(size=n));col=np.clip(base*cl[:,None]+(S[:,None]-.6)*np.array([.014,.018,.002]),.004,1)
    mesh('needles',v.reshape(-1,3),np.arange(4*n).reshape(-1,4),np.repeat(col,4,0),leafmat('leaf',.22));bark=leafmat('bark',0);vv=[];ff=[];cc=[]
    for p,q,r0,r1 in seg:
        d=q-p;d=d/(np.linalg.norm(d)+1e-9);u=np.cross(d,[.3,.9,.1]);u/=np.linalg.norm(u);w=np.cross(d,u);b=len(vv)
        for c,Rr in((p,r0),(q,r1)):
            for t in range(6):vv.append(c+Rr*(u*np.cos(t*1.047)+w*np.sin(t*1.047)));cc.append(np.array([.21,.105,.05]) if k==7 and c[2]>H*.38 else np.array([.085,.066,.05]))
        for t in range(6):ff.append((b+t,b+(t+1)%6,b+6+(t+1)%6,b+6+t))
    mesh('bark',np.array(vv),np.array(ff),np.array(cc),bark)
    lo,hi=np.percentile(C[:,0],[.05,99.95]);top=C[:,2].max();wdt=hi-lo;sc=max(top*1.02,wdt*4/3*1.03)
    setup(W,Hh,sc,((lo+hi)/2,-100,sc/2-sc*.004),(math.pi/2,0,0),96,1.1,1.25);bpy.context.scene.render.filepath=TMP+f't{k}.png'
    bpy.ops.render.render(write_still=True);print('conifer',k,n,'h',round(top,1),'w',round(wdt,1),'frame',round(sc,2))
def load(p):
    im=bpy.data.images.load(p);w,h=im.size;a=np.empty(w*h*4,np.float32);im.pixels.foreach_get(a);return a.reshape(h,w,4)   # bottom row first
def atlas():
    """4 x 2 cells: 0 1 2 6 over 3 4 5 7. Leaf colour is spread outwards under the transparent pixels so mipmaps do not pick up black."""
    old=load(A+'trees.webp');out=np.zeros((1024,1536,4),np.float32);out[:,:1152]=old[:,:1152]
    for k,(cx,cy) in{4:(1,0),6:(3,1),7:(3,0)}.items():
        a=load(TMP+f't{k}.png').copy();w=a[...,3:];c=a[...,:3]*(w>.02);w=(w>.02)*w;acc=c*w;ws=w.copy();col=np.where(ws>0,a[...,:3],0);have=ws[...,0]>0
        for _ in range(9):                                          # widening box blurs, filling only what is still empty
            for ax in(0,1):
                acc=acc+np.roll(acc,1,ax)+np.roll(acc,-1,ax);ws=ws+np.roll(ws,1,ax)+np.roll(ws,-1,ax)
            new=(ws[...,0]>1e-6)&~have;col[new]=(acc/np.maximum(ws,1e-9))[new];have|=new;m=max(acc.max(),1e-9);acc/=m;ws/=m
        mean=(a[...,:3]*a[...,3:]).sum((0,1))/a[...,3].sum();col[~have]=mean;a[...,:3]=col;out[cy*Hh:(cy+1)*Hh,cx*W:(cx+1)*W]=a
    im=bpy.data.images.new('atlas',1536,1024,alpha=True);im.alpha_mode='CHANNEL_PACKED';im.pixels.foreach_set(out.ravel());im.filepath_raw=TMP+'atlas.png';im.file_format='PNG';im.save()
if __name__=='__main__':
    reset();k=sys.argv[-1];atlas() if k=='atlas' else conifer(int(k))
