"""Circuit scenery. Exports static world plus instanced props."""
import sys,os;sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from kit import *;import place,track,livery
from track import height,HW
A=livery.ROOT+'/assets/'
def ribbon(name,T,off,dz,m,idx=None,uvs=None,col=None,step=1):
    """strip following the centreline; off: lateral offsets (k,) or (n,k)"""
    c,N,n=T['c'],T['N'],T['n'];I=np.arange(0,n+1) if idx is None else idx;j=I%n
    off=np.broadcast_to(off,(len(I),np.shape(off)[-1]));p=c[j][:,None]+N[j][:,None]*off[...,None];z=height(p[...,0],p[...,1])+dz
    v=np.dstack([p,z]).reshape(-1,3);k=off.shape[1];f=[(a*k+b,a*k+b+1,(a+1)*k+b+1,(a+1)*k+b) for a in range(len(I)-1) for b in range(k-1)]
    uv=np.stack([np.broadcast_to((off+4.6)/9.2,off.shape),np.repeat((I/n*23)[:,None],k,1)],-1).reshape(-1,2)
    o=obj(name,v,f,m,uv,angle=30,col=None if col is None else col.reshape(-1,3));return o
def mats():
    return dict(road=mat('road',(1,1,1),.86,spec=.3),line=mat('line',(.62,.62,.6),.7),kerb=mat('kerb',(1,1,1),.55),apron=mat('apron',(.14,.14,.142),.9),
    conc=mat('concrete',(.46,.45,.42),.9),white=mat('wwhite',(.72,.73,.73),.45),dark=mat('wdark',(.035,.037,.042),.5),metal=mat('wmetal',(.48,.5,.52),.42,.9),glass=mat('wglass',(.03,.045,.055),.05,.6),
    clad=mat('clad',(.20,.23,.26),.5,.2),red=mat('wred',(.52,.022,.02),.4),orange=mat('worange',(.9,.17,.01),.55),rubber=mat('wrubber',(.045,.044,.043),.85),banner=mat('banner',(1,1,1),.5,image=A+'banners.jpg'),
    fence=mat('fence',(1,1,1),.5,.5),lamp=mat('lamp',(.05,.005,.004),.3),wood=mat('wood',(.25,.19,.13),.8),shirt=mat('shirt',(.7,.7,.7),.85),body=mat('people',(1,1,1),.8),tent=mat('tent',(.75,.75,.74),.7),lens=mat('lens',(.9,.9,.85),.3))
def ban(name,a,b,z0,z1,k,M,back=True,base=None):
    """vertical banner between two ground points, artwork k"""
    a,b=np.array(a),np.array(b);h=np.array([0,0]) if base is None else base
    v=[(*a,z0+h[0]),(*b,z0+h[1]),(*b,z1+h[1]),(*a,z1+h[0])];t0,t1=1-(k+1)/6+.004,1-k/6-.004
    return obj(name,v,[(0,1,2,3)],M['banner'],[(0,t0),(1,t0),(1,t1),(0,t1)],smooth=False)
def rubber(T,off,K):
    n=T['n'];rl=T['o'];k=np.abs(track.smooth(T['k'],25));w=np.clip(k*22,0,1);w=np.maximum(track.smooth(np.roll(w,-14),31),w)
    r=np.random.RandomState(2);nz=track.smooth(r.normal(size=n),9);nz/=nz.std()
    d=off[None]-rl[:,None];g=np.exp(-(d/1.05)**2)*(.34+.42*w[:,None])*(1+.10*nz[:,None])+np.exp(-((d-.55)/.2)**2)*.12+np.exp(-((d+.55)/.2)**2)*.12
    dust=np.clip((np.abs(off)[None]-3.0)/1.6,0,1)*.30*(1-np.exp(-(d/1.6)**2))
    base=np.array([.150,.149,.148]);c=base*(1-np.clip(g,0,.72))[...,None];return c*(1-dust[...,None])+dust[...,None]*np.array([.235,.215,.18])
