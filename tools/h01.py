"""Qiguang H01. Rebuild the editable assembly and the simulator's joint-local meshes."""
from math import cos, sin, pi, copysign, sqrt, exp
from pathlib import Path

import bpy
from mathutils import Vector, Quaternion

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / 'src' / 'assets' / 'h01.glb'
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.context.preferences.filepaths.save_version = 0
scene = bpy.context.scene
scene.unit_settings.system = 'METRIC'
parts = bpy.data.collections.new('H01 | Bodywork')
preview = bpy.data.collections.new('Assembly | presentation only')
scene.collection.children.link(parts)
scene.collection.children.link(preview)


def finish(name, rgb, rough=.4, metal=.0, emission=0, glass=False):
    m = bpy.data.materials.new(name)
    m.diffuse_color = (*rgb, .30 if glass else 1)
    m.metallic, m.roughness = metal, rough
    if m.node_tree is None:
        m.use_nodes = True
    p = m.node_tree.nodes.get('Principled BSDF')
    p.inputs['Base Color'].default_value = (*rgb, 1)
    p.inputs['Metallic'].default_value = metal
    p.inputs['Roughness'].default_value = rough
    if emission:
        p.inputs['Emission Color'].default_value = (*rgb, 1)
        p.inputs['Emission Strength'].default_value = emission
    if glass:
        p.inputs['Transmission Weight'].default_value = .974
        p.inputs['IOR'].default_value = 1.5
    if name == 'Knit':
        tree = m.node_tree
        tex = tree.nodes.new('ShaderNodeTexNoise')
        tex.inputs['Scale'].default_value = 145
        tex.inputs['Detail'].default_value = 1
        bump = tree.nodes.new('ShaderNodeBump')
        bump.inputs['Strength'].default_value = .3
        bump.inputs['Distance'].default_value = .0012
        tree.links.new(tex.outputs['Fac'], bump.inputs['Height'])
        tree.links.new(bump.outputs['Normal'], p.inputs['Normal'])
    return m


ivory = finish('Warm porcelain', (.87, .83, .766), .37, .085)
satin = finish('Satin ceramic', (.645, .611, .575), .4, .13)
graphite = finish('Elastomer', (.027, .024, .022), .48, .17)
cloth = finish('Knit', (.039, .036, .035), .78)
rim = finish('Pale titanium', (.483, .428, .37), .28, .74)
seam = finish('Shadow gap', (.156, .135, .109), .44, .12)
black = finish('Optical bed', (.006, .005, .005), .51, .31)
lens = finish('Optical coating', (.013, .038, .048), .133, .40)
metal = finish('Gunmetal', (.067, .068, .073), .27, .73)
glint = finish('Lens reflection', (.135, .38, .44), .16, .34, .17)
smoke = finish('Smoked silica', (.52, .5, .48), .057, .00, glass=True)
led = finish('Warm white', (1, .59, .255), .31, .0, 3)


# All construction coordinates use simulator axes, +Y vertical and +Z forward.
def xyz(x, y, z):
    return x, -z, y


def power(x, p):
    return copysign(abs(x)**p, x)


def mix(a, b, t):
    return tuple(x + (y-x)*t for x, y in zip(a, b))


