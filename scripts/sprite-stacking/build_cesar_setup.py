#!/usr/bin/env python3
"""Build faithful multi-part 3D sprite-stacking diorama of Cesar's PC/PS5 setup."""
from __future__ import annotations

import json
import math
import sys
from pathlib import Path

import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parents[2]
SKILL_SCRIPTS = ROOT / ".agents" / "skills" / "sprite-stacking" / "scripts"
sys.path.insert(0, str(SKILL_SCRIPTS))

from articulate import (  # noqa: E402
    MAT_CHROME,
    MAT_GLASS,
    MAT_MATTE,
    MAT_SATIN,
    VoxelVolume,
    build_rig_viewer,
    export_decal,
    export_part,
    write_rig_manifest,
)


def _clamp_u8(val: float) -> int:
    return max(0, min(255, int(round(val))))


def build_cesar_room(w: int, l: int, h: int) -> VoxelVolume:
    """Mosaic patchwork tile floor, vertical honey-wood plank back wall, matte black right wall."""
    v = VoxelVolume(w, l, h)

    # 1. Irregular mosaic tile floor (x=6..143, y=10..108, z=0..2) matching Photo 3
    grout = (102, 100, 96)
    v.box(6, 143, 10, 108, 0, 1, col=(82, 80, 78), material=MAT_MATTE)
    v.box(6, 143, 10, 108, 2, 2, col=grout, material=MAT_MATTE)

    tiles = [
        (8, 25, 12, 30, (186, 174, 152)),
        (27, 48, 12, 28, (210, 202, 186)),
        (50, 68, 12, 27, (64, 76, 70)),
        (70, 92, 12, 29, (148, 102, 62)),
        (94, 114, 12, 28, (188, 180, 166)),
        (116, 141, 12, 30, (132, 134, 138)),
        (8, 28, 32, 52, (164, 166, 164)),
        (30, 52, 30, 50, (62, 74, 68)),
        (54, 74, 29, 52, (204, 194, 178)),
        (76, 98, 31, 50, (134, 136, 140)),
        (100, 121, 30, 53, (148, 104, 64)),
        (123, 141, 32, 54, (194, 184, 168)),
        (8, 26, 54, 74, (184, 172, 150)),
        (28, 49, 52, 74, (152, 106, 64)),
        (51, 72, 54, 72, (130, 134, 138)),
        (74, 96, 52, 74, (210, 202, 188)),
        (98, 118, 55, 75, (64, 74, 68)),
        (120, 141, 56, 75, (168, 168, 164)),
        (8, 30, 76, 93, (206, 198, 182)),
        (32, 54, 76, 93, (134, 136, 140)),
        (56, 78, 74, 94, (152, 104, 62)),
        (80, 102, 76, 93, (60, 72, 66)),
        (104, 123, 77, 94, (188, 178, 158)),
        (125, 141, 77, 95, (148, 102, 64)),
        (8, 28, 95, 106, (66, 76, 70)),
        (30, 52, 95, 106, (192, 182, 162)),
        (54, 76, 96, 106, (208, 200, 186)),
        (78, 100, 95, 106, (164, 166, 166)),
        (102, 125, 96, 106, (132, 134, 138)),
        (127, 141, 97, 106, (206, 196, 180)),
    ]
    for x0, x1, y0, y1, col in tiles:
        v.box(x0, x1, y0, y1, 2, 2, col=col, material=MAT_SATIN)

    # 2. Vertical varnished honey-brown wood plank back wall (x=10..141, y=10..11, z=3..110)
    plank_palette = [
        (138, 86, 42),
        (124, 74, 34),
        (150, 96, 48),
        (112, 66, 30),
        (132, 82, 38),
    ]
    plank_seam = (64, 36, 18)
    v.box(10, 141, 10, 11, 3, 110, col=plank_palette[0], material=MAT_SATIN)
    idx = 0
    for px0 in range(10, 142, 6):
        px1 = min(141, px0 + 4)
        col = plank_palette[idx % len(plank_palette)]
        v.box(px0, px1, 10, 11, 3, 110, col=col, material=MAT_SATIN)
        if px1 + 1 <= 141:
            v.box(px1 + 1, px1 + 1, 10, 11, 3, 110, col=plank_seam, material=MAT_MATTE)
        idx += 1

    # 3. Matte black right wall (x=142..143, y=10..78, z=3..110)
    v.box(142, 143, 10, 78, 3, 110, col=(24, 25, 30), material=MAT_MATTE)
    return v


