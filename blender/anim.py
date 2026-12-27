"""Race film: animated karts from the game simulation, rendered in Cycles.
usage: anim.py build | anim.py render <first> <last> [step]"""
import sys,os,json,time;sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from kit import *;import kart,world,track,livery,place,veg
from textures import SUN
from track import height
from scipy.spatial import cKDTree
A=livery.ROOT+'/assets/';OUT=livery.ROOT+'/out/';BL=OUT+'race.blend'
SHOTS=[(208,252),(406,446),(576,616),(890,932),(1186,1224)]      # source frames in race.json
def timeline():
    t=1;r=[]
    for a,b in SHOTS:r.append((t,a,b));t+=b-a
    return r,t-1
def key(o,path,f,lin=True):o.keyframe_insert(path,frame=f)
def nodes(m):return m.node_tree.nodes,m.node_tree.links
def cars(R):
    K=[]
    for i in range(6):
        for n in list(MATS):
            if n in('paint','helmet','suit','glove','frame'):MATS.pop(n)
        p,I=kart.build(i);MATS['frame'].node_tree.nodes['Mix'].inputs[6].default_value=[(.45,.02,.025,1),(.02,.022,.027,1),(.022,.022,.025,1),(.01,.09,.08,1),(.55,.57,.6,1),(.05,.01,.25,1)][i]
        for q in p.values():
            for m in q.data.materials:m.use_backface_culling=False
        root=empty(f'kart{i}',(0,0,0));root.rotation_mode='XYZ';col=empty(f'column{i}',I['SW'],root);z=Vector(I['SN']);col.rotation_mode='QUATERNION';q0=z.to_track_quat('Z','Y')
        st=p['steer'];mw=st.matrix_world.copy();col.rotation_quaternion=q0;bpy.context.view_layer.update();st.parent=col;st.matrix_parent_inverse=Matrix.Identity(4);st.matrix_basis=(Matrix.Translation(I['SW'])@q0.to_matrix().to_4x4()).inverted()@mw
        for n,o in p.items():
            o.name=f'{n}{i}'
            if n!='steer':o.parent=root
        for s,n in((1,'armL'),(-1,'armR')):          # two-bone IK arm, hand target rides on the wheel
            sh,el,wr=[Vector((v[0],v[1]*s,v[2])) for v in(I['SHO'],I['ELB'],I['wrist'])];ad=bpy.data.armatures.new(n);ao=bpy.data.objects.new(f'rig{n}{i}',ad);bpy.context.scene.collection.objects.link(ao)
            bpy.context.view_layer.objects.active=ao;bpy.ops.object.mode_set(mode='EDIT');u=ad.edit_bones.new('upper');u.head,u.tail=sh,el;f=ad.edit_bones.new('fore');f.head,f.tail=el,wr;f.parent=u;f.use_connect=True;bpy.ops.object.mode_set(mode='OBJECT');ao.parent=root
            arm=p[n];v=np.empty(len(arm.data.vertices)*3);arm.data.vertices.foreach_get('co',v);v=v.reshape(-1,3);ax=((el-sh).normalized()+(wr-el).normalized()).normalized();k=np.clip(((v-np.array(el))@np.array(ax)+.05)/.1,0,1);k=k*k*(3-2*k)
            gu,gf=arm.vertex_groups.new(name='upper'),arm.vertex_groups.new(name='fore')
            for j,w in enumerate(k):gu.add([j],1-float(w),'REPLACE');gf.add([j],float(w),'REPLACE')
            md=arm.modifiers.new('rig','ARMATURE');md.object=ao;t=empty(f'hand{n}{i}',(0,0,0));t.parent=col;t.matrix_basis=(Matrix.Translation(I['SW'])@q0.to_matrix().to_4x4()).inverted()@Matrix.Translation(wr)
            c=ao.pose.bones['fore'].constraints.new('IK');c.target=t;c.chain_count=2;c.use_stretch=False
        K.append((root,col,q0,p))
    from mathutils import Quaternion
    tl,_=timeline()
    for t,a,b in tl:
        for f in range(a-1,b+1):
            fr=t+f-a
            if f in(a-1,):fr=None
            if fr is None:continue
            for (root,col,q0,p),s in zip(K,R[f]['k']):
                yaw=s[3]
                if f>a:
                    yaw=root.rotation_euler.z+(yaw-root.rotation_euler.z+math.pi)%(2*math.pi)-math.pi
                root.location=s[:3];root.rotation_euler=(s[4],s[5],yaw);root.keyframe_insert('location',frame=fr);root.keyframe_insert('rotation_euler',frame=fr)
                col.rotation_quaternion=q0@Quaternion((0,0,1),s[6]*2.05);col.keyframe_insert('rotation_quaternion',frame=fr)
                for j,n in enumerate(('wFL','wFR','wRL','wRR')):p[n].rotation_euler=(0,s[7+j],s[6]*1.15 if j<2 else 0);p[n].keyframe_insert('rotation_euler',frame=fr)
                p['helmet'].rotation_euler=(0,0,s[6]*1.1);p['helmet'].keyframe_insert('rotation_euler',frame=fr)
    return K