class Surface:
    """Lofted strips. Rings are shared across the shell, glass reveals and trim."""
    def __init__(self):
        self.verts, self.faces, self.uv = [], [], []

    def row(self, points):
        start = len(self.verts)
        self.verts.extend(xyz(*pt) for pt in points)
        return list(range(start, len(self.verts)))

    def poly(self, face, uv=None):
        self.faces.append(face)
        self.uv.extend(uv if uv else [(self.verts[i][0], self.verts[i][2]) for i in face])

    def link(self, first, second, v=0, end=1, omit=(), closed=True):
        count = len(first) - int(not closed)
        assert len(first) == len(second)
        for i in range(count):
            if i in omit:
                continue
            j = (i+1) % len(first)
            self.poly((first[i], first[j], second[j], second[i]),
                      [(i/count, v), ((i+1)/count, v), ((i+1)/count, end), (i/count, end)])

    def loft(self, rows, caps=False, closed=True):
        last = None
        for k, pts in enumerate(rows):
            cur = self.row(pts)
            if last is None:
                if caps:
                    self.poly(cur[::-1])
            else:
                self.link(last, cur, (k-1)/(len(rows)-1), k/(len(rows)-1), closed=closed)
            last = cur
        if caps:
            self.poly(last)
        return last

    def disk(self, outline, position, steps=4):
        # Concentric loops keep the glass convex all the way to the optical axis.
        u = sum(p[0] for p in outline)/len(outline)
        v = sum(p[1] for p in outline)/len(outline)
        last = self.loft([[position(*mix((u, v), pt, 1-j/steps)) for pt in outline]
                          for j in range(steps)])
        center = self.row([position(u, v)])[0]
        for i, a in enumerate(last):
            self.poly((a, last[(i+1) % len(last)], center))

    def build(self, name, mat, at=(0, 0, 0), smooth=0, collection=parts):
        mesh = bpy.data.meshes.new(name)
        mesh.from_pydata(self.verts, [], self.faces)
        mesh.update()
        assert not mesh.validate(), name
        uv = mesh.uv_layers.new(name='Coat')
        for i, coord in enumerate(self.uv):
            uv.data[i].uv = coord
        mesh.polygons.foreach_set('use_smooth', [True]*len(mesh.polygons))
        ob = bpy.data.objects.new(name, mesh)
        collection.objects.link(ob)
        ob.location = xyz(*at)
        mesh.materials.append(mat)
        if smooth:
            sub = ob.modifiers.new('Surface refinement', 'SUBSURF')
            sub.levels = sub.render_levels = smooth
        return ob


def section(r, a):
    h, width, depth, p, shift = r[:5]
    return width*power(sin(a), p), h, shift + depth*power(cos(a), p)


def shell(name, mat, rows, center=(0, 0, 0), cuts=40, collection=parts):
    s = Surface()
    s.loft([[section(r, i*2*pi/cuts) for i in range(cuts)] for r in rows], True)
    return s.build(name, mat, center, 1, collection)


# Rigid body datum and nod pivot match the operating height of the RGB-D module.
BODY = (0, .718, 0)
HEAD = (0, 1.388, 0)
# Height, half-width, half-depth, superellipse exponent, sagittal offset.
# A low projecting chin and a high continuous crown define the profile.
profile = [
    (-.060, .008, .009, .96, .066), (-.058, .025, .030, .95, .058),
    (-.051, .043, .058, .93, .046), (-.031, .065, .090, .88, .032),
    (.000, .0875, .114, .82, .018), (.035, .106, .130, .795, .010),
    (.066, .1165, .137, .79, .006), (.096, .121, .140, .79, .004),
    (.120, .121, .139, .795, .003), (.144, .117, .134, .81, .002),
    (.167, .107, .123, .852, .000), (.187, .089, .101, .895, -.001),
    (.202, .066, .075, .946, -.002), (.212, .037, .043, .978, -.003),
    (.216, .009, .010, 1, -.003),
]


def interpolate(y):
    # Piecewise cubic Hermite interpolation with non-uniform stations.
    i = next((j for j in range(1, len(profile)) if profile[j][0] >= y), len(profile)-1)
    a, b = profile[i-1], profile[i]
    before, after = profile[max(0, i-2)], profile[min(len(profile)-1, i+1)]
    width = b[0]-a[0]
    t = (y-a[0])/width
    def value(k):
        m = width*(b[k]-before[k])/(b[0]-before[0])
        n = width*(after[k]-a[k])/(after[0]-a[0])
        return (a[k] + (b[k]-a[k])*t*t*(3-2*t)
                + m*t*(1-t)**2 - n*t*t*(1-t))
    return y, *(value(k) for k in range(1, 5))


def front(x, y, z=0):
    _, w, d, p, u = interpolate(y)
    return x, y, u + d*max(0, 1-abs(x/w)**(2/p))**(p/2) + z


def stepped(a, b, count):
    return [a+(b-a)*k/count for k in range(count)]


