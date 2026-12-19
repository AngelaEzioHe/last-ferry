"""Small-prop workshop. Dimensions and rotations in game space (+Y up, +Z forward).
One editable mesh per assembly. Linked objects share geometry in both BLEND and GLB.
"""

from math import cos, sin, pi
from pathlib import Path
import bpy
from mathutils import Euler, Matrix, Vector

# Name prefix, metalness and roughness are also used by the realtime finish shader.
FINISH = {
    "Metal": (0.85, 0.28),
    "Resin": (0, 0.46),
    "Paper": (0, 0.91),
    "Enamel": (0.16, 0.52),
    "Glass": (0.05, 0.12),
    "Tile": (0.03, 0.31),
    "Wall": (0, 0.86),
    "Concrete": (0, 0.79),
    "Asphalt": (0, 0.88),
    "Wood": (0, 0.68),
    "Plaster": (0, 0.93),
    "Ink": (0, 0.64),
    "L": (0, 0.32),
}
AXES = Matrix(((1, 0, 0), (0, 0, -1), (0, 1, 0)))


def material(code):
    if code in bpy.data.materials:
        return bpy.data.materials[code]
    metal, rough = next(v for k, v in FINISH.items() if code.startswith(k))
    m = bpy.data.materials.new(code)
    m.diffuse_color = [(c / 255) ** 2.2 for c in bytes.fromhex(code[-6:])] + [1]
    m.metallic, m.roughness = metal, rough
    m.use_nodes = True
    inputs = m.node_tree.nodes["Principled BSDF"].inputs
    inputs["Base Color"].default_value = m.diffuse_color
    inputs["Metallic"].default_value = metal
    inputs["Roughness"].default_value = rough
    if code.startswith("Glass"):
        inputs["Alpha"].default_value = 0.24
    if code.startswith("L"):
        inputs["Emission Color"].default_value = m.diffuse_color
        inputs["Emission Strength"].default_value = 2.5
    return m


def ink(name, lit=False):
    return ("LInk" if lit else "Ink") + name + "f8eed7"


class Library:
    def __init__(self, name, origin):
        bpy.ops.wm.read_factory_settings(use_empty=True)
        self.origin = Vector(origin)
        self.root = bpy.data.objects.new(name, None)
        bpy.context.scene.collection.objects.link(self.root)
        self.collections = {}
        bpy.context.scene.unit_settings.system = "METRIC"

    def place(self, part, p, yaw=0, tilt=0, roll=0, scale=1):
        group = part.name.split("_")[0]
        if group not in self.collections:
            self.collections[group] = bpy.data.collections.new(group)
            bpy.context.scene.collection.children.link(self.collections[group])
        obj = bpy.data.objects.new(part.name, part.data())
        self.collections[group].objects.link(obj)
        obj.parent = self.root
        obj.location = AXES @ (Vector(p) - self.origin)
        obj.rotation_euler = (
            AXES @ Euler((tilt, yaw, roll), "ZXY").to_matrix() @ AXES.transposed()
        ).to_euler()
        obj.scale = (scale,) * 3
        return obj

    def export(self, target):
        out = Path(target).resolve()
        out.mkdir(exist_ok=True, parents=True)
        stem = out / self.root.name
        bpy.ops.wm.save_as_mainfile(filepath=str(stem) + ".blend", compress=True)
        bpy.ops.export_scene.gltf(
            filepath=str(stem) + ".glb",
            export_format="GLB",
            export_yup=True,
            export_animations=False,
            export_texcoords=True,
        )
        print("Assemblies", len(bpy.data.meshes), "instances", len(bpy.data.objects) - 1)


class Part:
    def __init__(self, name):
        self.name = name
        self.vertices, self.faces, self.slots, self.uvs, self.palette = [], [], [], [], []
        self.mesh = None

    def data(self):
        if self.mesh:
            return self.mesh
        mesh = self.mesh = bpy.data.meshes.new(self.name)
        mesh.from_pydata(self.vertices, [], self.faces)
        for code in self.palette:
            mesh.materials.append(material(code))
        mesh.polygons.foreach_set("material_index", self.slots)
        uv = mesh.uv_layers.new()
        uv.data.foreach_set("uv", self.uvs)
        mesh.update()
        return mesh

    def add(self, points, faces, code, uv=None):
        offset = len(self.vertices)
        self.vertices.extend(AXES @ Vector(p) for p in points)
        if code not in self.palette:
            self.palette.append(code)
        for face in faces:
            self.faces.append(tuple(offset + i for i in face))
            self.slots.append(self.palette.index(code))
            self.uvs.extend(uv or [0.0] * (len(face) * 2))

    def quad(self, points, code, u=0, v=0, U=1, V=1):
        self.add(points, [(0, 1, 2, 3)], code, [u, v, U, v, U, V, u, V])

    def panel(self, x, y, z, w, h, code, angle=0, curl=0, slices=1):
        # Flexible printed sheet with a lifted lower edge and slight twist.
        def corner(i, j):
            a = (i - 0.5) * w
            return (
                x + a * cos(angle),
                y + h * (j - 0.5),
                z - a * sin(angle) + curl * ((1 - j) ** 5 + 0.27 * sin(j * 8 + i * 3)),
            )

        for k in range(slices):
            a, b = k / slices, (k + 1) / slices
            self.quad([corner(0, a), corner(1, a), corner(1, b), corner(0, b)], code, 0, a, 1, b)

    def box(self, x, y, z, w, h, d, code, angles=None):
        r = Euler(angles).to_matrix() if angles else Matrix.Identity(3)
        pts = [
            Vector((x, y, z)) + r @ Vector((i * w / 2, j * h / 2, k * d / 2))
            for k in (-1, 1)
            for j in (-1, 1)
            for i in (-1, 1)
        ]
        self.add(
            pts, [(0, 2, 3, 1), (4, 5, 7, 6), (0, 4, 6, 2), (1, 3, 7, 5), (0, 1, 5, 4), (2, 6, 7, 3)], code
        )

    def tube(self, a, b, radius, code, n=8, top=None):
        d = (Vector(b) - Vector(a)).normalized()
        u = d.orthogonal().normalized()
        v = d.cross(u)
        pts = [
            Vector(p) + r * (cos(i * 2 * pi / n) * u + sin(i * 2 * pi / n) * v)
            for p, r in [(a, radius), (b, top or radius)]
            for i in range(n)
        ]
        self.add(
            pts,
            [tuple(reversed(range(n))), tuple(range(n, n * 2))]
            + [(i, (i + 1) % n, (i + 1) % n + n, i + n) for i in range(n)],
            code,
        )

    def pipe(self, path, radius, code, n=7):
        for a, b in zip(path, path[1:]):
            self.tube(a, b, radius, code, n)

    def lathe(self, rings, sides=12):
        def point(y, r, i):
            angle = 2 * pi * (i / sides - 0.5)
            return (sin(angle) * r, y, cos(angle) * r)

        y, r, code = rings[0]
        self.add([point(y, r, i) for i in range(sides)], [tuple(reversed(range(sides)))], code)
        for (y, r, _), (Y, R, c) in zip(rings, rings[1:]):
            for i in range(sides):
                self.quad(
                    [point(y, r, i), point(y, r, i + 1), point(Y, R, i + 1), point(Y, R, i)],
                    c,
                    i / sides,
                    0,
                    (i + 1) / sides,
                    1,
                )
        y, r, code = rings[-1]
        self.add([point(y, r, i) for i in range(sides)], [tuple(range(sides))], code)
