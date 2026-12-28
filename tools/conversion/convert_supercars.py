"""
Gen9 Enhanced GTA V Supercar (.yft) -> WebP/Draco GLB Converter.
Reads directly from E:\\stark_car_work\\dlc.rpf (vehicles.rpf, unencrypted OPEN)
without touching C:\\ with huge raw files. Only compact GLBs (~1-2 MB each) are
copied to starkverse/apps/mansion/public/models/cars/.
"""

import json
import os
import shutil
import struct
import subprocess
import sys
from pathlib import Path

import numpy as np

sys.path.insert(0, str(Path(__file__).parent))
from rsc7_common import Rsc7Reader

RPF_PATH = Path(r"E:\stark_car_work\dlc.rpf")
VEH_RPF_BASE = 1536
WORK_DIR = Path(r"E:\stark_car_work\conv")
OUT_CARS_DIR = Path(r"c:\Users\Gauransh Bhatia\stark mansion\starkverse\apps\mansion\public\models\cars")
BLENDER = r"C:\Program Files\Blender Foundation\Blender 4.2\blender.exe"

TARGET_CARS = ["adder", "zentorno", "t20", "osiris", "turismor", "entity2"]


def read_vehicles_index():
    with open(RPF_PATH, "rb") as f:
        f.seek(VEH_RPF_BASE)
        magic, count, names_len, enc = struct.unpack("<4sII4s", f.read(16))
        assert magic == b"7FPR" and enc == b"OPEN", f"Unexpected RPF: {magic} {enc}"
        entries = [struct.unpack("<IIII", f.read(16)) for _ in range(count)]
        names = f.read(names_len)

        def cname(off):
            end = names.find(b"\x00", off)
            return names[off:end].decode("utf-8", "replace")

        idx = {}
        for w0, w1, w2, w3 in entries:
            if w1 == 0x7FFFFF00:
                continue
            name = cname(w0 & 0xFFFF).lower()
            fsize = ((w0 >> 16) & 0xFFFF) | ((w1 & 0xFF) << 16)
            foff = ((w1 >> 8) & 0x7FFFFF) * 512
            idx[name] = (VEH_RPF_BASE + foff, fsize)
        return idx


def extract_entry(foff: int, fsize: int, out_path: Path):
    with open(RPF_PATH, "rb") as f:
        f.seek(foff)
        out_path.write_bytes(f.read(fsize))


def find_uv_offset(buf: bytes, vdata: int, vcount: int, vstride: int) -> int | None:
    """Safely locate a float2 UV pair in range [-8, 8] inside Gen9 vertex stride."""
    # Common Gen9 offsets: 0x34 (52) for 68B tangent+col+blend, 0x24 (36), 0x1C (28), 0x2C (44)
    sample_n = min(vcount, 16)
    candidates = [0x34, 0x2C, 0x28, 0x24, 0x20, 0x1C, 0x18, 0x30]
    for off in candidates:
        if off + 8 > vstride:
            continue
        ok = 0
        for vi in range(sample_n):
            u, v = struct.unpack_from("<2f", buf, vdata + vi * vstride + off)
            if np.isfinite(u) and np.isfinite(v) and -8.0 <= u <= 8.0 and -8.0 <= v <= 8.0:
                ok += 1
        if ok >= sample_n - 1:
            return off
    return None