def aperture(y, w, h, r):
    # CCW from the bottom left. Each quarter fillet straddles two edges.
    def arc(x, v, a):
        return [(x+r*cos(t), y+v+r*sin(t)) for t in stepped(a, a+pi/4, 5)]
    x, v = w-r, h-r
    bottom = (arc(-x, -v, -3*pi/4) + [(z, y-h) for z in stepped(-x, x, 30)]
              + arc(x, -v, -pi/2))
    right = (arc(x, -v, -pi/4) + [(w, t+y) for t in stepped(-v, v, 6)] + arc(x, v, 0))
    half = bottom + right
    return half + [(-x, 2*y-z) for x, z in half]


def make_head():
    s, gasket, bed, glass = (Surface() for _ in range(4))
    # Leave two rectangular openings in the surface. Bridge each boundary to
    # the rounded reveal using the same vertices. No overlapping face decals.
    levels = (sum((stepped(a[0], b[0], 3) for a, b in zip(profile[:4], profile[1:5])), [])
              + stepped(0, .021, 4) + stepped(.021, .096, 16)
              + stepped(.096, .149, 16) + stepped(.149, .187, 9)
              + stepped(.187, .202, 4) + stepped(.202, .212, 4)
              + stepped(.212, .216, 3) + [.216])
    rows = []
    for k, y in enumerate(levels):
        ring = s.row([section(interpolate(y), a) for a in stepped(-pi, pi, 120)])
        if k:
            s.link(rows[-1], ring, (k-1)/len(levels), k/len(levels),
                   range(40, 80) if 16 < k <= 48 else ())
        rows.append(ring)
    s.poly(rows[0][::-1])
    s.poly(rows[-1])

    for start, y, w, h, r in [(16, .064, .074, .0274, .0172),
                              (32, .1215, .0655, .0126, .0124)]:
        stop = start+16
        frame = (rows[start][40:80] + [row[80] for row in rows[start:stop]]
                 + rows[stop][80:40:-1] + [row[40] for row in rows[stop:start:-1]])
        outer = [(s.verts[i][0], s.verts[i][2]) for i in frame]
        edge = aperture(y, w+.003, h+.003, r+.003)
        last = frame
        for f in (.28, .55, .78, .92, 1):
            band = s.row([front(*mix(a, b, f)) for a, b in zip(outer, edge)])
            s.link(last, band)
            last = band

        def contour(delta, z):
            return [front(x, t, z) for x, t in aperture(y, w+delta, h+delta, r+delta)]
        for size, depth in [(.0016, -.0002), (.0005, -.0009), (0, -.0019), (0, -.0058)]:
            strip = s.row(contour(size, depth))
            s.link(last, strip)
            last = strip
        gasket.loft([contour(d, z) for d, z in [
            (.0003, -.00165), (-.0005, -.0010), (-.0014, -.0012),
            (-.0017, -.0019), (-.0018, -.0057)]])
        opening = aperture(y, w-.0014, h-.0014, r-.0014)
        bed.disk(opening, lambda x, t: front(x, t, -.0054), 8)
        glass.disk(opening, lambda x, t: front(x, t, -.00118), 10)

    crown = s.build('Crown', ivory, HEAD)
    # Use analytic normals near the optical openings. The rectangular and
    # circular boundary loops have very different vertex densities.
    normals = []
    for v in crown.data.vertices:
        x, z, y = v.co
        z = -z
        if -.014 < y < .179 and z > .046 and abs(z-front(x, y)[2]) < .00001:
            e = .00003
            nx = front(x-e, y)[2]-front(x+e, y)[2]
            ny = front(x, y-e)[2]-front(x, y+e)[2]
            normals.append(Vector(xyz(nx, ny, 2*e)).normalized())
        else:
            normals.append(v.normal.copy())
    crown.data.normals_split_custom_set_from_vertices(normals)
    gasket.build('Seal', graphite, HEAD)
    bed.build('SensorBed', black, HEAD)
    glass.build('Windows', smoke, HEAD)


make_head()

