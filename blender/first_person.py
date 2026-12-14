"""The ferryman's storm gear. Standalone Blender workshop, dimensions in mm.

X right, Y up, Z towards the wearer. The right grip is the origin. Only this
asset is exported. The workshop never opens or saves the harbor library.
"""
import bpy
import sys
from math import sin, cos, pi, sqrt
from pathlib import Path
from mathutils import Vector
from mathutils.bvhtree import BVHTree

root = Path(__file__).resolve().parents[1]
out = Path(sys.argv[sys.argv.index("--") + 1]) if "--" in sys.argv else root / "tests/results/first-person"
out.mkdir(parents=True, exist_ok=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.unit_settings.system = 'METRIC'
V = Vector
X, Y, Z = V((1, 0, 0)), V((0, 1, 0)), V((0, 0, 1))
tau = 2 * pi
rubber, grip, weave = 'Rubber202932', 'Rubber38434a', 'Weave455462'
oilskin, trim, thread = 'Fabriceda02d', 'Fabric975021', 'Fabricdfbc73'
tape, steel, alloy = 'Tapee4ecda', 'Metalb5c1c3', 'Metal434f59'
paint, button, lamp = 'Enamelf6ab32', 'Rubberff5725', 'Lamp81faff'


def material(name):
    m = bpy.data.materials.new(name)
    metal = name.startswith("Metal")
    m.diffuse_color = [(v / 255) ** 2.2 for v in bytes.fromhex(name[-6:])] + [1]
    if bpy.app.version < (5, 0, 0):
        m.use_nodes = True
    p = m.node_tree.nodes.get("Principled BSDF")
    p.inputs["Base Color"].default_value = m.diffuse_color
    p.inputs["Metallic"].default_value = 0.88 if metal else 0.08
    p.inputs["Roughness"].default_value = 0.29 if metal else 0.62 if name == weave else 0.44
    if name == lamp:
        p.inputs["Emission Color"].default_value = m.diffuse_color
        p.inputs["Emission Strength"].default_value = 2
    return m


def to_blender(p):
    x, y, z = V(p) + offset
    return V((x, -z, y)) / 1000


bones = {}
meshes = []


def joint(name, parent, start, end):
    bones[name] = parent, to_blender(start), to_blender(end)
    return name


def blend(a, b, t):
    return {a: 1 - t, b: t}


def loft(rows, color, caps=True):
    """Stitch closed sections. Weights can vary per ring at a flexion crease."""
    first, n = len(verts), len(rows[0][0])
    for k, (ring, weight) in enumerate(rows):
        base = len(verts)
        for pos in ring:
            verts.append(to_blender(pos))
            weights.append({weight: 1} if isinstance(weight, str) else weight)
        if k:
            for j in range(n):
                a, b = base + j, base + (j + 1) % n
                faces.append((a - n, b - n, b, a))
                colors.append(color if isinstance(color, str) else color(k, j))
    if caps:
        faces.extend([tuple(reversed(range(first, first+n))), tuple(range(base, base+n))])
        colors.extend([colors[-1]] * 2)


def angles(n):
    return [i * tau / n for i in range(n)]


def tube(points, radii, color, weight, sides=10, ref=X):
    pts = list(map(V, points))
    rows = []
    axis = ref
    for i, p in enumerate(pts):
        d = (pts[min(i+1, len(pts)-1)] - pts[max(0, i-1)]).normalized()
        cross = d.cross(axis).normalized()
        axis = cross.cross(d)
        r = radii[i] if isinstance(radii, list) else radii
        w = weight[i] if isinstance(weight, list) else weight
        rows.append(([p + r*(axis*cos(a) + cross*sin(a)) for a in angles(sides)], w))
    loft(rows, color)


def block(center, axes, size, color, weight, bevel=0.7):
    """Rounded pad with rolled edges and flat top. Third axis is the surface normal."""
    u, v, n = axes
    x, y, h = (s/2 for s in size)
    r = min(bevel, x*.89, y*.89, h*.92)
    rows = []
    for z, inset in [(-h, r), (-h+r, 0), (h-r, 0), (h, r)]:
        ring = []
        for i in range(4):
            sx, sy = (1 if i in (0, 3) else -1), (1 if i < 2 else -1)
            for a in [i*pi/2, (i+1)*pi/2]:
                ring.append(V(center) + u*((x-r)*sx + (r-.85*inset)*cos(a)) +
                            v*((y-r)*sy + (r-.85*inset)*sin(a)) + n*z)
        rows.append((ring, weight))
    loft(rows, color)


def torch():
    """Machined tail, diamond grip, pressure key, finned alloy lamp and sacrificial bumper."""
    holder = joint("Grip", "PalmR", (0, 0, 0), (0, 0, -60))
    key = joint("Button", holder, (0, 24, -48), (0, 28, -48))

    def turn(profile, color, sides=36, ribs=0, caps=True):
        rows = []
        for z, radius in profile:
            ring = [V((cos(a)*r, sin(a)*r, z)) for a in angles(sides)
                    for r in [radius + ribs*cos(a*sides/2)]]
            rows.append((ring, holder))
        loft(rows, color, caps)

    turn([(-97, 24), (-82, 23), (-73, 21), (-68, 20), (-44, 20), (-40, 18),
          (44, 18), (46, 19.5), (55, 19.5), (57, 18)], alloy)
    turn([(-42, 18.1), (-40, 18.8), (42, 18.8), (43, 18.1)], rubber, 48, .34)
    for z in range(-37, 44, 8):
        turn([(z-1, 18.6), (z, 19.3), (z+.7, 19.3), (z+1.3, 18.6)], grip, 24)
    turn([(43, 18), (44, 20.3), (46, 20.3), (47, 19)], steel)
    turn([(47, 19.2), (48, 21), (56, 21), (58, 19.2)], rubber, 56, .55)
    turn([(57, 17), (58, 18.7), (59, 18.2), (60, 16.4)], alloy)
    turn([(59.8, 14.4), (60.7, 13.8), (61, 13)], rubber)
    turn([(60.6, 10), (61.2, 9.7), (61.2, 9.1), (60.7, 8.9)], grip)
    # Recessed end plug and keeper loop.
    for x in [-6, 6]:
        block((x, 0, 61.4), (X, Y, Z), (2.8, 10, 2.2), alloy, holder)
    tube([(-14, -7, 58), (-17, -10, 64), (-19, -16, 66), (-18, -23, 66),
          (-12, -27, 65), (-7, -26, 63), (-1, -17, 58)], 1.65, steel, holder)
    cord = joint("Cord", holder, (-16, -24, 65), (-14, -46, 78))
    for i in [-1, 1]:
        tube([(-16+i*2, -24, 65), (-17+i*2, -37, 72), (-11+i*2, -51, 84),
              (12+i*2, -63, 98), (64+i*2, -78, 115)], 1.75, rubber, cord, 7)
    tube([(-16, -33, 70), (-16, -36, 72), (-14, -43, 76), (-13, -45, 78)],
         [3.4, 4.2, 4.2, 3.3], trim, cord)
    # Raised actuator, guarded on both sides, and two lit charge windows.
    block((0, 19.4, -49), (X, -Z, Y), (22, 32, 6), rubber, holder, 2.8)
    block((0, 23, -48), (X, -Z, Y), (16, 21, 4.2), button, key, 2)
    for z in [-54, -50, -46, -42]:
        block((0, 25.15, z), (X, -Z, Y), (12, 1.6, 1.4), button, key)
    for s in [-1, 1]:
        block((10*s, 21, -48), (X, -Z, Y), (3, 23, 5), alloy, holder)
        block((4*s, 22.6, -62), (X, -Z, Y), (5.8, 2.8, 1.2), lamp, holder)
    # Sealed side indicator, visible to the wearer even when the thumb covers the switch.
    normal = V((-.86, .51, 0)).normalized()
    axes = (Z, normal.cross(Z), normal)
    block(normal*20.3-Z*56, axes, (22, 10, 3.2), rubber, holder, 1.3)
    for z in [51, 57, 63]:
        block(normal*22-Z*z, axes, (3.8, 5.1, 1.2), lamp, holder, .55)
    turn([(-73, 20), (-71, 22), (-69, 22), (-68, 20)], steel)
    turn([(-98, 28), (-89, 26), (-77, 22.5), (-73, 22)], rubber)
    for i in range(4):
        z, r = -78-i*5, 24.6+i*1.7
        turn([(z-2, r-1), (z-1.3, r), (z+.6, r), (z+1.4, r-1)], alloy)
    turn([(-137, 35), (-103, 35), (-99, 33.4), (-96, 30)], paint, 48)
    turn([(-103, 34.9), (-102, 35.4), (-100, 35.4), (-99, 33.5)], steel, 48)
    turn([(-131, 35.1), (-130, 35.8), (-127, 35.8), (-126, 35.1)], rubber, 48)
    for i in range(12):
        a = tau*i/12
        n = Y*cos(a)+X*sin(a)
        tangent = Y*sin(a)-X*cos(a)
        if i not in [0, 11]:
            block(n*35.2-Z*114.4, (tangent, Z, n), (5, 22, 3.2), paint, holder, 1.5)
        if i % 3 == 0:
            tube([n*34-Z*106, n*36.5-Z*106, n*37-Z*106], [2.3, 2.3, 1.9], alloy, holder, 6, Z)
    # Recessed black enamel badge, twin ivory chevrons.
    a = -.32
    n, u = Y*cos(a)+X*sin(a), X*cos(a)-Y*sin(a)
    center = n*35 - Z*115
    block(center, (u, -Z, n), (23, 18, 2.4), rubber, holder, 1.1)
    for z in (-3, 3):
        for s in [-1, 1]:
            block(center + n*1.2 + Z*z + u*(s*3.9),
                  (u*.94 + Z*(s*.34), u*(s*.34)-Z*.94, n), (8.5, 2.6, .8), tape, holder)
    turn([(-149, 34), (-148, 37), (-146, 38), (-134, 38), (-132, 36), (-131, 34.8)], rubber, 48, caps=False)
    for a in angles(24):
        n = X*cos(a)+Y*sin(a)
        block(n*38-Z*140, (Y*cos(a)-X*sin(a), Z, n), (5, 12, 2.4), grip, holder, 1)
    # Sealing lip and inward-facing spun reflector, with the emitter at its focus.
    turn([(-148, 30), (-150, 31), (-150, 34), (-149.5, 35.8), (-148.4, 36.1)],
         alloy, 48, caps=False)
    turn([(-137, 7), (-138, 12), (-140, 18), (-144, 24), (-149, 30),
          (-150.3, 30.6), (-150, 32)], steel, 48, caps=False)
    turn([(-138, 8), (-136, 9)], 'Metal42616c', 32)
    turn([(-140, 4.8), (-139, 6), (-138, 6.6)], lamp, 32)


def digit(side, name, controls, sizes, ref):
    """Three phalanges, shared bends, a continuous dipped glove and raised grip pads."""
    p = list(map(V, controls))
    parent = 'Palm' + side
    chain = [parent]
    for i in range(3):
        parent = joint(name + str(i+1) + side, parent, p[i], p[i+1])
        chain.append(parent)
    # Hermite interpolation rounds the knuckles without flattening the finger pads.
    tangents = [(p[min(i+1, 3)]-p[max(i-1, 0)]).normalized() for i in range(4)]
    rows, frames = [], []
    axis = ref
    for i in range(3):
        length = (p[i+1]-p[i]).length
        for t in [0, .18, .48, .78] + ([.94, 1] if i == 2 else []):
            a, b = p[i:i+2]
            m, n = tangents[i]*length, tangents[i+1]*length
            center = a + (b-a)*(3-2*t)*t*t + m*t*(1-t)**2 - n*t*t*(1-t)
            d = ((b-a)*6*t*(1-t) + m*(1-4*t+3*t*t) + n*t*(3*t-2)).normalized()
            normal = d.cross(axis).normalized()
            axis = normal.cross(d)
            r = (sizes[i]*(1-t)+sizes[i+1]*t) * (1-.055*sin(t*pi))
            if i == 2 and t > .77:
                r *= {.78: .94, .94: .65, 1: .27}[t]
            w = blend(chain[i], chain[i+1], .5) if t == 0 else chain[i+1]
            frames.append((center, axis, normal, r, w))
            rows.append(([center + axis*(cos(a)*r) + normal*(sin(a)*r*.96) for a in angles(14)], w))
    loft(rows, lambda k, j: rubber if k >= 10 or j >= 7 else grip)
    for start, end in [(1, 3), (5, 7), (9, 12)]:
        pad = []
        for i in range(start, end+1):
            c, u, v, r, w = frames[i]
            lip = 1 if i in [start, end] else 1.13
            ring = [c + (u*cos(a)+v*sin(a)*.97)*r*lip for a in [.68, 1.1, 1.57, 2.04, 2.46]]
            ring += [c + v*(r*.52)]
            pad.append((ring, w))
        loft(pad, rubber if start != 5 else weave)
    if name == "Thumb" and side == "R":
        # Raised anti-slip ribs follow the changing tangent of the thumb.
        for i in [3, 4, 5, 6, 7]:
            c, u, v, r, w = frames[i]
            tube([c+(u*cos(a)+v*sin(a)*.97)*r*1.02 for a in [1, 1.28, 1.57, 1.86, 2.14]],
                 1.15, rubber, w, 6, v)
    # A contrast seam on the outside of the thumb and index finger.
    if name in ['Thumb', 'Index']:
        path, skin = [], []
        for c, u, v, r, w in frames[1:12]:
            path.append(c + (u*.94 + v*.33)*r)
            skin.append(w)
        tube(path, .63, trim if name == "Index" else thread, skin, 6, ref)


def sleeve(side, wrist, direction):
    fore = joint("Fore"+side, None, wrist, wrist+direction*270)
    cuff = joint("Wrist"+side, fore, wrist, wrist-direction*25)
    joint("Palm"+side, cuff, wrist-direction*25, wrist-direction*87)
    d = direction
    u = Y.cross(d).normalized()
    v = d.cross(u)
    # Under-glove, cinched storm gaiter, wrist closure and reflective tape.
    def cloth(profile, color, gather=0, arms=36):
        rows = []
        for z, x, y in profile:
            ring = []
            for a in angles(arms):
                fold = sin(7*a+z*.018) + .61*cos(11*a-z*.038) + .4*sin(17*a+.03*z)
                crumple = sin(z*.133+2.6*sin(3*a)+.7*cos(7*a))
                b = gather*(fold+crumple*1.35)
                if z > 90:
                    # Bias creases down the forearm, away from the gathered wrist.
                    b += gather*(1.1*sin(5*a+z*.032)+.8*sin(10*a-z*.041))
                shift = gather*(sin(3*a+.029*z)*2 + .62*sin(6*a+.05*z))
                ring.append(wrist + d*(z+shift) + u*((x+b)*cos(a)) + v*((y+b)*sin(a)))
            w = blend(cuff, fore, max(0, min(1, (z+18)/42)))
            rows.append((ring, w))
        loft(rows, color)
    cloth([(-30, 24, 14), (-18, 30, 19), (-4, 34, 24), (1, 34, 24), (5, 32, 22),
           (9, 34, 24), (15, 35, 23), (31, 37, 28), (45, 40, 32)], rubber, .54)
    for z in [3, 9, 15]:
        cloth([(z-2, 32, 22), (z, 35, 25), (z+1.5, 34, 24)], grip, .45)
    cloth([(15, 35, 26), (18, 41, 31), (22, 42, 32), (25, 40, 30),
           (43, 39, 31), (50, 44, 35), (57, 50, 39), (63, 48, 40), (72, 52, 44),
           (82, 57, 45), (88, 53, 43), (94, 52, 42), (106, 60, 51), (116, 57, 49),
           (125, 53, 46), (135, 61, 54), (152, 60, 55), (164, 65, 59), (183, 64, 56),
           (211, 60, 55), (240, 67, 59), (300, 61, 59), (390, 60, 62)], oilskin, 1.75, 48)
    cloth([(22, 41, 32), (24, 43, 34), (41, 44, 35), (43, 41, 32)], rubber, .39)
    cloth([(25, 43.2, 34.1), (27, 43.5, 34.4), (39, 44.3, 35.2), (40, 44.3, 35.2)], weave, .37)
    for z in [27, 38]:
        cloth([(z, 44, 35.3), (z+1, 44, 35.3)], trim, .4)
    n = (v - u*(.49 if side == 'R' else -.38)).normalized()
    a = n.cross(d)
    p = wrist + n*35 + d*33
    block(p, (d, a, n), (24, 32, 7), rubber, fore, 3)
    block(p+n*3, (d, a, n), (17, 24, 4), alloy, fore, 1.8)
    for i in [-1, 0, 1]:
        block(p+n*5+d*(4*i), (d, a, n), (2.1, 15, 1.8), paint, fore)
    cloth([(64, 48, 40), (66, 51, 43), (72, 53, 45), (82, 58, 46), (86, 55, 44),
           (87, 53, 42)], trim, 1.75, 48)
    cloth([(67, 51, 43), (68, 52.4, 44.4), (72, 53.5, 45.5), (82, 58.5, 46.5),
           (84, 56, 44)], tape, 1.75, 48)


def right():
    sleeve('R', V((51, -7, 55)), V((.49, -.29, .82)).normalized())
    rows = []
    for z, x, y, w, h in [
        (-47, 29, -3, 4, 9), (-43, 30, -3, 9, 17), (-33, 32, -3, 13, 23),
        (-21, 34, -2, 14.5, 24), (-10, 35, -1, 16, 25), (3, 35, 0, 16, 26),
        (16, 36, 1, 17, 27), (29, 37, 2, 18, 27), (39, 39, 1, 19, 25),
        (50, 43, -2, 21, 24), (58, 49, -4, 23, 21), (67, 54, -9, 16, 14)]:
        rows.append(([V((x+cos(a)*w, y+sin(a)*h, z)) for a in angles(24)],
                     blend('PalmR', 'WristR', min(1, max(0, (z-19)/35)))))
    loft(rows, weave)
    for i, (name, z, r, curl) in enumerate([
        ('Index', -33, 11, 12), ('Middle', -10, 11.5, 16), ('Ring', 12, 10.6, 14), ('Little', 32, 9.4, 7)
    ]):
        digit('R', name, [(32, -10, z), (6, -30, z-1), (-23, -20, z-1), (-27, curl, z+1)],
              [r*1.19, r, r*.99, r*.92], -Z)
    digit('R', 'Thumb', [(34, 10, 38), (22, 24, 8), (8, 38, -18), (0, 36.5, -52)],
          [21, 17, 13.8, 11.8], -X)
    # Flexible gusset joins the thumb saddle to the heel without crossing the barrel.
    tube([(34, 10, -12), (32, 14, 9), (30, 13, 27), (36, 9, 45), (45, 4, 55)],
         [11, 14.5, 17, 15, 10], grip, 'PalmR', 18)
    # Last the glove around the barrel. Keep the inner lining clear of the neck,
    # grip ribs and battery cap. Blend the compression over the next 3 mm of rubber.
    for v in verts:
        z = -v.y * 1000
        if z > 62:
            continue
        radius = 21.7 if z >= 43 else 20.4 if z < -40 else 19.35
        r = sqrt(v.x*v.x + v.z*v.z)*1000
        if r < radius + 3:
            scale = (radius + 3*(max(0, r-radius)/3)**2)/r
            v.x *= scale
            v.z *= scale
    torch()


def left():
    sleeve('L', V((0, 0, 0)), Z)
    rows = []
    for z, x, y, w, h in [(-98, 5, -1, 24, 8), (-92, 3, 0, 36, 13),
                          (-82, 1, 0, 43, 17), (-71, 0, 0, 46, 18),
                          (-56, 0, 0, 45, 20), (-41, 1, 0, 43, 22),
                          (-26, 1, 0, 39, 22), (-11, 0, 0, 35, 21), (4, 0, 0, 32, 21)]:
        rows.append(([V((x+cos(a)*w, y+sin(a)*h - 4*cos(a)**2, z)) for a in angles(24)],
                     blend('WristL', 'PalmL', min(1, max(0, -z/45)))))
    loft(rows, lambda k, j: weave if 0 <= j < 12 else rubber)
    for i, (name, x, z, length, spread, r) in enumerate([
        ('Index', 32, -84, 79, 10, 10.6), ('Middle', 10, -88, 85, 2, 11),
        ('Ring', -12, -83, 79, -7, 10.3), ('Little', -32, -74, 65, -15, 9.3)
    ]):
        digit('L', name, [(x, -2, z), (x+spread*.46, -4, z-.44*length),
                          (x+spread*.81, -10-i*2, z-.75*length), (x+spread, -22-4*i, z-length)],
              [r*1.12, r, r*.91, r*.87], -X)
        block((x, 14.5-3*(x/33)**2, z+9), (X, -Z, Y), (16, 22, 7), rubber, 'PalmL', 3.4)
    digit('L', 'Thumb', [(24, -6, -26), (46, -12, -50), (64, -24, -74), (74, -44, -97)],
          [19, 16, 13, 11.5], -X)
    block((0, 19.6, -43), (X, -Z, Y), (51, 34, 6), rubber, 'PalmL', 3)
    for z in [-52, -44, -36]:
        for s in [-1, 1]:
            block((s*10, 22.7, z), (X*.96+Z*(s*.28), -Z*.96+X*(s*.28), Y),
                  (21, 3.8, 2.1), trim if z == -36 else grip, 'PalmL', 1)


def occlusion(mesh):
    """Bake contact shadows into vertex colors in the relaxed pose."""
    tree = BVHTree.FromPolygons(verts, faces)
    samples = []
    for i in range(32):
        y = (i+.5)/16-1
        samples.append(V((sqrt(1-y*y)*cos(i*2.39996), y, sqrt(1-y*y)*sin(i*2.39996))))
    ao = mesh.color_attributes.new(name='Contact', type='BYTE_COLOR', domain='POINT')
    for i, vertex in enumerate(mesh.vertices):
        normal = vertex.normal
        origin = vertex.co + normal*.00025
        shade = 0
        for ray in samples:
            dot = ray.dot(normal)
            if dot <= 0:
                continue
            distance = tree.ray_cast(origin, ray, .036)[3]
            if distance is not None:
                shade += dot*(1-distance/.036)
        ao.data[i].color = (max(.23, 1-.097*shade),)*3 + (1,)


for side, make in [('R', right), ('L', left)]:
    offset = V((0, 0, 0)) if side == 'R' else V((-240, 0, 0))
    verts, weights, faces, colors = [], [], [], []
    make()
    name = "Glove" + side
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(verts, [], faces)
    mesh.update()
    palette = list(dict.fromkeys(colors))
    for color in palette:
        mesh.materials.append(bpy.data.materials.get(color) or material(color))
    for face, color in zip(mesh.polygons, colors):
        face.material_index = palette.index(color)
        face.use_smooth = len(face.vertices) == 4
    occlusion(mesh)
    obj = bpy.data.objects.new(name, mesh)
    scene.collection.objects.link(obj)
    meshes.append(obj)
    for i, mix in enumerate(weights):
        for name, weight in mix.items():
            if weight:
                group = obj.vertex_groups.get(name) or obj.vertex_groups.new(name=name)
                group.add([i], weight, 'REPLACE')

rig = bpy.data.armatures.new("FirstPerson")
arm = bpy.data.objects.new("FirstPerson", rig)
scene.collection.objects.link(arm)
bpy.context.view_layer.objects.active = arm
bpy.ops.object.mode_set(mode="EDIT")
for name, (parent, head, tail) in bones.items():
    bone = rig.edit_bones.new(name)
    bone.head, bone.tail = head, tail
    if parent:
        bone.parent = rig.edit_bones[parent]
bpy.ops.object.mode_set(mode="OBJECT")
for obj in meshes:
    obj.parent = arm
    obj.modifiers.new("Glove skin", 'ARMATURE').object = arm
rig.display_type = 'STICK'
scene.unit_settings.length_unit = 'MILLIMETERS'
for area in bpy.context.screen.areas:
    if area.type == 'VIEW_3D':
        area.spaces.active.clip_start = .001
        area.spaces.active.region_3d.view_distance = .58
        area.spaces.active.shading.color_type = 'MATERIAL'
bpy.ops.export_scene.gltf(filepath=str(out / "FirstPerson.glb"), export_format='GLB',
                          export_vertex_color='ACTIVE', export_animations=False)
bpy.ops.wm.save_as_mainfile(filepath=str(out / "FirstPerson.blend"), compress=True)
