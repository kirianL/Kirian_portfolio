#!/usr/bin/env python3
"""Build articulated multi-part Sony PVM + PS1 + Controller + Hotline Miami CRT decal rig."""
from __future__ import annotations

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

# Crisp 3x5 pixel font (1:1 art-pixel scale on 54x34 CRT decal) for razor-sharp text
FONT_3X5: dict[str, list[str]] = {
    "S": ["111", "100", "111", "001", "111"],
    "T": ["111", "010", "010", "010", "010"],
    "A": ["010", "101", "111", "101", "101"],
    "G": ["111", "100", "101", "101", "111"],
    "E": ["111", "100", "110", "100", "111"],
    "C": ["111", "100", "100", "100", "111"],
    "L": ["100", "100", "100", "100", "111"],
    "R": ["110", "101", "110", "101", "101"],
    "P": ["111", "101", "111", "100", "100"],
    "0": ["111", "101", "101", "101", "111"],
    "1": ["010", "110", "010", "010", "111"],
    "2": ["111", "001", "111", "100", "111"],
    "4": ["101", "101", "111", "001", "001"],
    "6": ["111", "100", "111", "101", "111"],
    ":": ["0", "1", "0", "1", "0"],
    " ": ["00", "00", "00", "00", "00"],
}


def draw_pixel_text(
    img: np.ndarray,
    text: str,
    x0: int,
    y0: int,
    col: tuple[int, int, int],
) -> None:
    cx = x0
    for ch in text:
        glyph = FONT_3X5.get(ch.upper(), FONT_3X5[" "])
        gw = len(glyph[0])
        for ry, row in enumerate(glyph):
            for rx, bit in enumerate(row):
                if bit != "1":
                    continue
                px = cx + rx
                py = y0 + ry
                if 0 <= px < img.shape[1] and 0 <= py < img.shape[0]:
                    img[py, px, :3] = col
        cx += gw + 1