def build_cesar_walls_decor(w: int, l: int, h: int) -> VoxelVolume:
    """Pac-Man framed plaque, green katana + saya, center wall headphones, and red Yamaha keytar."""
    v = VoxelVolume(w, l, h)

    # 1. White-framed Pac-Man pixel plaque (above left monitor: x=20..47, z=82..97)
    v.box(20, 47, 12, 13, 82, 97, col=(236, 238, 242), material=MAT_MATTE)
    v.box(21, 46, 13, 13, 83, 96, col=(22, 24, 28), material=MAT_MATTE)

    # 2. Horizontal Green-Blade Katana (z=100..104)
    v.box(28, 45, 12, 14, 101, 103, col=(232, 234, 238), material=MAT_MATTE)
    for gx in (31, 35, 39, 43):
        v.box(gx, gx + 1, 13, 14, 101, 103, col=(28, 72, 46), material=MAT_MATTE)
    v.box(46, 47, 12, 14, 99, 105, col=(224, 188, 52), material=MAT_SATIN)
    v.box(47, 47, 13, 14, 100, 104, col=(236, 238, 242), material=MAT_SATIN)
    v.box(48, 101, 12, 14, 102, 103, col=(24, 26, 30), material=MAT_SATIN)
    v.box(48, 101, 13, 14, 101, 101, col=(44, 186, 68), material=MAT_SATIN)
    for hx in range(49, 100, 4):
        v.box(hx, hx + 1, 14, 14, 101, 102, col=(72, 218, 88), material=MAT_SATIN)
    v.box(102, 105, 13, 14, 101, 102, col=(24, 26, 30), material=MAT_SATIN)
    v.box(102, 106, 13, 14, 100, 101, col=(64, 210, 84), material=MAT_SATIN)

    # 3. Black scabbard (saya) right under katana (z=92..95)
    v.box(44, 103, 12, 14, 92, 94, col=(22, 24, 28), material=MAT_SATIN)
    v.box(44, 46, 12, 14, 92, 94, col=(36, 152, 62), material=MAT_MATTE)
    v.box(102, 104, 12, 14, 92, 94, col=(36, 152, 62), material=MAT_MATTE)
    for sx in (52, 56, 68, 76, 86, 94):
        v.set(sx, 14, 93, (224, 186, 56))
        v.set(sx + 1, 14, 94, (224, 186, 56))

    # 4. Center wall hook + hanging black over-ear headphones (right above main monitor)
    v.box(83, 85, 12, 14, 88, 90, col=(164, 168, 174), material=MAT_SATIN)
    v.box(84, 84, 14, 15, 84, 87, col=(188, 92, 68), material=MAT_MATTE)
    for dx in range(-5, 6):
        arch_z = 89 - int(round((dx * dx) * 0.14))
        v.box(84 + dx, 84 + dx, 13, 15, arch_z - 1, arch_z, col=(28, 30, 35), material=MAT_MATTE)
    v.cyl_y(78, 83, 3.1, 13, 16, col=(24, 26, 30), material=MAT_SATIN)
    v.cyl_y(90, 83, 3.1, 13, 16, col=(24, 26, 30), material=MAT_SATIN)
    v.cyl_y(78, 83, 1.8, 15, 16, col=(42, 44, 50), material=MAT_MATTE)
    v.cyl_y(90, 83, 1.8, 15, 16, col=(42, 44, 50), material=MAT_MATTE)

    # 5. Red Yamaha Keytar mounted on black right wall (with sculpted keys on -X face)
    v.box(140, 141, 29, 47, 92, 109, col=(196, 28, 34), material=MAT_SATIN)
    v.box(139, 140, 36, 46, 94, 107, col=(242, 244, 246), material=MAT_MATTE)
    for kz in range(95, 107):
        if kz % 2 == 1:
            v.box(139, 140, 36, 46, kz, kz, col=(204, 208, 214), material=MAT_MATTE)
        if kz % 7 in (2, 3, 5, 6):
            v.box(139, 140, 36, 40, kz, kz, col=(22, 24, 28), material=MAT_MATTE)
    v.box(139, 140, 31, 32, 97, 106, col=(238, 240, 244), material=MAT_MATTE)
    v.box(140, 141, 34, 39, 81, 92, col=(184, 26, 32), material=MAT_SATIN)
    v.box(139, 140, 35, 36, 82, 90, col=(234, 236, 240), material=MAT_MATTE)
    return v


def make_pacman_plaque_decal() -> Image.Image:
    """26x14 Pac-Man pixel art plaque matching Photo 1."""
    img = np.full((14, 26, 4), (22, 24, 28, 255), dtype=np.uint8)
    pac_y, pac_x = 7, 5
    for py in range(14):
        for px in range(26):
            dx, dy = px - pac_x, py - pac_y
            if dx * dx + dy * dy <= 7:
                if dx > 0 and abs(dy) <= dx:
                    continue
                img[py, px] = (246, 212, 42, 255)
    for px in (9, 11, 13):
        img[7, px] = (228, 232, 236, 255)
    ghost_cols = [
        (15, (238, 240, 244, 255)),
        (18, (88, 214, 236, 255)),
        (21, (242, 152, 74, 255)),
        (24, (226, 62, 62, 255)),
    ]
    for gx, gcol in ghost_cols:
        img[5:10, gx - 1 : gx + 1] = gcol
        img[4, gx - 1 : gx + 1] = gcol
        img[6, gx - 1] = (24, 34, 82, 255)
        img[6, gx] = (24, 34, 82, 255)
    return Image.fromarray(img, "RGBA")


