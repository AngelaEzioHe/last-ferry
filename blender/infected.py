"""Character surfaces for the five infected dockworkers, in game metres.

This module uses the mesh workshop in build.py. Geometry is authored relative
around the legacy pivots before infected_skin.py joins and weights the surfaces.
"""

start(costume)
shells = {}


# The ring positions are explicit tailoring landmarks. Cloth adds a diagonal
# drag crease and break at the hem. Rigid fittings use the underlying profile.
def garment(rows, colors, sides=16, phase=0, drape=0, deform=None, joint_shell=False):
    vertices = []
    shade = []
    y0, y1 = rows[0][0], rows[-1][0]
    for y, x, z, width, depth, fold in rows:
        t = (y - y0) / (y1 - y0)
        for i in range(sides):
            a = i * 2 * pi / sides
            # Compression ridges follow the shoulder/hip load and narrow at
            # the seam. Their changing direction keeps the fabric from looking
            # like a corrugated tube.
            crease = fold * (
                0.56 * cos(3 * a + phase - t * 3.8) + 0.44 * sin(5 * a - phase + t * 2)
            )
            drift = drape * cos(a + phase + t * 1.7) * (0.2 + 0.8 * (1 - t) ** 2)
            p = (
                x + (width + crease) * cos(a),
                y + drift,
                z + (depth + crease) * sin(a),
            )
            d, growth = deform(p, t, a) if deform else (p, 0)
            vertices.append(d)
            damp = 1 - (
                0.17 * (1 - t) ** 2
                + 0.11 * cos(a - phase) ** 2
                + 0.055 * sin(9 * t + a) ** 2
            )
            shade.append((damp, growth))
    base = len(current[3])
    if joint_shell:
        shells[current[0]] = (base, len(current[4]), sides, len(rows))
    current[3].extend(pt(v) for v in vertices)
    if drape or deform:
        for i, (damp, growth) in enumerate(shade):
            current[7][base + i] = tuple(
                value**2.2
                for value in mix_color((damp, damp, damp), (0.95, 0.56, 0.57), growth)
            )
    for row, color in enumerate(colors):
        for i in range(sides):
            a = base + row * sides + i
            b = base + row * sides + (i + 1) % sides
            current[4].append((a, a + sides, b + sides, b))
            if (
                deform
                and (
                    shade[a - base][1]
                    + shade[b - base][1]
                    + shade[a + sides - base][1]
                    + shade[b + sides - base][1]
                )
                / 4
                > 0.48
            ):
                color_at_face = "a07479"
            else:
                color_at_face = color
            current[5].append(color_at_face)
            current[6].append(True)
    for ring, color in [
        (range(sides), colors[0]),
        (reversed(range(len(vertices) - sides, len(vertices))), colors[-1]),
    ]:
        current[4].append(tuple(base + i for i in ring))
        current[5].append(color)
        current[6].append(False)

    def surface(y, angle, rise=0):
        index = (angle % (2 * pi)) * sides / (2 * pi)
        i = int(index)
        a, b = i, (i + 1) % sides
        f = index - i
        for row in range(len(rows) - 1):
            if y <= rows[row + 1][0] or row == len(rows) - 2:
                t = max(
                    0, min(1, (y - rows[row][0]) / (rows[row + 1][0] - rows[row][0]))
                )
                lower = Vector(vertices[row * sides + a]).lerp(
                    vertices[row * sides + b], f
                )
                upper = Vector(vertices[(row + 1) * sides + a]).lerp(
                    vertices[(row + 1) * sides + b], f
                )
                return lower.lerp(upper, t) + Vector(
                    (cos(angle) * rise, 0, sin(angle) * rise)
                )

    return surface


def panel(surface, rows, color, segments=8):
    """Quadrilateral fabric panel following the cut of the layer below it."""
    cut = [rows[0]]
    for lower, upper in zip(rows, rows[1:]):
        steps = max(1, math.ceil((upper[0] - lower[0]) / 0.026))
        for i in range(1, steps + 1):
            cut.append(tuple(a + (b - a) * i / steps for a, b in zip(lower, upper)))
    vertices = []
    for y, center, spread, crown in cut:
        for i in range(segments + 1):
            u = i / segments
            vertices.append(
                surface(y, center + (u * 2 - 1) * spread, 0.005 + crown * sin(pi * u))
            )
    stride = segments + 1
    faces = [
        (a, a + stride, a + stride + 1, a + 1)
        for j in range(len(cut) - 1)
        for i in range(segments)
        for a in [j * stride + i]
    ]
    add(vertices, faces, color, True)


def mix_color(a, b, weight):
    return tuple(x + (y - x) * weight for x, y in zip(a, b))


def rgb(color):
    return tuple(v / 255 for v in bytes.fromhex(color[-6:]))


def painted_mesh(vertices, faces, colors):
    base = len(current[3])
    add(vertices, faces, "ffffff", True)
    current[7].update(
        (base + i, tuple(channel**2.2 for channel in paint))
        for i, paint in enumerate(colors)
    )


def envelope(v, center, width):
    return math.exp(-(((v - center) / width) ** 2))