def optics():
    barrel, coating, glints, pupils = (Surface() for _ in range(4))
    for x, y, radius in [(-.038, .065, .0128), (.038, .065, .0128), (0, .064, .0026),
                         (-.051, .1215, .0056), (.051, .1215, .0056), (0, .1215, .0067)]:
        def circle(scale, dx=0, dy=0):
            return [(x+radius*(dx+scale*cos(a)), y+radius*(dy+scale*sin(a)))
                    for a in stepped(0, pi*2, 36)]
        barrel.loft([[front(u, v, z) for u, v in circle(s)] for s, z in [
            (1, -.0056), (.98, -.0034), (.9, -.0031), (.81, -.0035),
            (.74, -.0028), (.69, -.0028), (.615, -.0037)]])
        coating.disk(circle(.675), lambda u, v: front(u, v, -.0033+.0006*(
            1-((u-x)**2+(v-y)**2)/(radius*.675)**2)))
        pupils.disk(circle(.37), lambda u, v: front(u, v, -.00257), 2)
        if radius > .009:
            for size, dx, dy in [(.135, -.188, .224), (.048, .25, -.16)]:
                glints.disk(circle(size, dx, dy), lambda u, v: front(u, v, -.00232), 2)

    barrel.build('OpticRings', metal, HEAD)
    coating.build('OpticCoating', lens, HEAD)
    pupils.build('Pupils', black, HEAD)
    glints.build('Reflex', glint, HEAD)


def cheeks():
    # Trace the parting line, inset audio grille and tapered status light along
    # the same compound surface. Surface offsets prevent flicker while turning.
    line, vents, status = Surface(), Surface(), Surface()
    for side in [-1, 1]:
        def on_shell(a, y, depth):
            row = interpolate(y)
            return section((y, row[1]+depth, row[2]+depth, *row[3:]), side*a)
        def height(a):
            return .064 + (a-1.68)*.092 - (a-1.68)**2*.042
        for part, start, stop, width, lift in [(line, .93, pi, .00048, .00029),
                                               (status, 1.41, 2.28, .00168, .00063)]:
            strips = []
            for u in stepped(0, 1, 56) + [1]:
                a = start + (stop-start)*u
                thickness = width*(.035 + .965*sin(pi*u)**.65)
                strips.append([on_shell(a, height(a)+j*side*thickness, lift) for j in [1, -1]])
            part.loft(strips, closed=False)
        for i in range(22):
            a = 1.285+.024*i
            for j in range(3+int(5*sin(pi*i/21))):
                v = height(a)-.015-j*.0031 + .0014*(i % 2)
                r = .00056+.00042*sin(pi*i/21)
                vents.disk([(a+side*r*cos(q)/.122, v+r*sin(q))
                            for q in stepped(0, 2*pi, 8)], lambda u, y: on_shell(u, y, .00047), 1)
    line.build('Parting', seam, HEAD)
    vents.build('Grille', graphite, HEAD)
    status.build('Status', led, HEAD)


optics()
cheeks()


# Retain the lower drive and telescoping connection at their collision datums.
shell('Drive', ivory, [
    (.126, .27, .27, 1, 0), (.135, .297, .296, 1, 0), (.165, .306, .306, 1, 0),
    (.207, .313, .310, .96, 0), (.247, .297, .289, .95, 0), (.272, .274, .267, .94, 0),
    (.293, .214, .214, .96, -.004), (.314, .185, .184, .96, -.004), (.318, .148, .15, 1, -.004),
    (.318, .116, .12, 1, 0)])
shell('Column', satin, [
    (.296, .166, .163, .92, -.004), (.322, .17, .165, .9, -.004),
    (.344, .147, .136, .81, -.009), (.417, .125, .108, .75, -.017),
    (.552, .106, .113, .82, -.01), (.615, .112, .118, .83, 0),
    (.638, .105, .11, .87, 0), (.64, .081, .08, .92, 0)])
shell('Pelvis', ivory, [
    (-.041, .092, .087, .9, 0), (-.037, .12, .1, .9, 0),
    (.004, .147, .117, .86, 0), (.047, .145, .117, .8, 0),
    (.079, .131, .108, .87, 0), (.084, .124, .104, .87, 0),
    (.084, .11, .099, .88, 0)], BODY)
shell('Diaphragm', cloth, [
    (.042, .12, .10, .89, 0), (.08, .129, .105, .85, 0),
    (.119, .119, .100, .86, 0), (.164, .109, .097, .89, 0),
    (.212, .115, .103, .89, 0), (.248, .118, .102, .87, 0)], BODY)


