"""Generate the reference model of the existing ground floor, in metres."""

import argparse
import json
from dataclasses import dataclass
from math import cos, sin, tau
from pathlib import Path
import struct


OUTPUT = Path(__file__).parent / "model"
LENGTH, WIDTH, HEIGHT = 15.0, 5.4, 3.2
CORRIDOR_EDGE = 4.22

# glTF is Y-up. X runs from the front door toward the kitchen, Z toward the right wall.
MATERIALS = {
    "Plaster": ("#e5e4dd", 0.86),
    "Masonry": ("#adada6", 0.88),
    "Slate tile": ("#696c6c", 0.40),
    "Kitchen tile": ("#bbc0be", 0.41),
    "Tile trim": ("#d4d5cb", 0.46),
    "Tile trim accent": ("#7e8281", 0.50),
    "Floor grout": ("#979c9b", 0.85),
    "Floor tile A": ("#bbbebc", 0.34),
    "Floor tile B": ("#b7bcbb", 0.36),
    "Floor tile C": ("#bfc3c1", 0.33),
    "Stone tread": ("#59423a", 0.40),
    "Timber frame": ("#b37b39", 0.44),
    "Wood panel A": ("#806a55", 0.66),
    "Wood panel B": ("#8c765f", 0.64),
    "Wood panel C": ("#786553", 0.65),
    "Dark metal": ("#50564f", 0.46),
    "Window frame": ("#c3c6be", 0.49),
    "Corrugated ceiling": ("#858c8c", 0.48),
    "Ceiling channel": ("#a2a6a2", 0.45),
    "Stair marble": ("#d8d7d1", 0.38),
    "Recess": ("#827f77", 0.84),
    "Door panel": ("#9fa9a8", 0.57),
    "Threshold": ("#373b39", 0.44),
    "Cabinet timber": ("#66362a", 0.51),
    "Pipe green": ("#366744", 0.65),
    "Varnished timber": ("#753e26", 0.29),
    "Timber edge": ("#533326", 0.42),
    "Brass": ("#a27c4a", 0.27),
    "Steel": ("#a5a8a8", 0.28),
    "Warm white fitting": ("#eee9dd", 0.49),
    "Lamp diffuser": ("#f5f0de", 0.24),
    "Door leaf blue": ("#899f9b", 0.44),
    "Screen backing": ("#48423b", 0.77),
    "Display glass": ("#b4c5c1", 0.15),
    "Frosted glass": ("#dbe1d9", 0.33),
    "Artwork": ("#d7cbb6", 0.79),
}


@dataclass
class Box:
    group: str
    name: str
    bounds: tuple
    material: str
    shape: str = "box"

    @property
    def size(self):
        return tuple(self.bounds[i + 3] - self.bounds[i] for i in range(3))

    @property
    def center(self):
        return tuple((self.bounds[i + 3] + self.bounds[i]) / 2 for i in range(3))