def swept(path, color, sides=10, samples=3, flatten=1):
    """A continuous taper through the control points, in joint space."""
    points = [Vector(point) for point, _ in path]
    radii = [radius for _, radius in path]
    rings = []
    u = None
    for j in range(len(points) - 1):
        a, b = points[j : j + 2]
        tangent_a = (b - points[max(0, j - 1)]) * 0.5
        tangent_b = (points[min(j + 2, len(points) - 1)] - a) * 0.5
        for i in range(samples + (j == len(points) - 2)):
            t = i / samples
            center = (
                a.lerp(b, t * t * (3 - 2 * t))
                + tangent_a * (t * (t - 1) ** 2)
                + tangent_b * (t * t * (t - 1))
            )
            tangent = (
                (b - a) * 6 * t * (1 - t)
                + tangent_a * (3 * t * t - 4 * t + 1)
                + tangent_b * (3 * t * t - 2 * t)
            ).normalized()
            if u is None:
                u = tangent.cross(
                    Vector((1, 0, 0) if abs(tangent.x) < 0.9 else (0, 0, 1))
                ).normalized()
            else:
                u = (u - tangent * u.dot(tangent)).normalized()
            v = tangent.cross(u)
            radius = radii[j] + (radii[j + 1] - radii[j]) * t
            rings.append(
                [
                    center
                    + radius
                    * (
                        cos(k * 2 * pi / sides) * u
                        + sin(k * 2 * pi / sides) * flatten * v
                    )
                    for k in range(sides)
                ]
            )
    vertices = [v for ring in rings for v in ring]
    faces = []
    for j in range(len(rings) - 1):
        for i in range(sides):
            a = j * sides + i
            b = j * sides + (i + 1) % sides
            faces.append((a, b, b + sides, a + sides))
    add(
        vertices,
        faces
        + [
            tuple(reversed(range(sides))),
            tuple(range(len(vertices) - sides, len(vertices))),
        ],
        color,
        True,
    )


# Hip, waist, chest and shoulder half-measurements. Upper-body differences
# sit above the existing hip and knee centres used by the foot solver.
coat, lining, pants, trim, waist, chest, shoulder, front, sleeve, top = {
    "Deckhand": (
        "Pbe711e",
        "8e561e",
        "343d40",
        "b3b8a7",
        0.187,
        0.216,
        0.237,
        0.145,
        0.086,
        0.53,
    ),
    "Sprinter": (
        "P7c3031",
        "41292e",
        "2f363e",
        "bbb5ab",
        0.143,
        0.195,
        0.214,
        0.108,
        0.068,
        0.50,
    ),
    "Rigger": (
        "P87724a",
        "514b3c",
        "414544",
        "bab394",
        0.195,
        0.236,
        0.254,
        0.153,
        0.101,
        0.54,
    ),
    "Listener": (
        "P778984",
        "3e5554",
        "38494b",
        "b6beb1",
        0.148,
        0.174,
        0.211,
        0.117,
        0.069,
        0.51,
    ),
    "Bloom": (
        "P52384b",
        "412f35",
        "414044",
        "ab9a8c",
        0.175,
        0.207,
        0.216,
        0.135,
        0.081,
        0.50,
    ),
}[costume]
skin = {
    "Deckhand": "978779",
    "Sprinter": "a08c79",
    "Rigger": "927e73",
    "Listener": "9e9483",
    "Bloom": "9d7e79",
}[costume]
stain = "533034"
hair = "28272a"
sprinter = costume == "Sprinter"
rigger = costume == "Rigger"
listener = costume == "Listener"
bloom = costume == "Bloom"

loft(
    [
        (0.81, 0, 0, waist, 0.107),
        (0.9, 0, 0, waist, 0.127),
        (0.985, 0, 0, waist * 0.88, 0.11),
    ],
    pants,
    14,
)
part("Spine", (0, 0.9, 0), costume)

hem = {
    "Deckhand": -0.12,
    "Sprinter": 0.015,
    "Rigger": -0.058,
    "Listener": -0.105,
    "Bloom": -0.057,
}[costume]


def swollen_shoulder(point, t, angle):
    x, y, z = point
    sweep = envelope(angle, 3.60, 0.94) * envelope(y, 0.438, 0.156)
    folds = (
        0.38 * envelope(angle, 3.03, 0.30)
        + 0.81 * envelope(angle, 3.49, 0.31)
        + 0.96 * envelope(angle, 3.95, 0.29)
        + 0.25 * envelope(angle, 4.29, 0.31)
    )
    ridge = folds * envelope(y, 0.449, 0.098)
    lift = min(1, max(0, (y - 0.254) / 0.246)) ** 1.25
    return (
        x + cos(angle) * (0.078 * sweep + 0.073 * ridge),
        y + 0.132 * lift * (0.5 * envelope(angle, 3.63, 0.83) + 0.55 * folds),
        z + sin(angle) * (0.102 * sweep + 0.041 * ridge),
    ), min(1, 1.22 * sweep + 0.27 * ridge)


