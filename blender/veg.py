"""Trees, grass turf and grass tufts: real geometry rendered in Cycles to sprites."""
import sys,os;sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from kit import *;from textures import SUN
A=os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))),'assets/');TMP=A+'../out/veg_'
def setup(w,h,ortho,cam,rot,samples,sun=3.2,sky=1.0,skycol=(.75,.82,1)):
    s=bpy.context.scene;s.render.engine='CYCLES';s.cycles.samples=samples;s.cycles.use_denoising=False;s.render.film_transparent=True
    s.render.resolution_x,s.render.resolution_y=w,h;s.render.image_settings.file_format='PNG';s.render.image_settings.color_mode='RGBA';s.view_settings.view_transform='Standard';s.render.threads_mode='FIXED';s.render.threads=2
    c=bpy.data.cameras.new('c');c.type='ORTHO';c.ortho_scale=ortho;co=bpy.data.objects.new('c',c);s.collection.objects.link(co);co.location=cam;co.rotation_euler=rot;s.camera=co;c.clip_end=500
    wd=bpy.data.worlds.new('w');s.world=wd;wd.use_nodes=True;b=wd.node_tree.nodes['Background'];b.inputs[0].default_value=(*skycol,1);b.inputs[1].default_value=sky
    if sun:
        l=bpy.data.lights.new('s','SUN');l.energy=sun;l.angle=.02;l.color=(1,.93,.80);lo=bpy.data.objects.new('s',l);s.collection.objects.link(lo);lo.rotation_euler=Vector((-.45,.62,-.64)).to_track_quat('-Z','Y').to_euler()
def leafmat(name,tr=.35):
    m=bpy.data.materials.new(name);m.use_nodes=True;nt=m.node_tree;nt.nodes.clear();a=nt.nodes.new('ShaderNodeVertexColor');a.layer_name='Col'
    d=nt.nodes.new('ShaderNodeBsdfDiffuse');t=nt.nodes.new('ShaderNodeBsdfTranslucent');x=nt.nodes.new('ShaderNodeMixShader');x.inputs[0].default_value=tr;o=nt.nodes.new('ShaderNodeOutputMaterial')
    nt.links.new(a.outputs[0],d.inputs[0]);nt.links.new(a.outputs[0],t.inputs[0]);nt.links.new(d.outputs[0],x.inputs[1]);nt.links.new(t.outputs[0],x.inputs[2]);nt.links.new(x.outputs[0],o.inputs[0]);return m
def mesh(name,v,f,col,m):
    me=bpy.data.meshes.new(name);n,k=len(f),f.shape[1];me.vertices.add(len(v));me.vertices.foreach_set('co',v.astype(np.float32).ravel());me.loops.add(n*k);me.loops.foreach_set('vertex_index',f.ravel().astype(np.int32))
    me.polygons.add(n);me.polygons.foreach_set('loop_start',np.arange(0,n*k,k,dtype=np.int32));me.update(calc_edges=True)
    c=me.color_attributes.new('Col','FLOAT_COLOR','POINT');q=np.ones((len(v),4));q[:,:3]=col;c.data.foreach_set('color',q.ravel());me.materials.append(m);o=bpy.data.objects.new(name,me);bpy.context.scene.collection.objects.link(o);return o
