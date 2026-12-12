"""Open ground floors in B-2/18 and B-2/14.
Blender --background --factory-startup --python tools/blender/build_shops.py
"""
import math
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import lib
import build_fillers as street
from build_fillers import add, bx, col

lib.PALETTE.update({
    "espresso": "#502b25", "copper": "#cb7345", "brass": "#ecb658", "jade": "#12615b",
    "velvet": "#262044", "ruby": "#ec2853", "emerald": "#23dd96", "sapphire": "#4e76ff",
    "lemon": "#ffda56", "pearl": "#fff5dd", "opal": "#6ce2eb", "wine": "#941e49",
})


def group(name, **tags):
    lib.join(street.B, name, **tags)
    street.B.clear()


def disc(x, y, z, r, h, mat, **kw):
    add(lib.cyl("disc", r, h, (x, y, z), mat=mat, bevel=0, **kw))


def wire(points, radius, mat):
    add(lib.tube("trim", points, radius, mat=mat))


def flat():
    # Keep the street's cantilevered B-2 flats, roof tanks and barred windows.
    street.faces(-2.4, 2.4, -3.4, 3.4)
    bx(-2.4, 2.4, -3.4, 3.4, 2.9, 6.1, "wall_sky")
    street.slab_band(-2.4, 2.4, -3.4, 3.4, 2.84)
    street.roof(-2.4, 2.4, -3.4, 3.4, 6.1, "wall_sky")
    for x in (-1.5, 0, 1.5):
        street.window("s", x, 4, 0.85, 1.3, x != 0, 0.22)
    for x in (-1.2, 1.2):
        street.window("n", x, 4, 0.8, 1.2, x > 0, 0.12)
    street.tank(1.3, 2.2, 6.1, 0.9)
    street.coop(-1.1, 1.6, 6.1)
    street.dish(2.3, -2.6, 6.95, yaw=20)
    col("upper", -2.5, 2.5, -3.45, 3.5, 2.9, 6.95)
    group("upstairs", floor=1)


def cup(x, y, z, r):
    disc(x, y, z, r * 1.3, 0.025, "pearl")
    disc(x, y, z + 0.025, r * 0.67, r, "cream", radius_top=r)
    disc(x, y, z + r + 0.025, r * 0.86, 0.008, "espresso")
    wire([(x + r * a, y, z + 0.025 + r * b) for a, b in
          [(0.86, 0.82), (1.32, 0.85), (1.39, 0.53), (1.16, 0.29), (0.78, 0.27)]], r * 0.105, "pearl")


def jewel(x, y, z, r, mat):
    # An octagonal girdle between the pavilion and a flat-topped crown.
    disc(x, y, z, 0.01, r * 0.78, mat, sides=8, radius_top=r)
    disc(x, y, z + r * 0.78, r, r * 0.48, mat, sides=8, radius_top=r * 0.53)
    disc(x - r * 0.28, y - r * 0.22, z + r * 1.26, r * 0.14, 0.012, "tube_white", sides=4)


def frontage(name, cafe, base):
    # Real opening in the centre, two recessed display windows on either side.
    for i, x in enumerate((-1.52, 1.52)):
        col("display_" + str(i), x - 0.78, x + 0.78, -2.96, -2.44, 0.05, 2.9)
        bx(x - 0.78, x + 0.78, -2.98, -2.44, 0.18, 0.63, base)
        bx(x - 0.78, x + 0.78, -3, -2.41, 0.63, 0.69, "brass")
        for dx in (-0.7, 0.7):
            bx(x + dx - 0.08, x + dx + 0.08, -2.98, -2.65, 0.69, 2.15, base)
        bx(x - 0.62, x + 0.62, -2.97, -2.5, 2.08, 2.15, "amber_window")
        if cafe:
            cup(x - 0.06, -2.71, 0.69, 0.21)
            for dx in (-0.1, 0.06):
                wire([(x + dx + off, -2.72, 1.01 + k * 0.09)
                      for k, off in enumerate((0, -0.04, 0, 0.04, 0))], 0.016, "pearl")
        else:
            disc(x, -2.7, 0.69, 0.23, 0.18, "velvet")
            disc(x, -2.7, 0.87, 0.24, 0.03, "brass")
            jewel(x, -2.7, 0.9, 0.265, "ruby" if i else "emerald")
    # End the lintel between the returns. A separate fascia sits proud of both
    # walls and below the slab band (z=2.84), so the edges never share a face.
    bx(-2.2, 2.2, -2.96, -2.44, 2.15, 2.84, base)
    bx(-2.42, 2.42, -3.08, -2.96, 2.15, 2.84, base)
    col("lintel", -0.74, 0.74, -3, -2.44, 2.15, 2.9)
    bx(-2.26, 2.26, -3.21, -3.08, 2.16, 2.83, "brass", 0.025)
    lib.sign("shop_" + name, (4.39, 0.59), (0, -3.225, 2.495), floor=0, cut="s")
    lib.sign("house_2", (0.4, 0.24), (1.97, -2.995, 0.4), floor=0, cut="s")
    bx(-1.9, -1.14, -3.01, -2.96, 0.23, 0.56, "brass", 0)
    lib.sign("open", (0.7, 0.27), (-1.52, -3.02, 0.395), floor=0, cut="s")
    if cafe:
        for i in range(17):
            x = -2.38 + i * 0.28
            mat = "copper" if i % 2 == 0 else "cream"
            add(lib.box("stripe", (0.28, 0.45, 0.045), (x + 0.14, -3.22, 2.09),
                        mat=mat, rot=(15, 0, 0), bevel=0, anchor="center"))
            bx(x, x + 0.28, -3.44, -3.4, 1.91, 2.04, mat, 0)
    else:
        for x in (-2.26, -0.81, 0.81, 2.26):
            bx(x - 0.025, x + 0.025, -3.01, -2.98, 0.69, 2.15, "brass", 0)
    group("storefront", floor=0, cut="s")


