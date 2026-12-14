"""Tide Mart. blender -b --factory-startup --python-exit-code 1 -P blender/tide_mart.py -- tests/results/05b/export"""

import sys
from pathlib import Path
from math import pi, sin, cos
from random import Random

sys.path.insert(0, str(Path(__file__).resolve().parent))
from environment import Library, Part, ink
from market_props import (
    steel,
    rim,
    iron,
    rubber,
    ivory,
    green,
    red,
    brass,
    paper,
    warm,
    cold,
    tin,
    carton,
    pouch,
    drink,
    till,
    basket,
    shopping_bag,
    receipt,
    radio,
)

shop = Library("TideMart", (46, 0, 48))
place = shop.place
rng = Random(281)
R = rng.uniform
cream, dark, teal = "Enamelddd1b4", "Metal15252a", "Enamel157570"
glass = "Glass80b2bd"
half = pi / 2


def front():
    p = Part("Shell_Fascia")
    box = p.box
    box(0, 4.16, 0, 16.18, 1.64, 0.74, dark)
    box(0, 4.25, 0.34, 15.95, 1.28, 0.164, red)
    p.panel(0, 4.25, 0.435, 15.75, 1.18, ink("Hero", True))
    for y, c in [(4.92, steel), (4.88, rim), (3.625, iron), (3.56, "Lfc502b")]:
        box(0, y, 0.424, 16, 0.038, 0.074, c)
    box(0, 3.38, 0.566, 16.12, 0.179, 1.95, iron)
    for i in range(33):
        box(i * 0.49 - 7.84, 3.265, 0.582, 0.039, 0.046, 1.83, steel)
    for s in (-1, 1):
        box(3.75 * s, 3.245, 0.842, 3.92, 0.058, 0.196, dark)
        box(3.75 * s, 3.209, 0.842, 3.72, 0.022, 0.141, cold if s < 0 else warm)
        box(s * 7.28, 1.66, 0, 1.45, 3.36, 0.54, green)
        for i in range(8):
            box(s * (6.68 + i * 0.164), 1.686, 0.284, 0.063, 3.196, 0.055, teal)
        # Sliding leaves parked behind the shop windows. The 3.96 m opening stays clear.
        box(s * 4.29, 0.339, 0, 4.61, 0.678, 0.315, teal)
        box(s * 4.29, 0.692, 0.014, 4.61, 0.052, 0.42, steel)
        for x in [2.034, 3.98, 5.28, 6.555]:
            box(s * x, 1.65, 0, 0.093, 3.3, 0.238, dark)
            box(s * x, 1.65, 0.125, 0.045, 3.3, 0.016, rim)
        for y in [2.78, 3.21]:
            box(s * 4.28, y, 0, 4.61, 0.069, 0.203, iron)
        for x in (2.05, 3.87):
            box(s * x, 1.42, 0.189, 0.079, 2.71, 0.086, steel)
        for y in [0.094, 1.14, 2.752]:
            box(s * 2.961, y, 0.189, 1.89, 0.072, 0.087, iron)
        box(s * 2.97, 1.17, 0.238, 1.83, 0.073, 0.012, red)
        box(s * 2.97, 1.239, 0.238, 1.83, 0.029, 0.012, cream)
        p.pipe(
            [
                (s * 2.15, 0.897, 0.202),
                (s * 2.15, 0.934, 0.326),
                (s * 2.15, 1.668, 0.326),
                (s * 2.15, 1.695, 0.202),
            ],
            0.023,
            rim,
        )
        for h in [0.177, 0.408, 0.632]:
            box(s * 4.32, h, 0.166, 4.66, 0.023, 0.032, iron)
        for i in range(6):
            box(s * R(2.18, 6.44), 3.452, 1.546, 0.017, 0.073, 0.02, steel)
    box(0, 0.043, 0.07, 3.96, 0.086, 0.49, steel)
    for i in range(4):
        box(0, 0.091, 0.02 + i * 0.065, 3.93, 0.011, 0.017, dark)
    box(0, 2.962, 0, 4, 0.476, 0.196, iron)
    p.panel(0, 2.991, 0.105, 3.81, 0.391, ink("Hours", True))
    p.panel(0, 3.38, 1.548, 16.09, 0.149, ink("Stripe"))
    # Projecting double-faced drum sign and bracket.
    for y in [3.92, 4.59]:
        box(-6.69, y, 1.05, 0.079, 0.068, 1.39, steel)
    p.tube((-6.858, 4.25, 1.62), (-6.52, 4.25, 1.62), 0.671, dark, 32)
    for s in (-1, 1):
        x = -6.69 + s * 0.174
        for i in range(32):
            a, b = [i * pi / 16, (i + 1) * pi / 16]

            def edge(t):
                return (x, 4.25 + 0.614 * sin(t), 1.62 - s * 0.614 * cos(t))

            p.add(
                [(x, 4.25, 1.62), edge(a), edge(b)],
                [(0, 1, 2)],
                ink("Round", True),
                [0.5, 0.5, 0.5 + 0.5 * cos(a), 0.5 + 0.5 * sin(a), 0.5 + 0.5 * cos(b), 0.5 + 0.5 * sin(b)],
            )
    place(p, (46, 0, 55))
    g = Part("Pane_Windows")
    for s in [-1, 1]:
        g.panel(s * 4.3, 1.958, 0, 4.535, 2.49, glass)
        g.panel(s * 2.964, 1.406, 0.184, 1.81, 2.648, glass)
    place(g, (46, 0, 55))
    a = Part("Detail_WindowCards")
    for x, y, z, w, h, label in [
        (-3.51, 1.887, 0.247, 0.57, 0.84, "Last"),
        (-5.91, 1.633, 0.08, 0.91, 1.31, "Citrus"),
        (5.92, 1.76, 0.08, 0.9, 1.37, "Ice"),
        (2.788, 1.902, 0.25, 0.743, 0.53, "Closed"),
    ]:
        a.panel(x, y, z, w, h, ink(label), curl=0.029, slices=8)
        for s in [-1, 1]:
            a.box(
                x + s * w * 0.39, y + h * 0.48, z + 0.017, 0.19, 0.05, 0.006, "Paperc1b193", (0, 0, s * 0.36)
            )
    for i in range(11):
        angle = i * 0.571
        a.pipe(
            [
                (4.61 + cos(angle) * u, 1.97 + sin(angle + R(-0.18, 0.18)) * u, 0.012)
                for u in (0, 0.112, R(0.178, 0.32), R(0.38, 0.683))
            ],
            0.0026,
            rim,
            3,
        )
    a.box(4.635, 1.934, 0.026, 0.067, 1.81, 0.007, "Paperbba778", (0, 0, 0.603))
    a.box(4.635, 1.934, 0.031, 0.062, 1.69, 0.007, "Paperbba778", (0, 0, -0.616))
    place(a, (46, 0, 55))