def cuts():
    """constant interpolation on the last frame of each shot, linear elsewhere, so nothing smears across a cut"""
    tl,_=timeline();last={t+b-a-1 for t,a,b in tl}
    for ac in bpy.data.actions:
        try:fc=list(ac.fcurves)
        except AttributeError:fc=[c for l in ac.layers for s in l.strips for cb in s.channelbags for c in cb.fcurves]
        for c in fc:
            for k in c.keyframe_points:k.interpolation='CONSTANT' if round(k.co.x) in last else 'LINEAR'
def cameras(R,T):
    s=bpy.context.scene;tl,_=timeline();c,N,t_=T['c'],T['N'],T['t'];cams=[]
    P=lambda i,o,h:Vector((*(c[i%len(c)]+N[i%len(c)]*o),float(height(*(c[i%len(c)]+N[i%len(c)]*o)))+h))
    def aim(o,look):o.rotation_euler=(Vector(look)-o.location).to_track_quat('-Z','Y').to_euler('XYZ',o.rotation_euler) if o.get('i') else (Vector(look)-o.location).to_track_quat('-Z','Y').to_euler();o['i']=1
    for n,(t,a,b) in enumerate(tl):
        d=bpy.data.cameras.new(f'cam{n}');o=bpy.data.objects.new(f'cam{n}',d);s.collection.objects.link(o);cams.append(o);m=s.timeline_markers.new(f'shot{n}',frame=t);m.camera=o;d.clip_start=.03;d.clip_end=3000;d.dof.use_dof=True;sm=None
        for f in range(a,b):
            u=(f-a)/(b-a-1);k=R[f]['k'];q=[Vector(x[:3]) for x in k];order=sorted(range(6),key=lambda i:-((k[i][11]-(300 if n==4 else 0))%842));ld=q[order[0]];mid=sum(q,Vector())/6
            if n==0:o.location=P(99,-.5+.4*u,.40+.10*u);look=P(86,.1,.95);d.lens=28;fd=(ld-o.location).length;d.dof.aperture_fstop=5.6
            if n==1:o.location=P(224,5.7,.42)+Vector((0,0,.05*u));tg=q[order[1]]*.5+q[order[2]]*.5+Vector((0,0,.40));sm=tg if sm is None else sm.lerp(tg,.45);look=sm;d.lens=44-8*u;fd=(q[order[1]]-o.location).length;d.dof.aperture_fstop=4
            if n==2:
                i=order[1];x=k[i];R_=Matrix.Rotation(x[3],3,'Z');o.location=q[i]+R_@Vector((.98,.62,.60));look=q[i]+R_@Vector((-2.2,-.45,.42));d.lens=21;fd=1.4;d.dof.aperture_fstop=8
            if n==3:
                x=k[order[2]];R_=Matrix.Rotation(x[3],3,'Z');tg=R_@Vector((-4.6+3.4*u,-2.5-.5*u,1.35-.55*u));sm=tg if sm is None else sm.lerp(tg,.25);o.location=q[order[2]]+sm;look=q[order[2]]*.86+q[order[1]]*.14+Vector((0,0,.42));d.lens=25;fd=(q[order[2]]-o.location).length;d.dof.aperture_fstop=8
            if n==4:tg=q[order[0]]*(.75-.75*u)+q[order[1]]*(.25+.55*u)+q[order[2]]*.2*u+Vector((0,0,.38));sm=tg if sm is None else sm.lerp(tg,.5);o.location=P(27,-3.9,.50);look=sm;d.lens=66-26*u;fd=(sm-o.location).length;d.dof.aperture_fstop=3.5
            aim(o,look);d.dof.focus_distance=max(.5,fd);fr=t+f-a
            for w in('location','rotation_euler'):o.keyframe_insert(w,frame=fr)
            d.keyframe_insert('lens',frame=fr);d.dof.keyframe_insert('focus_distance',frame=fr)
    s.camera=cams[0];return cams
