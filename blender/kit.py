"""Small modelling helpers on top of bpy."""
import bpy, bmesh, math, numpy as np
from mathutils import Vector, Matrix
MATS={}
def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    try: bpy.ops.preferences.addon_enable(module='cycles')
    except Exception: pass
    MATS.clear()
def mat(name,color=(.5,.5,.5),rough=.5,metal=0,coat=0,vcol=False,image=None,spec=.5,alpha=None):
    if name in MATS:return MATS[name]
    m=bpy.data.materials.new(name);m.use_nodes=True;nt=m.node_tree;b=nt.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value=(*color,1);b.inputs['Roughness'].default_value=rough;b.inputs['Metallic'].default_value=metal
    b.inputs['Coat Weight'].default_value=coat;b.inputs['Coat Roughness'].default_value=.05;b.inputs['Specular IOR Level'].default_value=spec
    m.diffuse_color=(*color,1);src=None
    if image:
        t=nt.nodes.new('ShaderNodeTexImage');t.image=bpy.data.images.load(image,check_existing=True);src=t.outputs[0]
    a=nt.nodes.new('ShaderNodeVertexColor');a.layer_name='Col'
    mx=nt.nodes.new('ShaderNodeMix');mx.data_type='RGBA';mx.blend_type='MULTIPLY';mx.inputs[0].default_value=1
    if src: nt.links.new(src,mx.inputs[6])
    else: mx.inputs[6].default_value=(*color,1)
    nt.links.new(a.outputs[0],mx.inputs[7]);nt.links.new(mx.outputs[2],b.inputs['Base Color'])
    MATS[name]=m;return m
def obj(name,v,f,m,uv=None,smooth=True,angle=38,col=None):
    me=bpy.data.meshes.new(name);me.from_pydata([tuple(map(float,p)) for p in v],[],[tuple(map(int,q)) for q in f]);me.update()
    o=bpy.data.objects.new(name,me);bpy.context.scene.collection.objects.link(o);me.materials.append(m)
    if uv is not None:
        l=me.uv_layers.new(name='UVMap');vi=np.empty(len(me.loops),int);me.loops.foreach_get('vertex_index',vi)
        l.data.foreach_set('uv',np.asarray(uv,float)[vi].ravel())
    else: me.uv_layers.new(name='UVMap')
    c=me.color_attributes.new('Col','FLOAT_COLOR','POINT');cc=np.ones((len(me.vertices),4))
    if col is not None: cc[:,:3]=col
    c.data.foreach_set('color',cc.ravel())
    if smooth: sharp(o,angle)
    return o
def sharp(o,angle=38):
    bm=bmesh.new();bm.from_mesh(o.data);bmesh.ops.recalc_face_normals(bm,faces=bm.faces)
    for f in bm.faces:f.smooth=True
    lim=math.radians(angle)
    for e in bm.edges:
        if len(e.link_faces)==2 and e.calc_face_angle(0)>lim:e.smooth=False
    bm.to_mesh(o.data);bm.free()
def frames(P,closed=False):
    P=np.asarray(P,float);T=np.gradient(P,axis=0)
    if closed:T=np.roll(P,-1,0)-np.roll(P,1,0)
    T/=np.linalg.norm(T,axis=1)[:,None]
    n=np.cross(T[0],[0,0,1.]);
    if np.linalg.norm(n)<.1:n=np.cross(T[0],[0,1.,0])
    n/=np.linalg.norm(n);N=[]
    for t in T:
        n=n-t*np.dot(n,t);n/=np.linalg.norm(n);N.append(n)
    N=np.array(N);return T,N,np.cross(T,N)
def curve(P,n=8,closed=False):
    """Catmull-Rom resample."""
    P=np.asarray(P,float);m=len(P);out=[]
    rng=range(m if closed else m-1)
    for i in rng:
        g=lambda j:P[j%m] if closed else (P[j] if 0<=j<m else (2*P[0]-P[1] if j<0 else 2*P[-1]-P[-2]))
        a,b,c,d=g(i-1),g(i),g(i+1),g(i+2)
        for t in np.arange(n)/n:
            out.append(.5*((2*b)+(-a+c)*t+(2*a-5*b+4*c-d)*t*t+(-a+3*b-3*c+d)*t**3))
    if not closed:out.append(P[-1])
    return np.array(out)
def tube(name,P,r,m,seg=10,closed=False,sm=6,caps=True):
    P=curve(P,sm,closed) if sm else np.asarray(P,float)
    r=np.broadcast_to(r,(len(P),)) if np.ndim(r)==0 else np.interp(np.linspace(0,1,len(P)),np.linspace(0,1,len(r)),r)
    T,N,B=frames(P,closed);a=np.arange(seg)/seg*2*np.pi
    v=(P[:,None]+r[:,None,None]*(N[:,None]*np.cos(a)[None,:,None]+B[:,None]*np.sin(a)[None,:,None])).reshape(-1,3)
    n=len(P);f=[]
    for i in range(n if closed else n-1):
        for j in range(seg):
            k=(j+1)%seg;q=(i+1)%n;f.append((i*seg+j,i*seg+k,q*seg+k,q*seg+j))
    if caps and not closed:f+= [tuple(range(seg)),tuple(range((n-1)*seg,n*seg))]
    return obj(name,v,f,m)
