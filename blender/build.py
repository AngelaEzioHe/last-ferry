"""Last Ferry model workshop. Run with Blender in background, from any working directory.
Artists' coordinates below are metres in game space, +Y up, fronts toward +Z.
"""

import bpy, math, random, os, sys
from mathutils import Vector, Euler, Matrix
from math import sin, cos, pi
from pathlib import Path

root = Path(__file__).resolve().parents[1]
args = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
infected_names = ("Deckhand", "Sprinter", "Rigger", "Listener", "Bloom")
if args and (
    len(args) not in (2, 3) or args[0] != "--infected"
    or (len(args) == 3 and args[2] not in infected_names)
):
    raise SystemExit("Usage: blender -b -P blender/build.py -- --infected <candidate-directory> [character]")
candidate = Path(args[1]).resolve() if args else None
if candidate in {root / "blender", root / "public" / "models"}:
    raise SystemExit("Choose a separate candidate directory")
out = candidate if candidate else root / "public" / "models"
out.mkdir(parents=True, exist_ok=True)
if candidate:
    bpy.ops.wm.open_mainfile(filepath=str(root / "blender" / "Harbor.blend"))
else:
    bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.context.preferences.filepaths.save_version = 0
random.seed(23)
R = random.uniform
iron = "334048"
ink = "141e24"
rust = "86482d"
steel = "838f91"
chrome = "b0b5aa"
red = "aa3926"
white = "c7cab8"
gold = "e39c29"
glass = "102330"
rubber = "15191b"
lamp = "Lffdf9d"
hot = "Lff421a"
cool = "Lcef5ff"
amber = "Lff9f32"
mats = {m.name: m for m in bpy.data.materials} if candidate else {}


def material(c):
    if c in mats:
        return mats[c]
    m = bpy.data.materials.new(c)
    m.diffuse_color = [(v / 255) ** 2.2 for v in bytes.fromhex(c[-6:])] + [1]
    m.roughness = 0.46
    # Blender's glTF exporter reads node inputs separately from viewport colour.
    m.use_nodes = True
    p = m.node_tree.nodes.get("Principled BSDF")
    p.inputs["Base Color"].default_value = m.diffuse_color
    p.inputs["Roughness"].default_value = 0.46
    if c in {steel, chrome, iron, gold}:
        p.inputs["Metallic"].default_value = 0.38
    if c[0] == "L":
        p.inputs["Emission Color"].default_value = m.diffuse_color
        p.inputs["Emission Strength"].default_value = 4
    mats[c] = m
    return m


def pt(v):
    return (v[0], -v[2], v[1])


def start(name):
    global group, parts
    if candidate:
        group = bpy.data.collections[name]
    else:
        group = bpy.data.collections.new(name)
        bpy.context.scene.collection.children.link(group)
    parts = []
    part(name)


def part(name, origin=(0, 0, 0), parent=None):
    global current
    current = [name, origin, parent, [], [], [], [], {}]
    parts.append(current)
    return current


def add(v, f, c, smooth=False):
    n = len(current[3])
    current[3].extend([pt(p) for p in v])
    current[4].extend([tuple(i + n for i in face) for face in f])
    current[5].extend([c] * len(f))
    current[6].extend([smooth] * len(f))