def ground_materials():
    m=MATS['road'];n,l=nodes(m);b=n['Principled BSDF'];img=lambda f,cs='Non-Color':(lambda t:(setattr(t,'image',bpy.data.images.load(A+f,check_existing=True)),setattr(t.image.colorspace_settings,'name',cs),t)[2])(n.new('ShaderNodeTexImage'))
    for m in(MATS['road'],MATS['apron']):
        n,l=nodes(m);b=n['Principled BSDF'];g=n.new('ShaderNodeNewGeometry');mac=img('road.jpg');uv=n.new('ShaderNodeUVMap');uv.uv_map='UVMap';l.new(uv.outputs[0],mac.inputs[0]);out=n['Mix'].outputs[2]
        def mul(x,y,k):
            q=n.new('ShaderNodeMath');q.operation='MULTIPLY_ADD';l.new(y,q.inputs[0]);q.inputs[1].default_value=k;q.inputs[2].default_value=1-k/2;w=n.new('ShaderNodeVectorMath');w.operation='SCALE';l.new(x,w.inputs[0]);l.new(q.outputs[0],w.inputs[3]);return w.outputs[0]
        out=mul(out,mac.outputs[0],1.3)
        for sc,k in((1/.85,.95),(1/3.1,.35)):
            mp=n.new('ShaderNodeVectorMath');mp.operation='SCALE';mp.inputs[3].default_value=sc;l.new(g.outputs['Position'],mp.inputs[0]);t=img('asphalt.jpg');l.new(mp.outputs[0],t.inputs[0]);out=mul(out,t.outputs[0],k)
            if k>.9:bp=n.new('ShaderNodeBump');bp.inputs['Strength'].default_value=.35;bp.inputs['Distance'].default_value=.004;l.new(t.outputs[0],bp.inputs['Height']);l.new(bp.outputs[0],b.inputs['Normal'])
        l.new(out,b.inputs['Base Color'])
