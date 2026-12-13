# Extend each of the thirteen pivoted meshes in local joint space.
def joint(name):
    global current
    current = next(o for o in parts if o[0] == name)


joint("Spine")
for s in (-1, 1):
    for i in range(3):
        bar((0.15 * s, 0.12 + i * 0.054, 0.105), (0.053 * s, 0.16 + i * 0.052, 0.145), 0.013, "644933")
    bar((0.168 * s, 0.36, 0.1), (0.13 * s, 0.51, 0.111), 0.054, cloth)
    ball((0.14 * s, 0.44, 0.142), (0.013, 0.014, 0.009), steel, 8)
for j in range(8):
    box((0.013, 0.046 + j * 0.059, 0.155), (0.019, 0.022, 0.009), iron)
box((-0.117, 0.368, 0.155), (0.077, 0.09, 0.007), white)
box((-0.117, 0.393, 0.161), (0.037, 0.025, 0.007), red)
if costume == "Rigger":
    # insulated suit, straps and twin air tanks
    for s in [-1, 1]:
        cyl((s * 0.097, 0.017, -0.2), (s * 0.097, 0.46, -0.2), 0.093, red, 16)
        ball((s * 0.097, 0.46, -0.2), (0.093, 0.07, 0.093), steel)
        for h in [0.1, 0.35]:
            cyl((s * 0.097, h, -0.2), (s * 0.097, h + 0.04, -0.2), 0.098, ink)
        pipe(
            [(s * 0.09, 0.49, -0.19), (s * 0.16, 0.56, -0.13), (s * 0.21, 0.51, 0.083), (s * 0.1, 0.42, 0.17)],
            0.021,
            rubber,
        )
        ball((s * 0.235, 0.461, 0), (0.137, 0.114, 0.147), iron)
    joint("Head")
    ball((0, 0.065, 0.129), (0.097, 0.081, 0.066), ink)
    for s in [-1, 1]:
        cyl((s * 0.063, 0.064, 0.161), (s * 0.088, 0.064, 0.213), 0.045, steel, 16)
        cyl((s * 0.088, 0.064, 0.213), (s * 0.089, 0.064, 0.22), 0.034, ink, 16)
elif costume == "Listener":
    loft(
        [(0.41, 0, -0.134, 0.207, 0.084), (0.56, 0, -0.081, 0.238, 0.181), (0.661, 0, -0.043, 0.16, 0.127)],
        "a7af9c",
        18,
        0.114,
    )
    joint("Head")
    for i in range(4):
        cyl(
            (0, 0.108 + i * 0.019, 0.024),
            (0, 0.13 + i * 0.019, 0.024),
            0.127,
            "82785f" if i % 2 else "bcb29a",
            22,
        )
    for s in [-1, 1]:
        ball((s * 0.13, 0.115, 0.031), (0.029, 0.084, 0.057), blood)
        pipe([(s * 0.143, 0.121, 0.044), (s * 0.146, -0.049, -0.023), (s * 0.16, -0.12, 0.119)], 0.009, rubber)
elif costume == "Bloom":
    for i in range(35):
        x = R(-0.26, 0.26)
        y = R(0.18, 0.54)
        z = R(-0.24, -0.13)
        h = R(0.05, 0.19)
        ball((x, y, z), (h * 0.61, h, h * 0.74), random.choice(["823e40", "4c333a", "735251"]), 8)
        cyl((x, y, z), (x * 1.46, y + h * 1.48, z - h * 1.09), h * 0.5, bone, 7, 0.003)
        ball((x * 1.26, y + h, z - h), (0.029, 0.033, 0.025), "Lff6142", 7)
    joint("Head")
    for i in range(12):
        a = i * 0.527
        cyl(
            (0.065 * sin(a), 0.186, 0.06 * cos(a)),
            (0.197 * sin(a), R(0.27, 0.46), 0.173 * cos(a)),
            0.056,
            blood,
            8,
            0.004,
        )
elif costume == "Sprinter":
    for s in [-1, 1]:
        bar((s * 0.169, 0.16, 0.11), (-s * 0.13, 0.47, 0.142), 0.043, red)
        joint("Arm" + ("R" if s > 0 else "L"))
        cyl((0, -0.211, 0), (0, -0.166, 0), 0.087, white)
        joint("Spine")
    joint("Head")
    for j in range(14):
        a = j * 0.449
        ball((0.08 * cos(a), 0.223, 0.084 * sin(a)), (0.031, 0.067, 0.035), ink, 8)
    pipe([(0, 0.23, -0.046), (0, 0.173, -0.16), (0, 0.074, -0.232)], 0.042, ink)
elif civilian:
    joint("Spine")
    box((0, 0.2, -0.214), (0.327, 0.401, 0.191), iron)
    box((0, 0.134, -0.31), (0.28, 0.174, 0.064), steel)
    for s in [-1, 1]:
        bar((s * 0.15, 0, 0.13), (s * 0.116, 0.5, 0.148), 0.034, iron)
    joint("Head")
    cyl((0, 0.181, 0.021), (0, 0.246, 0.021), 0.126, "223745", 20)
    ball((0, 0.234, 0.021), (0.126, 0.088, 0.126), "25374b")
else:
    joint("Head")
    box((0, 0.224, 0.146), (0.088, 0.048, 0.035), steel)
    box((0, 0.224, 0.168), (0.061, 0.028, 0.014), "dfcfac")
# Blender requires globally unique joint names. Strip the prefix when binding in Three.
if variant:
    for obj in parts[1:]:
        obj[0] = costume + "_" + obj[0]
        if obj[2] != costume:
            obj[2] = costume + "_" + obj[2]
finish((1 + variant * 1.45, 0, 8))