def build_cesar_desk_peripherals(w: int, l: int, h: int) -> VoxelVolume:
    """Mahogany desk, X-legs, thermos, Xbox pad, router, Echo Dot, Redragon pad, backlit KB, mouse, DualSense."""
    v = VoxelVolume(w, l, h)

    # 1. Black folding X-frame metal desk legs (z=3..41)
    leg_col = (26, 28, 34)
    v.tube((40, 25, 3), (40, 68, 41), 1.15, leg_col, material=MAT_SATIN)
    v.tube((40, 68, 3), (40, 25, 41), 1.15, leg_col, material=MAT_SATIN)
    v.box(38, 42, 24, 69, 3, 4, col=leg_col, material=MAT_MATTE)
    v.tube((127, 25, 3), (127, 68, 41), 1.15, leg_col, material=MAT_SATIN)
    v.tube((127, 68, 3), (127, 25, 41), 1.15, leg_col, material=MAT_SATIN)
    v.box(125, 129, 24, 69, 3, 4, col=leg_col, material=MAT_MATTE)
    v.tube((40, 46, 21), (127, 46, 21), 0.9, leg_col, material=MAT_SATIN)

    # 2. Varnished mahogany wooden tabletop (x=34..140, y=21..74, z=41..44)
    v.rrect_prism(34, 140, 21, 74, 41, 44, r=1.5, col=(144, 68, 30), material=MAT_SATIN)
    v.box(34, 140, 72, 74, 41, 43, col=(112, 48, 20), material=MAT_SATIN)
    v.box(34, 36, 21, 74, 41, 43, col=(112, 48, 20), material=MAT_SATIN)
    v.engrave(36, 138, 23, 71, 44, 44, col=(128, 56, 24), axis="y", step=5, width=1)

    # 3. Slate gray matte cylindrical insulated thermos bottle (front-left: cx=43, cy=59)
    v.cyl_z(43, 59, 3.2, 45, 61, col=(122, 126, 130), material=MAT_SATIN)
    v.cyl_z(43, 59, 2.7, 62, 64, col=(138, 142, 146), material=MAT_SATIN)
    v.box(41, 45, 55, 56, 62, 64, col=(108, 112, 116), material=MAT_MATTE)

    # 4. Black Xbox controller tucked behind keyboard (x=53..65, y=31..38, z=45..49)
    v.rrect_prism(53, 65, 31, 37, 45, 48, r=2.0, col=(28, 30, 35), material=MAT_MATTE)
    v.box(54, 56, 36, 39, 45, 47, col=(28, 30, 35), material=MAT_MATTE)
    v.box(62, 64, 36, 39, 45, 47, col=(28, 30, 35), material=MAT_MATTE)
    v.set(56, 34, 49, (58, 60, 66))
    v.set(61, 35, 49, (58, 60, 66))

    # 5. White mini router/modem back-center (x=78..91, y=31..38, z=45..49) with green LEDs
    v.rrect_prism(78, 91, 31, 38, 45, 49, r=1.0, col=(232, 234, 238), material=MAT_SATIN)
    v.box(80, 89, 38, 38, 46, 47, col=(34, 38, 44), material=MAT_MATTE)
    for lx in (81, 83, 85, 87):
        v.set(lx, 38, 47, (76, 240, 112), emissive=True)
    v.tube((91, 35, 46), (94, 40, 47), 0.7, (226, 228, 234), material=MAT_MATTE)

    # 6. Black spherical Echo Dot speaker (cx=102, cy=34, z=45..50)
    v.rrect_prism(99, 105, 31, 37, 45, 50, r=3.0, taper_bottom=0.8, taper_top=1.6, col=(34, 36, 40), material=MAT_MATTE)

    # 7. Black Redragon gaming mousepad (x=83..127, y=54..71, z=45)
    v.box(83, 127, 54, 71, 45, 45, col=(20, 22, 26), material=MAT_MATTE)
    v.box(122, 125, 68, 69, 45, 45, col=(218, 222, 228), material=MAT_MATTE)

    # 8. Full-size black mechanical keyboard with crisp dark keys + subtle lavender underglow
    v.rrect_prism(52, 97, 53, 67, 45, 46, r=1.0, col=(22, 24, 28), material=MAT_MATTE)
    # Emissive switch underglow plate
    v.box(54, 95, 55, 65, 46, 46, col=(162, 138, 236), emissive=True)
    # Individual dark black keycaps sitting cleanly over backlit glow
    for ky in (55, 58, 61, 64):
        for kx in range(54, 96, 3):
            if ky == 64 and 62 <= kx <= 73:
                continue
            v.box(kx, kx + 1, ky, ky + 1, 47, 47, col=(26, 28, 34), material=MAT_MATTE)
            v.set(kx, ky, 47, (198, 184, 248), emissive=True)
    v.box(62, 74, 64, 65, 47, 47, col=(28, 30, 36), material=MAT_MATTE)
    v.box(66, 70, 64, 64, 47, 47, col=(198, 184, 248), emissive=True)

    # 9. Black wireless gaming mouse on mousepad (x=101..107, y=56..64, z=45..48)
    v.rrect_prism(101, 107, 56, 64, 45, 47, r=2.0, col=(28, 30, 36), material=MAT_SATIN)
    v.box(102, 106, 57, 62, 48, 48, col=(36, 38, 44), material=MAT_SATIN)

    # 10. White & Black PS5 DualSense controller on mousepad (x=110..124, y=60..69, z=45..50)
    v.rrect_prism(111, 123, 60, 66, 46, 49, r=2.2, col=(234, 238, 244), material=MAT_SATIN)
    v.box(110, 113, 64, 68, 45, 48, col=(234, 238, 244), material=MAT_SATIN)
    v.box(121, 124, 64, 68, 45, 48, col=(234, 238, 244), material=MAT_SATIN)
    v.box(111, 113, 66, 69, 45, 47, col=(24, 26, 30), material=MAT_MATTE)
    v.box(121, 123, 66, 69, 45, 47, col=(24, 26, 30), material=MAT_MATTE)
    v.box(115, 119, 61, 64, 49, 49, col=(24, 26, 30), material=MAT_GLASS)
    v.box(115, 119, 64, 67, 48, 49, col=(28, 30, 34), material=MAT_MATTE)
    v.set(114, 64, 50, (36, 38, 44))
    v.set(120, 64, 50, (36, 38, 44))
    return v


def build_cesar_monitors(w: int, l: int, h: int) -> VoxelVolume:
    """Left angled 22-deg monitor + arm clamp, straight main monitor + silver post + top webcam."""
    v = VoxelVolume(w, l, h)

    # 1. Left black articulated monitor arm clamped to left edge of desk
    arm_col = (24, 26, 30)
    v.box(33, 36, 32, 35, 41, 46, col=arm_col, material=MAT_MATTE)
    v.tube((35, 33, 45), (35, 30, 64), 1.1, arm_col, material=MAT_SATIN)
    v.tube((35, 30, 64), (40, 35, 66), 1.1, arm_col, material=MAT_SATIN)

    # 2. Left monitor angled ~22 deg from forward-left (18, 45.5) to inner-left (61, 28)
    ang = math.radians(22.0)
    ux, uy = math.cos(ang), -math.sin(ang)
    nx, ny = math.sin(ang), math.cos(ang)
    ox_l, oy_l = 18.0, 45.5
    for ui in range(50):
        px_base = ox_l + ux * ui
        py_base = oy_l + uy * ui
        for ti in range(3):
            px = int(round(px_base - nx * (0.4 + ti * 0.85)))
            py = int(round(py_base - ny * (0.4 + ti * 0.85)))
            if 0 <= px < w and 0 <= py < l:
                v.box(px, px, py, py, 52, 79, col=(20, 22, 26), material=MAT_MATTE)

    # 3. Main monitor silver vertical stand post (x=85..87, y=27..29, z=45..55)
    v.box(85, 87, 27, 29, 45, 55, col=(212, 216, 222), material=MAT_SATIN)
    v.box(82, 90, 27, 31, 45, 45, col=(202, 206, 214), material=MAT_SATIN)

    # 4. Main straight center monitor (x=63..110, y=27..29, z=52..79)
    v.box(63, 110, 27, 29, 52, 79, col=(20, 22, 26), material=MAT_MATTE)

    # 5. Black webcam perched on top-right bezel of main monitor (x=101..107, z=80..83)
    v.rrect_prism(101, 107, 28, 30, 80, 83, r=1.0, col=(28, 30, 35), material=MAT_MATTE)
    v.set(104, 30, 81, (64, 72, 86))
    return v