def torso():
    # Share the asymmetric front neckline across chest, trim, and fabric.
    # Stations are (y, x-radius, z-radius, squareness, z-offset, front scoop).
    chest = [
        (.151, .097, .084, .87, 0, 0), (.153, .11, .098, .85, 0, 0),
        (.159, .114, .101, .84, 0, 0), (.208, .12, .107, .84, .002, 0),
        (.269, .137, .12, .83, .002, 0), (.353, .172, .14, .82, .002, 0),
        (.407, .187, .146, .81, .001, 0), (.475, .191, .143, .80, -.001, .013),
        (.519, .191, .134, .79, -.004, .046), (.534, .189, .13, .795, -.004, .055),
        (.54, .181, .126, .806, -.004, .055), (.55, .152, .12, .83, -.004, .058),
        (.565, .108, .107, .91, -.004, .063), (.566, .103, .106, .912, -.004, .063),
        (.563, .101, .103, .92, -.004, .063)]
    collar = [
        (.559, .104, .106, .91, -.004, .063), (.565, .103, .106, .91, -.004, .063),
        (.567, .102, .104, .916, -.004, .063), (.567, .098, .100, .923, -.004, .063),
        (.565, .096, .099, .924, -.004, .063), (.559, .095, .098, .925, -.004, .063)]
    knit = [
        (.549, .10, .101, .92, -.004, .063), (.565, .096, .0985, .927, -.004, .063),
        (.583, .081, .084, .954, -.003, .044), (.608, .065, .069, .984, -.003, .022),
        (.648, .059, .063, 1, .001, .006), (.693, .058, .06, 1, .005, 0),
        (.728, .057, .061, 1, .008, 0)]
    # The lower edge of the shell dips toward the front.
    def point(row, a):
        x, y, z = section(row, a)
        return x, y-row[5]*max(0, cos(a))**3.8 + .027*sin(a)**2*max(0, (.32-y)/.17), z
    for name, mat, stations in [('Breast', ivory, chest), ('Collar', rim, collar), ('Neck', cloth, knit)]:
        s = Surface()
        s.loft([[point(row, a) for a in stepped(-pi, pi, 64)] for row in stations])
        s.build(name, mat, BODY, 1)

    # Keep the inlaid panel lines on the finished surface, including the turn
    # across the sloping shoulder, even if the base control cage is edited.
    s = Surface()
    for side in [-1, 1]:
        rows = []
        for k, row in enumerate(chest[1:14]):
            a = .47 + .046*k + .008*max(0, k-5)**2
            rows.append([point(row, side*a + da) for da in (-.0036, .0036)])
        s.loft(rows, closed=False)
    dart = s.build('Dart', seam, BODY, 3)
    wrap = dart.modifiers.new('Follow chest contour', 'SHRINKWRAP')
    wrap.target = parts.objects['Breast']
    wrap.wrap_method = 'NEAREST_SURFACEPOINT'
    wrap.wrap_mode = 'ABOVE_SURFACE'
    wrap.offset = .00022


torso()

# Limb shells run along +Y in joint space. The cap has a fixed radius and
# the normalized sleeves stretch only along the shoulder/elbow centreline.
SHOULDER = (.262, 1.17, 0)
ELBOW = (.326, .861, -.099)
WRIST = (.327, .590, .09)
cap = shell('Pauldron', ivory, [
    (-.089, .011, .013, 1, 0), (-.088, .037, .043, 1, 0), (-.068, .065, .069, .98, 0),
    (-.033, .083, .084, .95, 0), (.013, .084, .085, .94, 0), (.055, .077, .078, .957, 0),
    (.078, .072, .073, .99, 0), (.081, .071, .072, 1, 0), (.081, .064, .065, 1, 0)], SHOULDER)
upper = shell('UpperArm', ivory, [
    (.151, .061, .061, 1, 0), (.215, .071, .071, .99, 0), (.25, .070, .071, .98, 0),
    (.37, .067, .069, .96, 0), (.7, .057, .061, .926, 0),
    (.85, .053, .057, .95, 0), (.893, .052, .056, .97, 0),
    (.908, .050, .054, .98, 0), (.911, .045, .049, 1, 0)], SHOULDER, 28)