def terrain(T):
    tr=cKDTree(T['c']);g=np.r_[-1600,-900,-500,-320,np.arange(-220,231,1.5),320,500,900,1600];gy=np.r_[-1500,-800,-400,-220,np.arange(-120,216,1.5),320,500,900,1600];X,Y=np.meshgrid(g,gy);p=np.c_[X.ravel(),Y.ravel()];D,ix=tr.query(p)
    l=np.sum((p-T['c'][ix])*T['N'][ix],1);K=place.masks(T);kb=np.where(l>0,K[0][ix],K[1][ix]);e=D-4.6-1.0*np.clip((kb-.1)/.4,0,1);nz=noise3(np.c_[p,p[:,:1]*0].astype(np.float32),.55,4);n2=noise3(np.c_[p,p[:,:1]*0].astype(np.float32),2.1,5)
    worn=1-np.clip((e+1.0*nz+.8*n2+.1)/(.65+1.5*kb),0,1);wall=.6*np.exp(-((D-13.45)/.6)**2)
    r=np.hypot((p[:,0]-5)*.85,p[:,1]-45);k=np.maximum(0,r-190);z=height(p[:,0],p[:,1])+(1-np.exp(-k/260))*(10+9*np.sin(p[:,0]*.0061+1.3)*np.cos(p[:,1]*.0052))-np.where(D<6,.010,0);w=len(g)
    q=np.arange(len(p)).reshape(len(gy),w);f=np.stack([q[:-1,:-1],q[:-1,1:],q[1:,1:],q[1:,:-1]],-1).reshape(-1,4);far=np.clip((r-190)/200,0,1);col=np.c_[worn,wall,far]
    m=bpy.data.materials.new('turf');m.use_nodes=True;o=veg.mesh('ground',np.c_[p,z],f,col,m);o.data.polygons.foreach_set('use_smooth',np.ones(len(f),bool));n,l=nodes(m);b=n['Principled BSDF'];b.inputs['Roughness'].default_value=.95;b.inputs['Specular IOR Level'].default_value=.15
    geo=n.new('ShaderNodeNewGeometry');sp=n.new('ShaderNodeSeparateColor');vc=n.new('ShaderNodeVertexColor');vc.layer_name='Col';l.new(vc.outputs[0],sp.inputs[0])
    def tex(sc,rot):mp=n.new('ShaderNodeMapping');mp.inputs['Scale'].default_value=(sc,)*3;mp.inputs['Rotation'].default_value=(0,0,rot);l.new(geo.outputs['Position'],mp.inputs[0]);t=n.new('ShaderNodeTexImage');t.image=bpy.data.images.load(A+'turf.jpg',check_existing=True);l.new(mp.outputs[0],t.inputs[0]);return t.outputs[0]
    def mix(a,bb,f,mode='MIX'):
        x=n.new('ShaderNodeMix');x.data_type='RGBA';x.blend_type=mode
        for s_,v in((0,f),(6,a),(7,bb)):
            if hasattr(v,'node'):l.new(v,x.inputs[s_])
            else:x.inputs[s_].default_value=v
        return x.outputs[2]
    t=mix(tex(1/1.7,0),tex(1/6.1,.64),.4);t=mix(t,(1.5,1.4,1.3,1),1,'MULTIPLY');ns=n.new('ShaderNodeTexNoise');ns.inputs['Scale'].default_value=.07;ns.inputs['Detail'].default_value=5;l.new(geo.outputs['Position'],ns.inputs['Vector']);rp=n.new('ShaderNodeValToRGB');rp.color_ramp.elements[0].position=.42;rp.color_ramp.elements[1].position=.62;l.new(ns.outputs[0],rp.inputs[0])
    t=mix(t,mix(t,(1.55,1.22,.75,1),1,'MULTIPLY'),rp.outputs[0]);dn=n.new('ShaderNodeTexNoise');dn.inputs['Scale'].default_value=9;dn.inputs['Detail'].default_value=6;l.new(geo.outputs['Position'],dn.inputs['Vector']);dt=mix((.15,.11,.07,1),(.32,.25,.165,1),dn.outputs[0])
    wn=n.new('ShaderNodeMath');wn.operation='MULTIPLY';wn.inputs[1].default_value=.9;l.new(sp.outputs[0],wn.inputs[0]);t=mix(t,dt,wn.outputs[0]);t=mix(t,(.05,.05,.04,1),sp.outputs[1]);t=mix(t,(.06,.095,.04,1),sp.outputs[2]);l.new(t,b.inputs['Base Color'])
    return tr,K
