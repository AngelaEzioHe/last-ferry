"""Original linked stock and countertop props for the harbour environment kit."""

from math import pi, sin, cos
from environment import Part, ink

steel, rim, iron = "Metal788989", "Metald1ccaf", "Metal303737"
rubber, ivory, green = "Resin171c21", "Resind2c6a3", "Enamel165453"
red, brass, paper = "Enamelb93120", "Metaldb9748", "Papere4d2ab"
warm, cold = "Lffb05e", "Lb8f6fa"


def drink(label, plastic, cap):
    p = Part("Stock_" + label)
    p.lathe(
        [
            (0, 0.035, plastic),
            (0.008, 0.046, plastic),
            (0.023, 0.047, plastic),
            (0.036, 0.044, plastic),
            (0.047, 0.047, plastic),
            (0.183, 0.047, ink(label)),
            (0.19, 0.046, plastic),
            (0.2, 0.047, plastic),
            (0.223, 0.044, plastic),
            (0.254, 0.021, plastic),
            (0.269, 0.021, plastic),
            (0.274, 0.024, cap),
            (0.295, 0.024, cap),
            (0.297, 0.021, cap),
        ]
    )
    return p


def tin(label, tall):
    p = Part("Stock_" + label)
    r, h = (0.045, 0.167) if tall else (0.064, 0.113)
    p.lathe(
        [
            (0, r - 0.006, steel),
            (0.006, r, rim),
            (0.012, r - 0.002, steel),
            (h - 0.012, r - 0.002, ink(label)),
            (h - 0.007, r - 0.006, steel),
            (h - 0.003, r - 0.005, rim),
            (h, r - 0.005, rim),
            (h, r - 0.009, steel),
        ],
        14,
    )
    p.box(0, h + 0.001, -0.007, 0.016, 0.003, 0.031, rim)
    p.box(0, h + 0.003, -0.013, 0.009, 0.001, 0.01, iron)
    return p


def carton(label, colour):
    p = Part("Stock_" + label)
    p.box(0, 0.12, 0, 0.154, 0.24, 0.082, colour)
    for d in (-1, 1):
        p.panel(0, 0.12, 0.0414 * d, 0.154, 0.24, ink(label), pi if d < 0 else 0)
        p.panel(0.0775 * d, 0.12, 0, 0.082, 0.24, ink("Facts"), pi / 2 * d)
    p.box(0, 0.241, 0, 0.153, 0.002, 0.012, paper)
    return p


def pouch(label, colour):
    p = Part("Stock_" + label)
    # Heat-crimped foil, pinched shoulders, sloped seams, a puffed centre.
    rows = [
        (0, 0.084, 0.03),
        (0.045, 0.094, 0.055),
        (0.163, 0.09, 0.047),
        (0.218, 0.092, 0.005),
        (0.233, 0.092, 0.003),
    ]
    for s in (-1, 1):
        for k, ((y, w, d), (Y, W, D)) in enumerate(zip(rows, rows[1:])):

            def row(y, w, d):
                return [
                    (w * (i / 2 - 1), y + 0.004 * sin(i * 2 + y * 9), s * (0.002 + d * sin(i * pi / 4)))
                    for i in range(5)
                ]

            a, b = row(y, w, d), row(Y, W, D)
            for i in range(4):
                p.quad(
                    [a[i], a[i + 1], b[i + 1], b[i]],
                    ink(label) if s > 0 else colour,
                    i / 4,
                    y / 0.233,
                    (i + 1) / 4,
                    Y / 0.233,
                )
    for s in (-1, 1):
        for (y, w, d), (Y, W, D) in zip(rows, rows[1:]):
            p.quad([(s * w, y, -0.003), (s * w, y, 0.003), (s * W, Y, 0.003), (s * W, Y, -0.003)], colour)
    p.box(0, 0.231, 0, 0.184, 0.004, 0.007, colour)
    p.box(0, 0.002, 0, 0.169, 0.003, 0.051, colour)
    return p


def shopping_bag():
    p = Part("Prop_CarryBag")
    rows = [(0, 0.16, 0.088), (0.066, 0.175, 0.106), (0.31, 0.161, 0.089), (0.355, 0.165, 0.092)]
    for s in (-1, 1):
        for (y, x, z), (Y, X, Z) in zip(rows, rows[1:]):

            def edge(t, u, v):
                return [
                    (
                        (i - 3) * u / 3,
                        t + 0.009 * sin(i * 3 + s) * t,
                        v * s + 0.009 * sin(i * 4 + t * 7) * sin(i * pi / 6),
                    )
                    for i in range(7)
                ]

            a, b = edge(y, x, z), edge(Y, X, Z)
            for i in range(6):
                p.quad([a[i], a[i + 1], b[i + 1], b[i]], ink("Bag"), i / 6, y / 0.355, (i + 1) / 6, Y / 0.355)
            for d in (-1, 1):
                p.quad(
                    [
                        (s * x, y, d * z),
                        (s * (x - 0.08 * y), y, 0),
                        (s * (X - 0.08 * Y), Y, 0),
                        (s * X, Y, d * Z),
                    ],
                    "Paper9d7643",
                )
        p.pipe(
            [
                (
                    0.083 * cos(i * pi / 10),
                    0.328 + 0.166 * sin(i * pi / 10),
                    s * (0.094 - 0.042 * sin(i * pi / 10)),
                )
                for i in range(11)
            ],
            0.005,
            "Paperb59061",
        )
    p.box(0, 0.01, 0, 0.313, 0.013, 0.167, "Paper8d6635")
    return p