def finish(pos=(0, 0, 0), bevel=0):
    bpy.ops.object.select_all(action="DESELECT")
    objs = {}
    for name, o, par, v, f, colors, sm, paint in parts:
        mesh = bpy.data.meshes.new(name)
        mesh.from_pydata(v, [], f)
        if candidate:
            obj = group.objects[name]
            old = obj.data
            obj.data = mesh
            if not old.users:
                bpy.data.meshes.remove(old)
                mesh.name = name
        else:
            obj = bpy.data.objects.new(name, mesh)
            group.objects.link(obj)
        objs[name] = obj
        if par:
            obj.parent = objs[par]
        if not candidate or par:
            obj.location = pt(o)
        palette = list(dict.fromkeys(colors))
        for c in palette:
            mesh.materials.append(material(c))
        mesh.polygons.foreach_set("material_index", [palette.index(c) for c in colors])
        mesh.polygons.foreach_set("use_smooth", sm)
        if paint:
            color = mesh.color_attributes.new(name="Paint", type="BYTE_COLOR", domain="POINT")
            for index, item in enumerate(color.data):
                item.color = (*paint.get(index, (1, 1, 1)), 1)
        mesh.update()
        if bevel and name == group.name:
            mod = obj.modifiers.new("Rolled edges", "BEVEL")
            mod.width = bevel
            mod.segments = 2
            mod.limit_method = "ANGLE"
            mod.use_clamp_overlap = False
            mod.harden_normals = True
            obj.modifiers.new("Plate normals", "WEIGHTED_NORMAL")
        obj.select_set(True)
    origin = objs[group.name]
    placement = origin.matrix_basis.copy() if candidate else None
    origin.matrix_basis = Matrix.Identity(4)
    try:
        bpy.ops.export_scene.gltf(
            filepath=str(out / (group.name + ".glb")),
            use_selection=True,
            export_format="GLB",
            export_apply=True,
            export_yup=True,
            export_texcoords=False,
            export_animations=False,
            export_vertex_color="ACTIVE",
        )
    finally:
        if candidate:
            origin.matrix_basis = placement
        else:
            origin.location = pt(pos)


def box(p, d, c, r=None):
    a, b, h = [x * 0.5 for x in d]
    m = Euler(r).to_matrix() if r else Matrix.Identity(3)
    v = [Vector(p) + m @ Vector((x, y, z)) for z in (-h, h) for y in (-b, b) for x in (-a, a)]
    add(v, [(0, 2, 3, 1), (4, 5, 7, 6), (0, 4, 6, 2), (1, 3, 7, 5), (0, 1, 5, 4), (2, 6, 7, 3)], c)


def bar(a, b, t, c, w=None):
    d = Vector(b) - Vector(a)
    box((Vector(a) + Vector(b)) / 2, (t, w or t, d.length), c, d.to_track_quat("Z", "Y").to_euler())


def cyl(a, b, r, c, n=10, r2=None):
    d = (Vector(b) - Vector(a)).normalized()
    u = d.orthogonal().normalized()
    v = d.cross(u)
    verts = [
        Vector(p) + (u * cos(i * 2 * pi / n) + v * sin(i * 2 * pi / n)) * rad
        for p, rad in [(a, r), (b, r if r2 == None else r2)]
        for i in range(n)
    ]
    add(verts, [(i, (i + 1) % n, (i + 1) % n + n, i + n) for i in range(n)], c, True)
    add(verts, [list(reversed(range(n))), list(range(n, 2 * n))], c)


def pipe(path, r, c, n=8):
    for a, b in zip(path, path[1:]):
        cyl(a, b, r, c, n)


def loft(rows, c, n=16, noise=0, smooth=True):
    vs = []
    for y, x, z, a, b in rows:
        for i in range(n):
            u = i * 2 * pi / n
            vs.append((x + a * cos(u) * R(1 - noise, 1 + noise), y, z + b * sin(u) * R(1 - noise, 1 + noise)))
    fs = []
    for k in range(len(rows) - 1):
        for i in range(n):
            a = k * n + i
            b = k * n + (i + 1) % n
            fs.append((a, a + n, b + n, b))
    add(vs, fs + [list(range(n)), list(reversed(range(len(vs) - n, len(vs))))], c, smooth)


def ball(p, d, c, n=12):
    x, y, z = p
    a, b, h = d
    loft(
        [(y + b * sin(t), x, z, a * cos(t), h * cos(t)) for t in [-1.56, -1.1, -0.58, 0, 0.58, 1.1, 1.56]], c, n
    )


def rail(a, b, y, z, c=steel):
    for h in (0.48, 0.98):
        cyl((a, y + h, z), (b, y + h, z), 0.034, c)
    for i in range(math.ceil((b - a) / 1.6) + 1):
        x = a + (b - a) * i / math.ceil((b - a) / 1.6)
        cyl((x, y, z), (x, y + 1, z), 0.033, c)


def module(name):
    file = root / "blender" / name
    exec(compile(file.read_text(), str(file), "exec"), globals())


def infected():
    global variant, costume
    module("infected_skin.py")
    for variant, costume in enumerate(infected_names):
        if len(args) < 3 or args[2] == costume:
            module("infected.py")