def person(name,M,sit):
    G=Grid((-.35,-.35,-.02),(.75 if sit else .35,.35,1.85 if not sit else 1.05),.032);p=G.P;q=p.copy();q[...,1]=abs(q[...,1]);h=.0 if sit else .90
    to=smin(capsule(q,(0,.0,h+.08),(0,.0,h+.45),.15,.14),capsule(q,(0,.0,h+.48),(0,.16,h+.46),.075),.06);ar=capsule(q,(0,.21,h+.44),(.10,.25,h+.16),.055);ar=np.minimum(ar,capsule(q,(.10,.25,h+.16),(.30,.12,h+.14),.045));to=smin(to,ar,.03)
    if sit:lg=np.minimum(capsule(q,(.02,.09,.06),(.44,.12,.10),.085,.07),capsule(q,(.44,.12,.10),(.46,.12,-.38),.065,.05))
    else:lg=capsule(q,(0,.09,.9),(.02,.12,.06),.095,.06)
    hd=np.minimum(ellip(p,(.02,0,h+.68),(.10,.082,.125)),capsule(p,(0,0,h+.5),(.01,0,h+.62),.055))
    sh=polygonise('s',G,to,M['shirt'],.16);b=polygonise('b',G,np.minimum(lg,hd),M['body'],.2,col=lambda v:np.where((v[:,2]>h+.70+.4*v[:,0])[:,None],[[.05,.035,.022]],np.where((v[:,2]>h+.45)[:,None],[[.45,.27,.19]],[[.045,.055,.085]])))
    return join(name,[sh,b])