def make_left_monitor_decal() -> Image.Image:
    """48x26 swirling purple/magenta/gold Black Hole wallpaper + SUNDAY + taskbar."""
    w, h = 48, 26
    yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
    cx, cy = 24.5, 13.0
    dx = xx - cx
    dy = (yy - cy) * 1.15
    dist = np.hypot(dx, dy)
    angle = np.arctan2(dy, dx)

    img = np.zeros((h, w, 4), dtype=np.uint8)
    img[..., 0] = 16
    img[..., 1] = 10
    img[..., 2] = 28
    img[..., 3] = 255

    swirl = 0.5 + 0.5 * np.sin(angle * 2.0 + dist * 0.55)
    for y in range(h):
        for x in range(w):
            d = float(dist[y, x])
            s = float(swirl[y, x])
            if d < 3.4:
                img[y, x, :3] = (8, 6, 12)
            elif d < 5.0:
                img[y, x, :3] = (255, 228, 152)
            elif d < 8.5:
                t = (d - 5.0) / 3.5
                r = _clamp_u8(255 * (1 - t) + 188 * t)
                g = _clamp_u8(152 * (1 - t) + 46 * t)
                b = _clamp_u8(48 * (1 - t) + 168 * t)
                img[y, x, :3] = (r, g, b)
            elif d < 14.5:
                k = max(0.0, (1.0 - (d - 8.5) / 6.0) * (0.45 + 0.55 * s))
                r = _clamp_u8(18 + 156 * k)
                g = _clamp_u8(10 + 38 * k)
                b = _clamp_u8(32 + 164 * k)
                img[y, x, :3] = (r, g, b)

    img[1, 3:16:2, :3] = (212, 136, 228)
    task_cols = [(72, 168, 245), (242, 194, 58), (82, 214, 118), (228, 86, 108), (156, 132, 248)]
    for ti, tc in enumerate(task_cols):
        img[24, 19 + ti * 2, :3] = tc
    return Image.fromarray(img, "RGBA")


def make_main_monitor_decal() -> Image.Image:
    """46x26 game pause/landing UI ('VI' + left menu sidebar + blurred magenta/cyan bokeh matching Photos 1/2)."""
    w, h = 46, 26
    img = np.zeros((h, w, 4), dtype=np.uint8)
    img[..., 3] = 255

    # Right neon blurred cyan / magenta / dark palm-tree silhouette matching Photo 1 & 2
    for y in range(h):
        for x in range(w):
            t_x = x / (w - 1)
            t_y = y / (h - 1)
            magenta = math.sin(t_x * 3.8 + t_y * 2.2) * 0.5 + 0.5
            cyan = math.exp(-((t_x - 0.68) ** 2 * 10 + (t_y - 0.25) ** 2 * 8))
            palm_blob = math.exp(-((t_x - 0.66) ** 2 * 45 + (t_y - 0.50) ** 2 * 12))
            r = 86 + 128 * magenta - 52 * palm_blob
            g = 72 + 118 * cyan - 28 * palm_blob
            b = 148 + 78 * cyan + 32 * magenta
            img[y, x, 0] = _clamp_u8(r)
            img[y, x, 1] = _clamp_u8(g)
            img[y, x, 2] = _clamp_u8(b)

    # Bright warm white sun flare near center-left of artwork
    for y in range(6, 20):
        for x in range(15, 29):
            d2 = ((x - 20.0) / 5.5) ** 2 + ((y - 13.0) / 4.2) ** 2
            if d2 < 1.0:
                k = (1.0 - d2) * 0.88
                img[y, x, 0] = _clamp_u8(img[y, x, 0] * (1 - k) + 255 * k)
                img[y, x, 1] = _clamp_u8(img[y, x, 1] * (1 - k) + 236 * k)
                img[y, x, 2] = _clamp_u8(img[y, x, 2] * (1 - k) + 238 * k)

    # Translucent dark slate left sidebar (x=0..15)
    img[:, :15, 0] = (img[:, :15, 0].astype(np.float32) * 0.24 + 58).astype(np.uint8)
    img[:, :15, 1] = (img[:, :15, 1].astype(np.float32) * 0.24 + 56).astype(np.uint8)
    img[:, :15, 2] = (img[:, :15, 2].astype(np.float32) * 0.24 + 62).astype(np.uint8)

    vi_white = (244, 242, 246, 255)
    img[2:5, 2] = vi_white
    img[5, 3] = vi_white
    img[2:5, 4] = vi_white
    img[2:6, 6] = vi_white

    img[8:10, 2:14] = (242, 242, 246, 255)
    for ry in (12, 14, 16, 18):
        img[ry, 3:10] = (198, 200, 208, 255)
    img[24, 30:44:2] = (224, 228, 236, 255)
    return Image.fromarray(img, "RGBA")