def build_house(ceiling=False):
    boxes = []

    def box(group, name, x0, y0, z0, x1, y1, z1, material, shape="box"):
        part = Box(group, name, (x0, y0, z0, x1, y1, z1), material, shape)
        assert min(part.size) > 0, part
        boxes.append(part)

    def rounded(group, name, x, y, z, dx, dy, dz, material, shape="ellipsoid"):
        box(group, name, x - dx / 2, y - dy / 2, z - dz / 2,
            x + dx / 2, y + dy / 2, z + dz / 2, material, shape)

    def wall(group, name, axis, start, end, offset, depth=0.15, openings=(), kitchen=False):
        """Openings are (start, end, sill, head) measured along the wall."""
        def segment(label, a, b, low, high, material):
            if b - a < 0.0001 or high - low < 0.0001:
                return
            if axis == "x":
                box(group, label, a, low, offset, b, high, offset + depth, material)
            else:
                box(group, label, offset, low, a, offset + depth, high, b, material)

        cuts = sorted({start, end, *(a for a, _, _, _ in openings), *(b for _, b, _, _ in openings)})
        bands = (
            (0, 1.04 if not kitchen else 1.38, "Slate tile" if not kitchen else "Kitchen tile"),
            (1.04, 1.095, "Tile trim"), (1.095, 1.14, "Tile trim accent"),
            (1.14, 1.195, "Tile trim"), (1.195, HEIGHT, "Plaster"),
        ) if not kitchen else ((0, 1.38, "Kitchen tile"), (1.38, HEIGHT, "Plaster"))
        for index, (a, b) in enumerate(zip(cuts, cuts[1:])):
            opening = next(((low, high) for lo, hi, low, high in openings if lo <= a and b <= hi), None)
            solid = [(0, HEIGHT)] if opening is None else [(0, opening[0]), (opening[1], HEIGHT)]
            for start_y, end_y in solid:
                for low, high, material in bands:
                    segment(f"{name} {index + 1} {material}", a, b, max(low, start_y), min(high, end_y), material)

    def window(group, name, axis, start, end, offset, y0, y1, columns, rows,
               infill=None, transom=0):
        """Open glazing plane with a visible frame and security bars."""
        def bar(label, a, b, low, high, width, material):
            if axis == "x":
                box(group, label, a, low, offset - width / 2, b, high, offset + width / 2, material)
            else:
                box(group, label, offset - width / 2, low, a, offset + width / 2, high, b, material)

        frame = 0.045
        field_top = y1 - transom if transom else y1 - frame
        if infill:
            bar(name + " panel", start + frame, end - frame, y0 + frame, y1 - frame, 0.014, infill)
        if transom:
            bar(name + " transom rail", start + frame, end - frame, field_top - .013, field_top + .013,
                .058, "Window frame")
            bar(name + " transom glass", start + frame, end - frame, field_top + .013, y1 - frame,
                .012, "Frosted glass")
            a = (start + end) / 2
            bar(name + " transom divider", a - .011, a + .011, field_top, y1 - frame, .033, "Window frame")
        for a, b in ((start, start + frame), (end - frame, end)):
            bar(name, a, b, y0, y1, 0.11, "Window frame")
        for low, high in ((y0, y0 + frame), (y1 - frame, y1)):
            bar(name, start + frame, end - frame, low, high, 0.11, "Window frame")
        for i in range(1, columns):
            a = start + (end - start) * i / columns
            bar(name + " vertical grille", a - 0.009, a + 0.009, y0 + frame, field_top, 0.023, "Dark metal")
        for i in range(1, rows):
            y = y0 + (field_top - y0) * i / rows
            bar(name + " horizontal grille", start + frame, end - frame, y - 0.009, y + 0.009, 0.023, "Dark metal")
        for y in (y0 + .23, field_top - .18):
            if y0 + frame < y < field_top:
                bar(name + " hinge", start + .045, start + .065, y - .027, y + .027, .063, "Steel")

    def outlet(group, x, y, z, facing):
        if facing == "left":
            box(group, "Outlet plate", x - .034, y - .054, z, x + .034, y + .054, z + .014, "Warm white fitting")
            for side in (-.014, .014):
                box(group, "Outlet slot", x + side - .004, y - .016, z + .014,
                    x + side + .004, y + .007, z + .016, "Dark metal")
        elif facing == "right":
            box(group, "Outlet plate", x - .034, y - .054, z - .014, x + .034, y + .054, z, "Warm white fitting")
            for side in (-.014, .014):
                box(group, "Outlet slot", x + side - .004, y - .016, z - .016,
                    x + side + .004, y + .007, z - .014, "Dark metal")
        else:
            box(group, "Outlet plate", x - .014, y - .054, z - .034, x, y + .054, z + .034, "Warm white fitting")
            for side in (-.014, .014):
                box(group, "Outlet slot", x - .016, y - .016, z + side - .004,
                    x - .014, y + .007, z + side + .004, "Dark metal")


    box("Floor", "Ground floor slab", 0, -0.19, 0, LENGTH, -0.008, WIDTH, "Masonry")
    box("Floor", "Grout bed", 0, -0.008, 0, LENGTH, -0.004, WIDTH, "Floor grout")
    for x in range(25):
        for z in range(9):
            tone = "ABC"[(x * 7 + z * 11 + x * z) % 3]
            box("Floor", "Ceramic floor tile", x * .6 + .002, -.004, z * .6 + .002,
                (x + 1) * .6 - .002, 0, (z + 1) * .6 - .002, "Floor tile " + tone)

    wall("Front wall", "Front entrance wall", "z", .15, WIDTH - .15, 0,
         openings=((1.27, 4.05, 0, 2.43),))
    wall("Left wall", "Left perimeter", "x", 0, 11, 0,
         openings=((.75, 2.90, .78, 1.77),))
    box("Left wall", "Side wall niche back", .75, .78, 0, 2.90, 1.77, .052, "Plaster")
    box("Left wall", "Side wall niche sill", .75, .775, .048, 2.90, .803, .166, "Threshold")
    # Photos locate the small kitchen window and the metal door on adjoining walls.
    # The assignment to the left and rear walls is a reference estimate.
    wall("Left wall", "Kitchen left perimeter", "x", 11, LENGTH, 0, kitchen=True,
         openings=((13.10, 13.83, 1.43, 1.86),))
    window("Left wall", "Kitchen high window", "x", 13.10, 13.83, .072, 1.43, 1.86, 2, 2)
    wall("Right wall", "Living room right perimeter", "x", 0, 5, WIDTH - .15,
         openings=((2.38, 4.17, .90, 2.26),))
    window("Right wall", "Living room window", "x", 2.38, 4.17, WIDTH - .075, .90, 2.26, 6, 4, transom=.20)
    box("Right wall", "Living window inner sill", 2.35, .875, 5.21, 4.20, .9, 5.40, "Stair marble")
    wall("Right wall", "Corridor right perimeter", "x", 5, 11, WIDTH - .15,
         openings=((7.53, 8.58, .86, 2.16),))
    window("Right wall", "Corridor window", "x", 7.53, 8.58, WIDTH - .075, .86, 2.16, 4, 4)
    box("Right wall", "Corridor window inner sill", 7.51, .842, 5.21, 8.60, .86, 5.40, "Stair marble")
    wall("Right wall", "Kitchen right perimeter", "x", 11, LENGTH, WIDTH - .15, kitchen=True)
    wall("Rear wall", "Kitchen rear wall", "z", .15, WIDTH - .15, LENGTH - .15, kitchen=True,
         openings=((3.76, 4.77, 0, 2.12),))
    window("Rear wall", "Kitchen metal door", "z", 3.76, 4.77, LENGTH - .065, .035, 2.12,
           3, 3, infill="Door panel")
    box("Rear wall", "Dark door threshold", 14.77, 0, 3.73, 15, .035, 4.80, "Threshold")
    box("Rear wall", "Metal door lock plate", 14.903, .94, 4.65, 14.926, 1.08, 4.71, "Threshold")
    rounded("Rear wall", "Metal door handle", 14.882, 1.02, 4.60, .044, .028, .13, "Steel")

    wall("Bedroom", "Bedroom corridor partition", "x", 7, 11, CORRIDOR_EDGE - .12, depth=.12,
         openings=((7.40, 8.31, 0, 2.14),))
    wall("Bedroom", "Bedroom stair partition", "z", .15, CORRIDOR_EDGE - .12, 6.94, depth=.12)
    box("Hall opening", "Passage header", 6.94, 2.23, CORRIDOR_EDGE - .12, 7.06, HEIGHT, 5.25, "Plaster")
    box("Bedroom", "Bedroom door head", 7.40, 2.09, 4.10, 8.31, 2.14, 4.24, "Window frame")
    for x in (7.40, 8.26):
        box("Bedroom", "Bedroom door jamb", x, 0, 4.10, x + .05, 2.10, 4.24, "Window frame")
    box("Bedroom", "Open door leaf", 7.45, .026, 3.31, 7.491, 2.076, 4.10, "Door leaf blue")
    box("Bedroom", "Door leaf lower panel", 7.491, .24, 3.36, 7.497, .93, 4.05, "Window frame")
    for y in (.25, 1.72):
        rounded("Bedroom", "Door hinge", 7.48, y, 4.096, .024, .086, .024, "Steel", "cylinder")
    rounded("Bedroom", "Door knob", 7.51, 1.02, 3.39, .056, .045, .045, "Steel")
    outlet("Bedroom", 8.55, 1.13, .15, "left")
    wall("Kitchen", "Kitchen passage partition", "z", .15, WIDTH - .15, 10.94, depth=.12,
         openings=((4.25, 5.16, 0, 2.18),), kitchen=True)

    # Runs and landing are estimates. Keep these separate from the observed feature wall.
    for run in range(2):
        for step in range(8):
            direction = -1 if run == 0 else 1
            edge = 3.76 if run == 0 else 1.04
            a = edge + direction * step * .34
            b = a + direction * .34
            low, high = sorted((a, b))
            y = (.18 * (step + 1)) if run == 0 else (1.60 + .20 * step)
            x = 5.18 if run == 0 else 6.06
            box("Stair core", "Stair body", x, max(0, y - .25), low, x + .82, y - .032, high, "Stair marble")
            box("Stair core", "Stone nosing", x - .014, y - .032, low - .004, x + .834, y, high + .004,
                "Stone tread" if run == 0 and step < 2 else "Slate tile")
            edge_z = high - .032 if run == 0 else low + .032
            box("Stair core", "Tread edge seam", x + .02, y, edge_z - .003, x + .80, y + .0015,
                edge_z + .003, "Threshold")
    box("Stair core", "Turn landing", 5.18, 1.24, .15, 6.88, 1.44, 1.04, "Slate tile")

    facade = "Stair facade"
    wall(facade, "Outer stair post", "z", 3.89, 4.13, 4.94, depth=.19)
    # Coordinates follow the silhouette seen from the living room. Niche depths
    # and the exact widths and levels of the decorative steps are visual estimates.
    niches = ((.46, .66, 2.46, 2.76), (.78, .98, 2.12, 2.44),
              (.51, .78, .52, 1.53), (1.35, 1.58, .98, 1.24),
              (2.04, 2.28, .70, .96), (2.70, 2.94, .44, .72))
    steps = ((1.14, 1.83, 1.52), (1.83, 2.53, 1.22),
             (2.53, 3.23, .91), (3.23, 3.89, .61))
    cuts = sorted({.15, 3.89, *(edge for a, b, _ in steps for edge in (a, b)),
                   *(edge for a, b, _, _ in niches for edge in (a, b))})
    for a, b in zip(cuts, cuts[1:]):
        step_height = next((y for lo, hi, y in steps if lo <= a and b <= hi), HEIGHT)
        recess = next(((lo, hi) for left, right, lo, hi in niches if left <= a and b <= right), None)
        if recess:
            lo, hi = recess
            box(facade, "Niche lower face", 4.96, 0, a, 5.14, lo, b, "Stair marble")
            box(facade, "Niche upper face", 4.96, hi, a, 5.14, step_height, b, "Stair marble")
            box(facade, "Niche back", 5.065, lo, a, 5.14, hi, b, "Recess")
        else:
            box(facade, "Marble stair face", 4.96, 0, a, 5.14, step_height, b, "Stair marble")
    for index, (a, b, low) in enumerate(steps):
        plank_count = 4
        for plank in range(plank_count):
            left = a + (b - a) * plank / plank_count
            right = a + (b - a) * (plank + 1) / plank_count
            material = "Wood panel " + "ABBC"[(index + plank) % 4]
            box(facade, "Wood cladding strip", 4.98, low, left + .001, 5.12, 3.15, right - .001, material)
        box(facade, "Stepped wood trim", 4.944, low, a, 5.003, low + .053, b, "Timber frame")
        box(facade, "Stepped inner moulding", 4.936, low + .048, a + .04,
            4.951, low + .06, b - .021, "Varnished timber")
        upper = steps[index - 1][2] if index else 3.16
        box(facade, "Vertical wood trim", 4.944, low, a, 5.003, upper + .012, a + .053, "Timber frame")
    box(facade, "Top wood trim", 4.944, 3.13, .15, 5.003, HEIGHT, 3.89, "Timber frame")
    box(facade, "Right wood trim", 4.944, .61, 3.837, 5.003, 3.16, 3.89, "Timber frame")
    box(facade, "Inset shelf", 4.76, 1.99, 1.83, 4.98, 2.016, 2.48, "Dark metal")
    for z in (1.87, 2.44):
        box(facade, "Shelf wall bracket", 4.954, 2.016, z, 4.98, 2.16, z + .022, "Brass")
    box(facade, "Switch plate on stair face", 4.943, 1.04, 1.62, 4.960, 1.15, 1.68, "Warm white fitting")

    living_cabinet(box, rounded)
    living_wall_fittings(box, rounded)
    outlet("Left wall", 4.20, 1.13, .15, "left")
    outlet("Right wall", 6.48, 1.11, 5.25, "right")

    for a, b, bottom, top in ((11.28, 11.96, 1.43, 2.39), (11.98, 12.67, 1.43, 2.07)):
        box("Kitchen", "Hanging timber cabinet", a, bottom, .15, b, top, .47, "Cabinet timber")
        for x in (a + .017, b - .046):
            box("Kitchen", "Cabinet vertical stile", x, bottom + .027, .47, x + .029, top - .019, .493, "Varnished timber")
        for y in (bottom + .033, top - .054):
            box("Kitchen", "Cabinet horizontal rail", a + .046, y, .47, b - .046, y + .026, .494, "Varnished timber")
        box("Kitchen", "Raised cabinet door panel", a + .071, bottom + .073, .471,
            b - .071, top - .073, .484, "Cabinet timber")
        box("Kitchen", "Cabinet crown", a - .015, top - .024, .15, b + .015, top + .006, .501, "Varnished timber")
        rounded("Kitchen", "Cabinet knob", b - .075, (bottom + top) / 2, .512, .029, .029, .038, "Brass")
    rounded("Kitchen", "Green plumbing stub", 14.654, .185, .834, .028, .37, .028, "Pipe green", "cylinder")
    rounded("Kitchen", "Green pipe coupling", 14.654, .356, .834, .036, .027, .036, "Pipe green", "cylinder")
    rounded("Kitchen", "Wall supply plate", 14.839, .431, 1.18, .027, .054, .054, "Steel")
    rounded("Kitchen", "Supply pipe fitting", 14.781, .431, 1.18, .115, .03, .03, "Dark metal", "cylinder_x")
    rounded("Kitchen", "Round drainage stub", 14.804, .119, 1.254, .12, .098, .098, "Dark metal", "cylinder_x")
    rounded("Kitchen", "Drain opening", 14.741, .119, 1.254, .009, .068, .068, "Screen backing", "cylinder_x")
    outlet("Rear wall", 14.85, 1.37, 1.47, "rear")
    rounded("Rear wall", "Kitchen lamp socket", 14.815, 2.71, 4.18, .07, .061, .062, "Warm white fitting")
    rounded("Rear wall", "Kitchen wall bulb", 14.751, 2.685, 4.18, .095, .083, .083, "Lamp diffuser")
    rounded("Right wall", "Hall bulb base", 6.50, 2.61, 5.215, .061, .057, .069, "Warm white fitting")
    rounded("Right wall", "Hall wall bulb", 6.50, 2.58, 5.152, .081, .082, .091, "Lamp diffuser")

    if ceiling:
        for label, x0, x1, z1 in (("Living room", .15, 5.12, 5.25),
                                  ("Bedroom", 7.06, 10.94, CORRIDOR_EDGE),
                                  ("Kitchen", 11.06, 14.85, 5.25),
                                  ("Stair bay", 5.12, 7.06, CORRIDOR_EDGE)):
            box("Ceiling", label + " ceiling sheet", x0, HEIGHT, .15, x1, HEIGHT + .032, z1, "Corrugated ceiling")
            ceiling_channels(box, label, x0, x1, .15, z1)
        box("Ceiling", "Hall ceiling sheet", 5.12, HEIGHT, CORRIDOR_EDGE, 11.06, HEIGHT + .032, 5.25,
            "Corrugated ceiling")
        ceiling_channels(box, "Hall", 5.12, 11.06, CORRIDOR_EDGE, 5.25)
    return boxes