if candidate:
    infected()
    bpy.ops.wm.save_as_mainfile(filepath=str(out / "Harbor.blend"), compress=True)
    raise SystemExit


# ISO cargo box. A material prefix marks surfaces which accept fleet paint.
start("Freight")
paint = "P94472b"
box((0, 1.32, 0), (2.34, 2.48, 11.94), paint)
for s in [-1, 1]:
    for i in range(40):
        z = -5.85 + i * 0.30
        box((1.185 * s, 1.32, z), (0.065, 2.38, 0.146), paint)
        for t in [-1, 1]:
            box((1.19 * s, 1.32, z + t * 0.088), (0.024, 2.38, 0.058), paint, (0, s * t * 0.85, 0))
    for y in [0.09, 2.56]:
        box((1.18 * s, y, 0), (0.12, 0.17, 12.1), paint)
    for t in [-1, 1]:
        box((s * 1.15, 1.32, t * 5.97), (0.17, 2.62, 0.17), paint)
        for y in [0.10, 2.55]:
            box((s * 1.15, y, t * 5.97), (0.19, 0.20, 0.20), iron)
            box((s * 1.15, y, t * 6.08), (0.09, 0.07, 0.012), ink)
        box((s * 0.55, 1.32, t * 5.99), (1.07, 2.40, 0.09), paint)
        for i in range(4):
            box((s * 0.55, 0.46 + i * 0.55, t * 6.04), (0.96, 0.32, 0.06), paint)
        for x in [0.27, 0.85]:
            cyl((s * x, 0.1, t * 6.117), (s * x, 2.55, t * 6.117), 0.031, steel)
            for y in [0.23, 0.8, 1.89, 2.4]:
                box((s * x, y, t * 6.12), (0.112, 0.08, 0.092), iron)
            box((s * (x - 0.09), 1.0, t * 6.15), (0.32, 0.054, 0.05), chrome)
        for y in [0.32, 1.3, 2.3]:
            box((s * 1.05, y, t * 6.1), (0.24, 0.094, 0.094), steel)
        box((s * 0.55, 2.23, t * 6.08), (0.35, 0.08, 0.01), white)
        box((s * 0.55, 1.56, t * 6.08), (0.24, 0.22, 0.01), gold, (0, 0, 0.785))
    box((0, 2.56, s * 6), (2.23, 0.15, 0.13), paint)
finish((-6, 0, 0))

start("Diesel")
box((0, 0.2, 0), (2.28, 0.31, 1.27), ink)
box((0, 0.92, 0), (2.19, 1.18, 1.2), gold)
box((0, 1.54, 0), (2.26, 0.12, 1.28), iron)
for s in [-1, 1]:
    box((0.5, 0.97, s * 0.616), (0.89, 0.88, 0.04), iron)
    for j in range(12):
        box((0.5, 0.59 + j * 0.068, s * 0.655), (0.84, 0.037, 0.06), steel, (s * 0.34, 0, 0))
    box((-0.5, 0.97, s * 0.616), (0.91, 0.94, 0.055), "464f4a")
    box((-0.5, 1.18, s * 0.66), (0.78, 0.39, 0.06), ink)
    for x in [-0.71, -0.46, -0.21]:
        cyl((x, 1.2, s * 0.68), (x, 1.2, s * 0.72), 0.09, chrome, 20)
        bar((x, 1.2, s * 0.73), (x + 0.04, 1.25, s * 0.73), 0.012, ink)
        cyl((x, 0.86, s * 0.65), (x, 0.86, s * 0.73), 0.05, red if x == -0.71 else gold)
    for x in [-1.125, 1.125]:
        pipe(
            [(x, 0.05, s * 0.68), (x, 1.58, s * 0.68), (x * 0.92, 1.71, s * 0.68), (0, 1.71, s * 0.68)],
            0.048,
            steel,
        )
        if x > 0:
            box((x, 0.9, s * 0.32), (0.07, 0.8, 0.46), iron)
            for j in range(7):
                box((x + 0.045, 0.62 + j * 0.095, s * 0.32), (0.06, 0.03, 0.4), ink)
    pipe(
        [
            (-0.4, 0.64, 0.68 * s),
            (-0.46, 0.3, 0.82 * s),
            (-0.65, 0.05, 0.92 * s),
            (-1.43, 0.05, 0.94 * s),
            (-1.8, 0.05, 0.7 * s),
            (-2.05, 0.05, 0.3 * s),
            (-2.65, 0.05, 0.4 * s),
        ],
        0.045,
        rubber,
    )