def shell():
    p = Part("Shell_Lining")
    box = p.box
    for s in [-1, 1]:
        box(s * 7.867, 2.266, 0, 0.107, 4.45, 13.7, "Walla1aaa0")
        for y, h, c in [
            (0.22, 0.255, iron),
            (0.785, 1.04, green),
            (1.36, 0.115, teal),
            (1.449, 0.049, red),
            (3.73, 0.063, iron),
        ]:
            box(s * 7.798, y, 0, 0.059, h, 13.7, c)
        for z in (-6.5, -4.12, -0.43, 2.87, 6.18):
            box(s * 7.765, 2.29, z, 0.127, 4.39, 0.16, iron)
        for i in range(5):
            box(s * (0.41 + i * 1.65), 4.464, 0, 0.042, 0.08, 13.74, steel)
        for z in [-5.5, -0.42, 4.04]:
            box(s * 3.91, 4.255, z, 3.41, 0.172, 0.45, iron)
            for dx in [-1.35, 1.35]:
                box(s * 3.91 + dx, 4.397, z, 0.031, 0.218, 0.231, steel)
            for dz in [-0.116, 0.116]:
                box(s * 3.91, 4.149, z + dz, 3.18, 0.05, 0.051, cold if z == -0.42 else steel)
    box(0, 2.247, -6.84, 15.74, 4.49, 0.113, "Wallb3ae91")
    for z in [-6, -4, -2, 0, 2, 4, 6]:
        box(0, 4.47, z, 15.8, 0.072, 0.052, steel)
    for y, h, c in [(0.2, 0.23, iron), (0.78, 1.04, green), (1.4, 0.17, teal), (1.55, 0.052, red)]:
        box(0, y, -6.75, 15.69, h, 0.102, c)
    p.panel(-2.2, 2.64, -6.768, 10.67, 1.868, ink("Mural"))
    for x in [-7.6, -5.32, 3.35, 7.41]:
        box(x, 2.275, -6.66, 0.152, 4.36, 0.136, iron)
    for x in [1.51, 4.64]:
        box(x, 2.318, -6.62, 0.036, 2.7, 0.063, steel)
    box(3, 2.951, -6.532, 2.831, 0.644, 0.167, iron)
    p.panel(3, 2.951, -6.437, 2.708, 0.55, ink("Spare", True))
    box(3, 2.603, -6.42, 1.74, 0.046, 0.238, warm)
    for x, y, k in [(2.57, 2, "Repair"), (3.78, 2.01, "Last")]:
        p.panel(x, y, -6.742, 0.72, 0.314 if k == "Repair" else 0.777, ink(k), curl=0.042, slices=9)
        box(x, y + (0.154 if k == "Repair" else 0.39), -6.731, 0.21, 0.052, 0.007, paper)
    for side, z, label in [(1, 4.524, "Last"), (-1, 4.74, "Ice")]:
        p.panel(side * 7.719, 2.59, z, 1.47, 2.09, ink(label), -side * half)
    # Cashier's noticeboard and a clock stopped at the time of the last sale.
    box(7.725, 2.21, 0.91, 0.108, 1.576, 2.37, iron)
    box(7.662, 2.21, 0.91, 0.023, 1.447, 2.25, "Paper876140")
    for i, (z, y) in enumerate(
        [(0.166, 2.454), (0.58, 2.43), (1.13, 2.458), (1.662, 2.27), (0.349, 1.95), (0.935, 1.934)]
    ):
        b = Part("Detail_Pin" + str(i))
        b.panel(
            0,
            0,
            0,
            0.41,
            0.591,
            ink(["Slip", "Repair", "Last", "Citrus", "Slip", "Deal"][i]),
            curl=0.025,
            slices=9,
        )
        b.tube((0, 0.246, -0.019), (0, 0.246, 0.017), 0.018, red)
        place(b, (53.627 - i * 0.006, y, 48 + z), -half, roll=R(-0.26, 0.26))
    for x, r, col in [(7.75, 0.433, iron), (7.649, 0.392, cream)]:
        p.tube((x, 2.43, -4.98), (x - 0.104, 2.43, -4.98), r, col, 32)
    for i in range(12):
        a = i * pi / 6
        p.tube(
            (7.54, 2.43 + 0.308 * cos(a), -4.98 + 0.308 * sin(a)),
            (7.54, 2.43 + 0.365 * cos(a), -4.98 + 0.365 * sin(a)),
            0.013,
            dark,
        )
    p.pipe([(7.533, 2.531, -4.79), (7.533, 2.43, -4.98), (7.533, 2.685, -5.16)], 0.016, iron)
    p.tube((7.527, 2.43, -4.98), (7.48, 2.43, -4.98), 0.029, red)
    for i in range(8):
        box(-7.04, 2.56 - i * 0.13, -6.458, 0.76, 0.051, 0.075, iron)
    # Flexible mains, strain relief and a dead lamp
    for s in [1, -1]:
        p.pipe(
            [
                (-7.418 + t * 0.505, 4.275 - 0.75 * sin(t * pi / 17) + s * 0.1, -3 + 0.38 * sin(t * 0.3))
                for t in range(18)
            ],
            0.017,
            dark,
        )
    p.pipe([(6, 4.46, 1.1), (6, 3.59, 1.1), (6.15, 3.188, 1.32), (6.09, 2.887, 1.341)], 0.023, rubber)
    box(6.09, 2.853, 1.341, 0.11, 0.17, 0.069, steel)
    for i in range(3):
        x = 5.16 + i * 0.177
        p.pipe(
            [(x, 4.5, -6.72), (x, 3.2, -6.72), (x + 0.34, 2.94, -6.72), (x + 0.34, 1.43, -6.72)], 0.043, steel
        )
    box(5.74, 1.92, -6.658, 1.076, 1.49, 0.154, iron)
    box(5.74, 1.92, -6.555, 0.914, 1.331, 0.046, steel)
    for i in range(7):
        box(5.74, 2.444 - i * 0.051, -6.525, 0.6, 0.017, 0.028, dark)
    box(6.076, 1.808, -6.51, 0.057, 0.163, 0.048, brass)
    place(p, (46, 0, 48))
    # Slim hazard-striped support. The belt leans against the backplate.
    jig = Part("Fit_BeltStand")
    jig.box(0, 0.033, 0, 0.514, 0.066, 0.287, iron)
    jig.box(0, 0.194, -0.101, 0.471, 0.311, 0.034, "Enamelc79038")
    jig.box(0, 0.355, -0.102, 0.485, 0.018, 0.051, rim)
    for i in range(7):
        jig.box(-0.194 + i * 0.064, 0.033, 0.144, 0.021, 0.064, 0.003, brass, (0, 0, -0.44))
    place(jig, (49, 1.232, 43.079))