fore = shell('Forearm', ivory, [
    (.094, .04, .044, 1, 0), (.097, .05, .053, .97, 0), (.122, .057, .061, .94, 0),
    (.225, .062, .065, .925, 0), (.43, .059, .062, .91, 0), (.665, .048, .052, .944, 0),
    (.87, .042, .042, 1, 0), (.923, .040, .040, 1, 0), (.929, .037, .037, 1, 0)], ELBOW, 28)
palm = shell('Palm', ivory, [
    (.001, .033, .014, .78, -.004), (.009, .046, .021, .77, -.004),
    (.043, .052, .03, .786, -.003), (.072, .047, .031, .83, -.003),
    (.099, .036, .029, .95, -.002), (.102, .031, .026, 1, -.002)], (.327, .481, .09), 24)
digit = shell('Finger', ivory, [
    (-.915, .0078, .007, .89, 0), (-.896, .010, .009, .82, 0),
    (-.68, .0108, .0108, .825, -.0004), (-.37, .0109, .0106, .817, -.0004),
    (-.141, .010, .0092, .83, 0), (-.105, .008, .0084, .9, 0)], cuts=14)
tip = shell('FingerTip', satin, [
    (-1.025, .0026, .003, .98, .0012), (-.96, .007, .0068, .96, .0012),
    (-.79, .00955, .009, .9, .0004), (-.46, .0099, .0104, .88, 0),
    (-.149, .0097, .009, .84, 0), (-.098, .0076, .0083, .9, 0)], cuts=14)


def copy_part(src, label, pos):
    ob = src.copy()
    ob.name = label
    preview.objects.link(ob)
    ob.location = xyz(*pos)
    return ob


def guide(name, mat, at, radii):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=32, ring_count=16, location=xyz(*at))
    ob = bpy.context.object
    ob.name = name
    ob.scale = radii[0], radii[2], radii[1]
    ob.data.materials.append(mat)
    for coll in tuple(ob.users_collection):
        coll.objects.unlink(ob)
    preview.objects.link(ob)
    for f in ob.data.polygons:
        f.use_smooth = True


def along(ob, a, b, normalized=True):
    d = Vector(xyz(*b))-Vector(xyz(*a))
    ob.rotation_mode = 'QUATERNION'
    ob.rotation_quaternion = Vector((0, 0, 1)).rotation_difference(d.normalized())
    if normalized:
        ob.scale.z = d.length


shell('Bumper', graphite, [
    (.039, .239, .239, 1, 0), (.056, .266, .266, 1, 0), (.079, .293, .293, 1, 0),
    (.137, .3, .3, 1, 0), (.18, .292, .292, 1, 0)], collection=preview)
guide('Lift', metal, (0, .67, 0), (.092, .171, .092))
for t in stepped(pi/4, pi*2+pi/4, 4):
    guide('Wheel', graphite, (.157*sin(t), .098, .157*cos(t)), (.082, .098, .082))

for side in (1, -1):
    def mirror(pos):
        return pos[0]*side, *pos[1:]
    a, b, c = [mirror(pt) for pt in (SHOULDER, ELBOW, WRIST)]
    guide('Shoulder', graphite, (.198*side, 1.17, 0), (.062, .068, .067))
    guide('Elbow', graphite, b, (.052,)*3)
    guide('Wrist', graphite, c, (.035,)*3)
    along(cap if side > 0 else copy_part(cap, 'Left cap', a), a, b, False)
    along(upper if side > 0 else copy_part(upper, 'Left upper', a), a, b)
    along(fore if side > 0 else copy_part(fore, 'Left fore', b), b, c)
    # Both hands use the same phalanx assets as the live articulated rig.
    wrist = Vector(xyz(*c))
    pose = Quaternion((0, 0, 1), -side*1.77)
    anchor = wrist - pose @ Vector((0, 0, .109))
    cover = palm if side > 0 else copy_part(palm, 'Left palm', (0, 0, 0))
    cover.location = anchor
    cover.rotation_mode = 'QUATERNION'
    cover.rotation_quaternion = pose
    for i, ratio in enumerate([.96, 1, .94, .8, 1.16]):
        thumb = i == 4
        base = (side*.04, .059, .009) if thumb else (-side*(i-1.5)*.023, .007, 0)
        pos = anchor + pose @ Vector(xyz(*base))
        lengths = [.036, .032] if thumb else [.034, .027, .022]
        rot = pose @ Quaternion((0, -1, 0), side*(.36 if thumb else (1.5-i)*.06))
        for k, length in enumerate(lengths):
            end = k == len(lengths)-1
            src = tip if end else digit
            ob = src if side == 1 and i == 0 and (k == 0 or end) else copy_part(src, 'Digit', (0, 0, 0))
            rot = rot @ Quaternion((1, 0, 0), -.53 if thumb else -.15)
            ob.rotation_mode = 'QUATERNION'
            ob.rotation_quaternion = rot
            ob.location = pos
            width = 1.25 if thumb else sqrt(ratio)
            ob.scale = (width, width, length*ratio)
            guide('Knuckle', graphite, (pos.x, pos.z, -pos.y), (.0095*width,)*3)
            pos = pos + rot @ Vector((0, 0, -length*ratio))