chest_surface = garment(
    [
        (hem, -0.016, -0.017, waist + 0.024, front, 0.016),
        (hem + 0.026, -0.003, -0.014, waist + 0.022, front + 0.002, 0.018),
        (0.065, 0.012, -0.008, waist + 0.005, front - 0.006, 0.020),
        (0.11, 0.009, -0.008, waist, front - 0.015, 0.013),
        (0.139, 0.005, -0.005, waist + 0.009, front - 0.01, 0.009),
        (0.191, 0.002, 0, waist + 0.01, front + 0.003, 0.014),
        (0.257, -0.003, -0.007, chest - 0.013, front + 0.009, 0.011),
        (0.334, -0.006, -0.011, chest, front + 0.02, 0.011),
        (0.39, -0.008, -0.017, shoulder - 0.003, front + 0.011, 0.01),
        (0.442, -0.008, -0.016, shoulder, front - 0.003, 0.007),
        (0.482, -0.003, -0.018, shoulder - 0.044, front - 0.01, 0.006),
        (top, 0, -0.003, 0.104, 0.09, 0.005),
    ],
    [
        lining,
        coat,
        coat,
        trim if costume == "Deckhand" else coat,
        coat,
        coat,
        coat,
        coat,
        coat,
        coat,
        lining,
    ],
    32 if bloom else 24,
    0.8,
    drape=0.037 if costume == "Deckhand" else 0.018,
    deform=swollen_shoulder if bloom else None,
    joint_shell=True,
)
panel(
    chest_surface,
    [
        (y, a, 0.06, 0.004)
        for y, a in [
            (hem + 0.019, 1.64),
            (0.073, 1.57),
            (0.147, 1.64),
            (0.225, 1.59),
            (0.332, 1.55),
            (0.418, 1.58),
            (top - 0.019, 1.56),
        ]
    ],
    lining,
    4,
)
garment(
    [
        (0.449, 0, -0.007, 0.077, 0.061, 0),
        (0.51, 0.002, 0, 0.064, 0.065, 0),
        (0.558, 0.004, 0.012, 0.056, 0.057, 0),
        (0.604, 0, 0.021, 0.067, 0.060, 0),
    ],
    [skin] * 3,
    16,
)

if costume == "Deckhand":
    # The collar rolls around the back of the neck and pinches at the
    # opening. The lining follows the same surface through the fold.
    garment(
        [
            (0.335, 0.008, -0.12, 0.115, 0.05, 0.012),
            (0.396, -0.004, -0.135, 0.154, 0.072, 0.018),
            (0.439, -0.008, -0.129, 0.157, 0.077, 0.017),
            (0.483, -0.008, -0.105, 0.143, 0.092, 0.015),
            (0.522, 0.006, -0.068, 0.115, 0.084, 0.014),
            (0.543, 0.008, -0.057, 0.097, 0.068, 0.009),
        ],
        [lining, coat, coat, lining, coat],
        20,
        drape=0.024,
    )
    for side in (-1, 1):
        a = pi / 2 + side * 0.57
        panel(
            chest_surface,
            [
                (0.284, a, 0.132, 0.003),
                (0.333, a + 0.04 * side, 0.13, 0.003),
                (0.393, a + 0.06 * side, 0.119, 0.002),
            ],
            trim,
        )
        panel(
            chest_surface,
            [
                (0.173, a, 0.16, 0),
                (0.19, a, 0.24, 0.009),
                (0.253, a - 0.025, 0.252, 0.007),
                (0.266, a - 0.041, 0.2, 0),
            ],
            "a16b34",
        )
        panel(
            chest_surface,
            [
                (0.246, a - 0.021, 0.25, 0.009),
                (0.265, a - 0.035, 0.27, 0.006),
                (0.28, a - 0.044, 0.231, 0),
            ],
            lining,
        )
elif sprinter:
    # Closed-cell foam in sewn vest pockets. The outer relief drops away
    # before the armholes and follows the ribcage around to the back.
    for side in (-1, 1):
        a = pi / 2 + side * 0.62
        panel(
            chest_surface,
            [
                (0.105, a, 0.24, 0),
                (0.14, a, 0.37, 0.014),
                (0.203, a, 0.39, 0.02),
                (0.293, a - 0.02 * side, 0.42, 0.025),
                (0.36, a - 0.03 * side, 0.40, 0.016),
                (0.409, a - 0.05 * side, 0.29, 0.011),
                (0.47, a - 0.08 * side, 0.18, 0),
            ],
            "965451",
        )
        panel(
            chest_surface,
            [
                (0.33, a, 0.11, 0.021),
                (0.355, a, 0.11, 0.020),
                (0.382, a + 0.03 * side, 0.11, 0.016),
            ],
            trim,
        )
    panel(
        chest_surface,
        [
            (0.213, pi / 2, 0.36, 0.012),
            (0.24, pi / 2, 0.36, 0.013),
            (0.255, pi / 2, 0.37, 0.009),
        ],
        "343435",
    )
elif rigger:
    # Canvas saddle follows the spine under the bottles.
    panel(
        chest_surface,
        [
            (0.069, 4.71, 0.39, 0.018),
            (0.175, 4.73, 0.79, 0.036),
            (0.369, 4.71, 0.79, 0.041),
            (0.476, 4.71, 0.65, 0.022),
        ],
        lining,
    )
    for side in (-1, 1):
        x = side * 0.112
        garment(
            [
                (0.044, x, -0.196, 0.065, 0.062, 0),
                (0.074, x, -0.216, 0.092, 0.086, 0),
                (0.17, x, -0.229, 0.092, 0.086, 0),
                (0.206, x, -0.234, 0.092, 0.086, 0),
                (0.393, x, -0.249, 0.092, 0.086, 0),
                (0.43, x, -0.250, 0.092, 0.086, 0),
                (0.51, x, -0.257, 0.087, 0.08, 0),
                (0.573, x, -0.258, 0.038, 0.039, 0),
            ],
            [rubber, "694639", ink, "8e5740", ink, "8e5740", steel],
            16,
        )
        cyl((x, 0.567, -0.254), (x, 0.616, -0.254), 0.026, steel)
        swept(
            [
                ((x, 0.601, -0.243), 0.015),
                ((x * 1.5, 0.566, -0.144), 0.016),
                ((x * 1.76, 0.496, 0.041), 0.016),
                ((x * 1.31, 0.398, 0.131), 0.014),
            ],
            rubber,
        )
        a = pi / 2 - side * 0.76
        panel(
            chest_surface,
            [
                (0.11, a + 0.11 * side, 0.23, 0.008),
                (0.18, a + 0.05 * side, 0.21, 0.011),
                (0.313, a, 0.21, 0.014),
                (0.411, a - 0.12 * side, 0.22, 0.021),
                (0.478, a - 0.17 * side, 0.21, 0.020),
                (0.51, a - 0.18 * side, 0.19, 0.006),
            ],
            "5b5344",
        )
        panel(
            chest_surface,
            [
                (0.294, a, 0.156, 0.019),
                (0.311, a, 0.171, 0.023),
                (0.333, a, 0.157, 0.02),
            ],
            "8b8a7d",
        )
