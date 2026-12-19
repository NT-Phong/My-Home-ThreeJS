"""Render an annotated cutaway from the same geometry as the GLB."""

from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFont

from ground_floor import MATERIALS, OUTPUT, build_house, primitive_faces


WIDTH, HEIGHT = 1600, 980
BACKGROUND = "#f1efe9"
INK = "#202d2b"
ACCENT = "#2e5d54"


def unit(vector):
    return vector / np.linalg.norm(vector)


def font(size, bold=False):
    name = "arialbd.ttf" if bold else "arial.ttf"
    paths = (Path("C:/Windows/Fonts") / name, Path("/usr/share/fonts/truetype/dejavu") /
             ("DejaVuSans-Bold.ttf" if bold else "DejaVuSans.ttf"))
    return ImageFont.truetype(str(next(path for path in paths if path.exists())), size)


def triangle(pixels, depth, points, color):
    a, b, c = points
    x0, y0 = np.maximum(0, np.floor(points[:, :2].min(axis=0)).astype(int))
    x1, y1 = np.minimum([WIDTH, HEIGHT], np.ceil(points[:, :2].max(axis=0)).astype(int) + 1)
    if x0 >= x1 or y0 >= y1:
        return
    denominator = (b[1] - c[1]) * (a[0] - c[0]) + (c[0] - b[0]) * (a[1] - c[1])
    if abs(denominator) < 1e-9:
        return
    yy, xx = np.ogrid[y0:y1, x0:x1]
    u = ((b[1] - c[1]) * (xx + .5 - c[0]) + (c[0] - b[0]) * (yy + .5 - c[1])) / denominator
    v = ((c[1] - a[1]) * (xx + .5 - c[0]) + (a[0] - c[0]) * (yy + .5 - c[1])) / denominator
    w = 1 - u - v
    z = u * a[2] + v * b[2] + w * c[2]
    region = depth[y0:y1, x0:x1]
    visible = (u >= -1e-6) & (v >= -1e-6) & (w >= -1e-6) & (z > region)
    region[visible] = z[visible]
    pixels[y0:y1, x0:x1][visible] = color


def render():
    pixels = np.array(Image.new("RGB", (WIDTH, HEIGHT), BACKGROUND))
    depth = np.full((HEIGHT, WIDTH), -np.inf)
    toward_viewer = unit(np.array([-.22, .94, .56]))
    horizontal = unit(np.cross([0, 1, 0], toward_viewer))
    vertical = np.cross(toward_viewer, horizontal)
    orientation = np.array([horizontal, -vertical, toward_viewer])
    key = unit(np.array([-.65, 1.7, .85]))
    origin = np.array([7.5, .7, 2.7])

    def project(points):
        coords = (np.asarray(points) - origin) @ orientation.T
        return coords * [58, 58, 1] + [WIDTH / 2, 517, 0]

    for part in build_house():
        # Section only in the illustration. Full walls remain in the exported model.
        if part.group in ("Right wall", "Front wall"):
            x0, y0, z0, x1, y1, z1 = part.bounds
            section_height = .47 if part.group == "Right wall" and x0 >= 5 else 1.195
            if y0 >= section_height:
                continue
            high = min(y1, section_height)
            center = ((x0 + x1) / 2, (y0 + high) / 2, (z0 + z1) / 2)
            size = (x1 - x0, high - y0, z1 - z0)
        else:
            center, size = part.center, part.size
        hex_color = MATERIALS[part.material][0]
        base = np.array([int(hex_color[i:i + 2], 16) for i in (1, 3, 5)])
        for normal, face in primitive_faces(part.shape):
            if np.dot(normal, toward_viewer) <= 0:
                continue
            shade = .76 + .23 * max(0, np.dot(normal, key))
            color = np.rint(base * shade).astype(np.uint8)
            vertices = project(np.array(face) * size + center)
            for index in range(1, len(face) - 1):
                triangle(pixels, depth, vertices[[0, index, index + 1]], color)

    image = Image.fromarray(pixels)
    draw = ImageDraw.Draw(image)
    draw.text((70, 43), "MÔ HÌNH HIỆN TRẠNG", font=font(21, True), fill=ACCENT)
    draw.text((66, 75), "Tầng trệt", font=font(64, True), fill=INK)
    draw.text((1528, 83), "15,0 × 5,4 m", font=font(25, True), fill=INK, anchor="ra")
    draw.text((1528, 119), "Kích thước tham chiếu", font=font(19), fill=ACCENT, anchor="ra")
    draw.line((70, 166, 1530, 166), fill="#ccd1c7", width=2)

    rooms = [
        ("1", "Phòng khách", (2.47, .035, 2.55)),
        ("2", "Cầu thang", (5.57, .45, 3.25)),
        ("3", "Phòng ngủ", (8.79, .035, 1.71)),
        ("4", "Bếp", (13.21, .035, 2.52)),
        ("5", "Hành lang", (9.36, .035, 4.74)),
    ]
    for label, _, point in rooms:
        x, y, _ = project(point)
        draw.ellipse((x - 15, y - 15, x + 15, y + 15), fill=ACCENT, outline=BACKGROUND, width=2)
        draw.text((x, y), label, font=font(17, True), fill="white", anchor="mm")
    draw.line((70, 835, 1530, 835), fill="#ccd1c7", width=2)
    for i, (label, name, _) in enumerate(rooms):
        x = 70 + i * 292
        draw.text((x, 864), label, font=font(20, True), fill=ACCENT)
        draw.text((x + 27, 862), name, font=font(24, True), fill=INK)
    draw.text((70, 916), "Góc cắt qua tường phía trước và bên phải để thấy bố cục bên trong.",
              font=font(19), fill="#5e6a66")
    OUTPUT.mkdir(parents=True, exist_ok=True)
    image.save(OUTPUT / "tang-tret-phoi-canh.png", optimize=True)


if __name__ == "__main__":
    render()