def coffee_bar():
    # Brushed metal espresso machine, boiler, pressure gauge, group head and steam wand.
    bx(-0.42, 0.42, 0.74, 1.36, 0.88, 0.96, "steel", 0.025)
    bx(-0.41, 0.41, 1.14, 1.36, 0.96, 1.55, "tin", 0.035)
    bx(-0.38, 0.38, 1.11, 1.14, 0.96, 1.37, "plastic_black")
    bx(-0.44, 0.44, 0.76, 1.38, 1.34, 1.63, "copper", 0.045)
    bx(-0.43, 0.43, 0.8, 1.36, 1.63, 1.66, "steel")
    for x, r, mat in ((-0.3, 0.055, "amber_window"), (0, 0.108, "pearl"), (0.3, 0.068, "plastic_black")):
        disc(x, 0.77, 1.49, r, 0.05, mat, rot=(90, 0, 0))
    wire([(0, 0.71, 1.49), (0.047, 0.71, 1.55)], 0.01, "espresso")
    disc(-0.09, 0.96, 1.23, 0.12, 0.12, "steel")
    wire([(-0.09, 0.95, 1.27), (-0.34, 0.68, 1.27)], 0.035, "plastic_black")
    wire([(0.31, 0.9, 1.35), (0.41, 0.8, 1.21), (0.41, 0.8, 1.06)], 0.017, "tin")
    cup(-0.09, 0.94, 0.96, 0.105)
    col("machine", -0.43, 0.43, 0.74, 1.37, 0.88, 1.66)
    lib.point("espresso", (0, 1.07, 1.85), "card", "Coffee machine", 2.25)
    for x in (-1.26, -0.96, 0.88, 1.21):
        cup(x, 1.07, 0.88, 0.095)
    bx(-0.77, 0.77, 3.04, 3.19, 1.07, 2.56, "wood_dark")
    lib.sign("coffee_menu", (1.4, 1.34), (0, 3.03, 1.82), floor=0)
    for side in (-1, 1):
        x = side * 1.5
        for z in (1.1, 1.79):
            bx(x - 0.62, x + 0.62, 2.83, 3.2, z, z + 0.06, "wood_dark")
            for i, mat in enumerate(("copper", "jade", "wine", "espresso")):
                u = x - 0.45 + i * 0.3
                disc(u, 3, z + 0.06, 0.107, 0.32, mat)
                disc(u, 3, z + 0.38, 0.11, 0.04, "brass")
                bx(u - 0.062, u + 0.062, 2.89, 2.92, z + 0.17, z + 0.28, "cream", 0)
        # A little round table and stool on each side of the aisle.
        disc(x, -1.38, 0.06, 0.25, 0.055, "espresso")
        disc(x, -1.38, 0.11, 0.065, 0.61, "espresso")
        disc(x, -1.38, 0.72, 0.42, 0.07, "wood_light", sides=16)
        cup(x, -1.38, 0.79, 0.083)
        disc(x, -0.6, 0.06, 0.13, 0.36, "wood_dark")
        disc(x, -0.6, 0.42, 0.22, 0.09, "copper")
        col("table_" + str(side), x - 0.36, x + 0.36, -1.74, -1.02, 0.06, 0.79)
        col("seat_" + str(side), x - 0.2, x + 0.2, -0.8, -0.4, 0.06, 0.51)