elif listener:
    # Standing storm collar. Its front drops below the jaw and the ends
    # fold outward, leaving the earpieces clear as the head turns.
    def collar_edge(point, t, angle):
        x, y, z = point
        return (
            x + t * cos(angle) * 0.012,
            y - 0.093 * t * envelope(angle, pi / 2, 0.84),
            z,
        ), 0

    garment(
        [
            (0.438, 0, -0.018, 0.146, 0.105, 0.012),
            (0.491, 0, -0.017, 0.141, 0.102, 0.008),
            (0.555, -0.004, -0.018, 0.131, 0.097, 0.013),
            (0.593, -0.007, -0.018, 0.137, 0.101, 0.006),
        ],
        [coat, lining, coat],
        24,
        drape=0.014,
        deform=collar_edge,
    )
    a = 0.87
    panel(
        chest_surface,
        [
            (0.245, a, 0.12, 0),
            (0.264, a, 0.268, 0.018),
            (0.324, a, 0.27, 0.023),
            (0.347, a, 0.211, 0.017),
            (0.351, a, 0.178, 0),
        ],
        lining,
    )
    panel(
        chest_surface,
        [(0.270, a, 0.075, 0.020), (0.324, a, 0.11, 0.027), (0.356, a, 0.083, 0.018)],
        iron,
    )
    swept(
        [
            ((0.126, 0.321, 0.096), 0.006),
            ((0.142, 0.407, 0.071), 0.006),
            ((0.127, 0.47, 0.048), 0.005),
        ],
        rubber,
        6,
    )
else:
    # Torn fabric pulls away from the raised left shoulder.
    panel(
        chest_surface,
        [
            (0.158, 0.96, 0.135, 0.004),
            (0.232, 0.82, 0.123, 0.005),
            (0.304, 0.79, 0.118, 0.006),
            (0.399, 0.67, 0.09, 0.005),
        ],
        trim,
    )
    panel(
        chest_surface,
        [
            (0.202, 2.42, 0.22, 0),
            (0.265, 2.34, 0.35, 0.007),
            (0.346, 2.49, 0.27, 0.012),
            (0.428, 2.65, 0.19, 0.005),
        ],
        "613e48",
    )

part("Head", (0, 0.535, 0.012), "Spine")
# The face is a single modeled surface, with recesses for the lids and
# cheek hollows. Per-vertex color gives the skin its tones across the folds.
face_width, jaw, nose, asym = {
    "Deckhand": (0.101, 0.92, 0.95, -0.003),
    "Sprinter": (0.095, 0.79, 0.90, -0.006),
    "Rigger": (0.105, 1.01, 0.96, 0.003),
    "Listener": (0.089, 0.87, 1.08, 0.004),
    "Bloom": (0.102, 0.93, 0.98, 0.009),
}[costume]
profiles = [
    (0.001, 0.47, 0.053, 0.043),
    (0.024, 0.77 * jaw, 0.082, 0.064),
    (0.061, 0.87 * jaw, 0.107, 0.075),
    (0.099, 0.92, 0.123, 0.092),
    (0.133, 1, 0.121, 0.093),
    (0.178, 0.98, 0.122, 0.093),
    (0.216, 0.95, 0.107, 0.082),
    (0.25, 0.73, 0.073, 0.065),
    (0.272, 0.23, 0.027, 0.035),
    (0.276, 0.05, 0.007, 0.012),
]


def face_profile(y):
    for (y0, *a), (y1, *b) in zip(profiles, profiles[1:]):
        if y <= y1:
            t = max(0, (y - y0) / (y1 - y0))
            return tuple(x + (z - x) * t for x, z in zip(a, b))
    return tuple(profiles[-1][1:])


def skull(y, a):
    width, front_depth, back_depth = face_profile(y)
    f = sin(a)
    x = cos(a) * width * face_width + asym * envelope(y, 0.098, 0.097)
    z = f * (front_depth if f >= 0 else back_depth) + 0.008
    if f > 0:
        z += (
            0.035 * nose * envelope(x, -asym * 0.33, 0.018) * envelope(y, 0.108, 0.038)
            + 0.013 * envelope(x, 0.0, 0.031) * envelope(y, 0.091, 0.015)
            - 0.009 * envelope(abs(x), 0.017, 0.008) * envelope(y, 0.087, 0.008)
            - 0.025 * envelope(abs(x), 0.042, 0.027) * envelope(y, 0.141, 0.015)
            + 0.014 * envelope(abs(x), 0.047, 0.034) * envelope(y, 0.164, 0.017)
            + 0.015 * envelope(abs(x), 0.062, 0.028) * envelope(y, 0.112, 0.018)
            - 0.010 * envelope(abs(x), 0.064, 0.02) * envelope(y, 0.079, 0.019)
            + 0.008
            * envelope(x, 0.0, 0.043)
            * envelope(y, 0.065 + asym * x * 10, 0.013)
            - 0.005
            * envelope(x, 0.0, 0.043)
            * envelope(y, 0.057 + asym * x * 10, 0.004)
            + 0.007 * envelope(x, 0.0, 0.044) * envelope(y, 0.034, 0.013)
        ) * f**0.55
    ear = envelope(f, -0.13, 0.14) * envelope(y, 0.113, 0.027)
    x += cos(a) * (0.024 * ear - 0.013 * ear * envelope(y, 0.115, 0.011))
    return x, y, z