def lathe(name,prof,m,seg=32,axis='y',at=(0,0,0),uv=False):
    """prof: [(along axis, radius)]"""
    a=np.arange(seg)/seg*2*np.pi;p=np.asarray(prof,float);v=[];n=len(p)
    for h,r in p:
        for t in a:
            c,s=r*math.cos(t),r*math.sin(t)
            v.append((c,h,s) if axis=='y' else (h,c,s) if axis=='x' else (c,s,h))
    f=[(i*seg+j,i*seg+(j+1)%seg,(i+1)*seg+(j+1)%seg,(i+1)*seg+j) for i in range(n-1) for j in range(seg)]
    return obj(name,np.array(v)+at,f,m)
def box(name,c,s,m,bev=.004,rot=None):
    bm=bmesh.new();bmesh.ops.create_cube(bm,size=1,matrix=Matrix.Diagonal((*s,1)))
    if bev:bmesh.ops.bevel(bm,geom=bm.edges[:],offset=min(bev,min(s)*.45),segments=2,affect='EDGES',profile=.6)
    if rot is not None:bm.transform(rot.to_4x4())
    bm.transform(Matrix.Translation(c));bm.verts.ensure_lookup_table();v=[tuple(x.co) for x in bm.verts];f=[tuple(q.index for q in p.verts) for p in bm.faces];bm.free()
    return obj(name,v,f,m,angle=30)
def loft(name,S,m,uv=None,close=True,caps=True,angle=50):
    """S: list of rings (k,3)"""
    S=np.asarray(S,float);n,k,_=S.shape;f=[]
    for i in range(n-1):
        for j in range(k if close else k-1):
            q=(j+1)%k;f.append((i*k+j,i*k+q,(i+1)*k+q,(i+1)*k+j))
    if caps and close:f+=[tuple(range(k)),tuple(range((n-1)*k,n*k))]
    v=S.reshape(-1,3);return obj(name,v,f,m,uv(v) if uv else None,angle=angle)
def superell(cx,cy,rx,ry,e=3.2,k=28):
    a=np.arange(k)/k*2*np.pi;c,s=np.cos(a),np.sin(a)
    return np.c_[cx+rx*np.sign(c)*np.abs(c)**(2/e),cy+ry*np.sign(s)*np.abs(s)**(2/e)]
def join(name,objs):
    objs=[o for o in objs if o];bpy.ops.object.select_all(action='DESELECT')
    for o in objs:o.select_set(True)
    bpy.context.view_layer.objects.active=objs[0];
    if len(objs)>1:bpy.ops.object.join()
    o=objs[0];o.name=name;o.data.name=name;return o
def origin(o,p):
    o.data.transform(Matrix.Translation([-a for a in p]));o.location=p
def empty(name,p,parent=None):
    e=bpy.data.objects.new(name,None);bpy.context.scene.collection.objects.link(e);e.location=p
    if parent:e.parent=parent
    return e
# ---- signed distance modelling
class Grid:
    def __init__(s,lo,hi,h):
        s.lo=np.array(lo,float);s.h=h;n=np.ceil((np.array(hi)-lo)/h).astype(int)+1
        s.P=np.stack(np.meshgrid(*[s.lo[i]+np.arange(n[i])*h for i in range(3)],indexing='ij'),-1).astype(np.float32)
def capsule(P,a,b,r1,r2=None):
    r2=r1 if r2 is None else r2;a=np.asarray(a,np.float32);b=np.asarray(b,np.float32);d=b-a
    t=np.clip(((P-a)@d)/(d@d),0,1);return np.linalg.norm(P-a-t[...,None]*d,axis=-1)-(r1+(r2-r1)*t)
def ellip(P,c,r):
    q=(P-np.asarray(c,np.float32))/np.asarray(r,np.float32);k=np.linalg.norm(q,axis=-1);return (k-1)*min(r)
def smin(a,b,k):
    h=np.clip(.5+.5*(b-a)/k,0,1);return b+(a-b)*h-k*h*(1-h)
def polygonise(name,G,D,m,ratio=1,col=None,uv=None):
    from skimage.measure import marching_cubes
    v,f,_,_=marching_cubes(D,0,spacing=(G.h,)*3);v=v+G.lo
    o=obj(name,v,f,m,angle=180)
    if ratio<1:
        d=o.modifiers.new('d','DECIMATE');d.ratio=ratio;bpy.context.view_layer.objects.active=o;bpy.ops.object.modifier_apply(modifier='d')
        sharp(o,180)
    if col:
        c=np.empty(len(o.data.vertices)*3);o.data.vertices.foreach_get('co',c);cc=np.ones((len(c)//3,4));cc[:,:3]=col(c.reshape(-1,3))
        o.data.color_attributes['Col'].data.foreach_set('color',cc.ravel())
    if uv:
        c=np.empty(len(o.data.vertices)*3);o.data.vertices.foreach_get('co',c);w=np.clip(uv(c.reshape(-1,3)),.004,.996)
        vi=np.empty(len(o.data.loops),int);o.data.loops.foreach_get('vertex_index',vi);o.data.uv_layers['UVMap'].data.foreach_set('uv',w[vi].ravel())
    return o
def noise3(P,f,seed=0):
    """cheap band-limited noise from rotated sines"""
    r=np.random.RandomState(seed);o=0
    for _ in range(7):
        d=r.normal(size=3);d/=np.linalg.norm(d);d*=f*r.uniform(.6,1.5);o=o+np.sin(P@d.astype(np.float32)+r.uniform(0,6.3))
    return o/7