def living_cabinet(box, rounded):
    group = "Living"
    for x in (4.48, 4.85):
        for z in (1.17, 2.57):
            box(group, "Cabinet raised foot", x, 0, z, x + .072, .11, z + .074, "Timber edge")
    box(group, "Cabinet plinth", 4.42, .084, 1.11, 4.94, .143, 2.68, "Varnished timber")
    box(group, "Cabinet base", 4.45, .13, 1.14, 4.92, .402, 2.65, "Cabinet timber")
    for z in (1.20, 1.68, 2.16):
        box(group, "Framed drawer front", 4.423, .162, z, 4.451, .376, z + .425, "Varnished timber")
        box(group, "Drawer raised panel", 4.411, .186, z + .036, 4.427, .345, z + .39, "Cabinet timber")
        rounded(group, "Brass drawer pull", 4.395, .267, z + .207, .032, .027, .09, "Brass")
    box(group, "Cabinet bullnose top", 4.408, .396, 1.10, 4.94, .448, 2.68, "Varnished timber")
    box(group, "Cabinet top bead", 4.400, .419, 1.12, 4.418, .44, 2.66, "Timber frame")
    box(group, "Display dark back", 4.865, .449, 1.14, 4.91, 1.18, 1.77, "Screen backing")
    for z in (1.135, 1.735):
        box(group, "Display side", 4.49, .447, z, 4.91, 1.185, z + .041, "Varnished timber")
    for y in (.59, .82, 1.02):
        box(group, "Glass showcase shelf", 4.51, y, 1.177, 4.865, y + .009, 1.733, "Display glass")
    box(group, "Showcase top moulding", 4.46, 1.165, 1.11, 4.94, 1.223, 1.80, "Varnished timber")
    for z in (1.179, 1.462):
        box(group, "Glass showcase door", 4.49, .467, z, 4.502, 1.163, z + .263, "Display glass")
        box(group, "Slim showcase door stile", 4.482, .454, z, 4.509, 1.166, z + .013, "Timber edge")
        rounded(group, "Showcase knob", 4.477, .79, z + .238, .025, .025, .025, "Brass")
    box(group, "Media shelf", 4.45, .63, 1.81, 4.92, .667, 2.65, "Varnished timber")
    box(group, "Media cubby backing", 4.878, .449, 1.80, 4.92, .63, 2.65, "Screen backing")
    for z in (1.80, 2.22, 2.61):
        box(group, "Media shelf divider", 4.455, .449, z, 4.92, .631, z + .032, "Cabinet timber")
    for i, (a, b) in enumerate(((1.81, 1.94), (1.94, 2.07), (2.07, 2.39), (2.39, 2.52), (2.52, 2.65))):
        top = (.747, .788, .813, .788, .747)[i]
        box(group, "Low cabinet shaped back", 4.868, .664, a, 4.92, top, b, "Varnished timber")


