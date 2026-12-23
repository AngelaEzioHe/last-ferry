"""Assemble the infected clothing around the legacy pivots and weight its seams."""

from collections import defaultdict


def smooth_weight(x):
    x = max(0, min(1, x))
    return x * x * (3 - 2 * x)


class InfectedSkin:
    def __init__(self):
        self.vertices = []
        self.faces = []
        self.paint = []
        self.weights = []
        self.origins = {}
        self.offsets = {}
        self.face_offsets = {}
        self.parents = {}
        self.name = costume
        for name, origin, parent, points, faces, colors, smooth, paint in parts:
            name = "Pelvis" if parent is None else name
            parent = "Pelvis" if parent == costume else parent
            self.parents[name] = parent
            self.origins[name] = Vector(pt(origin)) + self.origins.get(
                parent, Vector((0, 0, 0))
            )
            offset = self.offsets[name] = len(self.vertices)
            self.face_offsets[name] = len(self.faces)
            self.vertices.extend(Vector(point) + self.origins[name] for point in points)
            self.faces.extend(
                (tuple(offset + i for i in f), c, sm)
                for f, c, sm in zip(faces, colors, smooth)
            )
            self.paint.extend(paint.get(i, (1, 1, 1)) for i in range(len(points)))
            self.weights.extend({name: 1} for _ in points)

    def shell(self, name):
        v, f, sides, rows = shells[name]
        return self.offsets[name] + v, self.face_offsets[name] + f, sides, rows

    def ring(self, name, row):
        v, _, sides, _ = self.shell(name)
        return list(range(v + row * sides, v + (row + 1) * sides))

    def trim(self, name, row, *, bottom):
        _, f, sides, count = self.shell(name)
        if bottom:
            for i in range(f, f + row * sides):
                self.faces[i] = None
            self.faces[f + (count - 1) * sides] = None
        else:
            for i in range(f + row * sides, f + (count - 1) * sides):
                self.faces[i] = None
            self.faces[f + (count - 1) * sides + 1] = None
        return self.ring(name, row)

    def interpolate_weights(self, a, b, t):
        result = defaultdict(float)
        for source, mix in ((a, 1 - t), (b, t)):
            for bone, influence in source.items():
                result[bone] += influence * mix
        return {bone: w for bone, w in result.items() if w > 1e-6}

    def bridge(self, outer, inner, color, *, align=False):
        # Keep the actual edge vertices on both sides. The two intermediate
        # rings share their faces and normals with the old clothing.
        if align:
            offset = min(
                range(len(inner)),
                key=lambda n: sum(
                    (
                        self.vertices[v] - self.vertices[inner[(i + n) % len(inner)]]
                    ).length_squared
                    for i, v in enumerate(outer)
                ),
            )
            inner = inner[offset:] + inner[:offset]
        rings = [outer]
        for factor in (1 / 3, 2 / 3):
            ring = []
            for a, b in zip(outer, inner):
                ring.append(len(self.vertices))
                self.vertices.append(self.vertices[a].lerp(self.vertices[b], factor))
                self.paint.append(mix_color(self.paint[a], self.paint[b], factor))
                self.weights.append(
                    self.interpolate_weights(self.weights[a], self.weights[b], factor)
                )
            rings.append(ring)
        rings.append(inner)
        for a, b in zip(rings, rings[1:]):
            for i in range(len(a)):
                j = (i + 1) % len(a)
                self.faces.append(((a[i], a[j], b[j], b[i]), color, True))

    def bend(self, upper, lower, upper_row, lower_row, color, width):
        # Fade by height in bind space. Hardware at the extremities stays
        # rigid, while a cloth patch above the knee follows the knee fabric.
        pivot = self.origins[lower].z
        for name in (upper, lower):
            first = self.offsets[name]
            count = next(len(p[3]) for p in parts if p[0] == name)
            for i in range(first, first + count):
                t = smooth_weight((pivot + width - self.vertices[i].z) / (2 * width))
                self.weights[i] = self.interpolate_weights({upper: 1}, {lower: 1}, t)
        self.bridge(
            self.trim(upper, upper_row, bottom=True),
            self.trim(lower, lower_row, bottom=False),
            color,
        )

    def shoulder(self, side, color):
        v, f, sides, _ = self.shell("Spine")
        arm = "Arm" + side
        lo, hi, span = 7, 10, 7
        start = (0 if side == "R" else sides // 2) - span // 2

        def index(y, angle):
            return v + y * sides + angle % sides

        for row in range(lo, hi):
            for i in range(start, start + span):
                self.faces[f + row * sides + i % sides] = None
        # Walk the perimeter in the winding of the removed armhole faces.
        armhole = (
            [index(y, start) for y in range(lo, hi)]
            + [index(hi, i) for i in range(start, start + span)]
            + [index(y, start + span) for y in range(hi, lo, -1)]
            + [index(lo, i) for i in range(start + span, start, -1)]
        )
        cuff = self.trim(arm, 7, bottom=False)
        for i in armhole:
            # The underarm can lift with the sleeve, while the upper chest
            # anchors the coat and keeps the collar stable during a reach.
            influence = 0.33 - 0.19 * smooth_weight((self.vertices[i].z - 1.23) / 0.17)
            self.weights[i] = self.interpolate_weights(
                {"Spine": 1}, {arm: 1}, influence
            )
        for i in cuff:
            self.weights[i] = self.interpolate_weights({"Spine": 1}, {arm: 1}, 0.79)
        self.bridge(armhole, cuff, color, align=True)

    def waist(self):
        first = self.offsets["Spine"]
        last = self.offsets["Head"]
        # The trouser waist and upper leg overlap under the coat. Fade the
        # hip rotation in below the waist so that overlap stays buried.
        for side in ("L", "R"):
            thigh = "Thigh" + side
            base = self.offsets[thigh]
            end = base + next(len(p[3]) for p in parts if p[0] == thigh)
            for i in range(base, end):
                fade = smooth_weight((self.vertices[i].z - 0.817) / 0.11) * 0.74
                if fade:
                    self.weights[i] = self.interpolate_weights(
                        {thigh: 1}, {"Pelvis": 1}, fade
                    )
        for i in range(first):
            fade = smooth_weight((self.vertices[i].z - 0.87) / 0.117) * 0.7
            if fade:
                self.weights[i] = self.interpolate_weights(
                    {"Pelvis": 1}, {"Spine": 1}, fade
                )
        for i in range(first, last):
            x, _, y = self.vertices[i]
            fade = smooth_weight((0.99 - y) / 0.19)
            if fade:
                leg = smooth_weight((abs(x) - 0.025) / 0.15) * 0.82
                self.weights[i] = self.interpolate_weights(
                    {"Spine": 1},
                    {"Pelvis": 1 - leg, "Thigh" + ("R" if x > 0 else "L"): leg},
                    fade,
                )

    def build_mesh(self):
        kept = [p for p in self.faces if p]
        live = sorted({i for face, _, _ in kept for i in face})
        remap = {old: new for new, old in enumerate(live)}
        geometry = bpy.data.meshes.new(self.name + " Surface")
        geometry.from_pydata(
            [self.vertices[i] for i in live],
            [],
            [[remap[i] for i in face] for face, _, _ in kept],
        )
        palette = list(dict.fromkeys(color for _, color, _ in kept))
        for color in palette:
            geometry.materials.append(material(color))
        geometry.polygons.foreach_set(
            "material_index", [palette.index(c) for _, c, _ in kept]
        )
        geometry.polygons.foreach_set("use_smooth", [smooth for _, _, smooth in kept])
        paint = geometry.color_attributes.new(
            name="Paint", type="BYTE_COLOR", domain="POINT"
        )
        for new, old in enumerate(live):
            paint.data[new].color = (*self.paint[old], 1)
        geometry.update()
        return geometry, [self.weights[i] for i in live]

    def bone_name(self, joint):
        return joint if self.name == "Deckhand" else self.name + "_" + joint

    def armature(self):
        data = bpy.data.armatures.new(self.name + " Skeleton")
        obj = bpy.data.objects.new(self.name, data)
        group.objects.link(obj)
        bpy.context.view_layer.objects.active = obj
        obj.select_set(True)
        obj.show_in_front = True
        bpy.ops.object.mode_set(mode="EDIT")
        for joint, parent in self.parents.items():
            bone = data.edit_bones.new(self.bone_name(joint))
            bone.head = self.origins[joint]
            end = {"Spine": "Head", "Arm": "Fore", "Thigh": "Shin", "Shin": "Boot"}
            stem = joint.rstrip("LR")
            following = end.get(stem)
            if following:
                tail = self.origins[following + joint[len(stem) :]]
            else:
                axis = (
                    (0, -0.13, 0)
                    if stem == "Boot"
                    else (0, 0, -0.22)
                    if stem == "Fore"
                    else (0, 0, 0.16)
                )
                tail = bone.head + Vector(axis)
            bone.tail = tail
            if parent:
                bone.parent = data.edit_bones[self.bone_name(parent)]
        bpy.ops.object.mode_set(mode="OBJECT")
        return obj


def finish_infected(pos):
    character = InfectedSkin()
    for side in ("L", "R"):
        sleeve_paint = skin if sprinter and side == "R" else coat
        character.bend("Arm" + side, "Fore" + side, 2, 6, sleeve_paint, 0.081)
        character.bend("Thigh" + side, "Shin" + side, 3, 8, pants, 0.086)
        character.shoulder(side, coat if sprinter and side == "R" else sleeve_paint)
    character.waist()
    bpy.ops.object.select_all(action="DESELECT")
    placement = Matrix.Translation(Vector(pt(pos)))
    if candidate:
        placement = group.objects[costume].matrix_basis.copy()
        for old in list(group.objects):
            data = old.data
            bpy.data.objects.remove(old, do_unlink=True)
            if data and not data.users:
                bpy.data.batch_remove(ids=(data,))
    geometry, weights = character.build_mesh()
    rig = character.armature()
    mesh = bpy.data.objects.new(costume + " Surface", geometry)
    group.objects.link(mesh)
    mesh.parent = rig
    modifier = mesh.modifiers.new("Clothing skin", "ARMATURE")
    modifier.object = rig
    groups = {
        joint: mesh.vertex_groups.new(name=character.bone_name(joint))
        for joint in character.parents
    }
    for i, influences in enumerate(weights):
        for joint, weight in influences.items():
            groups[joint].add([i], weight, "REPLACE")
    mesh.select_set(True)
    bpy.ops.export_scene.gltf(
        filepath=str(out / (costume + ".glb")),
        use_selection=True,
        export_format="GLB",
        export_yup=True,
        export_texcoords=False,
        export_animations=False,
        export_vertex_color="ACTIVE",
    )
    rig.matrix_basis = placement
