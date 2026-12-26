from pathlib import Path
import bpy,math,os,random,sys
from math import pi,cos,sin,sqrt,atan2
from mathutils import Vector,Matrix
random.seed(86)
bpy.ops.wm.read_factory_settings(use_empty=True)
S=bpy.context.scene
S.name='Ashutosh / Temporal Archives'
S.render.engine='CYCLES'; S.cycles.use_denoising=False; S.cycles.max_bounces=5; S.cycles.sample_clamp_indirect=4
S.render.resolution_percentage=100
S.view_settings.view_transform='AgX';S.view_settings.look='AgX - Medium High Contrast'
S.world=bpy.data.worlds.new('Marine haze');S.world.use_nodes=True
bg=S.world.node_tree.nodes['Background'];bg.inputs[0].default_value=(.62,.79,1,1);bg.inputs[1].default_value=2.2

def group(n):
 global C
 C=bpy.data.collections.new(n);S.collection.children.link(C)
def mat(n,col,m=.0,r=.42,glow=0,grit=0):
 a=bpy.data.materials.new(n);a.use_nodes=True
 N=a.node_tree.nodes;link=a.node_tree.links.new;b=N.get('Principled BSDF')
 c=tuple((int(col[i:i+2],16)/255)**2.2 for i in (0,2,4))+(1,)
 b.inputs[0].default_value=c;b.inputs['Metallic'].default_value=m;b.inputs['Roughness'].default_value=r;a.diffuse_color=c
 if glow:b.inputs['Emission Color'].default_value=c;b.inputs['Emission Strength'].default_value=glow
 if grit:
  tex=N.new('ShaderNodeTexNoise');tex.inputs['Scale'].default_value=grit;tex.inputs['Detail'].default_value=5
  coord=N.new('ShaderNodeTexCoord');link(coord.outputs['Object'],tex.inputs['Vector'])
  bump=N.new('ShaderNodeBump');bump.inputs['Strength'].default_value=.33;bump.inputs['Distance'].default_value=.003 if grit>3 else .036
  link(tex.outputs['Fac'],bump.inputs['Height']);link(bump.outputs[0],b.inputs['Normal'])
  ramp=N.new('ShaderNodeValToRGB');link(tex.outputs['Fac'],ramp.inputs[0])
  for el,f in zip(ramp.color_ramp.elements,[.63,1.24]):el.color=tuple(x*f for x in c[:3])+(1,)
  link(ramp.outputs[0],b.inputs['Base Color'])
 return a
rub=mat("Rubber","1b1410");white=mat("White","fff0d0")
def link(n,data,p):
 o=bpy.data.objects.new(n,data);C.objects.link(o);o.location=p;return o
def mesh(n,p,v,f,a,bev=0):
 d=bpy.data.meshes.new(n);d.from_pydata(v,[],f);d.materials.append(a);d.update()
 o=link(n,d,p)
 if bev:
  b=o.modifiers.new('Edge radius','BEVEL');b.width=bev;b.segments=2;b.harden_normals=True
  o.modifiers.new('Planar shading','WEIGHTED_NORMAL')
 return o
def B(p,s,a,b=.0,n=None,rz=0):
 x,y,z=[i*.5 for i in s];v=[(u*x,w*y,h*z) for h in [-1,1] for u,w in [(-1,-1),(1,-1),(1,1),(-1,1)]]
 f=[(3,2,1,0),(4,5,6,7)]+[(i,(i+1)%4,4+(i+1)%4,4+i)for i in range(4)]
 o=mesh(n or a.name,p,v,f,a,b);o.rotation_euler.z=rz;return o
def beam(p,q,w,d,a,b=0,n=None):
 t=Vector(q)-Vector(p);o=B((Vector(p)+Vector(q))/2,(w,d,t.length),a,b,n);o.rotation_euler=t.to_track_quat('Z','Y').to_euler();return o
def cy(p,r,h,a,axis='z',k=32,b=0,r2=None,n=None):
 v=[(rr*cos(2*pi*i/k),rr*sin(2*pi*i/k),z) for rr,z in [(r,-h/2),(r if r2 is None else r2,h/2)] for i in range(k)]
 f=[tuple(reversed(range(k))),tuple(range(k,k*2))]+[(i,(i+1)%k,k+(i+1)%k,k+i)for i in range(k)]
 o=mesh(n or a.name,p,v,f,a,b)
 for t in list(o.data.polygons)[2:]:t.use_smooth=True
 if axis=='x':o.rotation_euler.y=pi/2
 if axis=='y':o.rotation_euler.x=pi/2
 return o
