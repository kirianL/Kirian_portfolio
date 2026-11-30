#!/usr/bin/env python3
"""Build faithful multi-part Black Star Line (Puerto Limon 1922) matching historical photos."""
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
    export_part,
    write_rig_manifest,
)


def build_street_base(w: int, l: int, h: int) -> VoxelVolume:
    """Corner concrete sidewalk with yellow Costa Rica curb, maroon plinth, and corner croton bush."""
    v = VoxelVolume(w, l, h)
    # Concrete corner sidewalk (z = 0..2), flush along left (+y at y=160) & right (+x at x=104)
    v.rrect_prism(10, 106, 10, 160, 0, 2, r=2.5, col=(114, 118, 124), material=MAT_MATTE)
    v.engrave(12, 102, 12, 156, 2, 2, col=(94, 98, 104), axis="x", step=14, width=1)
    v.engrave(12, 102, 12, 156, 2, 2, col=(94, 98, 104), axis="y", step=14, width=1)

    # Signature yellow Costa Rica curb along front-left (+y) and front-right (+x) street borders
    v.box(10, 106, 158, 160, 0, 2, col=(214, 168, 38), material=MAT_MATTE)
    v.box(104, 106, 10, 160, 0, 2, col=(214, 168, 38), material=MAT_MATTE)

    # Continuous burgundy/maroon masonry plinth base under gallery & building (z = 3..4)
    v.box(16, 98, 16, 154, 3, 4, col=(132, 40, 52), material=MAT_MATTE)

    # Real crimson croton bush planted on outer corner sidewalk (visible in both photos)
    v.foliage_tuft(100, 155, 5, 3.6, 3.6, 3.8, (172, 34, 56), col_hi=(218, 56, 82), col_sh=(104, 20, 34), seed=11)
    return v


