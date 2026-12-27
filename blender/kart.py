"""125cc racing kart and driver, modelled procedurally. Forward +X, left +Y, ground z=0."""
import sys,os;sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from kit import *;import livery
A=livery.ROOT+'/assets/'
SW=np.array([.135,0,.505]);SN=np.array([-.70,0,.714]);SN/=np.linalg.norm(SN)      # steering wheel centre, normal (toward driver)
SU=np.array([SN[2],0,-SN[0]]);SL=np.array([0,1.,0])                                 # wheel up, wheel left
SHO=np.array([-.335,.20,.615]);ELB=np.array([-.125,.345,.44])
FW=(.55,.50);RW=(-.50,.585);FR,RR=.129,.141
def px(x0,y0,x1,y1):
    return lambda s,t:np.c_[(x0+(x1-x0)*np.clip(s,.004,.996))/1024,1-(y0+(y1-y0)*np.clip(1-t,.01,.99))/1024]
def nrm(a,lo,hi):return (a-lo)/(hi-lo)
def build(team=0):
    M=dict(
    paint=mat('paint',(1,1,1),.28,0,.6,image=A+f'livery{team}.jpg'),plastic=mat('plastic',(.018,.018,.02),.42),
    frame=mat('frame',(.55,.03,.035),.3,.35,.5),steel=mat('steel',(.62,.63,.65),.28,1),alu=mat('alu',(.72,.73,.75),.38,1),dark=mat('darkmetal',(.05,.05,.055),.45,.7),
    rubber=mat('rubber',(.022,.021,.021),.82,spec=.35),mag=mat('mag',(.42,.35,.16),.36,1),floor=mat('floor',(.5,.51,.52),.42,1),seat=mat('seat',(.03,.03,.034),.35,coat=.4),
    grip=mat('grip',(.03,.03,.032),.9,spec=.3),screen=mat('screen',(.01,.012,.016),.12),red=mat('red',(.6,.02,.02),.35,.2),rad=mat('radiator',(.06,.06,.065),.6,.6),
    tank=mat('tank',(.78,.76,.66),.4),suit=mat('suit',(1,1,1),.86,spec=.25,image=A+f'suit{team}.png'),glove=mat('glove',(1,1,1),.78,spec=.3,image=A+f'glove{team}.png'),boot=mat('boot',(1,1,1),.6),helmet=mat('helmet',(1,1,1),.16,0,1,image=A+f'helmet{team}.jpg'),
    visor=mat('visor',(.012,.014,.02),.06,.3,1),yellow=mat('plug',(.7,.5,.02),.5))
    B=[]  # static body
    def add(*o):B.extend(o)
    # --- chassis rails 32 mm
    z=.062
    for s in(1,-1):
        add(tube('rail',[(.70,s*.13,z),(.60,s*.20,z),(.38,s*.27,z),(.12,s*.30,z),(-.20,s*.305,z),(-.50,s*.32,z+.045),(-.60,s*.32,z+.05)],.016,M['frame'],10))
        add(tube('kpin',[(.44,s*.265,z),(.50,s*.33,z+.01),(.55,s*.375,z+.05)],.015,M['frame'],8))
        add(box('yoke',(.55,s*.385,.125),(.05,.03,.10),M['frame'],.006),lathe('kp',[(-.06,.008),(.07,.008),(.07,.013),(.08,.013),(.08,0)],M['steel'],10,'z',(.55,s*.405,.125)))
        add(tube('stub',[(.55,s*.40,FR),(.55,s*.47,FR)],.014,M['steel'],10,sm=0),box('arm',(.49,s*.40,.10),(.12,.025,.012),M['alu'],.003))
        add(tube('tie',[(.44,s*.40,.105),(.42,s*.03,.115)],.007,M['alu'],8,sm=0))
        add(box('bear',(-.50,s*.32,.141),(.09,.022,.11),M['alu'],.006),lathe('bring',[(-.018,.045),(.018,.045),(.018,.02)],M['dark'],20,'y',(-.50,s*.32,.141)))
        add(tube('sidebar',[(.32,s*.28,z+.01),(.30,s*.50,z+.02),(.24,s*.565,z+.05),(-.22,s*.565,z+.05),(-.28,s*.50,z+.02),(-.30,s*.30,z+.01)],.010,M['steel'],8))
        add(tube('seatstay',[(-.50,s*.31,.16),(-.44,s*.22,.36)],.009,M['steel'],8,sm=0))
        add(tube('seatpost',[(-.02,s*.30,z),(-.05,s*.22,.14)],.010,M['frame'],8,sm=0))
    for x,w in((.70,.13),(.36,.275),(-.12,.30),(-.60,.32)):add(tube('cross',[(x,-w,z+(.05 if x<-.5 else 0)),(x,0,z+(.05 if x<-.5 else 0)),(x,w,z+(.05 if x<-.5 else 0))],.015,M['frame'],10))
    add(tube('fbump',[(.70,.12,z+.02),(.86,.17,z+.03),(.90,0,z+.03),(.86,-.17,z+.03),(.70,-.12,z+.02)],.009,M['steel'],8),tube('fbump2',[(.66,.16,z),(.80,.20,.20),(.83,0,.215),(.80,-.20,.20),(.66,-.16,z)],.008,M['steel'],8))
    # floor tray
    fl=[(.74,.12),(.60,.21),(.38,.275),(.05,.295),(.05,-.295),(.38,-.275),(.60,-.21),(.74,-.12)]
    v=[(x,y,.046) for x,y in fl]+[(x,y,.043) for x,y in fl];n=len(fl)
    add(obj('tray',v,[tuple(range(n)),tuple(range(2*n-1,n-1,-1))]+[(i,(i+1)%n,(i+1)%n+n,i+n) for i in range(n)],M['floor']))
    # axle, disc, sprocket, hubs
    add(tube('axle',[(-.50,-.62,RR),(-.50,.62,RR)],.025,M['steel'],16,sm=0))
    for s in(1,-1):add(lathe('hub',[(-.045,.028),(-.045,.04),(.03,.04),(.03,.062),(.045,.062),(.045,.02)],M['alu'],20,'y',(-.50,s*.47,RR)))
    add(lathe('disc',[(-.006,.05),(-.006,.098),(.006,.098),(.006,.05)],M['steel'],36,'y',(-.50,.235,RR)),box('caliper',(-.40,.235,.17),(.06,.05,.075),M['red'],.01))
    add(lathe('sprk',[(-.003,.04),(-.003,.104),(.003,.104),(.003,.04)],M['mag'],40,'y',(-.50,-.235,RR)))
    ch=[(-.50+.104*math.cos(a),-.235,RR+.104*math.sin(a)) for a in np.linspace(math.pi/2+.1,3*math.pi/2-.1,14)]+[(-.215+.028*math.cos(a),-.235,.115+.028*math.sin(a)) for a in np.linspace(-math.pi/2,math.pi/2,6)]
    add(tube('chain',ch,.0055,M['dark'],6,closed=True,sm=2))
    G=[superell(0,0,1,1,3.5,20)];cg=[(-.62+0*k,0,0) for k in range(2)]
    add(loft('guard',[np.c_[np.interp(t,[0,1],[-.62,-.17])+0*G[0][:,0],-.262+.016*G[0][:,1],(.20+.012*math.sin(t*3))+.055*G[0][:,0]] for t in np.linspace(0,1,8)],M['plastic']))
    # --- engine (right side)
    ex,ey=-.20,-.385
    add(box('case',(ex,ey,.115),(.19,.15,.12),M['alu'],.02),lathe('ign',[(-.02,.0),(-.02,.05),(.0,.055),(.02,.055)],M['dark'],24,'y',(ex,ey-.09,.115)))
    for k in range(7):add(box('fin',(ex+.005,ey,.185+k*.0125),(.128,.125,.0065),M['dark'],.002))
    add(box('barrel',(ex+.005,ey,.225),(.10,.10,.10),M['dark'],.01),lathe('head',[(0,.064),(.022,.064),(.03,.05),(.03,.0)],M['red'],24,'z',(ex+.005,ey,.272)),tube('plug',[(ex+.005,ey,.30),(ex+.005,ey,.335),(ex-.03,ey+.03,.345),(ex-.12,ey+.08,.26)],.009,M['yellow'],8))
    add(tube('exh',[(ex-.06,ey-.01,.215),(ex-.13,ey-.03,.205),(ex-.22,ey-.05,.20),(ex-.33,ey-.03,.215),(ex-.42,ey+.05,.235),(ex-.475,ey+.17,.25),(ex-.48,ey+.29,.255),(ex-.475,ey+.37,.255)],[.022,.026,.040,.052,.052,.038,.02,.018],M['steel'],16))
    add(tube('sil',[(ex-.475,ey+.36,.255),(ex-.475,ey+.58,.255)],.033,M['alu'],16,sm=0))
    add(tube('carb',[(ex+.06,ey+.02,.19),(ex+.13,ey+.03,.20)],.028,M['alu'],14,sm=0))
    add(loft('airbox',[np.c_[superell(ex+.24,.255,.10*q,.060*q,3.2,28)[:,0],np.full(28,ey+.0+t),superell(ex+.24,.255,.10*q,.060*q,3.2,28)[:,1]] for t,q in((-.075,.8),(-.066,.95),(-.05,1),(.05,1),(.066,.95),(.075,.8))],M['plastic']))
    for s in(-.03,.03):add(tube('horn',[(ex+.27,ey+s,.30),(ex+.33,ey+s,.33)],[.014,.02],M['plastic'],12,sm=0))
    # radiator (left)
    R=Matrix.Rotation(math.radians(-18),3,'Y')
    add(box('rad',(-.18,.40,.27),(.045,.20,.30),M['rad'],.005,R),box('radt',(-.226,.40,.412),(.055,.215,.03),M['alu'],.008,R),box('radb',(-.134,.40,.128),(.055,.215,.03),M['alu'],.008,R))
    for k in range(22):
        for sx in(-.0235,.0235):add(box('rf',Vector((-.18,.40,.27))+R@Vector((sx,0,.0118*(k-10.5))),(.003,.188,.0045),M['alu'],0,R))
    add(tube('hose',[(-.22,.34,.42),(-.26,.22,.44),(-.40,.0,.33),(-.30,-.26,.30),(-.20,-.36,.30)],.0105,M['plastic'],8),tube('hose2',[(-.13,.34,.12),(-.16,.24,.085),(-.18,.0,.075),(-.16,-.25,.08),(-.14,-.33,.10)],.0105,M['plastic'],8))
    # tank, column, pedals
    add(loft('tank',[np.c_[np.full(24,x),superell(0,.13,w,h,3,24)] for x,w,h in((.06,.06,.055),(.08,.085,.075),(.16,.09,.08),(.30,.08,.075),(.36,.065,.055),(.375,.04,.03))],M['tank']),lathe('cap',[(0,.028),(.02,.028),(.022,0)],M['red'],16,'z',(.27,0,.203)))
    cb=np.array([.46,0,.085]);add(tube('col',[cb,SW-SN*.05],.010,M['steel'],12,sm=0),tube('cols',[(.36,.14,z),(.33,.05,.30),(.33,-.05,.30),(.36,-.14,z)],.009,M['frame'],8))
    for s,m in((1,'red'),(-1,'alu')):add(tube('ped',[(.56,s*.13,.055),(.61,s*.13,.14),(.60,s*.13,.235)],.007,M[m],8),tube('pedt',[(.60,s*.13-.045,.235),(.60,s*.13+.045,.235)],.008,M['alu'],8,sm=0),tube('heel',[(.52,s*.08,.05),(.50,s*.12,.09),(.52,s*.18,.05)],.006,M['steel'],6))
    # --- seat shell
    U=np.linspace(-1,1,25);path=curve([(.02,.115),(-.10,.068),(-.24,.066),(-.35,.12),(-.42,.26),(-.475,.40),(-.50,.50)],5);S=[]
    T=np.gradient(path,axis=0);T/=np.linalg.norm(T,axis=1)[:,None];Nn=np.c_[T[:,1]*1,-T[:,0]*1]
    for i,p in enumerate(path):
        q=i/(len(path)-1);w=.185-.02*abs(q-.45);h=np.interp(q,[0,.25,.55,.8,1],[.05,.16,.17,.10,.02])
        n2=Nn[i]*(1 if Nn[i][1]>0 or Nn[i][0]>0 else -1)
        S.append(np.c_[p[0]+n2[0]*h*np.abs(U)**3.2,w*np.sign(U)*np.abs(U)**.8,p[1]+n2[1]*h*np.abs(U)**3.2])
    so=loft('seat',S,M['seat'],close=False,caps=False,angle=70);sd=so.modifiers.new('s','SOLIDIFY');sd.thickness=.007;bpy.context.view_layer.objects.active=so;bpy.ops.object.modifier_apply(modifier='s');sharp(so,60);add(so)
    # --- bodywork
    P=M['paint'];k=36
    for s in(1,-1):   # side pods, lofted along x
        S=[]
        for x,y,w,zc,h in((.375,.50,.02,.135,.045),(.365,.51,.045,.14,.065),(.33,.525,.072,.145,.082),(.22,.545,.088,.155,.096),(.02,.553,.092,.165,.106),(-.18,.555,.092,.17,.110),(-.29,.555,.085,.165,.100),(-.325,.55,.06,.16,.080),(-.335,.55,.03,.155,.055)):
            r=superell(0,0,1,1,3.4,k);Z=zc+h*r[:,1];Y=y+w*r[:,0]*(1+.10*-r[:,1])
            Y=Y-np.where(r[:,0]>.5,.012*np.exp(-((r[:,1]-.05)/.25)**2),0)       # moulded waist
            S.append(np.c_[np.full(k,x),s*Y,Z])
        reg=px(0,0,1024,286) if s>0 else px(0,300,1024,586)
        add(loft('pod',S,P,uv=lambda v,s=s,reg=reg:reg(nrm(v[:,0],.38,-.34) if s>0 else nrm(v[:,0],-.34,.38),nrm(v[:,2],.055,.285)),angle=60))
    S=[]                # nose cone, lofted along y
    for y in np.linspace(-1,1,29):
        a=abs(y);xf=.985-.22*a**2.6;d=.11+.05*(1-a**2);zt=.225-.055*a**3+.018*(1-min(1,a*2.2))**2;zb=.045+.03*a**2;q=1 if a<.93 else np.interp(a,[.93,1],[1,.45])
        r=superell(0,0,1,1,2.9,k);zc,hz=(zt+zb)/2,(zt-zb)/2*q;X=xf-d+d*r[:,0]*q-.045*np.clip(r[:,1],0,1)**2
        S.append(np.c_[X,np.full(k,y*.52),zc+hz*r[:,1]])
    reg=px(400,600,1024,820);add(loft('nose',S,P,uv=lambda v:reg(nrm(v[:,1],-.53,.53),nrm(v[:,2]*.75-v[:,0]*.25*0,.03,.18)),angle=60))
    S=[]                # nassau panel
    for t in np.linspace(0,1,16):
        x=.80-.34*t+.03*math.sin(t*math.pi);zc=.20+.36*t-.02*math.sin(t*math.pi);w=.155-.03*t+(-.05*max(0,t-.85)/.15)-.03*max(0,.12-t)/.12;u=np.linspace(-1,1,19)
        bow=.055*u**2+.01*np.cos(u*9)*0;top=np.c_[x-bow*.75,w*u,zc-bow*.75];n=np.array([.73,0,.68]);S.append(np.r_[top,(top-n*.009)[::-1]])
    reg=px(0,600,400,1024);add(loft('nassau',S,P,uv=lambda v:reg(nrm(v[:,1],-.16,.16),nrm(v[:,2],.19,.57)),angle=60))
    S=[]                # rear bumper
    for y in np.linspace(-1,1,27):
        a=abs(y);x=-.765+.075*a**5;q=1 if a<.92 else np.interp(a,[.92,1],[1,.5]);r=superell(0,0,1,1,3.2,k);zc=.165;hz=.085*q
        S.append(np.c_[x+.045*q*r[:,0],np.full(k,y*.665),zc+hz*r[:,1]-.012*np.exp(-(r[:,1]/.2)**2)*0])
    reg=px(400,820,1024,1024);add(loft('rbump',S,P,uv=lambda v:reg(nrm(v[:,1],.67,-.67),nrm(v[:,2],.075,.255)),angle=60))
    for s in(1,-1):add(tube('rbar',[(-.58,s*.30,.115),(-.74,s*.30,.15)],.011,M['steel'],8,sm=0))
    # --- driver torso and legs as one blended volume
    Gd=Grid((-.62,-.42,.05),(.70,.42,.80),.0085);Pn=Gd.P;Q=Pn.copy();Q[...,1]=np.abs(Q[...,1])
    D=ellip(Q,(-.24,0,.21),(.15,.175,.13));D=smin(D,ellip(Q,(-.30,0,.36),(.125,.165,.19)),.08);D=smin(D,ellip(Q,(-.335,0,.52),(.12,.185,.17)),.08)
    D=smin(D,capsule(Q,(-.345,.06,.62),(-.335,.19,.615),.072,.066),.06);D=smin(D,capsule(Q,(-.345,0,.60),(-.34,0,.735),.07,.062),.04)
    L=capsule(Q,(-.18,.105,.20),(.175,.215,.375),.088,.066);L=smin(L,capsule(Q,(.175,.215,.375),(.49,.135,.17),.064,.045),.035);D=smin(D,L,.045)
    D=D+.0045*noise3(Pn,55,1)+.0035*noise3(Pn*np.array([1,1,.5],np.float32),110,2)*np.clip((Pn[...,2]-.05)*3,0,1)
    D=np.maximum(D,-(capsule(Pn,(.36,0,.0),(.12,0,.51),.03)))
    def suitc(v):
        y=np.abs(v[:,1]);ax=np.where(v[:,0]<.175,.105+(v[:,0]+.18)*.31,.215-(v[:,0]-.175)*.254);side=y-ax-.044
        leg=np.clip((v[:,0]+.17)*8,0,1);sd=np.where(v[:,0]>-.10,side,.09);up=np.where(v[:,0]>-.06,-.09,np.clip((v[:,2]-.49),-.095,.08)+np.clip((v[:,2]-.695)*1.2,0,.03))
        return np.c_[(sd+.1)/.2,(up+.1)/.2]
    body=polygonise('driver',Gd,D,M['suit'],.42,uv=suitc)
    # boots
    Gb=Grid((.42,-.21,.03),(.68,.21,.29),.006);Q=Gb.P.copy();Q[...,1]=np.abs(Q[...,1])
    D=smin(capsule(Q,(.475,.137,.19),(.515,.133,.095),.046,.036),capsule(Q,(.52,.133,.09),(.585,.13,.21),.034,.030),.03)+.0015*noise3(Gb.P,120,3)
    boots=polygonise('boots',Gb,D,M['boot'],.4,lambda v:np.where(((v[:,2]-.09)*.5-(v[:,0]-.52)*.9+0*v[:,0]<-.005)[:,None],[[.02,.02,.022]],[[.62,.62,.61]]))
    # collar + rib protector pads
    # --- helmet: ray-cast shell so the visor aperture is crisp
    H=np.array([-.325,0,.845])
    def sdH(p):
        d=ellip(p,(0,0,.012),(.138,.118,.135));c=ellip(p,(.045,0,-.055),(.118,.092,.082));d=smin(d,c,.05);return np.maximum(d,-.128-p[...,2])
    na,ne=97,57;az=np.linspace(-np.pi,np.pi,na);el=np.linspace(-1.12,np.pi/2,ne)
    aw=math.radians(84);el0,el1=math.radians(-13),math.radians(21)
    ia=[int(np.argmin(abs(az-q))) for q in(-aw,aw)];ie=[int(np.argmin(abs(el-q))) for q in(el0,el1)]
    AZ,EL=np.meshgrid(az,el);di=np.stack([np.cos(EL)*np.cos(AZ),np.cos(EL)*np.sin(AZ),np.sin(EL)],-1);r=np.full(AZ.shape,.3)
    for _ in range(90):r-=np.clip(sdH(di*r[...,None]),-.02,.02)*.8
    ii,jj=np.mgrid[0:ne,0:na];ins=(ii>=ie[0])&(ii<=ie[1])&(jj>=ia[0])&(jj<=ia[1])
    edge=np.minimum(np.minimum(ii-ie[0],ie[1]-ii),np.minimum(jj-ia[0],ia[1]-jj))
    V=H+di*r[...,None];uv=np.c_[nrm(AZ,-np.pi,np.pi).ravel(),nrm(EL,-1.12,np.pi/2).ravel()]
    F=[(i*na+j,i*na+j+1,(i+1)*na+j+1,(i+1)*na+j) for i in range(ne-1) for j in range(na-1) if not(ie[0]<=i<ie[1] and ia[0]<=j<ia[1])]
    helm=[obj('shell',V.reshape(-1,3),F,M['helmet'],uv,angle=75)]
    rv=r+.0035-np.where(edge==0,.006,0);Vv=H+di*rv[...,None];sub=Vv[ie[0]:ie[1]+1,ia[0]:ia[1]+1];mm=sub.shape[1]
    helm.append(obj('visor',sub.reshape(-1,3),[(i*mm+j,i*mm+j+1,(i+1)*mm+j+1,(i+1)*mm+j) for i in range(sub.shape[0]-1) for j in range(mm-1)],M['visor'],angle=60))
    for s in(1,-1):helm.append(lathe('piv',[(-.004,.016),(.004,.014),(.004,0)],M['dark'],16,'y',H+np.array([.012,s*.118,.012])))
    helm.append(box('vent',H+np.array([.150,0,-.062]),(.014,.05,.016),M['plastic'],.004));helm.append(box('spoil',H+np.array([-.135,0,.075]),(.05,.12,.012),M['plastic'],.005,None))
    helm.append(lathe('neck',[(0,.0),(0,.10),(.02,.098)],M['plastic'],28,'z',H+np.array([-.0,0,-.125])))
    # --- steering wheel in local frame: x=left(SL) y=up(SU) z=toward driver(SN)
    st=[];a=np.linspace(0,2*np.pi,49)[:-1];rx=.158
    prof=lambda q:np.array([rx*np.cos(q),rx*np.sin(q)*(1 if np.sin(q)<0 else .93),0])
    st.append(tube('rim',[prof(q) for q in a],.0145,M['grip'],14,closed=True,sm=0))
    for q in(.55,math.pi-.55):st.append(tube('mark',[prof(q+e) for e in np.linspace(-.13,.13,6)],.0152,M['red'],14,sm=0))
    for q in(.0,math.pi,-math.pi/2):
        e=np.array([math.cos(q),math.sin(q),0]);p=np.array([-e[1],e[0],0]);v=[]
        for r0,w,zz in((.03,.030,-.024),(.09,.016,-.014),(.150,.022,0)):v+=[e*r0+p*w+[0,0,zz+.0025],e*r0-p*w+[0,0,zz+.0025],e*r0-p*w+[0,0,zz-.0025],e*r0+p*w+[0,0,zz-.0025]]
        st.append(obj('spoke',v,[(i*4+j,i*4+(j+1)%4,i*4+4+(j+1)%4,i*4+4+j) for i in range(2) for j in range(4)]+[(0,1,2,3),(8,9,10,11)],M['plastic']))
    st.append(lathe('boss',[(-.05,.02),(-.035,.045),(-.022,.047),(-.018,.04),(-.018,0)],M['alu'],24,'z'))
    for q in range(3):st.append(lathe('bolt',[(-.018,.006),(-.012,.006),(-.012,0)],M['dark'],8,'z',(.027*math.cos(q*2.1+1.57),.027*math.sin(q*2.1+1.57),0)))
    st.append(box('dash',(0,.062,.004),(.125,.078,.022),M['plastic'],.008))
    scr=obj('screen',[(.049,.034,.0158),(-.049,.034,.0158),(-.049,.088,.0158),(.049,.088,.0158)],[(0,1,2,3)],M['screen'],uv=[(0,0),(1,0),(1,1),(0,1)]);st.append(scr)
    # gloves gripping at quarter to three
    Gg=Grid((.055,-.10,-.075),(.265,.085,.115),.0042);p=Gg.P
    er=lambda a_,b_,c_:(rx+a_,c_,b_)      # radial, normal(toward driver), tangent(up)
    D=smin(capsule(p,er(.040,-.012,-.026),er(.040,-.012,.026),.0205),capsule(p,er(.048,.022,-.022),er(.046,.020,.016),.0215),.03)
    D=smin(D,capsule(p,er(.055,.02,-.012),er(.075,.075,-.052),.027,.031),.03)
    for i,cc in enumerate((-.036,-.012,.012,.036)):
        k2=.0118 if i else .0105;f=capsule(p,er(.036,-.026,cc),er(.004,-.031,cc*1.02),k2);f=smin(f,capsule(p,er(.004,-.031,cc*1.02),er(-.026,-.014,cc*1.0),k2*.97),.006);f=smin(f,capsule(p,er(-.026,-.014,cc),er(-.026,.010,cc*.97),k2*.92),.006);D=smin(D,f,.0045)
    th=capsule(p,er(.045,.028,.008),er(.014,.032,.034),.0145,.0125);th=smin(th,capsule(p,er(.014,.032,.034),er(-.012,.024,.054),.0125,.011),.006);D=smin(D,th,.008)
    D=D+.0009*noise3(p,260,5)
    gl=polygonise('gloveL',Gg,D,M['glove'],.6,uv=lambda v:np.c_[(v[:,0]-rx+.05)/.15,(v[:,2]+.08)/.2])
    me=gl.data.copy();gr=bpy.data.objects.new('gloveR',me);bpy.context.scene.collection.objects.link(gr);me.transform(Matrix.Diagonal((-1,1,1,1)));me.flip_normals()
    Mx=Matrix(np.c_[SL,SU,SN].tolist()).to_4x4();Mx.translation=Vector(SW)
    st+= [gl,gr];steer=join('steer',st);steer.matrix_world=Mx
    WR=np.array([rx+.079,-.058,.083])   # wrist, wheel-local, left hand
    wrist=SW+SL*WR[0]+SU*WR[1]+SN*WR[2]
    # arms
    ELB2=ELB.copy()
    Ga=Grid((-.45,.10,.33),(.12,.45,.72),.0072);p=Ga.P;w3=wrist.astype(float);d=(w3-ELB2)/np.linalg.norm(w3-ELB2)
    D=smin(capsule(p,SHO,ELB2,.066,.053),capsule(p,ELB2,w3-d*.004,.051,.036),.03)+.0035*noise3(p,70,7)+.003*noise3(p,130,8)
    D=np.maximum(D,((p-w3)@d.astype(np.float32))-.006)
    ua=(ELB2-SHO)/np.linalg.norm(ELB2-SHO);bn=np.cross(ua,d);bn/=np.linalg.norm(bn)
    def armc(v):
        k=np.clip(((v-ELB2)@(ua+d))/.05+.5,0,1);sd=(1-k)*((v-SHO)@np.cross(ua,bn))+k*((v-ELB2)@np.cross(d,bn));sb=(v-ELB2)@bn
        sd=np.arctan2(sd,sb)*.05;return np.c_[(np.clip(sd,-.095,.095)+.1)/.2,(np.clip(.115-(v-SHO)@ua,-.095,.08)+.1)/.2]
    aL=polygonise('armL',Ga,D,M['suit'],.5,uv=armc);me=aL.data.copy();aR=bpy.data.objects.new('armR',me);bpy.context.scene.collection.objects.link(aR);me.transform(Matrix.Diagonal((1,-1,1,1)));me.flip_normals()
    # --- wheels
    W={}
    def wheel(nm,R,w,pos,s):
        h=w/2;rim=.0635
        ty=lathe('ty',[(-h*.80,rim),(-h*.97,rim+.012),(-h,R*.72),(-h*.97,R*.86),(-h*.88,R*.955),(-h*.74,R*.985),(-h*.4,R*.998),(0,R),(h*.4,R*.998),(h*.74,R*.985),(h*.88,R*.955),(h*.97,R*.86),(h,R*.72),(h*.97,rim+.012),(h*.80,rim)],M['rubber'],48)
        rm=lathe('rm',[(-h*.84,rim+.004),(-h*.84,rim-.006),(-h*.4,rim-.012),(h*.0,rim-.013),(h*.25,rim-.016),(h*.30,.040),(h*.22,.030),(h*.25,.0)] if s>0 else [(h*.84,rim+.004),(h*.84,rim-.006),(h*.4,rim-.012),(0,rim-.013),(-h*.25,rim-.016),(-h*.30,.040),(-h*.22,.030),(-h*.25,0)],M['mag'],36)
        rm2=lathe('rm2',[(s*h*.25,rim-.013),(s*h*.8,rim-.007),(s*h*.86,rim+.004)],M['mag'],36);L=[ty,rm,rm2]
        for q in range(3):
            a=q*2*math.pi/3;c=(.024*math.cos(a),s*h*.30,.024*math.sin(a));L.append(lathe('nut',[(0,.0075),(s*.012,.0075),(s*.012,0)],M['steel'],6,'y',c))
            a+=1.05;L.append(lathe('hole',[(s*(h*.285),.0095),(s*(h*.285+.0015),.0095),(s*(h*.285+.0015),0)],M['plastic'],12,'y',(.046*math.cos(a),0,.046*math.sin(a))))
        L.append(tube('valve',[(.052,s*h*.3,0),(.054,s*h*.62,0)],.003,M['steel'],6,sm=0))
        o=join(nm,L);o.location=pos;W[nm]=o
    wheel('wFL',FR,.125,(FW[0],FW[1],FR),1);wheel('wFR',FR,.125,(FW[0],-FW[1],FR),-1);wheel('wRL',RR,.205,(RW[0],RW[1],RR),1);wheel('wRR',RR,.205,(RW[0],-RW[1],RR),-1)
    parts=dict(body=join('body',B),driver=join('driver',[body,boots]),helmet=join('helmet',helm),steer=steer,armL=aL,armR=aR,**W)
    origin(parts['helmet'],(-.335,0,.70))
    info=dict(SW=SW.tolist(),SN=SN.tolist(),SU=SU.tolist(),SHO=SHO.tolist(),ELB=ELB2.tolist(),WR=WR.tolist(),wrist=wrist.tolist(),FW=FW,RW=RW,FR=FR,RR=RR)
    return parts,info