def pipe(p,q,r,a,k=14):
 t=Vector(q)-Vector(p);o=cy((Vector(q)+Vector(p))/2,r,t.length,a,k=k);o.rotation_euler=t.to_track_quat('Z','Y').to_euler();return o
def arc(r,R,z,h,a,start=0,end=2*pi,k=100,x=0,y=0):
 v=[];f=[]
 for i in range(k+1):
  t=start+(end-start)*i/k
  v.extend((rad*cos(t),rad*sin(t),Z) for rad,Z in [(r,-h/2),(R,-h/2),(R,h/2),(r,h/2)])
  if i:
   for j in range(4):f.append(tuple(4*(i-1)+n for n in [j,4+j,4+(j+1)%4,(j+1)%4]))
 f.extend([(0,1,2,3),tuple(range(k*4+3,k*4-1,-1))])
 return mesh(a.name+' • sector',(x,y,z),v,f,a)
def cable(pts,a=rub,r=.019):
 d=bpy.data.curves.new('Loom','CURVE');d.dimensions='3D';d.bevel_depth=r;d.bevel_resolution=2;d.resolution_u=9
 s=d.splines.new('BEZIER');s.bezier_points.add(len(pts)-1)
 for b,p in zip(s.bezier_points,pts):
  b.co=p;b.handle_left_type=b.handle_right_type='AUTO'
 d.materials.append(a);return link('Harness',d,(0,0,0))
font=bpy.data.fonts.load(str(Path(__file__).resolve().parents[2]/'dist'/'assets'/'display.ttf'))
mono=font
def label(p,t,h,a=white,f=font,sp=1.1):
 d=bpy.data.curves.new('Type','FONT');d.body=t;d.size=h;d.space_character=sp;d.font=f;d.extrude=.003;d.align_x='CENTER';d.align_y='CENTER';d.materials.append(a)
 o=link(t,d,p);o.rotation_euler.x=pi/2;return o
def lamp(p,q,col,power,size,sizey=None):
 d=bpy.data.lights.new('Softbox','AREA');d.energy=power;d.color=col;d.shape='RECTANGLE';d.size=size;d.size_y=sizey or size
 o=link('Softbox',d,p);o.rotation_euler=(Vector(q)-Vector(p)).to_track_quat('-Z','Y').to_euler();return o
def camera(n,p,q,lens):
 d=bpy.data.cameras.new(n);d.lens=lens;d.clip_end=550
 o=link(n,d,p);o.rotation_euler=(Vector(q)-Vector(p)).to_track_quat('-Z','Y').to_euler();return o
out=str(Path(__file__).resolve().parents[2]/'dist'/'archives')
S.render.engine='CYCLES'; S.cycles.samples=24; S.cycles.use_denoising=False
S.cycles.max_bounces=6; S.cycles.sample_clamp_indirect=3
bg.inputs[0].default_value=(.34,.24,.15,1);bg.inputs[1].default_value=.22
S.view_settings.look='AgX - Medium High Contrast'
con=mat('Board formed concrete','888078',0,.85,0,6)
con2=mat('Concrete relief','665b4f',0,.77,0,9)
wood=mat('Walnut','503327',0,.43,0,8)
dark=mat('Walnut shadow','211812',0,.50,0,8)
bronze=mat('Aged brass','9B7946',.65,.34,0,32)
brass=mat('Brass trim','C49B5C',.72,.28)
cream=mat('Aged cream','D8C7A5',0,.55,0,16)
orange=mat('Enamel','A94B23',.25,.33,0,24)
olive=mat('Olive enamel','626448',.35,.48,0,18)
black=mat('Bakelite','211b17',.08,.23)
glass=mat('CRT glass','20170C',.12,.22)
amber=mat('Amber phosphor','FFAD38',0,.26,3)
lampmat=mat('Opal glass','FFE0A2',0,.3,4)
paper=mat('Manila','CBB28B',0,.8,0,30)
leather=mat('Olive leather','5B5338',0,.53,0,22)
steel=mat('Industrial metal','59534A',.7,.38)
tiles=[mat('Tile '+str(i),c,.15,.29,0,24) for i,c in enumerate(['554032','604735','634B3B','4D392E','57443A'])]
group('Architecture')
B((0,1,-.16),(25,30,.28),dark)
for i in range(-12,13):
 for j in range(-12,14): B((i,j,-.039),(.984,.984,.078),random.choice(tiles),.012)