def tree(i):
    r=np.random.RandomState(20+i);kind=['oak','oak','oak','birch','pine','bush'][i];tips=[];seg=[]
    hgt={'oak':1,'birch':1.1,'pine':1.15,'bush':.5}[kind]
    def grow(p,d,L,rad,dep):
        n=5
        for k in range(n):
            q=p+d*L/n;seg.append((p,q,rad*(1-.35*k/n),rad*(1-.35*(k+1)/n)));p=q;d=d+r.normal(size=3)*.13+np.array([0,0,.05 if kind!='birch' else .0]);d/=np.linalg.norm(d)
            if dep<=1 or(dep==2 and k>1):tips.append((p,dep))
        if dep==0:return
        for _ in range(r.randint(3,5)):
            a=r.normal(size=3);a-=d*np.dot(a,d);a/=np.linalg.norm(a);s=r.uniform(.45,.95);e=d*(1-s*.4)+a*s;e/=np.linalg.norm(e);grow(p-d*L*r.uniform(0,.45)*(dep<4),e,L*r.uniform(.68,.98),rad*.58,dep-1)
    if kind=='pine':
        H=15;seg.append((np.zeros(3),np.array([0,0,H]),.2,.03))
        for z in np.arange(1.6,H,.28):
            for _ in range(5):
                a=r.uniform(0,6.3);L=(H-z)*.235*r.uniform(.7,1.15)+.25;e=np.array([np.cos(a),np.sin(a),-.12])
                for t in np.arange(.25,1.01,.16/max(L,.4)):
                    p=np.array([0,0,z])+e*L*t+np.array([0,0,.25*t*t]);tips.append((p,0))
        dens,ls,sp=26,.085,.17;base=np.array([.045,.085,.035])
    elif kind=='bush':
        for _ in range(9):
            a=r.uniform(0,6.3);grow(np.array([np.cos(a)*.7,np.sin(a)*.5,0]),np.array([np.cos(a)*.5,np.sin(a)*.5,1])/1.12,1.0,.05,1)
        dens,ls,sp=230,.05,.34;base=np.array([.085,.135,.030])
    else:
        L=[2.5,2.9,2.2,4.0][i];grow(np.zeros(3),np.array([0,0,1.]),L,0.21 if kind=='oak' else .13,4 if kind=='oak' else 3)
        dens,ls,sp=(62,.072,.40) if kind=='oak' else (150,.06,.50);base=[np.array([.075,.125,.028]),np.array([.095,.13,.030]),np.array([.060,.110,.030]),np.array([.13,.17,.04])][i]
    P=np.array([t[0] for t in tips]);C=np.repeat(P,dens,0)+r.normal(size=(len(P)*dens,3))*sp*np.array([1,1,.8]);C=C[C[:,2]>.15];n=len(C)
    # clump-level shade variation keeps the crown from reading as one flat mass
    a=r.normal(size=(n,3));a/=np.linalg.norm(a,axis=1)[:,None];b=r.normal(size=(n,3));b-=a*(a*b).sum(1)[:,None];b/=np.linalg.norm(b,axis=1)[:,None];s=ls*r.uniform(.6,1.3,n)[:,None]
    v=np.stack([C-a*s,C+b*s*.55,C+a*s,C-b*s*.55],1).reshape(-1,3);f=np.arange(4*n).reshape(-1,4)
    cl=1+.25*noise3(C.astype(np.float32),1.6,i)+.18*r.normal(size=n);col=np.clip(base*cl[:,None]*np.array([1,1,1])+r.normal(size=(n,1))*np.array([.012,.004,0]),.005,1)
    mesh('leaves',v,f,np.repeat(col,4,0),leafmat('leaf'))
    bark=leafmat('bark',0);vv=[];ff=[]
    for p,q,r0,r1 in seg:
        d=q-p;d/=np.linalg.norm(d);u=np.cross(d,[.3,.9,.1]);u/=np.linalg.norm(u);w=np.cross(d,u);k=len(vv)*1
        for c,R in((p,r0),(q,r1)):
            for t in range(6):vv.append(c+R*(u*np.cos(t*1.047)+w*np.sin(t*1.047)))
        for t in range(6):ff.append((k+t,k+(t+1)%6,k+6+(t+1)%6,k+6+t))
    mesh('bark',np.array(vv),np.array(ff),[.55,.53,.48] if kind=='birch' else [.095,.075,.055],bark)
    lo,hi=np.percentile(C[:,0],[.2,99.8]);mx=(lo+hi)/2;top=C[:,2].max();wd=hi-lo;sc=max(top*1.02,wd*4/3*1.02)
    setup(384,512,sc,(mx,-100,sc/2-sc*.004),(math.pi/2,0,0),40)
    bpy.context.scene.render.filepath=TMP+f't{i}.png';bpy.ops.render.render(write_still=True);print('tree',i,kind,n,'h',round(top,1),'frame',round(sc,2))
