"""Original soft furnishings. Run with Blender --background --factory-startup --python tools/softgoods.py."""
import bpy
from math import sin, cos, pi, exp, sqrt
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
out = ROOT / 'src' / 'assets'
out.mkdir(exist_ok=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.context.preferences.filepaths.save_version = 0


def garment(name, nu, nv, profile, smooth=1):
    # The working plane is width/length. Blender exports with +Y up.
    verts, faces, uvs = [], [], []
    def idx(side,i,j):
        return side*(nu+1)*(nv+1) + (nu+1)*j+i
    for side in [0,1]:
        for j in range(nv+1):
            for i in range(nu+1):
                u,v = 2*i/nu-1,2*j/nv-1
                x,y,z = profile(u,v,1-2*side)
                verts.append((x,-z,y))
                uvs.append((i/nu,j/nv))
                if i and j:
                    a=idx(side,i-1,j-1)
                    loop=(a,a+1,a+nu+2,a+nu+1)
                    faces.append(loop if side==0 else loop[::-1])
    edge=([idx(0,i,0) for i in range(nu)]+[idx(0,nu,j) for j in range(nv)]+
          [idx(0,i,nv) for i in range(nu,0,-1)]+[idx(0,0,j) for j in range(nv,0,-1)])
    n=(nu+1)*(nv+1)
    for a,b in zip(edge,edge[1:]+edge[:1]):
        faces.append((b,a,a+n,b+n))
    data=bpy.data.meshes.new(name)
    data.from_pydata(verts,[],faces)
    data.update()
    layer=data.uv_layers.new(name='Linen')
    for i,loop in enumerate(data.loops):
        layer.data[i].uv=uvs[loop.vertex_index]
    for face in data.polygons:
        face.use_smooth=True
    obj=bpy.data.objects.new(name,data)
    bpy.context.collection.objects.link(obj)
    mod=obj.modifiers.new("Soft edges","SUBSURF")
    mod.levels=mod.render_levels=smooth
    return obj


def cushion(u,v,side):
    # A corded edge, plump centre, slight compression, short puckers along the fabric grain.
    a,b=1-abs(u),1-abs(v)
    x=u*(.463+.043*v*v-.022*abs(v)**16)
    y=v*(.455+.045*u*u-.018*abs(u)**16)
    m=max(0,(1-u*u)*(1-v*v))
    z=.465*m**.42+.027
    z+=.041*exp(-min(a,b)*56)-.034*exp(-((min(a,b)-.048)*31)**2)
    z+=.013*cos(u*6+v*3)*m
    for i,loc in enumerate([-.86,-.56,-.24,.09,.54,.82]):
        z-=.085*exp(-((v-loc+.13*sin(i*2+u)*a)*25)**2-5*a)
        z-=.057*exp(-((u+loc+.19*cos(i+v)*b)*21)**2-4.7*b)
    return (x,y,side*max(.017,z)+.016*sin(u*7+v*4))


def duvet(u,v,side):
    a=1-abs(u)
    b=v+1
    edge=exp(-a*6)
    front=exp(-b*7)
    x=.5*u+.006*edge*sin(v*12)
    y=.5*v+.006*front*cos(9*u)
    lift=-.77*edge-.57*front+.12*edge*front
    lift+=.058*sin(u*13+v*3)*front+.092*sin(v*16+u*4)*edge
    z=.32+.033*cos(7*u+2*v)*cos(v*5)
    z+=.12*exp(-((v-.84)*11)**2)-.057*exp(-((v-.68)*18)**2)
    for i in range(8):
        y0=-.92+.26*i+.036*sin(i*4)
        z-=.096*exp(-((v-y0-.43*a*cos(i*.6+u))*20)**2-a*4)
    z-=.14*max(0,1-min(a,b)*7)**2
    return x,y,lift+side*z


def runner(u,v,side):
    a=1-abs(u)
    edge=exp(-a*5)
    h=.039*sin(u*14+v*3)+.031*cos(v*12+u*4)
    h+=.21*edge*sin(v*11+u*2)-1.79*edge
    h+=.052*sin(u*49+v)*edge-.125*exp(-((v-.8)*23)**2)
    return .5*u, .5*v+.006*sin(u*14), h+side*.23


garment("Cushion",34,34,cushion)
garment("Duvet",42,40,duvet)
garment("Runner",44,20,runner)
# Keep a native, editable source as well as an export without lights, cameras or textures.
bpy.ops.wm.save_as_mainfile(filepath=str(ROOT / "tools" / "softgoods.blend"))
bpy.ops.export_scene.gltf(filepath=str(out / "softgoods.glb"),export_format="GLB",export_apply=True,
                          export_materials="NONE",export_normals=True,export_texcoords=True,export_yup=True)
print("Made", (out / "softgoods.glb").stat().st_size, "bytes")
