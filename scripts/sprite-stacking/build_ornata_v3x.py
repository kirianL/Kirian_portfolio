#!/usr/bin/env python3
"""Build high-resolution articulated Razer Ornata V3 X with crisp per-keycap backlit decals."""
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
    MAT_GLASS,
    MAT_MATTE,
    MAT_SATIN,
    VoxelVolume,
    build_rig_viewer,
    export_decal,
    export_part,
    write_rig_manifest,
)

KEYCAP_TOP = (38, 41, 48)
KEYCAP_SIDE = (26, 28, 34)
CHROMA_BASE = (68, 214, 44)

# Complete crisp 3x5 bitmap font for readable key legends
FONT_3X5: dict[str, list[str]] = {
    "A": ["010", "101", "111", "101", "101"],
    "B": ["110", "101", "110", "101", "110"],
    "C": ["111", "100", "100", "100", "111"],
    "D": ["110", "101", "101", "101", "110"],
    "E": ["111", "100", "110", "100", "111"],
    "F": ["111", "100", "110", "100", "100"],
    "G": ["111", "100", "101", "101", "111"],
    "H": ["101", "101", "111", "101", "101"],
    "I": ["111", "010", "010", "010", "111"],
    "J": ["001", "001", "001", "101", "111"],
    "K": ["101", "101", "110", "101", "101"],
    "L": ["100", "100", "100", "100", "111"],
    "M": ["101", "111", "111", "101", "101"],
    "N": ["101", "111", "111", "111", "101"],
    "O": ["111", "101", "101", "101", "111"],
    "P": ["111", "101", "111", "100", "100"],
    "Q": ["111", "101", "101", "111", "001"],
    "R": ["110", "101", "110", "101", "101"],
    "S": ["111", "100", "111", "001", "111"],
    "T": ["111", "010", "010", "010", "010"],
    "U": ["101", "101", "101", "101", "111"],
    "V": ["101", "101", "101", "101", "010"],
    "W": ["101", "101", "111", "111", "101"],
    "X": ["101", "101", "010", "101", "101"],
    "Y": ["101", "101", "010", "010", "010"],
    "Z": ["111", "001", "010", "100", "111"],
    "0": ["111", "101", "101", "101", "111"],
    "1": ["010", "110", "010", "010", "111"],
    "2": ["111", "001", "111", "100", "111"],
    "3": ["111", "001", "111", "001", "111"],
    "4": ["101", "101", "111", "001", "001"],
    "5": ["111", "100", "111", "001", "111"],
    "6": ["111", "100", "111", "101", "111"],
    "7": ["111", "001", "001", "010", "010"],
    "8": ["111", "101", "111", "101", "111"],
    "9": ["111", "101", "111", "001", "111"],
    "-": ["000", "000", "111", "000", "000"],
    "=": ["000", "111", "000", "111", "000"],
    "+": ["000", "010", "111", "010", "000"],
    "/": ["001", "001", "010", "100", "100"],
    "*": ["101", "010", "111", "010", "101"],
    "[": ["110", "100", "100", "100", "110"],
    "]": ["011", "001", "001", "001", "011"],
    "\\": ["100", "100", "010", "001", "001"],
    ";": ["000", "010", "000", "010", "100"],
    "'": ["010", "010", "000", "000", "000"],
    ",": ["000", "000", "000", "010", "100"],
    ".": ["000", "000", "000", "000", "010"],
    "`": ["100", "010", "000", "000", "000"],
    "^": ["010", "111", "010", "010", "000"],
    "v": ["000", "010", "010", "111", "010"],
    "<": ["001", "010", "100", "010", "001"],
    ">": ["100", "010", "001", "010", "100"],
}