for x in [-1.13, 1.13]:
    cyl((x, 1.71, -0.68), (x, 1.71, 0.68), 0.045, steel)
cyl((0.74, 1.6, 0), (0.74, 2.07, 0), 0.084, ink)
cyl((0.74, 1.76, 0), (0.74, 1.99, 0), 0.13, rust)
cyl((-0.75, 1.6, 0), (-0.75, 1.73, 0), 0.16, ink)
part("Beacon", (-0.75, 1.73, 0), "Diesel")
cyl((0, 0, 0), (0, 0.24, 0), 0.107, hot, 24, 0.086)
ball((0, 0.24, 0), (0.087, 0.04, 0.087), hot)
part("Switch", (-0.49, 0.61, 0.7), "Diesel")
for x in [-0.12, 0.12]:
    cyl((x, 0, 0), (x, 0.18, 0.18), 0.017, steel)
cyl((-0.16, 0.18, 0.18), (0.16, 0.18, 0.18), 0.046, red)
finish((0, 0, 6), 0.012)

start("Hauler")
box((0, 0.75, 0), (2.19, 0.45, 7.45), ink)
for s in [-1, 1]:
    for z in (-2.88, -1.54, 2.44):

        def axle(a, b, r, c):
            cyl((a * s, 0.599, z), (b * s, 0.599, z), r, c, 28)

        axle(0.76, 1.28, 0.583, rubber)
        for i in range(3):
            axle(0.8 + i * 0.17, 0.92 + i * 0.17, 0.602, "202226")
        axle(1.27, 1.303, 0.38, iron)
        axle(1.30, 1.34, 0.25, steel)
        axle(1.33, 1.39, 0.14, ink)
        for i in range(8):
            t = i * pi / 4
            cyl(
                (s * 1.34, 0.6 + 0.2 * sin(t), z + 0.2 * cos(t)),
                (s * 1.38, 0.6 + 0.2 * sin(t), z + 0.2 * cos(t)),
                0.027,
                chrome,
                6,
            )
    cyl((s, 0.76, -0.65), (s, 0.76, 1.29), 0.31, steel, 20)
    for z in [-0.43, 1.03]:
        cyl((s, 0.76, z), (s, 0.76, z + 0.08), 0.327, iron)
    for y in [0.55, 0.81, 1.07]:
        box((1.178 * s, y, 3.25), (0.32, 0.084, 0.55), steel)
box((0, 1.67, 2.57), (2.43, 1.02, 2.26), white)
box((0, 2.68, 2.5), (2.32, 1.12, 2.08), glass)
box((0, 3.32, 2.46), (2.47, 0.28, 2.32), white)
box((0, 3.17, 3.64), (2.48, 0.118, 0.33), iron, (0.15, 0, 0))
box((0, 2.68, 3.593), (2.22, 1, 0.042), glass, (-0.105, 0, 0))
for s in [-1, 1]:
    box((1.15 * s, 2.7, 3.52), (0.115, 1.16, 0.17), white, (-0.105, 0, 0))
    box((1.15 * s, 2.67, 1.8), (0.1, 1.1, 0.67), white)
    box((1.2 * s, 1.8, 2.75), (0.064, 0.103, 1.8), red)
    box((1.24 * s, 1.99, 2.12), (0.04, 0.05, 0.25), ink)
    bar((s * 0.98, 2.21, 3.682), (s * 0.22, 2.46, 3.658), 0.027, ink)
    pipe(
        [(s * 1.15, 3.2, 3.26), (s * 1.51, 3.2, 3.26), (s * 1.51, 2.16, 3.26), (s * 1.15, 2.16, 3.26)],
        0.035,
        iron,
    )
    box((s * 1.51, 2.71, 3.26), (0.21, 0.54, 0.178), rubber)
    box((s * 1, 1.35, 3.73), (0.42, 0.22, 0.16), ink)
    for x in [0.91, 1.09]:
        cyl((s * x, 1.35, 3.78), (s * x, 1.35, 3.829), 0.083, lamp, 20)
    box((s * 1.12, 1.56, 3.718), (0.16, 0.102, 0.088), amber)
    box((s * 0.97, 0.764, -3.73), (0.34, 0.125, 0.068), hot)
    cyl((s * 0.84, 3.45, 2.5), (s * 0.84, 3.64, 2.5), 0.11, amber)