def build_bsl_ground_floor(w: int, l: int, h: int) -> VoxelVolume:
    """Turquoise-mint ground floor matching Mac_218.JPG: maroon pier bases, louvers, shutters, X-doors."""
    v = VoxelVolume(w, l, h)
    turq = (14, 198, 174)
    turq_dark = (8, 154, 134)
    maroon = (124, 36, 46)
    wood_dark = (54, 30, 22)
    shutter_beige = (196, 186, 162)
    door_blue = (62, 176, 196)
    warm_glow = (255, 186, 90)

    # Main ground floor interior timber box (x = 24..88, y = 20..144, z = 5..26)
    v.box(24, 88, 20, 144, 5, 25, col=turq, material=MAT_MATTE)
    v.engrave(24, 88, 20, 144, 6, 24, col=turq_dark, axis="z", step=2, width=1)

    # Top continuous lattice/louver transom band on both main facades (z = 22..25)
    v.engrave(26, 86, 144, 144, 22, 24, col=wood_dark, axis="x", step=3, width=1)
    v.engrave(88, 88, 22, 142, 22, 24, col=wood_dark, axis="y", step=3, width=1)
    v.box(26, 86, 144, 144, 21, 21, col=wood_dark)
    v.box(88, 88, 22, 142, 21, 21, col=wood_dark)

    # ---- SHORTER LEFT-FRONT FACADE (+y at y = 144, x = 24..88) ----
    # Far left enclosed utility bay + small oxide-red metal awning (matching left edge of photos)
    v.box(16, 24, 136, 146, 5, 21, col=turq_dark, material=MAT_MATTE)
    v.box(18, 22, 146, 146, 6, 19, col=wood_dark)
    v.box(15, 25, 135, 148, 21, 23, col=(168, 48, 44), material=MAT_SATIN)

    # Roll-up beige shutters + dark doorway + black notice boards near corner (Mac_218.JPG)
    v.box(30, 36, 144, 144, 6, 19, col=shutter_beige)
    v.engrave(30, 36, 144, 144, 7, 18, col=(150, 140, 122), axis="z", step=2, width=1)
    v.box(42, 48, 144, 144, 10, 19, col=wood_dark)
    v.box(43, 47, 144, 144, 11, 18, col=warm_glow, emissive=True, material=MAT_GLASS)
    v.box(54, 60, 144, 144, 6, 19, col=shutter_beige)
    v.engrave(54, 60, 144, 144, 7, 18, col=(150, 140, 122), axis="z", step=2, width=1)
    # Black notice boards near corner
    v.box(65, 72, 144, 144, 11, 18, col=(24, 26, 32))
    v.box(66, 68, 144, 144, 14, 17, col=(224, 228, 236))
    v.box(69, 71, 144, 144, 12, 15, col=(212, 175, 62))
    # Corner window + beige roll-up shutter
    v.box(75, 80, 144, 144, 10, 19, col=wood_dark)
    v.box(76, 79, 144, 144, 11, 18, col=warm_glow, emissive=True, material=MAT_GLASS)
    v.box(82, 86, 144, 144, 6, 19, col=shutter_beige)

    # ---- LONGER RIGHT-SIDE FACADE (+x at x = 88, y = 20..144) ----
    # Corner double door with iconic turquoise X-crossings (y = 132..140)
    v.box(88, 88, 132, 140, 6, 19, col=wood_dark)
    for k in range(6):
        v.set(88, 133 + k, 7 + k, turq)
        v.set(88, 139 - k, 7 + k, turq)
    # Light-blue door, beige shutter, dark restaurant windows along the long right wing
    for oy0, oy1 in ((118, 124), (104, 110), (74, 80), (54, 60), (34, 40)):
        v.box(88, 88, oy0, oy1, 8, 19, col=wood_dark)
        v.box(88, 88, oy0 + 1, oy1 - 1, 10, 18, col=warm_glow, emissive=True, material=MAT_GLASS)
    v.box(88, 88, 92, 98, 6, 19, col=door_blue)
    v.box(88, 88, 84, 89, 6, 19, col=shutter_beige)

    # Back wall dark windows (so 360° spin looks architectural)
    for bx0, bx1 in ((36, 42), (54, 60), (72, 78)):
        v.box(bx0, bx1, 20, 20, 10, 19, col=wood_dark)
        v.box(bx0 + 1, bx1 - 1, 20, 20, 11, 18, col=warm_glow, emissive=True, material=MAT_GLASS)

    # Veranda perimeter columns (2x2 px) sitting on real burgundy/maroon masonry bases (z = 5..9)
    front_cols_x = [24, 39, 55, 71, 86, 95]
    for cx in front_cols_x:
        v.box(cx, cx + 1, 151, 152, 5, 8, col=maroon, material=MAT_MATTE)
        v.box(cx, cx + 1, 151, 152, 9, 25, col=turq, material=MAT_MATTE)

    right_cols_y = [22, 38, 54, 70, 86, 102, 118, 134]
    for cy in right_cols_y:
        v.box(95, 96, cy, cy + 1, 5, 8, col=maroon, material=MAT_MATTE)
        v.box(95, 96, cy, cy + 1, 9, 25, col=turq, material=MAT_MATTE)
    return v