def draw_centered_legend(img: np.ndarray, label: str, rx0: int, rx1: int, ry0: int, ry1: int, col=(235, 255, 235)) -> None:
    """Draw centered 3x5 legend(s) onto a transparent RGBA decal canvas."""
    if label == "---":
        # Subtle backlit line on Spacebar
        cx = (rx0 + rx1) // 2
        cy = (ry0 + ry1) // 2
        img[cy, max(rx0 + 4, cx - 8) : min(rx1 - 3, cx + 9), :3] = col
        img[cy, max(rx0 + 4, cx - 8) : min(rx1 - 3, cx + 9), 3] = 255
        return

    chars = list(label)
    total_w = len(chars) * 3 + max(0, len(chars) - 1)
    # Use tight 2px spacing if 3 chars must fit inside 8px keycap
    step = 4 if total_w <= (rx1 - rx0 + 1) else 3
    total_w = (len(chars) - 1) * step + 3
    sx = rx0 + max(0, ((rx1 - rx0 + 1) - total_w) // 2)
    sy = ry0 + max(0, ((ry1 - ry0 + 1) - 5) // 2)

    for idx, ch in enumerate(chars):
        glyph = FONT_3X5.get(ch, None)
        if not glyph:
            continue
        gx0 = sx + idx * step
        for ry, row in enumerate(glyph):
            py = sy + ry
            if not (0 <= py < img.shape[0]):
                continue
            for rx, bit in enumerate(row):
                px = gx0 + rx
                if bit == "1" and 0 <= px < img.shape[1]:
                    img[py, px, :3] = col
                    img[py, px, 3] = 255


def build_key_group(
    w: int, l: int, h: int, specs: list[tuple[int, int, int, int, str]]
) -> tuple[VoxelVolume, Image.Image, tuple[int, int]]:
    """Build keycap voxels + tight 1:1 RGBA legend decal image + decal (origin_x, origin_y)."""
    v = VoxelVolume(w, l, h)
    for x0, x1, y0, y1, _ in specs:
        v.box(x0, x1, y0, y1, 8, 8, col=KEYCAP_SIDE, material=MAT_MATTE)
        v.box(x0, x1, y0, y1, 9, 10, col=KEYCAP_TOP, material=MAT_MATTE)

    min_x = min(s[0] for s in specs)
    max_x = max(s[1] for s in specs)
    min_y = min(s[2] for s in specs)
    max_y = max(s[3] for s in specs)
    dw = max_x - min_x + 1
    dh = max_y - min_y + 1
    decal_arr = np.zeros((dh, dw, 4), dtype=np.uint8)

    for x0, x1, y0, y1, label in specs:
        if label:
            draw_centered_legend(
                decal_arr, label, x0 - min_x, x1 - min_x, y0 - min_y, y1 - min_y, CHROMA_BASE
            )
    return v, Image.fromarray(decal_arr), (min_x, min_y)


def build_kb_chassis(w: int, l: int, h: int) -> VoxelVolume:
    """High-res low-profile matte black Ornata V3 X deck, tight under-key Chroma wells, 3 LEDs & cable."""
    v = VoxelVolume(w, l, h)
    matte_blk = (21, 23, 27)
    bezel_blk = (28, 31, 37)

    # Low-profile chassis (x=6..241, y=12..78)
    v.rrect_prism(6, 241, 12, 78, 0, 5, r=2.0, bevel_z=0.5, col=matte_blk, material=MAT_MATTE)
    v.rrect_prism(6, 241, 12, 78, 5, 7, r=1.5, col=bezel_blk, material=MAT_MATTE)
    # Subtle rear ergonomic tilt bar
    v.box(10, 237, 13, 24, 7, 8, col=bezel_blk, material=MAT_MATTE)

    # Tight under-key 1-zone Chroma RGB wells ONLY where keycaps exist (zero empty green puddles!)
    v.box(10, 157, 16, 23, 7, 7, col=CHROMA_BASE, emissive=True, material=MAT_GLASS)
    v.box(164, 191, 16, 23, 7, 7, col=CHROMA_BASE, emissive=True, material=MAT_GLASS)
    v.box(10, 157, 26, 73, 7, 7, col=CHROMA_BASE, emissive=True, material=MAT_GLASS)
    v.box(164, 191, 26, 43, 7, 7, col=CHROMA_BASE, emissive=True, material=MAT_GLASS)
    v.box(174, 181, 56, 63, 7, 7, col=CHROMA_BASE, emissive=True, material=MAT_GLASS)
    v.box(164, 191, 66, 73, 7, 7, col=CHROMA_BASE, emissive=True, material=MAT_GLASS)
    v.box(198, 235, 26, 73, 7, 7, col=CHROMA_BASE, emissive=True, material=MAT_GLASS)

    # 3 classic status LEDs above numpad (no dedicated media keys on Ornata V3 X)
    v.box(204, 206, 18, 19, 8, 8, col=CHROMA_BASE, emissive=True, material=MAT_GLASS)
    v.box(212, 214, 18, 19, 8, 8, col=CHROMA_BASE, emissive=True, material=MAT_GLASS)
    v.box(220, 222, 18, 19, 8, 8, col=(56, 62, 72), material=MAT_MATTE)

    # Braided USB cable emerging from rear center routing groove
    v.box(121, 127, 10, 12, 2, 5, col=(36, 39, 46), material=MAT_MATTE)
    v.tube((124.0, 10.0, 3.0), (132.0, 3.0, 1.5), r=1.5, col=(44, 48, 56), material=MAT_MATTE)
    v.tube((132.0, 3.0, 1.5), (154.0, 2.0, 1.5), r=1.5, col=(44, 48, 56), material=MAT_MATTE)
    return v


def build_kb_wrist_rest(w: int, l: int, h: int) -> VoxelVolume:
    """Detachable low-profile hard-plastic ergonomic wrist rest."""
    v = VoxelVolume(w, l, h)
    rest_col = (24, 26, 31)
    rest_top = (30, 33, 39)
    for y in range(79, 106):
        t = (y - 79) / 26.0
        top_z = int(round(6.5 - t * 4.2))
        v.box(7, 240, y, y, 0, max(1, top_z - 1), col=rest_col, material=MAT_MATTE)
        v.box(8, 239, y, y, top_z, top_z, col=rest_top, material=MAT_MATTE)
    return v


def make_razer_logo_decal() -> Image.Image:
    """Subtle non-backlit dark satin Razer emblem on wrist rest."""
    img = np.zeros((10, 12, 4), dtype=np.uint8)
    satin = (48, 53, 64, 255)
    for x, y in ((3, 2), (4, 2), (7, 2), (8, 2), (2, 4), (5, 4), (6, 4), (9, 4), (3, 6), (5, 6), (6, 6), (8, 6), (4, 7), (7, 7)):
        img[y, x] = satin
    return Image.fromarray(img)


def get_key_layout_specs() -> dict[str, list[tuple[int, int, int, int, str]]]:
    """Return exact 1u=10 (8x8 keycap) full-size ANSI Ornata V3 X key specs per sub-part."""
    specs: dict[str, list[tuple[int, int, int, int, str]]] = {
        "key_w": [(36, 43, 36, 43, "W")],
        "key_a": [(29, 36, 46, 53, "A")],
        "key_s": [(39, 46, 46, 53, "S")],
        "key_d": [(49, 56, 46, 53, "D")],
        "key_enter": [(139, 157, 46, 53, "ENT")],
        "key_space": [(49, 109, 66, 73, "---")],
        "keys_fn": [
            (10, 17, 16, 23, "ES"),
            (26, 33, 16, 23, "F1"), (36, 43, 16, 23, "F2"), (46, 53, 16, 23, "F3"), (56, 63, 16, 23, "F4"),
            (70, 77, 16, 23, "F5"), (80, 87, 16, 23, "F6"), (90, 97, 16, 23, "F7"), (100, 107, 16, 23, "F8"),
            (114, 121, 16, 23, "F9"), (124, 131, 16, 23, "10"), (134, 141, 16, 23, "11"), (144, 151, 16, 23, "12"),
            (164, 171, 16, 23, "PR"), (174, 181, 16, 23, "SC"), (184, 191, 16, 23, "PA"),
        ],
        "keys_nums": [
            (10, 17, 26, 33, "`"), (20, 27, 26, 33, "1"), (30, 37, 26, 33, "2"), (40, 47, 26, 33, "3"),
            (50, 57, 26, 33, "4"), (60, 67, 26, 33, "5"), (70, 77, 26, 33, "6"), (80, 87, 26, 33, "7"),
            (90, 97, 26, 33, "8"), (100, 107, 26, 33, "9"), (110, 117, 26, 33, "0"),
            (120, 127, 26, 33, "-"), (130, 137, 26, 33, "="), (140, 157, 26, 33, "BKS"),
        ],
        "keys_alpha_l": [
            (10, 23, 36, 43, "TAB"), (26, 33, 36, 43, "Q"), (46, 53, 36, 43, "E"), (56, 63, 36, 43, "R"), (66, 73, 36, 43, "T"),
            (10, 26, 46, 53, "CAP"), (59, 66, 46, 53, "F"), (69, 76, 46, 53, "G"),
            (10, 31, 56, 63, "SHF"), (34, 41, 56, 63, "Z"), (44, 51, 56, 63, "X"), (54, 61, 56, 63, "C"), (64, 71, 56, 63, "V"),
            (10, 21, 66, 73, "CTL"), (24, 33, 66, 73, "WN"), (36, 46, 66, 73, "ALT"),
        ],
        "keys_alpha_r": [
            (76, 83, 36, 43, "Y"), (86, 93, 36, 43, "U"), (96, 103, 36, 43, "I"), (106, 113, 36, 43, "O"), (116, 123, 36, 43, "P"),
            (126, 133, 36, 43, "["), (136, 143, 36, 43, "]"), (146, 157, 36, 43, "\\"),
            (79, 86, 46, 53, "H"), (89, 96, 46, 53, "J"), (99, 106, 46, 53, "K"), (109, 116, 46, 53, "L"),
            (119, 126, 46, 53, ";"), (129, 136, 46, 53, "'"),
            (74, 81, 56, 63, "B"), (84, 91, 56, 63, "N"), (94, 101, 56, 63, "M"),
            (104, 111, 56, 63, ","), (114, 121, 56, 63, "."), (124, 131, 56, 63, "/"), (134, 157, 56, 63, "SHF"),
            (112, 121, 66, 73, "ALT"), (124, 133, 66, 73, "FN"), (136, 145, 66, 73, "MN"), (148, 157, 66, 73, "CTL"),
        ],
        "keys_arrows": [
            (164, 171, 26, 33, "IN"), (174, 181, 26, 33, "HM"), (184, 191, 26, 33, "PU"),
            (164, 171, 36, 43, "DL"), (174, 181, 36, 43, "EN"), (184, 191, 36, 43, "PD"),
            (174, 181, 56, 63, "^"),
            (164, 171, 66, 73, "<"), (174, 181, 66, 73, "v"), (184, 191, 66, 73, ">"),
        ],
        "keys_numpad": [
            (198, 205, 26, 33, "NM"), (208, 215, 26, 33, "/"), (218, 225, 26, 33, "*"), (228, 235, 26, 33, "-"),
            (198, 205, 36, 43, "7"), (208, 215, 36, 43, "8"), (218, 225, 36, 43, "9"), (228, 235, 36, 53, "+"),
            (198, 205, 46, 53, "4"), (208, 215, 46, 53, "5"), (218, 225, 46, 53, "6"),
            (198, 205, 56, 63, "1"), (208, 215, 56, 63, "2"), (218, 225, 56, 63, "3"), (228, 235, 56, 73, "EN"),
            (198, 215, 66, 73, "0"), (218, 225, 66, 73, "."),
        ],
    }
    return specs


def render_kb_preview(
    parts_data: list[dict],
    decals_data: list[dict],
    center: tuple[float, float, float],
    yaw_deg: float,
    pitch_deg: float,
    wrist_sep: float = 0.0,
    explode: float = 0.0,
    aw: int = 290,
    ah: int = 166,
) -> Image.Image:
    bayer4 = np.array([0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5], dtype=np.uint8)
    buf = np.full((ah, aw, 4), (8, 10, 13, 255), dtype=np.uint8)
    zbuf = np.full((ah, aw), -1e9, dtype=np.float32)
    idbuf = np.zeros((ah, aw), dtype=np.uint16)

    yaw = math.radians(yaw_deg)
    pitch = math.radians(pitch_deg)
    squash = max(0.22, min(0.96, math.sin(max(0.18, pitch))))
    lift = max(0.25, min(1.0, math.cos(max(0.05, pitch))))
    ct, st = math.cos(yaw), math.sin(yaw)
    lx, ly, lz = -0.45, 0.55, 0.72
    rcx, rcy, rcz = center
    cx = aw // 2
    cy = int(round(ah * 0.54 + 26 * 0.12 * lift))

    inv_sq = 1.0 / max(0.25, squash)
    for py in range(1, ah - 1):
        wy = (py - cy) * inv_sq
        for px in range(1, aw - 1):
            wx = px - cx
            vx = ct * wx + st * wy + rcx
            vy = -st * wx + ct * wy + rcy
            dist = math.hypot((vx - 124.0) / 118.0, (vy - 52.0) / 42.0)
            if dist < 1.0:
                s = (1.0 - dist) ** 1.5
                if bayer4[(py & 3) * 4 + (px & 3)] < int(s * 14):
                    buf[py, px, 1] = min(255, int(buf[py, px, 1] + 84 * s))
                    buf[py, px, 0] = min(255, int(buf[py, px, 0] + 18 * s))

    for pidx, p in enumerate(parts_data, start=1):
        ox, oy, oz = p["offset"]
        wy_off = wrist_sep if p["name"] == "kb_wrist_rest" else 0.0
        ex = (ox + p["w"] * 0.5 - rcx) * explode * 0.55
        ey = (oy + p["l"] * 0.5 - rcy) * explode * 0.55 + wy_off
        ez = (oz + p["h"] * 0.5) * explode * 0.85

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
        cel = np.where(ndl > 0.55, 1.15, np.where(ndl > 0.12, 0.98, np.where(ndl > -0.35, 0.84, 0.72)))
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

    # Inverse-mapped key legend decals
    for didx, dec in enumerate(decals_data, start=len(parts_data) + 1):
        img = dec["arr"]
        dh, dw = img.shape[:2]

        def proj(pt: np.ndarray) -> tuple[float, float, float]:
            wx = ct * pt[0] - st * pt[1]
            wy = st * pt[0] + ct * pt[1]
            return wx, wy * squash - pt[2] * lift, wy * lift + pt[2] * squash

        ux, uy, uz = proj(np.array(dec["uAxis"], dtype=np.float32))
        vx, vy, vz = proj(np.array(dec["vAxis"], dtype=np.float32))
        det = ux * vy - uy * vx
        if det <= 1e-4:
            continue
        inv_det = 1.0 / det
        p_ref = dec["part"]
        wy_off = wrist_sep if p_ref["name"] == "kb_wrist_rest" else 0.0
        ex = (p_ref["offset"][0] + p_ref["w"] * 0.5 - rcx) * explode * 0.55
        ey = (p_ref["offset"][1] + p_ref["l"] * 0.5 - rcy) * explode * 0.55 + wy_off
        ez = (p_ref["offset"][2] + p_ref["h"] * 0.5) * explode * 0.85
        base_pt = np.array(dec["origin"], dtype=np.float32) + np.array([ex - rcx, ey - rcy, ez - rcz])
        psx, psy, sz0 = proj(base_pt)
        sx0, sy0 = cx + psx, cy + psy

        c1x, c1y = sx0 + ux * dw, sy0 + uy * dw
        c2x, c2y = sx0 + vx * dh, sy0 + vy * dh
        c3x, c3y = c1x + vx * dh, c1y + vy * dh
        for sy in range(max(1, int(math.floor(min(sy0, c1y, c2y, c3y)))), min(ah - 1, int(math.ceil(max(sy0, c1y, c2y, c3y))) + 1)):
            dy = sy - sy0
            for sx in range(max(1, int(math.floor(min(sx0, c1x, c2x, c3x)))), min(aw - 1, int(math.ceil(max(sx0, c1x, c2x, c3x))) + 1)):
                dx = sx - sx0
                u = (dx * vy - dy * vx) * inv_det
                v = (ux * dy - uy * dx) * inv_det
                if 0 <= u < dw and 0 <= v < dh:
                    px_col = img[int(v), int(u)]
                    if px_col[3] > 127:
                        d = sz0 + u * uz + v * vz + 0.9
                        if d > zbuf[sy, sx]:
                            zbuf[sy, sx] = d
                            buf[sy, sx, :3] = px_col[:3]
                            idbuf[sy, sx] = didx

    alpha = idbuf > 0
    pad = np.pad(alpha, 1)
    ring = ~alpha & (pad[:-2, 1:-1] | pad[2:, 1:-1] | pad[1:-1, :-2] | pad[1:-1, 2:])
    buf[ring, :3] = (14, 18, 22)
    return Image.fromarray(buf)


def build_check_sheet(parts_meta: list[dict], decals_meta: list[dict], out_dir: Path, check_path: Path, center: tuple[float, float, float]) -> None:
    parts_data = []
    for meta in parts_meta:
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
            "w": w, "l": l, "h": h, "offset": meta["offset"],
            "xs": xs.astype(np.float32), "ys": ys.astype(np.float32), "zs": zs.astype(np.float32),
            "rgb": rgb[zs, ys, xs], "nx": norm[zs, ys, xs, 0], "ny": norm[zs, ys, xs, 1], "nz": norm[zs, ys, xs, 2],
            "emi": emi[zs, ys, xs],
        })

    part_by_name = {p["name"]: p for p in parts_data}
    decals_data = [{**dm, "arr": np.array(Image.open(out_dir / dm["image"]).convert("RGBA")), "part": part_by_name[dm["part"]]} for dm in decals_meta]

    views = [
        render_kb_preview(parts_data, decals_data, center, 10, 48, 0.0, 0.0),
        render_kb_preview(parts_data, decals_data, center, 10, 48, 12.0, 0.0),
        render_kb_preview(parts_data, decals_data, center, 0, 72, 0.0, 0.0),
        render_kb_preview(parts_data, decals_data, center, -20, 40, 0.0, 0.55),
    ]
    scale = 2
    cw, ch = views[0].width * scale, views[0].height * scale
    sheet = Image.new("RGBA", (cw * 2 + 24, ch * 2 + 24), (10, 12, 18, 255))
    for im, pos in zip(views, [(8, 8), (cw + 16, 8), (8, ch + 16), (cw + 16, ch + 16)]):
        sheet.paste(im.resize((cw, ch), Image.NEAREST), pos)
    check_path.parent.mkdir(parents=True, exist_ok=True)
    sheet.save(check_path)