def build_cesar_pc(w: int, l: int, h: int) -> VoxelVolume:
    """Black mid-tower PC with visible purple AIO interior, 3 purple front fans, rear desk LED strip, calendar & easel."""
    v = VoxelVolume(w, l, h)
    case_blk = (20, 22, 26)
    purple_fan = (154, 58, 255)
    purple_hub = (232, 200, 255)
    purple_aio = (162, 92, 255)
    coral_dot = (212, 56, 62)

    # 1. Rear desk purple RGB LED strip behind desk edge (x=50..138, y=19..20, z=43..44)
    v.box(50, 138, 19, 20, 43, 44, col=(144, 52, 255), emissive=True)

    # 2. PC Mid-Tower outer shell (x=115..138, y=22..53, z=45..78)
    v.box(115, 138, 22, 53, 45, 53, col=case_blk, material=MAT_SATIN)
    v.box(115, 138, 22, 53, 77, 78, col=case_blk, material=MAT_MATTE)
    v.box(115, 138, 22, 23, 54, 77, col=case_blk, material=MAT_MATTE)
    v.box(136, 138, 23, 53, 54, 77, col=case_blk, material=MAT_MATTE)
    v.box(115, 138, 52, 53, 45, 78, col=(24, 26, 30), material=MAT_MATTE)
    # Minimal left glass border frame (so interior AIO cooler stays cleanly visible)
    v.box(115, 116, 22, 53, 54, 55, col=case_blk, material=MAT_MATTE)
    v.box(115, 116, 22, 53, 76, 78, col=case_blk, material=MAT_MATTE)
    v.box(115, 116, 22, 24, 54, 77, col=case_blk, material=MAT_MATTE)
    v.box(115, 116, 51, 53, 54, 77, col=case_blk, material=MAT_MATTE)

    # 3. Illuminated Interior Components positioned so AIO ring & GPU are visible through side window
    v.box(130, 131, 25, 48, 56, 75, col=(30, 26, 44), material=MAT_MATTE)
    v.cyl_x(38, 66, 4.0, 128, 129, col=purple_aio, r_in=1.9, emissive=True)
    v.cyl_x(38, 66, 1.4, 128, 129, col=purple_hub, emissive=True)
    v.box(120, 129, 31, 47, 58, 60, col=(34, 36, 44), material=MAT_SATIN)
    v.box(119, 119, 34, 44, 59, 59, col=purple_aio, emissive=True)
    v.box(118, 130, 25, 48, 75, 75, col=purple_fan, emissive=True)
    v.box(128, 129, 24, 24, 57, 75, col=(132, 52, 238), emissive=True)

    # 4. Three vertically stacked glowing purple RGB front fans (y=53, centered at x=127)
    for fz in (51, 62, 73):
        v.cyl_y(127, fz, 4.3, 52, 53, col=(18, 20, 26), material=MAT_MATTE)
        v.cyl_y(127, fz, 4.0, 53, 53, col=purple_fan, r_in=1.5, emissive=True)
        v.cyl_y(127, fz, 1.4, 53, 53, col=purple_hub, emissive=True)

    # 5. 4 subtle coral-red dots on upper-left of PC front bezel (Photos 1 & 3)
    for dz in (69, 71, 73, 75):
        v.box(117, 118, 53, 53, dz, dz, col=coral_dot, emissive=False, material=MAT_SATIN)

    # 6. Desk calendar + wooden mini easel standing on PC top (z=79..89)
    v.box(116, 131, 29, 32, 79, 89, col=(234, 236, 240), material=MAT_MATTE)
    v.box(133, 140, 41, 42, 79, 88, col=(202, 158, 102), material=MAT_MATTE)
    v.box(136, 137, 39, 42, 79, 86, col=(186, 138, 84), material=MAT_MATTE)
    return v


def make_pc_calendar_decal() -> Image.Image:
    """16x10 spiral desk calendar on top of PC."""
    img = np.full((10, 16, 4), (240, 242, 245, 255), dtype=np.uint8)
    img[1:9, 1:8] = (72, 64, 70, 255)
    img[2:6, 2:7] = (146, 134, 124, 255)
    for y in range(2, 9, 2):
        for x in range(9, 15, 2):
            img[y, x] = (92, 96, 106, 255)
    return Image.fromarray(img, "RGBA")


def make_pc_mini_art_decal() -> Image.Image:
    """8x8 light-blue miniature Windows art on tiny wooden easel."""
    img = np.full((8, 8, 4), (108, 184, 224, 255), dtype=np.uint8)
    win_dark = (36, 52, 72, 255)
    img[2:4, 2:4] = win_dark
    img[2:4, 5:7] = win_dark
    img[5:7, 2:4] = win_dark
    img[5:7, 5:7] = win_dark
    return Image.fromarray(img, "RGBA")


def build_cesar_ps5_corner(w: int, l: int, h: int) -> VoxelVolume:
    """Floor riser shelf left of desk holding standing PS5, cylinder speaker, and dark-blue pad (Photo 3)."""
    v = VoxelVolume(w, l, h)

    # Low beige/off-white floor board riser (x=8..31, y=44..91, z=3..5)
    v.rrect_prism(8, 31, 44, 91, 3, 5, r=1.5, col=(216, 210, 198), material=MAT_MATTE)

    # Standing PS5 console (x=10..19, y=58..79, z=6..32)
    v.cyl_z(14.5, 68.5, 5.0, 6, 6, col=(22, 24, 28), material=MAT_MATTE)
    v.rrect_prism(13, 16, 60, 77, 7, 29, r=1.0, col=(20, 22, 28), material=MAT_GLASS)
    v.box(13, 13, 76, 76, 23, 28, col=(96, 178, 255), emissive=True)
    for z in range(7, 33):
        flare = 1 if z >= 27 else 0
        v.box(11 - flare, 12, 58, 78 + flare, z, z, col=(234, 238, 244), material=MAT_SATIN)
        v.box(17, 18 + flare, 58, 78 + flare, z, z, col=(234, 238, 244), material=MAT_SATIN)

    # Dark charcoal cylinder Bluetooth speaker lying cleanly behind/beside PS5 (x=17..29, y=47..56, z=6..14)
    v.cyl_x(51, 10, 4.2, 17, 29, col=(56, 60, 66), material=MAT_MATTE)
    v.cyl_x(51, 10, 4.2, 17, 18, col=(34, 36, 42), material=MAT_SATIN)
    v.cyl_x(51, 10, 4.2, 28, 29, col=(34, 36, 42), material=MAT_SATIN)

    # Dark blue controller sitting clearly visible on front of floor riser (x=18..28, y=81..88, z=6..9)
    v.rrect_prism(18, 28, 81, 87, 6, 9, r=1.5, col=(38, 58, 102), material=MAT_MATTE)
    v.box(18, 20, 85, 89, 6, 8, col=(38, 58, 102), material=MAT_MATTE)
    v.box(26, 28, 85, 89, 6, 8, col=(38, 58, 102), material=MAT_MATTE)
    v.set(21, 83, 9, (24, 26, 32))
    v.set(25, 83, 9, (24, 26, 32))
    return v