def parse_gen9_yft(yft_path: Path, out_npz: Path, out_json: Path) -> dict:
    r = Rsc7Reader(yft_path)
    d = r.ptr(0x30)
    if d is None:
        raise ValueError(f"{yft_path.name}: no FragDrawable at +0x30")

    # Shader count from ShaderGroup
    sg = r.ptr(d + 0x10)
    shader_count = r.u16(sg + 0x18) if sg else 0

    models_ptr = r.ptr(d + 0x50)
    if models_ptr is None:
        raise ValueError(f"{yft_path.name}: no DrawableModels at +0x50")
    m_items = r.ptr(models_ptr + 0x00)
    m_cnt = r.u16(models_ptr + 0x08)

    npz_arrays = {}
    submeshes = []
    mesh_idx = 0
    total_verts = 0
    total_tris = 0

    for mi in range(m_cnt):
        mo = r.ptr(m_items + mi * 8)
        if mo is None:
            continue
        g_items = r.ptr(mo + 0x08)
        g_cnt = r.u16(mo + 0x10)
        sh_map_ptr = r.ptr(mo + 0x20)

        for gi in range(g_cnt):
            go = r.ptr(g_items + gi * 8)
            if go is None:
                continue
            shader_idx = r.u16(sh_map_ptr + gi * 2) if sh_map_ptr else gi
            vb = r.ptr(go + 0x18)
            ib = r.ptr(go + 0x38)
            if vb is None or ib is None:
                continue

            vcount = r.u32(vb + 0x08)
            vstride = r.u32(vb + 0x0C)
            vdata = r.ptr(vb + 0x18)

            icount = r.u32(ib + 0x08)
            istride = r.u32(ib + 0x0C)
            idata = r.ptr(ib + 0x18)

            if not vdata or not idata or vcount == 0 or icount < 3 or vstride < 12:
                continue
            if vdata + vcount * vstride > len(r.buf):
                continue

            # Decode positions (always float3 at +0x00)
            raw_v = np.frombuffer(r.buf, dtype=np.uint8, count=vcount * vstride, offset=vdata).reshape(vcount, vstride)
            pos = np.ascontiguousarray(raw_v[:, 0:12]).view(np.float32).reshape(vcount, 3).copy()
            if not np.all(np.isfinite(pos)):
                continue

            # Skip huge degenerate garbage geometry outside car bounds
            span = pos.max(axis=0) - pos.min(axis=0)
            if np.any(span > 12.0):
                continue

            # Decode normals if float3 at +0x0C
            nrm = None
            if vstride >= 24:
                n_cand = np.ascontiguousarray(raw_v[:, 12:24]).view(np.float32).reshape(vcount, 3).copy()
                if np.all(np.isfinite(n_cand)):
                    lengths = np.linalg.norm(n_cand, axis=1)
                    if np.median(lengths) > 0.7 and np.median(lengths) < 1.3:
                        nrm = n_cand

            # Decode UVs
            uv0 = None
            uv_off = find_uv_offset(r.buf, vdata, vcount, vstride)
            if uv_off is not None:
                uv0 = np.ascontiguousarray(raw_v[:, uv_off : uv_off + 8]).view(np.float32).reshape(vcount, 2).copy()

            # Decode indices (uint16 or uint32)
            if istride == 2 and idata + icount * 2 <= len(r.buf):
                idx_arr = np.frombuffer(r.buf, dtype=np.uint16, count=icount, offset=idata).astype(np.uint32).copy()
            elif istride == 4 and idata + icount * 4 <= len(r.buf):
                idx_arr = np.frombuffer(r.buf, dtype=np.uint32, count=icount, offset=idata).copy()
            else:
                continue

            if idx_arr.size < 3 or idx_arr.max() >= vcount:
                continue

            # Trim trailing non-triangle indices
            tri_cnt = idx_arr.size // 3
            idx_arr = idx_arr[: tri_cnt * 3]

            prefix = f"m{mesh_idx}"
            npz_arrays[f"{prefix}_pos"] = pos
            npz_arrays[f"{prefix}_idx"] = idx_arr
            if nrm is not None:
                npz_arrays[f"{prefix}_nrm"] = nrm
            if uv0 is not None:
                npz_arrays[f"{prefix}_uv0"] = uv0

            # Compute centroid & bounding box to classify body/glass/wheel/lights cleanly
            bmin = pos.min(axis=0).tolist()
            bmax = pos.max(axis=0).tolist()

            submeshes.append({
                "id": prefix,
                "shader_idx": int(shader_idx),
                "vertex_count": int(vcount),
                "triangle_count": int(tri_cnt),
                "bbox_min": [round(x, 3) for x in bmin],
                "bbox_max": [round(x, 3) for x in bmax],
            })
            total_verts += int(vcount)
            total_tris += int(tri_cnt)
            mesh_idx += 1

    np.savez_compressed(out_npz, **npz_arrays)
    meta = {
        "name": yft_path.stem,
        "shader_count": int(shader_count),
        "submesh_count": len(submeshes),
        "total_vertices": total_verts,
        "total_triangles": total_tris,
        "npz_path": str(out_npz),
        "submeshes": submeshes,
    }
    out_json.write_text(json.dumps(meta, indent=2), encoding="utf-8")
    return meta