def basket():
    p = Part("Prop_Basket")
    resin = "Resincb311d"
    # On its side, opening faces +Z.
    p.box(0, 0.173, -0.135, 0.46, 0.294, 0.014, resin)
    for s in (-1, 1):
        for y, z in [(0.148, -0.132), (0.166, 0.084), (0.174, 0.152)]:
            p.box(0, 0.174 + s * y, z, 0.53, 0.019, 0.019, resin)
            p.box(s * 0.255, 0.174, z, 0.017, 0.344, 0.019, resin)
        for i in range(17):
            p.box((i - 8) * 0.03, 0.174 + s * 0.161, 0, 0.011, 0.012, 0.301, resin, (-s * 0.092, 0, 0))
        for i in range(10):
            p.box(s * 0.244, 0.043 + i * 0.029, 0.005, 0.012, 0.012, 0.295, resin, (0, s * 0.08, 0))
        p.box(s * 0.255, 0.174, 0.154, 0.026, 0.347, 0.026, resin)
        p.pipe(
            [(s * 0.267, 0.173, 0.113), (s * 0.267, 0.027, 0.31), (s * 0.22, 0.018, 0.33), (0, 0.018, 0.33)],
            0.009,
            rubber,
        )
        p.tube((s * 0.245, 0.174, 0.115), (s * 0.278, 0.174, 0.115), 0.018, steel)
    p.box(0, 0.34, 0.135, 0.535, 0.023, 0.054, resin)
    return p


def radio():
    p = Part("Prop_Radio")
    p.box(0, 0.118, 0, 0.377, 0.228, 0.124, rubber)
    p.box(0, 0.118, 0.064, 0.36, 0.204, 0.008, steel)
    p.box(-0.149, 0.118, 0.072, 0.022, 0.204, 0.015, iron)
    p.tube((-0.049, 0.116, 0.067), (-0.049, 0.116, 0.078), 0.088, rubber, 24)
    for j in range(-10, 11):
        p.box(-0.05, 0.117 + j * 0.008, 0.08, 0.171, 0.003, 0.004, iron)
    p.panel(0.115, 0.178, 0.071, 0.112, 0.058, ink("Dial"))
    for x in (0.085, 0.145):
        p.tube((x, 0.083, 0.067), (x, 0.083, 0.098), 0.026, rubber, 14)
        p.tube((x, 0.083, 0.098), (x, 0.083, 0.101), 0.02, rim, 14)
    p.pipe([(-0.151, 0.23, 0), (-0.151, 0.303, 0), (0.151, 0.303, 0), (0.151, 0.23, 0)], 0.009, iron)
    p.box(0, 0.304, 0, 0.221, 0.024, 0.027, rubber)
    p.pipe([(-0.144, 0.223, -0.043), (-0.326, 0.55, -0.051), (-0.552, 0.65, -0.102)], 0.004, steel)
    p.box(0.077, 0.235, 0.024, 0.045, 0.017, 0.028, red)
    return p


def till():
    p = Part("Prop_Register")
    p.box(0, 0.063, 0, 0.524, 0.126, 0.39, iron)
    p.box(0, 0.075, 0.201, 0.509, 0.087, 0.022, steel)
    p.box(0, 0.068, 0.214, 0.155, 0.016, 0.013, rubber)
    p.box(0, 0.179, -0.016, 0.493, 0.124, 0.335, ivory)
    p.box(0, 0.285, -0.094, 0.493, 0.152, 0.198, ivory)
    p.box(-0.07, 0.289, 0.009, 0.292, 0.118, 0.021, rubber)
    p.panel(-0.07, 0.29, 0.021, 0.268, 0.085, ink("Sale", True))
    p.box(0.153, 0.358, -0.085, 0.133, 0.013, 0.025, rubber)
    for i in range(14):
        p.box(-0.214 + i * 0.014, 0.361, -0.121, 0.006, 0.001, 0.096, iron)
    for s in [-1, 1]:
        p.tube((s * 0.23, 0.194, 0.15), (s * 0.23, 0.194, 0.16), 0.009, steel)
        p.box(s * 0.23, 0.194, 0.161, 0.012, 0.002, 0.001, iron)
        for i in range(3):
            p.box(s * 0.176, 0.138 + i * 0.016, 0.153, 0.109, 0.005, 0.005, iron)
    p.box(0.151, 0.283, 0.009, 0.118, 0.084, 0.019, green)
    for i in range(11):
        for j in range(4):
            c = (red if j == 0 else green) if i == 10 else rubber if i < 3 else "Resin938e78"
            p.box(-0.206 + 0.041 * i, 0.251, 0.028 + 0.033 * j, 0.035, 0.019, 0.026, c)
    p.box(0, 0.011, 0.016, 0.532, 0.017, 0.43, rubber)
    p.tube((0.231, 0.075, 0.211), (0.231, 0.075, 0.221), 0.015, brass)
    return p


def receipt():
    p = Part("Prop_Receipt")
    path = [
        (0, 0),
        (0.025, 0.045),
        (0.025, 0.084),
        (-0.052, 0.126),
        (-0.098, 0.16),
        (-0.093, 0.207),
        (-0.111, 0.269),
        (-0.171, 0.329),
        (-0.29, 0.344),
        (-0.351, 0.365),
        (-0.358, 0.407),
    ]
    for i, ((y, z), (Y, Z)) in enumerate(zip(path, path[1:])):
        for j in range(8):

            def point(k, y, z):
                return (
                    (k - 4) * 0.011 + 0.05 * z,
                    y + 0.002 * sin(k + z * 36),
                    z + (0.009 * cos(k * 7.5) if z > 0.4 else 0),
                )

            p.quad(
                [point(j, y, z), point(j + 1, y, z), point(j + 1, Y, Z), point(j, Y, Z)],
                ink("Slip"),
                j / 8,
                1 - i / 10,
                (j + 1) / 8,
                1 - (i + 1) / 10,
            )
    return p