def living_wall_fittings(box, rounded):
    for group, wall_z, inward in (("Left wall", .15, 1), ("Right wall", 5.25, -1)):
        def z_range(back, front):
            return sorted((wall_z + inward * back, wall_z + inward * front))

        def face(name, x, y, width, height, back, front, material):
            z0, z1 = z_range(back, front)
            box(group, name, x, y, z0, x + width, y + height, z1, material)

        face("Long wall light base", 1.80, 2.73, 1.28, .056, 0, .048, "Warm white fitting")
        rounded(group, "Long wall light diffuser", 2.44, 2.758, wall_z + inward * .048,
                1.24, .045, .043, "Lamp diffuser", "cylinder_x")
        face("Picture outer timber frame", .34, 1.93, .66, .88, .001, .031, "Timber edge")
        face("Picture inner trim", .366, 1.957, .609, .828, .031, .038, "Brass")
        face("Landscape picture", .381, 1.972, .579, .798, .037, .041, "Artwork")


def ceiling_channels(box, label, x0, x1, z0, z1):
    for z in (z0, z1 - .027):
        box("Ceiling", label + " timber edge", x0, HEIGHT - .035, z, x1, HEIGHT, z + .027, "Timber frame")
    for x in (x0, x1 - .027):
        box("Ceiling", label + " timber edge", x, HEIGHT - .035, z0, x + .027, HEIGHT, z1, "Timber frame")
    for i in range(int((z1 - z0) / .095)):
        z = z0 + .035 + i * .095
        box("Ceiling", label + " rib", x0, HEIGHT - .023, z, x1, HEIGHT, z + .023, "Ceiling channel")