def studio(path,cam,look,lens=50,res=(1280,800),samples=48):
    s=bpy.context.scene;s.render.engine='CYCLES';s.cycles.samples=samples;s.cycles.use_denoising=True;s.render.resolution_x,s.render.resolution_y=res;s.render.filepath=path
    c=bpy.data.cameras.new('c');c.lens=lens;co=bpy.data.objects.new('c',c);s.collection.objects.link(co);co.location=cam;co.rotation_euler=(Vector(look)-Vector(cam)).to_track_quat('-Z','Y').to_euler();s.camera=co;c.clip_start=.01
    if not s.world:
        w=bpy.data.worlds.new('w');s.world=w;w.use_nodes=True;nt=w.node_tree;sk=nt.nodes.new('ShaderNodeTexSky');sk.sky_type='MULTIPLE_SCATTERING';sk.sun_elevation=.7;sk.sun_rotation=2.2;nt.links.new(sk.outputs[0],nt.nodes['Background'].inputs[0]);nt.nodes['Background'].inputs[1].default_value=.12
        bpy.ops.mesh.primitive_plane_add(size=30);g=bpy.context.object;g.data.materials.append(mat('grd',(.09,.09,.092),.9))
        g.data.color_attributes.new('Col','FLOAT_COLOR','POINT').data.foreach_set('color',np.ones(16))
    bpy.ops.render.render(write_still=True);bpy.data.objects.remove(co)