def build_bsl_upper_hall(w: int, l: int, h: int) -> VoxelVolume:
    """Upper Liberty Hall: continuous white balustrade, turquoise columns, Victorian knee braces, corner board."""
    v = VoxelVolume(w, l, h)
    turq = (14, 198, 174)
    turq_sh = (8, 158, 140)
    white_rail = (232, 236, 240)
    wood_dark = (52, 28, 20)
    warm_gold = (255, 198, 104)

    # Balcony floor deck wrapping corner L-corridor (z = 26..27)
    v.box(22, 96, 20, 152, 26, 27, col=turq, material=MAT_MATTE)

    # Continuous crisp white picket balustrade around front-left (+y=151) & long right (+x=95)
    v.box(24, 95, 151, 152, 28, 28, col=turq)
    v.box(24, 95, 151, 152, 35, 36, col=turq)
    for px in range(24, 96, 2):
        v.box(px, px, 151, 152, 29, 34, col=white_rail)

    v.box(95, 96, 20, 152, 28, 28, col=turq)
    v.box(95, 96, 20, 152, 35, 36, col=turq)
    for py in range(20, 152, 2):
        v.box(95, 96, py, py, 29, 34, col=white_rail)

    v.box(23, 24, 20, 152, 29, 34, col=white_rail)
    v.box(23, 24, 20, 152, 35, 36, col=turq)

    # Inner Liberty Hall walls (x = 26..86, y = 22..142, z = 28..47)
    v.box(26, 86, 22, 142, 28, 47, col=turq_sh, material=MAT_MATTE)
    v.engrave(26, 86, 22, 142, 29, 46, col=(6, 132, 116), axis="z", step=2, width=1)

    # Upper story windows & doors (warm golden glow at sunset/night)
    for wx0, wx1 in ((32, 38), (46, 52), (60, 66), (74, 80)):
        v.box(wx0, wx1, 142, 142, 32, 42, col=wood_dark)
        v.box(wx0 + 1, wx1 - 1, 142, 142, 34, 40, col=warm_gold, emissive=True, material=MAT_GLASS)
    for wy0, wy1 in ((30, 36), (48, 54), (66, 72), (84, 90), (102, 108), (120, 126), (134, 139)):
        v.box(86, 86, wy0, wy1, 32, 42, col=wood_dark)
        v.box(86, 86, wy0 + 1, wy1 - 1, 34, 40, col=warm_gold, emissive=True, material=MAT_GLASS)

    # Upper veranda frieze louver lattice (z = 44..47)
    v.engrave(24, 95, 151, 152, 44, 47, col=wood_dark, axis="x", step=3, width=1)
    v.engrave(95, 96, 22, 151, 44, 47, col=wood_dark, axis="y", step=3, width=1)

    # Subtle dark hanging corner sign in upper left corner bay (matching real photo)
    v.box(78, 88, 151, 151, 40, 45, col=(24, 28, 32))

    # Upper turquoise columns (2x2) + Victorian diagonal knee braces at top of columns
    for cx in (24, 39, 55, 71, 86, 95):
        v.box(cx, cx + 1, 151, 152, 28, 47, col=turq, material=MAT_MATTE)
        if cx > 24:
            v.box(cx - 2, cx - 1, 151, 152, 45, 46, col=turq)
    for cy in (22, 38, 54, 70, 86, 102, 118, 134):
        v.box(95, 96, cy, cy + 1, 28, 47, col=turq, material=MAT_MATTE)
        if cy > 22:
            v.box(95, 96, cy - 2, cy - 1, 45, 46, col=turq)
    return v


def build_bsl_roof(w: int, l: int, h: int) -> VoxelVolume:
    """Low-pitched 4-sided hipped zinc roof matching photos: white fascia + maroon soffit line."""
    v = VoxelVolume(w, l, h)
    zinc = (158, 164, 172)
    zinc_ridge = (182, 186, 194)
    fascia_white = (228, 232, 236)
    trim_maroon = (128, 42, 48)

    # Thin maroon soffit trim line + bright white eave fascia board (z = 48..51)
    v.rrect_prism(20, 99, 16, 156, 48, 48, r=1.0, col=trim_maroon, material=MAT_MATTE)
    v.rrect_prism(19, 100, 15, 157, 49, 51, r=1.0, col=fascia_white, material=MAT_MATTE)

    # Very low-pitched hipped corrugated zinc roof (only 7 slices: z = 52..58)
    for dz in range(7):
        z = 52 + dz
        inset_x = dz * 4.8
        inset_y = dz * 4.8
        x0 = int(round(22 + inset_x))
        x1 = int(round(97 - inset_x))
        y0 = int(round(18 + inset_y))
        y1 = int(round(154 - inset_y))
        if x0 >= x1 or y0 >= y1:
            break
        col = zinc_ridge if dz >= 5 else zinc
        v.box(x0, x1, y0, y1, z, z, col=col, material=MAT_SATIN)

    v.engrave(26, 94, 22, 150, 52, 58, col=(138, 144, 152), axis="y", step=4, width=1)
    v.apply_patina((144, 148, 156), x0=20, x1=98, y0=16, y1=156, z0=52, z1=58, scale=0.22, threshold=0.80, seed=5)
    return v