box((0, 0.96, 3.74), (2.5, 0.39, 0.28), iron)
box((0, 0.96, 3.89), (0.53, 0.14, 0.02), gold)
box((0, 1.63, 3.71), (1.54, 0.86, 0.12), rubber)
for j in range(7):
    box((0, 1.29 + j * 0.105, 3.78), (1.5, 0.047, 0.05), steel)
box((0, 1.8, 3.82), (0.21, 0.21, 0.051), chrome, (0, 0, 0.785))
box((0, 1.24, -1.26), (2.6, 0.25, 5.46), iron)
box((0, 2.51, -1.28), (2.5, 2.4, 5.26), "435452")
for s in [-1, 1]:
    for i in range(12):
        box((s * 1.246, 2.5, -3.85 + i * 0.467), (0.058, 2.38, 0.079), iron)
    for y in [1.38, 3.69]:
        box((s * 1.24, y, -1.28), (0.097, 0.1, 5.33), steel)
finish((5, 0, 1), 0.015)

# Coastal roll-on/roll-off ferry
start("Meridian")


def hull(bottom, top, w, c):
    vertices = []
    for y, a in [(bottom, 0), (top, 1)]:
        points = [
            (-16, w * 0.82),
            (-15, w),
            (9, w),
            (13, w * 0.74),
            (16 + a * 1.2, w * 0.35),
            (17 + a * 1.2, 0.07),
        ]
        for x, z in points + [(x, -z) for x, z in reversed(points)]:
            vertices.append((x, y, z))
    add(
        vertices,
        [list(range(11, -1, -1)), list(range(12, 24))]
        + [(i, (i + 1) % 12, 12 + (i + 1) % 12, 12 + i) for i in range(12)],
        c,
    )


hull(-2.7, 1.79, 4.58, "233643")
hull(1.79, 2.12, 4.6, "ae3828")
hull(2.12, 3.1, 4.65, white)
for j in range(3):
    y = 3.1 + 2.24 * j
    length = [25, 22.5, 8][j]
    x = [-1, 0, 6.1][j]
    box((x, y + 1, 0), (length, 2.1, 7.6), white)
    box((x, y + 2.14, 0), (length + 0.96, 0.23, 9.04), white)
    for s in [-1, 1]:
        z = s * 3.844
        box((x, y + 1.25, z), (length - 0.12, 1.11, 0.12), iron)
        for i in range(int(length)):
            xx = x - length * 0.5 + i + 1
            color = random.choice([lamp, lamp, lamp, amber, "Lffc868", "774328", glass])
            box((xx, y + 1.24, z + s * 0.072), (0.81, 0.89, 0.041), color)
            if i % 3 == 0:
                box((xx, y + 1.24, z + s * 0.1), (0.024, 0.89, 0.018), iron)
        rail(x - length / 2, x + length / 2, y, s * 4.39, white)
        for i in range(0, int(length), 4):
            xx = x - length / 2 + i + 0.48
            box((xx, y + 1.12, s * 4.39), (0.092, 2.22, 0.088), white)
            box((xx, y + 1.95, s * 4.41), (0.24, 0.099, 0.2), lamp)
        for i in range(6):
            box((x + length * 0.5 * s, y + 1.18, i * 1.17 - 2.9), (0.108, 1.01, 1), lamp if i != 2 else glass)