def build_cesar_chair(w: int, l: int, h: int) -> VoxelVolume:
    """Ergonomic black & chrome mesh office chair angled cleanly on the right (Photo 3)."""
    v = VoxelVolume(w, l, h)
    cx, cy = 114.0, 93.0
    chrome = (156, 162, 170)
    mesh_blk = (30, 32, 38)
    trim_blk = (20, 22, 26)

    # 1. Chrome 5-star caster base + black wheels (z=3..8)
    for k in range(5):
        ang = math.radians(k * 72 - 36)
        ex = cx + math.cos(ang) * 13.0
        ey = cy + math.sin(ang) * 13.0
        v.tube((cx, cy, 7), (ex, ey, 5), 0.85, chrome, material=MAT_CHROME)
        v.cyl_z(ex, ey, 1.4, 3, 4, col=trim_blk, material=MAT_MATTE)
    v.cyl_z(cx, cy, 2.0, 7, 21, col=trim_blk, material=MAT_MATTE)

    # Gently rotate upper chair ~-22 deg facing monitors cleanly (leaves DualSense & mousepad unobstructed)
    ang_c = math.radians(-22.0)
    cc, sc = math.cos(ang_c), math.sin(ang_c)

    def place_rot(lx0: float, lx1: float, ly0: float, ly1: float, z0: int, z1: int, col: tuple[int, int, int], mat: int = MAT_MATTE) -> None:
        lx_vals = np.arange(lx0, lx1 + 0.5, 0.7)
        ly_vals = np.arange(ly0, ly1 + 0.5, 0.7)
        for lx in lx_vals:
            for ly in ly_vals:
                wx = int(round(cx + cc * lx - sc * ly))
                wy = int(round(cy + sc * lx + cc * ly))
                if 0 <= wx < w and 0 <= wy < l:
                    v.box(wx, wx, wy, wy, z0, z1, col=col, material=mat)

    # 2. Padded contoured black seat (z=22..25)
    place_rot(-11.0, 11.0, -10.5, 9.5, 22, 24, mesh_blk, MAT_MATTE)
    place_rot(-9.5, 9.5, -9.0, 8.0, 25, 25, (40, 42, 48), MAT_MATTE)

    # 3. Black ergonomic armrests with thin chrome support strip (z=25..35)
    for ax in (-12.0, 12.0):
        place_rot(ax - 0.5, ax + 0.5, -2.0, 2.0, 24, 34, trim_blk, MAT_MATTE)
        place_rot(ax - 0.5, ax + 0.5, -1.5, 0.0, 25, 31, chrome, MAT_CHROME)
        place_rot(ax - 1.2, ax + 1.2, -7.0, 3.0, 35, 35, trim_blk, MAT_MATTE)

    # 4. Curved black mesh backrest + subtle silver back spine (z=26..54)
    place_rot(-1.0, 1.0, 9.0, 12.0, 24, 36, chrome, MAT_CHROME)
    for z in range(26, 55):
        by = 9.5 + (z - 26) * 0.08
        place_rot(-10.0, 10.0, by, by + 1.2, z, z, mesh_blk, MAT_MATTE)
        place_rot(-11.0, -10.2, by, by + 1.0, z, z, trim_blk, MAT_MATTE)
        place_rot(10.2, 11.0, by, by + 1.0, z, z, trim_blk, MAT_MATTE)

    # 5. Curved black mesh headrest (z=56..61)
    place_rot(-1.0, 1.0, 11.5, 12.5, 54, 57, trim_blk, MAT_MATTE)
    place_rot(-6.5, 6.5, 11.0, 12.8, 57, 61, mesh_blk, MAT_MATTE)
    return v


def load_parts_for_preview(out_dir: Path, rig: dict) -> list[dict]:
    parts_data = []
    for meta in rig["parts"]:
        s_img = np.array(Image.open(out_dir / meta["slices"]).convert("RGBA"))
        n_img = np.array(Image.open(out_dir / meta["normals"]).convert("RGBA"))
        e_img = np.array(Image.open(out_dir / meta["emissive"]).convert("RGBA")) if "emissive" in meta else None
        w, l, h = meta["w"], meta["l"], meta["h"]
        occ = np.zeros((h, l, w), dtype=bool)
        rgb = np.zeros((h, l, w, 3), dtype=np.uint8)
        norm = np.zeros((h, l, w, 3), dtype=np.float32)
        emi = np.zeros((h, l, w), dtype=bool)
        for z in range(h):
            sl = s_img[:, z * w : (z + 1) * w]
            nl = n_img[:, z * w : (z + 1) * w]
            occ[z] = sl[..., 3] > 127
            rgb[z] = sl[..., :3]
            norm[z] = nl[..., :3].astype(np.float32) / 127.5 - 1.0
            if e_img is not None:
                emi[z] = e_img[:, z * w : (z + 1) * w, 3] > 127
        zs, ys, xs = np.nonzero(occ)
        parts_data.append({
            "name": meta["name"],
            "w": w, "l": l, "h": h,
            "offset": meta["offset"],
            "mid": [meta["offset"][0] + w * 0.5, meta["offset"][1] + l * 0.5, meta["offset"][2] + h * 0.5],
            "xs": xs.astype(np.float32), "ys": ys.astype(np.float32), "zs": zs.astype(np.float32),
            "rgb": rgb[zs, ys, xs], "nx": norm[zs, ys, xs, 0], "ny": norm[zs, ys, xs, 1], "nz": norm[zs, ys, xs, 2],
            "emi": emi[zs, ys, xs],
        })
    return parts_data