base_skin = rgb(skin)
face_vertices = []
face_colors = []
segments = 40
levels = [0.001 + i * (0.275 / 28) for i in range(29)]
for y in levels:
    for i in range(segments):
        a = i * 2 * pi / segments
        x, y, z = skull(y, a)
        face_vertices.append((x, y, z))
        shadow = (
            envelope(abs(x), 0.043, 0.027) * envelope(y, 0.140, 0.029) * max(0, sin(a))
        )
        beard = (0.25 if costume in {"Deckhand", "Rigger"} else 0.09) * envelope(
            y, 0.039, 0.04
        )
        flush = (
            0.23
            * envelope(abs(x), 0.056, 0.034)
            * envelope(y, 0.104, 0.031)
            * max(0, sin(a))
        )
        scar = (
            (0.52 if bloom else 0.14)
            * envelope(x, -0.037 + 0.40 * (y - 0.132), 0.014)
            * envelope(y, 0.133, 0.079)
            * max(0, sin(a))
        )
        gray = mix_color(base_skin, rgb("666463"), shadow * 0.5 + beard)
        gray = mix_color(gray, rgb("855c5b"), min(1, flush + scar))
        d = 0.96 + 0.04 * sin(a * 8 + y * 139) * cos(y * 117 - a * 3)
        face_colors.append(tuple(v * d for v in gray))
face_faces = []
for j in range(len(levels) - 1):
    for i in range(segments):
        a = j * segments + i
        b = j * segments + (i + 1) % segments
        face_faces.append((a, a + segments, b + segments, b))
face_faces += [
    tuple(range(segments)),
    tuple(reversed(range(len(face_vertices) - segments, len(face_vertices)))),
]
painted_mesh(face_vertices, face_faces, face_colors)


