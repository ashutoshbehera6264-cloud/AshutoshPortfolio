import bpy, numpy as np, struct, gzip, json, os, math
from mathutils import Vector
from mathutils.bvhtree import BVHTree
from collections import defaultdict
from pathlib import Path
out=str(Path(__file__).resolve().parents[2]/'dist'/'archives')
dg=bpy.context.evaluated_depsgraph_get()
allv=[]; allf=[]; batches=[]; mats=list(bpy.data.materials)
for o in bpy.context.scene.objects:
 if o.type not in ('MESH','FONT','CURVE'):continue
 ob=o.evaluated_get(dg);mesh=ob.to_mesh();mesh.calc_loop_triangles()
 if not mesh.vertices or not mesh.loop_triangles:ob.to_mesh_clear();continue
 co=[o.matrix_world@v.co for v in mesh.vertices]
 base=len(allv);allv.extend(co);allf.extend(tuple(base+i for i in t.vertices) for t in mesh.loop_triangles)
 norm=o.matrix_world.to_3x3().inverted().transposed()
 corners=mesh.corner_normals
 for t in mesh.loop_triangles:
  mat=mesh.materials[t.material_index];mi=next(i for i,m in enumerate(mats) if m.name==mat.name)
  batches.append((mi,tuple((co[i],(norm@corners[l].vector).normalized()) for i,l in zip(t.vertices,t.loops))))
 ob.to_mesh_clear()
print('mesh triangles',len(batches),flush=True)
bvh=BVHTree.FromPolygons(allv,allf,all_triangles=True)
# baked visibility from nearest ceiling luminaire and broad front fill, contact shading
cache={}
def vis(p,n):
 key=tuple(round(a*300) for a in p)+tuple(round(a*16) for a in n)
 if key in cache:return cache[key]
 start=p+n*.018
 x=min([-9,-4.5,0,4.5,9],key=lambda a:abs(a-p.x));y=min([-8,-2,4,10],key=lambda a:abs(a-p.y))
 lights=[Vector((x,y,7.50)),Vector((0,-4,4.8)),Vector((0,7.9,7.55))]
 v=[]
 for l in lights:
  d=l-start;dist=d.length
  hit=bvh.ray_cast(start,d.normalized(),max(.001,dist-.05))[0]
  v.append((1 if hit is None else .045)*max(0,n.dot(d.normalized())))
 ao=0
 for d in [n,(n+Vector((.57,.33,.71))).normalized(),(n+Vector((-.45,-.6,.5))).normalized(),(n+Vector((.7,-.6,.3))).normalized(),(n+Vector((-.6,.7,.3))).normalized()]:
  if d.dot(n)<.1:continue
  ao+=1 if bvh.ray_cast(start,d,.72)[0] is None else 0
 val=round(255*min(1,.045+.31*ao/5+.47*v[0]+.12*v[1]+.055*v[2]))
 cache[key]=val
 return val
groups=defaultdict(list)
for mi,tri in batches:
 for p,n in tri:
  groups[mi].append((*[int(round(v*1024)) for v in p],*[int(round(v*127)) for v in n],vis(p,n)))
print('baked',len(cache),flush=True)
meta=[]; blobs=[];offset=0
dt=np.dtype([('p','<i2',(3,)),('n','i1',(3,)),('light','u1')])
for mi,verts in groups.items():
 mat=mats[mi];b=mat.node_tree.nodes.get('Principled BSDF');base=tuple(b.inputs[0].default_value[:3])
 arr=np.empty(len(verts),dtype=dt)
 vals=np.array(verts);arr['p']=vals[:,:3];arr['n']=vals[:,3:6];arr['light']=vals[:,6]
 # deduplicate exact packed vertices and index
 uni,inv=np.unique(arr,return_inverse=True)
 ib=inv.astype('<u4').tobytes();vb=uni.tobytes()
 rough=b.inputs['Roughness'].default_value;metal=b.inputs['Metallic'].default_value;emit=b.inputs['Emission Strength'].default_value
 kind=1 if 'Walnut' in mat.name else 2 if 'concrete' in mat.name.lower() or 'Tile' in mat.name else 3 if metal>.3 else 0
 meta.append(dict(name=mat.name,color=base,rough=rough,metal=metal,emit=emit,kind=kind,vo=offset,vc=len(uni),io=offset+len(vb),ic=len(inv)))
 blobs.extend([vb,ib]);offset+=len(vb)+len(ib)
raw=b''.join(blobs);packed=gzip.compress(raw,compresslevel=9)
parts=[]
for i in range(0,len(packed),300000):
 name='room-%02d.bin'%(i//300000)
 open(out+'/'+name,'wb').write(packed[i:i+300000]);parts.append(name)
open(out+'/room.json','w').write(json.dumps(dict(parts=parts,meshes=meta,bytes=len(raw),triangles=len(batches))))
print('packed bytes',len(packed),'materials',len(meta),'parts',len(parts),flush=True)
