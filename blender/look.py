import sys,os;sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
import kart,bpy;from kit import *
bpy.ops.wm.open_mainfile(filepath=kart.livery.ROOT+'/out/kart.blend');bpy.ops.preferences.addon_enable(module='cycles');bpy.context.scene.world=None
O=kart.livery.ROOT+'/out/';w=sys.argv[1]
if w=='1':kart.studio(O+'k1.png',(2.0,1.7,1.0),(0,0,.36),42,(900,600),20)
if w=='2':kart.studio(O+'k2.png',(-1.7,2.0,1.1),(-.05,0,.33),42,(900,600),20)
if w=='3':
    bpy.data.objects['helmet'].hide_render=True;kart.studio(O+'k3.png',(-.27,0,.87),(.40,0,.50),17,(900,600),20)