for s in [-1, 1]:
    for i in range(22):
        x = i * 1.07 - 14
        cyl((x, 2.6, s * 4.63), (x, 2.6, s * 4.69), 0.184, iron, 14)
        if i % 5 != 0:
            cyl((x, 2.6, s * 4.69), (x, 2.6, s * 4.71), 0.129, lamp, 14)
    for x in [-13, -9, -5, 0, 4, 8]:
        cyl((x, 1.11, s * 4.48), (x, 1.11, s * 4.83), 0.57, rubber, 16)
        cyl((x, 1.11, s * 4.8), (x, 1.11, s * 4.85), 0.29, iron)
    for x in [-9, -4]:
        ball((x, 7.98, s * 3.9), (1.93, 0.55, 0.762), red)
        ball((x, 8.22, s * 3.9), (1.75, 0.34, 0.64), white)
        for k in [-1, 1]:
            bar((x + k * 1.48, 7.6, s * 3.9), (x + k * 1.48, 9.08, s * 3.17), 0.109, steel)
    for x in [-14, 14]:
        cyl((x, 3, 0), (x, 8.46, 0), 0.085, white)
        ball((x, 8.46, 0), (0.124, 0.124, 0.124), hot)
    box((6.2, 9.01, 4.43 * s), (8.9, 1.75, 0.087), glass)
    for i in range(9):
        box((2.22 + i, 9.13, 4.48 * s), (0.86, 1, 0.05), lamp if i % 4 else "Lffa753")
    box((6.2, 9.88, s * 4.45), (9.5, 0.24, 1.16), white)
for i in range(2):
    x = -7 + i * 2.3
    for y, h, c in [(7.6, 1.5, white), (9.1, 1.5, red), (10.6, 0.55, ink)]:
        cyl((x, y, 0), (x - 0.12, y + h, 0), 1, c, 24)
for x in [3, 8]:
    cyl((x, 9.9, 0), (x, 14, 0), 0.12, steel, 10, 0.046)
    for j in range(3):
        box((x, 11.4 + j, 0), (2.2 - j * 0.41, 0.103, 0.14), white)
    ball((x, 14, 0), (0.104, 0.13, 0.104), hot)
    for s in [-1, 1]:
        bar((x, 13, 0), (x + s * 1.27, 10, 2 * s), 0.029, iron)
finish((0, 0, -17))

start("Derrick")
for s in [-1, 1]:
    for t in [-1, 1]:
        bar((4 * s, 0, 3 * t), (1.38 * s, 8.6, 1.38 * t), 0.66, rust)
        box((4 * s, 0.47, 3 * t), (1.6, 0.94, 1.38), iron)
        bar((3.4 * s, 1.5, 2.8 * t), (-2 * s, 7.5, 1.66 * t), 0.2, iron)
    bar((-3.5, 2.74, 2.5 * s), (3.5, 2.74, 2.5 * s), 0.31, rust)
    rail(-3.9, 4.8, 9.15, 2.66 * s)
cyl((0, 7.98, 0), (0, 9, 0), 2.17, iron, 20)
box((0, 9, 0), (10, 0.53, 5.62), rust)
box((-2, 10.3, 0), (5, 2.78, 4.23), "714939")
for s in [-1, 1]:
    for i in range(10):
        box((-3.8 + i * 0.32, 10.12, s * 2.135), (0.13, 1.44, 0.09), iron)
    box((2.17, 10.48, s * 1.67), (2.24, 2.5, 1.69), gold)
    box((2.17, 10.72, s * 1.7), (2.32, 1.18, 1.75), glass)
    for x in [1.2, 3.16]:
        box((x, 10.72, s * 2.56), (0.09, 1.22, 0.09), iron)
    for x in [-2.2, 2.2]:
        bar((x, 9, s * 1.42), (-1, 20, 0.76 * s), 0.29, rust)
    for j in range(8):
        t = j / 8
        bar(
            (-2.2 + 1.2 * t, 9 + t * 11, s * (1.42 - 0.66 * t)),
            (2.2 - 3.2 * t, 9 + t * 11, s * (1.42 - 0.66 * t)),
            0.121,
            iron,
        )
    for y in [0, 1.26]:
        bar((2, 10 + y, 0.66 * s), (19, 17.33 + y, 0.66 * s), 0.206, rust)
    for j in range(17):
        bar(
            (2 + j, 10 + j * 0.431 + (j % 2) * 1.26, 0.66 * s),
            (3 + j, 10 + (j + 1) * 0.431 + (1 - j % 2) * 1.26, 0.66 * s),
            0.125,
            rust,
        )
        bar((2 + j, 10 + j * 0.431, -0.66), (2 + j, 10 + j * 0.431, 0.66), 0.098, iron)
    for x, y in [(12, 15.62), (19, 18.57), (-4, 10)]:
        bar((-1, 20, s * 0.76), (x, y, s * 0.66), 0.056, ink)
    bar((19, 18, s * 0.38), (19, 9, 0), 0.041, ink)
    box((3.04, 9.84, 2.566 * s), (0.65, 0.18, 0.14), lamp)