def main() -> None:
    W, L, H = 248, 116, 26
    out_dir = ROOT / "public" / "experiments" / "ornata-v3x"
    work_dir = ROOT / "scripts" / "sprite-stacking" / "ornata-v3x"
    out_dir.mkdir(parents=True, exist_ok=True)
    work_dir.mkdir(parents=True, exist_ok=True)

    parts_meta = [
        export_part(build_kb_chassis(W, L, H), out_dir, "kb_chassis"),
        export_part(build_kb_wrist_rest(W, L, H), out_dir, "kb_wrist_rest"),
    ]
    decals_meta = [
        export_decal(
            make_razer_logo_decal(),
            out_dir,
            "razer_logo",
            origin=(118.0, 88.0, 5.2),
            u_axis=(1.0, 0.0, 0.0),
            v_axis=(0.0, 1.0, 0.0),
            emissive=False,
            part="kb_wrist_rest",
        )
    ]

    for part_name, specs in get_key_layout_specs().items():
        vol, dec_img, (ox, oy) = build_key_group(W, L, H, specs)
        parts_meta.append(export_part(vol, out_dir, part_name))
        decals_meta.append(
            export_decal(
                dec_img,
                out_dir,
                f"{part_name}_legends",
                origin=(float(ox), float(oy), 10.65),
                u_axis=(1.0, 0.0, 0.0),
                v_axis=(0.0, 1.0, 0.0),
                emissive=True,
                part=part_name,
            )
        )

    rig_path = write_rig_manifest(out_dir, parts_meta, (W, L, H), decals=decals_meta)
    build_rig_viewer(rig_path, work_dir / "rig_viewer.html", title="Razer Ornata V3 X")
    center = ((W - 1) * 0.5, (L - 1) * 0.5, 0.0)
    build_check_sheet(parts_meta, decals_meta, out_dir, work_dir / "check.png", center)
    print(f"Exported {len(parts_meta)} parts + {len(decals_meta)} decals -> {out_dir}")


if __name__ == "__main__":
    main()