# A single flat-shaded cube is shared by all material meshes.
FACES = (
    ((0, 0, -1), (0, 3, 2, 1)), ((0, 0, 1), (4, 5, 6, 7)),
    ((-1, 0, 0), (0, 4, 7, 3)), ((1, 0, 0), (1, 2, 6, 5)),
    ((0, -1, 0), (0, 1, 5, 4)), ((0, 1, 0), (3, 7, 6, 2)),
)
CORNERS = ((-.5, -.5, -.5), (.5, -.5, -.5), (.5, .5, -.5), (-.5, .5, -.5),
           (-.5, -.5, .5), (.5, -.5, .5), (.5, .5, .5), (-.5, .5, .5))


def primitive_faces(shape):
    """Unit-size outward faces. Preview and GLB share the same primitive geometry."""
    if shape == "box":
        return [(normal, [CORNERS[i] for i in indices]) for normal, indices in FACES]
    count = 16
    circle = [(.5 * cos(tau * i / count), .5 * sin(tau * i / count)) for i in range(count)]
    faces = []
    if shape == "ellipsoid":
        from math import pi
        rings = [[(x * cos(angle), .5 * sin(angle), z * cos(angle)) for x, z in circle]
                 for angle in (i * pi / 8 for i in range(-3, 4))]
        for i in range(count):
            j = (i + 1) % count
            faces.append([(0, -.5, 0), rings[0][i], rings[0][j]])
            for low, high in zip(rings, rings[1:]):
                faces.append([low[i], high[i], high[j], low[j]])
            faces.append([rings[-1][i], (0, .5, 0), rings[-1][j]])
    else:
        low = [(x, -.5, z) for x, z in circle]
        high = [(x, .5, z) for x, z in circle]
        for i in range(count):
            j = (i + 1) % count
            faces.extend(([(0, -.5, 0), low[i], low[j]],
                          [low[i], high[i], high[j], low[j]],
                          [high[i], (0, .5, 0), high[j]]))
        if shape == "cylinder_x":
            faces = [[(y, -x, z) for x, y, z in face] for face in faces]
    result = []
    for face in faces:
        a, b, c = face[:3]
        u, v = [q - p for p, q in zip(a, b)], [q - p for p, q in zip(a, c)]
        normal = (u[1]*v[2] - u[2]*v[1], u[2]*v[0] - u[0]*v[2], u[0]*v[1] - u[1]*v[0])
        if sum(normal[i] * a[i] for i in range(3)) < 0:
            face.reverse()
            normal = tuple(-n for n in normal)
        length = sum(n*n for n in normal) ** .5
        result.append((tuple(n / length for n in normal), face))
    return result