products = [
    drink("Lime", "Resin247468", "Resinebd45a"),
    drink("Cola", "Resin52261d", "Resincc3120"),
    tin("Sea", True),
    tin("Bean", False),
    tin("Fish", False),
    carton("Oat", "Paperdfaf63"),
    carton("Tea", "Paper457264"),
    pouch("Chip", "Resinec9532"),
    pouch("Nori", "Resin1b6159"),
]


def stock():
    p = Part("Fit_Gondola")
    box = p.box
    box(0, 0.173, 0, 2.398, 0.154, 0.763, dark)
    box(0, 1.04, 0, 2.317, 1.746, 0.039, iron)
    for x in (-1.181, 0, 1.181):
        for s in [-1, 1]:
            box(x, 1.097, s * 0.042, 0.048, 2.014, 0.055, steel)
        box(x, 0.18, 0, 0.058, 0.18, 0.814, iron)
    for y in [0.25, 0.624, 0.998, 1.372, 1.746]:
        box(0, y, 0, 2.396, 0.035, 0.81, "Enamelafae94")
        for s in [-1, 1]:
            box(0, y - 0.016, s * 0.41, 2.419, 0.067, 0.027, green)
            box(0, y + 0.017, s * 0.414, 2.423, 0.009, 0.029, rim)
            for x in [-1.156, 1.156]:
                p.pipe(
                    [(x, y + 0.029, s * 0.376), (x, y + 0.086, s * 0.357), (x, y + 0.086, s * 0.067)],
                    0.006,
                    steel,
                )
    box(0, 2.132, 0, 2.416, 0.19, 0.188, red)
    for side in [-1, 1]:
        x = 46 + side * 3.54
        place(p, (x, 0, 48), half)
        tag = Part("Detail_End" + ("East" if side > 0 else "West"))
        tag.box(0, 1.187, 1.208, 0.813, 1.853, 0.027, green)
        tag.panel(0, 1.319, 1.228, 0.772, 1.441, ink("Citrus" if side > 0 else "Ice"), curl=0.026, slices=8)
        tag.panel(0, 0.431, 1.23, 0.698, 0.207, ink("Deal"))
        for s in [-1, 1]:
            tag.panel(s * 0.099, 2.132, 0, 2.309, 0.163, ink("Food" if side > 0 else "Bar"), s * half)
            for j in range(5):
                y = 0.25 + j * 0.374
                for k in range(6):
                    if R(0, 1) > 0.86:
                        continue
                    tag.panel(
                        s * 0.425,
                        y - 0.012,
                        k * 0.38 - 1 + R(-0.05, 0.05),
                        0.139,
                        0.059,
                        ink(rng.choice(["TagA", "TagB", "TagC"])),
                        s * half,
                    )
                for lane in range(2):
                    for i in range(11):
                        if (
                            (j == 3 and 3 <= i <= 7 and side > 0)
                            or (j == 1 and i < 4)
                            or (side < 0 and j == 2 and i > 5)
                            or R(0, 1) < (0.22 if lane == 0 else 0.57)
                        ):
                            continue
                        kind = [[0, 1, 2], [3, 4, 3], [5, 6, 8], [7, 8, 7], [2, 1, 6]][j][(i // 4 + s) % 3]
                        if side < 0:
                            kind = [[2, 0, 0], [1, 2, 3], [0, 1, 2], [6, 5, 7], [4, 2, 3]][j][i // 4]
                        place(
                            products[kind],
                            (
                                x + s * (0.299 - lane * 0.162 + R(-0.019, 0.019)),
                                y + 0.018,
                                47 + i * 0.198 + R(-0.008, 0.008),
                            ),
                            half * s + R(-0.19, 0.19),
                            scale=R(0.93, 1.01),
                        )
        place(tag, (x, 0, 48))


def refrigeration():
    p = Part("Fit_Cooler")
    box = p.box
    box(0, 1.29, -0.366, 1.296, 2.39, 0.14, teal)
    for side in [-1, 1]:
        box(0.629 * side, 1.284, 0, 0.068, 2.39, 0.873, cream)
        for x in [0.589, 0.028]:
            box(x * side, 1.315, 0.408, 0.047, 1.883, 0.063, steel)
        box(0.55 * side, 1.284, 0.313, 0.029, 1.855, 0.032, cold)
        p.pipe(
            [
                (0.086 * side, 0.877, 0.42),
                (0.086 * side, 0.911, 0.468),
                (0.086 * side, 1.587, 0.468),
                (0.086 * side, 1.609, 0.42),
            ],
            0.015,
            rim,
        )
    box(0, 0.25, 0, 1.293, 0.303, 0.844, iron)
    for i in range(5):
        box(0, 0.158 + i * 0.048, 0.428, 1.161, 0.012, 0.024, steel)
    box(0, 2.354, 0, 1.315, 0.256, 0.89, iron)
    p.panel(0, 2.354, 0.449, 1.26, 0.215, ink("Cool", True))
    for j in range(5):
        y = 0.398 + j * 0.364
        box(0, y, 0, 1.2, 0.027, 0.701, steel)
        box(0, y, 0.356, 1.187, 0.044, 0.013, ivory)
        box(0, y - 0.02, 0.284, 1.1, 0.018, 0.017, cold)
    g = Part("Pane_Cooler")
    g.panel(0, 1.309, 0.408, 1.172, 1.845, glass)
    for side in [-1, 1]:
        x, z = 46 + side * 6.96, 45.66
        for obj in [p, g]:
            place(obj, (x, 0, z), -side * half)
        for j in range(5):
            for i in range(9):
                if R(0, 1) < 0.31 or (j == 1 and side > 0):
                    continue
                place(
                    products[(i // 4 + j) % 3],
                    (x - side * R(0.084, 0.208), 0.412 + j * 0.364, z + side * (i - 4) * 0.121),
                    -side * half + R(-0.23, 0.23),
                )
    f = Part("Fit_Freezer")
    f.box(0, 0.26, 0, 1.321, 0.313, 0.928, iron)
    for s in (-1, 1):
        f.box(s * 0.619, 0.623, 0, 0.085, 0.966, 0.924, cream)
        f.box(0, 0.643, s * 0.418, 1.27, 0.922, 0.092, teal)
        f.box(0, 1.119, s * 0.409, 1.302, 0.043, 0.085, rim)
        f.box(0, 1.002, s * 0.364, 1.145, 0.035, 0.023, cold)
        f.box(0.307 * s, 1.132, 0, 0.024, 0.032, 0.819, steel)
    f.box(0, 0.886, 0, 1.16, 0.027, 0.729, steel)
    f.panel(0, 0.776, 0.469, 1.11, 0.394, ink("Cool"))
    for i in range(9):
        f.box(0, 0.249 + 0.031 * i, 0.47, 1.025, 0.015, 0.009, iron)
        place(
            products[7 + i % 2], (41.79 + i % 3 * 0.39, 0.956, 42.671 + i // 3 * 0.221), R(-0.17, 0.17), half
        )
    g = Part("Pane_Lid")
    g.quad([(-0.6, 1.118, 0.37), (0.6, 1.118, 0.37), (0.6, 1.118, -0.37), (-0.6, 1.118, -0.37)], glass)
    for obj in [f, g]:
        place(obj, (42.2, 0, 43))


def checkout():
    p = Part("Fit_Checkout")
    box = p.box
    box(0, 0.18, 0, 3.78, 0.173, 0.797, iron)
    box(0, 0.651, 0, 3.81, 0.814, 0.861, green)
    box(0, 1.082, 0, 3.95, 0.084, 0.978, "Resinb7ac96")
    for s in (-1, 1):
        box(0, 1.076, 0.482 * s, 3.944, 0.051, 0.014, rim)
        for y, c in [(0.319, steel), (0.968, red), (0.912, cream)]:
            box(0, y, 0.439 * s, 3.79, 0.036, 0.024, c)
        for i in range(31):
            box(-1.823 + i * 0.121, 0.615, s * 0.436, 0.026, 0.557, 0.015, teal)
    p.panel(-0.48, 0.618, 0.457, 1.86, 0.473, ink("Desk"))
    p.panel(1.243, 0.615, 0.453, 0.562, 0.583, ink("Last"), curl=0.013, slices=6)
    p.quad(
        [(-1.974, 1.1245, 0.488), (1.974, 1.1245, 0.488), (1.974, 1.1245, -0.488), (-1.974, 1.1245, -0.488)],
        ink("Counter"),
    )
    place(p, (49.2, 0, 52))
    place(till(), (48.46, 1.125, 51.989))
    place(receipt(), (48.613, 1.485, 51.904))
    place(radio(), (49.51, 1.125, 51.846), -0.28)
    place(shopping_bag(), (50.09, 1.125, 52.052), -0.39)
    place(products[5], (50.039, 1.317, 52.052), -0.37, roll=0.09)
    place(products[1], (49.935, 1.125, 51.738), 0.51)
    place(products[4], (47.87, 1.125, 51.893), -0.5)
    d = Part("Detail_Change")
    for i in range(9):
        x, z = [
            (0, 0),
            (0.076, -0.023),
            (0.16, 0.012),
            (0.037, 0.059),
            (0.14, -0.075),
            (-0.145, 0.069),
            (0.085, 0.109),
            (0.144, -0.084),
            (0.15, -0.086),
        ][i]
        y = 0.004 * max(0, i - 6)
        d.tube((x, y, z), (x, y + 0.004, z), 0.018 + i % 3 * 0.003, brass if i % 2 else rim, 14)
        d.tube((x, y + 0.004, z), (x, y + 0.005, z), 0.013, steel if i % 2 else brass, 12)
    for i in range(3):
        x, z = 0.28 + i * 0.024, 0.016 + i * 0.043
        d.box(x, 0.002 + i * 0.002, z, 0.159, 0.002, 0.068, "Paper85a886", (0, 0.22 - i * 0.25, 0))
        d.box(x - 0.04, 0.0032 + i * 0.002, z, 0.019, 0.001, 0.051, "Paper426659", (0, 0.22 - i * 0.25, 0))
    # Abandoned spectacles with one folded temple
    for s in [-1, 1]:
        d.pipe(
            [
                (-1.158 + s * 0.042 + 0.036 * cos(j * pi / 8), 0.008, 0.011 + 0.024 * sin(j * pi / 8))
                for j in range(17)
            ],
            0.0024,
            brass,
            5,
        )
        d.pipe(
            [
                (-1.158 + s * 0.077, 0.008, 0.014),
                (-1.158 + s * 0.073, 0.014, -0.112),
                (-1.148 + s * 0.069, 0.006, -0.134),
            ],
            0.003,
            rubber,
        )
    d.box(-1.158, 0.008, 0.01, 0.023, 0.004, 0.004, brass)
    # Lost wallet with a photograph left inside
    d.box(0.777, 0.009, 0.091, 0.22, 0.017, 0.158, "Resin512d23", (0, -0.15, 0))
    d.box(0.814, 0.019, 0.115, 0.134, 0.005, 0.082, paper, (0, -0.26, 0))
    d.box(0.814, 0.022, 0.115, 0.118, 0.003, 0.072, "Paper46696b", (0, -0.26, 0))
    d.box(0.73, 0.023, 0.113, 0.068, 0.014, 0.119, "Resin753e29", (0, -0.14, 0))
    for i in range(3):
        d.quad(
            [
                (-0.954 + i * 0.097, 0.002, 0.054),
                (-0.851 + i * 0.097, 0.002, 0.072),
                (-0.809 + i * 0.097, 0.019, -0.116),
                (-0.894 + i * 0.097, 0.004, -0.144),
            ],
            ink("Slip"),
        )
    # Handwritten till note held by faded adhesive strips.
    d.panel(0.945, -0.434, 0.31, 0.325, 0.39, ink("Memo"), curl=0.043, slices=11)
    d.box(0.945, -0.241, 0.321, 0.174, 0.035, 0.004, "Paperac9565", (0, 0, -0.126))
    place(d, (48.976, 1.125, 52.159))
    # Warm task light in a flared metal shade
    lamp = Part("Fit_Pendant")
    lamp.lathe(
        [
            (0, 0.256, iron),
            (0.023, 0.256, teal),
            (0.158, 0.127, green),
            (0.182, 0.075, brass),
            (0.265, 0.051, iron),
        ],
        20,
    )
    lamp.tube((0, -0.018, 0), (0, -0.002, 0), 0.225, warm, 22)
    lamp.tube((0, 0.265, 0), (0, 2.14, 0), 0.012, rubber)
    place(lamp, (48.932, 2.39, 52.116))


def scatter():
    place(basket(), (44.345, 0, 55.59), 0.611)
    for x, z, yaw, k in [
        (44.822, 55.866, 1.19, 0),
        (45.264, 56.11, 0.645, 4),
        (44.919, 55.394, 2.62, 2),
        (48.77, 48.376, 0.69, 3),
        (48.686, 48.955, 1.58, 1),
        (43.178, 49.189, -0.65, 0),
        (43.382, 49.611, 1.69, 2),
        (43.81, 50.122, 1.113, 3),
        (43.89, 49.776, 0.79, 6),
    ]:
        h = [0.048, 0.048, 0.045, 0.064, 0.064, 0.042, 0.042][k]
        place(products[k], (x, (0.09 if z < 55 else 0) + h, z), yaw, -half)
    for i in range(10):
        p = Part("Detail_Torn" + str(i))
        for j in range(5):
            a, b = j * 0.046, (j + 1) * 0.046
            h = 0.043 * (j / 5) ** 5
            p.quad(
                [
                    (-0.074, h, a),
                    (0.074, h, a),
                    (0.074, 0.043 * ((j + 1) / 5) ** 5, b),
                    (-0.074, 0.043 * ((j + 1) / 5) ** 5, b),
                ],
                ink("Slip" if i % 3 else "Last"),
                0,
                j / 5,
                1,
                (j + 1) / 5,
            )
        place(p, (R(43.3, 46.8), 0.093, R(49.58, 54.76)), R(-3, 3))


front()
shell()
stock()
refrigeration()
checkout()
scatter()
shop.export(sys.argv[sys.argv.index("--") + 1])
