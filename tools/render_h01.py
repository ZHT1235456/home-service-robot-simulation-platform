"""Render the working Blender assembly on a seamless studio background."""
from math import sin, cos, pi
from pathlib import Path

import bpy
from mathutils import Vector

root = Path(__file__).resolve().parents[1]
out = root/'设计草案'/'栖光实模'
out.mkdir(exist_ok=True, parents=True)

s = bpy.context.scene
studio = bpy.data.collections['Studio | camera and softboxes']
s.world.color = (.196, .172, .155)
s.view_settings.look = 'AgX - Medium High Contrast'
s.cycles.samples = 14
s.cycles.max_bounces = 5
s.cycles.use_denoising = True
s.render.image_settings.file_format = 'PNG'
s.render.resolution_percentage = 100
s.render.resolution_x, s.render.resolution_y = 1440, 1080
# A continuous sweep is added only in memory when making the stills.
pts = [(-4., 0.)]+[(.64+sin(pi*i/40), 1-cos(pi*i/40)) for i in range(21)]+[(1.64, 5)]
mesh = bpy.data.meshes.new('Sweep')
mesh.from_pydata([(x, y, z) for y,z in pts for x in [-6., 6.]], [],
                 [(j,j+1,j+3,j+2) for j in range(0, 2*len(pts)-2, 2)])
obj = bpy.data.objects.new('Sweep', mesh)
studio.objects.link(obj)
mat = bpy.data.materials.new('Limestone')
if mat.node_tree is None:
    mat.use_nodes = True
back = next(n for n in mat.node_tree.nodes if n.type == 'BSDF_PRINCIPLED')
back.inputs['Base Color'].default_value = (.125, .102, .086, 1)
back.inputs['Roughness'].default_value = .97
mesh.materials.append(mat)
for f in mesh.polygons:
    f.use_smooth = True
obj.rotation_euler.z = .414
key = bpy.data.objects['Window']
key.data.shape = 'RECTANGLE'
key.data.size_y = 1.46
key.data.size = .46
key.data.energy = 42
for d in [-.515, .515]:
    strip = key.copy()
    studio.objects.link(strip)
    strip.location = key.location + key.rotation_euler.to_matrix() @ Vector((d,0,0))
bpy.data.lights['Fill'].energy = 24
bpy.data.lights['Edge'].energy = 93
s.camera.location = (.964, -1.765, 1.418)
s.camera.rotation_euler = (Vector((0, 0, 1.314))-s.camera.location).to_track_quat('-Z', 'Y').to_euler()
s.render.filepath = str(out/'栖光-近景.png')
bpy.ops.render.render(write_still=True)
s.camera.location = (1.56, -4.15, 1.5)
s.camera.rotation_euler = (Vector((0, 0, .806))-s.camera.location).to_track_quat('-Z', 'Y').to_euler()
s.render.resolution_x, s.render.resolution_y = 1000, 1480
s.render.filepath = str(out/'栖光-整机.png')
bpy.ops.render.render(write_still=True)