def make_crt_screen_decal() -> Image.Image:
    """Create 54x34 crisp 1:1 art-pixel Hotline Miami 'STAGE CLEAR / 14200 PTS' CRT screen decal."""
    w, h = 54, 34
    img = np.zeros((h, w, 4), dtype=np.uint8)
    img[..., 3] = 255

    # 1. Left hallway: turquoise/cyan checkered club floor (u = 1..16)
    for y in range(1, h - 1):
        for x in range(1, 17):
            tx = (x - 1) // 3
            ty = (y - 1) // 3
            if (tx + ty) % 2 == 0:
                img[y, x, :3] = (24, 134, 146)
            else:
                img[y, x, :3] = (38, 178, 186)

    # Top-left hallway plant / character silhouette
    img[5:10, 4:9, :3] = (26, 98, 86)
    img[6:9, 5:8, :3] = (64, 212, 130)

    # 2. Right & lower main club room: vibrant Hotline Miami magenta/pink with diagonal stripes
    for y in range(1, h - 1):
        for x in range(17, w - 1):
            if ((x + y) // 3) % 3 == 0:
                img[y, x, :3] = (182, 32, 122)
            else:
                img[y, x, :3] = (122, 18, 84)

    # Top-right cyan VIP counter & synth accents
    img[3:6, 32:50, :3] = (18, 176, 212)
    img[4:5, 33:49, :3] = (92, 238, 255)
    img[7:9, 25:42, :3] = (224, 52, 148)

    # Divider wall
    img[1:h - 1, 16, :3] = (46, 224, 238)

    # Bottom props (magenta neon desk + white/red arcade token)
    img[26:31, 34:45, :3] = (242, 48, 136)
    img[27:30, 36:43, :3] = (48, 12, 42)
    img[25:30, 20:27, :3] = (232, 238, 248)
    img[26:29, 22:25, :3] = (238, 48, 88)

    # 3. Top-left timer HUD ("14:06")
    img[1:8, 1:19, :3] = (16, 48, 54)
    draw_pixel_text(img, "14:06", 2, 2, (224, 245, 76))

    # 4. Centered black modal box ("STAGE CLEAR" / "14200 PTS")
    bx0, bx1, by0, by1 = 4, 50, 10, 24
    img[by0:by1, bx0:bx1, :3] = (10, 12, 20)
    img[by0, bx0:bx1, :3] = (96, 238, 248)
    img[by1 - 1, bx0:bx1, :3] = (96, 238, 248)
    img[by0:by1, bx0, :3] = (96, 238, 248)
    img[by0:by1, bx1 - 1, :3] = (96, 238, 248)

    # "STAGE CLEAR" width: 10*4 + 2 (space) + 3 = 41 px -> x = 7
    draw_pixel_text(img, "STAGE CLEAR", 7, 12, (244, 248, 255))
    # "14200 PTS" width: 8*4 + 2 (space) + 3 = 33 px -> x = 11
    draw_pixel_text(img, "14200 PTS", 11, 18, (216, 240, 255))

    # 5. Outer CRT screen cyan bezel frame
    img[0, :, :3] = (42, 218, 232)
    img[h - 1, :, :3] = (42, 218, 232)
    img[:, 0, :3] = (42, 218, 232)
    img[:, w - 1, :3] = (42, 218, 232)

    return Image.fromarray(img)


def build_pvm_monitor(w: int, l: int, h: int) -> VoxelVolume:
    """Sony PVM CRT monitor (back-right, x=80..140, y=20..74, z=0..56)."""
    v = VoxelVolume(w, l, h)

    # Main cubic charcoal housing
    v.rrect_prism(
        80, 140, 20, 74, 0, 56, r=2.0, bevel_z=1.2,
        col=(58, 62, 70), material=MAT_SATIN,
    )
    # Slightly lighter top panel border & subtle patina
    v.rrect_prism(82, 138, 22, 72, 55, 56, r=1.5, col=(68, 72, 82), material=MAT_SATIN)

    # Recessed front CRT cavity (front face is +y at y=74)
    v.box(85, 135, 72, 74, 19, 51, fill=False)
    v.box(86, 134, 71, 71, 20, 50, col=(14, 16, 22), material=MAT_MATTE)
    # Subtle beveled inner frame lip
    v.box(85, 135, 72, 73, 19, 19, col=(36, 40, 48), material=MAT_SATIN)
    v.box(85, 135, 72, 73, 51, 51, col=(42, 46, 56), material=MAT_SATIN)
    v.box(85, 85, 72, 73, 19, 51, col=(38, 42, 50), material=MAT_SATIN)
    v.box(135, 135, 72, 73, 19, 51, col=(38, 42, 50), material=MAT_SATIN)

    # Horizontal seam separating CRT bezel from lower speaker/control panel
    v.box(81, 139, 73, 74, 15, 15, col=(30, 32, 38), material=MAT_MATTE)
    v.box(81, 139, 74, 74, 2, 14, col=(46, 50, 58), material=MAT_SATIN)

    # Small silver brand badge dots centered on lower front bezel
    v.box(107, 113, 74, 74, 12, 13, col=(175, 182, 192), material=MAT_CHROME)

    # Left & right vertical speaker grilles
    v.engrave(84, 101, 74, 74, 4, 11, col=(20, 22, 28), axis="x", step=2, width=1)
    v.engrave(117, 127, 74, 74, 4, 11, col=(20, 22, 28), axis="x", step=2, width=1)

    # Center 3 colored buttons/jacks (yellow, red, white)
    v.box(105, 106, 74, 74, 5, 6, col=(235, 198, 46), material=MAT_MATTE)
    v.box(109, 110, 74, 74, 5, 6, col=(220, 56, 68), material=MAT_MATTE)
    v.box(113, 114, 74, 74, 5, 6, col=(228, 232, 238), material=MAT_MATTE)

    # Bottom-right glowing green LED & square power button
    v.box(130, 131, 74, 74, 5, 6, col=(68, 255, 128), emissive=True, material=MAT_GLASS)
    v.box(133, 136, 74, 74, 4, 7, col=(30, 34, 40), material=MAT_MATTE)

    # Side cooling slots & rear BNC/ventilation panel for clean 360° orbit
    v.engrave(80, 80, 30, 56, 18, 44, col=(34, 38, 46), axis="z", step=4, width=1)
    v.engrave(140, 140, 30, 56, 18, 44, col=(34, 38, 46), axis="z", step=4, width=1)
    v.engrave(92, 128, 20, 20, 24, 46, col=(28, 30, 36), axis="z", step=3, width=1)
    v.box(94, 96, 20, 20, 12, 14, col=(235, 198, 46), material=MAT_CHROME)
    v.box(100, 102, 20, 20, 12, 14, col=(228, 232, 238), material=MAT_CHROME)
    v.box(106, 108, 20, 20, 12, 14, col=(220, 56, 68), material=MAT_CHROME)

    v.apply_patina((50, 54, 62), x0=80, x1=140, y0=20, y1=70, z0=0, z1=52, scale=0.18, threshold=0.84, seed=3)
    return v


def build_tv_remote(w: int, l: int, h: int) -> VoxelVolume:
    """Retro remote resting on top-right roof of PVM (x=116..134, y=32..62, z=57..60)."""
    v = VoxelVolume(w, l, h)
    v.rrect_prism(116, 134, 32, 62, 57, 59, r=1.5, col=(44, 48, 56), material=MAT_MATTE)
    v.rrect_prism(118, 132, 34, 60, 59, 60, r=1.0, col=(56, 60, 70), material=MAT_SATIN)

    # 4x4 grid of gray buttons
    for gx in range(119, 131, 3):
        for gy in range(37, 52, 4):
            v.box(gx, gx + 1, gy, gy + 1, 60, 60, col=(86, 92, 106), material=MAT_MATTE)

    # Bright green power button on front-right corner of remote
    v.box(128, 130, 55, 57, 60, 60, col=(68, 236, 128), emissive=True, material=MAT_GLASS)
    return v


def build_ps1_console(w: int, l: int, h: int) -> VoxelVolume:
    """Classic PlayStation 1 SCPH-1001 body (front-left, x=18..68, y=66..104, z=0..12)."""
    v = VoxelVolume(w, l, h)
    ps1_top = (206, 211, 220)
    ps1_mid = (182, 187, 198)
    ps1_base = (142, 148, 158)
    groove = (122, 128, 138)

    # Main beveled housing
    v.rrect_prism(18, 68, 66, 104, 0, 10, r=2.0, bevel_z=0.6, col=ps1_mid, material=MAT_MATTE)
    v.rrect_prism(19, 67, 67, 103, 0, 1, r=1.5, col=ps1_base, material=MAT_MATTE)
    v.rrect_prism(19, 67, 67, 103, 9, 11, r=1.5, col=ps1_top, material=MAT_MATTE)

    # Iconic longitudinal panel grooves separating left/center/right decks
    v.box(30, 30, 67, 103, 11, 11, col=groove, material=MAT_MATTE)
    v.box(56, 56, 67, 103, 11, 11, col=groove, material=MAT_MATTE)

    # Interior CD tray recess + central spindle (disc is exported as separate ps1_disc part)
    v.cyl_z(43.0, 85.0, r=11.5, z0=10, z1=11, fill=False)
    v.cyl_z(43.0, 85.0, r=11.0, z0=9, z1=9, col=(34, 36, 42), material=MAT_MATTE)
    v.cyl_z(43.0, 85.0, r=2.0, z0=10, z1=11, col=(44, 48, 56), material=MAT_MATTE)

    # Left POWER & RESET buttons + bright green Power LED
    v.cyl_z(24.0, 96.0, r=2.8, z0=11, z1=12, col=(192, 197, 206), material=MAT_MATTE)
    v.cyl_z(24.0, 87.0, r=1.8, z0=11, z1=12, col=(172, 177, 186), material=MAT_MATTE)
    v.box(27, 28, 97, 98, 11, 12, col=(68, 255, 132), emissive=True, material=MAT_GLASS)

    # Right OPEN button
    v.cyl_z(62.0, 96.0, r=2.8, z0=11, z1=12, col=(192, 197, 206), material=MAT_MATTE)

    # Front controller & Memory Card ports (y = 104)
    # Port 1 (left) + plugged controller connector jutting to y = 108
    v.box(22, 29, 104, 104, 5, 7, col=(76, 80, 90), material=MAT_MATTE)
    v.box(22, 29, 104, 104, 2, 4, col=(38, 42, 48), material=MAT_MATTE)
    v.box(23, 28, 104, 108, 2, 5, col=(74, 78, 88), material=MAT_SATIN)

    # Port 2 (right) empty slot + memory card slot
    v.box(57, 64, 104, 104, 5, 7, col=(76, 80, 90), material=MAT_MATTE)
    v.box(57, 64, 104, 104, 2, 4, col=(38, 42, 48), material=MAT_MATTE)

    # Side cooling vents
    v.engrave(18, 18, 71, 98, 3, 7, col=groove, axis="y", step=3, width=1)
    v.engrave(68, 68, 71, 98, 3, 7, col=groove, axis="y", step=3, width=1)
    return v


def build_ps1_disc(w: int, l: int, h: int) -> VoxelVolume:
    """Articulated PlayStation 1 CD spinning around Z inside the tray."""
    v = VoxelVolume(w, l, h)
    cx, cy = 43.0, 85.0
    v.cyl_z(cx, cy, r=10.0, z0=10, z1=10, r_in=2.4, col=(192, 206, 224), material=MAT_CHROME)

    # Asymmetric label stripe + iridescent cyan/magenta reflection sectors so spin reads clearly
    yy, xx = np.mgrid[74:97, 32:55]
    dx = xx - cx
    dy = yy - cy
    dist = np.hypot(dx, dy)
    ang = np.arctan2(dy, dx)
    ring = (dist >= 2.8) & (dist <= 9.6)

    label_mask = ring & (ang >= -0.42) & (ang <= 0.42)
    cyan_mask = ring & (ang >= 1.25) & (ang <= 1.85)
    pink_mask = ring & (ang >= -2.45) & (ang <= -1.90)

    for z in (10,):
        v.rgb[z, 74:97, 32:55][label_mask] = (34, 36, 44)
        v.mat[z, 74:97, 32:55][label_mask] = MAT_MATTE
        v.rgb[z, 74:97, 32:55][cyan_mask] = (90, 225, 240)
        v.mat[z, 74:97, 32:55][cyan_mask] = MAT_CHROME
        v.rgb[z, 74:97, 32:55][pink_mask] = (230, 85, 190)
        v.mat[z, 74:97, 32:55][pink_mask] = MAT_CHROME

    # Small red accent on the black PS1 label sector
    red_mask = ring & (dist >= 4.2) & (dist <= 7.8) & (ang >= -0.18) & (ang <= 0.18)
    v.rgb[10, 74:97, 32:55][red_mask] = (224, 52, 72)
    return v


def build_ps1_lid(w: int, l: int, h: int) -> VoxelVolume:
    """Articulated circular PS1 CD lid hinged at back edge (y=72, z=12)."""
    v = VoxelVolume(w, l, h)
    v.cyl_z(43.0, 85.0, r=12.6, z0=11, z1=12, col=(162, 168, 178), material=MAT_MATTE)
    v.cyl_z(43.0, 85.0, r=11.6, z0=11, z1=12, col=(214, 218, 226), material=MAT_MATTE)

    # Iconic 4-color PlayStation mark centered on top of lid (z = 12)
    v.box(42, 43, 83, 86, 12, 12, col=(224, 48, 58))     # Red P upright
    v.box(44, 45, 83, 84, 12, 12, col=(244, 198, 38))    # Yellow curve
    v.box(41, 42, 86, 87, 12, 12, col=(34, 188, 212))    # Teal/cyan S wing
    v.box(44, 46, 85, 86, 12, 12, col=(46, 114, 232))    # Blue S base
    return v


def build_ps1_cable(w: int, l: int, h: int) -> VoxelVolume:
    """Curved dark gray controller cable from Port 1 plug (25, 108, 3) to controller (58, 113, 3)."""
    v = VoxelVolume(w, l, h)
    p0 = np.array([25.5, 108.0, 3.0])
    p1 = np.array([23.0, 120.0, 1.5])
    p2 = np.array([42.0, 122.0, 1.5])
    p3 = np.array([58.0, 113.0, 3.0])

    pts = []
    steps = 28
    for i in range(steps + 1):
        t = i / steps
        mt = 1.0 - t
        pt = (mt**3) * p0 + 3 * (mt**2) * t * p1 + 3 * mt * (t**2) * p2 + (t**3) * p3
        pts.append(pt)

    for a, b in zip(pts[:-1], pts[1:]):
        v.tube(a, b, r=1.35, col=(56, 60, 70), material=MAT_MATTE)
    return v


def build_ps1_controller(w: int, l: int, h: int) -> VoxelVolume:
    """Ergonomic classic gray PS1 controller centered at (58, 119)."""
    v = VoxelVolume(w, l, h)
    pad_top = (196, 201, 210)
    pad_mid = (168, 173, 182)
    pad_dark = (58, 62, 72)

    # Left & right circular control pods
    v.cyl_z(46.0, 116.5, r=6.2, z0=1, z1=5, col=pad_mid, material=MAT_MATTE)
    v.cyl_z(46.0, 116.5, r=5.4, z0=5, z1=6, col=pad_top, material=MAT_MATTE)

    v.cyl_z(70.0, 116.5, r=6.2, z0=1, z1=5, col=pad_mid, material=MAT_MATTE)
    v.cyl_z(70.0, 116.5, r=5.4, z0=5, z1=6, col=pad_top, material=MAT_MATTE)

    # Center bridge & L/R shoulder triggers
    v.rrect_prism(47, 69, 113, 121, 1, 5, r=1.5, col=pad_mid, material=MAT_MATTE)
    v.rrect_prism(48, 68, 114, 120, 5, 6, r=1.0, col=pad_top, material=MAT_MATTE)
    v.box(43, 49, 110, 111, 2, 5, col=pad_dark, material=MAT_MATTE)
    v.box(67, 73, 110, 111, 2, 5, col=pad_dark, material=MAT_MATTE)

    # Angled left & right ergonomic handles
    v.tube((44.5, 119.5, 3.0), (40.5, 128.5, 2.0), r=3.2, col=pad_mid, material=MAT_MATTE)
    v.tube((71.5, 119.5, 3.0), (75.5, 128.5, 2.0), r=3.2, col=pad_mid, material=MAT_MATTE)
    v.tube((44.5, 119.5, 4.2), (41.0, 127.5, 3.0), r=2.2, col=pad_top, material=MAT_MATTE)
    v.tube((71.5, 119.5, 4.2), (75.0, 127.5, 3.0), r=2.2, col=pad_top, material=MAT_MATTE)

    # D-pad cross on left pod (z = 6)
    v.box(43, 49, 116, 117, 6, 6, col=pad_dark, material=MAT_MATTE)
    v.box(45, 47, 114, 119, 6, 6, col=pad_dark, material=MAT_MATTE)

    # SELECT / START pills in center
    v.box(54, 56, 117, 118, 6, 6, col=pad_dark, material=MAT_MATTE)
    v.box(60, 62, 117, 118, 6, 6, col=pad_dark, material=MAT_MATTE)

    # 4 iconic colored face buttons on right pod (z = 6)
    v.box(69, 71, 113, 115, 6, 6, col=(46, 214, 148), material=MAT_MATTE)   # Triangle green
    v.box(72, 74, 116, 118, 6, 6, col=(238, 64, 96), material=MAT_MATTE)    # Circle red
    v.box(69, 71, 119, 121, 6, 6, col=(64, 148, 242), material=MAT_MATTE)   # Cross blue
    v.box(66, 68, 116, 118, 6, 6, col=(236, 110, 198), material=MAT_MATTE)  # Square pink
    return v


def render_preview_frame(
    parts_data: list[dict],
    decals_data: list[dict],
    center: tuple[float, float, float],
    yaw_deg: float,
    pitch_deg: float = 30.0,
    explode: float = 0.0,
    lid_angle_deg: float = 0.0,
    aw: int = 190,
    ah: int = 136,
) -> Image.Image:
    """Software depth-buffered preview renderer matching rig_viewer.html + cyan CRT floor light."""
    bayer4 = np.array(
        [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5],
        dtype=np.uint8,
    )
    buf = np.full((ah, aw, 4), (7, 8, 13, 255), dtype=np.uint8)
    zbuf = np.full((ah, aw), -1e9, dtype=np.float32)
    idbuf = np.zeros((ah, aw), dtype=np.uint16)

    yaw = math.radians(yaw_deg)
    pitch = math.radians(pitch_deg)
    squash = max(0.22, min(0.96, math.sin(max(0.18, pitch))))
    lift = max(0.25, min(1.0, math.cos(max(0.05, pitch))))
    ct, st = math.cos(yaw), math.sin(yaw)

    laz = math.radians(225.0)
    lx, ly, lz = math.cos(laz) * 0.68, math.sin(laz) * 0.68, 0.72
    rcx, rcy, rcz = center
    cx = aw // 2
    cy = int(round(ah * 0.54 + 68 * 0.14 * lift))

    # 1. Cyan Bayer 4x4 floor light cone in front of CRT screen (y=75..128, x=64..152, z=0)
    inv_sq = 1.0 / max(0.25, squash)
    for py in range(1, ah - 1):
        wy = (py - cy) * inv_sq
        for px in range(1, aw - 1):
            wx = px - cx
            vx = ct * wx + st * wy + rcx
            vy = -st * wx + ct * wy + rcy
            dx = (vx - 106.0) / 42.0
            dy = (vy - 96.0) / 30.0
            dist = math.hypot(dx, dy)
            if vy >= 72.0 and dist < 1.0:
                strength = (1.0 - dist) ** 1.35
                if bayer4[(py & 3) * 4 + (px & 3)] < int(strength * 15):
                    glow = 0.32 * strength
                    buf[py, px, 0] = min(255, int(buf[py, px, 0] + 34 * glow))
                    buf[py, px, 1] = min(255, int(buf[py, px, 1] + 150 * glow))
                    buf[py, px, 2] = min(255, int(buf[py, px, 2] + 178 * glow))

    # 2. Voxel splat per part
    for pidx, p in enumerate(parts_data, start=1):
        xs, ys, zs = p["xs"], p["ys"], p["zs"]
        ox, oy, oz = p["offset"]
        mx = ox + p["w"] * 0.5
        my = oy + p["l"] * 0.5
        mz = oz + p["h"] * 0.5
        ex = (mx - rcx) * explode * 0.55
        ey = (my - rcy) * explode * 0.55
        ez = mz * explode * 0.65

        vx = xs + ox + ex - rcx
        vy = ys + oy + ey - rcy
        vz = zs + oz + ez - rcz
        if p["name"] == "ps1_lid" and abs(lid_angle_deg) > 0.1:
            px0, py0, pz0 = p["pivot"]
            lx0 = xs + ox - px0
            ly0 = ys + oy - py0
            lz0 = zs + oz - pz0
            rad_l = math.radians(lid_angle_deg)
            cl, sl = math.cos(rad_l), math.sin(rad_l)
            vx = lx0 + px0 + ex - rcx
            vy = (cl * ly0 - sl * lz0) + py0 + ey - rcy
            vz = (sl * ly0 + cl * lz0) + pz0 + ez - rcz

        wx = ct * vx - st * vy
        wy = st * vx + ct * vy
        sxp = np.rint(cx + wx).astype(np.int32)
        syp = np.rint(cy + wy * squash - vz * lift).astype(np.int32)
        depth = wy * lift + vz * squash

        wnx = ct * p["nx"] - st * p["ny"]
        wny = st * p["nx"] + ct * p["ny"]
        wnz = p["nz"]
        ndl = np.clip(wnx * lx + wny * ly + wnz * lz, -1.0, 1.0)
        cel = np.where(ndl > 0.55, 1.08, np.where(ndl > 0.12, 0.94, np.where(ndl > -0.35, 0.78, 0.62)))
        cel = np.where(p["emi"], 1.25, cel)

        cols = np.clip(p["rgb"].astype(np.float32) * cel[:, None], 0, 255).astype(np.uint8)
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

    # 3. Inverse-mapped decal projection into shared zbuf
    for didx, dec in enumerate(decals_data, start=len(parts_data) + 1):
        img = dec["arr"]
        dh, dw = img.shape[:2]

        def proj(pt: np.ndarray) -> tuple[float, float, float]:
            wx = ct * pt[0] - st * pt[1]
            wy = st * pt[0] + ct * pt[1]
            return wx, wy * squash - pt[2] * lift, wy * lift + pt[2] * squash

        u_w = np.array(dec["uAxis"], dtype=np.float32)
        v_w = np.array(dec["vAxis"], dtype=np.float32)
        ux, uy, uz = proj(u_w)
        vx, vy, vz = proj(v_w)
        det = ux * vy - uy * vx
        if det <= 1e-4:
            continue
        inv_det = 1.0 / det
        p_ref = dec["part"]
        ex = (p_ref["offset"][0] + p_ref["w"] * 0.5 - rcx) * explode * 0.55
        ey = (p_ref["offset"][1] + p_ref["l"] * 0.5 - rcy) * explode * 0.55
        ez = (p_ref["offset"][2] + p_ref["h"] * 0.5) * explode * 0.65
        base_pt = np.array(dec["origin"], dtype=np.float32) + np.array([ex - rcx, ey - rcy, ez - rcz])
        psx, psy, sz0 = proj(base_pt)
        sx0, sy0 = cx + psx, cy + psy

        c1x, c1y = sx0 + ux * dw, sy0 + uy * dw
        c2x, c2y = sx0 + vx * dh, sy0 + vy * dh
        c3x, c3y = c1x + vx * dh, c1y + vy * dh
        min_x = max(1, int(math.floor(min(sx0, c1x, c2x, c3x))))
        max_x = min(aw - 2, int(math.ceil(max(sx0, c1x, c2x, c3x))))
        min_y = max(1, int(math.floor(min(sy0, c1y, c2y, c3y))))
        max_y = min(ah - 2, int(math.ceil(max(sy0, c1y, c2y, c3y))))

        for sy in range(min_y, max_y + 1):
            dy = sy - sy0
            for sx in range(min_x, max_x + 1):
                dx = sx - sx0
                u = (dx * vy - dy * vx) * inv_det
                v = (ux * dy - uy * dx) * inv_det
                if u < 0 or u >= dw or v < 0 or v >= dh:
                    continue
                px_col = img[int(v), int(u)]
                if px_col[3] < 128:
                    continue
                d = sz0 + u * uz + v * vz + 0.6
                if d > zbuf[sy, sx]:
                    zbuf[sy, sx] = d
                    buf[sy, sx, :3] = px_col[:3]
                    idbuf[sy, sx] = didx

    # 4. Crisp 1px outer ink outline
    alpha = idbuf > 0
    pad = np.pad(alpha, 1)
    ring = ~alpha & (pad[:-2, 1:-1] | pad[2:, 1:-1] | pad[1:-1, :-2] | pad[1:-1, 2:])
    buf[ring, :3] = (16, 16, 24)
    return Image.fromarray(buf)


def build_check_sheet(
    parts_meta: list[dict],
    decals_meta: list[dict],
    out_dir: Path,
    check_path: Path,
    center: tuple[float, float, float],
) -> None:
    """Render 4-angle verification contact sheet comparing Hero view, Front-left, Back, and Exploded."""
    parts_data = []
    for meta in parts_meta:
        s_img = np.array(Image.open(out_dir / meta["slices"]).convert("RGBA"))
        n_img = np.array(Image.open(out_dir / meta["normals"]).convert("RGBA"))
        e_img = (
            np.array(Image.open(out_dir / meta["emissive"]).convert("RGBA"))
            if "emissive" in meta
            else None
        )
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
        parts_data.append(
            {
                "name": meta["name"],
                "w": w,
                "l": l,
                "h": h,
                "offset": meta["offset"],
                "pivot": meta["pivot"],
                "xs": xs.astype(np.float32),
                "ys": ys.astype(np.float32),
                "zs": zs.astype(np.float32),
                "rgb": rgb[zs, ys, xs],
                "nx": norm[zs, ys, xs, 0],
                "ny": norm[zs, ys, xs, 1],
                "nz": norm[zs, ys, xs, 2],
                "emi": emi[zs, ys, xs],
            }
        )

    part_by_name = {p["name"]: p for p in parts_data}
    decals_data = []
    for dm in decals_meta:
        decals_data.append(
            {
                **dm,
                "arr": np.array(Image.open(out_dir / dm["image"]).convert("RGBA")),
                "part": part_by_name[dm["part"]],
            }
        )

    views = [
        render_preview_frame(parts_data, decals_data, center, 22, 30, 0.0, 0.0),
        render_preview_frame(parts_data, decals_data, center, 22, 32, 0.0, -72.0),
        render_preview_frame(parts_data, decals_data, center, 155, 30, 0.0, 0.0),
        render_preview_frame(parts_data, decals_data, center, 22, 30, 0.45, 0.0),
    ]
    scale = 3
    cw, ch = views[0].width * scale, views[0].height * scale
    sheet = Image.new("RGBA", (cw * 2 + 24, ch * 2 + 24), (10, 12, 18, 255))
    positions = [(8, 8), (cw + 16, 8), (8, ch + 16), (cw + 16, ch + 16)]
    for im, pos in zip(views, positions):
        sheet.paste(im.resize((cw, ch), Image.NEAREST), pos)
    check_path.parent.mkdir(parents=True, exist_ok=True)
    sheet.save(check_path)


def main() -> None:
    W, L, H = 156, 132, 68
    out_dir = ROOT / "public" / "experiments" / "ps1-hotline"
    work_dir = ROOT / "scripts" / "sprite-stacking" / "ps1-hotline"
    out_dir.mkdir(parents=True, exist_ok=True)
    work_dir.mkdir(parents=True, exist_ok=True)

    parts_meta = [
        export_part(build_pvm_monitor(W, L, H), out_dir, "pvm_monitor"),
        export_part(build_tv_remote(W, L, H), out_dir, "tv_remote"),
        export_part(build_ps1_console(W, L, H), out_dir, "ps1_console"),
        export_part(
            build_ps1_disc(W, L, H),
            out_dir,
            "ps1_disc",
            pivot=(43.0, 85.0, 10.0),
            axis="z",
        ),
        export_part(
            build_ps1_lid(W, L, H),
            out_dir,
            "ps1_lid",
            pivot=(43.0, 72.0, 12.0),
            axis="x",
        ),
        export_part(build_ps1_cable(W, L, H), out_dir, "ps1_cable"),
        export_part(build_ps1_controller(W, L, H), out_dir, "ps1_controller"),
    ]

    crt_img = make_crt_screen_decal()
    decals_meta = [
        export_decal(
            crt_img,
            out_dir,
            "crt_screen",
            origin=(86.0, 72.4, 50.5),
            u_axis=(0.90, 0.0, 0.0),
            v_axis=(0.0, 0.0, -0.90),
            emissive=True,
            part="pvm_monitor",
        )
    ]

    rig_path = write_rig_manifest(out_dir, parts_meta, (W, L, H), decals=decals_meta)
    build_rig_viewer(rig_path, work_dir / "rig_viewer.html", title="PS1 + PVM Hotline Miami")
    center = ((W - 1) * 0.5, (L - 1) * 0.5, 0.0)
    build_check_sheet(parts_meta, decals_meta, out_dir, work_dir / "check.png", center)
    print(f"Exported {len(parts_meta)} parts + {len(decals_meta)} decal -> {out_dir}")


if __name__ == "__main__":
    main()
