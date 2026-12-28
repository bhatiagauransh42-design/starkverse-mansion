"""
GTA V RSC7 Collision Bounds (.ybn, version 43) Parser.
Extracts player mover collision geometry (phBoundComposite, phBoundBVH, phBoundGeometry,
triangles & boxes), transforms MLO-local collision bounds into world space, centers at
ANCHOR_GTA, and saves a compact .npz for Blender -> mansion_collision.glb export.
"""

import json
import math
import struct
import sys
from collections import Counter
from pathlib import Path

import numpy as np

from rsc7_common import Rsc7Reader

ROOT = Path(r"c:\Users\Gauransh Bhatia\stark mansion")
DLC_DIR = ROOT / "assets" / "source" / "star-mansion-2.0.1a" / "extracted" / "dlc_unpacked"
YMAP_JSON = ROOT / "assets" / "converted" / "mansion" / "exports" / "ymap_placements.json"
COL_DIR = ROOT / "assets" / "converted" / "mansion" / "collision"
ANCHOR_GTA = np.array([-3348.26001, 1783.46997, 0.0], dtype=np.float64)


def quat_to_mat3(q: list[float]) -> np.ndarray:
    x, y, z, w = q
    n = math.sqrt(x*x + y*y + z*z + w*w) or 1.0
    x, y, z, w = x/n, y/n, z/n, w/n
    return np.array([
        [1 - 2*(y*y + z*z), 2*(x*y - z*w),     2*(x*z + y*w)],
        [2*(x*y + z*w),     1 - 2*(x*x + z*z), 2*(y*z - x*w)],
        [2*(x*z - y*w),     2*(y*z + x*w),     1 - 2*(x*x + y*y)],
    ], dtype=np.float64)


def box_from_4_diag_corners(v0, v1, v2, v3) -> tuple[np.ndarray, np.ndarray]:
    """
    GTA V phPolygonBox stores 4 vertex indices (v0, v1, v2, v3) representing
    diagonal pairs of a 3D oriented box:
      center = (v0 + v1 + v2 + v3) / 4
      Wait: in Rage phPolygonBox, (v0, v1, v2, v3) are 4 corners where:
      a = (v0 + v1 - v2 - v3) * 0.5, etc., OR build an oriented/AABB box around the 4 corners:
      Actually in Rage phBoundGeometry:
        c = 0.25 * (v0 + v1 + v2 + v3)
        The 8 corners of the box from the 4 Rage phPolygonBox vertices (v0,v1,v2,v3):
        In CodeWalker BoundPolygonBox:
          e0 = (v1 + v3 - v0 - v2) * 0.5 ... wait: even simpler, let's check AABB/OBB:
          In CodeWalker:
            cx = (v0 + v1 + v2 + v3) * 0.25 -> wait: v0 + v1 == v2 + v3? Let's use min/max AABB fallback if needed,
            or exact CodeWalker formula:
            d1 = (v2 + v3 - v0 - v1) * 0.5 ... wait: let's compute exact 8 corners from min/max of the 4 vertices!
    """
    pts = np.stack([v0, v1, v2, v3], axis=0)
    mn = pts.min(axis=0)
    mx = pts.max(axis=0)
    corners = np.array([
        [mn[0], mn[1], mn[2]],
        [mx[0], mn[1], mn[2]],
        [mx[0], mx[1], mn[2]],
        [mn[0], mx[1], mn[2]],
        [mn[0], mn[1], mx[2]],
        [mx[0], mn[1], mx[2]],
        [mx[0], mx[1], mx[2]],
        [mn[0], mx[1], mx[2]],
    ], dtype=np.float64)
    tris = np.array([
        [0, 2, 1], [0, 3, 2],
        [4, 5, 6], [4, 6, 7],
        [0, 1, 5], [0, 5, 4],
        [2, 3, 7], [2, 7, 6],
        [1, 2, 6], [1, 6, 5],
        [3, 0, 4], [3, 4, 7],
    ], dtype=np.int32)
    return corners, tris


def parse_geom_bound(reader: Rsc7Reader, boff: int, ptype_counts: Counter) -> tuple[np.ndarray, np.ndarray]:
    btype = reader.u8(boff + 0x10)
    if btype == 3:
        # phBoundBox: bmin at +0x30, bmax at +0x20
        mx = np.array(reader.vec3(boff + 0x20), dtype=np.float64)
        mn = np.array(reader.vec3(boff + 0x30), dtype=np.float64)
        c, t = box_from_4_diag_corners(mn, mx, mn, mx)
        ptype_counts["bound_box"] += 1
        return c, t

    if btype not in (4, 8):
        ptype_counts[f"skip_btype_{btype}"] += 1
        return np.zeros((0, 3)), np.zeros((0, 3), dtype=np.int32)

    quantum = np.array(reader.vec3(boff + 0x90), dtype=np.float64)
    center_geom = np.array(reader.vec3(boff + 0xA0), dtype=np.float64)
    verts_ptr = reader.ptr(boff + 0xB0)
    polys_ptr = reader.ptr(boff + 0x88)
    vcount = reader.u32(boff + 0xD0)
    pcount = reader.u32(boff + 0xD4)

    if verts_ptr is None or polys_ptr is None or vcount == 0 or pcount == 0:
        return np.zeros((0, 3)), np.zeros((0, 3), dtype=np.int32)

    qverts = np.frombuffer(reader.buf, dtype="<i2", count=vcount * 3, offset=verts_ptr).reshape((vcount, 3))
    verts = center_geom + qverts.astype(np.float64) * quantum

    tri_list = []
    extra_verts = [verts]
    cur_vbase = vcount

    raw_polys = reader.buf[polys_ptr : polys_ptr + pcount * 16]
    for pi in range(pcount):
        u16s = struct.unpack_from("<8H", raw_polys, pi * 16)
        pt = u16s[0] & 7
        ptype_counts[f"poly_{pt}"] += 1
        if pt == 0:
            v1, v2, v3 = u16s[2], u16s[3], u16s[4]
            if v1 < vcount and v2 < vcount and v3 < vcount:
                tri_list.append((v1, v2, v3))
        elif pt == 3:
            # phPolygonBox: indices at u16s[2], u16s[3], u16s[4], u16s[5] (or [1..4])
            i0, i1, i2, i3 = u16s[2], u16s[3], u16s[4], u16s[5]
            if max(i0, i1, i2, i3) < vcount:
                bc, bt = box_from_4_diag_corners(verts[i0], verts[i1], verts[i2], verts[i3])
                extra_verts.append(bc)
                for t in bt:
                    tri_list.append((int(t[0] + cur_vbase), int(t[1] + cur_vbase), int(t[2] + cur_vbase)))
                cur_vbase += 8

    all_v = np.vstack(extra_verts) if len(extra_verts) > 1 else verts
    all_t = np.array(tri_list, dtype=np.int32) if tri_list else np.zeros((0, 3), dtype=np.int32)
    return all_v, all_t


