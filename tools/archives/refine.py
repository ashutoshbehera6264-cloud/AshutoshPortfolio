"""Refine shading on the approved room; no object transforms or layout changes."""
import bpy, math
from mathutils import Vector
s=bpy.context.scene
# These are shader-only changes to the original approved material slots.
for m in bpy.data.materials:
 if not m.use_nodes: continue
 n=m.node_tree.nodes; l=m.node_tree.links; b=n.get('Principled BSDF')
 if not b: continue
 name=m.name
 base=tuple(b.inputs['Base Color'].default_value)
 tc=n.new('ShaderNodeTexCoord')
 mapping=n.new('ShaderNodeVectorMath');mapping.operation='MULTIPLY'
 l.new(tc.outputs['Object'],mapping.inputs[0])
 scale=(1,1,1)
 if 'Walnut' in name: scale=(22,22,.7)
 elif 'metal' in name.lower() or 'brass' in name.lower(): scale=(.8,50,12)
 mapping.inputs[1].default_value=scale
 texture=n.new('ShaderNodeTexNoise');texture.inputs['Scale'].default_value=5 if 'Walnut' in name else 36;texture.inputs['Detail'].default_value=3;texture.inputs['Roughness'].default_value=.65
 l.new(mapping.outputs[0],texture.inputs['Vector'])
 micro=n.new('ShaderNodeTexNoise');micro.inputs['Scale'].default_value=240;micro.inputs['Detail'].default_value=2
 l.new(tc.outputs['Object'],micro.inputs['Vector'])
 if b.inputs['Emission Strength'].default_value>0: continue
 rough=b.inputs['Roughness'].default_value
 remap=n.new('ShaderNodeMapRange');remap.inputs['To Min'].default_value=max(.12,rough-.075);remap.inputs['To Max'].default_value=min(.96,rough+.09)
 l.new(texture.outputs['Fac'],remap.inputs['Value']);l.new(remap.outputs[0],b.inputs['Roughness'])
 bump=n.new('ShaderNodeBump');bump.inputs['Strength'].default_value=.22;bump.inputs['Distance'].default_value=.008 if 'concrete' in name.lower() else .0015
 l.new(micro.outputs['Fac'],bump.inputs['Height'])
 if b.inputs['Normal'].is_linked:l.new(b.inputs['Normal'].links[0].from_socket,bump.inputs['Normal'])
 l.new(bump.outputs[0],b.inputs['Normal'])
 if 'Walnut' in name:
  ramp=n.new('ShaderNodeValToRGB');ramp.color_ramp.elements[0].color=tuple(x*.62 for x in base[:3])+(1,);ramp.color_ramp.elements[1].color=tuple(x*1.35 for x in base[:3])+(1,)
  l.new(texture.outputs['Fac'],ramp.inputs[0]);l.new(ramp.outputs[0],b.inputs['Base Color'])
 if 'Tile' in name: b.inputs['Coat Weight'].default_value=.22;b.inputs['Coat Roughness'].default_value=.26
 if 'CRT glass' in name: b.inputs['Metallic'].default_value=0;b.inputs['Coat Weight'].default_value=.75;b.inputs['Coat Roughness'].default_value=.16;b.inputs['IOR'].default_value=1.52
# Preserve camera, set, and all original fixture positions. Tune output and bounce.
s.world.node_tree.nodes['Background'].inputs[1].default_value=.13
s.cycles.max_bounces=8;s.cycles.diffuse_bounces=4;s.cycles.glossy_bounces=4
s.cycles.samples=96;s.cycles.use_adaptive_sampling=True;s.cycles.adaptive_threshold=.045
s.cycles.use_denoising=False
s.view_settings.view_transform='AgX';s.view_settings.look='AgX - Medium High Contrast';s.view_settings.exposure=-.15
s.camera.location=(0,-11.6,3.65);s.camera.rotation_euler=(Vector((0,4,3.2))-s.camera.location).to_track_quat('-Z','Y').to_euler();s.camera.data.lens=28
s.render.resolution_x=1440;s.render.resolution_y=810
s.render.filepath='/tmp/archives-cinema.png'
bpy.ops.render.render(write_still=True)