def blades(r,C,L,W,lean,dry,name='g'):
    n=len(C);a=r.uniform(0,6.28,n);D=np.c_[np.cos(a),np.sin(a),np.zeros(n)];S=np.c_[-np.sin(a),np.cos(a),np.zeros(n)];l=(L*r.uniform(.5,1.25,n))[:,None];w=(W*r.uniform(.7,1.3,n))[:,None];k=(lean*r.uniform(.2,1.5,n))[:,None];Z=np.array([0,0,1.])
    p=[C-S*w,C+S*w,C+D*l*k*.35+Z*l*.55-S*w*.8,C+D*l*k*.35+Z*l*.55+S*w*.8,C+D*l*k+Z*l*np.sqrt(np.clip(1-.5*k**2,.15,1))]
    v=np.stack(p,1).reshape(-1,3);b=np.arange(n)[:,None]*5;f=np.concatenate([b+[0,1,3],b+[0,3,2],b+[2,3,4]])
    dd=(r.rand(n)<dry);col=np.where(dd[:,None],[.34,.27,.11],[.088,.150,.030])*r.uniform(.65,1.35,(n,1))+r.normal(size=(n,1))*np.array([.018,.004,0]);col=np.repeat(np.clip(col,.01,1),5,0)
    root=np.tile([.45,.45,.8,.8,1.15],n)[:,None];return mesh(name,v,f,col*root,leafmat('blade',.3))
def turf():
    r=np.random.RandomState(3);S=1.6;n=42000;C=np.c_[r.rand(n)*S,r.rand(n)*S,np.zeros(n)]
    nn=noise3(np.c_[np.cos(C[:,:2]/S*6.283),np.sin(C[:,:2]/S*6.283)].astype(np.float32)[:,:3],2.5,3);keep=r.rand(n)<.80+.5*nn;C=C[keep]
    C=np.concatenate([C+[dx*S,dy*S,0] for dx in(-1,0,1) for dy in(-1,0,1)]);ok=(C[:,0]>-.12)&(C[:,0]<S+.12)&(C[:,1]>-.12)&(C[:,1]<S+.12)
    base=(np.arange(9)[None,None]);C=C[ok]
    # wrapped copies must match the originals, so randomness is keyed on the wrapped position
    key=np.floor((C[:,0]%S)*1e5).astype(np.int64)*200003+np.floor((C[:,1]%S)*1e5).astype(np.int64);_,inv=np.unique(np.round(C[:,:2]%S,6),axis=0,return_inverse=True);inv=inv.ravel()
    class RK:
        def __init__(s):s.r=np.random.RandomState(8);s.m=inv.max()+1
        def uniform(s,a,b,n):return s.r.uniform(a,b,(s.m,)+((n[1],) if isinstance(n,tuple) else ()))[inv]
        def rand(s,n):return s.r.rand(s.m)[inv]
        def normal(s,size):return s.r.normal(size=(s.m,1))[inv]
    blades(RK(),C,.075,.0022,1.0,.20);g=mesh('soil',np.array([[-3,-3,0],[5,-3,0],[5,5,0],[-3,5,0]],float),np.array([[0,1,2,3]]),[.075,.055,.032],leafmat('soil',0))
    setup(1024,1024,S,(S/2,S/2,5),(0,0,0),48,0,1.0,(1,1,1));bpy.context.scene.render.filepath=TMP+'turf.png';bpy.ops.render.render(write_still=True)
def tuft():
    r=np.random.RandomState(5);n=230;C=np.c_[r.normal(size=n)*.13,r.normal(size=n)*.05,np.zeros(n)];blades(r,C,.17,.0028,.75,.25)
    setup(512,256,.72,(0,-5,.18),(math.pi/2,0,0),64,0,1.0,(1,1,1));bpy.context.scene.render.filepath=TMP+'tuft.png';bpy.ops.render.render(write_still=True)
if __name__=='__main__':
    reset();k=sys.argv[1]
    if k=='turf':turf()
    elif k=='tuft':tuft()
    else:tree(int(k))