def bake_ao(parts,dist=.35,samples=24):
    s=bpy.context.scene;s.render.engine='CYCLES';s.cycles.samples=samples
    if not s.world:s.world=bpy.data.worlds.new('w')
    s.world.light_settings.distance=dist
    bpy.ops.mesh.primitive_plane_add(size=4);g=bpy.context.object
    for k,o in parts.items():
        if k[0]=='w':continue
        me=o.data;at=me.color_attributes.new('AO','FLOAT_COLOR','POINT');me.color_attributes.active_color=at
        for i,a in enumerate(me.color_attributes):
            if a.name=='AO':me.color_attributes.render_color_index=i;me.color_attributes.active_color_index=i
        bpy.ops.object.select_all(action='DESELECT');o.select_set(True);bpy.context.view_layer.objects.active=o
        bpy.ops.object.bake(type='AO',target='VERTEX_COLORS')
        n=len(me.vertices);A_=np.empty(n*4);C=np.empty(n*4);me.color_attributes['AO'].data.foreach_get('color',A_);me.color_attributes['Col'].data.foreach_get('color',C)
        A_=A_.reshape(-1,4);C=C.reshape(-1,4);ao=np.clip(A_[:,:1],0,1);C[:,:3]*=.10+.90*ao**.85;me.color_attributes['Col'].data.foreach_set('color',C.ravel());me.color_attributes.remove(me.color_attributes['AO'])
        me.color_attributes.active_color_index=0;me.color_attributes.render_color_index=0
    bpy.data.objects.remove(g)
if __name__=='__main__':
    import json,time
    reset();t0=time.time();p,i=build(0);O=livery.ROOT+'/out/'
    print('build',time.time()-t0);bake_ao(p);print('ao',time.time()-t0)
    json.dump(i,open(A+'kart.json','w'))
    bpy.ops.wm.save_as_mainfile(filepath=O+'kart.blend',compress=True)
    for m in bpy.data.materials:            # textures are applied by the game, so keep them out of the GLB
        for n in [n for n in m.node_tree.nodes if n.type=='TEX_IMAGE']:m.node_tree.nodes.remove(n)
    bpy.ops.export_scene.gltf(filepath=A+'kart.glb',export_format='GLB',export_vertex_color='ACTIVE',export_all_vertex_colors=False,export_active_vertex_color_when_no_material=True,export_materials='EXPORT',export_animations=False,export_apply=True)
    print('done',time.time()-t0,os.path.getsize(A+'kart.glb'))
