#!/usr/bin/env python3
"""Draw the course pictures of the Courses page. Every curve is calculated, not sketched.

    pip install numpy pillow
    python3 make_covers.py        # writes the three .jpg files next to this script

applied-electromagnetics   Electric field lines (amber) and magnetic field (blue) of an oscillating dipole.
symmetry-in-bandstructure  The two pi bands of graphene over the Brillouin zone. The amber slice is the
                           irreducible wedge: symmetry makes the other eleven slices from it.
symmetry-in-responses      Second-harmonic light from a MoS2 layer against the direction of the polarization,
                           I = cos^2(3 theta), with the petals along the Mo-S bonds.
"""
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

OUT = Path(__file__).resolve().parent
W, H = 1600, 900                        # the units of the drawing
S = 2                                   # drawn at twice that size, then reduced for smooth edges
SIZE = 1280, 720                        # the saved pictures
INK = np.array([13, 38, 51], float)     # --brand-ink in assets/css/site.css
AMBER = np.array([255, 179, 71], float)
BLUE = np.array([77, 163, 255], float)
CYAN = np.array([127, 224, 232], float)
TEAL = np.array([22, 96, 122], float)
VIOLET = np.array([178, 158, 255], float)
INDIGO = np.array([66, 50, 140], float)
ORANGE = np.array([214, 128, 36], float)
PINK = np.array([240, 122, 176], float)


def background():
    """Dark teal, a little lighter in the middle."""
    y, x = np.mgrid[0:H * S, 0:W * S]
    r = np.hypot((x / S - W / 2) / W, (y / S - H / 2) / H)
    glow = np.clip(1 - r / 0.75, 0, 1)[..., None] ** 1.5
    return INK * 0.82 + glow * (np.array([23, 66, 84]) - INK * 0.82)


def blend(base, colour, alpha):
    return base + (colour - base) * np.clip(alpha, 0, 1)[..., None]


def save(pixels, name):
    picture = pixels if isinstance(pixels, Image.Image) else Image.fromarray(np.clip(pixels, 0, 255).astype(np.uint8))
    picture.convert("RGB").resize(SIZE, Image.LANCZOS).save(OUT / f"{name}.jpg", quality=88, optimize=True, progressive=True)


def applied_electromagnetics():
    wavelength = 430 * S                          # pixels
    phase = 0.62 * 2 * np.pi                      # omega t
    y, x = np.mgrid[0:H * S, 0:W * S].astype(float)
    kx, ky = 2 * np.pi * (x - W * S / 2) / wavelength, 2 * np.pi * (H * S / 2 - y) / wavelength
    kr = np.maximum(np.hypot(kx, ky), 1e-3)
    sin2 = (kx / kr) ** 2
    u = kr - phase
    # E runs along the contours of this function; B circles the axis with the strength below.
    flux = sin2 * (np.cos(u) / kr + np.sin(u))
    b_times_r = np.sqrt(sin2) * (np.sin(u) / kr - np.cos(u))

    fade = np.clip(1.25 - kr / 14.5, 0, 1)
    img = blend(background(), BLUE, 0.50 * np.minimum(np.abs(b_times_r), 1.2) ** 1.6 * fade)
    gy, gx = np.gradient(flux)
    slope = np.maximum(np.hypot(gx, gy), 1e-9)
    for level in (0.12, 0.36, 0.60, 0.82):
        for sign in (1, -1):
            distance = np.abs(flux - sign * level) / slope
            line = np.clip(3.1 * S - distance + 0.5, 0, 1)
            img = blend(img, AMBER, line * (0.35 + 0.65 * fade) * np.clip((kr - 0.35) / 0.35, 0, 1))

    picture = Image.fromarray(np.clip(img, 0, 255).astype(np.uint8))
    draw = ImageDraw.Draw(picture)
    cx, cy = W * S // 2, H * S // 2
    draw.rounded_rectangle((cx - 7 * S, cy - 40 * S, cx + 7 * S, cy + 40 * S), 7 * S, fill=(160, 172, 184))
    for end, fill in ((-1, (244, 244, 244)), (1, (160, 172, 184))):
        draw.ellipse((cx - 19 * S, cy + end * 40 * S - 19 * S, cx + 19 * S, cy + end * 40 * S + 19 * S), fill=fill)
    save(picture, "applied-electromagnetics")