BLENDER_EXPORT_CODE = r'''
import json, sys, math
from pathlib import Path
import numpy as np
import bpy

argv = sys.argv[sys.argv.index("--") + 1:]
meta_path = Path(argv[0])
out_glb = Path(argv[1])
meta = json.loads(meta_path.read_text(encoding="utf-8"))
data = np.load(meta["npz_path"])

bpy.ops.wm.read_factory_settings(use_empty=True)

# Material slots by shader_idx so Three.js can assign crisp automotive clearcoat PBR!
mat_cache = {}
def get_mat(shader_idx, sm):
    key = f"car_mat_{shader_idx}"
    if key in mat_cache:
        return mat_cache[key]
    m = bpy.data.materials.new(name=key)
    m.use_nodes = True
    bsdf = m.node_tree.nodes.get("Principled BSDF")
    if bsdf:
        # Clean neutral dark-metallic default; exact paint/glass/rubber/lights tuned in Three.js
        bsdf.inputs["Base Color"].default_value = (0.18, 0.20, 0.23, 1.0)
        bsdf.inputs["Metallic"].default_value = 0.65
        bsdf.inputs["Roughness"].default_value = 0.28
    mat_cache[key] = m
    return m

all_objs = []
for sm in meta["submeshes"]:
    mid = sm["id"]
    pos = data[f"{mid}_pos"]
    idx = data[f"{mid}_idx"].reshape(-1, 3)

    # Filter degenerate faces where any 2 indices match
    good = (idx[:, 0] != idx[:, 1]) & (idx[:, 1] != idx[:, 2]) & (idx[:, 0] != idx[:, 2])
    idx = idx[good]
    if len(idx) == 0:
        continue

    mesh = bpy.data.meshes.new(f"{meta['name']}_{mid}")
    mesh.from_pydata(pos.tolist(), [], idx.tolist())
    mesh.update()

    if f"{mid}_uv0" in data:
        uv_arr = data[f"{mid}_uv0"]
        uv_layer = mesh.uv_layers.new(name="UVMap")
        loop_vi = [l.vertex_index for l in mesh.loops]
        flat = []
        for vi in loop_vi:
            flat.append(float(uv_arr[vi, 0]))
            flat.append(float(1.0 - uv_arr[vi, 1]))
        uv_layer.data.foreach_set("uv", flat)

    # Smooth normals for sleek automotive body curves!
    mesh.polygons.foreach_set("use_smooth", [True] * len(mesh.polygons))

    obj = bpy.data.objects.new(f"{meta['name']}_sh{sm['shader_idx']:02d}_{mid}", mesh)
    bpy.context.collection.objects.link(obj)
    obj.data.materials.append(get_mat(sm["shader_idx"], sm))
    all_objs.append(obj)

# Compute overall car min Z (GTA Z-up) so tires rest flush at y=0 after Y-up export!
min_z = min(min(v.co.z for v in o.data.vertices) for o in all_objs) if all_objs else 0.0
for o in all_objs:
    o.location.z = -min_z

bpy.ops.export_scene.gltf(
    filepath=str(out_glb),
    export_format="GLB",
    export_yup=True,
    export_apply=True,
    export_materials="EXPORT",
    export_texcoords=True,
    export_normals=True,
    export_draco_mesh_compression_enable=True,
    export_draco_mesh_compression_level=6,
    export_draco_position_quantization=14,
    export_draco_normal_quantization=10,
    export_draco_texcoord_quantization=12,
)
print(f"GLB_OK {out_glb.name} size={out_glb.stat().st_size/1024/1024:.2f}MB objs={len(all_objs)}")
'''


def main():
    WORK_DIR.mkdir(parents=True, exist_ok=True)
    OUT_CARS_DIR.mkdir(parents=True, exist_ok=True)
    bscript = WORK_DIR / "_export_car.py"
    bscript.write_text(BLENDER_EXPORT_CODE, encoding="utf-8")

    idx = read_vehicles_index()
    converted = []
    for car in TARGET_CARS:
        yft_name = f"{car}.yft"
        if yft_name not in idx:
            print(f"MISSING {yft_name}")
            continue
        foff, fsize = idx[yft_name]
        yft_path = WORK_DIR / yft_name
        extract_entry(foff, fsize, yft_path)

        out_npz = WORK_DIR / f"{car}.npz"
        out_json = WORK_DIR / f"{car}.json"
        meta = parse_gen9_yft(yft_path, out_npz, out_json)
        print(f"PARSED {car:10s} | submeshes={meta['submesh_count']:2d} | tris={meta['total_triangles']:7,d}")

        glb_tmp = WORK_DIR / f"{car}.glb"
        res = subprocess.run(
            [BLENDER, "--background", "--python", str(bscript), "--", str(out_json), str(glb_tmp)],
            capture_output=True, text=True,
        )
        ok_lines = [ln for ln in (res.stdout + "\n" + res.stderr).splitlines() if "GLB_OK" in ln]
        if glb_tmp.exists():
            dst = OUT_CARS_DIR / f"{car}.glb"
            shutil.copy2(glb_tmp, dst)
            sz_mb = dst.stat().st_size / (1024 * 1024)
            print(f"  EXPORTED {car:10s} -> {dst.name} ({sz_mb:.2f} MB) | {ok_lines[0] if ok_lines else ''}")
            converted.append(car)
        else:
            print(f"  FAILED {car}: {(res.stderr or res.stdout)[-400:]}")

        # Clean up large temp files immediately
        yft_path.unlink(missing_ok=True)
        out_npz.unlink(missing_ok=True)
        out_json.unlink(missing_ok=True)

    print(f"\nDONE! Converted {len(converted)}/{len(TARGET_CARS)} supercars: {converted}")


if __name__ == "__main__":
    main()