def load_decals_for_preview(out_dir: Path, rig: dict) -> list[dict]:
    decals_data = []
    for d in rig.get("decals", []):
        im = np.array(Image.open(out_dir / d["image"]).convert("RGBA"))
        decals_data.append({**d, "rgba": im})
    return decals_data


def render_cesar_preview(
    parts_data: list[dict],
    decals_data: list[dict],
    center: tuple[float, float, float],
    yaw_deg: float,
    pitch_deg: float,
    night: bool,
    explode: float = 0.0,
    aw: int = 212,
    ah: int = 182,
) -> Image.Image:
    buf = np.full((ah, aw, 4), (10, 10, 12, 255), dtype=np.uint8)
    zbuf = np.full((ah, aw), -1e9, dtype=np.float32)
    idbuf = np.zeros((ah, aw), dtype=np.uint16)

    yaw = math.radians(yaw_deg)
    pitch = math.radians(pitch_deg)
    squash = max(0.22, min(0.96, math.sin(max(0.18, pitch))))
    lift = max(0.25, min(1.0, math.cos(max(0.05, pitch))))
    ct, st = math.cos(yaw), math.sin(yaw)
    lx, ly, lz = (-0.35, 0.55, 0.76)
    rcx, rcy, rcz = center
    cx = aw // 2
    cy = int(round(ah * 0.65 + 118 * 0.14 * lift))

    amb = 0.36 if night else 0.95
    tR, tG, tB = (0.84, 0.80, 1.18) if night else (1.02, 1.00, 0.96)
    part_map: dict[str, dict] = {}

    for pidx, p in enumerate(parts_data, start=1):
        part_map[p["name"]] = p
        ox, oy, oz = p["offset"]
        ex = (p["mid"][0] - rcx) * explode * 0.55
        ey = (p["mid"][1] - rcy) * explode * 0.55
        ez = p["mid"][2] * explode * 0.65

        vx = p["xs"] + ox + ex - rcx
        vy = p["ys"] + oy + ey - rcy
        vz = p["zs"] + oz + ez - rcz
        wx = ct * vx - st * vy
        wy = st * vx + ct * vy
        sxp = np.rint(cx + wx).astype(np.int32)
        syp = np.rint(cy + wy * squash - vz * lift).astype(np.int32)
        depth = wy * lift + vz * squash

        wnx = ct * p["nx"] - st * p["ny"]
        wny = st * p["nx"] + ct * p["ny"]
        wnz = p["nz"]
        ndl = np.clip(wnx * lx + wny * ly + wnz * lz, -1.0, 1.0)
        cel = np.where(ndl > 0.55, 1.12, np.where(ndl > 0.12, 0.98, np.where(ndl > -0.35, 0.84, 0.68))) * amb
        rgb = p["rgb"].astype(np.float32) * cel[:, None]
        rgb[..., 0] *= tR
        rgb[..., 1] *= tG
        rgb[..., 2] *= tB
        emi_mask = p["emi"]
        emi_boost = 1.24 if night else 1.12
        rgb[emi_mask] = np.clip(p["rgb"][emi_mask].astype(np.float32) * emi_boost + 14, 0, 255)
        cols = np.clip(rgb, 0, 255).astype(np.uint8)

        valid = (sxp >= 1) & (sxp < aw - 1) & (syp >= 1) & (syp < ah - 1)
        for i in np.nonzero(valid)[0]:
            x, y, d = int(sxp[i]), int(syp[i]), float(depth[i])
            if d > zbuf[y, x]:
                zbuf[y, x] = d
                buf[y, x, :3] = cols[i]
                idbuf[y, x] = pidx
            df = d - 1.15
            for nx_, ny_ in ((x - 1, y), (x + 1, y), (x, y - 1), (x, y + 1)):
                if df > zbuf[ny_, nx_]:
                    zbuf[ny_, nx_] = df
                    buf[ny_, nx_, :3] = cols[i]
                    idbuf[ny_, nx_] = pidx

    for di, d in enumerate(decals_data):
        parent = part_map.get(d["part"]) if d.get("part") else None
        ex = (parent["mid"][0] - rcx) * explode * 0.55 if parent else 0.0
        ey = (parent["mid"][1] - rcy) * explode * 0.55 if parent else 0.0
        ez = parent["mid"][2] * explode * 0.65 if parent else 0.0

        def proj_v(vec: list[float]) -> tuple[float, float, float]:
            wxx = ct * vec[0] - st * vec[1]
            wyy = st * vec[0] + ct * vec[1]
            return wxx, wyy * squash - vec[2] * lift, wyy * lift + vec[2] * squash

        ux, uy, uz = proj_v(d["uAxis"])
        vx_, vy_, vz_ = proj_v(d["vAxis"])
        det = ux * vy_ - uy * vx_
        if det <= 1e-4:
            continue
        inv_det = 1.0 / det
        p_rel = [d["origin"][0] + ex - rcx, d["origin"][1] + ey - rcy, d["origin"][2] + ez - rcz]
        psx, psy, sz0 = proj_v(p_rel)
        sx0, sy0 = cx + psx, cy + psy
        cs_x = [sx0, sx0 + ux * d["w"], sx0 + vx_ * d["h"], sx0 + ux * d["w"] + vx_ * d["h"]]
        cs_y = [sy0, sy0 + uy * d["w"], sy0 + vy_ * d["h"], sy0 + uy * d["w"] + vy_ * d["h"]]
        min_x = max(1, int(math.floor(min(cs_x))))
        max_x = min(aw - 2, int(math.ceil(max(cs_x))))
        min_y = max(1, int(math.floor(min(cs_y))))
        max_y = min(ah - 2, int(math.ceil(max(cs_y))))
        rgba = d["rgba"]
        decal_id = len(parts_data) + di + 1

        for sy in range(min_y, max_y + 1):
            dy = sy - sy0
            for sx in range(min_x, max_x + 1):
                dx = sx - sx0
                u = (dx * vy_ - dy * vx_) * inv_det
                vv = (ux * dy - uy * dx) * inv_det
                if 0 <= u < d["w"] and 0 <= vv < d["h"]:
                    px_rgba = rgba[int(vv), int(u)]
                    if px_rgba[3] <= 127:
                        continue
                    depth = sz0 + u * uz + vv * vz_ + 0.9
                    if depth > zbuf[sy, sx]:
                        zbuf[sy, sx] = depth
                        col = px_rgba[:3].astype(np.float32)
                        if not d["emissive"]:
                            col = np.clip(col * np.array([amb * tR, amb * tG, amb * tB]), 0, 255)
                        buf[sy, sx, :3] = col.astype(np.uint8)
                        idbuf[sy, sx] = decal_id

    alpha = idbuf > 0
    pad = np.pad(alpha, 1)
    ring = ~alpha & (pad[:-2, 1:-1] | pad[2:, 1:-1] | pad[1:-1, :-2] | pad[1:-1, 2:])
    buf[ring, :3] = (14, 15, 22)
    return Image.fromarray(buf, "RGBA")