B((0,1,8.7),(25,29,.6),con)
B((0,13,4.25),(25,.65,8.5),con,.035)
B((0,-14,4.25),(25,.5,8.5),con,.035)
for side in [-1,1]:
 B((side*12.2,0,4.2),(.55,28,8.4),con,.03)
 B((side*10.7,2,5.16),(2.7,23,.36),con,.05)
 for y in [-10,-4,2,8,12]:
  B((side*8.55,y,4.25),(1.03,1.28,8.5),con,.035)
  B((side*8.55,y,.27),(1.16,1.39,.55),con2,.03)
  B((side*8.55,y,8.02),(1.35,1.5,.72),con2,.025)
  for m in range(1,8): B((side*8.55,y, m*1.04),(1.045,1.29,.012),con2)
 for y in range(-10,13,2):
  B((side*9.42,y,5.78),(.06,.06,1.15),bronze,.012)
 for z in [5.45,5.8,6.12]: B((side*9.42,1,z),(.07,24,.055),bronze,.01)
 for y in [-7,0,7]:
  B((side*11.86,y,1.65),(.12,5.8,3.3),wood,.02)
  for k in range(15): B((side*11.73,y-2.8+k*.4,1.65),(.12,.055,3.3),dark,.006)
 for y in [-4,6]:
  B((side*11.6,y,2.05),(.18,2.0,3.8),black,.05)
  B((side*11.43,y,2.05),(.14,1.82,3.6),orange,.04)
  B((side*11.29,y,1.25),(.11,.10,.38),brass,.02)
for y in [-9,-3,3,9,13]:
 B((0,y,8.15),(24,.75,.72),con2,.04)
for x in [-9,-4.5,0,4.5,9]:
 B((x,0,8.14),(.55,28,.60),con2,.03)
 for y in [-8,-2,4,10]:
  cy((x,y,7.78),1.01,.18,bronze,k=64,b=.04)
  cy((x,y,7.68),.89,.075,lampmat,k=64,b=.018)
  lamp((x,y,7.54),(x,y,0),(1,.66,.35),520,1.65)
# feature wall with archive panels
group('Central timeline wall')
B((0,11.25,4.3),(11,.8,8.5),dark,.035)
for x in [i*.17 for i in range(-32,33)]:
 B((x,10.75,4.2),(.126,.16,8.1),wood,.012)
B((0,10.57,3.35),(9.3,.28,1.85),bronze,.14)
B((0,10.36,3.35),(9.03,.21,1.61),black,.12)
B((0,10.21,3.35),(8.79,.08,1.4),glass,.12)
for j in range(4):
 pts=[(-4,10.15,3.25),(-1.8,10.15,3.25),(0,10.15,3.0+j*.21),(2,10.15,2.92+j*.27),(4,10.15,2.88+j*.29)]
 cable(pts,amber,.017)
 for x in range(-3,5,2): cy((x,10.12,3.25),.018,.014,amber,'y',12)
# original seal, circular hourglass and wings
cy((0,10.36,6.45),1.2,.19,bronze,'y',64,.04)
cy((0,10.20,6.45),1.04,.12,dark,'y',64,.025)
for s in [-1,1]:
 for j in range(4):
  B((s*(1.45-j*.17),10.17,6.8-j*.21),(2.55-j*.32,.19,.145),brass,.055)
for z in [5.78,7.12]: B((0,10.03,z),(.98,.21,.13),brass,.045)
for s in [-1,1]:
 beam((s*.39,9.99,7.05),(0,9.99,6.45),.095,.11,brass,.035)
 beam((0,9.99,6.45),(s*.39,9.99,5.85),.095,.11,brass,.035)
# Wall identity lettering removed; retain the central emblem.
lamp((0,7.9,7.55),(0,10.6,5.7),(1,.68,.36),380,3)
# desk
group('Central control console')
# curved ellipse with front contour built from continuous arc
def curved(r1,r2,z,h,mat,start=pi,end=2*pi):
 return arc(r1,r2,z,h,mat,start,end,k=84,x=0,y=1.1)