def symmetry_in_bandstructure():
    k_corner = 4 * np.pi / 3                      # |K| with the lattice constant a = 1
    corners = [k_corner * np.array([np.cos(a), np.sin(a)]) for a in np.arange(6) * np.pi / 3]

    def energy(k):
        """|f(k)|: the upper band in units of the hopping t. The lower band is its mirror image."""
        a, b = k[..., 0], np.sqrt(3) * k[..., 1]
        return np.sqrt(np.maximum(1 + 4 * np.cos(a / 2) * np.cos(b / 2) + 4 * np.cos(a / 2) ** 2, 0))

    azimuth, elevation, distance, zoom = np.radians(30), np.radians(11), 20.0, 2750 * S
    forward = -np.array([np.cos(elevation) * np.sin(azimuth), -np.cos(elevation) * np.cos(azimuth), np.sin(elevation)])
    right = np.cross(forward, [0, 0, 1])
    right /= np.linalg.norm(right)
    up = np.cross(right, forward)
    light = 0.45 * up - 0.75 * forward - 0.45 * right
    light /= np.linalg.norm(light)
    height = 0.85

    def project(p):
        depth = distance + p @ forward
        return np.stack([W * S / 2 + zoom * (p @ right) / depth, H * S / 2 - zoom * (p @ up) / depth], -1), depth

    # Each of the twelve wedges Gamma-M-K is cut into small triangles, so the slices meet exactly on the mirror lines.
    n = 60
    faces, mirrors = [], []
    for wedge in range(12):
        c0, c1 = corners[(wedge // 2) % 6], corners[(wedge // 2 + 1) % 6]
        m = (c0 + c1) / 2
        p, q = (c0, m) if wedge % 2 == 0 else (m, c1)
        mirrors += [(p * i / n, p * (i + 1) / n) for i in range(n)]
        grid = {(i, j): (p * (i - j) + q * j) / n for i in range(n + 1) for j in range(i + 1)}
        for i in range(n):
            for j in range(i + 1):
                faces.append((wedge, grid[i, j], grid[i + 1, j], grid[i + 1, j + 1]))
                if j < i:
                    faces.append((wedge, grid[i, j], grid[i + 1, j + 1], grid[i, j + 1]))
    wedges = np.array([f[0] for f in faces])
    k = np.array([f[1:] for f in faces])
    e = energy(k)
    lit = 9                                       # the wedge drawn in amber, on the side that faces us

    shapes = []                                   # (depth, points, colour, line width or 0 for a filled triangle)
    for band, (low, high) in ((1, (TEAL, CYAN)), (-1, (INDIGO, VIOLET))):
        lift = lambda q: np.concatenate([q, (band * height * energy(q))[..., None]], -1)
        p = lift(k)
        normal = np.cross(p[:, 1] - p[:, 0], p[:, 2] - p[:, 0])
        normal /= np.linalg.norm(normal, axis=1, keepdims=True)
        normal *= np.sign(-(normal @ forward))[:, None]
        shade = 0.66 + 0.42 * np.clip(normal @ light, 0, 1)
        t = (e.mean(1) / 3)[:, None] ** 0.8
        colour = np.where((wedges == lit)[:, None], ORANGE + (AMBER - ORANGE) * t, low + (high - low) * t)
        points, depth = project(p)
        shapes += [(d, q, c, 0) for d, q, c in zip(depth.mean(1), points, colour * shade[:, None])]

        # Lines of equal energy, found on each triangle, and the mirror lines between the wedges.
        for level in np.arange(0.25, 3, 0.25):
            above = e > level
            for face in np.flatnonzero(above.any(1) & ~above.all(1)):
                cut = []
                for i, j in ((0, 1), (1, 2), (2, 0)):
                    if above[face, i] != above[face, j]:
                        s = (level - e[face, i]) / (e[face, j] - e[face, i])
                        cut.append(p[face, i] + s * (p[face, j] - p[face, i]))
                points, depth = project(np.array(cut))
                shapes.append((depth.mean() - 0.05, points, colour[face] * 0.45 + 255 * 0.36, 2 * S))
        points, depth = project(lift(np.array(mirrors)))
        shapes += [(d - 0.06, q, np.array([244, 250, 251.0]), 3 * S) for d, q in zip(depth.mean(1), points)]

    def glow(picture, chosen):
        """A soft light where the two bands touch."""
        mask = Image.new("L", (W * S, H * S), 0)
        draw = ImageDraw.Draw(mask)
        for c in chosen:
            (x, y), _ = project(np.array([*c, 0.0]))
            draw.ellipse((x - 17 * S, y - 17 * S, x + 17 * S, y + 17 * S), fill=255)
        soft = mask.resize((W // 2, H // 2)).filter(ImageFilter.GaussianBlur(7)).resize((W * S, H * S), Image.BICUBIC)
        return Image.composite(Image.new("RGB", (W * S, H * S), (255, 246, 226)), picture, soft)

    front = [c for c in corners if c @ forward[:2] < 1e-6]
    picture = Image.fromarray(np.clip(background(), 0, 255).astype(np.uint8))
    picture = glow(picture, [c for c in corners if c @ forward[:2] >= 1e-6])
    draw = ImageDraw.Draw(picture)
    for _, points, colour, width in sorted(shapes, key=lambda item: -item[0]):
        fill = tuple(int(v) for v in np.clip(colour, 0, 255))
        if width:
            draw.line([tuple(v) for v in points], fill=fill, width=width)
        else:
            draw.polygon([tuple(v) for v in points], fill=fill, outline=fill)
    save(glow(picture, front), "symmetry-in-bandstructure")


def symmetry_in_responses():
    y, x = np.mgrid[0:H * S, 0:W * S].astype(float)
    x, y = (x - W * S / 2) / S, (H * S / 2 - y) / S
    r, theta = np.hypot(x, y), np.arctan2(y, x)

    # The crystal from above: Mo (large) and S (small), with bonds at 90, 210 and 330 degrees from each Mo atom.
    bond = 92.0
    layer = Image.fromarray(np.clip(background(), 0, 255).astype(np.uint8))
    draw = ImageDraw.Draw(layer)
    a1, a2 = bond * np.sqrt(3) * np.array([1, 0]), bond * np.sqrt(3) * np.array([0.5, np.sqrt(3) / 2])
    at = lambda p: (W * S / 2 + p[0] * S, H * S / 2 - p[1] * S)
    bonds = [bond * np.array([np.cos(a), np.sin(a)]) for a in np.radians([90, 210, 330])]
    metals = [i * a1 + j * a2 for i in range(-14, 15) for j in range(-8, 9)]
    for m in metals:
        for b in bonds:
            draw.line([at(m), at(m + b)], fill=(47, 92, 109), width=7 * S)
    for m in metals:
        for p, size, fill in ((m, 19, (88, 143, 160)), (m + bonds[0], 13, (190, 170, 96))):
            cx, cy = at(p)
            draw.ellipse((cx - size * S, cy - size * S, cx + size * S, cy + size * S), fill=fill)
    img = np.asarray(layer, float)
    img = blend(img, INK * 0.82, np.clip((r - 330) / 520, 0, 0.85))

    # The response: P along the polarization goes as cos(3 theta) from a bond, so its sign alternates between petals.
    reach = 395.0
    p = np.cos(3 * (theta - np.pi / 2))
    edge = reach * p ** 2
    slope = np.hypot(1, reach * 6 * np.abs(p) * np.sqrt(1 - p ** 2) / np.maximum(r, 1))
    distance = (edge - r) / slope
    colour = np.where((p > 0)[..., None], AMBER, PINK)
    for ring in (reach / 3, 2 * reach / 3, reach):
        img = blend(img, np.array([211, 230, 236.0]), 0.34 * np.clip(1.6 - np.abs(r - ring), 0, 1))
    inside = np.clip(distance * S + 0.5, 0, 1)
    img = blend(img, colour, inside * (0.42 + 0.30 * np.clip(r / reach, 0, 1)))
    img = blend(img, colour * 0.55 + 255 * 0.45, np.clip(3.4 - np.abs(distance), 0, 1) * (r > 4))
    save(img, "symmetry-in-responses")


if __name__ == "__main__":
    applied_electromagnetics()
    symmetry_in_bandstructure()
    symmetry_in_responses()