def vegetation(R,T,J,cams,tr,K):
    s=bpy.context.scene;tl,_=timeline();im=bpy.data.images.load(A+'trees.webp',check_existing=True);m=bpy.data.materials.new('trees');m.use_nodes=True;n,l=nodes(m);n.clear();t=n.new('ShaderNodeTexImage');t.image=im;uv=n.new('ShaderNodeUVMap');uv.uv_map='UVMap';l.new(uv.outputs[0],t.inputs[0])
    em=n.new('ShaderNodeEmission');em.inputs[1].default_value=1.2;vc=n.new('ShaderNodeVertexColor');vc.layer_name='Col';mx=n.new('ShaderNodeMix');mx.data_type='RGBA';mx.blend_type='MULTIPLY';mx.inputs[0].default_value=1;l.new(t.outputs[0],mx.inputs[6]);l.new(vc.outputs[0],mx.inputs[7]);l.new(mx.outputs[2],em.inputs[0])
    tp=n.new('ShaderNodeBsdfTransparent');q=n.new('ShaderNodeMixShader');l.new(t.outputs[1],q.inputs[0]);l.new(tp.outputs[0],q.inputs[1]);l.new(em.outputs[0],q.inputs[2]);o=n.new('ShaderNodeOutputMaterial');l.new(q.outputs[0],o.inputs[0])
    r=np.random.RandomState(9);TR=[list(x) for x in J['place']['trees']]
    for _ in range(1500):
        a=r.uniform(0,6.283);d=150+r.rand()**1.6*260;TR.append([5+math.cos(a)*d*1.14,45+math.sin(a)*d,int(r.choice([0,1,2,2,4,4,0,3])),r.uniform(.95,1.75)])
    FR=[9.52,9.83,8.35,13.84,15.47,5.81];tone=r.uniform(.8,1.18,(len(TR),1))*np.c_[r.uniform(.9,1.12,len(TR)),np.ones(len(TR)),r.uniform(.85,1.05,len(TR))];flip=r.choice([-1,1],len(TR))
    bl=[]
    for i,(t0,a,b) in enumerate(tl):
        s.frame_set(t0+(b-a)//2);C=np.array(cams[i].matrix_world.translation);v=[];uvs=[];cc=[]
        for j,(x,y,k,sc) in enumerate(TR):
            h=FR[k]*sc;w=h*.75/2;d=np.array([x-C[0],y-C[1]]);d/=np.linalg.norm(d)+1e-6;e=np.array([d[1],-d[0]]);z=float(height(x,y))+(1-math.exp(-max(0,math.hypot((x-5)*.85,y-45)-190)/260))*8-h*.012
            v+=[(*(np.array([x,y])-e*w),z),(*(np.array([x,y])+e*w),z),(*(np.array([x,y])+e*w),z+h),(*(np.array([x,y])-e*w),z+h)];u0,v0=(k%3)/3,(1-k//3)/2;ul,ur=(u0+.002,u0+.331) if flip[j]>0 else(u0+.331,u0+.002);uvs+=[(ul,v0+.004),(ur,v0+.004),(ur,v0+.497),(ul,v0+.497)];cc+=[tone[j]]*4
        o=veg.mesh(f'trees{i}',np.array(v),np.arange(len(v)).reshape(-1,4),np.array(cc),m);u=o.data.uv_layers.new(name='UVMap');u.data.foreach_set('uv',np.array(uvs).ravel());bl.append((o,i))
        # real grass blades close to the lens
        if i in(2,3):continue
        nb=260000 if i!=4 else 160000;rad=3.0+r.exponential(5.5,nb);ang=r.uniform(0,6.283,nb);x=C[0]+rad*np.cos(ang);y=C[1]+rad*np.sin(ang)
        if i in(1,4):rad=.25+r.exponential(4.5,nb);x=C[0]+rad*np.cos(ang);y=C[1]+rad*np.sin(ang)
        D,ix=tr.query(np.c_[x,y]);l_=(np.c_[x,y]-T['c'][ix]);sd=np.sum(l_*T['N'][ix],1);kb=np.where(sd>0,K[0][ix],K[1][ix]);nz=noise3(np.c_[x,y,x*0].astype(np.float32),2.2,3);ok=(D-4.75-1.1*np.clip(kb*2,0,1)+.7*nz>.35)&(D<16)&(rad<26);x,y=x[ok],y[ok]
        g=veg.blades(r,np.c_[x,y,height(x,y)-.004],.075,.0022,.9,.28,f'blades{i}');bl.append((g,i))
    for o,i in bl:
        for j,(t0,a,b) in enumerate(tl):o.hide_render=o.hide_viewport=(i!=j);o.keyframe_insert('hide_render',frame=t0);o.keyframe_insert('hide_viewport',frame=t0)
def build():
    reset();R=json.load(open(OUT+'race.json'));O,T,J=world.build();O['stackL'].hide_render=True
    s=bpy.context.scene;ground_materials();tr,K=terrain(T);P=J['place']
    m=MATS['fence'];n,l=nodes(m);t=n.new('ShaderNodeTexImage');t.image=bpy.data.images.load(A+'fence.png');l.new(t.outputs[1],n['Principled BSDF'].inputs['Alpha']);MATS['line'].node_tree.nodes['Principled BSDF'].inputs['Roughness'].default_value=.6
    # tinted copies of the tyre stack
    base=O['stack'];vs=[base.data]
    for nm,c in(('red',(.42,.028,.022,1)),('white',(.50,.49,.46,1))):
        d=base.data.copy();mm=MATS['wrubber'].copy();mm.name='rubber_'+nm;mm.node_tree.nodes['Mix'].inputs[6].default_value=c;d.materials[0]=mm;vs.append(d)
    def inst(d,x,y,z,r,sc=1):o=bpy.data.objects.new('i',d);s.collection.objects.link(o);o.location=(x,y,z);o.rotation_euler=(0,0,r);o.scale=(sc,)*3
    for x,y,a,c in P['stacks']:inst(vs[c],x,y,float(height(x,y))-.01,a)
    for x,y in P['cones']:inst(O['cone'].data,x,y,float(height(x,y)),x)
    sh=[]
    for c in((.45,.02,.025),(.02,.08,.27),(.8,.78,.72),(.025,.025,.03),(.65,.36,.01),(.05,.19,.09),(.2,.24,.3),(.56,.12,.04)):
        mm=MATS['shirt'].copy();mm.node_tree.nodes['Mix'].inputs[6].default_value=(*c,1);w=[]
        for q in('personSit','personStand'):
            d=O[q].data.copy()
            for i_,z in enumerate(d.materials):
                if z.name.startswith('shirt'):d.materials[i_]=mm
            w.append(d)
        sh.append(w)
    for x,y,z,a,c,sit in P['people']:inst(sh[c][0 if sit else 1],x,y,z,a)
    for q in('stack','stackL','cone','personSit','personStand'):O[q].location=(0,0,-60)
    lm=MATS['lamp'].node_tree.nodes['Principled BSDF'];lm.inputs['Emission Color'].default_value=(1,.03,.01,1)
    for f,v in((1,0),(2,0)):lm.inputs['Emission Strength'].default_value=v;lm.inputs['Emission Strength'].keyframe_insert('default_value',frame=f)
    cars(R);cams=cameras(R,T);vegetation(R,T,J,cams,tr,K);cuts()
    w=bpy.data.worlds.new('sky');s.world=w;w.use_nodes=True;n,l=w.node_tree.nodes,w.node_tree.links;e=n.new('ShaderNodeTexEnvironment');e.image=bpy.data.images.load(A+'sky.jpg');mp=n.new('ShaderNodeMapping');mp.inputs['Rotation'].default_value=(0,0,math.pi);tc=n.new('ShaderNodeTexCoord');l.new(tc.outputs['Generated'],mp.inputs[0]);l.new(mp.outputs[0],e.inputs[0]);l.new(e.outputs[0],n['Background'].inputs[0]);n['Background'].inputs[1].default_value=1.1
    d=bpy.data.lights.new('sun','SUN');d.energy=6.4;d.angle=.012;d.color=(1,.925,.80);o=bpy.data.objects.new('sun',d);s.collection.objects.link(o);o.rotation_euler=Vector(tuple(-SUN)).to_track_quat('-Z','Y').to_euler()
    _,N=timeline();s.frame_start,s.frame_end=1,N;s.render.fps=24;s.render.engine='CYCLES';c=s.cycles;c.samples=14;c.use_adaptive_sampling=True;c.adaptive_threshold=.06;c.use_denoising=True;c.denoiser='OPENIMAGEDENOISE';c.max_bounces=4;c.diffuse_bounces=2;c.glossy_bounces=2;c.transparent_max_bounces=24;c.sample_clamp_indirect=4;c.sample_clamp_direct=12
    s.render.resolution_x,s.render.resolution_y=1024,576;s.render.use_motion_blur=True;s.render.motion_blur_shutter=.5;s.view_settings.view_transform='AgX';s.view_settings.look='AgX - Medium High Contrast';s.view_settings.exposure=-.12;s.render.use_persistent_data=True
    bpy.ops.file.make_paths_relative() if False else None;bpy.ops.wm.save_as_mainfile(filepath=BL,compress=True);print('saved',os.path.getsize(BL)/1e6,'frames',N)
if __name__=='__main__':
    if sys.argv[1]=='build':build()
    else:
        bpy.ops.wm.open_mainfile(filepath=BL);bpy.ops.preferences.addon_enable(module='cycles');s=bpy.context.scene;a,b=int(sys.argv[2]),int(sys.argv[3]);st=int(sys.argv[4]) if len(sys.argv)>4 else 1;os.makedirs(OUT+'film',exist_ok=True);pre='t' if st>1 else 'f'
        s.render.image_settings.file_format='JPEG';s.render.image_settings.quality=95
        for f in range(a,b+1,st):
            p=OUT+f'film/{pre}{f:04d}.jpg'
            if st==1 and os.path.exists(p):continue
            t=time.time();s.frame_set(f);m=[q for q in s.timeline_markers if q.frame<=f];s.camera=max(m,key=lambda q:q.frame).camera;s.render.filepath=p;bpy.ops.render.render(write_still=True);print('frame',f,round(time.time()-t,1),flush=True)