curved(2.65,3.38,.12,.20,bronze)
curved(2.72,3.30,.74,1.08,wood)
for i in range(99):
 a=pi+i*pi/98
 o=B((3.33*cos(a),1.1+3.33*sin(a),.72),(.07,.07,1.05),dark,.012,rz=a)
curved(2.48,3.60,1.36,.19,orange)
curved(2.47,3.61,1.25,.045,brass)
curved(2.54,3.56,1.47,.045,bronze)
# extend console inner work surface into ellipse center
B((0,-.72,1.36),(4.92,1.75,.14),bronze,.1)
# central projection platform
for r,h,z,a in [(.69,.10,1.48,black),(.61,.075,1.55,brass),(.52,.025,1.60,glass),(.43,.017,1.615,bronze)]:
 cy((0,-1.02,z),r,h,a,k=64,b=.012)
for r in [.18,.32,.47]:arc(r-.009,r+.009,1.625,.011,amber,k=64,x=0,y=-1.02)
# label on front
B((0,-2.25,.91),(1.46,.10,.27),bronze,.065)
label((0,-2.315,.91),'A S H U T O S H',.17,cream,sp=1)
def crt(x,y,z,w=1.25,h=.93):
 B((x,y,z),(w,.59,h),olive,.13)
 B((x,y-.31,z),(w*.87,.10,h*.79),bronze,.09)
 B((x,y-.38,z),(w*.77,.13,h*.67),glass,.09)
 for k in range(0 if abs(y+.05)<.01 else 4):
  cable([(x-w*.32,y-.452,z-.16+k*.09),(x-w*.08,y-.46,z-.14+k*.05),(x+w*.13,y-.46,z-.16+k*.095),(x+w*.30,y-.45,z-.08+k*.061)],amber,.009)
 for k in range(3):cy((x+w*.25-k*.10,y-.39,z-h*.41),.019,.027,amber,'y',16)
def keys(x,y,z,cols=10):
 B((x,y,z),(cols*.085+.10,.45,.09),black,.035)
 for i in range(cols):
  for j in range(4):
   B((x+(i-(cols-1)/2)*.085,y+(j-1.5)*.087,z+.058),(.072,.075,.055),cream,.008)
for x in [-1.45,0,1.45]:crt(x,-.05,1.96,1.3,1.02)
for x in [-1.72,1.72]:keys(x,-1.23,1.48,12)
for s in [-1,1]:
 x=s*2.67
 B((x,-.67,1.72),(.84,.34,.48),olive,.06,rz=-s*.28)
 for k in range(3):
  cx=x+(k-1)*.22
  cy((cx,-.88,1.79),.096,.06,bronze,'y',32,.009)
  cy((cx,-.92,1.79),.077,.015,cream,'y',32)
  beam((cx,-.936,1.79),(cx+.037,-.936,1.837),.012,.012,black)
  B((cx,-.92,1.60),(.09,.055,.07),amber,.01)
 for k in range(3):B((s*1.05+.13*(k-1),-1.53,1.52),(.10,.1,.055),orange if k==0 else cream,.008)
 # files on console
 for k in range(4):
  B((s*2.47,-1.13,1.51+k*.017),(.51,.33,.016),paper,.002,rz=s*.14+k*.022)
# phone and lamp
B((-2.40,-.45,1.56),(.50,.34,.16),black,.06)
cy((-2.40,-.50,1.67),.15,.045,cream,k=40,b=.008)
for k in range(10):
 t=k*2*pi/10;cy((-2.4+.108*cos(t),-.5+.108*sin(t),1.70),.025,.012,black,k=16)