def srgb_to_linear(channel):
    return channel / 12.92 if channel <= .04045 else ((channel + .055) / 1.055) ** 2.4


def write_glb(boxes, target, material_specs=None):
    if material_specs is None:
        material_specs = {
            name: {"color": color, "roughness": roughness,
                   "opacity": {"Display glass": .28, "Frosted glass": .68}.get(name, 1)}
            for name, (color, roughness) in MATERIALS.items()
        }
    used = dict.fromkeys(part.material for part in boxes)
    material_index = {name: i for i, name in enumerate(used)}
    shapes = dict.fromkeys(part.shape for part in boxes)
    accessor_groups, accessors, buffer_views = {}, [], []
    binary = bytearray()

    def add_buffer(data, target, component, count, kind, **bounds):
        buffer_views.append({"buffer": 0, "byteOffset": len(binary), "byteLength": len(data), "target": target})
        binary.extend(data)
        binary.extend(b"\x00" * (-len(binary) % 4))
        accessors.append({"bufferView": len(buffer_views) - 1, "componentType": component,
                          "count": count, "type": kind, **bounds})
        return len(accessors) - 1

    for shape in shapes:
        vertices, normals, indices = [], [], []
        for normal, face in primitive_faces(shape):
            start = len(vertices)
            vertices.extend(face)
            normals.extend([normal] * len(face))
            for i in range(1, len(face) - 1):
                indices.extend((start, start + i, start + i + 1))
        position = add_buffer(b"".join(struct.pack("<3f", *v) for v in vertices), 34962, 5126, len(vertices),
                              "VEC3", min=[min(axis) for axis in zip(*vertices)],
                              max=[max(axis) for axis in zip(*vertices)])
        normal = add_buffer(b"".join(struct.pack("<3f", *v) for v in normals), 34962, 5126, len(normals), "VEC3")
        index = add_buffer(struct.pack(f"<{len(indices)}H", *indices), 34963, 5123, len(indices), "SCALAR")
        accessor_groups[shape] = (position, normal, index)

    materials = []
    for name in used:
        spec = material_specs[name]
        color, roughness, opacity = spec["color"], spec["roughness"], spec["opacity"]
        rgb = [srgb_to_linear(int(color[i:i + 2], 16) / 255) for i in (1, 3, 5)]
        material = {"name": name, "pbrMetallicRoughness": {
            "baseColorFactor": [*rgb, opacity], "metallicFactor": 0, "roughnessFactor": roughness,
        }}
        if opacity < 1:
            material["alphaMode"] = "BLEND"
            material["doubleSided"] = True
        materials.append(material)
    mesh_index = {}
    meshes = []
    for name, shape in dict.fromkeys((part.material, part.shape) for part in boxes):
        position, normal, index = accessor_groups[shape]
        mesh_index[name, shape] = len(meshes)
        meshes.append({"name": name, "primitives": [{
            "attributes": {"POSITION": position, "NORMAL": normal}, "indices": index,
            "material": material_index[name],
        }]})
    groups = {}
    nodes = [{"name": "Ground floor", "children": []}]
    for part in boxes:
        if part.group not in groups:
            group_index = len(nodes)
            groups[part.group] = group_index
            nodes[0]["children"].append(group_index)
            nodes.append({"name": part.group, "children": []})
        nodes[groups[part.group]]["children"].append(len(nodes))
        nodes.append({"name": part.name, "mesh": mesh_index[part.material, part.shape],
                      "translation": part.center, "scale": part.size})
    document = {
        "asset": {"version": "2.0", "generator": "Ground floor model",
                  "extras": {"unit": "metre", "status": "visual estimate"}},
        "scene": 0, "scenes": [{"name": "Ground floor", "nodes": [0]}],
        "nodes": nodes, "materials": materials,
        "meshes": meshes, "accessors": accessors, "bufferViews": buffer_views,
        "buffers": [{"byteLength": len(binary)}],
    }
    data = json.dumps(document, ensure_ascii=False, separators=(",", ":")).encode()
    data += b" " * (-len(data) % 4)
    target.write_bytes(struct.pack("<4sII", b"glTF", 2, 28 + len(data) + len(binary))
                       + struct.pack("<I4s", len(data), b"JSON") + data
                       + struct.pack("<I4s", len(binary), b"BIN\x00") + binary)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--ceiling", action="store_true", help="Include the corrugated ceiling panels")
    parser.add_argument("--house-data", type=Path, help="Read canonical PHONG HOUSE JSON instead of the archival generator")
    parser.add_argument("--output", type=Path)
    args = parser.parse_args()
    target = args.output or OUTPUT / ("tang-tret-co-tran.glb" if args.ceiling else "tang-tret.glb")
    target.parent.mkdir(parents=True, exist_ok=True)
    if args.house_data:
        data = json.loads(args.house_data.read_text(encoding="utf-8"))
        if data["schemaVersion"] != 1 or data["units"] != "m":
            parser.error("house data must use version 1 and metres")
        boxes = [
            Box(part["layer"], part["name"], tuple(part["bounds"]), part["material"], part["shape"])
            for part in data["components"] if args.ceiling or part["kind"] != "ceiling"
        ]
        write_glb(boxes, target, data["materials"])
    else:
        boxes = build_house(args.ceiling)
        write_glb(boxes, target)
    print(f"{target} ({len(boxes)} parts)")


if __name__ == "__main__":
    main()
