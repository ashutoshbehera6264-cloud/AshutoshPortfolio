"""Creates a compact real-time skinning asset from the supplied rigged glTF.
Run: blender -b -P export_minutes.py -- /path/Miss_Minutes.gltf /path/output
"""
import bpy, sys, os, json, struct, gzip, math
from mathutils import Vector
from array import array
source,dest=sys.argv[sys.argv.index('--')+1:]
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=source)
scene=bpy.context.scene;scene.render.fps=24
main=bpy.data.objects['Circle.004_minute_0']
arm=next(o for o in bpy.data.objects if o.type=='ARMATURE')
meshes=[main,bpy.data.objects['Sphere.001_minute_0'],bpy.data.objects['Sphere.003_minute_0']]
# Decimate the rest mesh without changing the skeleton or its animation.
bpy.ops.object.select_all(action='DESELECT');main.select_set(True);bpy.context.view_layer.objects.active=main
mod=main.modifiers.new('Realtime LOD','DECIMATE');mod.ratio=.18
bpy.ops.object.modifier_move_up(modifier=mod.name);bpy.ops.object.modifier_apply(modifier=mod.name)
bones=list(arm.pose.bones); idx={b.name:i for i,b in enumerate(bones)}
image=next(i for i in bpy.data.images if 'minute_skin' in i.name); w,h=image.size; pix=list(image.pixels)
def rgb(uv):
 x=min(w-1,max(0,int(uv.x*w)));y=min(h-1,max(0,int(uv.y*h)));i=4*(y*w+x)
 return [int(max(0,min(1,pix[i+k]))*255+.5) for k in range(3)]
vertices=[];weights=[];joints=[];tris=[];colors=[];ranges=[]
for ob in meshes:
 m=ob.data;m.calc_loop_triangles();offset=len(vertices)//3
 for v in m.vertices:
  vertices.extend(v.co)
  if ob==main:
   gs=sorted([(g.weight,idx[ob.vertex_groups[g.group].name]) for g in v.groups if ob.vertex_groups[g.group].name in idx],reverse=True)[:4]
   if not gs:gs=[(1,0)]
   total=sum(g[0] for g in gs)
   gs=gs+[(0,0)]*(4-len(gs));weights.extend([g[0]/total for g in gs]);joints.extend([g[1] for g in gs])
  else:
   joints.extend([len(bones)+meshes.index(ob)-1,0,0,0]);weights.extend([1,0,0,0])
 uv=m.uv_layers.active.data
 for tri in m.loop_triangles:
  tris.extend([offset+v for v in tri.vertices]);c=rgb(sum((uv[l].uv for l in tri.loops),Vector((0,0)))/3);colors.extend(c)
 ranges.append([ob.name,offset,len(m.vertices)])
frames=[];mins=[1e9]*3;maxs=[-1e9]*3
for f in range(30):
 scene.frame_set(f);bpy.context.view_layer.update()
 a=arm.matrix_world; local=a.inverted()@main.matrix_world
 for b in bones:
  mat=a@b.matrix@b.bone.matrix_local.inverted()@local
  frames.extend([mat[r][c] for r in range(3) for c in range(4)])
 for ob in meshes[1:]:
  mat=ob.matrix_world;frames.extend([mat[r][c] for r in range(3) for c in range(4)])
 # Measure evaluated animation bounds, not just raw rest pose.
 dg=bpy.context.evaluated_depsgraph_get()
 for ob in meshes:
  e=ob.evaluated_get(dg);p=e.to_mesh()
  for v in p.vertices:
   co=e.matrix_world@v.co
   for i in range(3):mins[i]=min(mins[i],co[i]);maxs[i]=max(maxs[i],co[i])
  if f==0 and ob==main:
   matframes=frames[:len(bones)*12];err=0
   for v in p.vertices:
    i=v.index; xyz=vertices[i*3:i*3+3];est=[0,0,0]
    for k in range(4):
     j=joints[i*4+k]*12;wt=weights[i*4+k]
     for r in range(3):est[r]+=wt*(sum(matframes[j+r*4+c]*xyz[c] for c in range(3))+matframes[j+r*4+3])
    err=max(err,(Vector(est)-e.matrix_world@v.co).length)
   print('Maximum skin position error',err)
  e.to_mesh_clear()
os.makedirs(dest,exist_ok=True)
chunks=[]; meta={'vertices':len(vertices)//3,'triangles':len(tris)//3,'bones':len(bones)+2,'frames':30,'fps':24,'bounds':[mins,maxs],'clip':'minute|minuteAction','layout':{}}
for name,typ,data in [('positions','f',vertices),('weights','f',weights),('joints','B',joints),('triangles','H',tris),('colors','B',colors),('poses','f',frames)]:
 off=sum(len(c) for c in chunks);pad=(-off)%4;chunks.append(bytes(pad));off+=pad
 b=array(typ,data).tobytes();meta['layout'][name]=[off,len(data)];chunks.append(b)
with open(os.path.join(dest,'model.json'),'w') as f:json.dump(meta,f,separators=(',',':'))
with gzip.open(os.path.join(dest,'model.bin'),'wb',compresslevel=9) as f:f.write(b''.join(chunks))
print(meta)