def main() -> None:
    W, L, H = 148, 114, 114
    out_dir = ROOT / "public" / "experiments" / "cesar-setup"
    work_dir = ROOT / "scripts" / "sprite-stacking" / "cesar-setup"
    out_dir.mkdir(parents=True, exist_ok=True)
    work_dir.mkdir(parents=True, exist_ok=True)

    parts_meta = [
        export_part(build_cesar_room(W, L, H), out_dir, "cesar_room"),
        export_part(build_cesar_walls_decor(W, L, H), out_dir, "cesar_walls_decor"),
        export_part(build_cesar_desk_peripherals(W, L, H), out_dir, "cesar_desk_peripherals"),
        export_part(build_cesar_monitors(W, L, H), out_dir, "cesar_monitors"),
        export_part(build_cesar_pc(W, L, H), out_dir, "cesar_pc"),
        export_part(build_cesar_ps5_corner(W, L, H), out_dir, "cesar_ps5_corner"),
        export_part(build_cesar_chair(W, L, H), out_dir, "cesar_chair", axis="z", pivot=(114.0, 93.0, 3.0)),
    ]

    ang = math.radians(22.0)
    decals_meta = [
        export_decal(
            make_left_monitor_decal(),
            out_dir,
            "left_monitor",
            origin=(18.4, 45.7, 79.0),
            u_axis=(math.cos(ang), -math.sin(ang), 0.0),
            v_axis=(0.0, 0.0, -1.0),
            emissive=True,
            part="cesar_monitors",
        ),
        export_decal(
            make_main_monitor_decal(),
            out_dir,
            "main_monitor",
            origin=(63.5, 29.4, 79.0),
            u_axis=(1.0, 0.0, 0.0),
            v_axis=(0.0, 0.0, -1.0),
            emissive=True,
            part="cesar_monitors",
        ),
        export_decal(
            make_pacman_plaque_decal(),
            out_dir,
            "pacman_plaque",
            origin=(21.0, 13.3, 96.0),
            u_axis=(1.0, 0.0, 0.0),
            v_axis=(0.0, 0.0, -1.0),
            emissive=False,
            part="cesar_walls_decor",
        ),
        export_decal(
            make_pc_calendar_decal(),
            out_dir,
            "pc_calendar",
            origin=(116.0, 32.4, 89.0),
            u_axis=(1.0, 0.0, 0.0),
            v_axis=(0.0, 0.0, -1.0),
            emissive=False,
            part="cesar_pc",
        ),
        export_decal(
            make_pc_mini_art_decal(),
            out_dir,
            "pc_mini_art",
            origin=(133.0, 42.4, 87.5),
            u_axis=(1.0, 0.0, 0.0),
            v_axis=(0.0, 0.0, -1.0),
            emissive=False,
            part="cesar_pc",
        ),
    ]

    rig_path = write_rig_manifest(out_dir, parts_meta, (W, L, H), decals=decals_meta)
    build_rig_viewer(rig_path, work_dir / "rig_viewer.html", title="Setup de Cesar - Diorama 3D")

    rig = json.loads(rig_path.read_text(encoding="utf-8"))
    center = tuple(rig["center"])
    parts_data = load_parts_for_preview(out_dir, rig)
    decals_data = load_decals_for_preview(out_dir, rig)

    views = [
        render_cesar_preview(parts_data, decals_data, center, -24, 20, False, 0.0),
        render_cesar_preview(parts_data, decals_data, center, -24, 20, True, 0.0),
        render_cesar_preview(parts_data, decals_data, center, -34, 24, False, 0.0),
        render_cesar_preview(parts_data, decals_data, center, -24, 22, True, 0.40),
    ]
    scale = 2
    cw, ch = views[0].width * scale, views[0].height * scale
    sheet = Image.new("RGBA", (cw * 2 + 24, ch * 2 + 24), (10, 10, 12, 255))
    for im, pos in zip(views, [(8, 8), (cw + 16, 8), (8, ch + 16), (cw + 16, ch + 16)]):
        sheet.paste(im.resize((cw, ch), Image.NEAREST), pos)
    sheet.save(work_dir / "check.png")

    print(f"Exported {len(parts_meta)} parts + {len(decals_meta)} decals -> {out_dir}")
    print(f"Preview check sheet -> {work_dir / 'check.png'}")


if __name__ == "__main__":
    main()