def gem_cases():
    # Nine stones on individual velvet cushions. The middle one stands proud.
    stones = ("lemon", "pearl", "coral_neon", "emerald", "ruby", "opal", "sapphire", "copper", "wall_mint")
    for i, mat in enumerate(stones):
        x = (i % 3 - 1) * 0.41
        y = 0.84 + (i // 3) * 0.285
        z = 0.94 + (i // 3) * 0.045 + (0.09 if i == 4 else 0)
        bx(x - 0.18, x + 0.18, y - 0.13, y + 0.13, 0.88, z, "velvet", 0.022)
        jewel(x, y, z, 0.14 if i == 4 else 0.105, mat)
    lib.point("gemstones", (0, 1.08, 1.58), "card", "Gemstone tray", 2.07)
    lib.sign("ratna", (1.55, 0.5), (0, 3.16, 2.35), floor=0)
    for i, mat in enumerate(("emerald", "ruby", "sapphire")):
        x = (i - 1) * 1.36
        bx(x - 0.57, x + 0.57, 3.08, 3.2, 0.68, 2.03, "brass")
        bx(x - 0.53, x + 0.53, 3.05, 3.08, 0.72, 1.99, "velvet")
        wire([(x + 0.4 * math.cos(j * math.pi / 12), 3, 1.88 - 0.8 * math.sin(j * math.pi / 12))
              for j in range(13)], 0.023, "brass")
        jewel(x, 2.95, 0.9, 0.16, mat)
    for i, x in enumerate((-1.65, 1.65)):
        bx(x - 0.28, x + 0.28, -1.96, 0.03, 0.06, 0.65, "jade")
        bx(x - 0.34, x + 0.34, -2, 0.07, 0.65, 0.72, "brass")
        col("case_" + str(i), x - 0.34, x + 0.34, -2, 0.07, 0.06, 0.75)
        for j in range(4):
            y = -1.73 + j * 0.5
            disc(x, y, 0.72, 0.2, 0.065, "velvet")
            jewel(x, y, 0.78, 0.14, stones[i * 4 + j])


def build(name):
    lib.reset()
    lib.asset(name, kind="building")
    street.GLOW = lib.emit("amber_window")
    cafe = name == "cavaro"
    base, accent = ("espresso", "copper") if cafe else ("jade", "brass")
    flat()
    frontage(name, cafe, base)
    bx(2.2, 2.4, -2.96, 3.2, 0.18, 2.9, "cream")
    group("east", floor=0, cut="e")
    col("east", 2.2, 2.4, -2.96, 3.2, 0.05, 2.9)
    street.plinth(-2.5, 2.5, -3.0, 3.5, 0.05)
    col("floor", -2.5, 2.5, -3, 3.5, -1, 0.05)
    bx(-0.88, 0.88, -3.4, -3, -0.6, -0.075, "concrete", 0.02)
    col("step", -0.88, 0.88, -3.4, -3, -0.6, -0.075)
    bx(-2.4, -2.2, -2.96, 3.2, 0.05, 2.9, "cream")
    bx(-2.2, -2.16, -2.95, 3.2, 0.05, 0.8, base, 0)
    bx(-2.2, -2.13, -2.95, 3.2, 0.8, 0.85, accent, 0)
    col("west", -2.4, -2.2, -2.96, 3.2, 0.05, 2.9)
    bx(-2.4, 2.4, 3.2, 3.4, 0.05, 2.9, base)
    col("rear", -2.4, 2.4, 3.2, 3.4, 0.05, 2.9)
    # Tile floor with a contrasting runner leading in from the street.
    bx(-2.2, 2.2, -2.95, 3.2, 0.045, 0.06, "wood_light" if cafe else "cream", 0)
    # Keep low sills visible after the storefront cuts away, marking the exit.
    for x in (-1.52, 1.52):
        bx(x - 0.78, x + 0.78, -2.98, -2.44, 0.05, 0.18, base, 0)
    bx(2.2, 2.4, -2.96, 3.2, 0.05, 0.18, base, 0)
    for i in range(11):
        y = -2.4 + i * 0.53
        bx(-2.2, 2.2, y, y + 0.012, 0.06, 0.064, "wood_dark" if cafe else "concrete", 0)
    bx(-0.79, 0.79, -2.54, 0.38, 0.06, 0.077, "copper" if cafe else "wine", 0)
    for x in (-0.71, 0.68):
        bx(x, x + 0.03, -2.47, 0.31, 0.077, 0.082, "cream", 0)
    bx(-1.56, 1.56, 0.72, 1.51, 0.06, 0.8, base)
    for i in range(19):
        x = -1.47 + 0.16 * i
        bx(x, x + 0.045, 0.693, 0.72, 0.14, 0.76, accent, 0)
    bx(-1.63, 1.63, 0.65, 1.58, 0.8, 0.88, "cream", 0.02)
    col("counter", -1.63, 1.63, 0.65, 1.58, 0.05, 0.88)
    for x in (-1.13, 1.13):
        wire([(x, 1.23, 2.9), (x, 1.23, 2.31)], 0.015, base)
        disc(x, 1.23, 2.12, 0.23, 0.23, accent, radius_top=0.06)
        disc(x, 1.23, 2.1, 0.19, 0.025, "amber_window")
    if cafe:
        coffee_bar()
    else:
        gem_cases()
    group("shop", floor=0)
    lib.light("counter", (0, 0.5, 2), "#ffce91" if cafe else "#ffefc5", radius=4, intensity=1.35)
    lib.light("entry", (0, -2.55, 1.85), "#ffcc82", radius=3.4, intensity=1.05)
    lib.zone("gravity", (5, 7.15, 7.6), (0, 0, -0.5), kind="gravity")
    lib.zone("shop", (4.45, 6.13, 2.84), (0, 0.16, 0.05), kind="room", room="shop")
    lib.finish(name, previews=False)


def main():
    for name in ("cavaro", "vedic_ratna"):
        build(name)


lib.run(main)