def render_bsl_preview(
    parts_data: list[dict],
    center: tuple[float, float, float],
    yaw_deg: float,
    pitch_deg: float,
    night: bool,
    explode: float = 0.0,
    aw: int = 204,
    ah: int = 132,
) -> Image.Image:
    bg = (8, 10, 16, 255) if night else (20, 24, 30, 255)
    buf = np.full((ah, aw, 4), bg, dtype=np.uint8)
    zbuf = np.full((ah, aw), -1e9, dtype=np.float32)
    idbuf = np.zeros((ah, aw), dtype=np.uint16)

    yaw = math.radians(yaw_deg)
    pitch = math.radians(pitch_deg)
    squash = max(0.22, min(0.96, math.sin(max(0.18, pitch))))
    lift = max(0.25, min(1.0, math.cos(max(0.05, pitch))))
    ct, st = math.cos(yaw), math.sin(yaw)
    lx, ly, lz = (-0.52, -0.46, 0.72) if night else (0.58, 0.42, 0.70)
    rcx, rcy, rcz = center
    cx = aw // 2
    cy = int(round(ah * 0.56 + 64 * 0.14 * lift))

    for pidx, p in enumerate(parts_data, start=1):
        ox, oy, oz = p["offset"]
        ex = (ox + p["w"] * 0.5 - rcx) * explode * 0.55
        ey = (oy + p["l"] * 0.5 - rcy) * explode * 0.55
        ez = (oz + p["h"] * 0.5) * explode * 0.65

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
        amb = 0.64 if night else 1.0
        cel = np.where(ndl > 0.55, 1.12, np.where(ndl > 0.12, 0.98, np.where(ndl > -0.35, 0.84, 0.70))) * amb

        rgb = p["rgb"].astype(np.float32) * cel[:, None]
        if night:
            rgb[..., 2] *= 1.12
            emi_mask = p["emi"]
            rgb[emi_mask] = np.clip(p["rgb"][emi_mask].astype(np.float32) * 1.25 + 22, 0, 255)
        else:
            emi_mask = p["emi"]
            rgb[emi_mask] = np.array([34, 42, 50], dtype=np.float32)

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

    alpha = idbuf > 0
    pad = np.pad(alpha, 1)
    ring = ~alpha & (pad[:-2, 1:-1] | pad[2:, 1:-1] | pad[1:-1, :-2] | pad[1:-1, 2:])
    buf[ring, :3] = (14, 16, 22)
    return Image.fromarray(buf)


def build_check_sheet(parts_meta: list[dict], out_dir: Path, check_path: Path, center: tuple[float, float, float]) -> None:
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

    views = [
        render_bsl_preview(parts_data, center, 36, 20, False, 0.0),
        render_bsl_preview(parts_data, center, 36, 20, True, 0.0),
        render_bsl_preview(parts_data, center, -144, 24, False, 0.0),
        render_bsl_preview(parts_data, center, 36, 22, True, 0.45),
    ]
    scale = 3
    cw, ch = views[0].width * scale, views[0].height * scale
    sheet = Image.new("RGBA", (cw * 2 + 24, ch * 2 + 24), (10, 12, 18, 255))
    for im, pos in zip(views, [(8, 8), (cw + 16, 8), (8, ch + 16), (cw + 16, ch + 16)]):
        sheet.paste(im.resize((cw, ch), Image.NEAREST), pos)
    check_path.parent.mkdir(parents=True, exist_ok=True)
    sheet.save(check_path)


def main() -> None:
    W, L, H = 118, 172, 64
    out_dir = ROOT / "public" / "experiments" / "black-star-line"
    work_dir = ROOT / "scripts" / "sprite-stacking" / "black-star-line"
    out_dir.mkdir(parents=True, exist_ok=True)
    work_dir.mkdir(parents=True, exist_ok=True)

    parts_meta = [
        export_part(build_street_base(W, L, H), out_dir, "street_base"),
        export_part(build_bsl_ground_floor(W, L, H), out_dir, "bsl_ground_floor"),
        export_part(build_bsl_upper_hall(W, L, H), out_dir, "bsl_upper_hall"),
        export_part(build_bsl_roof(W, L, H), out_dir, "bsl_roof"),
    ]

    rig_path = write_rig_manifest(out_dir, parts_meta, (W, L, H))
    build_rig_viewer(rig_path, work_dir / "rig_viewer.html", title="Black Star Line - Puerto Limon")
    center = ((W - 1) * 0.5, (L - 1) * 0.5, 0.0)
    build_check_sheet(parts_meta, out_dir, work_dir / "check.png", center)
    print(f"Exported {len(parts_meta)} parts -> {out_dir}")


if __name__ == "__main__":
    main()