def build():
    T,J,K=place.world();M=mats();P=J['place'];n=T['n'];S=[];hh=lambda x,y:float(height(x,y))
    off=np.r_[np.linspace(-4.30,4.30,25)]
    road=ribbon('road',T,off,0,M['road'],col=rubber(T,off,K)[np.arange(n+1)%n])
    e=[]
    for s in(1,-1):
        o_=np.array([4.42,4.62])*s;o_=np.sort(o_);e.append(ribbon('edge',T,o_,0,M['road'],col=np.broadcast_to(np.array([.13,.127,.12]),(n+1,2,3))))
        l_=np.sort(np.array([4.30,4.42])*s);r=np.random.RandomState(3);c=.75+.2*track.smooth(r.normal(size=n),7)[np.arange(n+1)%n];S.append(ribbon('wl',T,l_,.0,M['line'],col=np.repeat(np.repeat(np.clip(c,.45,1)[:,None,None],2,1),3,2)))
    road=join('road',[road]+e)
    # kerbs: ribbed, 1 m wide, alternate red and white blocks every 1.5 m
    v,f,cl=[],[],[];prof=np.array([[.0,.0],[.10,.018],[.45,.040],[.88,.052],[1.0,.046],[1.04,-.06]]);c,N=T['c'],T['N'];r=np.random.RandomState(6)
    for si,s in enumerate((1,-1)):
        k=K[si];q=np.arange(0,n,.25)
        for a in q:
            w0,w1=np.interp([a,a+.25],np.arange(n+1),np.r_[k,k[0]])
            if max(w0,w1)<=0:continue
            b=len(v);blk=int(a//1.5)%2;dirt=r.uniform(.78,1.02);cc=np.array([.46,.022,.018] if blk else [.62,.61,.58])*dirt
            for aa,w in((a,w0),(a+.25,w1)):
                i=int(aa)%n;t=aa-int(aa);cp=c[i]*(1-t)+c[(i+1)%n]*t;nn=N[i]*(1-t)+N[(i+1)%n]*t;nn/=np.linalg.norm(nn);rib=.75+.25*np.cos(aa*2*np.pi/.5)
                for x,z in prof:
                    p=cp+nn*s*(HW-.08+x);v.append((*p,hh(*p)+z*w*(rib if x>.2 else 1)))
                    cl.append(cc*(1-.35*np.exp(-((x-.25)/.25)**2)) if x<.8 else cc*.92)
            m=len(prof);f+=[(b+j,b+j+1,b+m+j+1,b+m+j) for j in range(m-1)]
    S.append(obj('kerbs',v,f,M['kerb'],col=np.array(cl),angle=60))
    # start line, grid slots
    i0=place.START
    def mark(i,l0,l1,ln,m=M['line'],dz=.007):
        q=np.linspace(i-ln,i,3);cs=[(np.array([np.interp(a%n,np.arange(n),c[:,0]),np.interp(a%n,np.arange(n),c[:,1])]),N[int(a)%n]) for a in q];v=[]
        for cp,nn in cs:
            for l in(l0,l1):p=cp+nn*l;v.append((*p,hh(*p)+dz))
        return obj('mk',v,[(0,2,3,1),(2,4,5,3)],m,smooth=False,col=np.full((6,3),.9))
    for a in range(2):
        for b in range(18):
            if (a+b)%2==0:S.append(mark(i0+a*.45,-4.3+b*8.6/18,-4.3+(b+1)*8.6/18,.45))
    for g in range(10):
        s=1 if g%2 else -1;i=i0-6-g*4;l=s*2.1
        S+=[mark(i,l-.75,l+.75,.10),mark(i,l-.75,l-.66,1.2),mark(i,l+.66,l+.75,1.2)]
    # paddock apron
    gx,gy=np.arange(-70,86,4.),np.arange(-64,-14.4,3.1);X,Y=np.meshgrid(gx,gy);v=np.c_[X.ravel(),Y.ravel(),(height(X,Y)+.03).ravel()];w=len(gx);r=np.random.RandomState(8)
    S.append(obj('apron',v,[(a*w+b,a*w+b+1,(a+1)*w+b+1,(a+1)*w+b) for a in range(len(gy)-1) for b in range(w-1)],M['apron'],np.c_[X.ravel()/9.2,Y.ravel()/36],col=np.repeat(r.uniform(.8,1.1,(len(v),1)),3,1)))
    B=lambda c,s,m,b=.02,rot=None:S.append(box('b',c,s,M[m],b,rot))
    # boards and debris fence along the pit straight
    for k,(x0,y0,x1,y1) in enumerate(P['boards']):
        a,b=np.array([x0,y0]),np.array([x1,y1]);d=(b-a)/np.linalg.norm(b-a);nn=np.array([-d[1],d[0]]);ang=math.atan2(d[1],d[0]);R=Matrix.Rotation(ang,3,'Z');m=(a+b)/2;z=hh(*m)
        nn=nn if nn[1]>0 else -nn
        B((*m,z+.45),(np.linalg.norm(b-a)-.02,.16,.92),'conc',.02,R)
        p,q=(a,b) if d[0]<0 else (b,a);S.append(ban('bn',p+nn*.085,q+nn*.085,.10,.86,(k//2)%6,M,base=np.array([z,z])))
        B((*(a-nn*.12),z+1.75),(.06,.06,3.5),'metal',.01);h0,h1=.92,3.4;L=np.linalg.norm(b-a)
        S.append(obj('fn',[(*(a-nn*.12),z+h0),(*(b-nn*.12),z+h0),(*(b-nn*.12),z+h1),(*(a-nn*.12),z+h1)],[(0,1,2,3)],M['fence'],[(0,0),(L/.22,0),(L/.22,(h1-h0)/.22),(0,(h1-h0)/.22)],smooth=False))
        for zz in(3.4,2.2):S.append(tube('w',[(*(a-nn*.12),z+zz),(*(b-nn*.12),z+zz)],.012,M['metal'],5,sm=0))
    # gantry over the line
    gx=float(c[i0][0])-.6;z=hh(gx,0)
    for y in(-12.3,12.3):
        for dx in(-.25,.25):
            for dy in(-.25,.25):B((gx+dx,y+dy,z+2.9),(.07,.07,5.8),'metal',.01)
        for q in range(9):S.append(tube('t',[(gx-.25,y-.25,z+.3+q*.6),(gx+.25,y+.25,z+.9+q*.6)],.02,M['metal'],5,sm=0));S.append(tube('t',[(gx+.25,y-.25,z+.9+q*.6),(gx-.25,y+.25,z+.3+q*.6)],.02,M['metal'],5,sm=0))
        B((gx,y,z+.12),(1.0,1.0,.24),'conc')
    for dx in(-.25,.25):
        for dz in(5.4,6.4):B((gx+dx,0,z+dz),(.07,24.9,.07),'metal',.01)
    for q in range(25):S.append(tube('t',[(gx-.25,-12+q,z+5.4+(q%2)),(gx-.25,-11+q,z+5.4+((q+1)%2))],.018,M['metal'],5,sm=0));S.append(tube('t',[(gx+.25,-12+q,z+5.4+(q%2)),(gx+.25,-11+q,z+5.4+((q+1)%2))],.018,M['metal'],5,sm=0))
    for s in(1,-1):
        for k,(ya,yb) in enumerate(((-11.6,-4.2),(4.2,11.6))):
            p,q=((gx+s*.31,ya),(gx+s*.31,yb)) if s>0 else ((gx+s*.31,yb),(gx+s*.31,ya));S.append(ban('gb',p,q,5.42,6.42,k,M,base=np.array([z,z])));B((gx+s*.29,(ya+yb)/2,z+5.92),(.02,7.4,1.0),'dark',0)
    B((gx,0,z+5.55),(.5,4.4,1.15),'dark',.04);lamps=[]
    for k in range(5):
        y=1.6-.8*k;S.append(lathe('hood',[(0,.27),(.22,.29),(.22,.27),(.02,.25)],M['dark'],24,'x',(gx+.25,y,z+5.55)));l=lathe(f'lamp{k}',[(0,.24),(.03,.22),(.055,.12),(.06,0)],M['lamp'],24,'x',(gx+.255,y,z+5.55));lamps.append(l)
    # grandstand
    x0,x1=6,48;zz=hh(27,-22)
    for q in range(8):
        y=-18.2-q*.85;B(((x0+x1)/2,y-.42,zz+.2+q*.21),(x1-x0,.85,.4+q*.42),'conc',.01);B(((x0+x1)/2,y-.55,zz+.4+q*.42+.40),(x1-x0-.6,.34,.05),'red' if q%2 else 'white',.01)
        for x in np.arange(x0+.6,x1,2.4):B((x,y-.55,zz+.4+q*.42+.19),(.06,.28,.38),'metal',0)
    for x in np.linspace(x0+.5,x1-.5,7):
        B((x,-25.4,zz+3.7),(.22,.22,7.4),'metal',.02);S.append(tube('br',[(x,-25.4,zz+5.2),(x,-20.6,zz+7.35)],.07,M['metal'],8,sm=0));B((x,-21.2,zz+7.42),(.14,9.2,.22),'metal',.01,Matrix.Rotation(math.radians(5),3,'X'))
    B(((x0+x1)/2,-21.2,zz+7.62),(x1-x0+1.4,9.6,.10),'white',.02,Matrix.Rotation(math.radians(5),3,'X'))
    for k in range(6):S.append(ban('rf',(x1-1-k*6.9,-16.36),(x1-7.2-k*6.9,-16.36),7.55,8.35,(k*2+1)%6,M,base=np.array([zz,zz])));B((x1-4.1-k*6.9,-16.42,zz+7.95),(6.3,.08,.86),'dark',0)
    B(((x0+x1)/2,-25.6,zz+2.2),(x1-x0,.12,4.4),'clad',.01);S.append(tube('rl',[(x0,-18.0,zz+1.0),(x1,-18.0,zz+1.0)],.03,M['metal'],8,sm=0))
    # pit building: garages below, glazed control room above
    bx0,bx1=-60,-12;by=-26;zz=hh(-36,-26)-.05;W=bx1-bx0;cx=(bx0+bx1)/2
    B((cx,by-5,zz+1.9),(W,10,3.8),'white',.03);B((cx,by-5,zz+3.95),(W+1.2,11.6,.30),'dark',.03);B((cx,by-5.6,zz+5.5),(W-6,8.2,2.9),'clad',.03);B((cx,by-1.47,zz+5.55),(W-7,.12,2.0),'glass',.0);B((cx,by-5.2,zz+7.1),(W-4,10.6,.28),'white',.03)
    for x in np.linspace(bx0+3.6,bx1-3.6,17):B((x,by-1.38,zz+5.55),(.09,.10,2.0),'white',0)
    for k in range(10):
        x=bx0+2.6+k*4.76;B((x,by+.02,zz+1.45),(3.7,.10,2.9),'dark' if k in(2,5,6) else 'metal',.01)
        if k not in(2,5,6):
            for q in range(9):B((x,by+.08,zz+.2+q*.32),(3.62,.03,.05),'clad',0)
        B((x+2.38,by+.05,zz+1.9),(.5,.14,3.8),'red',.01)
    for x in np.arange(bx0+.2,bx1,2.0):B((x,by+.75,zz+4.6),(.05,.05,1.0),'metal',0)
    B((cx,by+.75,zz+5.1),(W,.06,.06),'metal',.01);S.append(ban('pb',(bx1-10,by+.30),(bx1-24,by+.30),4.62,5.5,3,M,base=np.array([zz,zz])));B((bx1+3.5,by-6,zz+4.6),(5.5,5.5,9.2),'white',.04);B((bx1+3.5,by-6,zz+8.0),(5.7,5.7,1.7),'glass',.02);B((bx1+3.5,by-6,zz+9.3),(6.4,6.4,.3),'dark',.03)
    # team awnings, vans
    for k,x in enumerate((56,62.5,69,75.5)):
        y=-22;z=hh(x,y)
        for a in(-2.7,2.7):
            for b in(-2,2):B((x+a,y+b,z+1.2),(.06,.06,2.4),'metal',.01)
        e=[(x-2.9,y-2.2,z+2.4),(x+2.9,y-2.2,z+2.4),(x+2.9,y+2.2,z+2.4),(x-2.9,y+2.2,z+2.4),(x,y,z+3.5)];m=['tent','red','tent','dark'][k]
        S.append(obj('tn',e,[(0,1,4),(1,2,4),(2,3,4),(3,0,4)],M[m],smooth=False));B((x,y+2.2,z+2.28),(5.8,.03,.26),m,0);B((x,y-2.2,z+1.2),(5.8,.03,2.4),m,0)
        B((x+.4,y-.6,z+.42),(1.7,.7,.06),'metal',.01);B((x-1.6,y-1.5,z+.5),(1.2,.5,1.0),'red',.04)
    for k,(x,y,m) in enumerate(((58,-33,'white'),(64,-33.5,'dark'),(70,-33,'white'),(77,-34,'red'),(-66,-40,'white'))):
        z=hh(x,y);B((x,y-.6,z+1.38),(2.0,4.6,2.0),m,.18);B((x,y+2.1,z+.85),(1.95,1.5,.95),m,.2);B((x,y+1.62,z+1.75),(1.75,.75,.75),'glass',.15)
        for a in(-.92,.92):
            for b in(-1.8,1.9):S.append(lathe('vw',[(-.11,0),(-.11,.30),(-.08,.34),(.08,.34),(.11,.30),(.11,0)],M['rubber'],20,'x',(x+a,y+b,z+.34)))
    # poles, flags, marshal posts
    for x,y,a in P['poles']:
        z=hh(x,y);S.append(tube('po',[(x,y,z),(x,y,z+11)],[.13,.07],M['metal'],10,sm=0));R=Matrix.Rotation(a,3,'Z')
        B((x,y,z+11),(.12,2.0,.12),'metal',.01,R)
        for q in(-.7,0,.7):p=Vector((x,y,z+11.05))+R@Vector((.2,q,0));B(p,(.34,.5,.42),'dark',.03,R@Matrix.Rotation(.6,3,'Y'));B(p+R@Vector((.15,0,-.10)),(.03,.42,.34),'lens',0,R@Matrix.Rotation(.6,3,'Y'))
    for k,(x,y) in enumerate(P['flags']):S.append(tube('fp',[(x,y,hh(x,y)),(x,y,hh(x,y)+8)],[.05,.03],M['white'],8,sm=0))
    for x,y,a in P['marshals']:
        z=hh(x,y);R=Matrix.Rotation(a,3,'Z');V=lambda *p:Vector((x,y,z))+R@Vector(p)
        B(V(0,0,.35),(1.3,1.6,.12),'wood',.01,R);B(V(-.6,0,1.35),(.06,1.6,2.0),'orange',.01,R);B(V(0,0,2.4),(1.5,1.8,.07),'white',.01,R);B(V(.62,0,.85),(.04,1.6,.9),'orange',.01,R)
        for a_ in(-.6,.6):
            for b_ in(-.75,.75):B(V(a_,b_,1.2),(.06,.06,2.4),'metal',0,R)
    # infield distance and arrow boards
    for i,s,k in((150,-1,1),(395,1,5),(560,1,2),(620,-1,0)):
        nn=T['N'][i]*s;p=c[i]+nn*12.4;t=T['t'][i];z=hh(*p);a,b=p-t*2.4,p+t*2.4
        if (np.cross(np.r_[b-a,0],[0,0,1])[:2]@(-nn))<0:a,b=b,a
        S.append(ban('ib',a,b,.7,1.9,k,M,base=np.array([z,z])));q=p+nn*.05;B((*q,z+1.3),(4.8,.05,1.2),'dark',0,Matrix.Rotation(math.atan2(t[1],t[0]),3,'Z'))
        for w_ in(-2,2):B((*(q+t*w_),z+.6),(.07,.07,1.3),'metal',0)
    static=join('world',S)
    # instanced props
    def stack(name,seg,ring):
        v=[(0,.0)];z=0;pr=[]
        for k in range(4):
            for q in ring:pr.append((k*.205+q[0],q[1]))
        o=lathe(name,pr+[(4*.205-.012,.17),(.60,.16)],M['rubber'],seg,'z');return o
    R0=[(.004,.255),(.022,.282),(.06,.298),(.10,.30),(.145,.298),(.183,.282),(.201,.255)]
    s1=stack('stack',20,R0);s2=stack('stackL',9,[(.004,.262),(.05,.297),(.155,.297),(.201,.262)])
    cn=join('cone',[lathe('c1',[(.03,.135),(.18,.105)],M['orange'],20,'z'),lathe('c2',[(.18,.105),(.32,.077)],M['white'],20,'z'),lathe('c3',[(.32,.077),(.48,.045),(.49,.035),(.49,0)],M['orange'],20,'z'),box('c4',(0,0,.015),(.34,.34,.03),M['orange'],.01)])
    ps=person('personSit',M,True);pt=person('personStand',M,False)
    return dict(road=road,world=static,stack=s1,stackL=s2,cone=cn,personSit=ps,personStand=pt,**{f'lamp{k}':l for k,l in enumerate(lamps)}),T,J
if __name__=='__main__':
    reset();O,T,J=build()
    for k,o in O.items():print(k,sum(len(p.vertices)-2 for p in o.data.polygons))
    bpy.ops.wm.save_as_mainfile(filepath=livery.ROOT+'/out/world.blend',compress=True)
    for m in bpy.data.materials:
        for n in [n for n in m.node_tree.nodes if n.type=='TEX_IMAGE']:m.node_tree.nodes.remove(n)
    bpy.ops.export_scene.gltf(filepath=A+'world.glb',export_format='GLB',export_vertex_color='ACTIVE',export_all_vertex_colors=False,export_active_vertex_color_when_no_material=True,export_animations=False)
    print(os.path.getsize(A+'world.glb'))