# The working file opens in a front three-quarter view. Studio lights and
# camera are never exported with either the dressed model or the runtime kit.
bpy.ops.object.select_all(action='DESELECT')
for ob in parts.objects:
    ob.select_set(True)
bpy.context.view_layer.objects.active = parts.objects['Crown']
bpy.ops.export_scene.gltf(filepath=str(OUT), export_format='GLB', use_selection=True,
                          export_apply=True, export_materials='NONE',
                          export_normals=True, export_texcoords=True, export_yup=True)

for ob in preview.objects:
    ob.select_set(True)
bpy.ops.export_scene.gltf(filepath=str(ROOT/'tools'/'H01-assembled.glb'), export_format='GLB',
                          use_selection=True, export_apply=True, export_materials='EXPORT',
                          export_normals=True, export_texcoords=True, export_yup=True)
bpy.ops.object.select_all(action='DESELECT')
rig = bpy.data.collections.new('Studio | camera and softboxes')
scene.collection.children.link(rig)
scene.world = bpy.data.worlds.new('Warm studio')
scene.world.color = (.38, .335, .292)
scene.render.engine = 'CYCLES'
scene.cycles.samples = 24
scene.cycles.use_denoising = True
scene.render.resolution_x, scene.render.resolution_y = 1400, 1100
scene.render.resolution_percentage = 100
scene.render.film_transparent = False


def rig_object(data, pos, aim):
    ob = bpy.data.objects.new(data.name, data)
    rig.objects.link(ob)
    ob.location = xyz(*pos)
    ob.rotation_euler = (Vector(xyz(*aim))-ob.location).to_track_quat('-Z', 'Y').to_euler()
    return ob


for name, loc, watts, size, col in [
        ('Window', (-1.5, 2.3, 1.1), 95, 1.52, (1., .95, .89)),
        ('Fill', (1.5, 2, 2.2), 42, 1.95, (.87, .93, 1.)),
        ('Edge', (1., 2.3, -1.55), 100, 1.35, (1., .84, .65))]:
    lamp = bpy.data.lights.new(name, 'AREA')
    lamp.energy, lamp.size, lamp.color = watts, size, col
    rig_object(lamp, loc, (0, 1.17, 0))
camera = bpy.data.cameras.new('Portrait')
camera.lens = 85
scene.camera = rig_object(camera, (.95, 1.45, 1.76), (0, 1.314, 0))
for area in bpy.context.screen.areas:
    if area.type == 'VIEW_3D':
        space = area.spaces.active
        space.overlay.show_overlays = False
        space.shading.color_type = 'MATERIAL'
        space.shading.show_cavity = True
        space.shading.cavity_type = 'WORLD'
        space.shading.show_xray = False
        space.region_3d.view_distance = 2.8
        space.region_3d.view_location = (0, 0, .818)
        space.region_3d.view_rotation = (.758, .608, .144, .188)
bpy.ops.wm.save_as_mainfile(filepath=str(ROOT/'tools'/'h01.blend'))
print('Bodywork:', len(parts.objects), 'parts.', OUT.stat().st_size, 'bytes')