box((19, 8.75, 0), (0.63, 0.84, 0.49), gold)
pipe([(19, 8.35, 0), (19, 7.94, 0), (19.3, 7.82, 0), (19.51, 8, 0)], 0.089, iron)
for x, y in [(-1, 20), (19, 18.7)]:
    ball((x, y, 0), (0.134, 0.145, 0.134), hot)
finish((14, 0, 18))

start("Terminal")
# Broken canopy over ticket booths. Back to the sea wall.
concrete = "727878"
box((0, 2, -2.4), (17, 4, 0.26), concrete)
box((0, 4.41, -0.53), (17.47, 1.26, 4.4), iron)
box((0, 4.45, 1.711), (17.45, 1.06, 0.063), "244559")
for x in [-8.3, -4.15, 0, 4.15, 8.3]:
    box((x, 1.97, 1.44), (0.33, 3.94, 0.34), concrete)
    box((x, 0.46, 1.44), (0.45, 0.92, 0.49), iron)
    bar((x, 3.37, 1.44), (x, 5.41, 4.1), 0.13, iron)
    for j in range(9):
        a = j * 0.218
        b = a + 0.218
        bar((x, 4.86 + sin(a) * 0.76, 1.5 + a * 2.04), (x, 4.86 + sin(b) * 0.76, 1.5 + b * 2.04), 0.11, steel)
        if x < 8 and R(0, 1) > 0.23:
            box(
                (x + 2.075, 4.86 + sin((a + b) * 0.5) * 0.76, 1.5 + (a + b) * 1.02),
                (4.12, 0.067, 0.46),
                iron,
                (-0.35 * cos(a), 0, 0),
            )
for i in range(17):
    x = i - 8
    if i % 4 == 0:
        continue
    box((x, 1.99, 1.391), (0.065, 3.8, 0.063), steel)
    box((x + 0.5, 0.49, 1.391), (1, 0.98, 0.13), concrete)
    for y in [1.02, 3.18]:
        box((x + 0.5, y, 1.391), (1, 0.059, 0.063), steel)
    if i % 3 == 0:
        box((x + 0.5, 2.19, 1.397), (1, 2.28, 0.04), glass)
    else:
        for j in range(5):
            a = x + j * 0.2
            add([(a, 1, 1.4), (a + 0.2, 1, 1.4), (a + 0.033, R(1.12, 1.92), 1.4)], [(0, 1, 2)], "435967")
    if i % 5 == 0:
        box((x, 3.75, -0.1), (1.88, 0.043, 0.221), cool)
for j in range(9):
    x = j * 1.94 - 7.77
    box((x, 5.22, -1.76), (0.82, 0.56, 0.85), steel)
    for k in range(5):
        box((x, 5.05 + 0.076 * k, -1.33), (0.76, 0.046, 0.068), ink)
box((0, 5.59, 5.45), (17.2, 0.21, 0.11), iron)
for i in [-7, 2, 7]:
    cyl((i, 4.95, -2), (i, 7.5, -2), 0.054, steel)
    for j in range(4):
        box((i, 6.4 + 0.31 * j, -2), (1.2 - j * 0.2, 0.035, 0.033), iron)
finish((-24, 0, 3))
bpy.ops.object.select_all(action="DESELECT")


infected()
variant, costume, civilian = 5, "Refugee", True
module("humans.py")
module("costumes.py")
module("districts.py")
module("equipment.py")
# Export a manifest for the offline and HTTP loaders.
import json

(out / "manifest.json").write_text(
    json.dumps(sorted(["FirstPerson", "TideMart"] + [c.name for c in bpy.data.collections if len(c.objects)]), indent=2)
)

bpy.ops.wm.save_as_mainfile(filepath=str(root / "blender" / "Harbor.blend"), compress=True)