def face_depth(x, y):
    """Interpolate the exported face shell before placing the lid seam."""
    row = max(0, min(len(levels) - 2, int((y - levels[0]) / (levels[1] - levels[0]))))
    t = (y - levels[row]) / (levels[row + 1] - levels[row])
    cross_section = [
        (a[0] + (b[0] - a[0]) * t, a[2] + (b[2] - a[2]) * t)
        for i in range(segments // 2 + 1)
        for a, b in [
            (face_vertices[row * segments + i], face_vertices[(row + 1) * segments + i])
        ]
    ]
    for (x0, z0), (x1, z1) in zip(cross_section, cross_section[1:]):
        if x >= x1:
            return z0 + (z1 - z0) * max(0, min(1, (x0 - x) / (x0 - x1)))
    return cross_section[-1][1]


def face_patch(cx, cy, rings, colors, skew=0):
    vertices = []
    sides = 16
    for width, height, z_offset in rings:
        for i in range(sides):
            angle = i * 2 * pi / sides
            x = cx + width * cos(angle)
            y = (
                cy
                + height * sin(angle) * (0.70 + 0.30 * abs(sin(angle)))
                + skew * (x - cx)
            )
            z = face_depth(x, y) + z_offset
            vertices.append((x, y, z))
    faces = []
    for j in range(len(rings) - 1):
        for i in range(sides):
            a = j * sides + i
            b = j * sides + (i + 1) % sides
            faces.append((a, b, b + sides, a + sides))
    faces.append(tuple(range(len(vertices) - sides, len(vertices))))
    painted_mesh(vertices, faces, [rgb(c) for c in colors for _ in range(sides)])


for side in (-1, 1):
    y = 0.139 + side * asym * 0.4
    face_patch(
        side * 0.041,
        y,
        [
            (0.024, 0.009, 0.002),
            (0.019, 0.0055, 0.0037),
            (0.007, 0.0043, 0.0043),
            (0.003, 0.0031, 0.0045),
        ],
        ["765d59", "a6a292", "8b8b78", "625d55"],
        side * 0.10,
    )
if not rigger:
    face_patch(
        -0.006,
        0.058,
        [(0.038, 0.008, 0.002), (0.031, 0.0038, 0.0038), (0.009, 0.0029, 0.005)],
        ["85655c", "5b4140", "372b2b"],
        asym * 11,
    )


def wet_hair():
    vertices = []
    colors = []
    sides = 32
    for row in range(8):
        t = row / 7
        for i in range(sides):
            a = i * 2 * pi / sides
            temple = (
                0.151
                + 0.055 * sin(a)
                + 0.009 * sin(5 * a + asym * 40)
                + 0.003 * cos(13 * a)
            )
            y = temple + (0.276 - temple) * t
            x, y, z = skull(y, a)
            depth = (0.004 + 0.008 * sin(pi * t) ** 0.65) * (
                0.78 + 0.22 * sin(12 * a + t * 4)
            )
            vertices.append((x + cos(a) * depth, y + 0.008 * t, z + sin(a) * depth))
            colors.append(
                mix_color(rgb(hair), rgb("544b47"), 0.21 + 0.18 * cos(12 * a + t * 5))
            )
    faces = [
        (
            j * sides + i,
            (j + 1) * sides + i,
            (j + 1) * sides + (i + 1) % sides,
            j * sides + (i + 1) % sides,
        )
        for j in range(7)
        for i in range(sides)
    ]
    faces.append(tuple(reversed(range(len(vertices) - sides, len(vertices)))))
    painted_mesh(vertices, faces, colors)


wet_hair()

if costume == "Deckhand":
    # Crushed front edge and molded crown meet at the molded brim crease.
    def hard_hat(point, t, angle):
        x, y, z = point
        dent = envelope(angle, 0.59, 0.39) * envelope(y, 0.233, 0.05)
        return (
            x * (1 - 0.12 * dent),
            y + 0.012 * cos(angle) - 0.022 * dent,
            z + 0.013 * sin(angle) * (1 - t),
        ), 0

    garment(
        [
            (0.18, 0, 0.026, 0.138, 0.169, 0),
            (0.19, 0, 0.027, 0.141, 0.174, 0),
            (0.202, 0, 0.015, 0.129, 0.152, 0),
            (0.211, 0, -0.01, 0.119, 0.117, 0),
            (0.242, 0, -0.015, 0.112, 0.104, 0),
            (0.275, 0, -0.013, 0.091, 0.094, 0),
            (0.294, -0.002, -0.012, 0.066, 0.077, 0),
            (0.305, -0.005, -0.012, 0.032, 0.044, 0),
        ],
        ["624e37", "9c793c", "b99855", "b99855", "c29849", "bd984d", "b6995b"],
        24,
        deform=hard_hat,
    )
    swept(
        [
            ((-0.024, 0.233, 0.102), 0.022),
            ((-0.02, 0.231, 0.126), 0.024),
            ((-0.02, 0.231, 0.14), 0.019),
        ],
        iron,
        12,
        flatten=0.77,
    )
    swept(
        [((-0.020, 0.231, 0.137), 0.015), ((-0.020, 0.231, 0.144), 0.014)],
        "a99d88",
        12,
        flatten=0.8,
    )
elif sprinter:
    swept(
        [
            ((0.006, 0.216, -0.091), 0.022),
            ((0.019, 0.212, -0.129), 0.03),
            ((0.037, 0.176, -0.177), 0.033),
            ((0.055, 0.124, -0.212), 0.026),
            ((0.057, 0.074, -0.236), 0.017),
            ((0.047, 0.041, -0.245), 0.004),
        ],
        hair,
        14,
        flatten=0.73,
    )
    swept(
        [((0.025, 0.203, -0.138), 0.031), ((0.031, 0.194, -0.149), 0.032)],
        "645451",
        12,
        flatten=0.85,
    )
elif rigger:
    garment(
        [
            (0.031, 0.004, 0.115, 0.038, 0.019, 0.003),
            (0.050, 0.003, 0.123, 0.071, 0.037, 0.003),
            (0.076, 0.003, 0.130, 0.088, 0.041, 0.004),
            (0.104, 0, 0.135, 0.074, 0.035, 0.003),
            (0.126, 0, 0.126, 0.048, 0.027, 0.004),
            (0.147, 0, 0.127, 0.022, 0.013, 0.002),
        ],
        [rubber, "454948", "535954", "454948", rubber],
        24,
    )
    for side in (-1, 1):
        swept(
            [
                ((side * 0.060, 0.068, 0.149), 0.036),
                ((side * 0.085, 0.064, 0.174), 0.039),
                ((side * 0.102, 0.064, 0.186), 0.035),
                ((side * 0.108, 0.065, 0.192), 0.030),
            ],
            iron,
            16,
        )
        swept(
            [
                ((side * 0.103, 0.065, 0.191), 0.027),
                ((side * 0.108, 0.065, 0.197), 0.023),
            ],
            "777b71",
            16,
        )
        swept(
            [
                ((side * 0.061, 0.13, 0.112), 0.011),
                ((side * 0.095, 0.144, 0.044), 0.011),
                ((side * 0.094, 0.147, -0.031), 0.009),
                ((side * 0.069, 0.157, -0.091), 0.008),
            ],
            rubber,
            8,
            flatten=0.52,
        )
elif listener:
    swept(
        [
            ((-0.131, 0.135, -0.016), 0.012),
            ((-0.134, 0.205, -0.026), 0.012),
            ((-0.11, 0.266, -0.039), 0.014),
            ((-0.054, 0.297, -0.046), 0.015),
            ((0.067, 0.294, -0.045), 0.015),
            ((0.114, 0.254, -0.044), 0.013),
            ((0.138, 0.193, -0.031), 0.012),
            ((0.14, 0.139, -0.023), 0.011),
        ],
        rubber,
        10,
        flatten=0.69,
    )
    for side in (-1, 1):
        swept(
            [
                ((side * 0.083, 0.12, -0.018), 0.058),
                ((side * 0.112, 0.122, -0.021), 0.060),
                ((side * 0.134, 0.128, -0.026), 0.050),
                ((side * 0.153, 0.132, -0.029), 0.045),
            ],
            rubber,
            14,
            flatten=1.16,
        )
        swept(
            [
                ((side * 0.132, 0.128, -0.026), 0.047),
                ((side * 0.158, 0.133, -0.028), 0.039),
                ((side * 0.17, 0.137, -0.032), 0.023),
            ],
            "666e63",
            14,
            flatten=1.19,
        )
    face_patch(
        -0.002,
        0.137,
        [(0.073, 0.022, 0.004), (0.062, 0.017, 0.005), (0.027, 0.015, 0.008)],
        ["544f47", "706b5e", "6a665e"],
        -0.08,
    )


def sculpt_hand(side, paint, glove):
    # Hand segments are blocked in together and remeshed as one surface.
    # Overlapping palm, webbing and knuckles therefore share smooth normals.
    global current
    joint = current
    current = ["Hand", (0, 0, 0), None, [], [], [], [], {}]
    palm = 1.11 if glove else 1
    try:
        garment(
            [
                (-0.362, -0.006 * side, -0.002, 0.023 * palm, 0.034 * palm, 0.002),
                (-0.348, -0.006 * side, -0.001, 0.027 * palm, 0.040 * palm, 0.003),
                (-0.32, -0.002 * side, 0, 0.028 * palm, 0.041 * palm, 0.002),
                (-0.298, 0.003 * side, 0.004, 0.025 * palm, 0.030 * palm, 0.002),
                (-0.275, 0, 0.003, 0.022 * palm, 0.026 * palm, 0.001),
            ],
            [paint] * 4,
            14,
        )
        for z, length, bend, volume in [
            (-0.027, 0.046, 0.028, 0.0085),
            (-0.009, 0.063, 0.034, 0.0097),
            (0.011, 0.069, 0.033, 0.010),
            (0.029, 0.057, 0.028, 0.0095),
        ]:
            swept(
                [
                    ((-0.001 * side, -0.329, z), volume * palm),
                    ((-0.004 * side, -0.356, z * 1.09), volume * palm),
                    (
                        (-bend * 0.48 * side, -0.348 - length * 0.64, z * 1.12),
                        volume * 0.86 * palm,
                    ),
                    ((-bend * side, -0.351 - length, z * 1.16), volume * 0.65 * palm),
                    (
                        (-(bend + 0.005) * side, -0.351 - length, z * 1.17),
                        volume * 0.29 * palm,
                    ),
                ],
                paint,
                8,
                2,
            )
        swept(
            [
                ((0.003 * side, -0.303, 0.021), 0.021 * palm),
                ((-0.018 * side, -0.317, 0.043), 0.016 * palm),
                ((-0.034 * side, -0.343, 0.053), 0.012 * palm),
                ((-0.052 * side, -0.355, 0.043), 0.011 * palm),
                ((-0.06 * side, -0.353, 0.038), 0.004 * palm),
            ],
            paint,
            10,
            3,
        )
        mesh = bpy.data.meshes.new("Hand blockout")
        mesh.from_pydata(current[3], [], current[4])
        mesh.update()
    finally:
        current = joint

    obj = bpy.data.objects.new("Hand blockout", mesh)
    group.objects.link(obj)
    try:
        remesh = obj.modifiers.new("Palm and finger union", "REMESH")
        remesh.mode = "VOXEL"
        remesh.voxel_size = 0.0032
        smooth = obj.modifiers.new("Knuckle smoothing", "SMOOTH")
        smooth.factor = 0.77
        smooth.iterations = 4
        decimate = obj.modifiers.new("Hand export budget", "DECIMATE")
        decimate.ratio = 0.071
        edited = obj.evaluated_get(bpy.context.evaluated_depsgraph_get())
        result = edited.to_mesh()
        try:
            add(
                [(v.co.x, v.co.z, -v.co.y) for v in result.vertices],
                [tuple(p.vertices) for p in result.polygons],
                paint,
                True,
            )
        finally:
            edited.to_mesh_clear()
    finally:
        bpy.data.objects.remove(obj, do_unlink=True)
        bpy.data.meshes.remove(mesh)


for s, side in [(1, "R"), (-1, "L")]:
    part("Thigh" + side, (s * 0.108, 0.89, 0), costume)
    leg = 0.111 if rigger else 0.088 if sprinter or listener else 0.103
    thigh = garment(
        [
            (-0.443, -0.001 * s, 0, leg * 0.66, 0.065, 0.005),
            (-0.411, 0, 0.006, leg * 0.81, 0.078, 0.007),
            (-0.374, -0.005 * s, 0.004, leg * 0.84, 0.078, 0.009),
            (-0.339, -0.007 * s, 0.000, leg * 0.79, 0.078, 0.012),
            (-0.295, -0.008 * s, 0.008, leg * 0.88, 0.091, 0.011),
            (-0.247, 0.002 * s, 0.002, leg * 0.94, 0.101, 0.016),
            (-0.181, 0.002 * s, -0.004, leg * 0.97, 0.101, 0.013),
            (-0.114, 0.005 * s, 0.004, leg, 0.106, 0.009),
            (-0.032, 0.004 * s, -0.006, leg * 0.98, 0.109, 0.007),
            (0.036, 0, -0.008, leg * 0.96, 0.102, 0.004),
        ],
        [pants] * 9,
        20,
        s,
        drape=0.016,
        joint_shell=True,
    )
    if rigger or (costume == "Deckhand" and s == 1):
        a = 0.7 if s == 1 else pi - 0.7
        panel(
            thigh,
            [
                (-0.277, a, 0.47, 0),
                (-0.246, a, 0.54, 0.014),
                (-0.144, a, 0.52, 0.018),
                (-0.114, a - 0.1 * s, 0.51, 0.013),
                (-0.095, a - 0.1 * s, 0.44, 0),
            ],
            lining,
            10,
        )
        panel(
            thigh,
            [
                (-0.141, a, 0.57, 0.015),
                (-0.113, a - 0.1 * s, 0.58, 0.016),
                (-0.100, a - 0.1 * s, 0.53, 0.004),
            ],
            "675748" if rigger else "4b5454",
        )

    part("Shin" + side, (0, -0.403, 0), "Thigh" + side)
    shin = garment(
        [
            (-0.407, 0, -0.003, 0.066, 0.074, 0.004),
            (-0.347, 0, -0.007, 0.068, 0.076, 0.003),
            (-0.282, 0.003 * s, -0.012, 0.073, 0.080, 0.008),
            (-0.245, -0.004 * s, -0.015, 0.077, 0.086, 0.009),
            (-0.219, -0.004 * s, -0.011, 0.084, 0.091, 0.005),
            (-0.19, 0, -0.012, 0.086, 0.086, 0.006),
            (-0.148, 0.004 * s, -0.012, leg * 0.88, 0.088, 0.007),
            (-0.083, 0.004 * s, -0.009, leg * 0.84, 0.093, 0.012),
            (-0.021, -0.001 * s, -0.005, leg * 0.8, 0.083, 0.006),
            (0.043, 0, 0, leg * 0.65, 0.071, 0.003),
        ],
        [
            rubber,
            rubber,
            pants,
            pants,
            trim if not bloom or s == -1 else lining,
            pants,
            pants,
            pants,
            pants,
        ],
        20,
        -s,
        drape=0.013,
        joint_shell=True,
    )
    if rigger:
        panel(
            shin,
            [
                (-0.137, 1.58, 0.35, 0),
                (-0.114, 1.58, 0.7, 0.021),
                (-0.056, 1.59, 0.83, 0.036),
                (-0.038, 1.57, 0.66, 0.020),
                (-0.027, 1.56, 0.44, 0.009),
            ],
            lining,
            10,
        )

    part("Boot" + side, (0, -0.385, 0), "Shin" + side)
    shoe = 0.064 if sprinter else 0.076

    def boot_shape(point, t, a):
        x, y, z = point
        toe = envelope(a, pi / 2, 0.65)
        x -= s * 0.013 * toe * (1 - t)
        y += toe * 0.011 * (1 - t) ** 2
        return (x, y, z), 0

    # One material/primitive per boot to preserve the existing draw batching.
    garment(
        [
            (-0.101, -0.003 * s, 0.049, shoe, 0.136, 0),
            (-0.093, -0.003 * s, 0.049, shoe + 0.004, 0.142, 0),
            (-0.080, -0.004 * s, 0.049, shoe + 0.004, 0.147, 0),
            (-0.068, -0.004 * s, 0.044, shoe, 0.142, 0.002),
            (-0.035, 0, 0.034, shoe - 0.006, 0.124, 0.004),
            (0.004, 0, 0.005, 0.066, 0.088, 0.004),
            (0.032, 0, -0.003, 0.063, 0.074, 0.005),
        ],
        [rubber] * 6,
        22,
        deform=boot_shape,
    )

    part("Arm" + side, (s * 0.224, 0.438, 0), "Spine")
    bare = sprinter and s == 1
    sleeve_paint = skin if bare else coat
    arm = garment(
        [
            (-0.335, -0.004 * s, 0, sleeve * 0.67, 0.056, 0.004),
            (-0.295, -0.001 * s, -0.002, sleeve * 0.85, 0.068, 0.007),
            (-0.237, 0.003 * s, -0.004, sleeve * 0.81, 0.071, 0.009),
            (-0.176, 0.004 * s, -0.001, sleeve * 0.89, 0.075, 0.011),
            (-0.14, 0.002 * s, 0.001, sleeve * 0.93, 0.084, 0.006),
            (-0.112, -0.006 * s, 0.002, sleeve * 0.95, 0.084, 0.005),
            (-0.069, -0.011 * s, -0.003, sleeve, 0.089, 0.011),
            (-0.016, -0.021 * s, -0.004, sleeve * 1.02, 0.09, 0.007),
            (0.042, -0.029 * s, -0.004, sleeve * 0.76, 0.077, 0.007),
            (0.073, -0.038 * s, -0.005, sleeve * 0.37, 0.059, 0.004),
        ],
        [sleeve_paint] * 4
        + [trim if costume in {"Deckhand", "Listener"} else sleeve_paint]
        + [sleeve_paint] * 4,
        20,
        s,
        drape=0.01 if bare else 0.017,
        joint_shell=True,
    )
    if rigger:
        a = 0.93 if s == 1 else pi - 0.93
        panel(
            arm,
            [
                (-0.158, a, 0.51, 0),
                (-0.125, a, 0.78, 0.016),
                (-0.057, a, 0.99, 0.027),
                (0.011, a, 0.85, 0.02),
                (0.05, a, 0.64, 0),
            ],
            lining,
            10,
        )

    part("Fore" + side, (0, -0.295, 0), "Arm" + side)
    garment(
        [
            (-0.291, 0.001 * s, 0.004, sleeve * 0.49, 0.036, 0.002),
            (-0.267, 0.002 * s, 0.003, sleeve * 0.59, 0.044, 0.003),
            (-0.24, -0.002 * s, 0.004, sleeve * 0.67, 0.052, 0.007),
            (-0.198, -0.002 * s, 0.003, sleeve * 0.72, 0.056, 0.011),
            (-0.151, -0.004 * s, 0.001, sleeve * 0.81, 0.064, 0.008),
            (-0.102, -0.002 * s, -0.005, sleeve * 0.89, 0.071, 0.011),
            (-0.052, -0.002 * s, -0.008, sleeve * 0.88, 0.072, 0.008),
            (-0.013, -0.002 * s, -0.006, sleeve * 0.85, 0.067, 0.006),
            (0.042, 0, -0.002, sleeve * 0.63, 0.058, 0.003),
        ],
        [skin if bare else lining] + [sleeve_paint] * 7,
        20,
        -s,
        drape=0.008 if bare else 0.014,
        joint_shell=True,
    )
    sculpt_hand(s, rubber if rigger else skin, rigger)


finish_infected((1 + variant * 1.45, 0, 8))