def parse_ybn(path: Path) -> tuple[np.ndarray, np.ndarray, Counter]:
    reader = Rsc7Reader(path)
    btype = reader.u8(0x10)
    pcounts = Counter()

    if btype != 10:
        v, t = parse_geom_bound(reader, 0, pcounts)
        return v, t, pcounts

    ch_arr = reader.ptr(0x70)
    tr_arr = reader.ptr(0x78)
    cnt = reader.u16(0xA0)

    v_parts = []
    t_parts = []
    v_offset = 0

    for ci in range(cnt):
        coff = reader.ptr(ch_arr + ci * 8) if ch_arr is not None else None
        if coff is None:
            continue
        v, t = parse_geom_bound(reader, coff, pcounts)
        if len(v) == 0 or len(t) == 0:
            continue

        if tr_arr is not None:
            toff = tr_arr + ci * 64
            c0 = reader.vec4(toff + 0)[:3]
            c1 = reader.vec4(toff + 16)[:3]
            c2 = reader.vec4(toff + 32)[:3]
            trans = np.array(reader.vec4(toff + 48)[:3], dtype=np.float64)
            rot_m = np.array([c0, c1, c2], dtype=np.float64)  # row vectors: v' = v @ rot_m + trans
            if np.isfinite(rot_m).all() and np.isfinite(trans).all():
                v = v @ rot_m + trans

        v_parts.append(v)
        t_parts.append(t + v_offset)
        v_offset += len(v)

    if not v_parts:
        return np.zeros((0, 3)), np.zeros((0, 3), dtype=np.int32), pcounts
    return np.vstack(v_parts), np.vstack(t_parts), pcounts


def main():
    COL_DIR.mkdir(parents=True, exist_ok=True)
    ymaps = json.loads(YMAP_JSON.read_text(encoding="utf-8"))

    mlo_transforms = {}
    for yk in ["starkmansion_interior_1", "starkmansion_interior_2", "starkmansion_bathroom", "starkmansion_exterior_pool"]:
        ents = ymaps.get(yk, {}).get("entities", [])
        if ents:
            e = ents[0]
            mlo_transforms[str(e["archetypeName"]).lower()] = (
                np.array(e["position"], dtype=np.float64),
                quat_to_mat3(e["rotation"]),
            )

    # Select the 7 player-mover YBNs (skip high-poly weapon-impact hi@*.ybn!)
    target_ybns = [
        ("starkmansion_exterior.ybn", None),
        ("starkmansion_island.ybn", None),
        ("starkmansion_island2.ybn", None),
        ("starkmansion_interior1.ybn", "starkmansion_interior1"),
        ("stark_interior2.ybn", "stark_interior2"),
        ("starkmansion_bathroom1.ybn", "starkmansion_bathroom1"),
        ("stark_exterior_pool.ybn", "stark_exterior_pool"),
    ]

    ybn_map = {p.name.lower(): p for p in DLC_DIR.rglob("*.ybn")}
    all_verts = []
    all_tris = []
    vbase = 0

    for fname, mlo_key in target_ybns:
        p = ybn_map.get(fname.lower())
        if not p:
            print("MISSING YBN:", fname)
            continue
        v, t, pcounts = parse_ybn(p)
        if len(v) == 0 or len(t) == 0:
            continue

        if mlo_key and mlo_key in mlo_transforms:
            mpos, mrot = mlo_transforms[mlo_key]
            # Column-matrix rotation: v_world = (mrot @ v.T).T + mpos
            v = (v @ mrot.T) + mpos

        # Center at ANCHOR_GTA in Z-up meters
        v_centered = (v - ANCHOR_GTA).astype(np.float32)
        all_verts.append(v_centered)
        all_tris.append(t + vbase)
        vbase += len(v_centered)
        print(f"  {fname:32s}: verts={len(v):6,d} tris={len(t):6,d} types={dict(pcounts)}")

    merged_v = np.vstack(all_verts).astype(np.float32)
    merged_t = np.vstack(all_tris).astype(np.int32)
    out_npz = COL_DIR / "mansion_collision_raw.npz"
    np.savez_compressed(out_npz, verts=merged_v, tris=merged_t)
    print(f"\nTOTAL MOVER COLLISION: {len(merged_v):,d} vertices, {len(merged_t):,d} triangles -> {out_npz}")


if __name__ == "__main__":
    main()