cable([(-2.63,-.33,1.72),(-2.40,-.29,1.78),(-2.18,-.33,1.72)],black,.065)
cy((2.63,-.27,1.52),.18,.065,bronze,k=40,b=.015)
pipe((2.63,-.27,1.55),(2.63,-.27,2.18),.035,brass)
pipe((2.63,-.27,2.18),(2.40,-.44,2.30),.035,brass)
cy((2.38,-.44,2.30),.30,.21,olive,k=48,b=.035,r2=.14)
cy((2.38,-.44,2.19),.245,.03,lampmat,k=48)
lamp((2.38,-.44,2.15),(2.0,-.8,1.5),(1,.65,.31),30,.35)
lamp((0,-4,4.8),(0,-.4,1.2),(1,.74,.49),420,4,2)
# surrounding stations
group('Department stations')
def archives(x,y,title):
 B((x,y,1.3),(2.7,.77,2.6),olive,.05)
 for j in range(7):
  for i in range(5):
   X=x+(i-2)*.515;Z=.23+j*.338
   B((X,y-.415,Z),(.49,.08,.31),steel,.026)
   B((X,y-.467,Z+.075),(.18,.018,.075),bronze,.005)
   B((X,y-.48,Z+.075),(.139,.014,.052),paper,.004)
   B((X,y-.50,Z-.045),(.16,.055,.034),brass,.012)
 B((x,y-.44,2.88),(3.1,.23,.42),bronze,.035)
 B((x,y-.58,2.88),(2.97,.045,.32),lampmat,.018)
 label((x,y-.61,2.88),title,.175,black)
def console(x,y,title):
 B((x,y,1.14),(2.75,.93,2.28),olive,.055)
 B((x,y-.54,1.08),(2.58,.15,.88),dark,.03)
 crt(x,y-.22,2.0,1.42,1.05)
 keys(x,y-.74,1.18,9)
 for s in [-1,1]:
  xx=x+s*1.02
  for j in range(5):
   B((xx,y-.51,1.38+j*.116),(.19,.066,.07),amber if j%3==0 else cream,.01)
 B((x,y-.40,2.9),(3.05,.20,.42),bronze,.035)
 B((x,y-.52,2.9),(2.93,.04,.31),lampmat,.015)
 label((x,y-.55,2.9),title,.17,black)
archives(-6.40,6.7,'PROFILE & BIO')
console(-6.4,.35,'CREATIVE SKILLS')
console(6.4,.35,'DESIGN & EDITING TOOLS')
console(6.4,6.7,'CONTACT & COLLABORATION')
for x in [-6.4,6.4]:
 for y in [.35,6.7]:
  lamp((x,y-2.0,5.6),(x,y,1.5),(1,.70,.44),160,2)
# tape reels and chairs on rear wall
for x in [-4.15,4.15]:
 B((x,9.8,1.35),(1.8,.9,2.7),olive,.045)
 for s in [-1,1]:
  cx=x+s*.43
  cy((cx,9.28,2.17),.35,.09,steel,'y',48,.015)
  cy((cx,9.20,2.17),.095,.048,black,'y',32)
  for k in range(3):
   a=k*2*pi/3
   cy((cx+.21*cos(a),9.224,2.17+.21*sin(a)),.072,.009,black,'y',24)
 for j in range(13):B((x,9.31,.31+j*.047),(1.45,.024,.022),black)
for x in [-4.1,4.1]:
 cy((x,5.0,.48),.07,.90,steel,k=24)
 for a in [0,pi/2,pi,pi*1.5]:pipe((x,5,.12),(x+.39*cos(a),5+.39*sin(a),.12),.04,steel)
 B((x,5,.91),(.70,.65,.15),leather,.075)
 B((x,5.28,1.29),(.73,.15,.69),leather,.08)
# identity signage at side portals
group('Wayfinding')
for x,labeltext,number in [(-9.9,'PERSONNEL','01'),(9.9,'COMMUNICATION','05')]:
 B((x,10.6,1.92),(2.55,.35,3.84),orange,.065)
 B((x,10.39,1.92),(2.38,.06,3.66),orange,.025)
 label((x,10.34,2.25),number,1.05,cream)
 B((x,10.22,4.18),(2.7,.20,.45),bronze,.04)
 B((x,10.09,4.18),(2.55,.045,.32),lampmat,.018)
 label((x,10.05,4.18),labeltext,.18,black)
# camera
S.camera=camera('Entrance',(0,-11.6,3.65),(0,4.0,3.20),28)
S.render.resolution_x=1440;S.render.resolution_y=810
# Save editable scene and produce ray-traced reference render.
if '--web-export' in sys.argv:
 exec(compile(open(str(Path(__file__).with_name('export.py'))).read(),str(Path(__file__).with_name('export.py')),'exec'),{'__file__':str(Path(__file__).with_name('export.py'))})
else:
 bpy.ops.wm.save_as_mainfile(filepath=out+'/temporal-archives.blend')
 S.render.filepath=out+'/lighting.png'
 bpy.ops.render.render(write_still=True)
